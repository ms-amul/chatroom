import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { hasAdminAccess } from '@/lib/badges';
import { hasValidRoomPass } from '@/lib/chatRooms';
import { createInitialGameState, isGameFinished, sanitizeGameForClient, type ChatGameKind, type ChatGameState } from '@/lib/games';
import { deleteStoredMediaAssets, hydrateMessageMedia, type StoredMediaMeta } from '@/lib/mediaStorage';
import { connectDB } from '@/lib/mongodb';
import { broadcastRoomMessage, broadcastRoomMessageDeleted } from '@/lib/realtimeHub';
import { sanitizeReplyTo } from '@/lib/reply';
import ChatRoom from '@/models/ChatRoom';
import ChatRoomMessage from '@/models/ChatRoomMessage';
import MediaAsset from '@/models/MediaAsset';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ roomId: string }> };

const messageSchema = z.object({
  text: z.string().trim().max(2000).optional(),
  mediaId: z.string().trim().optional(),
  replyTo: z.unknown().optional(),
  anonymous: z.boolean().optional().default(false),
  game: z
    .object({
      kind: z.enum(['dice', 'scramble', 'poll']),
      question: z.string().trim().max(140).optional(),
      options: z.array(z.string().trim().max(60)).max(4).optional(),
    })
    .optional(),
});

async function authorize(request: NextRequest, roomId: string) {
  const current = await getRequestUser(request);
  if (!current) return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!mongoose.isValidObjectId(roomId)) return { response: NextResponse.json({ error: 'Invalid room.' }, { status: 400 }) };
  await connectDB();
  const room = await ChatRoom.findOne({ _id: roomId, deletedAt: null }).select('_id members isStaff passwordHash passwordUpdatedAt passwordPasses');
  if (!room) return { response: NextResponse.json({ error: 'Room not found.' }, { status: 404 }) };
  if (!hasValidRoomPass(room, current._id.toString())) {
    return {
      response: NextResponse.json(
        { error: room.passwordHash ? 'Enter the room password to continue.' : 'Join this room before reading or sending messages.' },
        { status: 403 }
      ),
    };
  }
  return { current, room };
}

