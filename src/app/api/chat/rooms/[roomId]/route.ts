import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ADMIN_USER_FILTER } from '@/lib/admin';
import { getRequestUser } from '@/lib/auth';
import { hasAdminAccess } from '@/lib/badges';
import { hasValidRoomPass, ROOM_PASS_TTL_MS } from '@/lib/chatRooms';
import { connectDB } from '@/lib/mongodb';
import ChatRoom from '@/models/ChatRoom';
import User from '@/models/User';

export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ roomId: string }> };
const updateSchema = z.object({
  icon: z.enum(['hash', 'code', 'game', 'music', 'coffee', 'book', 'sparkles', 'heart']).optional(),
  bannerText: z.string().trim().max(180).optional(),
  bannerImageUrl: z.string().trim().max(500).refine(value => !value || /^https:\/\//i.test(value), 'Use an HTTPS image link.').optional(),
  password: z.string().min(4, 'Room password must be at least 4 characters.').max(72).optional(),
  memberIds: z.array(z.string()).max(500).optional(),
  notificationsEnabled: z.boolean().optional(),
  profanityFilterEnabled: z.boolean().optional()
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
  const isAdmin = hasAdminAccess(current);
  if (room.isStaff) {
    if (!isMember && !isAdmin) {
      return NextResponse.json({ error: 'Access to Staff Room is configured by an owner.' }, { status: 403 });
    }
    if (!isMember) {
      await ChatRoom.updateOne({ _id: room._id }, { $addToSet: { members: current._id } });
    }
    return NextResponse.json({ success: true });
  }
  if (!isMember && room.roomType === 'scribble' && room.scribble?.status === 'playing') {
    return NextResponse.json(
      { error: 'This Scribble game has already started. Wait for the next game to join.' },
      { status: 403 }
    );
  }
  if (!isMember && room.visibility === 'private' && !room.passwordHash && !isAdmin) {
    return NextResponse.json({ error: 'This private room needs a password before joining.' }, { status: 403 });
  }
  const hasPass = hasValidRoomPass(room, userId);
  if (room.passwordHash && !hasPass) {
    if (!body.data.password || !(await bcrypt.compare(body.data.password, room.passwordHash))) {
      return NextResponse.json({ error: 'That room password is not correct.' }, { status: 403 });
    }
    const nowMs = Date.now();
    const now = new Date(nowMs);
    const updatedAtMs = room.passwordUpdatedAt ? new Date(room.passwordUpdatedAt).getTime() : 0;
    const validPasses = (room.passwordPasses || []).filter(
      (entry: { userId: mongoose.Types.ObjectId; grantedAt: Date }) => {
        if (entry.userId.toString() === userId) return false;
        const grantedMs = new Date(entry.grantedAt).getTime();
        return Number.isFinite(grantedMs) && nowMs - grantedMs < ROOM_PASS_TTL_MS && (!updatedAtMs || grantedMs >= updatedAtMs);
      }
    );
    validPasses.push({ userId: current._id, grantedAt: now });
    await ChatRoom.updateOne(
      { _id: room._id },
      { $addToSet: { members: current._id }, $set: { passwordPasses: validPasses } }
    );
    return NextResponse.json({ success: true });
  }
  if (!isMember) {
    await ChatRoom.updateOne({ _id: room._id }, { $addToSet: { members: current._id } });
  }
  return NextResponse.json({ success: true });
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasAdminAccess(current)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const { roomId } = await params;
  if (!mongoose.isValidObjectId(roomId)) return NextResponse.json({ error: 'Invalid room.' }, { status: 400 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !Object.keys(parsed.data || {}).length) {
    return NextResponse.json({ error: parsed.success ? 'No room updates provided.' : parsed.error.issues[0]?.message || 'Check the room banner or icon.' }, { status: 400 });
  }
  await connectDB();
  const existingRoom = await ChatRoom.findOne({ _id: roomId, deletedAt: null }).select('isDefault');
  if (!existingRoom) return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
  const { password, memberIds, notificationsEnabled, profanityFilterEnabled, ...restUpdates } = parsed.data;
  const updates: Record<string, unknown> = { ...restUpdates };
  if (notificationsEnabled !== undefined && !existingRoom.isDefault) {
    updates.notificationsEnabled = notificationsEnabled;
  }
  if (profanityFilterEnabled !== undefined && !existingRoom.isDefault) {
    updates.profanityFilterEnabled = profanityFilterEnabled;
  }
  if (password) {
    const now = new Date();
    updates.passwordHash = await bcrypt.hash(password, 10);
    updates.passwordUpdatedAt = now;
    updates.passwordPasses = [{ userId: current._id, grantedAt: now }];
  }
  if (memberIds !== undefined) {
    const validIds = memberIds.filter(mongoose.isValidObjectId);
    const [matchedUsers, adminUsers] = await Promise.all([
      User.find({ _id: { $in: validIds } }).distinct('_id'),
      User.find(ADMIN_USER_FILTER).distinct('_id')
    ]);
    const uniqueMemberMap = new Map<string, mongoose.Types.ObjectId>();
    for (const id of [...adminUsers, current._id, ...matchedUsers]) {
      uniqueMemberMap.set(id.toString(), new mongoose.Types.ObjectId(id.toString()));
    }
    updates.members = [...uniqueMemberMap.values()];
    updates.invitedMembers = updates.members;
  }
  const room = await ChatRoom.findOneAndUpdate({ _id: roomId, deletedAt: null }, { $set: updates }, { new: true }).select('+passwordHash');
  if (!room) return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
  const nextMemberIds = room.members.map((id: mongoose.Types.ObjectId) => id.toString());
  const memberCount = new Set(nextMemberIds).size;
  return NextResponse.json({
    success: true,
    room: {
      id: String(room._id), name: room.name, description: room.description || '', visibility: room.visibility,
      icon: room.icon || 'hash', memberCount, joined: true, requiresPassword: Boolean(room.passwordHash),
      isDefault: Boolean(room.isDefault), isStaff: Boolean(room.isStaff), isAdult: Boolean(room.isAdult),
      roomType: room.roomType === 'scribble' ? 'scribble' : 'chat',
      ...(room.roomType === 'scribble' ? { scribbleStatus: room.scribble?.status || 'waiting' } : {}),
      notificationsEnabled: !room.isDefault && Boolean(room.notificationsEnabled),
      profanityFilterEnabled: Boolean(room.isDefault || room.profanityFilterEnabled),
      ...(room.isStaff ? { staffMemberIds: nextMemberIds } : {}),
      canManage: true, bannerText: room.bannerText || '', bannerImageUrl: room.bannerImageUrl || ''
    }
  });
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasAdminAccess(current)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const { roomId } = await params;
  if (!mongoose.isValidObjectId(roomId)) return NextResponse.json({ error: 'Invalid room.' }, { status: 400 });
  await connectDB();
  const result = await ChatRoom.updateOne({ _id: roomId, isDefault: false, isStaff: { $ne: true }, isAdult: { $ne: true }, deletedAt: null }, { $set: { deletedAt: new Date() } });
  if (!result.modifiedCount) return NextResponse.json({ error: 'Room not found or default rooms cannot be deleted.' }, { status: 404 });
  return NextResponse.json({ success: true });
}
