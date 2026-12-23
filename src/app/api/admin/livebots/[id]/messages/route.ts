import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import { connectDB } from '@/lib/mongodb';
import ChatMessage from '@/models/ChatMessage';
import LiveBot from '@/models/LiveBot';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await getAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid bot.' }, { status: 400 });
    await connectDB();

    const bot = await LiveBot.findById(id).select('userId');
    if (!bot) return NextResponse.json({ error: 'Live bot not found.' }, { status: 404 });

    const messages = await ChatMessage.find({
      $or: [{ senderId: bot.userId }, { recipientId: bot.userId }],
      expiresAt: { $gt: new Date() },
    })
      .select('_id senderId recipientId senderUsername text media sentAt')
      .sort({ sentAt: -1 })
      .limit(50)
      .lean();

    const peerIds = [...new Set(messages.map(message =>
      (message.senderId.equals(bot.userId) ? message.recipientId : message.senderId).toString()
    ))].map(peerId => new mongoose.Types.ObjectId(peerId));
    const peers = await User.find({ _id: { $in: peerIds } }).select('_id username').lean();
    const usernames = new Map(peers.map(peer => [peer._id.toString(), peer.username]));

    return NextResponse.json({
      success: true,
      messages: messages.map(message => {
        const fromBot = message.senderId.equals(bot.userId);
        const peerId = (fromBot ? message.recipientId : message.senderId).toString();
        return {
          id: message._id.toString(),
          peerId,
          peerUsername: usernames.get(peerId) || 'Deleted user',
          fromBot,
          text: message.text || (message.media ? `[${message.media.kind} attachment]` : ''),
          sentAt: message.sentAt.toISOString(),
        };
      }),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Admin live bot messages load failed:', error);
    return NextResponse.json({ error: 'Unable to load bot messages.' }, { status: 500 });
  }
}
