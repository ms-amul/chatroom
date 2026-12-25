'use client';

import '@/app/styles/auth.css';
import '@/app/styles/live.css';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dices,
  Layers,
  Link2,
  LoaderCircle,
  LockKeyhole,
  MessageCircle,
  Mic,
  PenTool,
  Rocket,
  Search,
  Send,
  Share2,
  Sparkles,
  Tv,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import InitialLoader from '@/app/components/InitialLoader';
import MemberBadges from '@/app/components/MemberBadges';
import ThemeToggleButton from '@/app/components/ThemeToggleButton';
import UserAvatar from '@/app/components/UserAvatar';
import type { WhiteboardEvent } from '@/app/components/chat/CollaborativeWhiteboard';
import type { LiveGameMode } from '@/app/components/live/LiveGameWorkspace';
import { RoomGlyph, type ChatRoomInfo, type Contact } from '@/app/components/chat/types';

const AuthPanel = dynamic(() => import('@/app/components/AuthPanel'), {
  loading: () => <InitialLoader label="Preparing sign in" />,
});
const CollaborativeWhiteboard = dynamic(() => import('@/app/components/chat/CollaborativeWhiteboard'), {
  loading: () => <InitialLoader label="Loading whiteboard" />,
});
const LiveRoomWorkspace = dynamic(() => import('@/app/components/chat/LiveRoomWorkspace'), {
  loading: () => <InitialLoader label="Connecting live room" />,
});
const LiveGameWorkspace = dynamic(() => import('@/app/components/live/LiveGameWorkspace'), {
  loading: () => <InitialLoader label="Loading live game arena" />,
});

export type LiveMode = 'watch' | 'video' | 'voice' | 'whiteboard' | 'uno' | 'ludo' | 'space' | 'snakes';

const MODE_META: Record<
  LiveMode,
  {
    label: string;
    subtitle: string;
    tag: string;
    icon: typeof Tv;
    emblemClass: string;
    roomType: 'watch' | 'video' | 'voice';
  }
> = {
  uno: {
    label: 'Full UNO',
    subtitle: 'Classic, No Mercy stacking & custom action powers',
    tag: '2–12 Players',
    icon: Layers,
    emblemClass: 'border-rose-500/30 bg-rose-500/12 text-rose-500 dark:text-rose-400',
    roomType: 'watch',
  },
  ludo: {
    label: 'Classic Ludo',
    subtitle: '4-token board, captures, safe stars & animated dice',
    tag: '2–4 Players',
    icon: Dices,
    emblemClass: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
    roomType: 'watch',
  },
  space: {
    label: 'Space Fighter',
    subtitle: '60fps 2D starfighter arena with touch joystick & lasers',
    tag: '2P Arena',
    icon: Rocket,
    emblemClass: 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]',
    roomType: 'watch',
  },
  snakes: {
    label: 'Snakes & Ladders',
    subtitle: 'Classic 10×10 climb & slide race with live dice rolls',
    tag: '2–4 Players',
    icon: Sparkles,
    emblemClass: 'border-amber-500/30 bg-amber-500/12 text-amber-600 dark:text-amber-400',
    roomType: 'watch',
  },
  whiteboard: {
    label: 'Whiteboard',
    subtitle: 'Collaborative touch & desktop canvas with zero saved history',
    tag: 'Live Canvas',
    icon: PenTool,
    emblemClass: 'border-sky-500/30 bg-sky-500/12 text-sky-600 dark:text-sky-400',
    roomType: 'video',
  },
  watch: {
    label: 'Watch Party',
    subtitle: 'Synced YouTube, screen share & live expiring reaction bubbles',
    tag: 'TURN Required',
    icon: Tv,
    emblemClass: 'border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
    roomType: 'watch',
  },
  video: {
    label: 'Video Room',
    subtitle: 'Zero-trace WebRTC video with 4 aspect ratios & spotlight',
    tag: 'TURN Required',
    icon: Video,
    emblemClass: 'border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
    roomType: 'video',
  },
  voice: {
    label: 'Voice Room',
    subtitle: 'Low-latency spatial audio lounge with live speaking rings',
    tag: 'TURN Required',
    icon: Mic,
    emblemClass: 'border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
    roomType: 'voice',
  },
};

