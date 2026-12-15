import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import ChatRoom from '@/models/ChatRoom';
import User from '@/models/User';

export const ROOM_PASS_TTL_MS = 24 * 60 * 60 * 1000;

export interface RoomPassLike {
  members?: Array<mongoose.Types.ObjectId | string>;
  isStaff?: boolean;
  passwordHash?: string;
  passwordUpdatedAt?: Date | string | null;
  passwordPasses?: Array<{
    userId: mongoose.Types.ObjectId | string;
    grantedAt: Date | string;
  }>;
}

export function hasValidRoomPass(room: RoomPassLike, userId: string, nowMs = Date.now()): boolean {
  const isMember = Boolean(room.members?.some(id => id.toString() === userId));
  if (!isMember) return false;
  if (room.isStaff || !room.passwordHash) return true;

  const pass = room.passwordPasses?.find(entry => entry.userId.toString() === userId);
  if (!pass) return false;

  const grantedAtMs = new Date(pass.grantedAt).getTime();
  if (!Number.isFinite(grantedAtMs) || nowMs - grantedAtMs >= ROOM_PASS_TTL_MS) {
    return false;
  }

  if (room.passwordUpdatedAt) {
    const updatedAtMs = new Date(room.passwordUpdatedAt).getTime();
    if (Number.isFinite(updatedAtMs) && grantedAtMs < updatedAtMs) {
      return false;
    }
  }
  return true;
}

export async function ensureLoungeMembership(userId: string) {
  await connectDB();
  const memberId = new mongoose.Types.ObjectId(userId);
  let lounge = await ChatRoom.findOne({ isDefault: true }).select('_id members');
  if (!lounge) {
    try {
      lounge = await ChatRoom.create({
        name: 'Lounge',
        description: 'A room for everyone.',
        visibility: 'public',
        profanityFilterEnabled: true,
        members: [memberId],
        createdBy: memberId,
        isDefault: true,
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      lounge = await ChatRoom.findOne({ isDefault: true }).select('_id members');
    }
  }
  if (!lounge) throw new Error('Unable to initialize the default Lounge.');
  if (!lounge.members.some((id: mongoose.Types.ObjectId) => id.toString() === userId)) {
    await ChatRoom.updateOne({ _id: lounge._id }, { $addToSet: { members: memberId } });
  }
  return lounge;
}

export async function ensureAdultRoomMembership(userId: string) {
  await connectDB();
  const memberId = new mongoose.Types.ObjectId(userId);
  let adultRoom = await ChatRoom.findOne({ isAdult: true }).select('_id members');
  if (!adultRoom) {
    try {
      adultRoom = await ChatRoom.create({
        name: 'Adult Room',
        description: 'Unfiltered space for 18+ banter.',
        visibility: 'public',
        icon: 'heart',
        profanityFilterEnabled: false,
        members: [memberId],
        createdBy: memberId,
        isAdult: true,
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      adultRoom = await ChatRoom.findOne({ isAdult: true }).select('_id members');
    }
  }
  if (adultRoom && !adultRoom.members.some((id: mongoose.Types.ObjectId) => id.toString() === userId)) {
    await ChatRoom.updateOne({ _id: adultRoom._id }, { $addToSet: { members: memberId } });
  }
  return adultRoom;
}

export async function ensureStaffRoomMembership(userId: string, isAdmin: boolean) {
  await connectDB();
  const memberId = new mongoose.Types.ObjectId(userId);
  let staffRoom = await ChatRoom.findOne({ isStaff: true }).select('_id members');
  if (!staffRoom) {
    const adminIds = await User.find({ $or: [{ role: 'admin' }, { badges: 'queen' }] }).distinct('_id');
    const initialMembers = adminIds.length ? adminIds : isAdmin ? [memberId] : [];
    const createdBy = adminIds[0] || memberId;
    try {
      staffRoom = await ChatRoom.create({
        name: 'Staff Room',
        description: 'Private workspace for staff members.',
        visibility: 'private',
        icon: 'sparkles',
        members: initialMembers,
        invitedMembers: initialMembers,
        createdBy,
        isStaff: true
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      staffRoom = await ChatRoom.findOne({ isStaff: true }).select('_id members');
    }
  }
  if (staffRoom && isAdmin && !staffRoom.members.some((id: mongoose.Types.ObjectId) => id.toString() === userId)) {
    await ChatRoom.updateOne({ _id: staffRoom._id }, { $addToSet: { members: memberId } });
  }
  return staffRoom;
}

const DEFAULT_LIVE_ROOMS = [
  {
    name: 'Watch Party',
    description: 'Synchronized YouTube, screen share & live reaction bubbles.',
    roomType: 'watch' as const,
    icon: 'music' as const,
  },
  {
    name: 'Video Lounge',
    description: 'Zero-trace live WebRTC video & collaborative whiteboard.',
    roomType: 'video' as const,
    icon: 'sparkles' as const,
  },
  {
    name: 'Voice Stage',
    description: 'Zero-trace live spatial voice & collaborative whiteboard.',
    roomType: 'voice' as const,
    icon: 'coffee' as const,
  },
];

export async function ensureLiveRoomsMembership(userId: string) {
  await connectDB();
  const memberId = new mongoose.Types.ObjectId(userId);
  await Promise.all(
    DEFAULT_LIVE_ROOMS.map(async spec => {
      let room = await ChatRoom.findOne({ roomType: spec.roomType, deletedAt: null }).select('_id members');
      if (!room) {
        room = await ChatRoom.create({
          name: spec.name,
          description: spec.description,
          visibility: 'public',
          roomType: spec.roomType,
          icon: spec.icon,
          profanityFilterEnabled: false,
          members: [memberId],
          createdBy: memberId,
        });
      } else if (!room.members.some((id: mongoose.Types.ObjectId) => id.toString() === userId)) {
        await ChatRoom.updateOne({ _id: room._id }, { $addToSet: { members: memberId } });
      }
    })
  );
}
