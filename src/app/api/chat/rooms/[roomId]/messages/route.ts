import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { hasAdminAccess } from '@/lib/badges';
import { hasValidRoomPass } from '@/lib/chatRooms';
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
  const now = new Date();
  const messages = await ChatRoomMessage.find({
    roomId: access.room!._id,
    expiresAt: { $gt: now },
    sentAt: { $gte: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000) },
  })
    .sort({ sentAt: -1 })
    .limit(100)
    .lean();

  return NextResponse.json({
    success: true,
    messages: messages.reverse().map(item => {
      const hydratedMedia = hydrateMessageMedia(item.media as StoredMediaMeta | null);
      return {
        id: String(item._id),
        senderId: String(item.senderId),
        senderUsername: item.senderUsername,
        text: item.text || '',
        ...(hydratedMedia ? { media: hydratedMedia } : {}),
        replyTo: sanitizeReplyTo(item.replyTo),
        sentAt: item.sentAt.toISOString(),
      };
    }),
  });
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

  if (!text && !mediaMeta) {
    return NextResponse.json({ error: 'Messages must contain text or media.' }, { status: 400 });
  }

  const replyTo = sanitizeReplyTo(parsed.data.replyTo);
  const item = await ChatRoomMessage.create({
    roomId: access.room!._id,
    senderId: access.current!._id,
    senderUsername: access.current!.username,
    text,
    ...(mediaMeta ? { media: mediaMeta } : {}),
    replyTo,
  });

  const hydratedMedia = hydrateMessageMedia(item.media);
  const messagePayload = {
    id: String(item._id),
    senderId: String(item.senderId),
    senderUsername: item.senderUsername,
    text: item.text || '',
    ...(hydratedMedia ? { media: hydratedMedia } : {}),
    replyTo: sanitizeReplyTo(item.replyTo),
    sentAt: item.sentAt.toISOString(),
  };
  broadcastRoomMessage(roomId, messagePayload);
  return NextResponse.json({ success: true, message: messagePayload }, { status: 201 });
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
  if (target.senderId.toString() !== access.current!._id.toString() && !hasAdminAccess(access.current)) {
    return NextResponse.json({ error: 'You can only delete your own messages.' }, { status: 403 });
  }
  if (target.media?.id && mongoose.isValidObjectId(target.media.id)) {
    await deleteStoredMediaAssets({ _id: target.media.id });
  }
  await ChatRoomMessage.deleteOne({ _id: target._id });
  broadcastRoomMessageDeleted(roomId, messageId);
  return NextResponse.json({ success: true, deletedMessageId: messageId });
}
