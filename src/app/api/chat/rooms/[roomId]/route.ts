import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import ChatRoom from '@/models/ChatRoom';

export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ roomId: string }> };
const updateSchema = z.object({
  icon: z.enum(['hash', 'code', 'game', 'music', 'coffee', 'book', 'sparkles', 'heart']).optional(),
  bannerText: z.string().trim().max(180).optional(),
  bannerImageUrl: z.string().trim().max(500).refine(value => !value || /^https:\/\//i.test(value), 'Use an HTTPS image link.').optional()
});

export async function POST(request: NextRequest, { params }: Context) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { roomId } = await params;
  if (!mongoose.isValidObjectId(roomId)) return NextResponse.json({ error: 'Invalid room.' }, { status: 400 });
  const body = z.object({ password: z.string().max(72).optional().default('') }).safeParse(await request.json().catch(() => ({})));
  if (!body.success) return NextResponse.json({ error: 'Invalid room password.' }, { status: 400 });
  await connectDB();
  const room = await ChatRoom.findOne({ _id: roomId, deletedAt: null }).select('+passwordHash');
  if (!room) return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
  const userId = current._id.toString();
  const isMember = room.members.some((id: mongoose.Types.ObjectId) => id.toString() === userId);
  const isInvited = room.invitedMembers.some((id: mongoose.Types.ObjectId) => id.toString() === userId);
  if (!isMember && room.visibility === 'private' && current.role !== 'admin' && !isInvited) return NextResponse.json({ error: 'This private room is invite only.' }, { status: 403 });
  if (!isMember && room.passwordHash && !await bcrypt.compare(body.data.password, room.passwordHash)) return NextResponse.json({ error: 'That room password is not correct.' }, { status: 403 });
  await ChatRoom.updateOne({ _id: room._id }, { $addToSet: { members: current._id } });
  return NextResponse.json({ success: true });
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (current.role !== 'admin') return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const { roomId } = await params;
  if (!mongoose.isValidObjectId(roomId)) return NextResponse.json({ error: 'Invalid room.' }, { status: 400 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !Object.keys(parsed.data || {}).length) return NextResponse.json({ error: 'Check the room banner or icon.' }, { status: 400 });
  await connectDB();
  const room = await ChatRoom.findOneAndUpdate({ _id: roomId, deletedAt: null }, { $set: parsed.data }, { new: true }).select('+passwordHash');
  if (!room) return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
  const memberCount = new Set([...room.members, ...room.invitedMembers].map((id: mongoose.Types.ObjectId) => id.toString())).size;
  return NextResponse.json({ success: true, room: { id: String(room._id), name: room.name, description: room.description || '', visibility: room.visibility, icon: room.icon || 'hash', memberCount, joined: true, requiresPassword: Boolean(room.passwordHash), isDefault: Boolean(room.isDefault), canManage: true, bannerText: room.bannerText || '', bannerImageUrl: room.bannerImageUrl || '' } });
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (current.role !== 'admin') return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const { roomId } = await params;
  if (!mongoose.isValidObjectId(roomId)) return NextResponse.json({ error: 'Invalid room.' }, { status: 400 });
  await connectDB();
  const result = await ChatRoom.updateOne({ _id: roomId, isDefault: false, deletedAt: null }, { $set: { deletedAt: new Date() } });
  if (!result.modifiedCount) return NextResponse.json({ error: 'Room not found or the default Lounge cannot be deleted.' }, { status: 404 });
  return NextResponse.json({ success: true });
}
