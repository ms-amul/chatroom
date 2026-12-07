import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import ChatMessage from '@/models/ChatMessage';
import User from '@/models/User';
import { broadcastDirectConversationCleared, broadcastDirectMessage, broadcastDirectMessageDeleted } from '@/lib/realtimeHub';
import { sanitizeReplyTo, type ReplyQuote } from '@/lib/reply';

export const dynamic = 'force-dynamic';

interface ChatMessageRecord {
  _id: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  recipientId: mongoose.Types.ObjectId;
  senderUsername: string;
  text: string;
  replyTo?: ReplyQuote | null;
  sentAt: Date;
}

async function getConversationAccess(request: NextRequest, peerId: string) {
  const currentUser = await getRequestUser(request);
  if (!currentUser) return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!mongoose.isValidObjectId(peerId) || currentUser._id.toString() === peerId) {
    return { response: NextResponse.json({ error: 'Invalid conversation.' }, { status: 400 }) };
  }

  await connectDB();
  const peer = await User.findById(peerId).select('_id');
  if (!peer) return { response: NextResponse.json({ error: 'User not found.' }, { status: 404 }) };
  return { currentUser, peer };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const access = await getConversationAccess(request, userId);
    if (access.response) return access.response;

    const currentId = access.currentUser!._id;
    const peerId = access.peer!._id;
    const rows = await ChatMessage.find({
      expiresAt: { $gt: new Date() },
      $or: [
        { senderId: currentId, recipientId: peerId },
        { senderId: peerId, recipientId: currentId }
      ]
    }).sort({ sentAt: -1 }).limit(100).lean() as unknown as ChatMessageRecord[];

    return NextResponse.json({
      success: true,
      messages: rows.reverse().map(message => ({
        id: message._id.toString(),
        senderId: message.senderId.toString(),
        recipientId: message.recipientId.toString(),
        senderUsername: message.senderUsername,
        text: message.text,
        replyTo: sanitizeReplyTo(message.replyTo),
        sentAt: message.sentAt
      }))
    });
  } catch (error) {
    console.error('Chatroom history error:', error);
    return NextResponse.json({ error: 'Unable to load conversation.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const access = await getConversationAccess(request, userId);
    if (access.response) return access.response;
    const body = await request.json();
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 2000) {
      return NextResponse.json({ error: 'Messages must be between 1 and 2000 characters.' }, { status: 400 });
    }
    const replyTo = sanitizeReplyTo(body.replyTo);
    const stored = await ChatMessage.create({
      senderId: access.currentUser!._id,
      senderUsername: access.currentUser!.username,
      recipientId: access.peer!._id,
      text,
      replyTo
    });
    const messagePayload = {
      id: stored._id.toString(),
      senderId: stored.senderId.toString(),
      recipientId: stored.recipientId.toString(),
      senderUsername: stored.senderUsername,
      text: stored.text,
      replyTo: sanitizeReplyTo(stored.replyTo),
      sentAt: stored.sentAt.toISOString()
    };
    broadcastDirectMessage(messagePayload);
    return NextResponse.json({
      success: true,
      message: messagePayload
    }, { status: 201 });
  } catch (error) {
    console.error('Chatroom send message error:', error);
    return NextResponse.json({ error: 'Unable to send message.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const access = await getConversationAccess(request, userId);
    if (access.response) return access.response;

    const result = await ChatMessage.updateMany({
      senderId: access.peer!._id,
      recipientId: access.currentUser!._id,
      readAt: null,
      expiresAt: { $gt: new Date() }
    }, { $set: { readAt: new Date() } });
    return NextResponse.json({ success: true, markedRead: result.modifiedCount });
  } catch (error) {
    console.error('Chatroom read receipt error:', error);
    return NextResponse.json({ error: 'Unable to update read status.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const access = await getConversationAccess(request, userId);
    if (access.response) return access.response;

    const currentId = access.currentUser!._id;
    const peerId = access.peer!._id;
    const messageId = new URL(request.url).searchParams.get('messageId');

    if (messageId) {
      if (!mongoose.isValidObjectId(messageId)) {
        return NextResponse.json({ error: 'Invalid message.' }, { status: 400 });
      }
      const target = await ChatMessage.findOne({
        _id: messageId,
        $or: [
          { senderId: currentId, recipientId: peerId },
          { senderId: peerId, recipientId: currentId }
        ]
      });
      if (!target) {
        return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
      }
      if (target.senderId.toString() !== currentId.toString() && access.currentUser!.role !== 'admin') {
        return NextResponse.json({ error: 'You can only delete your own messages.' }, { status: 403 });
      }
      await ChatMessage.deleteOne({ _id: target._id });
      broadcastDirectMessageDeleted(currentId.toString(), peerId.toString(), messageId);
      return NextResponse.json({ success: true, deletedMessageId: messageId });
    }

    const result = await ChatMessage.deleteMany({
      $or: [
        { senderId: currentId, recipientId: peerId },
        { senderId: peerId, recipientId: currentId }
      ]
    });
    broadcastDirectConversationCleared(currentId.toString(), peerId.toString());
    return NextResponse.json({ success: true, cleared: true, deletedCount: result.deletedCount || 0 });
  } catch (error) {
    console.error('Chatroom delete conversation error:', error);
    return NextResponse.json({ error: 'Unable to delete messages.' }, { status: 500 });
  }
}
