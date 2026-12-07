import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import ChatRoom from '@/models/ChatRoom';
import ChatRoomMessage from '@/models/ChatRoomMessage';
import { broadcastRoomMessage, broadcastRoomMessageDeleted } from '@/lib/realtimeHub';
import { sanitizeReplyTo } from '@/lib/reply';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ roomId: string }> };
const messageSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  replyTo: z.unknown().optional()
});
async function authorize(request: NextRequest, roomId: string) {
  const current = await getRequestUser(request);
  if (!current) return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!mongoose.isValidObjectId(roomId)) return { response: NextResponse.json({ error: 'Invalid room.' }, { status: 400 }) };
  await connectDB(); const room = await ChatRoom.findOne({ _id: roomId, deletedAt: null }).select('_id members');
  if (!room) return { response: NextResponse.json({ error: 'Room not found.' }, { status: 404 }) };
  if (!room.members.some((id: mongoose.Types.ObjectId) => id.toString() === current._id.toString())) return { response: NextResponse.json({ error: 'Join this room before reading or sending messages.' }, { status: 403 }) };
  return { current, room };
}
export async function GET(request: NextRequest, { params }: Context) {
  const { roomId } = await params; const access = await authorize(request, roomId); if (access.response) return access.response;
  const now = new Date();
  const messages = await ChatRoomMessage.find({ roomId: access.room!._id, expiresAt: { $gt: now }, sentAt: { $gte: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000) } }).sort({ sentAt: -1 }).limit(100).lean();
  return NextResponse.json({ success: true, messages: messages.reverse().map(item => ({ id: String(item._id), senderId: String(item.senderId), senderUsername: item.senderUsername, text: item.text, replyTo: sanitizeReplyTo(item.replyTo), sentAt: item.sentAt.toISOString() })) });
}
export async function POST(request: NextRequest, { params }: Context) {
  const { roomId } = await params; const access = await authorize(request, roomId); if (access.response) return access.response;
  const parsed = messageSchema.safeParse(await request.json().catch(() => null)); if (!parsed.success) return NextResponse.json({ error: 'Messages must be between 1 and 2000 characters.' }, { status: 400 });
  const replyTo = sanitizeReplyTo(parsed.data.replyTo);
  const item = await ChatRoomMessage.create({ roomId: access.room!._id, senderId: access.current!._id, senderUsername: access.current!.username, text: parsed.data.text, replyTo });
  const messagePayload = { id: String(item._id), senderId: String(item.senderId), senderUsername: item.senderUsername, text: item.text, replyTo: sanitizeReplyTo(item.replyTo), sentAt: item.sentAt.toISOString() };
  broadcastRoomMessage(roomId, messagePayload);
  return NextResponse.json({ success: true, message: messagePayload }, { status: 201 });
}
export async function DELETE(request: NextRequest, { params }: Context) {
  const { roomId } = await params; const access = await authorize(request, roomId); if (access.response) return access.response;
  const messageId = new URL(request.url).searchParams.get('messageId');
  if (!messageId || !mongoose.isValidObjectId(messageId)) return NextResponse.json({ error: 'Invalid message.' }, { status: 400 });
  const target = await ChatRoomMessage.findOne({ _id: messageId, roomId: access.room!._id });
  if (!target) return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
  if (target.senderId.toString() !== access.current!._id.toString() && access.current!.role !== 'admin') {
    return NextResponse.json({ error: 'You can only delete your own messages.' }, { status: 403 });
  }
  await ChatRoomMessage.deleteOne({ _id: target._id });
  broadcastRoomMessageDeleted(roomId, messageId);
  return NextResponse.json({ success: true, deletedMessageId: messageId });
}
