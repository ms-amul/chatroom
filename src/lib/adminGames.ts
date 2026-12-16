import mongoose from 'mongoose';
import { isGameFinished, type ChatGameState } from '@/lib/games';
import {
  broadcastDirectMessageDeleted,
  broadcastRoomMessageDeleted,
  broadcastRoomScribbleStatus,
} from '@/lib/realtimeHub';
import ChatMessage from '@/models/ChatMessage';
import ChatRoom from '@/models/ChatRoom';
import ChatRoomMessage from '@/models/ChatRoomMessage';
import { LiveRoomPeer, LiveSignalEvent } from '@/models/LiveSignal';

export type AdminGameSource = 'live' | 'scribble' | 'dm' | 'room_msg';
export type AdminGameStatus = 'running' | 'stale' | 'done';

export interface AdminGameEntry {
  id: string;
  source: AdminGameSource;
  kind: string;
  title: string;
  subtitle: string;
  status: AdminGameStatus;
  players: string[];
  playerCount: number;
  winnerName: string | null;
  href?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminGamesSummary {
  total: number;
  running: number;
  stale: number;
  done: number;
  liveCount: number;
  scribbleCount: number;
  chatCount: number;
  livePeers: number;
}

const CHAT_GAME_STALE_MS = 30 * 60 * 1000;
const SCRIBBLE_STALE_MS = 15 * 60 * 1000;
const LIVE_STALE_MS = 10 * 60 * 1000;

const CHAT_KIND_LABELS: Record<string, string> = {
  tictactoe: 'Tic-Tac-Toe',
  rps: 'Rock Paper Scissors',
  dice: 'Roll a Die',
  coin: 'Coin Flip',
  bingo: 'Bingo 5x5',
  twotruths: '2 Truths & a Lie',
  blackjack: 'Blackjack',
  uno: 'Uno Lite',
  memory: 'Memory Match',
  ludo: 'Mini Ludo',
  checkers: 'Checkers',
  connect4: 'Connect 4',
  scramble: 'Word Scramble',
  poll: 'Quick Poll',
};

function livePrefixMeta(roomId: string): { kind: string; title: string; isGame: boolean } {
  if (roomId.startsWith('u-')) return { kind: 'uno', title: 'Full UNO', isGame: true };
  if (roomId.startsWith('l-')) return { kind: 'ludo', title: 'Classic Ludo', isGame: true };
  if (roomId.startsWith('k-')) return { kind: 'snakes', title: 'Snakes & Ladders', isGame: true };
  if (roomId.startsWith('s-')) return { kind: 'space', title: 'Space Shuttle Fighter', isGame: true };
  if (roomId.startsWith('b-')) return { kind: 'whiteboard', title: 'Collaborative Whiteboard', isGame: false };
  if (roomId.startsWith('w-')) return { kind: 'watch', title: 'Watch Party', isGame: false };
  if (roomId.startsWith('v-')) return { kind: 'video', title: 'Video Room', isGame: false };
  if (roomId.startsWith('a-')) return { kind: 'voice', title: 'Voice Room', isGame: false };
  return { kind: 'live', title: 'Live Session', isGame: false };
}

export async function getAdminGamesSnapshot(): Promise<{
  games: AdminGameEntry[];
  summary: AdminGamesSummary;
}> {
  const now = new Date();
  const nowMs = now.getTime();

  const [livePeersRaw, liveEventsRaw, scribbleRoomsRaw, dmGamesRaw, roomGamesRaw] = await Promise.all([
    LiveRoomPeer.find().lean(),
    LiveSignalEvent.find().sort({ createdAt: -1 }).limit(300).lean(),
    ChatRoom.find({ roomType: 'scribble', deletedAt: null })
      .populate('createdBy', 'username')
      .select('name visibility createdBy members scribble createdAt updatedAt')
      .lean(),
    ChatMessage.find({ game: { $ne: null } })
      .select('_id senderUsername game sentAt')
      .sort({ sentAt: -1 })
      .limit(120)
      .lean(),
    ChatRoomMessage.find({ game: { $ne: null } })
      .select('_id roomId senderUsername game sentAt')
      .sort({ sentAt: -1 })
      .limit(120)
      .lean(),
  ]);

  const entries: AdminGameEntry[] = [];

  // 1. Live Studio Rooms & Games (grouped by roomId)
  const liveRoomsMap = new Map<
    string,
    {
      activePeers: Array<{ username: string; updatedAt: number; joinedAt: number }>;
      latestEventAt: number;
      firstEventAt: number;
      latestGameState: Record<string, unknown> | null;
      latestActors: Set<string>;
    }
  >();

  const ensureLiveRoom = (roomId: string) => {
    let bucket = liveRoomsMap.get(roomId);
    if (!bucket) {
      bucket = {
        activePeers: [],
        latestEventAt: 0,
        firstEventAt: Number.MAX_SAFE_INTEGER,
        latestGameState: null,
        latestActors: new Set<string>(),
      };
      liveRoomsMap.set(roomId, bucket);
    }
    return bucket;
  };

  let activeLivePeersTotal = 0;
  for (const peer of livePeersRaw) {
    const expiresAtMs = peer.expiresAt ? new Date(peer.expiresAt).getTime() : 0;
    const updatedAtMs = peer.updatedAt ? new Date(peer.updatedAt).getTime() : nowMs;
    const joinedAtMs = peer.joinedAt ? new Date(peer.joinedAt).getTime() : updatedAtMs;
    const bucket = ensureLiveRoom(peer.roomId);
    if (expiresAtMs > nowMs) {
      activeLivePeersTotal += 1;
      bucket.activePeers.push({
        username: peer.username,
        updatedAt: updatedAtMs,
        joinedAt: joinedAtMs,
      });
    }
    bucket.latestEventAt = Math.max(bucket.latestEventAt, updatedAtMs);
    bucket.firstEventAt = Math.min(bucket.firstEventAt, joinedAtMs);
  }

  for (const ev of liveEventsRaw) {
    const createdAtMs = ev.createdAt ? new Date(ev.createdAt).getTime() : nowMs;
    const bucket = ensureLiveRoom(ev.roomId);
    bucket.latestEventAt = Math.max(bucket.latestEventAt, createdAtMs);
    bucket.firstEventAt = Math.min(bucket.firstEventAt, createdAtMs);
    if (ev.fromUsername) bucket.latestActors.add(ev.fromUsername);
    if (ev.type === 'game:state' && !bucket.latestGameState && ev.payload && typeof ev.payload === 'object') {
      const payloadObj = ev.payload as { state?: unknown };
      if (payloadObj.state && typeof payloadObj.state === 'object') {
        bucket.latestGameState = payloadObj.state as Record<string, unknown>;
      }
    }
  }

  for (const [roomId, bucket] of liveRoomsMap.entries()) {
    const meta = livePrefixMeta(roomId);
    const activeNames = bucket.activePeers.map(p => p.username);
    const allNames = activeNames.length > 0 ? activeNames : [...bucket.latestActors];
    const gs = bucket.latestGameState;
    const winnerName = typeof gs?.winnerName === 'string' && gs.winnerName ? gs.winnerName : null;
    const isStarted = Boolean(gs?.started);
    const lastTouch = bucket.latestEventAt || nowMs;
    const firstTouch = bucket.firstEventAt === Number.MAX_SAFE_INTEGER ? lastTouch : bucket.firstEventAt;

    let status: AdminGameStatus;
    if (gs?.winnerId || winnerName) {
      status = 'done';
    } else if (bucket.activePeers.length > 0 && nowMs - lastTouch <= LIVE_STALE_MS) {
      status = 'running';
    } else {
      status = 'stale';
    }

    const subtitle =
      status === 'done'
        ? `${meta.title} · Finished (${roomId})`
        : status === 'stale'
          ? `Stale ${meta.isGame ? 'game' : 'room'} · ${roomId}`
          : meta.isGame
            ? isStarted
              ? `Match in progress · ${roomId}`
              : `Waiting lobby · ${roomId}`
            : `Live room · ${roomId}`;

    entries.push({
      id: roomId,
      source: 'live',
      kind: meta.kind,
      title: meta.title,
      subtitle,
      status,
      players: allNames,
      playerCount: bucket.activePeers.length,
      winnerName,
      href: `/live/${encodeURIComponent(roomId)}`,
      createdAt: new Date(firstTouch).toISOString(),
      updatedAt: new Date(lastTouch).toISOString(),
    });
  }

  // 2. Scribble Rooms
  for (const room of scribbleRoomsRaw) {
    const scribble = (room.scribble || {}) as {
      status?: 'waiting' | 'playing' | 'ended';
      round?: number;
      maxRounds?: number;
      scores?: Record<string, { username?: string; score?: number }>;
    };
    const updatedMs = room.updatedAt ? new Date(room.updatedAt).getTime() : nowMs;
    const createdMs = room.createdAt ? new Date(room.createdAt).getTime() : updatedMs;
    const scribbleStatus = scribble.status || 'waiting';

    let status: AdminGameStatus = 'running';
    if (scribbleStatus === 'ended') {
      status = 'done';
    } else if (scribbleStatus === 'waiting' && nowMs - updatedMs > SCRIBBLE_STALE_MS) {
      status = 'stale';
    }

    const creator = room.createdBy as unknown as { username?: string } | null;
    const scoreEntries = Object.values(scribble.scores || {}).sort((a, b) => (b.score || 0) - (a.score || 0));
    const playerNames = scoreEntries.map(s => s.username).filter((n): n is string => Boolean(n));
    const topWinner = status === 'done' ? scoreEntries[0]?.username || null : null;

    entries.push({
      id: room._id.toString(),
      source: 'scribble',
      kind: 'scribble',
      title: room.name || 'Scribble Room',
      subtitle:
        status === 'done'
          ? 'Scribble · Ended'
          : status === 'stale'
            ? `Scribble · Stale lobby (${room.visibility})`
            : scribbleStatus === 'playing'
              ? `Scribble · Round ${scribble.round || 1}/${scribble.maxRounds || 3}`
              : `Scribble · Waiting lobby (${room.visibility})`,
      status,
      players: playerNames.length ? playerNames : creator?.username ? [creator.username] : [],
      playerCount: Array.isArray(room.members) ? room.members.length : playerNames.length,
      winnerName: topWinner,
      href: `/chat?tab=rooms&room=${room._id.toString()}`,
      createdAt: new Date(createdMs).toISOString(),
      updatedAt: new Date(updatedMs).toISOString(),
    });
  }

  // 3. Direct Chat & Room Chat Embedded Games
  const mapChatGame = (
    doc: { _id: { toString(): string }; senderUsername?: string; game?: unknown; sentAt?: Date; roomId?: { toString(): string } },
    source: 'dm' | 'room_msg'
  ) => {
    const game = doc.game as ChatGameState | null;
    if (!game || !game.kind) return;
    const sentMs = doc.sentAt ? new Date(doc.sentAt).getTime() : nowMs;
    const finished = isGameFinished(game);
    const status: AdminGameStatus = finished ? 'done' : nowMs - sentMs > CHAT_GAME_STALE_MS ? 'stale' : 'running';

    const playerSet = new Set<string>();
    if (game.xName) playerSet.add(game.xName);
    if (game.oName) playerSet.add(game.oName);
    if (doc.senderUsername) playerSet.add(doc.senderUsername);
    if (Array.isArray(game.rolls)) {
      for (const r of game.rolls) {
        if (r?.username) playerSet.add(r.username);
      }
    }

    const label = CHAT_KIND_LABELS[game.kind] || game.kind;
    entries.push({
      id: doc._id.toString(),
      source,
      kind: game.kind,
      title: label,
      subtitle: `${source === 'dm' ? 'Personal DM game' : 'Room chat game'} · by ${doc.senderUsername || 'member'}`,
      status,
      players: [...playerSet],
      playerCount: Math.max(1, playerSet.size),
      winnerName: game.winnerName || (game.draw ? 'Draw' : null),
      ...(source === 'room_msg' && doc.roomId ? { href: `/chat?tab=rooms&room=${doc.roomId.toString()}` } : {}),
      createdAt: new Date(sentMs).toISOString(),
      updatedAt: new Date(sentMs).toISOString(),
    });
  };

  for (const doc of dmGamesRaw) mapChatGame(doc, 'dm');
  for (const doc of roomGamesRaw) mapChatGame(doc, 'room_msg');

  const statusRank: Record<AdminGameStatus, number> = { running: 0, stale: 1, done: 2 };
  entries.sort((a, b) => {
    const rankDiff = statusRank[a.status] - statusRank[b.status];
    if (rankDiff !== 0) return rankDiff;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const summary: AdminGamesSummary = {
    total: entries.length,
    running: entries.filter(g => g.status === 'running').length,
    stale: entries.filter(g => g.status === 'stale').length,
    done: entries.filter(g => g.status === 'done').length,
    liveCount: entries.filter(g => g.source === 'live').length,
    scribbleCount: entries.filter(g => g.source === 'scribble').length,
    chatCount: entries.filter(g => g.source === 'dm' || g.source === 'room_msg').length,
    livePeers: activeLivePeersTotal,
  };

  return { games: entries, summary };
}

export async function deleteAdminGameItem(source: AdminGameSource, id: string): Promise<boolean> {
  if (!id) return false;
  if (source === 'live') {
    const [pRes, eRes] = await Promise.all([
      LiveRoomPeer.deleteMany({ roomId: id }),
      LiveSignalEvent.deleteMany({ roomId: id }),
    ]);
    return (pRes.deletedCount || 0) + (eRes.deletedCount || 0) > 0;
  }

  if (!mongoose.Types.ObjectId.isValid(id)) return false;

  if (source === 'scribble') {
    const room = await ChatRoom.findOneAndUpdate(
      { _id: id, roomType: 'scribble', deletedAt: null },
      { $set: { deletedAt: new Date(), 'scribble.status': 'ended' } },
      { new: true }
    );
    if (!room) return false;
    broadcastRoomScribbleStatus(id, 'ended');
    return true;
  }

  if (source === 'dm') {
    const msg = await ChatMessage.findByIdAndDelete(id).lean();
    if (!msg) return false;
    broadcastDirectMessageDeleted(msg.senderId.toString(), msg.recipientId.toString(), id);
    return true;
  }

  if (source === 'room_msg') {
    const msg = await ChatRoomMessage.findByIdAndDelete(id).lean();
    if (!msg) return false;
    broadcastRoomMessageDeleted(msg.roomId.toString(), id);
    return true;
  }

  return false;
}

export async function bulkDeleteAdminGames(scope: 'stale' | 'done' | 'all'): Promise<number> {
  if (scope === 'all') {
    const [dmRes, rmRes, scribbleRes, peerRes, eventRes] = await Promise.all([
      ChatMessage.deleteMany({ game: { $ne: null } }),
      ChatRoomMessage.deleteMany({ game: { $ne: null } }),
      ChatRoom.updateMany(
        { roomType: 'scribble', deletedAt: null },
        { $set: { deletedAt: new Date(), 'scribble.status': 'ended' } }
      ),
      LiveRoomPeer.deleteMany({}),
      LiveSignalEvent.deleteMany({}),
    ]);
    return (
      (dmRes.deletedCount || 0) +
      (rmRes.deletedCount || 0) +
      (scribbleRes.modifiedCount || 0) +
      (peerRes.deletedCount || 0) +
      (eventRes.deletedCount || 0)
    );
  }

  const { games } = await getAdminGamesSnapshot();
  const targets = games.filter(g => g.status === scope);
  let deleted = 0;
  for (const item of targets) {
    const ok = await deleteAdminGameItem(item.source, item.id);
    if (ok) deleted += 1;
  }
  return deleted;
}
