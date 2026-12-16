'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Dices,
  Layers,
  Link2,
  MessageCircle,
  Mic,
  PenTool,
  Rocket,
  Search,
  Sparkles,
  Tv,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import InitialLoader from '@/app/components/InitialLoader';
import UserAvatar from '@/app/components/UserAvatar';
import CollaborativeWhiteboard, { type WhiteboardEvent } from '@/app/components/chat/CollaborativeWhiteboard';
import LiveRoomWorkspace from '@/app/components/chat/LiveRoomWorkspace';
import type { LiveGameMode } from '@/app/components/live/LiveGameWorkspace';
import type { ChatRoomInfo, Contact } from '@/app/components/chat/types';

const AuthPanel = dynamic(() => import('@/app/components/AuthPanel'), {
  loading: () => <InitialLoader label="Preparing sign in" />,
});
const LiveGameWorkspace = dynamic(() => import('@/app/components/live/LiveGameWorkspace'), {
  loading: () => <InitialLoader label="Loading live game arena" />,
});

export type LiveMode = 'watch' | 'video' | 'voice' | 'whiteboard' | 'uno' | 'ludo' | 'space' | 'snakes';

const MODE_META: Record<
  LiveMode,
  { label: string; subtitle: string; icon: typeof Tv; roomType: 'watch' | 'video' | 'voice' }
> = {
  uno: {
    label: 'Full UNO (2–6P)',
    subtitle: 'Wild +4, Reverse, Skip, UNO! Catch penalty & live bubble chat',
    icon: Layers,
    roomType: 'watch',
  },
  ludo: {
    label: 'Classic Ludo (2–4P)',
    subtitle: 'Full 4-token board, captures, safe stars & animated dice',
    icon: Dices,
    roomType: 'watch',
  },
  space: {
    label: 'Space Fighter',
    subtitle: '60fps 2D starfighter arena with touch joystick & lasers',
    icon: Rocket,
    roomType: 'watch',
  },
  snakes: {
    label: 'Snakes & Ladders',
    subtitle: 'Classic 10×10 climb & slide race for 2–4 players',
    icon: Sparkles,
    roomType: 'watch',
  },
  whiteboard: {
    label: 'Whiteboard',
    subtitle: 'Collaborative touch & desktop canvas with zero saved history',
    icon: PenTool,
    roomType: 'video',
  },
  watch: {
    label: 'Watch Party',
    subtitle: 'Synced YouTube, screen share & live expiring reaction bubbles',
    icon: Tv,
    roomType: 'watch',
  },
  video: {
    label: 'Video Room',
    subtitle: 'Zero-trace WebRTC video with 4 aspect ratios & 2-person spotlight',
    icon: Video,
    roomType: 'video',
  },
  voice: {
    label: 'Voice Room',
    subtitle: 'Low-latency spatial audio lounge with live speaking rings',
    icon: Mic,
    roomType: 'voice',
  },
};

function inferModeFromCode(roomCode?: string, fallback?: string | null): LiveMode {
  if (roomCode) {
    if (roomCode.startsWith('u-')) return 'uno';
    if (roomCode.startsWith('l-')) return 'ludo';
    if (roomCode.startsWith('s-')) return 'space';
    if (roomCode.startsWith('k-')) return 'snakes';
    if (roomCode.startsWith('w-')) return 'watch';
    if (roomCode.startsWith('v-')) return 'video';
    if (roomCode.startsWith('a-')) return 'voice';
    if (roomCode.startsWith('b-')) return 'whiteboard';
  }
  if (
    fallback === 'video' ||
    fallback === 'voice' ||
    fallback === 'whiteboard' ||
    fallback === 'watch' ||
    fallback === 'uno' ||
    fallback === 'ludo' ||
    fallback === 'space' ||
    fallback === 'snakes'
  ) {
    return fallback;
  }
  return 'uno';
}

const MODE_PREFIX: Record<LiveMode, string> = {
  uno: 'u',
  ludo: 'l',
  space: 's',
  snakes: 'k',
  watch: 'w',
  video: 'v',
  voice: 'a',
  whiteboard: 'b',
};

