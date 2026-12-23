import mongoose from 'mongoose';
import { sortUsersByRank } from '@/lib/badges';
import { isLiveBotOnline } from '@/lib/liveBots';
import type { UserStatus } from '@/lib/profile';
import ChatRoom from '@/models/ChatRoom';
import LiveBot from '@/models/LiveBot';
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
  activeRoomId: { type: String, default: '' },
  inLiveGame: { type: Boolean, default: false },
  updatedAt: { type: Date, default: Date.now },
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
  online?: boolean;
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
    const [presenceRows, rooms] = await Promise.all([
      ChatPresenceModel.find({ expiresAt: { $gt: new Date() } })
        .select('userId activeRoomId inLiveGame updatedAt')
        .sort({ updatedAt: 1 })
        .lean(),
      ChatRoom.find({ deletedAt: null, isAdult: { $ne: true } }).select('_id isStaff members').lean(),
    ]);
    const onlineSet = new Set<string>();
    const liveUsers = new Set<string>();
    const userActiveRoom = new Map<string, string>();
    for (const row of presenceRows) {
      const uid = String(row.userId);
      onlineSet.add(uid);
      if (row.inLiveGame) {
        liveUsers.add(uid);
      }
      if (typeof row.activeRoomId === 'string' && row.activeRoomId) {
        userActiveRoom.set(uid, row.activeRoomId);
      }
    }
    const userIds = [...onlineSet];
    const serializedRooms = rooms.map(room => {
      const roomId = room._id.toString();
      const memberIds = (room.members || []).map((id: mongoose.Types.ObjectId) => id.toString());
      const memberSet = new Set(memberIds);
      let onlineCount = 0;
      for (const uid of onlineSet) {
        if (!liveUsers.has(uid) && userActiveRoom.get(uid) === roomId && memberSet.has(uid)) {
          onlineCount += 1;
        }
      }
      return {
        id: roomId,
        isStaff: Boolean(room.isStaff),
        memberIds,
        onlineCount,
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
        const bots = await LiveBot.find({ userId: { $in: rows.map(row => row._id) } })
          .select('userId availability onlineUntil dailyStart dailyEnd timezone')
          .lean();
        const botsByUserId = new Map(bots.map(bot => [bot.userId.toString(), bot]));
        const users = sortUsersByRank(
          rows.map(row => ({
            id: row._id.toString(),
            username: row.username,
            profileImage: row.profileImage || '',
            gender: row.gender || '',
            badges: row.badges || [],
            role: row.role || 'user',
            status: botsByUserId.has(row._id.toString())
              ? (isLiveBotOnline(botsByUserId.get(row._id.toString())!) ? 'free' : 'offline')
              : row.status || 'free',
            ...(botsByUserId.has(row._id.toString())
              ? { online: isLiveBotOnline(botsByUserId.get(row._id.toString())!) }
              : {}),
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
    .map(item => `${item.id}:${item.username}:${item.profileImage}:${item.gender}:${item.badges.join(',')}:${item.role}:${item.status}:${item.online ? 1 : 0}:${item.birthday || ''}`)
    .join('|');
  return { users, signature };
}
