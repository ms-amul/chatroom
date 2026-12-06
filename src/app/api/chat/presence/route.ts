import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import User from '@/models/User';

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

    const expiresAt = new Date(Date.now() + 45_000);
    await Presence.updateOne(
      { socketId: `http:${user._id.toString()}:${clientId}` },
      { $set: { userId: user._id, username: user.username, expiresAt } },
      { upsert: true }
    );
    await User.updateOne({ _id: user._id }, { $set: { lastActive: new Date() } });
    const ids = await Presence.find({ expiresAt: { $gt: new Date() } }).distinct('userId');
    return NextResponse.json({ success: true, userIds: ids.map((id: mongoose.Types.ObjectId) => id.toString()) });
  } catch (error) {
    console.error('Chatroom HTTP presence heartbeat failed:', error);
    return NextResponse.json({ error: 'Unable to update online status.' }, { status: 503 });
  }
}
