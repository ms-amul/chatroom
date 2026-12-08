import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { hasValidRoomPass } from '@/lib/chatRooms';
import { applyGameMove, isGameFinished, sanitizeGameForClient, type ChatGameState } from '@/lib/games';
import { hydrateMessageMedia, type StoredMediaMeta } from '@/lib/mediaStorage';
import { connectDB } from '@/lib/mongodb';
import { broadcastDirectMessageUpdated, broadcastRoomMessageUpdated } from '@/lib/realtimeHub';
import { sanitizeReplyTo } from '@/lib/reply';
import ChatMessage from '@/models/ChatMessage';
import ChatRoom from '@/models/ChatRoom';
import ChatRoomMessage from '@/models/ChatRoomMessage';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ messageId: string }> };

export async function POST(request: NextRequest, { params }: Context) {
  try {
    const currentUser = await getRequestUser(request);
    if (!currentUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { messageId } = await params;
    if (!mongoose.isValidObjectId(messageId)) {
      return NextResponse.json({ error: 'Invalid game message.' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const scope = body.scope === 'room' ? 'room' : 'dm';
    const actor = { id: currentUser._id.toString(), username: currentUser.username };

    await connectDB();

    if (scope === 'room') {
      const msg = await ChatRoomMessage.findById(messageId);
      if (!msg || !msg.game) {
        return NextResponse.json({ error: 'Game not found.' }, { status: 404 });
      }
      const room = await ChatRoom.findOne({ _id: msg.roomId, deletedAt: null }).select(
        '_id members isStaff passwordHash passwordUpdatedAt passwordPasses'
      );
      if (!room || !hasValidRoomPass(room, actor.id)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const { next, error } = applyGameMove(msg.game as ChatGameState, actor, body);
      if (error) return NextResponse.json({ error }, { status: 400 });

      msg.game = next;
      msg.markModified('game');
      if (isGameFinished(next)) {
        msg.expiresAt = new Date(Date.now() + 90_000);
      }
      await msg.save();

      const hydratedMedia = hydrateMessageMedia(msg.media as StoredMediaMeta | null);
      const messagePayload = {
        id: String(msg._id),
        senderId: String(msg.senderId),
        senderUsername: msg.senderUsername,
        text: msg.text || '',
        ...(hydratedMedia ? { media: hydratedMedia } : {}),
        game: sanitizeGameForClient(next),
        replyTo: sanitizeReplyTo(msg.replyTo),
        sentAt: msg.sentAt.toISOString(),
        roomId: msg.roomId.toString(),
      };
      broadcastRoomMessageUpdated(msg.roomId.toString(), messagePayload);
      return NextResponse.json({ success: true, message: messagePayload });
    }

    const msg = await ChatMessage.findById(messageId);
    if (!msg || !msg.game) {
      return NextResponse.json({ error: 'Game not found.' }, { status: 404 });
    }
    const senderId = msg.senderId.toString();
    const recipientId = msg.recipientId.toString();
    if (actor.id !== senderId && actor.id !== recipientId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { next, error } = applyGameMove(msg.game as ChatGameState, actor, body);
    if (error) return NextResponse.json({ error }, { status: 400 });

    msg.game = next;
    msg.markModified('game');
    if (isGameFinished(next)) {
      msg.expiresAt = new Date(Date.now() + 90_000);
    }
    await msg.save();

    const hydratedMedia = hydrateMessageMedia(msg.media as StoredMediaMeta | null);
    const messagePayload = {
      id: msg._id.toString(),
      senderId,
      recipientId,
      senderUsername: msg.senderUsername,
      text: msg.text || '',
      ...(hydratedMedia ? { media: hydratedMedia } : {}),
      game: sanitizeGameForClient(next),
      replyTo: sanitizeReplyTo(msg.replyTo),
      sentAt: msg.sentAt.toISOString(),
    };
    broadcastDirectMessageUpdated(senderId, recipientId, messagePayload);
    return NextResponse.json({ success: true, message: messagePayload });
  } catch (error) {
    console.error('Chatroom game move error:', error);
    return NextResponse.json({ error: 'Unable to update game.' }, { status: 500 });
  }
}
