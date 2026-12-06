import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { ensureLoungeMembership } from '@/lib/chatRooms';
import ChatRoom from '@/models/ChatRoom';
import User from '@/models/User';

export const dynamic = 'force-dynamic';
const iconSchema = z.enum(['hash', 'code', 'game', 'music', 'coffee', 'book', 'sparkles', 'heart']);
const Presence = mongoose.models.ChatroomPresence || mongoose.model('ChatroomPresence', new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  socketId: { type: String, required: true, unique: true },
  username: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 }
}), 'chatroom_presence');
const imageUrlSchema = z.string().trim().max(500).refine(value => !value || /^https:\/\//i.test(value), 'Use an HTTPS image link.');
const createSchema = z.object({
  name: z.string().trim().min(2).max(48),
  description: z.string().trim().max(180).optional().default(''),
  visibility: z.enum(['public', 'private']).default('public'),
  icon: iconSchema.default('hash'),
  password: z.string().max(72).optional().default(''),
  memberIds: z.array(z.string()).max(250).optional().default([]),
  bannerText: z.string().trim().max(180).optional().default(''),
  bannerImageUrl: imageUrlSchema.optional().default('')
}).superRefine((room, context) => {
  if (room.visibility === 'private' && room.password.length < 4) context.addIssue({ code: 'custom', path: ['password'], message: 'Private rooms need a password of at least 4 characters.' });
});

function serializeRoom(room: any, userId: string, canManage: boolean, onlineIds: Set<string>) {
  const joined = room.members.some((id: mongoose.Types.ObjectId) => id.toString() === userId);
  return {
    id: String(room._id), name: room.name, description: room.description || '', visibility: room.visibility,
    icon: room.icon || 'hash', memberCount: new Set([...room.members, ...(room.invitedMembers || [])].map((id: mongoose.Types.ObjectId) => id.toString())).size,
    onlineCount: room.members.filter((id: mongoose.Types.ObjectId) => onlineIds.has(id.toString())).length,
    joined, requiresPassword: Boolean(room.passwordHash), isDefault: Boolean(room.isDefault), canManage,
    bannerText: room.bannerText || '', bannerImageUrl: room.bannerImageUrl || ''
  };
}

export async function GET(request: NextRequest) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    await connectDB();
    const userId = new mongoose.Types.ObjectId(current._id.toString());
    await ensureLoungeMembership(userId.toString());
    const rooms = await ChatRoom.find({ deletedAt: null, $or: [{ visibility: 'public' }, { members: userId }, { invitedMembers: userId }] }).select('+passwordHash').sort({ isDefault: -1, name: 1 }).lean();
    const onlineIds = new Set<string>((await Presence.find({ expiresAt: { $gt: new Date() } }).distinct('userId')).map((id: mongoose.Types.ObjectId) => id.toString()));
    return NextResponse.json({ success: true, rooms: rooms.map(room => serializeRoom(room, userId.toString(), current.role === 'admin', onlineIds)) });
  } catch (error) {
    console.error('Chatroom rooms list failed:', error);
    return NextResponse.json({ error: 'Unable to load rooms.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (current.role !== 'admin') return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Check the room settings.' }, { status: 400 });
  try {
    await connectDB();
    const adminId = new mongoose.Types.ObjectId(current._id.toString());
    const invitedMembers = parsed.data.visibility === 'private'
      ? await User.find({ _id: { $in: parsed.data.memberIds.filter(mongoose.isValidObjectId) } }).distinct('_id')
      : [];
    const passwordHash = parsed.data.visibility === 'private' ? await bcrypt.hash(parsed.data.password, 10) : '';
    const room = await ChatRoom.create({
      name: parsed.data.name, description: parsed.data.description, visibility: parsed.data.visibility,
      icon: parsed.data.icon, bannerText: parsed.data.bannerText, bannerImageUrl: parsed.data.bannerImageUrl,
      passwordHash, invitedMembers, members: [adminId], createdBy: adminId
    });
    return NextResponse.json({ success: true, room: serializeRoom(room, adminId.toString(), true, new Set([adminId.toString()])) }, { status: 201 });
  } catch (error) {
    console.error('Chatroom room create failed:', error);
    return NextResponse.json({ error: 'Unable to create room.' }, { status: 500 });
  }
}
