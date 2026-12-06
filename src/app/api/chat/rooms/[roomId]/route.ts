import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import ChatRoom from '@/models/ChatRoom';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ roomId: string }> };
export async function POST(request: NextRequest, { params }: Context) {
  const current = await getRequestUser(request); if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { roomId } = await params; if (!mongoose.isValidObjectId(roomId)) return NextResponse.json({ error: 'Invalid room.' }, { status: 400 });
  await connectDB(); const room = await ChatRoom.findById(roomId); if (!room) return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
  const member = room.members.some((id: mongoose.Types.ObjectId) => id.toString() === current._id.toString());
  if (room.visibility === 'private' && current.role !== 'admin' && !member) return NextResponse.json({ error: 'This private room is invite only.' }, { status: 403 });
  await ChatRoom.updateOne({ _id: room._id }, { $addToSet: { members: current._id } }); return NextResponse.json({ success: true });
}