function makeRoomCode(mode: LiveMode) {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = `${MODE_PREFIX[mode]}-`;
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function LiveStudioClient({
  roomCode,
  initialMode,
}: {
  roomCode?: string;
  initialMode?: string;
}) {
  const router = useRouter();
  const mode = inferModeFromCode(roomCode, initialMode);
  const [selectedLobbyMode, setSelectedLobbyMode] = useState<LiveMode>(mode);
  const [joinInput, setJoinInput] = useState('');

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<ChatroomUser | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());

  const [socket, setSocket] = useState<WebSocket | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const presenceClientIdRef = useRef<string>('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteSearch, setInviteSearch] = useState('');
  const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());
  const [inviteFeedback, setInviteFeedback] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Standalone Whiteboard state when mode === 'whiteboard'
  const [wbEvents, setWbEvents] = useState<WhiteboardEvent[]>([]);
  const [wbPeers, setWbPeers] = useState<Array<{ socketId: string; userId: string; username: string }>>([]);

  useEffect(() => {
    const saved = localStorage.getItem('chatroom-token');
    if (!saved) {
      queueMicrotask(() => setLoadingSession(false));
      return;
    }
    let active = true;
    fetch('/api/auth/session', { headers: { Authorization: `Bearer ${saved}` } })
      .then(r => r.json())
      .then(data => {
        if (!active) return;
        if (data?.user) {
          setToken(saved);
          setUser(data.user as ChatroomUser);
        } else {
          localStorage.removeItem('chatroom-token');
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load contacts & HTTP presence snapshot so online users always appear immediately
  useEffect(() => {
    if (!token || !user?.id) return;
    let active = true;
    if (!presenceClientIdRef.current) {
      presenceClientIdRef.current = crypto.randomUUID();
    }

    const syncUsersAndPresence = async () => {
      try {
        const [usersRes, presenceRes] = await Promise.all([
          fetch('/api/chat/users', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/chat/presence', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId: presenceClientIdRef.current }),
          }),
        ]);
        const [usersData, presenceData] = await Promise.all([usersRes.json(), presenceRes.json()]);
        if (!active) return;
        if (Array.isArray(usersData?.users)) {
          setContacts(usersData.users as Contact[]);
        }
        if (Array.isArray(presenceData?.userIds)) {
          setOnlineIds(new Set((presenceData.userIds as string[]).filter(id => id !== user.id)));
        }
      } catch {
        // Ignore transient network errors.
      }
    };

    void syncUsersAndPresence();
    const timer = window.setInterval(() => {
      void syncUsersAndPresence();
    }, 20000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [token, user?.id]);

  // Connect WebSocket for realtime signaling, presence & invites
  useEffect(() => {
    if (!token || !user?.id) return;
    let cancelled = false;
    let reconnectTimer: number | undefined;
    let heartbeat: number | undefined;
    let wsAuthed = false;
    let wsFailures = 0;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/chat/realtime`);
      socketRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'auth', token }));
      };

      ws.onmessage = event => {
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          if (msg.type === 'auth:ok') {
            wsAuthed = true;
            wsFailures = 0;
            setSocket(ws);
            if (heartbeat) window.clearInterval(heartbeat);
            heartbeat = window.setInterval(() => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'heartbeat' }));
              }
            }, 25000);
          } else if (msg.type === 'presence:list' && Array.isArray(msg.userIds)) {
            setOnlineIds(new Set((msg.userIds as string[]).filter(id => id !== user.id)));
          } else if (msg.type === 'presence:update' && typeof msg.userId === 'string') {
            setOnlineIds(cur => {
              const next = new Set(cur);
              if (msg.online && msg.userId !== user.id) next.add(msg.userId as string);
              else next.delete(msg.userId as string);
              return next;
            });
          } else if (msg.type === 'users:sync' && Array.isArray(msg.users)) {
            setContacts(msg.users as Contact[]);
          } else if (msg.type === 'live:invite:status') {
            if (msg.success && typeof msg.targetUserId === 'string') {
              setInvitedIds(cur => new Set(cur).add(msg.targetUserId as string));
              setInviteFeedback('Invite sent!');
            } else if (typeof msg.error === 'string') {
              setInviteFeedback(msg.error);
            }
            window.setTimeout(() => setInviteFeedback(''), 3500);
          } else if (msg.type === 'live:peers' && roomCode && msg.roomId === roomCode && Array.isArray(msg.peers)) {
            setWbPeers(msg.peers as Array<{ socketId: string; userId: string; username: string }>);
          } else if (msg.type === 'live:peer-joined' && roomCode && msg.roomId === roomCode && msg.peer) {
            const joined = msg.peer as { socketId: string; userId: string; username: string };
            setWbPeers(cur => (cur.some(p => p.socketId === joined.socketId) ? cur : [...cur, joined]));
          } else if (msg.type === 'live:peer-left' && roomCode && msg.roomId === roomCode && typeof msg.socketId === 'string') {
            setWbPeers(cur => cur.filter(p => p.socketId !== msg.socketId));
          } else if (msg.type === 'wb:event' && roomCode && msg.roomId === roomCode && msg.event) {
            setWbEvents(cur => [...cur, msg.event as WhiteboardEvent]);
          }
        } catch {
          // Ignore malformed payloads.
        }
      };

      ws.onclose = () => {
        if (heartbeat) window.clearInterval(heartbeat);
        if (socketRef.current === ws) {
          socketRef.current = null;
          setSocket(null);
        }
        if (!wsAuthed) wsFailures += 1;
        // On serverless deployments (e.g. Vercel) WS upgrades are unavailable; stop retrying after 2 failed handshakes.
        if (!cancelled && (wsAuthed || wsFailures < 2)) {
          reconnectTimer = window.setTimeout(connect, wsAuthed ? 1500 : 2500);
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (heartbeat) window.clearInterval(heartbeat);
      socketRef.current?.close();
      socketRef.current = null;
      setSocket(null);
      setWbPeers([]);
    };
  }, [roomCode, token, user?.id]);

  // Join live room signaling when in standalone whiteboard mode (WS + HTTP fallback)
  const wbClientIdRef = useRef<string>('');
  const wbSinceRef = useRef<string>('');
  const wbSeenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!roomCode || mode !== 'whiteboard' || !token) return;
    if (!wbClientIdRef.current) {
      wbClientIdRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `wb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }
    if (!wbSinceRef.current) {
      wbSinceRef.current = new Date(Date.now() - 5000).toISOString();
    }
    const clientId = wbClientIdRef.current;
    let active = true;

    void fetch('/api/live/signal', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'join', roomId: roomCode, socketId: clientId, audio: false, video: false, screen: false }),
    });

    const pollTimer = window.setInterval(async () => {
      if (!active) return;
      try {
        const res = await fetch(
          `/api/live/signal?roomId=${encodeURIComponent(roomCode)}&socketId=${encodeURIComponent(clientId)}&since=${encodeURIComponent(wbSinceRef.current)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          peers?: Array<{ socketId: string; userId: string; username: string }>;
          events?: Array<{ id: string; type: string; payload: unknown; createdAt: string }>;
          serverTime?: string;
        };
        if (data.serverTime) wbSinceRef.current = data.serverTime;
        if (Array.isArray(data.peers)) {
          setWbPeers(data.peers);
        }
        if (Array.isArray(data.events)) {
          for (const ev of data.events) {
            if (wbSeenIdsRef.current.has(ev.id)) continue;
            wbSeenIdsRef.current.add(ev.id);
            if (ev.type === 'wb:event' && ev.payload) {
              setWbEvents(cur => [...cur, ev.payload as WhiteboardEvent]);
            }
          }
        }
      } catch {
        // Ignore transient poll errors.
      }
    }, 1000);

    return () => {
      active = false;
      window.clearInterval(pollTimer);
      void fetch('/api/live/signal', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave', roomId: roomCode, socketId: clientId }),
      });
    };
  }, [mode, roomCode, token]);

  useEffect(() => {
    if (!roomCode || mode !== 'whiteboard' || !socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: 'live:join', roomId: roomCode, audio: false, video: false, screen: false }));
    return () => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'live:leave', roomId: roomCode }));
      }
    };
  }, [mode, roomCode, socket]);

  const handleShareRoom = useCallback(async () => {
    if (!roomCode) return;
    const url = `${window.location.origin}/live/${encodeURIComponent(roomCode)}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `GosZip · ${MODE_META[mode].label}`,
          text: `Join my ${MODE_META[mode].label} on GosZip`,
          url,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setInviteFeedback(url);
    }
  }, [mode, roomCode]);

  const handleInviteUser = async (target: Contact) => {
    if (!roomCode || !token) return;
    const shareUrl = `${window.location.origin}/live/${encodeURIComponent(roomCode)}`;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(
        JSON.stringify({
          type: 'live:invite',
          targetUserId: target.id,
          roomCode,
          mode,
        })
      );
    }
    try {
      const response = await fetch(`/api/chat/conversations/${target.id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `Join my ${MODE_META[mode].label}: ${shareUrl}` }),
      });
      if (response.ok) {
        setInvitedIds(cur => new Set(cur).add(target.id));
        setInviteFeedback(`Invited ${target.username}`);
        window.setTimeout(() => setInviteFeedback(''), 3000);
      } else {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        if (data?.error) {
          setInviteFeedback(data.error);
          window.setTimeout(() => setInviteFeedback(''), 3500);
        }
      }
    } catch {
      // WebSocket invite already sent if connected.
    }
  };

  const filteredContacts = useMemo(() => {
    const q = inviteSearch.trim().toLowerCase();
    return contacts.filter(c => c.id !== user?.id && (!q || c.username.toLowerCase().includes(q)));
  }, [contacts, inviteSearch, user?.id]);

  const onlineContacts = useMemo(
    () => filteredContacts.filter(c => onlineIds.has(c.id) && c.status !== 'offline'),
    [filteredContacts, onlineIds]
  );

  if (loadingSession) {
    return <InitialLoader label="Opening Live Spaces" />;
  }

  if (!token || !user) {
    return (
      <div className="relative">
        <Link href="/" className="goszip-auth-back" aria-label="Back to home">
          <ArrowLeft className="h-4 w-4" /> Home
        </Link>
        <AuthPanel
          onAuthenticated={(nextToken, nextUser) => {
            localStorage.setItem('chatroom-token', nextToken);
            setToken(nextToken);
            setUser(nextUser);
          }}
        />
      </div>
    );
  }

  // Lobby view when no roomCode is in the URL (/live)
  if (!roomCode) {
    const createRoom = (chosenMode: LiveMode) => {
      const code = makeRoomCode(chosenMode);
      try {
        sessionStorage.setItem(`goszip-live-creator:${code}`, user.id);
      } catch {
        // Ignore storage restrictions.
      }
      router.push(`/live/${code}`);
    };

    const handleJoinSubmit = (event: FormEvent) => {
      event.preventDefault();
      const raw = joinInput.trim();
      if (!raw) return;
      try {
        if (raw.startsWith('http://') || raw.startsWith('https://')) {
          const parsed = new URL(raw);
          if (parsed.pathname.startsWith('/live/')) {
            router.push(parsed.pathname);
            return;
          }
        }
      } catch {
        // Treat as raw room code.
      }
      const cleanCode = raw.replace(/[^a-zA-Z0-9_-]/g, '');
      if (cleanCode.length >= 4) {
        router.push(`/live/${cleanCode}`);
      }
    };

    return (
      <main className="min-h-[100dvh] bg-[#080912] px-3.5 py-5 text-[#eceff8] sm:px-6 sm:py-8">
        <div className="mx-auto max-w-4xl">
          <header className="mb-5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Link
                href="/"
                aria-label="Back to Home"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[.04] text-[#c5b7d4] hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <Link
                href="/chat"
                className="gz-accent-pill inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Chat
              </Link>
            </div>
          </header>

          <div className="mb-5 max-w-xl">
            <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">
              Live Spaces
            </h1>
            <p className="mt-1 text-xs leading-5 text-[#95a0c4]">
              Create a room, share the link, or invite online friends.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(MODE_META) as LiveMode[]).map(key => {
              const info = MODE_META[key];
              const Icon = info.icon;
              const active = selectedLobbyMode === key;
              const requiresTurn = key === 'watch' || key === 'video' || key === 'voice';
              return (
                <div
                  key={key}
                  onClick={() => setSelectedLobbyMode(key)}
                  className={`ios-glass-tile flex cursor-pointer flex-col justify-between gap-3 rounded-2xl p-4 ${
                    active ? 'ring-1 ring-[var(--gz-accent-1)]' : ''
                  } ${requiresTurn ? 'opacity-85' : ''}`}
                >
                  <div className="flex items-start gap-3">
                    <span className="gz-accent-soft grid h-9 w-9 shrink-0 place-items-center rounded-xl border">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <h2 className="text-sm font-semibold">{info.label}</h2>
                        {requiresTurn && (
                          <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-400">
                            Unavailable
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-4 text-[#95a0c4]">
                        {info.subtitle}
                        {requiresTurn ? ' · Requires TURN server for cross-network relay' : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      createRoom(key);
                    }}
                    className="ios-send-btn inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold text-white"
                  >
                    Create {info.label} <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleJoinSubmit}
            className="ios-glass-panel mt-4 flex flex-col gap-2 rounded-2xl p-3 sm:flex-row sm:items-center"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Link2 className="h-4 w-4 shrink-0 text-[var(--gz-accent-3)]" />
              <input
                value={joinInput}
                onChange={e => setJoinInput(e.target.value)}
                placeholder="Paste live link or code (e.g. gz-a1b2c3)…"
                className="no-inner-focus gz-accent-ring h-9 min-w-0 flex-1 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 text-xs text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)]"
              />
            </div>
            <button
              type="submit"
              disabled={!joinInput.trim()}
              className="ios-send-btn h-9 shrink-0 rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-45"
            >
              Join
            </button>
          </form>
        </div>
      </main>
    );
  }

  // Active Live Room (/live/[code])
  const info = MODE_META[mode];
  const virtualRoom: ChatRoomInfo = {
    id: roomCode,
    name: `${info.label} · ${roomCode}`,
    description: info.subtitle,
    visibility: 'public',
    icon: 'sparkles',
    memberCount: 1,
    onlineCount: 1,
    joined: true,
    requiresPassword: false,
    isDefault: false,
    roomType: info.roomType,
    canManage: false,
    bannerText: '',
    bannerImageUrl: '',
  };

  return (
    <main className="flex h-[100dvh] overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      <div className="flex min-w-0 flex-1 flex-col">
        {mode === 'whiteboard' ? (
          <div className="min-h-0 flex-1 p-2 sm:p-3">
            <CollaborativeWhiteboard
              incomingEvents={wbEvents}
              participants={[
                {
                  id: user.id,
                  username: `${user.username} (You)`,
                  profileImage: user.profileImage,
                  gender: user.gender,
                },
                ...wbPeers.map(peer => {
                  const match = contacts.find(c => c.id === peer.userId);
                  return {
                    id: peer.socketId,
                    username: peer.username,
                    profileImage: match?.profileImage,
                    gender: match?.gender,
                  };
                }),
              ]}
              onShareRoom={() => void handleShareRoom()}
              copiedLink={copiedLink}
              onOpenInvite={() => setInviteOpen(open => !open)}
              onDeleteRoom={() => {
                if (socket && socket.readyState === WebSocket.OPEN) {
                  socket.send(JSON.stringify({ type: 'live:leave', roomId: roomCode }));
                }
                router.push('/live');
              }}
              onEmitEvent={evt => {
                if (socket && socket.readyState === WebSocket.OPEN) {
                  socket.send(JSON.stringify({ type: 'wb:event', roomId: roomCode, event: evt }));
                }
                if (token && wbClientIdRef.current) {
                  void fetch('/api/live/signal', {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      action: 'wb:event',
                      roomId: roomCode,
                      socketId: wbClientIdRef.current,
                      payload: evt,
                    }),
                  });
                }
              }}
            />
          </div>
        ) : mode === 'uno' || mode === 'ludo' || mode === 'space' || mode === 'snakes' ? (
          <LiveGameWorkspace
            roomCode={roomCode}
            gameMode={mode as LiveGameMode}
            user={user}
            socket={socket}
            token={token}
            onOpenInvite={() => setInviteOpen(open => !open)}
            onShareRoom={() => void handleShareRoom()}
          />
        ) : (
          <LiveRoomWorkspace
            room={virtualRoom}
            user={user}
            contacts={contacts}
            socket={socket}
            token={token}
            onOpenSidebar={() => setInviteOpen(open => !open)}
            onOpenSettings={() => {}}
            onShareRoom={() => void handleShareRoom()}
            copiedLink={copiedLink}
            onDeleteRoom={() => router.push('/live')}
          />
        )}
      </div>

      {/* Invite Sidebar (Persistent on lg, Slide-over on mobile) */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 flex w-[min(86vw,276px)] flex-col border-l border-[var(--gz-border)] bg-[var(--gz-surface)] transition-transform duration-200 lg:relative lg:translate-x-0 ${
          inviteOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--gz-border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[var(--gz-accent-3)]" />
            <h2 className="text-xs font-semibold">Invite to {info.label}</h2>
          </div>
          <button
            type="button"
            onClick={() => setInviteOpen(false)}
            className="rounded-lg p-1 text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)] lg:hidden"
            aria-label="Close invite sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--gz-muted)]" />
            <input
              value={inviteSearch}
              onChange={e => setInviteSearch(e.target.value)}
              placeholder="Search people…"
              className="gz-accent-ring h-9 w-full rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] pl-8 pr-3 text-base text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)] sm:text-xs"
            />
          </div>
          {inviteFeedback && (
            <p className="gz-accent-soft mt-2 rounded-lg border px-2.5 py-1.5 text-[11px]">
              {inviteFeedback}
            </p>
          )}
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
            Online ({onlineContacts.length})
          </p>
          {onlineContacts.length > 0 ? (
            <div className="space-y-1.5">
              {onlineContacts.map(person => (
                <div
                  key={person.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <UserAvatar
                      username={person.username}
                      src={person.profileImage}
                      gender={person.gender}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{person.username}</p>
                      <p className="text-[9px] text-[var(--gz-muted)]">
                        {person.status === 'dnd' ? 'DND' : 'Free'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleInviteUser(person)}
                    className="gz-accent-pill shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-semibold"
                  >
                    {invitedIds.has(person.id) ? 'Sent' : 'Invite'}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 py-3 text-[11px] text-[var(--gz-muted)]">
              No other users online right now.
            </p>
          )}
        </div>
      </aside>
    </main>
  );
}
