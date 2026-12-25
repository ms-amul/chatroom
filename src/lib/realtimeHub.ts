import type { ClientMediaRef } from '@/lib/mediaStorage';
import type { ReplyQuote } from '@/lib/reply';

export interface RealtimeSocket {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export interface LocalPeer {
  userId: string;
  isAdmin?: boolean;
  socket: RealtimeSocket;
  joinedRooms: Set<string>;
  deliveredIds: Set<string>;
}

export interface LiveRoomPeerState {
  socketId: string;
  userId: string;
  username: string;
  audio: boolean;
  video: boolean;
  screen: boolean;
}

const globalHub = globalThis as typeof globalThis & {
  __goszipLocalPeers?: Map<string, LocalPeer>;
  __goszipLiveRooms?: Map<string, Map<string, LiveRoomPeerState>>;
};

export const localPeers: Map<string, LocalPeer> =
  globalHub.__goszipLocalPeers ?? (globalHub.__goszipLocalPeers = new Map<string, LocalPeer>());

export const liveRooms: Map<string, Map<string, LiveRoomPeerState>> =
  globalHub.__goszipLiveRooms ?? (globalHub.__goszipLiveRooms = new Map<string, Map<string, LiveRoomPeerState>>());

export function removePeerFromLiveRoom(roomId: string, socketId: string) {
  const roomPeers = liveRooms.get(roomId);
  if (!roomPeers || !roomPeers.has(socketId)) return;
  const departing = roomPeers.get(socketId)!;
  roomPeers.delete(socketId);
  if (roomPeers.size === 0) {
    liveRooms.delete(roomId);
    return;
  }
  for (const [peerSocketId] of roomPeers) {
    const target = localPeers.get(peerSocketId);
    if (target) {
      sendSocketEvent(target.socket, {
        type: 'live:peer-left',
        roomId,
        socketId,
        userId: departing.userId,
      });
    }
  }
}

export function removePeerFromAllLiveRooms(socketId: string) {
  for (const roomId of [...liveRooms.keys()]) {
    removePeerFromLiveRoom(roomId, socketId);
  }
}

export function sendSocketEvent(socket: RealtimeSocket, event: Record<string, unknown>) {
  if (socket.readyState === 1) socket.send(JSON.stringify(event));
}

export function rememberDeliveredId(peer: LocalPeer, id: string): boolean {
  if (peer.deliveredIds.has(id)) return false;
  peer.deliveredIds.add(id);
  if (peer.deliveredIds.size > 500) {
    const oldest = peer.deliveredIds.values().next().value;
    if (oldest) peer.deliveredIds.delete(oldest);
  }
  return true;
}

export function broadcastDirectMessage(message: {
  id: string;
  senderId: string;
  recipientId: string;
  senderUsername: string;
  text: string;
  effect?: string;
  media?: ClientMediaRef;
  replyTo?: ReplyQuote | null;
  sentAt: string;
  expiresAt?: string;
}) {
  for (const peer of localPeers.values()) {
    if (peer.userId === message.recipientId || peer.userId === message.senderId) {
      if (rememberDeliveredId(peer, message.id)) {
        sendSocketEvent(peer.socket, { type: 'chat:message', message });
      }
    }
  }
}

export function broadcastRoomMessage(roomId: string, message: {
  id: string;
  senderId: string;
  senderUsername: string;
  anonymous?: boolean;
  text: string;
  media?: ClientMediaRef;
  replyTo?: ReplyQuote | null;
  sentAt: string;
}) {
  for (const peer of localPeers.values()) {
    if (peer.joinedRooms.has(roomId)) {
      if (rememberDeliveredId(peer, message.id)) {
        if (message.anonymous) {
          const payload = peer.isAdmin
            ? {
                ...message,
                anonymous: true,
                anonymousAuthorUsername: message.senderUsername,
              }
            : {
                ...message,
                senderId: 'anonymous',
                senderUsername: 'Anonymous',
                anonymous: true,
              };
          sendSocketEvent(peer.socket, { type: 'room:message', roomId, message: payload });
        } else {
          sendSocketEvent(peer.socket, { type: 'room:message', roomId, message });
        }
      }
    }
  }
}

export function broadcastDirectMessageDeleted(senderId: string, recipientId: string, messageId: string) {
  for (const peer of localPeers.values()) {
    if (peer.userId === senderId || peer.userId === recipientId) {
      sendSocketEvent(peer.socket, { type: 'chat:message:deleted', messageId, peerIds: [senderId, recipientId] });
    }
  }
}

export function broadcastRoomMessageDeleted(roomId: string, messageId: string) {
  for (const peer of localPeers.values()) {
    if (peer.joinedRooms.has(roomId)) {
      sendSocketEvent(peer.socket, { type: 'room:message:deleted', roomId, messageId });
    }
  }
}

export function broadcastDirectConversationCleared(userA: string, userB: string) {
  for (const peer of localPeers.values()) {
    if (peer.userId === userA || peer.userId === userB) {
      sendSocketEvent(peer.socket, { type: 'chat:cleared', userIds: [userA, userB] });
    }
  }
}

export function broadcastUserStatus(userId: string, status: 'free' | 'offline' | 'dnd') {
  for (const peer of localPeers.values()) {
    sendSocketEvent(peer.socket, { type: 'user:status', userId, status });
  }
}

export function broadcastDirectViewOnceConsumed(senderId: string, recipientId: string, mediaId: string) {
  for (const peer of localPeers.values()) {
    if (peer.userId === senderId || peer.userId === recipientId) {
      sendSocketEvent(peer.socket, { type: 'chat:view-once:consumed', peerIds: [senderId, recipientId], mediaId });
    }
  }
}

export function broadcastRoomViewOnceConsumed(roomId: string, mediaId: string) {
  for (const peer of localPeers.values()) {
    if (peer.joinedRooms.has(roomId)) {
      sendSocketEvent(peer.socket, { type: 'room:view-once:consumed', roomId, mediaId });
    }
  }
}

export function broadcastDirectMessageUpdated(senderId: string, recipientId: string, message: Record<string, unknown>) {
  for (const peer of localPeers.values()) {
    if (peer.userId === senderId || peer.userId === recipientId) {
      sendSocketEvent(peer.socket, { type: 'chat:message:updated', message });
    }
  }
}

export function broadcastRoomMessageUpdated(roomId: string, message: Record<string, unknown>) {
  for (const peer of localPeers.values()) {
    if (peer.joinedRooms.has(roomId)) {
      sendSocketEvent(peer.socket, { type: 'room:message:updated', roomId, message });
    }
  }
}

export function broadcastScribbleEvent(roomId: string, payload: Record<string, unknown>) {
  for (const peer of localPeers.values()) {
    if (peer.joinedRooms.has(roomId)) {
      sendSocketEvent(peer.socket, { type: 'scribble:event', roomId, ...payload });
    }
  }
}

export function broadcastRoomScribbleStatus(roomId: string, status: 'waiting' | 'playing' | 'ended') {
  for (const peer of localPeers.values()) {
    sendSocketEvent(peer.socket, { type: 'room:scribble:status', roomId, status });
  }
}

export function broadcastAdminAnnouncement(broadcast: {
  id: string;
  title: string;
  body: string;
  sentByUsername: string;
  sentAt: string;
}) {
  for (const peer of localPeers.values()) {
    if (rememberDeliveredId(peer, `broadcast:${broadcast.id}`)) {
      sendSocketEvent(peer.socket, { type: 'admin:broadcast', broadcast });
    }
  }
}

export function broadcastWallCleared() {
  for (const peer of localPeers.values()) {
    sendSocketEvent(peer.socket, { type: 'rooms:cleared' });
  }
}

export function broadcastAllDirectCleared() {
  for (const peer of localPeers.values()) {
    sendSocketEvent(peer.socket, { type: 'chat:cleared', all: true });
  }
}

export function broadcastThemeUpdated(theme: {
  chatBgLight: string;
  chatBgDark: string;
  sidebarWeather: string;
  version: number;
  updatedAt: string;
}) {
  for (const peer of localPeers.values()) {
    sendSocketEvent(peer.socket, { type: 'theme:updated', theme });
  }
}
