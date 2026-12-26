import mongoose from 'mongoose';
import { upgradeWebSocket, type WebSocketData } from '@vercel/functions';
import type { NextRequest } from 'next/server';
import { getRequestNetworkInfo } from '@/lib/networkInfo';
import { hasAdminAccess } from '@/lib/badges';
import { verifyToken } from '@/lib/auth';
import { hasValidRoomPass } from '@/lib/chatRooms';
import { createLiveBotAutoReply } from '@/lib/liveBots';
import { GUEST_INACTIVITY_LIMIT_MS } from '@/lib/guestAccountPolicy';
import { connectDB } from '@/lib/mongodb';
import ChatMessage from '@/models/ChatMessage';
import ChatRoom from '@/models/ChatRoom';
import ChatRoomMessage from '@/models/ChatRoomMessage';
import AdminBroadcast from '@/models/AdminBroadcast';
import LiveBot from '@/models/LiveBot';
import { SiteTheme } from '@/models/SiteTheme';
import User from '@/models/User';
import { isValidSidebarWeatherPreset } from '@/lib/siteTheme';
import { sanitizeReplyTo } from '@/lib/reply';
import { sanitizeGameForClient, type ChatGameState } from '@/lib/games';
import { serializeScribbleState } from '@/lib/scribble';
import { hydrateMessageMedia, type StoredMediaMeta } from '@/lib/mediaStorage';
import {
  ChatPresenceModel,
  getCachedPresenceSnapshot,
  getCachedUserRoster,
  invalidatePresenceCache,
  PRESENCE_GRACE_MS,
  PRESENCE_LEASE_MS,
  PRESENCE_WRITE_THROTTLE_MS,
  roomCountsForUser,
} from '@/lib/presenceCache';
import {
  liveRooms,
  localPeers,
  rememberDeliveredId,
  removePeerFromAllLiveRooms,
  removePeerFromLiveRoom,
  sendSocketEvent as send,
  type RealtimeSocket as HubRealtimeSocket,
} from '@/lib/realtimeHub';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Vercel function instances do not share the in-memory realtime hub. This
// database cursor poll is a low-frequency cross-instance backup; primary
// delivery happens immediately over WebSockets.
const pollIntervalMs = 4000;
const liveMediaMaxBytes = 1_048_576;

const allowedMediaTypes = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/x-wav'
]);

function realtimeCursorAt(timeMs = Date.now()) {
  const timestamp = Math.max(0, Math.floor(timeMs / 1000)).toString(16).padStart(8, '0');
  return new mongoose.Types.ObjectId(timestamp + '0000000000000000');
}

interface RealtimeSocket extends HubRealtimeSocket {
  on(event: 'message', handler: (data: WebSocketData) => void): void;
  on(event: 'close', handler: () => void): void;
}

function decodeMessage(data: WebSocketData) {
  if (typeof data === 'string') return data;
  if (Buffer.isBuffer(data)) return data.toString('utf8');
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString('utf8');
  if (Array.isArray(data)) return Buffer.concat(data).toString('utf8');
  return '';
}

function broadcastLocalPresence(senderSocketId: string, userId: string, online: boolean) {
  for (const [peerSocketId, peer] of localPeers.entries()) {
    if (peerSocketId !== senderSocketId && peer.userId !== userId) {
      send(peer.socket, { type: 'presence:update', userId, online });
    }
  }
}

