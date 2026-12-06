import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import ChatRoom from '@/models/ChatRoom';
import User from '@/models/User';
import { ensureLoungeMembership } from '@/lib/chatRooms';
export const dynamic = 'force-dynamic';
const createSchema = z.object({ name: z.string().trim().min(2).max(48), description: z.string().trim().max(180).optional().default(''), visibility: z.enum(['public', 'private']).default('public'), memberIds: z.array(z.string()).max(250).optional().default([]) });
export async function GET(request: NextRequest) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    await connectDB();
    const userId = new mongoose.Types.ObjectId(current._id.toString());
    await ensureLoungeMembership(userId.toString());
    const rooms = await ChatRoom.find({ $or: [{ visibility: 'public' }, { members: userId }] }).sort({ isDefault: -1, name: 1 }).lean();
    return NextResponse.json({ success: true, rooms: rooms.map(room => ({ id: String(room._id), name: room.name, description: room.description || '', visibility: room.visibility, memberCount: room.members.length, joined: room.members.some((id: mongoose.Types.ObjectId) => id.toString() === userId.toString()), isDefault: Boolean(room.isDefault), canManage: current.role === 'admin' })) });
  } catch (error) { console.error('Chatroom rooms list failed:', error); return NextResponse.json({ error: 'Unable to load rooms.' }, { status: 500 }); }
}
export async function POST(request: NextRequest) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (current.role !== 'admin') return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Check the room name and settings.' }, { status: 400 });
  try {
    await connectDB();
    const members = [new mongoose.Types.ObjectId(current._id.toString())];
    if (parsed.data.visibility === 'private') {
      const validIds = parsed.data.memberIds.filter(mongoose.isValidObjectId).map(id => new mongoose.Types.ObjectId(id));
      members.push(...await User.find({ _id: { $in: validIds } }).distinct('_id'));
    }
    const room = await ChatRoom.create({ ...parsed.data, members, createdBy: current._id });
    return NextResponse.json({ success: true, room: { id: String(room._id), name: room.name, description: room.description, visibility: room.visibility, memberCount: room.members.length, joined: true, isDefault: false, canManage: true } }, { status: 201 });
  } catch (error) { console.error('Chatroom room create failed:', error); return NextResponse.json({ error: 'Unable to create room.' }, { status: 500 }); }
}
