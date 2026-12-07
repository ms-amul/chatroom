import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import {
  ChatPresenceModel,
  getCachedPresenceSnapshot,
  invalidatePresenceCache,
  PRESENCE_GRACE_MS,
  PRESENCE_LEASE_MS,
  PRESENCE_WRITE_THROTTLE_MS,
  roomCountsForUser,
} from '@/lib/presenceCache';
import { localPeers, sendSocketEvent } from '@/lib/realtimeHub';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const clientId = typeof body.clientId === 'string' && /^[a-zA-Z0-9-]{12,64}$/.test(body.clientId) ? body.clientId : '';
    if (!clientId) return NextResponse.json({ error: 'Invalid presence client.' }, { status: 400 });

    const userId = user._id.toString();
    const now = Date.now();
    const expiresAt = new Date(now + PRESENCE_LEASE_MS);
    const prevSnapshot = await getCachedPresenceSnapshot();
    const wasOffline = !prevSnapshot.onlineSet.has(userId);

    await Promise.all([
      ChatPresenceModel.updateOne(
        { socketId: `http:${userId}:${clientId}` },
        { $set: { userId: user._id, username: user.username, expiresAt } },
        { upsert: true }
      ),
      User.updateOne(
        { _id: user._id, $or: [{ lastActive: null }, { lastActive: { $lt: new Date(now - PRESENCE_WRITE_THROTTLE_MS) } }] },
        { $set: { lastActive: new Date(now) } }
      ),
    ]);

    const snapshot = await getCachedPresenceSnapshot(wasOffline);
    const roomOnlineCounts = roomCountsForUser(snapshot, userId);

    if (wasOffline) {
      for (const peer of localPeers.values()) {
        if (peer.userId !== userId) {
          sendSocketEvent(peer.socket, { type: 'presence:update', userId, online: true });
        }
      }
    }

    return NextResponse.json({ success: true, userIds: snapshot.userIds, roomOnlineCounts });
  } catch (error) {
    console.error('Chatroom HTTP presence heartbeat failed:', error);
    return NextResponse.json({ error: 'Unable to update online status.' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const clientId = typeof body.clientId === 'string' && /^[a-zA-Z0-9-]{12,64}$/.test(body.clientId) ? body.clientId : '';
    if (!clientId) return NextResponse.json({ error: 'Invalid presence client.' }, { status: 400 });
    const userId = user._id.toString();

    if (body.immediate === true) {
      await Promise.all([
        ChatPresenceModel.deleteMany({ userId: user._id }),
        User.updateOne({ _id: user._id }, { $set: { lastActive: new Date() } }),
      ]);
      invalidatePresenceCache();
      for (const peer of localPeers.values()) {
        if (peer.userId !== userId) {
          sendSocketEvent(peer.socket, { type: 'presence:update', userId, online: false });
        }
      }
      return NextResponse.json({ success: true });
    }

    await ChatPresenceModel.updateOne(
      { socketId: `http:${userId}:${clientId}` },
      { $set: { expiresAt: new Date(Date.now() + PRESENCE_GRACE_MS) } }
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Chatroom HTTP presence cleanup failed:', error);
    return NextResponse.json({ error: 'Unable to clear online status.' }, { status: 503 });
  }
}