export async function GET(request: NextRequest) {
  const network = getRequestNetworkInfo(request);
  return upgradeWebSocket((webSocket) => {
    const socket = webSocket as unknown as RealtimeSocket;
    const socketId = crypto.randomUUID();
    let user: { id: string; username: string; isAdmin: boolean } | null = null;
    let authTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => socket.close(4401, 'Authentication required'), 10_000);
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let polling = false;
    // ObjectIds from separate workers are not a safe global ordering cursor.
    // Re-read a short timestamp overlap and dedupe by message id instead.
    let lastMessageAt = new Date(Date.now() - 10_000);
    let lastRoomMessageAt = new Date(Date.now() - 10_000);
    let lastBroadcastId = realtimeCursorAt(Date.now() - 10_000);
    let previousOnlineIds = new Set<string>();
    let lastRoomCountsSig = '';
    let lastRosterSignature = '';
    let lastThemeVersion: number | null = null;
    let lastLeaseWriteAt = 0;
    const lastGameSignatures = new Map<string, string>();
    const lastScribbleSignatures = new Map<string, string>();
    const knownGameTargets = new Map<string, { peerIds?: [string, string]; roomId?: string }>();

    const touchPresenceLease = async (userId: string, force = false) => {
      const nowMs = Date.now();
      if (!force && nowMs - lastLeaseWriteAt < PRESENCE_WRITE_THROTTLE_MS) return;
      lastLeaseWriteAt = nowMs;
      await Promise.all([
        ChatPresenceModel.updateOne({ socketId }, { $set: { expiresAt: new Date(nowMs + PRESENCE_LEASE_MS) } }),
        User.updateOne({ _id: userId }, { $set: { lastActive: new Date(nowMs) } }),
      ]);
    };

    webSocket.on('message', async (data: WebSocketData) => {
      let message: Record<string, unknown>;
      try {
        message = JSON.parse(decodeMessage(data)) as Record<string, unknown>;
      } catch {
        send(socket, { type: 'chat:error', error: 'Invalid message format.' });
        return;
      }

      if (!user) {
        if (message.type !== 'auth' || typeof message.token !== 'string') {
          socket.close(4401, 'Authentication required');
          return;
        }
        const payload = verifyToken(message.token);
        if (!payload) {
          socket.close(4401, 'Invalid session');
          return;
        }

        try {
          await connectDB();
          if (payload.managedByAdminId) {
            const [admin, managedBot] = await Promise.all([
              User.findById(payload.managedByAdminId).select('role badges'),
              LiveBot.exists({ userId: payload.userId }),
            ]);
            if (!hasAdminAccess(admin) || !managedBot) {
              socket.close(4401, 'Managed bot session is no longer authorized');
              return;
            }
          }
          const now = new Date();
          const guestCutoff = new Date(now.getTime() - GUEST_INACTIVITY_LIMIT_MS);
          const account = await User.findOneAndUpdate(
            {
              _id: payload.userId,
              $or: [
                { isGuest: { $ne: true } },
                { isGuest: true, lastActive: { $gt: guestCutoff } },
                { isGuest: true, lastActive: null, createdAt: { $gt: guestCutoff } },
              ],
            },
            {
              $set: {
                lastActive: now,
                lastIp: network.ip,
                lastIpLocation: { city: network.city || '', region: network.region || '', country: network.country || '', latitude: network.latitude || '', longitude: network.longitude || '' },
              },
            },
            { new: true }
          ).select('_id username role badges');
          if (!account) {
            const expiredGuest = await User.exists({
              _id: payload.userId,
              isGuest: true,
              $or: [
                { lastActive: { $lte: guestCutoff } },
                { lastActive: null, createdAt: { $lte: guestCutoff } },
              ],
            });
            if (expiredGuest) {
              const { deleteUsersAndChats } = await import('@/lib/deleteUserData');
              await deleteUsersAndChats([payload.userId]);
            }
            socket.close(4401, expiredGuest ? 'Guest session expired' : 'Account no longer exists');
            return;
          }
          user = { id: account._id.toString(), username: account.username, isAdmin: hasAdminAccess(account) };
          const activeUserId = user.id;
          const memberRooms = await ChatRoom.find({ members: activeUserId, deletedAt: null })
            .select('_id members isStaff passwordHash passwordUpdatedAt passwordPasses')
            .lean();
          const joinedRoomIds = memberRooms.filter(room => hasValidRoomPass(room, activeUserId)).map(room => room._id);
          localPeers.set(socketId, { userId: user.id, isAdmin: user.isAdmin, socket, joinedRooms: new Set(joinedRoomIds.map(id => id.toString())), deliveredIds: new Set() });
          await ChatPresenceModel.create({ userId: user.id, socketId, username: user.username, expiresAt: new Date(Date.now() + PRESENCE_LEASE_MS) });
          lastLeaseWriteAt = Date.now();
          invalidatePresenceCache();
          const initialPresence = await getCachedPresenceSnapshot(true);
          previousOnlineIds = new Set(initialPresence.onlineSet);
          const initialRoomCounts = roomCountsForUser(initialPresence, user.id);
          lastRoomCountsSig = initialRoomCounts.map(c => `${c.roomId}:${c.onlineCount}`).join(',');
          const initialRoster = await getCachedUserRoster(user.id);
          lastRosterSignature = initialRoster.signature;
          lastMessageAt = new Date(Date.now() - 10_000);
          lastRoomMessageAt = new Date(Date.now() - 10_000);
          if (authTimer) clearTimeout(authTimer);
          authTimer = null;
          send(socket, { type: 'auth:ok', user });
          send(socket, { type: 'presence:list', userIds: initialPresence.userIds, roomOnlineCounts: initialRoomCounts });
          send(socket, { type: 'users:sync', users: initialRoster.users });
          broadcastLocalPresence(socketId, user.id, true);

          let pollTick = 0;
          pollTimer = setInterval(async () => {
            if (polling || !user || socket.readyState !== 1) return;
            polling = true;
            pollTick += 1;
            const runSlowChecks = pollTick === 1 || pollTick % 4 === 0;
            try {
              const now = new Date();
              await touchPresenceLease(user.id);
              const snapshot = await getCachedPresenceSnapshot();
              const onlineIds = snapshot.onlineSet;
              let presenceChanged = false;
              for (const id of onlineIds) {
                if (!previousOnlineIds.has(id)) {
                  presenceChanged = true;
                  send(socket, { type: 'presence:update', userId: id, online: true });
                }
              }
              for (const id of previousOnlineIds) {
                if (!onlineIds.has(id)) {
                  presenceChanged = true;
                  send(socket, { type: 'presence:update', userId: id, online: false });
                }
              }
              previousOnlineIds = new Set(onlineIds);
              const nextRoomCounts = roomCountsForUser(snapshot, user.id);
              const nextRoomCountsSig = nextRoomCounts.map(c => `${c.roomId}:${c.onlineCount}`).join(',');
              if (presenceChanged || nextRoomCountsSig !== lastRoomCountsSig) {
                lastRoomCountsSig = nextRoomCountsSig;
                send(socket, { type: 'presence:list', userIds: snapshot.userIds, roomOnlineCounts: nextRoomCounts });
              }

              if (runSlowChecks) {
                const roster = await getCachedUserRoster(user.id);
                if (roster.signature !== lastRosterSignature) {
                  lastRosterSignature = roster.signature;
                  send(socket, { type: 'users:sync', users: roster.users });
                }
              }

              const peer = localPeers.get(socketId);
              const newMessages = await ChatMessage.find({
                sentAt: { $gte: new Date(lastMessageAt.getTime() - 5_000) },
                $or: [{ senderId: user.id }, { recipientId: user.id }],
                expiresAt: { $gt: now }
              }).select('_id senderId recipientId senderUsername text effect media game replyTo sentAt expiresAt readAt')
                .sort({ sentAt: 1, _id: 1 }).limit(100).lean();
              for (const stored of newMessages) {
                const messageId = stored._id.toString();
                if (stored.sentAt > lastMessageAt) lastMessageAt = stored.sentAt;
                if (!peer || rememberDeliveredId(peer, messageId)) {
                  const hydratedMedia = hydrateMessageMedia(stored.media as StoredMediaMeta | null);
                  const sanitizedGame = stored.game ? sanitizeGameForClient(stored.game as ChatGameState) : undefined;
                  if (sanitizedGame) lastGameSignatures.set(messageId, JSON.stringify(sanitizedGame));
                  send(socket, { type: 'chat:message', message: {
                    id: messageId, senderId: stored.senderId.toString(), senderUsername: stored.senderUsername,
                    recipientId: stored.recipientId.toString(), text: stored.text || '',
                    ...(stored.effect ? { effect: stored.effect } : {}),
                    ...(hydratedMedia ? { media: hydratedMedia } : {}),
                    ...(sanitizedGame ? { game: sanitizedGame } : {}),
                    replyTo: sanitizeReplyTo(stored.replyTo), sentAt: stored.sentAt.toISOString(),
                    ...(stored.expiresAt ? { expiresAt: stored.expiresAt.toISOString() } : {})
                  } });
                }
                if (stored.recipientId.toString() === user.id && stored.readAt == null) {
                  const unreadCount = await ChatMessage.countDocuments({ senderId: stored.senderId, recipientId: user.id, readAt: null, expiresAt: { $gt: now } });
                  send(socket, { type: 'chat:unread', userId: stored.senderId.toString(), unreadCount });
                }
              }
              const memberRooms = await ChatRoom.find({ members: user.id, deletedAt: null })
                .select('_id members isStaff roomType passwordHash passwordUpdatedAt passwordPasses scribble')
                .lean();
              const activeUserId = user.id;
              const validRooms = memberRooms.filter(room => hasValidRoomPass(room, activeUserId));
              const joinedRooms = validRooms.map(room => room._id);
              if (peer) {
                peer.joinedRooms = new Set(joinedRooms.map(id => id.toString()));
              }
              for (const room of validRooms) {
                const roomMeta = room as { roomType?: string; scribble?: Record<string, unknown> | null };
                if (roomMeta.roomType !== 'scribble' || !roomMeta.scribble) continue;
                const rid = room._id.toString();
                const scribblePublic = serializeScribbleState(roomMeta.scribble, activeUserId);
                const sig = JSON.stringify(scribblePublic);
                const prevSig = lastScribbleSignatures.get(rid);
                lastScribbleSignatures.set(rid, sig);
                if (prevSig !== undefined && prevSig !== sig) {
                  send(socket, { type: 'scribble:event', roomId: rid, event: 'state', scribble: scribblePublic });
                  send(socket, { type: 'room:scribble:status', roomId: rid, status: scribblePublic.status });
                }
              }
              const newRoomMessages = joinedRooms.length ? await ChatRoomMessage.find({
                sentAt: { $gte: new Date(Math.max(lastRoomMessageAt.getTime() - 5_000, now.getTime() - 24 * 60 * 60 * 1000)) },
                roomId: { $in: joinedRooms }, expiresAt: { $gt: now }
              }).select('_id roomId senderId senderUsername anonymous text media game replyTo sentAt expiresAt')
                .sort({ sentAt: 1, _id: 1 }).limit(100).lean() : [];
              for (const stored of newRoomMessages) {
                const messageId = stored._id.toString();
                if (stored.sentAt > lastRoomMessageAt) lastRoomMessageAt = stored.sentAt;
                if (!peer || rememberDeliveredId(peer, messageId)) {
                  const hydratedMedia = hydrateMessageMedia(stored.media as StoredMediaMeta | null);
                  const sanitizedGame = stored.game ? sanitizeGameForClient(stored.game as ChatGameState) : undefined;
                  if (sanitizedGame) lastGameSignatures.set(messageId, JSON.stringify(sanitizedGame));
                  const isAnonymous = Boolean((stored as { anonymous?: boolean }).anonymous);
                  send(socket, { type: 'room:message', roomId: stored.roomId.toString(), message: {
                    id: messageId,
                    senderId: isAnonymous && !user.isAdmin ? 'anonymous' : stored.senderId.toString(),
                    senderUsername: isAnonymous && !user.isAdmin ? 'Anonymous' : stored.senderUsername,
                    ...(isAnonymous ? { anonymous: true } : {}),
                    ...(isAnonymous && user.isAdmin ? { anonymousAuthorUsername: stored.senderUsername } : {}),
                    text: stored.text || '',
                    ...(hydratedMedia ? { media: hydratedMedia } : {}),
                    ...(sanitizedGame ? { game: sanitizedGame } : {}),
                    replyTo: sanitizeReplyTo(stored.replyTo), sentAt: stored.sentAt.toISOString()
                  } });
                }
              }

              // Sync active/recent game move updates across workers or serverless instances
              const [dmGames, roomGames] = await Promise.all([
                ChatMessage.find({
                  $or: [{ senderId: user.id }, { recipientId: user.id }],
                  game: { $ne: null },
                  expiresAt: { $gt: now },
                })
                  .sort({ sentAt: -1 })
                  .limit(20)
                  .lean(),
                joinedRooms.length
                  ? ChatRoomMessage.find({
                      roomId: { $in: joinedRooms },
                      game: { $ne: null },
                      expiresAt: { $gt: now },
                    })
                      .sort({ sentAt: -1 })
                      .limit(20)
                      .lean()
                  : Promise.resolve([]),
              ]);

              const activeDmGameIds = new Set<string>();
              for (const g of dmGames) {
                const gid = g._id.toString();
                activeDmGameIds.add(gid);
                knownGameTargets.set(gid, { peerIds: [g.senderId.toString(), g.recipientId.toString()] });
                const sanitizedGame = g.game ? sanitizeGameForClient(g.game as ChatGameState) : undefined;
                if (!sanitizedGame) continue;
                const sig = JSON.stringify(sanitizedGame);
                const prevSig = lastGameSignatures.get(gid);
                lastGameSignatures.set(gid, sig);
                if (prevSig !== undefined && prevSig !== sig) {
                  const hydratedMedia = hydrateMessageMedia(g.media as StoredMediaMeta | null);
                  send(socket, {
                    type: 'chat:message:updated',
                    message: {
                      id: gid,
                      senderId: g.senderId.toString(),
                      recipientId: g.recipientId.toString(),
                      senderUsername: g.senderUsername,
                      text: g.text || '',
                      ...(hydratedMedia ? { media: hydratedMedia } : {}),
                      game: sanitizedGame,
                      replyTo: sanitizeReplyTo(g.replyTo),
                      sentAt: g.sentAt.toISOString(),
                    },
                  });
                }
              }

              const activeRoomGameIds = new Set<string>();
              for (const g of roomGames) {
                const gid = g._id.toString();
                activeRoomGameIds.add(gid);
                knownGameTargets.set(gid, { roomId: g.roomId.toString() });
                const sanitizedGame = g.game ? sanitizeGameForClient(g.game as ChatGameState) : undefined;
                if (!sanitizedGame) continue;
                const sig = JSON.stringify(sanitizedGame);
                const prevSig = lastGameSignatures.get(gid);
                lastGameSignatures.set(gid, sig);
                if (prevSig !== undefined && prevSig !== sig) {
                  const hydratedMedia = hydrateMessageMedia(g.media as StoredMediaMeta | null);
                  send(socket, {
                    type: 'room:message:updated',
                    roomId: g.roomId.toString(),
                    message: {
                      id: gid,
                      senderId: g.senderId.toString(),
                      senderUsername: g.senderUsername,
                      text: g.text || '',
                      ...(hydratedMedia ? { media: hydratedMedia } : {}),
                      game: sanitizedGame,
                      replyTo: sanitizeReplyTo(g.replyTo),
                      sentAt: g.sentAt.toISOString(),
                      roomId: g.roomId.toString(),
                    },
                  });
                }
              }

              // Emit live deletions if a previously seen game was deleted or auto-expired
              for (const [gid, target] of knownGameTargets.entries()) {
                if (target.peerIds && !activeDmGameIds.has(gid)) {
                  knownGameTargets.delete(gid);
                  lastGameSignatures.delete(gid);
                  send(socket, { type: 'chat:message:deleted', messageId: gid, peerIds: target.peerIds });
                } else if (target.roomId && !activeRoomGameIds.has(gid)) {
                  knownGameTargets.delete(gid);
                  lastGameSignatures.delete(gid);
                  send(socket, { type: 'room:message:deleted', roomId: target.roomId, messageId: gid });
                }
              }
              if (runSlowChecks) {
                const newBroadcasts = await AdminBroadcast.find({
                  _id: { $gt: lastBroadcastId },
                  expiresAt: { $gt: now },
                }).sort({ _id: 1 }).limit(10).lean();
                for (const b of newBroadcasts) {
                  const bId = b._id.toString();
                  lastBroadcastId = new mongoose.Types.ObjectId(bId);
                  if (!peer || rememberDeliveredId(peer, `broadcast:${bId}`)) {
                    send(socket, {
                      type: 'admin:broadcast',
                      broadcast: {
                        id: bId,
                        title: b.title || 'Goszip Announcement',
                        body: b.body,
                        sentByUsername: b.sentByUsername,
                        sentAt: b.sentAt.toISOString(),
                      },
                    });
                  }
                }

                const latestTheme = await SiteTheme.findOne({ key: 'global' })
                  .select('chatBgLight chatBgDark sidebarWeather version updatedAt')
                  .lean();
                const nextThemeVersion = typeof latestTheme?.version === 'number' ? latestTheme.version : 1;
                if (lastThemeVersion === null) {
                  lastThemeVersion = nextThemeVersion;
                } else if (nextThemeVersion !== lastThemeVersion) {
                  lastThemeVersion = nextThemeVersion;
                  send(socket, {
                    type: 'theme:updated',
                    theme: {
                      chatBgLight: typeof latestTheme?.chatBgLight === 'string' ? latestTheme.chatBgLight : '',
                      chatBgDark: typeof latestTheme?.chatBgDark === 'string' ? latestTheme.chatBgDark : '',
                      sidebarWeather: isValidSidebarWeatherPreset(latestTheme?.sidebarWeather)
                        ? latestTheme.sidebarWeather
                        : 'none',
                      version: nextThemeVersion,
                      updatedAt: latestTheme?.updatedAt ? new Date(latestTheme.updatedAt).toISOString() : '',
                    },
                  });
                }
              }
            } catch (error) {
              console.error('Chatroom realtime database poll failed:', error);
            } finally {
              polling = false;
            }
          }, pollIntervalMs);
        } catch (error) {
          console.error('Chatroom realtime auth failed:', error);
          send(socket, { type: 'chat:error', error: 'Realtime authentication failed.' });
          socket.close(1011, 'Realtime service unavailable');
        }
        return;
      }

      if (message.type === 'heartbeat') {
        try {
          if (Date.now() - lastLeaseWriteAt >= PRESENCE_WRITE_THROTTLE_MS) {
            await connectDB();
            await touchPresenceLease(user.id);
          }
        } catch (error) {
          console.error('Chatroom presence heartbeat failed:', error);
        }
        return;
      }

      if (message.type === 'room:join' && typeof message.roomId === 'string' && mongoose.isValidObjectId(message.roomId)) {
        try {
          await connectDB();
          const roomDoc = await ChatRoom.findOne({
            _id: message.roomId,
            deletedAt: null,
            $or: [{ members: user.id }, { visibility: 'public', isStaff: { $ne: true } }],
          })
            .select('_id members visibility isStaff passwordHash passwordUpdatedAt passwordPasses')
            .lean();
          if (roomDoc && hasValidRoomPass(roomDoc, user.id)) {
            localPeers.get(socketId)?.joinedRooms.add(message.roomId);
            await ChatPresenceModel.updateOne(
              { socketId },
              { $set: { activeRoomId: message.roomId, inLiveGame: false, updatedAt: new Date() } }
            );
            invalidatePresenceCache();
          }
        } catch (error) {
          console.error('Unable to join live room:', error);
        }
        return;
      }

      if (message.type === 'media:live') {
        const peer = localPeers.get(socketId);
        const mediaId = typeof message.mediaId === 'string' ? message.mediaId.slice(0, 64) : '';
        const mimeType = typeof message.mimeType === 'string' ? message.mimeType.toLowerCase() : '';
        const payload = typeof message.payload === 'string' ? message.payload : '';
        const roomId = typeof message.roomId === 'string' && mongoose.isValidObjectId(message.roomId) ? message.roomId : '';
        const recipientId = typeof message.recipientId === 'string' && mongoose.isValidObjectId(message.recipientId) ? message.recipientId : '';
        const kind = mimeType.startsWith('image/') ? 'image' : mimeType.startsWith('audio/') ? 'audio' : '';
        const approxBytes = Math.floor(payload.length * 3 / 4);
        if (!peer || !mediaId || !kind || !allowedMediaTypes.has(mimeType) || !payload || approxBytes > liveMediaMaxBytes || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) {
          send(socket, { type: 'media:status', mediaId, success: false, error: 'Choose a supported image or audio file under 1 MB.' });
          return;
        }
        if ((!roomId && (!recipientId || recipientId === user.id)) || (Boolean(roomId) === Boolean(recipientId))) {
          send(socket, { type: 'media:status', mediaId, success: false, error: 'Choose a valid chat for this live media.' });
          return;
        }
        if (roomId) {
          const activeMembership = peer.joinedRooms.has(roomId) && await ChatRoom.exists({ _id: roomId, members: user.id, deletedAt: null });
          if (!activeMembership) {
            send(socket, { type: 'media:status', mediaId, success: false, error: 'Join an active room before sharing media.' });
            return;
          }
        }
        const targets = [...localPeers.entries()].filter(([id, candidate]) => id !== socketId && candidate.socket.readyState === 1 && (roomId
          ? candidate.joinedRooms.has(roomId)
          : candidate.userId === recipientId));
        if (!targets.length) {
          send(socket, { type: 'media:status', mediaId, success: false, error: 'They are not reachable on this live connection. The file was not saved anywhere.' });
          return;
        }
        const media = { id: mediaId, kind, mimeType, name: typeof message.name === 'string' ? message.name.replace(/[<>\r\n]/g, '').slice(0, 80) : 'Shared media', payload };
        for (const [, target] of targets) send(target.socket, { type: 'media:live', media, roomId: roomId || null, recipientId: recipientId || null, senderId: user.id, senderUsername: user.username, sentAt: new Date().toISOString() });
        send(socket, { type: 'media:status', mediaId, success: true });
        return;
      }

      if (message.type === 'chat:send') {
        const recipientId = typeof message.recipientId === 'string' ? message.recipientId : '';
        const text = typeof message.text === 'string' ? message.text.trim() : '';
        const clientId = typeof message.clientId === 'string' ? message.clientId : '';
        if (!mongoose.isValidObjectId(recipientId) || recipientId === user.id) {
          send(socket, { type: 'chat:sent', clientId, success: false, error: 'Invalid recipient.' });
          return;
        }
        if (!text || text.length > 2000) {
          send(socket, { type: 'chat:sent', clientId, success: false, error: 'Messages must be between 1 and 2000 characters.' });
          return;
        }

        try {
          await connectDB();
          const recipient = await User.findById(recipientId).select('_id status username').lean() as { _id: mongoose.Types.ObjectId; status?: string; username: string } | null;
          if (!recipient) {
            send(socket, { type: 'chat:sent', clientId, success: false, error: 'User not found.' });
            return;
          }
          if (recipient.status === 'dnd') {
            const peerSentFirst = await ChatMessage.exists({
              senderId: recipient._id,
              recipientId: user.id,
              expiresAt: { $gt: new Date() },
            });
            if (!peerSentFirst) {
              send(socket, {
                type: 'chat:sent',
                clientId,
                success: false,
                error: 'This user is on DND. Ask them in the Lounge first — that is the only way to contact them until they message you here.',
              });
              return;
            }
          }
          await ChatMessage.create({ senderId: user.id, senderUsername: user.username, recipientId, text });
          void createLiveBotAutoReply({
              botUserId: recipient._id.toString(),
              botUsername: recipient.username,
              recipientId: user.id,
              message: text,
            }).catch(error => {
              console.error('Live bot realtime greeting reply failed:', error);
            });
          send(socket, { type: 'chat:sent', clientId, success: true });
        } catch (error) {
          console.error('Unable to save Chatroom message:', error);
          send(socket, { type: 'chat:sent', clientId, success: false, error: 'Message could not be saved.' });
        }
        return;
      }

      if (message.type === 'chat:active') {
        const peerId = typeof message.userId === 'string' && mongoose.isValidObjectId(message.userId) && message.userId !== user.id
          ? message.userId
          : '';
        try {
          await connectDB();
          if (peerId && !(await User.exists({ _id: peerId }))) return;
          await ChatPresenceModel.updateOne(
            { socketId },
            { $set: { activeConversationId: peerId, updatedAt: new Date() } }
          );
        } catch (error) {
          console.error('Unable to update active chat presence:', error);
        }
        return;
      }

      if (message.type === 'chat:read' && typeof message.userId === 'string' && mongoose.isValidObjectId(message.userId)) {
        try {
          await connectDB();
          await ChatMessage.updateMany({ senderId: message.userId, recipientId: user.id, readAt: null, expiresAt: { $gt: new Date() } }, { $set: { readAt: new Date() } });
        } catch (error) {
          console.error('Unable to mark Chatroom messages as read:', error);
        }
        return;
      }

      if (message.type === 'chat:notify' && typeof message.messageId === 'string' && mongoose.isValidObjectId(message.messageId)) {
        try {
          await connectDB();
          const stored = await ChatMessage.findById(message.messageId).lean();
          if (!stored) return;
          const senderId = stored.senderId.toString();
          const recipientId = stored.recipientId.toString();
          if (senderId !== user.id && recipientId !== user.id) return;
          const hydratedMedia = hydrateMessageMedia(stored.media as StoredMediaMeta | null);
          const sanitizedGame = stored.game ? sanitizeGameForClient(stored.game as ChatGameState) : undefined;
          const payload = {
            id: stored._id.toString(),
            senderId,
            recipientId,
            senderUsername: stored.senderUsername,
            text: stored.text || '',
            ...(stored.effect ? { effect: stored.effect } : {}),
            ...(hydratedMedia ? { media: hydratedMedia } : {}),
            ...(sanitizedGame ? { game: sanitizedGame } : {}),
            replyTo: sanitizeReplyTo(stored.replyTo),
            sentAt: stored.sentAt.toISOString(),
            ...(stored.expiresAt ? { expiresAt: stored.expiresAt.toISOString() } : {}),
          };
          const eventType = message.updated ? 'chat:message:updated' : 'chat:message';
          for (const targetPeer of localPeers.values()) {
            if (targetPeer.userId === senderId || targetPeer.userId === recipientId) {
              if (message.updated || rememberDeliveredId(targetPeer, payload.id)) {
                send(targetPeer.socket, { type: eventType, message: payload });
              }
            }
          }
        } catch (error) {
          console.error('Unable to relay chat:notify over socket:', error);
        }
        return;
      }

      if (
        message.type === 'room:notify' &&
        typeof message.roomId === 'string' &&
        mongoose.isValidObjectId(message.roomId) &&
        typeof message.messageId === 'string' &&
        mongoose.isValidObjectId(message.messageId)
      ) {
        try {
          await connectDB();
          const stored = await ChatRoomMessage.findOne({ _id: message.messageId, roomId: message.roomId }).lean();
          if (!stored) return;
          const hydratedMedia = hydrateMessageMedia(stored.media as StoredMediaMeta | null);
          const sanitizedGame = stored.game ? sanitizeGameForClient(stored.game as ChatGameState) : undefined;
          const isAnonymous = Boolean((stored as { anonymous?: boolean }).anonymous);
          const rid = stored.roomId.toString();
          const eventType = message.updated ? 'room:message:updated' : 'room:message';
          for (const targetPeer of localPeers.values()) {
            if (targetPeer.joinedRooms.has(rid)) {
              if (message.updated || rememberDeliveredId(targetPeer, stored._id.toString())) {
                send(targetPeer.socket, {
                  type: eventType,
                  roomId: rid,
                  message: {
                    id: stored._id.toString(),
                    senderId: isAnonymous && !targetPeer.isAdmin ? 'anonymous' : stored.senderId.toString(),
                    senderUsername: isAnonymous && !targetPeer.isAdmin ? 'Anonymous' : stored.senderUsername,
                    ...(isAnonymous ? { anonymous: true } : {}),
                    ...(isAnonymous && targetPeer.isAdmin ? { anonymousAuthorUsername: stored.senderUsername } : {}),
                    text: stored.text || '',
                    ...(hydratedMedia ? { media: hydratedMedia } : {}),
                    ...(sanitizedGame ? { game: sanitizedGame } : {}),
                    replyTo: sanitizeReplyTo(stored.replyTo),
                    sentAt: stored.sentAt.toISOString(),
                    roomId: rid,
                  },
                });
              }
            }
          }
        } catch (error) {
          console.error('Unable to relay room:notify over socket:', error);
        }
        return;
      }

      if (
        message.type === 'dm:youtube:sync' &&
        typeof message.recipientId === 'string' &&
        mongoose.isValidObjectId(message.recipientId) &&
        message.sync &&
        typeof message.sync === 'object'
      ) {
        for (const peer of localPeers.values()) {
          if (peer.userId === message.recipientId) {
            send(peer.socket, {
              type: 'dm:youtube:sync',
              fromUserId: user.id,
              fromUsername: user.username,
              sync: message.sync,
            });
          }
        }
        return;
      }

      if (message.type === 'chat:typing' && typeof message.recipientId === 'string' && mongoose.isValidObjectId(message.recipientId)) {
        const isTyping = Boolean(message.isTyping);
        for (const peer of localPeers.values()) {
          if (peer.userId === message.recipientId) {
            send(peer.socket, { type: 'chat:typing', userId: user.id, username: user.username, isTyping });
          }
        }
        return;
      }

      if (message.type === 'room:typing' && typeof message.roomId === 'string' && mongoose.isValidObjectId(message.roomId)) {
        const peerSelf = localPeers.get(socketId);
        if (!peerSelf) return;
        if (!peerSelf.joinedRooms.has(message.roomId)) {
          try {
            await connectDB();
            const roomDoc = await ChatRoom.findOne({
              _id: message.roomId,
              deletedAt: null,
              $or: [{ members: user.id }, { visibility: 'public', isStaff: { $ne: true } }],
            })
              .select('_id members visibility isStaff passwordHash passwordUpdatedAt passwordPasses')
              .lean();
            if (!roomDoc || !hasValidRoomPass(roomDoc, user.id)) return;
            peerSelf.joinedRooms.add(message.roomId);
          } catch {
            return;
          }
        }
        const isTyping = Boolean(message.isTyping);
        for (const [peerId, peer] of localPeers.entries()) {
          if (peerId !== socketId && peer.joinedRooms.has(message.roomId)) {
            send(peer.socket, { type: 'room:typing', roomId: message.roomId, userId: user.id, username: user.username, isTyping });
          }
        }
        return;
      }

      if (
        message.type === 'live:join' &&
        typeof message.roomId === 'string' &&
        /^[a-zA-Z0-9_-]{4,64}$/.test(message.roomId)
      ) {
        const peerSelf = localPeers.get(socketId);
        if (!peerSelf) return;
        const roomId = message.roomId;
        let roomPeers = liveRooms.get(roomId);
        if (!roomPeers) {
          roomPeers = new Map();
          liveRooms.set(roomId, roomPeers);
        }
        const peerState = {
          socketId,
          userId: user.id,
          username: user.username,
          audio: Boolean(message.audio),
          video: Boolean(message.video),
          screen: Boolean(message.screen),
        };
        const existingPeers = [...roomPeers.values()].filter(p => p.socketId !== socketId);
        roomPeers.set(socketId, peerState);
        void ChatPresenceModel.updateOne(
          { socketId },
          { $set: { inLiveGame: true, activeRoomId: '', updatedAt: new Date() } }
        ).then(() => invalidatePresenceCache());
        send(socket, { type: 'live:peers', roomId, selfSocketId: socketId, peers: existingPeers });
        for (const other of existingPeers) {
          const target = localPeers.get(other.socketId);
          if (target) {
            send(target.socket, { type: 'live:peer-joined', roomId, peer: peerState });
          }
        }
        return;
      }

      if (message.type === 'live:leave' && typeof message.roomId === 'string') {
        removePeerFromLiveRoom(message.roomId, socketId);
        void ChatPresenceModel.updateOne(
          { socketId },
          { $set: { inLiveGame: false, updatedAt: new Date() } }
        ).then(() => invalidatePresenceCache());
        return;
      }

      if (message.type === 'live:state' && typeof message.roomId === 'string') {
        const roomPeers = liveRooms.get(message.roomId);
        const current = roomPeers?.get(socketId);
        if (!roomPeers || !current) return;
        const updated = {
          ...current,
          audio: typeof message.audio === 'boolean' ? message.audio : current.audio,
          video: typeof message.video === 'boolean' ? message.video : current.video,
          screen: typeof message.screen === 'boolean' ? message.screen : current.screen,
        };
        roomPeers.set(socketId, updated);
        for (const [peerSocketId] of roomPeers) {
          if (peerSocketId === socketId) continue;
          const target = localPeers.get(peerSocketId);
          if (target) {
            send(target.socket, { type: 'live:state', roomId: message.roomId, peer: updated });
          }
        }
        return;
      }

      if (
        message.type === 'rtc:signal' &&
        typeof message.roomId === 'string' &&
        typeof message.targetSocketId === 'string' &&
        message.signal
      ) {
        const directTarget = localPeers.get(message.targetSocketId);
        if (directTarget) {
          send(directTarget.socket, {
            type: 'rtc:signal',
            roomId: message.roomId,
            fromSocketId: socketId,
            fromUserId: user.id,
            fromUsername: user.username,
            signal: message.signal,
          });
        } else {
          const roomPeers = liveRooms.get(message.roomId);
          if (roomPeers) {
            for (const [peerSocketId, peerState] of roomPeers) {
              if (peerState.userId === message.targetSocketId) {
                const target = localPeers.get(peerSocketId);
                if (target) {
                  send(target.socket, {
                    type: 'rtc:signal',
                    roomId: message.roomId,
                    fromSocketId: socketId,
                    fromUserId: user.id,
                    fromUsername: user.username,
                    signal: message.signal,
                  });
                }
              }
            }
          }
        }
        return;
      }

      if (message.type === 'watch:sync' && typeof message.roomId === 'string' && message.sync) {
        const roomPeers = liveRooms.get(message.roomId);
        if (!roomPeers) return;
        for (const [peerSocketId] of roomPeers) {
          if (peerSocketId === socketId) continue;
          const target = localPeers.get(peerSocketId);
          if (target) {
            send(target.socket, {
              type: 'watch:sync',
              roomId: message.roomId,
              fromUserId: user.id,
              fromUsername: user.username,
              sync: message.sync,
            });
          }
        }
        return;
      }

      if (message.type === 'live:bubble' && typeof message.roomId === 'string' && message.bubble) {
        const roomPeers = liveRooms.get(message.roomId);
        if (!roomPeers) return;
        for (const [peerSocketId] of roomPeers) {
          if (peerSocketId === socketId) continue;
          const target = localPeers.get(peerSocketId);
          if (target) {
            send(target.socket, {
              type: 'live:bubble',
              roomId: message.roomId,
              bubble: message.bubble,
            });
          }
        }
        return;
      }

      if (
        (message.type === 'game:state' || message.type === 'game:action') &&
        typeof message.roomId === 'string' &&
        /^[a-zA-Z0-9_-]{4,64}$/.test(message.roomId) &&
        message.payload &&
        typeof message.payload === 'object'
      ) {
        const serializedLen = JSON.stringify(message.payload).length;
        if (serializedLen > (message.type === 'game:state' ? 32_768 : 8_192)) return;

        let roomPeers = liveRooms.get(message.roomId);
        if (!roomPeers) {
          roomPeers = new Map();
          liveRooms.set(message.roomId, roomPeers);
        }
        if (!roomPeers.has(socketId)) {
          roomPeers.set(socketId, {
            socketId,
            userId: user.id,
            username: user.username,
            audio: false,
            video: false,
            screen: false,
          });
        }
        const safePayload =
          message.type === 'game:action'
            ? { ...(message.payload as Record<string, unknown>), actorUserId: user.id }
            : message.payload;

        for (const [peerSocketId] of roomPeers) {
          if (peerSocketId === socketId) continue;
          const target = localPeers.get(peerSocketId);
          if (target) {
            send(target.socket, {
              type: message.type,
              roomId: message.roomId,
              fromUserId: user.id,
              fromUsername: user.username,
              payload: safePayload,
            });
          }
        }
        return;
      }

      if (message.type === 'wb:event' && typeof message.roomId === 'string' && message.event) {
        const roomPeers = liveRooms.get(message.roomId);
        if (!roomPeers) return;
        for (const [peerSocketId] of roomPeers) {
          if (peerSocketId === socketId) continue;
          const target = localPeers.get(peerSocketId);
          if (target) {
            send(target.socket, {
              type: 'wb:event',
              roomId: message.roomId,
              fromUserId: user.id,
              event: message.event,
            });
          }
        }
        return;
      }

      if (message.type === 'wb:toggle' && typeof message.roomId === 'string') {
        const roomPeers = liveRooms.get(message.roomId);
        if (!roomPeers) return;
        const open = Boolean(message.open);
        for (const [peerSocketId] of roomPeers) {
          if (peerSocketId === socketId) continue;
          const target = localPeers.get(peerSocketId);
          if (target) {
            send(target.socket, {
              type: 'wb:toggle',
              roomId: message.roomId,
              fromUserId: user.id,
              open,
            });
          }
        }
        return;
      }

      if (
        message.type === 'live:invite' &&
        typeof message.targetUserId === 'string' &&
        typeof message.roomCode === 'string' &&
        typeof message.mode === 'string'
      ) {
        const roomCode = message.roomCode.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
        const mode = ['watch', 'video', 'voice', 'whiteboard', 'uno', 'ludo', 'space', 'snakes'].includes(message.mode)
          ? message.mode
          : 'video';
        if (!roomCode || !mongoose.isValidObjectId(message.targetUserId) || message.targetUserId === user.id) return;
        try {
          await connectDB();
          const targetAccount = (await User.findById(message.targetUserId).select('_id status').lean()) as {
            _id: mongoose.Types.ObjectId;
            status?: string;
          } | null;
          if (!targetAccount) return;
          if (targetAccount.status === 'dnd') {
            const peerSentFirst = await ChatMessage.exists({
              senderId: targetAccount._id,
              recipientId: user.id,
              expiresAt: { $gt: new Date() },
            });
            if (!peerSentFirst) {
              send(socket, {
                type: 'live:invite:status',
                success: false,
                targetUserId: message.targetUserId,
                error: 'User is on DND. Ask them in the Lounge first.',
              });
              return;
            }
          }
          for (const peer of localPeers.values()) {
            if (peer.userId === message.targetUserId) {
              send(peer.socket, {
                type: 'live:invite',
                fromUserId: user.id,
                fromUsername: user.username,
                roomCode,
                mode,
                sentAt: new Date().toISOString(),
              });
            }
          }
          send(socket, { type: 'live:invite:status', success: true, targetUserId: message.targetUserId });
        } catch {
          send(socket, {
            type: 'live:invite:status',
            success: false,
            targetUserId: message.targetUserId,
            error: 'Unable to send invite right now.',
          });
        }
        return;
      }
    });

    webSocket.on('close', async () => {
      if (authTimer) clearTimeout(authTimer);
      if (pollTimer) clearInterval(pollTimer);
      if (!user) return;
      removePeerFromAllLiveRooms(socketId);
      localPeers.delete(socketId);
      try {
        await connectDB();
        await ChatPresenceModel.updateOne(
          { socketId },
          { $set: { activeConversationId: '', expiresAt: new Date(Date.now() + PRESENCE_GRACE_MS) } }
        );
      } catch (error) {
        console.error('Chatroom presence cleanup failed:', error);
      }
    });
  }, { maxPayload: 1_500_000 });
}
