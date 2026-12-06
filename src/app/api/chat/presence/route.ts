import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import User from '@/models/User';
import ChatRoom from '@/models/ChatRoom';

export const dynamic = 'force-dynamic';

const Presence = mongoose.models.ChatroomPresence || mongoose.model('ChatroomPresence', new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  socketId: { type: String, required: true, unique: true },
  username: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 }
}), 'chatroom_presence');

export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const clientId = typeof body.clientId === 'string' && /^[a-zA-Z0-9-]{12,64}$/.test(body.clientId) ? body.clientId : '';
    if (!clientId) return NextResponse.json({ error: 'Invalid presence client.' }, { status: 400 });

    const expiresAt = new Date(Date.now() + 25_000);
    await Presence.updateOne(
      { socketId: `http:${user._id.toString()}:${clientId}` },
      { $set: { userId: user._id, username: user.username, expiresAt } },
      { upsert: true }
    );
    await User.updateOne({ _id: user._id }, { $set: { lastActive: new Date() } });
    const ids = await Presence.find({ expiresAt: { $gt: new Date() } }).distinct('userId');
    const onlineIds = new Set(ids.map((id: mongoose.Types.ObjectId) => id.toString()));
    const rooms = await ChatRoom.find({ deletedAt: null, $or: [{ visibility: 'public' }, { members: user._id }] }).select('_id members').lean();
    const roomOnlineCounts = rooms.map(room => ({ roomId: room._id.toString(), onlineCount: room.members.filter((id: mongoose.Types.ObjectId) => onlineIds.has(id.toString())).length }));
    return NextResponse.json({ success: true, userIds: [...onlineIds], roomOnlineCounts });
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
    await Presence.deleteOne({ socketId: `http:${user._id.toString()}:${clientId}` });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Chatroom HTTP presence cleanup failed:', error);
    return NextResponse.json({ error: 'Unable to clear online status.' }, { status: 503 });
  }
}
