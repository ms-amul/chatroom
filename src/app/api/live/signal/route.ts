import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { LiveRoomPeer, LiveSignalEvent } from '@/models/LiveSignal';

export const dynamic = 'force-dynamic';

const PEER_TTL_MS = 35_000;
const EVENT_TTL_MS = 60_000;
const ROOM_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;
const SOCKET_ID_RE = /^[a-zA-Z0-9_-]{8,80}$/;

export async function GET(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const roomId = searchParams.get('roomId') || '';
    const socketId = searchParams.get('socketId') || '';
    const sinceParam = searchParams.get('since') || '';

    if (!ROOM_ID_RE.test(roomId) || !SOCKET_ID_RE.test(socketId)) {
      return NextResponse.json({ error: 'Invalid room or client id' }, { status: 400 });
    }

    await connectDB();
    const now = new Date();
    const nextExpiry = new Date(now.getTime() + PEER_TTL_MS);
    const userId = user._id.toString();

    const peerFilter = { roomId, userId };
    const peerInsert = {
      roomId,
      userId,
      socketId,
      audio: true,
      video: false,
      screen: false,
      joinedAt: now,
    };
    try {
      await LiveRoomPeer.updateOne(
        peerFilter,
        {
          $set: { expiresAt: nextExpiry, updatedAt: now, username: user.username },
          $setOnInsert: peerInsert,
        },
        { upsert: true }
      );
    } catch (err) {
      if ((err as { code?: number })?.code === 11000) {
        await LiveRoomPeer.updateOne(peerFilter, {
          $set: { expiresAt: nextExpiry, updatedAt: now, username: user.username },
        });
      } else {
        throw err;
      }
    }

    const sinceDate = sinceParam && !Number.isNaN(Date.parse(sinceParam))
      ? new Date(Date.parse(sinceParam) - 2500)
      : new Date(now.getTime() - 15_000);

    const [allRoomPeers, events] = await Promise.all([
      LiveRoomPeer.find({
        roomId,
        expiresAt: { $gt: now },
      })
        .select('socketId userId username audio video screen isCreator joinedAt')
        .sort({ isCreator: -1, joinedAt: 1, userId: 1 })
        .lean(),
      LiveSignalEvent.find({
        roomId,
        fromUserId: { $ne: userId },
        createdAt: { $gt: sinceDate },
        expiresAt: { $gt: now },
        $or: [{ targetSocketId: null }, { targetSocketId: userId }, { targetSocketId: socketId }],
      })
        .sort({ createdAt: 1 })
        .limit(80)
        .lean(),
    ]);

    const hostUserId = allRoomPeers[0]?.userId || userId;
    const peers = allRoomPeers.filter(p => p.userId !== userId);

    return NextResponse.json({
      hostUserId,
      peers: peers.map(p => ({
        socketId: p.socketId,
        userId: p.userId,
        username: p.username,
        audio: Boolean(p.audio),
        video: Boolean(p.video),
        screen: Boolean(p.screen),
        joinedAt: p.joinedAt ? new Date(p.joinedAt).toISOString() : undefined,
      })),
      events: events.map(e => ({
        id: e._id.toString(),
        type: e.type,
        roomId: e.roomId,
        fromSocketId: e.fromSocketId,
        fromUserId: e.fromUserId,
        fromUsername: e.fromUsername,
        targetSocketId: e.targetSocketId,
        payload: e.payload,
        createdAt: e.createdAt.toISOString(),
      })),
      serverTime: now.toISOString(),
    });
  } catch (error) {
    console.error('Live signal GET failed:', error);
    return NextResponse.json({ error: 'Failed to sync live room' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });

    const roomId = typeof body.roomId === 'string' ? body.roomId : '';
    const socketId = typeof body.socketId === 'string' ? body.socketId : '';
    const action = typeof body.action === 'string' ? body.action : '';

    if (!ROOM_ID_RE.test(roomId) || !SOCKET_ID_RE.test(socketId)) {
      return NextResponse.json({ error: 'Invalid room or client id' }, { status: 400 });
    }

    await connectDB();
    const now = new Date();
    const userId = user._id.toString();

    if (action === 'join' || action === 'state') {
      const peerSet: Record<string, unknown> = {
        roomId,
        socketId,
        userId,
        username: user.username,
        audio: Boolean(body.audio),
        video: Boolean(body.video),
        screen: Boolean(body.screen),
        updatedAt: now,
        expiresAt: new Date(now.getTime() + PEER_TTL_MS),
      };
      if (body.isCreator === true) {
        peerSet.isCreator = true;
      }
      try {
        await LiveRoomPeer.updateOne(
          { roomId, userId },
          { $set: peerSet, $setOnInsert: { joinedAt: now } },
          { upsert: true }
        );
      } catch (err) {
        if ((err as { code?: number })?.code === 11000) {
          await LiveRoomPeer.updateOne({ roomId, userId }, { $set: peerSet });
        } else {
          throw err;
        }
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'leave') {
      await LiveRoomPeer.deleteOne({ roomId, userId });
      return NextResponse.json({ success: true });
    }

    if (
      action === 'rtc:signal' ||
      action === 'watch:sync' ||
      action === 'dm:youtube:sync' ||
      action === 'live:bubble' ||
      action === 'wb:event' ||
      action === 'wb:toggle' ||
      action === 'game:state' ||
      action === 'game:action'
    ) {
      const targetSocketId =
        typeof body.targetSocketId === 'string' && SOCKET_ID_RE.test(body.targetSocketId)
          ? body.targetSocketId
          : null;

      let validatedPayload: Record<string, unknown> =
        body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
          ? { ...(body.payload as Record<string, unknown>) }
          : {};

      if (action === 'game:state' || action === 'game:action') {
        const serializedLen = JSON.stringify(validatedPayload).length;
        if (serializedLen > (action === 'game:state' ? 32_768 : 8_192)) {
          return NextResponse.json({ error: 'Game event payload exceeds size limit.' }, { status: 400 });
        }

        const activePeers = await LiveRoomPeer.find({
          roomId,
          expiresAt: { $gt: now },
        })
          .select('userId isCreator joinedAt')
          .sort({ isCreator: -1, joinedAt: 1, userId: 1 })
          .lean();

        const isMember = activePeers.some(p => p.userId === userId);
        if (!isMember) {
          return NextResponse.json({ error: 'Join the room before sending game events.' }, { status: 403 });
        }

        if (action === 'game:state') {
          const hostUserId = activePeers[0]?.userId;
          if (hostUserId && hostUserId !== userId) {
            return NextResponse.json({ error: 'Only the room host can publish authoritative game state.' }, { status: 403 });
          }
          if (validatedPayload.scores && typeof validatedPayload.scores === 'object' && !Array.isArray(validatedPayload.scores)) {
            const scores = validatedPayload.scores as Record<string, unknown>;
            for (const value of Object.values(scores)) {
              if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1_000_000) {
                return NextResponse.json({ error: 'Invalid score value in game state.' }, { status: 400 });
              }
            }
          }
        } else {
          const moveType =
            typeof validatedPayload.type === 'string'
              ? validatedPayload.type
              : typeof validatedPayload.action === 'string'
                ? validatedPayload.action
                : '';
          if (!moveType || moveType.length > 48) {
            return NextResponse.json({ error: 'Invalid game action type.' }, { status: 400 });
          }
          validatedPayload = {
            ...validatedPayload,
            actorUserId: userId,
          };
        }
      }

      const eventNow = new Date();
      await LiveSignalEvent.create({
        roomId,
        fromSocketId: socketId,
        fromUserId: userId,
        fromUsername: user.username,
        targetSocketId,
        type: action,
        payload: validatedPayload,
        createdAt: eventNow,
        expiresAt: new Date(eventNow.getTime() + EVENT_TTL_MS),
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (error) {
    console.error('Live signal POST failed:', error);
    return NextResponse.json({ error: 'Failed to publish live signal' }, { status: 500 });
  }
}
