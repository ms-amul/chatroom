import mongoose from 'mongoose';
import { sortUsersByRank } from '@/lib/badges';
import type { UserStatus } from '@/lib/profile';
import ChatRoom from '@/models/ChatRoom';
import User from '@/models/User';

export const PRESENCE_GRACE_MS = 60_000;
export const PRESENCE_LEASE_MS = 65_000;
export const PRESENCE_WRITE_THROTTLE_MS = 40_000;

const PRESENCE_CACHE_TTL_MS = 4_000;
const ROSTER_CACHE_TTL_MS = 15_000;

const PresenceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  socketId: { type: String, required: true, unique: true },
  username: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export const ChatPresenceModel =
  mongoose.models.ChatroomPresence || mongoose.model('ChatroomPresence', PresenceSchema, 'chatroom_presence');

export interface CachedPresenceSnapshot {
  userIds: string[];
  onlineSet: Set<string>;
  rooms: Array<{
    id: string;
    isStaff: boolean;
    memberIds: string[];
    onlineCount: number;
  }>;
  cachedAt: number;
}

export interface RosterEntry {
  id: string;
  username: string;
  profileImage: string;
  gender: string;
  badges: string[];
  role: 'user' | 'admin';
  status: UserStatus;
  lastActive: string | null;
  birthday: string | null;
}

interface CachedRosterSnapshot {
  users: RosterEntry[];
  cachedAt: number;
}

const globalCache = globalThis as typeof globalThis & {
  __goszipPresenceCache?: CachedPresenceSnapshot | null;
  __goszipPresenceInflight?: Promise<CachedPresenceSnapshot> | null;
  __goszipRosterCache?: CachedRosterSnapshot | null;
  __goszipRosterInflight?: Promise<CachedRosterSnapshot> | null;
};

export function invalidatePresenceCache() {
  globalCache.__goszipPresenceCache = null;
}

export function invalidateRosterCache() {
  globalCache.__goszipRosterCache = null;
}

export async function getCachedPresenceSnapshot(forceRefresh = false): Promise<CachedPresenceSnapshot> {
  const now = Date.now();
  const cached = globalCache.__goszipPresenceCache;
  if (!forceRefresh && cached && now - cached.cachedAt < PRESENCE_CACHE_TTL_MS) {
    return cached;
  }
  if (!forceRefresh && globalCache.__goszipPresenceInflight) {
    return globalCache.__goszipPresenceInflight;
  }

  const pending = (async () => {
    const [activeIds, rooms] = await Promise.all([
      ChatPresenceModel.find({ expiresAt: { $gt: new Date() } }).distinct('userId'),
      ChatRoom.find({ deletedAt: null }).select('_id isStaff members').lean(),
    ]);
    const userIds = activeIds.map((id: mongoose.Types.ObjectId) => id.toString());
    const onlineSet = new Set(userIds);
    const serializedRooms = rooms.map(room => {
      const memberIds = (room.members || []).map((id: mongoose.Types.ObjectId) => id.toString());
      return {
        id: room._id.toString(),
        isStaff: Boolean(room.isStaff),
        memberIds,
        onlineCount: memberIds.filter((id: string) => onlineSet.has(id)).length,
      };
    });
    const nextSnapshot: CachedPresenceSnapshot = {
      userIds,
      onlineSet,
      rooms: serializedRooms,
      cachedAt: Date.now(),
    };
    globalCache.__goszipPresenceCache = nextSnapshot;
    return nextSnapshot;
  })().finally(() => {
    globalCache.__goszipPresenceInflight = null;
  });

  globalCache.__goszipPresenceInflight = pending;
  return pending;
}

export function roomCountsForUser(snapshot: CachedPresenceSnapshot, userId: string) {
  return snapshot.rooms
    .filter(room => !room.isStaff || room.memberIds.includes(userId))
    .map(room => ({ roomId: room.id, onlineCount: room.onlineCount }));
}

interface RawRosterUser {
  _id: mongoose.Types.ObjectId;
  username: string;
  profileImage?: string;
  gender?: string;
  badges?: string[];
  role?: 'user' | 'admin';
  status?: UserStatus;
  lastActive?: Date | null;
  dateOfBirth?: Date | null;
}

export async function getCachedUserRoster(excludeUserId: string) {
  const now = Date.now();
  let roster = globalCache.__goszipRosterCache;
  if (!roster || now - roster.cachedAt >= ROSTER_CACHE_TTL_MS) {
    if (!globalCache.__goszipRosterInflight) {
      globalCache.__goszipRosterInflight = (async () => {
        const rows = (await User.find({})
          .select('_id username profileImage gender badges dateOfBirth role status lastActive')
          .sort({ username: 1 })
          .lean()) as unknown as RawRosterUser[];
        const users = sortUsersByRank(
          rows.map(row => ({
            id: row._id.toString(),
            username: row.username,
            profileImage: row.profileImage || '',
            gender: row.gender || '',
            badges: row.badges || [],
            role: row.role || 'user',
            status: row.status || 'free',
            lastActive: row.lastActive ? new Date(row.lastActive).toISOString() : null,
            birthday: row.dateOfBirth ? new Date(row.dateOfBirth).toISOString().slice(5, 10) : null,
          }))
        );
        const snapshot: CachedRosterSnapshot = { users, cachedAt: Date.now() };
        globalCache.__goszipRosterCache = snapshot;
        return snapshot;
      })().finally(() => {
        globalCache.__goszipRosterInflight = null;
      });
    }
    roster = await globalCache.__goszipRosterInflight;
  }

  const users = roster.users.filter(item => item.id !== excludeUserId);
  const signature = users
    .map(item => `${item.id}:${item.username}:${item.profileImage}:${item.gender}:${item.badges.join(',')}:${item.role}:${item.status}:${item.birthday || ''}`)
    .join('|');
  return { users, signature };
}
