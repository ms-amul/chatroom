export interface RealtimeSocket {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export interface LocalPeer {
  userId: string;
  socket: RealtimeSocket;
  joinedRooms: Set<string>;
  deliveredIds: Set<string>;
}

const globalHub = globalThis as typeof globalThis & {
  __goszipLocalPeers?: Map<string, LocalPeer>;
};

export const localPeers: Map<string, LocalPeer> =
  globalHub.__goszipLocalPeers ?? (globalHub.__goszipLocalPeers = new Map<string, LocalPeer>());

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
  sentAt: string;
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
  text: string;
  sentAt: string;
}) {
  for (const peer of localPeers.values()) {
    if (peer.joinedRooms.has(roomId)) {
      if (rememberDeliveredId(peer, message.id)) {
        sendSocketEvent(peer.socket, { type: 'room:message', roomId, message });
      }
    }
  }
}

export function broadcastWallCleared() {
  for (const peer of localPeers.values()) {
    sendSocketEvent(peer.socket, { type: 'rooms:cleared' });
  }
}
