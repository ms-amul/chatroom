import mongoose from 'mongoose';
import { upgradeWebSocket, type WebSocketData } from '@vercel/functions';
import type { NextRequest } from 'next/server';
import { getRequestNetworkInfo } from '@/lib/networkInfo';
import { verifyToken } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import ChatMessage from '@/models/ChatMessage';
import ChatRoom from '@/models/ChatRoom';
import ChatRoomMessage from '@/models/ChatRoomMessage';
import User from '@/models/User';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const presenceTtlMs = 45_000;
const pollIntervalMs = 2_000;

function realtimeCursorNow() {
  const timestamp = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  return new mongoose.Types.ObjectId(timestamp + '0000000000000000');
}

const PresenceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  socketId: { type: String, required: true, unique: true },
  username: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 }
});
const ChatPresence = mongoose.models.ChatroomPresence || mongoose.model('ChatroomPresence', PresenceSchema, 'chatroom_presence');

interface RealtimeSocket {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: 'message', handler: (data: WebSocketData) => void): void;
  on(event: 'close', handler: () => void): void;
}

function send(socket: RealtimeSocket, event: Record<string, unknown>) {
  if (socket.readyState === 1) socket.send(JSON.stringify(event));
}

function decodeMessage(data: WebSocketData) {
  if (typeof data === 'string') return data;
  if (Buffer.isBuffer(data)) return data.toString('utf8');
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString('utf8');
  if (Array.isArray(data)) return Buffer.concat(data).toString('utf8');
  return '';
}

async function getOnlineUserIds() {
  const ids = await ChatPresence.find({ expiresAt: { $gt: new Date() } }).distinct('userId');
  return ids.map(id => id.toString());
}

export async function GET(request: NextRequest) {
  const network = getRequestNetworkInfo(request);
  return upgradeWebSocket((webSocket) => {
    const socket = webSocket as unknown as RealtimeSocket;
    const socketId = crypto.randomUUID();
    let user: { id: string; username: string } | null = null;
    let authTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => socket.close(4401, 'Authentication required'), 10_000);
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let polling = false;
    let lastMessageId = realtimeCursorNow();
    let lastRoomMessageId = realtimeCursorNow();
    let previousOnlineIds = new Set<string>();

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
          const account = await User.findByIdAndUpdate(payload.userId, {
            lastActive: new Date(),
            lastIp: network.ip,
            lastIpLocation: { city: network.city || '', region: network.region || '', country: network.country || '', latitude: network.latitude || '', longitude: network.longitude || '' }
          }).select('_id username');
          if (!account) {
            socket.close(4401, 'Account no longer exists');
            return;
          }
          user = { id: account._id.toString(), username: account.username };
          await ChatPresence.create({ userId: user.id, socketId, username: user.username, expiresAt: new Date(Date.now() + presenceTtlMs) });
          previousOnlineIds = new Set(await getOnlineUserIds());
          lastMessageId = realtimeCursorNow();
          lastRoomMessageId = realtimeCursorNow();
          if (authTimer) clearTimeout(authTimer);
          authTimer = null;
          send(socket, { type: 'auth:ok', user });
          send(socket, { type: 'presence:list', userIds: [...previousOnlineIds] });

          pollTimer = setInterval(async () => {
            if (polling || !user || socket.readyState !== 1) return;
            polling = true;
            try {
              const now = new Date();
              await ChatPresence.updateOne({ socketId }, { $set: { expiresAt: new Date(Date.now() + presenceTtlMs) } });
              const onlineIds = new Set(await getOnlineUserIds());
              for (const id of onlineIds) {
                if (!previousOnlineIds.has(id)) send(socket, { type: 'presence:update', userId: id, online: true });
              }
              for (const id of previousOnlineIds) {
                if (!onlineIds.has(id)) send(socket, { type: 'presence:update', userId: id, online: false });
              }
              previousOnlineIds = onlineIds;

              const newMessages = await ChatMessage.find({
                _id: { $gt: lastMessageId },
                $or: [{ senderId: user.id }, { recipientId: user.id }],
                expiresAt: { $gt: now }
              }).sort({ _id: 1 }).limit(100).lean();
              for (const stored of newMessages) {
                lastMessageId = new mongoose.Types.ObjectId(String(stored._id));
                send(socket, { type: 'chat:message', message: {
                  id: stored._id.toString(), senderId: stored.senderId.toString(), senderUsername: stored.senderUsername,
                  recipientId: stored.recipientId.toString(), text: stored.text, sentAt: stored.sentAt.toISOString()
                } });
                if (stored.recipientId.toString() === user.id && stored.readAt == null) {
                  const unreadCount = await ChatMessage.countDocuments({ senderId: stored.senderId, recipientId: user.id, readAt: null, expiresAt: { $gt: now } });
                  send(socket, { type: 'chat:unread', userId: stored.senderId.toString(), unreadCount });
                }
              }
              const joinedRooms = await ChatRoom.find({ members: user.id }).distinct('_id');
              const newRoomMessages = joinedRooms.length ? await ChatRoomMessage.find({
                _id: { $gt: lastRoomMessageId }, roomId: { $in: joinedRooms }, expiresAt: { $gt: now }
              }).sort({ _id: 1 }).limit(100).lean() : [];
              for (const stored of newRoomMessages) {
                lastRoomMessageId = new mongoose.Types.ObjectId(String(stored._id));
                send(socket, { type: 'room:message', roomId: stored.roomId.toString(), message: {
                  id: stored._id.toString(), senderId: stored.senderId.toString(), senderUsername: stored.senderUsername,
                  text: stored.text, sentAt: stored.sentAt.toISOString()
                } });
              }
              await User.updateOne({ _id: user.id }, { $set: { lastActive: now } });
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
          await connectDB();
          await ChatPresence.updateOne({ socketId }, { $set: { expiresAt: new Date(Date.now() + presenceTtlMs) } });
          await User.updateOne({ _id: user.id }, { $set: { lastActive: new Date() } });
        } catch (error) {
          console.error('Chatroom presence heartbeat failed:', error);
        }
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
          await ChatMessage.create({ senderId: user.id, senderUsername: user.username, recipientId, text });
          send(socket, { type: 'chat:sent', clientId, success: true });
        } catch (error) {
          console.error('Unable to save Chatroom message:', error);
          send(socket, { type: 'chat:sent', clientId, success: false, error: 'Message could not be saved.' });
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
      }
    });

    webSocket.on('close', async () => {
      if (authTimer) clearTimeout(authTimer);
      if (pollTimer) clearInterval(pollTimer);
      if (!user) return;
      try {
        await connectDB();
        await ChatPresence.deleteOne({ socketId });
      } catch (error) {
        console.error('Chatroom presence cleanup failed:', error);
      }
    });
  }, { maxPayload: 16_384 });
}
