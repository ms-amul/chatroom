import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestUser } from '@/lib/auth';
import { hasAdminAccess } from '@/lib/badges';
import { connectDB } from '@/lib/mongodb';
import { ensureLoungeMembership, ensureStaffRoomMembership, hasValidRoomPass, type RoomPassLike } from '@/lib/chatRooms';
import { getCachedPresenceSnapshot, roomCountsForUser } from '@/lib/presenceCache';
import ChatRoom from '@/models/ChatRoom';

export const dynamic = 'force-dynamic';
const iconSchema = z.enum(['hash', 'code', 'game', 'music', 'coffee', 'book', 'sparkles', 'heart']);
const imageUrlSchema = z.string().trim().max(500).refine(value => !value || /^https:\/\//i.test(value), 'Use an HTTPS image link.');
const createSchema = z.object({
  name: z.string().trim().min(2).max(48),
  description: z.string().trim().max(180).optional().default(''),
  visibility: z.enum(['public', 'private']).default('public'),
  roomType: z.enum(['chat', 'scribble', 'video', 'voice', 'watch']).optional().default('chat'),
  icon: iconSchema.default('hash'),
  password: z.string().max(72).optional().default(''),
  bannerText: z.string().trim().max(180).optional().default(''),
  bannerImageUrl: imageUrlSchema.optional().default(''),
  notificationsEnabled: z.boolean().optional().default(false),
  profanityFilterEnabled: z.boolean().optional().default(false)
}).superRefine((room, context) => {
  if (room.visibility === 'private' && room.password.length < 4) context.addIssue({ code: 'custom', path: ['password'], message: 'Private rooms need a password of at least 4 characters.' });
});

interface SerializableRoom extends RoomPassLike {
  _id: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  visibility: 'public' | 'private';
  icon?: string;
  members: mongoose.Types.ObjectId[];
  isDefault?: boolean;
  isStaff?: boolean;
  isAdult?: boolean;
  roomType?: 'chat' | 'scribble' | 'video' | 'voice' | 'watch';
  scribble?: { status?: 'waiting' | 'playing' | 'ended' };
  notificationsEnabled?: boolean;
  profanityFilterEnabled?: boolean;
  bannerText?: string;
  bannerImageUrl?: string;
}

function serializeRoom(room: SerializableRoom, userId: string, canManage: boolean, activeCount: number) {
  const joined = hasValidRoomPass(room, userId);
  const memberIds = room.members.map(id => id.toString());
  return {
    id: String(room._id), name: room.name, description: room.description || '', visibility: room.visibility,
    icon: room.icon || 'hash', memberCount: new Set(memberIds).size,
    onlineCount: activeCount,
    joined, requiresPassword: Boolean(room.passwordHash), isDefault: Boolean(room.isDefault),
    isStaff: Boolean(room.isStaff),
    isAdult: Boolean(room.isAdult),
    roomType: room.roomType || 'chat',
    ...(room.roomType === 'scribble' ? { scribbleStatus: room.scribble?.status || 'waiting' } : {}),
    notificationsEnabled: !room.isDefault && Boolean(room.notificationsEnabled),
    profanityFilterEnabled: Boolean(room.isDefault || room.profanityFilterEnabled),
    ...(canManage && room.isStaff ? { staffMemberIds: memberIds } : {}),
    canManage,
    bannerText: room.bannerText || '', bannerImageUrl: room.bannerImageUrl || ''
  };
}

export async function GET(request: NextRequest) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    await connectDB();
    const userId = new mongoose.Types.ObjectId(current._id.toString());
    const isAdmin = hasAdminAccess(current);
    await Promise.all([
      ensureLoungeMembership(userId.toString()),
      ensureStaffRoomMembership(userId.toString(), isAdmin),
    ]);
    const rooms = await ChatRoom.find({
      deletedAt: null,
      isAdult: { $ne: true },
      roomType: { $nin: ['video', 'voice', 'watch'] },
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    })
      .select('+passwordHash')
      .sort({ isDefault: -1, isStaff: -1, name: 1 })
      .lean();
    const snapshot = await getCachedPresenceSnapshot();
    const countMap = new Map(roomCountsForUser(snapshot, userId.toString()).map(entry => [entry.roomId, entry.onlineCount]));
    return NextResponse.json({
      success: true,
      rooms: rooms.map(room => serializeRoom(room, userId.toString(), isAdmin, countMap.get(String(room._id)) ?? 0)),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Chatroom rooms list failed:', error);
    return NextResponse.json({ error: 'Unable to load rooms.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const current = await getRequestUser(request);
  if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasAdminAccess(current)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Check the room settings.' }, { status: 400 });
  try {
    await connectDB();
    const adminId = new mongoose.Types.ObjectId(current._id.toString());
    const passwordHash = parsed.data.visibility === 'private' ? await bcrypt.hash(parsed.data.password, 10) : '';
    const now = new Date();
    const room = await ChatRoom.create({
      name: parsed.data.name, description: parsed.data.description, visibility: parsed.data.visibility,
      roomType: parsed.data.roomType,
      icon: parsed.data.icon, bannerText: parsed.data.bannerText, bannerImageUrl: parsed.data.bannerImageUrl,
      notificationsEnabled: parsed.data.notificationsEnabled,
      profanityFilterEnabled: parsed.data.profanityFilterEnabled,
      passwordHash,
      ...(passwordHash ? { passwordUpdatedAt: now, passwordPasses: [{ userId: adminId, grantedAt: now }] } : {}),
      invitedMembers: [], members: [adminId], createdBy: adminId,
      expiresAt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)
    });
    return NextResponse.json({ success: true, room: serializeRoom(room, adminId.toString(), true, 0) }, { status: 201 });
  } catch (error) {
    console.error('Chatroom room create failed:', error);
    return NextResponse.json({ error: 'Unable to create room.' }, { status: 500 });
  }
}