export async function GET(request: NextRequest, { params }: Context) {
  const { roomId } = await params;
  const access = await authorize(request, roomId);
  if (access.response) return access.response;

  const { searchParams } = new URL(request.url);
  const limitParam = searchParams.get('limit');
  const rawLimit = limitParam !== null ? Number(limitParam) : NaN;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.floor(rawLimit)) : 80;
  const beforeParam = searchParams.get('before');
  const beforeDate = beforeParam && !Number.isNaN(Date.parse(beforeParam)) ? new Date(beforeParam) : null;

  const now = new Date();
  const cutoff = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);
  const messages = await ChatRoomMessage.find({
    roomId: access.room!._id,
    $or: [{ expiresAt: { $gt: now } }, { expiresAt: { $exists: false } }],
    sentAt: beforeDate ? { $gte: cutoff, $lt: beforeDate } : { $gte: cutoff },
  })
    .sort({ sentAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = messages.length > limit;
  const pageRows = hasMore ? messages.slice(0, limit) : messages;
  const ordered = pageRows.reverse();
  const nextCursor = hasMore && ordered[0]?.sentAt ? ordered[0].sentAt.toISOString() : null;

  const viewerIsAdmin = hasAdminAccess(access.current);
  return NextResponse.json({
    success: true,
    hasMore,
    nextCursor,
    messages: ordered.map(item => {
      const hydratedMedia = hydrateMessageMedia(item.media as StoredMediaMeta | null);
      const isAnonymous = Boolean(item.anonymous);
      return {
        id: String(item._id),
        senderId: isAnonymous && !viewerIsAdmin ? 'anonymous' : String(item.senderId),
        senderUsername: isAnonymous && !viewerIsAdmin ? 'Anonymous' : item.senderUsername,
        ...(isAnonymous ? { anonymous: true } : {}),
        ...(isAnonymous && viewerIsAdmin ? { anonymousAuthorUsername: item.senderUsername } : {}),
        text: item.text || '',
        ...(hydratedMedia ? { media: hydratedMedia } : {}),
        ...(item.game ? { game: sanitizeGameForClient(item.game as ChatGameState) } : {}),
        replyTo: sanitizeReplyTo(item.replyTo),
        sentAt: item.sentAt.toISOString(),
      };
    }),
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest, { params }: Context) {
  const { roomId } = await params;
  const access = await authorize(request, roomId);
  if (access.response) return access.response;
  const parsed = messageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Messages must be at most 2000 characters.' }, { status: 400 });
  }

  const text = parsed.data.text || '';
  const mediaId = parsed.data.mediaId || '';
  let mediaMeta: StoredMediaMeta | null = null;

  if (mediaId) {
    if (!mongoose.isValidObjectId(mediaId)) {
      return NextResponse.json({ error: 'Invalid media attachment.' }, { status: 400 });
    }
    const asset = await MediaAsset.findOne({
      _id: mediaId,
      ownerId: access.current!._id,
      roomId: access.room!._id,
      expiresAt: { $gt: new Date() },
    }).select('_id kind mimeType name expiresAt viewOnce');
    if (!asset) {
      return NextResponse.json({ error: 'Media attachment was not found or expired.' }, { status: 404 });
    }
    mediaMeta = {
      id: asset._id.toString(),
      kind: asset.kind,
      mimeType: asset.mimeType,
      name: asset.name,
      expiresAt: asset.expiresAt,
      viewOnce: Boolean(asset.viewOnce),
      viewOnceConsumed: false,
    };
  }

  let gameState: ChatGameState | null = null;
  if (parsed.data.game) {
    const existingGames = await ChatRoomMessage.find({
      roomId: access.room!._id,
      senderId: access.current!._id,
      game: { $ne: null },
      expiresAt: { $gt: new Date() },
    })
      .select('game')
      .lean();
    if (existingGames.some(item => !isGameFinished((item as { game?: ChatGameState }).game))) {
      return NextResponse.json(
        { error: 'Finish or delete your active game before starting a new one.' },
        { status: 400 }
      );
    }
    gameState = createInitialGameState(
      parsed.data.game.kind as ChatGameKind,
      { id: access.current!._id.toString(), username: access.current!.username },
      null,
      { question: parsed.data.game.question, options: parsed.data.game.options }
    );
  }

  if (!text && !mediaMeta && !gameState) {
    return NextResponse.json({ error: 'Messages must contain text, media, or a game.' }, { status: 400 });
  }

  const replyTo = sanitizeReplyTo(parsed.data.replyTo);
  const isAnonymous = Boolean(parsed.data.anonymous) && !gameState;
  const item = await ChatRoomMessage.create({
    roomId: access.room!._id,
    senderId: access.current!._id,
    senderUsername: access.current!.username,
    anonymous: isAnonymous,
    text,
    ...(mediaMeta ? { media: mediaMeta } : {}),
    ...(gameState ? { game: gameState } : {}),
    ...(gameState && isGameFinished(gameState) ? { expiresAt: new Date(Date.now() + 90_000) } : {}),
    replyTo,
  });

  const hydratedMedia = hydrateMessageMedia(item.media);
  const broadcastPayload = {
    id: String(item._id),
    senderId: String(item.senderId),
    senderUsername: item.senderUsername,
    ...(isAnonymous ? { anonymous: true } : {}),
    text: item.text || '',
    ...(hydratedMedia ? { media: hydratedMedia } : {}),
    ...(item.game ? { game: sanitizeGameForClient(item.game as ChatGameState) } : {}),
    replyTo: sanitizeReplyTo(item.replyTo),
    sentAt: item.sentAt.toISOString(),
  };
  broadcastRoomMessage(roomId, broadcastPayload);
  const viewerIsAdmin = hasAdminAccess(access.current);
  const clientPayload = {
    ...broadcastPayload,
    ...(isAnonymous && viewerIsAdmin ? { anonymousAuthorUsername: item.senderUsername } : {}),
  };
  return NextResponse.json({ success: true, message: clientPayload }, { status: 201 });
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const { roomId } = await params;
  const access = await authorize(request, roomId);
  if (access.response) return access.response;
  const messageId = new URL(request.url).searchParams.get('messageId');
  if (!messageId || !mongoose.isValidObjectId(messageId)) {
    return NextResponse.json({ error: 'Invalid message.' }, { status: 400 });
  }
  const target = await ChatRoomMessage.findOne({ _id: messageId, roomId: access.room!._id });
  if (!target) return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
  const isFinishedGame = Boolean(target.game && isGameFinished(target.game as ChatGameState));
  if (target.senderId.toString() !== access.current!._id.toString() && !hasAdminAccess(access.current) && !isFinishedGame) {
    return NextResponse.json({ error: 'You can only delete your own messages.' }, { status: 403 });
  }
  if (target.media?.id && mongoose.isValidObjectId(target.media.id)) {
    await deleteStoredMediaAssets({ _id: target.media.id });
  }
  await ChatRoomMessage.deleteOne({ _id: target._id });
  broadcastRoomMessageDeleted(roomId, messageId);
  return NextResponse.json({ success: true, deletedMessageId: messageId });
}