const GAME_MODES: LiveMode[] = ['uno', 'ludo', 'space', 'snakes'];
const SPACE_MODES: LiveMode[] = ['whiteboard', 'watch', 'video', 'voice'];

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
  const [openingRoom, setOpeningRoom] = useState(false);

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<ChatroomUser | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());

  const [socket, setSocket] = useState<WebSocket | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const presenceClientIdRef = useRef<string>('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteTab, setInviteTab] = useState<'friends' | 'rooms'>('friends');
  const [inviteSearch, setInviteSearch] = useState('');
  const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());
  const [rooms, setRooms] = useState<ChatRoomInfo[]>([]);
  const [invitedRoomIds, setInvitedRoomIds] = useState<Set<string>>(new Set());
  const [invitingRoomId, setInvitingRoomId] = useState<string | null>(null);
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
        const [usersRes, presenceRes, roomsRes] = await Promise.all([
          fetch('/api/chat/users', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/chat/presence', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId: presenceClientIdRef.current, inLiveGame: true, activeRoomId: '' }),
          }),
          fetch('/api/chat/rooms', { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        const [usersData, presenceData, roomsData] = await Promise.all([
          usersRes.json(),
          presenceRes.json(),
          roomsRes.json(),
        ]);
        if (!active) return;
        if (Array.isArray(usersData?.users)) {
          setContacts(usersData.users as Contact[]);
        }
        if (Array.isArray(presenceData?.userIds)) {
          setOnlineIds(new Set((presenceData.userIds as string[]).filter(id => id !== user.id)));
        }
        if (Array.isArray(roomsData?.rooms)) {
          setRooms(roomsData.rooms as ChatRoomInfo[]);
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
      if (presenceClientIdRef.current) {
        void fetch('/api/chat/presence', {
          method: 'DELETE',
          keepalive: true,
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ clientId: presenceClientIdRef.current }),
        });
      }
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

    let pollTimer = 0;
    const pollOnce = async () => {
      if (!active) return;
      try {
        const res = await fetch(
          `/api/live/signal?roomId=${encodeURIComponent(roomCode)}&socketId=${encodeURIComponent(clientId)}&since=${encodeURIComponent(wbSinceRef.current)}`,
          { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } }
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
    };

    const scheduleLoop = async () => {
      await pollOnce();
      if (!active) return;
      const delay = socketRef.current?.readyState === WebSocket.OPEN ? 2000 : 500;
      pollTimer = window.setTimeout(() => void scheduleLoop(), delay);
    };
    void scheduleLoop();

    return () => {
      active = false;
      window.clearTimeout(pollTimer);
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
    () => filteredContacts.filter(c => (onlineIds.has(c.id) || c.online === true) && c.status !== 'offline'),
    [filteredContacts, onlineIds]
  );

  const offlineContacts = useMemo(
    () => filteredContacts.filter(c => (!onlineIds.has(c.id) && c.online !== true) || c.status === 'offline'),
    [filteredContacts, onlineIds]
  );

  const availableRooms = useMemo(() => {
    const q = inviteSearch.trim().toLowerCase();
    return rooms.filter(
      room => room.joined && room.roomType !== 'scribble' && (!q || room.name.toLowerCase().includes(q))
    );
  }, [inviteSearch, rooms]);

  const handleInviteRoom = async (room: ChatRoomInfo) => {
    if (!roomCode || !token || invitingRoomId) return;
    const shareUrl = `${window.location.origin}/live/${encodeURIComponent(roomCode)}`;
    setInvitingRoomId(room.id);
    try {
      const response = await fetch(`/api/chat/rooms/${room.id}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `Join my ${MODE_META[mode].label}: ${shareUrl}` }),
      });
      if (response.ok) {
        setInvitedRoomIds(cur => new Set(cur).add(room.id));
        setInviteFeedback(`Invite posted in #${room.name}`);
        window.setTimeout(() => setInviteFeedback(''), 3000);
      } else {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setInviteFeedback(data?.error || `Unable to post invite in #${room.name}`);
        window.setTimeout(() => setInviteFeedback(''), 3500);
      }
    } catch {
      setInviteFeedback(`Unable to post invite in #${room.name}`);
      window.setTimeout(() => setInviteFeedback(''), 3500);
    } finally {
      setInvitingRoomId(null);
    }
  };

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
      if (openingRoom) return;
      const code = makeRoomCode(chosenMode);
      try {
        sessionStorage.setItem(`goszip-live-creator:${code}`, user.id);
      } catch {
        // Ignore storage restrictions.
      }
      setOpeningRoom(true);
      router.push(`/live/${code}`);
    };

    const handleJoinSubmit = (event: FormEvent) => {
      event.preventDefault();
      if (openingRoom) return;
      const raw = joinInput.trim();
      if (!raw) return;
      try {
        if (raw.startsWith('http://') || raw.startsWith('https://')) {
          const parsed = new URL(raw);
          if (parsed.pathname.startsWith('/live/')) {
            setOpeningRoom(true);
            router.push(parsed.pathname);
            return;
          }
        }
      } catch {
        // Treat as raw room code.
      }
      const cleanCode = raw.replace(/[^a-zA-Z0-9_-]/g, '');
      if (cleanCode.length >= 4) {
        setOpeningRoom(true);
        router.push(`/live/${cleanCode}`);
      }
    };

    return (
      <main className="min-h-[100dvh] bg-[var(--background)] px-3.5 py-5 text-[var(--text-primary)] sm:px-6 sm:py-8">
        <div className="mx-auto max-w-4xl">
          <header className="mb-5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Link
                href="/"
                aria-label="Back to Home"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:bg-[var(--glass-bg-hover)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <Link
                href="/chat"
                className="gz-accent-pill inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-medium"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Chat
              </Link>
            </div>
            <ThemeToggleButton compact />
          </header>

          <div className="mb-5 max-w-xl">
            <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">
              Live Spaces
            </h1>
            <p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">
              Create a room, share the link, or invite online friends.
            </p>
          </div>

          <div className="space-y-6">
            <section aria-label="Multiplayer games">
              <div className="mb-2.5 flex items-center justify-between px-0.5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  Multiplayer Games
                </h2>
                <span className="text-[11px] text-[var(--text-muted)]">Real-time · Zero trace</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {GAME_MODES.map(key => {
                  const info = MODE_META[key];
                  const Icon = info.icon;
                  const active = selectedLobbyMode === key;
                  return (
                    <div
                      key={key}
                      data-selected={active}
                      onClick={() => setSelectedLobbyMode(key)}
                      className="live-hub-card flex cursor-pointer flex-col justify-between gap-4 rounded-[8px] p-4"
                    >
                      <Icon className="live-hub-watermark h-20 w-20 text-[var(--text-primary)]" aria-hidden="true" />
                      <div className="relative z-10 flex items-start gap-3">
                        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[7px] border ${info.emblemClass}`}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">{info.label}</h3>
                            <span className="rounded-[4px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                              {info.tag}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-4 text-[var(--text-secondary)]">{info.subtitle}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={openingRoom}
                        onClick={e => {
                          e.stopPropagation();
                          createRoom(key);
                        }}
                        aria-busy={openingRoom}
                        className="ios-send-btn relative z-10 inline-flex h-9 w-full items-center justify-center gap-2 rounded-[6px] text-xs font-semibold transition-transform active:translate-y-px disabled:cursor-wait disabled:opacity-70"
                      >
                        {openingRoom ? 'Opening room…' : <>Play {info.label} <ArrowRight className="h-3.5 w-3.5" /></>}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section aria-label="Canvas and live rooms">
              <div className="mb-2.5 flex items-center justify-between px-0.5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  Canvas &amp; Live Rooms
                </h2>
                <span className="rounded-[4px] border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-500 dark:text-amber-400">
                  Media Rooms Require TURN
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SPACE_MODES.map(key => {
                  const info = MODE_META[key];
                  const Icon = info.icon;
                  const active = selectedLobbyMode === key;
                  const requiresTurn = key !== 'whiteboard';
                  return (
                    <div
                      key={key}
                      data-selected={active}
                      onClick={() => setSelectedLobbyMode(key)}
                      className={`live-hub-card flex cursor-pointer flex-col justify-between gap-4 rounded-[8px] p-4 ${
                        requiresTurn ? 'opacity-85' : ''
                      }`}
                    >
                      <Icon className="live-hub-watermark h-20 w-20 text-[var(--text-primary)]" aria-hidden="true" />
                      <div className="relative z-10 flex items-start gap-3">
                        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[7px] border ${info.emblemClass}`}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">{info.label}</h3>
                            {requiresTurn ? (
                              <span className="rounded-[4px] border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-amber-500 dark:text-amber-400">
                                Unavailable
                              </span>
                            ) : (
                              <span className="rounded-[4px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                                {info.tag}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[11px] leading-4 text-[var(--text-secondary)]">{info.subtitle}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={openingRoom}
                        onClick={e => {
                          e.stopPropagation();
                          createRoom(key);
                        }}
                        aria-busy={openingRoom}
                        className={`relative z-10 inline-flex h-9 w-full items-center justify-center gap-2 rounded-[6px] text-xs font-semibold transition-colors active:translate-y-px disabled:cursor-wait disabled:opacity-60 ${
                          requiresTurn
                            ? 'border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
                            : 'ios-send-btn'
                        }`}
                      >
                        {openingRoom ? 'Opening room…' : <>Create {info.label} <ArrowRight className="h-3.5 w-3.5" /></>}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <form
            onSubmit={handleJoinSubmit}
            className="ios-glass-panel mt-4 flex flex-col gap-2 rounded-[11px] p-3 sm:flex-row sm:items-center"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Link2 className="h-4 w-4 shrink-0 text-[var(--gz-accent-3)]" />
              <input
                value={joinInput}
                onChange={e => setJoinInput(e.target.value)}
                placeholder="Paste live link or code (e.g. gz-a1b2c3)…"
                className="no-inner-focus gz-accent-ring h-9 min-w-0 flex-1 rounded-[8px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 text-xs text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)]"
              />
            </div>
            <button
              type="submit"
              disabled={!joinInput.trim() || openingRoom}
              aria-busy={openingRoom}
              className="ios-send-btn h-9 shrink-0 rounded-[8px] px-4 text-xs font-semibold disabled:cursor-wait disabled:opacity-45"
            >
              {openingRoom ? 'Opening…' : 'Join'}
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
    <main className="live-shell flex h-[100dvh] overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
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
            contacts={contacts}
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

      {/* Invite Friends Drawer (Solid theme surface, zero bleed-through) */}
      {inviteOpen && (
        <button
          type="button"
          onClick={() => setInviteOpen(false)}
          aria-label="Close invite panel"
          className="profile-overlay fixed inset-0 z-40 cursor-default lg:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 right-0 z-50 flex w-[min(82vw,288px)] shrink-0 flex-col rounded-l-[16px] border-l border-[var(--glass-border)] bg-[var(--background)] transition-transform duration-200 lg:relative lg:translate-x-0 lg:shadow-none ${
          inviteOpen ? 'translate-x-0 shadow-[-18px_0_48px_rgba(0,0,0,0.22)]' : 'translate-x-full shadow-none'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--glass-border)] px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="gz-accent-soft grid h-7 w-7 shrink-0 place-items-center rounded-lg border">
              <Users className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-xs font-semibold text-[var(--text-primary)]">Invite Players</h2>
              <p className="truncate text-[9.5px] text-[var(--text-secondary)]">{info.label}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => void handleShareRoom()}
              title="Share room link"
              aria-label="Share room link"
              className="rounded-lg border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-1.5 text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-text)]"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Share2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)] lg:hidden"
              aria-label="Close invite sidebar"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Friends / Available Rooms Segmented Tabs */}
        <div className="px-3 pt-2.5">
          <div className="relative grid grid-cols-2 rounded-[10px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-1">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/2)] rounded-[7px] bg-[var(--cta-bg)] shadow-sm transition-transform duration-200 ease-out"
              style={{ transform: `translateX(${inviteTab === 'rooms' ? '100%' : '0%'})` }}
            />
            <button
              type="button"
              onClick={() => setInviteTab('friends')}
              className={`relative z-10 flex items-center justify-center gap-1 rounded-[7px] py-1 text-[11px] font-semibold transition-colors ${
                inviteTab === 'friends' ? 'text-[var(--cta-text)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>Friends</span>
              <span className={`text-[9px] tabular-nums ${inviteTab === 'friends' ? 'text-[var(--cta-text)]/85' : 'text-[var(--text-muted)]'}`}>
                {onlineContacts.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setInviteTab('rooms')}
              className={`relative z-10 flex items-center justify-center gap-1 rounded-[7px] py-1 text-[11px] font-semibold transition-colors ${
                inviteTab === 'rooms' ? 'text-[var(--cta-text)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>Rooms</span>
              <span className={`text-[9px] tabular-nums ${inviteTab === 'rooms' ? 'text-[var(--cta-text)]/85' : 'text-[var(--text-muted)]'}`}>
                {availableRooms.length}
              </span>
            </button>
          </div>
        </div>

        <div className="shrink-0 px-3 pb-2 pt-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              value={inviteSearch}
              onChange={e => setInviteSearch(e.target.value)}
              placeholder={inviteTab === 'rooms' ? 'Search available rooms…' : 'Search friends…'}
              className="gz-accent-ring h-8 w-full rounded-[10px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] pl-8 pr-2.5 text-base text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] sm:text-xs"
            />
          </div>
          {inviteFeedback && (
            <p className="mt-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--accent-text)]">
              {inviteFeedback}
            </p>
          )}
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 pb-3">
          {inviteTab === 'rooms' ? (
            <>
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                  Available rooms
                </span>
                <span className="text-[10px] tabular-nums text-[var(--text-muted)]">{availableRooms.length}</span>
              </div>
              {availableRooms.length > 0 ? (
                <div className="space-y-1.5">
                  {availableRooms.map(room => {
                    const sent = invitedRoomIds.has(room.id);
                    const sending = invitingRoomId === room.id;
                    return (
                      <div
                        key={room.id}
                        className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 py-2 transition-colors hover:border-[var(--accent-border)]"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] border border-[var(--glass-border)] bg-[var(--surface-primary)] text-[var(--accent-text)]">
                            <RoomGlyph icon={room.icon} className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1">
                              <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                {room.name}
                              </span>
                              {(room.visibility === 'private' || room.requiresPassword) && (
                                <LockKeyhole className="h-3 w-3 shrink-0 text-[var(--accent-text)]" />
                              )}
                            </div>
                            <p className="mt-0.5 flex items-center gap-1 text-[10px] text-[var(--text-secondary)]">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  room.onlineCount > 0 ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]/60'
                                }`}
                              />
                              <span>{room.onlineCount} active</span>
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={sent || sending}
                          onClick={() => void handleInviteRoom(room)}
                          className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-[7px] px-2.5 text-[10px] font-semibold transition-all ${
                            sent
                              ? 'border border-[var(--success)]/35 bg-[var(--success)]/12 text-[var(--success)]'
                              : 'ios-send-btn shadow-sm disabled:opacity-60'
                          }`}
                        >
                          {sending ? (
                            <LoaderCircle className="h-3 w-3 animate-spin" />
                          ) : sent ? (
                            <>
                              <Check className="h-3 w-3" />
                              Sent
                            </>
                          ) : (
                            <>
                              <Send className="h-3 w-3" />
                              Post
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-[10px] border border-dashed border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 py-5 text-center">
                  <p className="text-[11px] font-medium text-[var(--text-primary)]">No matching rooms</p>
                  <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">Join a room in chat to post invites there.</p>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between px-0.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--success)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)] animate-pulse" />
                  Online now
                </span>
                <span className="text-[10px] tabular-nums text-[var(--text-muted)]">{onlineContacts.length}</span>
              </div>

              {onlineContacts.length > 0 ? (
                <div className="space-y-1.5">
                  {onlineContacts.map(person => {
                    const sent = invitedIds.has(person.id);
                    const isDnd = person.status === 'dnd';
                    return (
                      <div
                        key={person.id}
                        className="flex items-center justify-between gap-2.5 rounded-[10px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 py-2 transition-colors hover:border-[var(--accent-border)]"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span className="relative inline-flex shrink-0 items-center justify-center">
                            <UserAvatar
                              username={person.username}
                              src={person.profileImage}
                              gender={person.gender}
                              size="sm"
                              shape="squircle"
                            />
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface-secondary)] ${
                                isDnd ? 'bg-[var(--danger)]' : 'bg-[var(--success)]'
                              }`}
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex min-w-0 items-center gap-1 overflow-hidden">
                              <MemberBadges badges={person.badges} role={person.role} size="xs" />
                              <p className="truncate text-xs font-semibold leading-tight text-[var(--text-primary)]">{person.username}</p>
                            </div>
                            <p className={`mt-0.5 truncate text-[10px] font-medium leading-tight ${isDnd ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>
                              {isDnd ? 'Do not disturb' : 'Available'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={sent}
                          onClick={() => handleInviteUser(person)}
                          className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-[7px] px-2.5 text-[10px] font-semibold transition-all ${
                            sent
                              ? 'border border-[var(--success)]/35 bg-[var(--success)]/12 text-[var(--success)]'
                              : 'ios-send-btn shadow-sm'
                          }`}
                        >
                          {sent ? (
                            <>
                              <Check className="h-3 w-3" />
                              Sent
                            </>
                          ) : (
                            'Invite'
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-[10px] border border-dashed border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 py-4 text-center">
                  <Users className="mx-auto mb-1.5 h-5 w-5 text-[var(--text-muted)]" />
                  <p className="text-[11px] font-medium text-[var(--text-primary)]">No friends online</p>
                  <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">Switch to Rooms or invite anyone below.</p>
                </div>
              )}

              {offlineContacts.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Offline
                    </span>
                    <span className="text-[10px] tabular-nums text-[var(--text-muted)]">{offlineContacts.length}</span>
                  </div>
                  {offlineContacts.slice(0, 12).map(person => {
                    const sent = invitedIds.has(person.id);
                    return (
                      <div
                        key={person.id}
                        className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--glass-border)] bg-[var(--surface-secondary)]/70 px-2.5 py-1.5 opacity-80 hover:opacity-100"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <UserAvatar
                            username={person.username}
                            src={person.profileImage}
                            gender={person.gender}
                            size="xs"
                            shape="squircle"
                          />
                          <p className="truncate text-xs font-medium text-[var(--text-primary)]">{person.username}</p>
                        </div>
                        <button
                          type="button"
                          disabled={sent}
                          onClick={() => handleInviteUser(person)}
                          className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-[6px] px-2 text-[10px] font-semibold transition-all ${
                            sent
                              ? 'border border-[var(--success)]/35 bg-[var(--success)]/12 text-[var(--success)]'
                              : 'border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)] hover:bg-[var(--accent-soft-2)]'
                          }`}
                        >
                          {sent ? 'Sent' : 'Invite'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </main>
  );
}
