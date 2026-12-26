'use client';

import '@/app/styles/games.css';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { LoaderCircle, MessageSquare, RotateCcw, Send, Settings, Share2, Users } from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import type { Contact } from '@/app/components/chat/types';
import { bindAudioUnlockOnce } from '@/lib/soundEngine';
import {
  UNO_PRESETS,
  createInitialLiveLudo,
  createInitialLiveSnakes,
  createInitialLiveUno,
  type LiveLudoState,
  type LiveSnakesState,
  type LiveUnoState,
  type UnoModeConfig,
} from '@/lib/liveGameInit';
import type { SpaceSyncPayload } from './games/LiveSpaceFighter';
import type { GameToastEvent } from './games/LiveGameToast';

function LiveGameLoading({ label }: { label: string }) {
  return (
    <div role="status" className="flex min-h-40 flex-1 items-center justify-center gap-2 text-sm text-[var(--text-secondary)]">
      <LoaderCircle className="h-4 w-4 animate-spin" />
      {label}
    </div>
  );
}

const LiveGameLobby = dynamic(() => import('./games/LiveGameLobby'), {
  loading: () => <LiveGameLoading label="Loading game lobby…" />,
});
const LiveGameToast = dynamic(() => import('./games/LiveGameToast'), { loading: () => null });
const LiveFullUno = dynamic(() => import('./games/LiveFullUno'), {
  loading: () => <LiveGameLoading label="Loading UNO…" />,
});
const LiveFullLudo = dynamic(() => import('./games/LiveFullLudo'), {
  loading: () => <LiveGameLoading label="Loading Ludo…" />,
});
const LiveSpaceFighter = dynamic(() => import('./games/LiveSpaceFighter'), {
  loading: () => <LiveGameLoading label="Loading arena…" />,
});
const LiveSnakesLadders = dynamic(() => import('./games/LiveSnakesLadders'), {
  loading: () => <LiveGameLoading label="Loading Snakes & Ladders…" />,
});

export type LiveGameMode = 'uno' | 'ludo' | 'space' | 'snakes';

const REACTION_EMOJIS = ['❤️', '🔥', '😂', '👏', '🤯'] as const;

interface LiveBubbleItem {
  id: string;
  senderUsername: string;
  text: string;
  emoji?: string;
}

export default function LiveGameWorkspace({
  roomCode,
  gameMode,
  user,
  contacts = [],
  socket,
  token,
  onOpenInvite,
  onShareRoom,
}: {
  roomCode: string;
  gameMode: LiveGameMode;
  user: ChatroomUser;
  contacts?: Contact[];
  socket: WebSocket | null;
  token: string | null;
  onOpenInvite: () => void;
  onShareRoom: () => void;
}) {
  const [peers, setPeers] = useState<Array<{ userId: string; username: string }>>([]);
  const [hostUserId, setHostUserId] = useState<string>(user.id);
  const [unoConfig, setUnoConfig] = useState<UnoModeConfig>(() => UNO_PRESETS.classic);
  const [unoState, setUnoState] = useState<LiveUnoState | null>(null);
  const [ludoState, setLudoState] = useState<LiveLudoState | null>(null);
  const [snakesState, setSnakesState] = useState<LiveSnakesState | null>(null);
  const [spaceStarted, setSpaceStarted] = useState(false);
  const [spaceActions, setSpaceActions] = useState<SpaceSyncPayload[]>([]);
  const [bubbles, setBubbles] = useState<LiveBubbleItem[]>([]);
  const [bubbleDraft, setBubbleDraft] = useState('');
  const [gearOpen, setGearOpen] = useState(false);
  const [spaceToast, setSpaceToast] = useState<GameToastEvent | null>(null);
  const [signalError, setSignalError] = useState(false);

  const httpClientIdRef = useRef<string>('');
  const httpSinceRef = useRef<string>('');
  const httpSeenIdsRef = useRef<Set<string>>(new Set());
  const socketReadyRef = useRef(false);
  const bubbleCounterRef = useRef(0);
  const prevPeerCountRef = useRef(0);

  useEffect(() => {
    socketReadyRef.current = Boolean(socket && socket.readyState === WebSocket.OPEN);
  }, [socket]);

  useEffect(() => {
    bindAudioUnlockOnce();
  }, []);

  const allPlayers = useMemo(() => {
    const contactMap = new Map(contacts.map(c => [c.id, c]));
    const map = new Map<
      string,
      { userId: string; username: string; profileImage?: string | null; gender?: string | null }
    >();
    map.set(user.id, {
      userId: user.id,
      username: user.username,
      profileImage: user.profileImage,
      gender: user.gender,
    });
    for (const p of peers) {
      const contact = contactMap.get(p.userId);
      map.set(p.userId, {
        userId: p.userId,
        username: p.username,
        profileImage: contact?.profileImage,
        gender: contact?.gender,
      });
    }
    return [...map.values()].sort((a, b) => {
      if (a.userId === hostUserId) return -1;
      if (b.userId === hostUserId) return 1;
      return a.userId.localeCompare(b.userId);
    });
  }, [contacts, hostUserId, peers, user.gender, user.id, user.profileImage, user.username]);

  const setPeersIfChanged = useCallback((nextPeers: Array<{ userId: string; username: string }>) => {
    setPeers(cur => {
      if (
        cur.length === nextPeers.length &&
        cur.every((item, idx) => item.userId === nextPeers[idx]?.userId && item.username === nextPeers[idx]?.username)
      ) {
        return cur;
      }
      return nextPeers;
    });
  }, []);

  const applyUnoState = useCallback((next: LiveUnoState | null) => {
    if (!next || !next.started) {
      setUnoState(null);
      return;
    }
    if (next.config) {
      setUnoConfig(curCfg =>
        JSON.stringify(curCfg) === JSON.stringify(next.config) ? curCfg : next.config
      );
    }
    setUnoState(cur => {
      if (!cur || !cur.started || cur.matchId !== next.matchId) return next;
      const nextRev = next.rev ?? 1;
      const curRev = cur.rev ?? 1;
      return nextRev > curRev ? next : cur;
    });
  }, []);

  const applyLudoState = useCallback((next: LiveLudoState | null) => {
    if (!next || !next.started) {
      setLudoState(null);
      return;
    }
    setLudoState(cur => {
      if (!cur || !cur.started || cur.matchId !== next.matchId) return next;
      const nextRev = next.rev ?? 1;
      const curRev = cur.rev ?? 1;
      return nextRev > curRev ? next : cur;
    });
  }, []);

  const applySnakesState = useCallback((next: LiveSnakesState | null) => {
    if (!next || !next.started) {
      setSnakesState(null);
      return;
    }
    setSnakesState(cur => {
      if (!cur || !cur.started || cur.matchId !== next.matchId) return next;
      const nextRev = next.rev ?? 1;
      const curRev = cur.rev ?? 1;
      return nextRev > curRev ? next : cur;
    });
  }, []);

  const sendSignal = useCallback(
    (type: 'game:state' | 'game:action' | 'live:bubble', payload: unknown) => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(
          JSON.stringify(
            type === 'live:bubble'
              ? { type, roomId: roomCode, bubble: payload }
              : { type, roomId: roomCode, payload }
          )
        );
      }
      if (!token || !httpClientIdRef.current) return;
      void fetch('/api/live/signal', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: type,
          roomId: roomCode,
          socketId: httpClientIdRef.current,
          payload,
        }),
        cache: 'no-store',
      })
        .then(response => {
          if (!response.ok) throw new Error('Failed to sync live game action');
          setSignalError(false);
        })
        .catch(() => setSignalError(true));
    },
    [roomCode, socket, token]
  );

  const pushBubble = useCallback((bubble: LiveBubbleItem) => {
    setBubbles(cur => {
      if (cur.some(item => item.id === bubble.id)) return cur;
      return [...cur.slice(-10), bubble];
    });
    window.setTimeout(() => {
      setBubbles(cur => cur.filter(item => item.id !== bubble.id));
    }, 5200);
  }, []);

  const effectiveUnoState = useMemo(
    () => (unoState && unoState.started ? unoState : createInitialLiveUno(allPlayers, unoConfig)),
    [allPlayers, unoConfig, unoState]
  );
  const effectiveLudoState = useMemo(
    () => (ludoState && ludoState.started ? ludoState : createInitialLiveLudo(allPlayers)),
    [allPlayers, ludoState]
  );
  const effectiveSnakesState = useMemo(
    () => (snakesState && snakesState.started ? snakesState : createInitialLiveSnakes(allPlayers)),
    [allPlayers, snakesState]
  );

  const isMatchStarted =
    gameMode === 'uno'
      ? Boolean(unoState?.started)
      : gameMode === 'ludo'
        ? Boolean(ludoState?.started)
        : gameMode === 'snakes'
          ? Boolean(snakesState?.started)
          : spaceStarted;

  // Re-sync live match state if another peer joins while match is already running
  useEffect(() => {
    const prevCount = prevPeerCountRef.current;
    prevPeerCountRef.current = peers.length;
    if (hostUserId !== user.id || !isMatchStarted || peers.length <= prevCount) return;
    if (gameMode === 'uno' && unoState?.started) {
      sendSignal('game:state', { gameMode: 'uno', state: unoState });
    } else if (gameMode === 'ludo' && ludoState?.started) {
      sendSignal('game:state', { gameMode: 'ludo', state: ludoState });
    } else if (gameMode === 'snakes' && snakesState?.started) {
      sendSignal('game:state', { gameMode: 'snakes', state: snakesState });
    } else if (gameMode === 'space' && spaceStarted) {
      sendSignal('game:state', { gameMode: 'space', state: { started: true } });
    }
  }, [
    gameMode,
    hostUserId,
    isMatchStarted,
    ludoState,
    peers.length,
    sendSignal,
    snakesState,
    spaceStarted,
    unoState,
    user.id,
  ]);

  // HTTP signaling poll (guarantees cross-instance Vercel sync)
  useEffect(() => {
    if (!token) return;
    if (!httpClientIdRef.current) {
      httpClientIdRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `g-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }
    const clientId = httpClientIdRef.current;
    let active = true;
    let isCreator = false;
    try {
      isCreator = sessionStorage.getItem(`goszip-live-creator:${roomCode}`) === user.id;
    } catch {
      isCreator = false;
    }

    void fetch('/api/live/signal', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'join',
        roomId: roomCode,
        socketId: clientId,
        audio: false,
        video: false,
        screen: false,
        ...(isCreator ? { isCreator: true } : {}),
      }),
    });

    const pollOnce = async () => {
      if (!active) return;
      try {
        const res = await fetch(
          `/api/live/signal?roomId=${encodeURIComponent(roomCode)}&socketId=${encodeURIComponent(clientId)}&since=${encodeURIComponent(httpSinceRef.current)}`,
          { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          hostUserId?: string;
          peers?: Array<{ userId: string; username: string }>;
          events?: Array<{ id: string; type: string; payload: unknown }>;
          serverTime?: string;
        };
        if (data.serverTime) httpSinceRef.current = data.serverTime;
        if (typeof data.hostUserId === 'string' && data.hostUserId) setHostUserId(data.hostUserId);
        if (Array.isArray(data.peers)) setPeersIfChanged(data.peers);
        if (Array.isArray(data.events)) {
          for (const ev of data.events) {
            if (httpSeenIdsRef.current.has(ev.id)) continue;
            httpSeenIdsRef.current.add(ev.id);
            if (ev.type === 'game:state' && ev.payload && typeof ev.payload === 'object') {
              const p = ev.payload as { gameMode?: string; configOnly?: boolean; unoConfig?: UnoModeConfig; state?: unknown };
              if (p.gameMode === 'uno') {
                if (p.configOnly && p.unoConfig) {
                  setUnoConfig(p.unoConfig);
                } else {
                  applyUnoState((p.state as LiveUnoState | null) ?? null);
                }
              } else if (p.gameMode === 'ludo') {
                applyLudoState((p.state as LiveLudoState | null) ?? null);
              } else if (p.gameMode === 'snakes') {
                applySnakesState((p.state as LiveSnakesState | null) ?? null);
              } else if (p.gameMode === 'space' && p.state && typeof p.state === 'object') {
                const started = Boolean((p.state as { started?: boolean }).started);
                setSpaceStarted(started);
                if (!started) setSpaceActions([]);
              }
            } else if (ev.type === 'game:action' && ev.payload) {
              const act = ev.payload as SpaceSyncPayload;
              setSpaceActions(cur => [...cur.slice(-120), act]);
              if (act.kind === 'hit' && act.targetId === user.id) {
                setSpaceToast({
                  id: Date.now(),
                  mood: 'oops',
                  title: `${act.username} blasted you!`,
                  subtitle: 'Evade & return fire 💥',
                  fallbackEmoji: '💥',
                });
              }
            } else if (ev.type === 'live:bubble' && ev.payload) {
              pushBubble(ev.payload as LiveBubbleItem);
            }
          }
        }
      } catch {
        // Ignore transient poll errors.
      }
    };

    let pollTimer = 0;
    let pollInFlight = false;
    let pollRequested = false;
    const scheduleLoop = async () => {
      if (!active) return;
      if (pollInFlight) {
        pollRequested = true;
        return;
      }
      pollInFlight = true;
      await pollOnce();
      pollInFlight = false;
      if (!active) return;
      const runImmediately = pollRequested;
      pollRequested = false;
      const pollDelay = runImmediately
        ? 0
        : socketReadyRef.current
          ? gameMode === 'space'
            ? 1500
            : 2000
          : gameMode === 'space'
            ? 350
            : 800;
      pollTimer = window.setTimeout(() => void scheduleLoop(), pollDelay);
    };
    void scheduleLoop();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && active) {
        window.clearTimeout(pollTimer);
        void scheduleLoop();
      }
    };
    const onPageShow = () => {
      if (!active) return;
      window.clearTimeout(pollTimer);
      void scheduleLoop();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      active = false;
      window.clearTimeout(pollTimer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [applyLudoState, applySnakesState, applyUnoState, gameMode, pushBubble, roomCode, setPeersIfChanged, token, user.id]);

  // WebSocket listener when available
  useEffect(() => {
    if (!socket) return;
    const onMessage = (raw: MessageEvent) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      if (msg.roomId !== roomCode) return;
      if (msg.type === 'live:peers' && Array.isArray(msg.peers)) {
        setPeersIfChanged(msg.peers as Array<{ userId: string; username: string }>);
      } else if (msg.type === 'live:peer-joined' && msg.peer) {
        const joined = msg.peer as { userId: string; username: string };
        setPeers(cur => (cur.some(p => p.userId === joined.userId) ? cur : [...cur, joined]));
      } else if (msg.type === 'live:peer-left' && typeof msg.userId === 'string') {
        setPeers(cur => cur.filter(p => p.userId !== msg.userId));
      } else if (msg.type === 'game:state' && msg.payload && typeof msg.payload === 'object') {
        const p = msg.payload as { gameMode?: string; configOnly?: boolean; unoConfig?: UnoModeConfig; state?: unknown };
        if (p.gameMode === 'uno') {
          if (p.configOnly && p.unoConfig) {
            setUnoConfig(p.unoConfig);
          } else {
            applyUnoState((p.state as LiveUnoState | null) ?? null);
          }
        } else if (p.gameMode === 'ludo') {
          applyLudoState((p.state as LiveLudoState | null) ?? null);
        } else if (p.gameMode === 'snakes') {
          applySnakesState((p.state as LiveSnakesState | null) ?? null);
        } else if (p.gameMode === 'space' && p.state && typeof p.state === 'object') {
          const started = Boolean((p.state as { started?: boolean }).started);
          setSpaceStarted(started);
          if (!started) setSpaceActions([]);
        }
      } else if (msg.type === 'game:action' && msg.payload) {
        const act = msg.payload as SpaceSyncPayload;
        setSpaceActions(cur => [...cur.slice(-120), act]);
        if (act.kind === 'hit' && act.targetId === user.id) {
          setSpaceToast({
            id: Date.now(),
            mood: 'oops',
            title: `${act.username} blasted you!`,
            subtitle: 'Evade & return fire 💥',
            fallbackEmoji: '💥',
          });
        }
      } else if (msg.type === 'live:bubble' && msg.bubble) {
        pushBubble(msg.bubble as LiveBubbleItem);
      }
    };
    socket.addEventListener('message', onMessage);
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'live:join', roomId: roomCode, audio: false, video: false, screen: false }));
    }
    return () => {
      socket.removeEventListener('message', onMessage);
    };
  }, [applyLudoState, applySnakesState, applyUnoState, pushBubble, roomCode, setPeersIfChanged, socket, user.id]);

  const sendBubble = (text: string, emoji?: string) => {
    const clean = text.trim();
    if (!clean && !emoji) return;
    bubbleCounterRef.current += 1;
    const bubble: LiveBubbleItem = {
      id: `gb-${bubbleCounterRef.current}-${user.id}`,
      senderUsername: user.username,
      text: clean || emoji || '',
      ...(emoji ? { emoji } : {}),
    };
    pushBubble(bubble);
    sendSignal('live:bubble', bubble);
    setBubbleDraft('');
  };

  const handleChangeUnoConfig = (nextConfig: UnoModeConfig) => {
    setUnoConfig(nextConfig);
    if (hostUserId === user.id) {
      sendSignal('game:state', { gameMode: 'uno', configOnly: true, unoConfig: nextConfig });
    }
  };

  const handleStartMatch = () => {
    if (hostUserId !== user.id || allPlayers.length < 2) return;
    if (gameMode === 'uno') {
      const next = createInitialLiveUno(allPlayers, unoConfig);
      setUnoState(next);
      sendSignal('game:state', { gameMode: 'uno', state: next });
    } else if (gameMode === 'ludo') {
      const next = createInitialLiveLudo(allPlayers);
      setLudoState(next);
      sendSignal('game:state', { gameMode: 'ludo', state: next });
    } else if (gameMode === 'snakes') {
      const next = createInitialLiveSnakes(allPlayers);
      setSnakesState(next);
      sendSignal('game:state', { gameMode: 'snakes', state: next });
    } else if (gameMode === 'space') {
      setSpaceActions([]);
      setSpaceStarted(true);
      sendSignal('game:state', { gameMode: 'space', state: { started: true } });
    }
  };

  const handleBackToLobby = () => {
    if (hostUserId !== user.id) return;
    if (gameMode === 'uno') {
      setUnoState(null);
      sendSignal('game:state', { gameMode: 'uno', state: { started: false } });
    } else if (gameMode === 'ludo') {
      setLudoState(null);
      sendSignal('game:state', { gameMode: 'ludo', state: { started: false } });
    } else if (gameMode === 'snakes') {
      setSnakesState(null);
      sendSignal('game:state', { gameMode: 'snakes', state: { started: false } });
    } else if (gameMode === 'space') {
      setSpaceStarted(false);
      setSpaceActions([]);
      sendSignal('game:state', { gameMode: 'space', state: { started: false } });
    }
  };

  const handleRestart = () => {
    if (gameMode === 'uno') {
      const next = createInitialLiveUno(allPlayers, unoConfig);
      setUnoState(next);
      sendSignal('game:state', { gameMode: 'uno', state: next });
    } else if (gameMode === 'ludo') {
      const next = createInitialLiveLudo(allPlayers);
      setLudoState(next);
      sendSignal('game:state', { gameMode: 'ludo', state: next });
    } else if (gameMode === 'snakes') {
      const next = createInitialLiveSnakes(allPlayers);
      setSnakesState(next);
      sendSignal('game:state', { gameMode: 'snakes', state: next });
    }
  };

  const onSubmitBubble = (e: FormEvent) => {
    e.preventDefault();
    sendBubble(bubbleDraft);
  };

  const activeToast = !isMatchStarted
    ? null
    : gameMode === 'uno'
      ? effectiveUnoState.toast ?? null
      : gameMode === 'ludo'
        ? effectiveLudoState.toast ?? null
        : gameMode === 'snakes'
          ? effectiveSnakesState.toast ?? null
          : spaceToast;

  return (
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--background)]">
      <LiveGameToast event={activeToast} token={token} />
      {/* Ephemeral Bubbles */}
      <div className="pointer-events-none fixed bottom-20 right-4 z-30 flex max-w-[260px] flex-col items-end gap-2">
        {bubbles.map(b => (
          <div
            key={b.id}
            className="live-ephemeral-bubble ios-glass-pill rounded-[10px] border-[var(--accent-border)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <span className="mr-1.5 text-[10px] font-semibold text-[var(--gz-accent-3)]">{b.senderUsername}:</span>
            <span>{b.text}</span>
          </div>
        ))}
      </div>

      {/* Main Game Stage */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {!isMatchStarted ? (
          <LiveGameLobby
            gameMode={gameMode}
            players={allPlayers}
            currentUserId={user.id}
            hostUserId={hostUserId}
            unoConfig={unoConfig}
            onChangeUnoConfig={handleChangeUnoConfig}
            onStartMatch={handleStartMatch}
            onOpenInvite={onOpenInvite}
            onShareRoom={onShareRoom}
          />
        ) : gameMode === 'uno' ? (
          <LiveFullUno
            state={effectiveUnoState}
            currentUserId={user.id}
            players={allPlayers}
            onUpdateState={next => {
              setUnoState(next);
              sendSignal('game:state', { gameMode: 'uno', state: next });
            }}
            onRestart={handleRestart}
          />
        ) : gameMode === 'ludo' ? (
          <LiveFullLudo
            state={effectiveLudoState}
            currentUserId={user.id}
            players={allPlayers}
            onUpdateState={next => {
              setLudoState(next);
              sendSignal('game:state', { gameMode: 'ludo', state: next });
            }}
            onRestart={handleRestart}
          />
        ) : gameMode === 'snakes' ? (
          <LiveSnakesLadders
            state={effectiveSnakesState}
            currentUserId={user.id}
            players={allPlayers}
            onUpdateState={next => {
              setSnakesState(next);
              sendSignal('game:state', { gameMode: 'snakes', state: next });
            }}
            onRestart={handleRestart}
          />
        ) : (
          <LiveSpaceFighter
            currentUserId={user.id}
            currentUsername={user.username}
            players={allPlayers}
            incomingActions={spaceActions}
            onEmitAction={payload => sendSignal('game:action', payload)}
          />
        )}
      </div>

      {/* Gear Menu Popover */}
      {gearOpen && (
        <div className="ios-glass-popover fixed bottom-16 left-3 z-40 flex w-56 flex-col gap-1.5 rounded-[11px] p-2 shadow-2xl">
          <button
            type="button"
            onClick={() => {
              setGearOpen(false);
              onOpenInvite();
            }}
            className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-xs text-[var(--foreground)]"
          >
            <Users className="h-4 w-4 text-[var(--gz-accent-3)]" />
            Invite Players ({allPlayers.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setGearOpen(false);
              onShareRoom();
            }}
            className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-xs text-[var(--foreground)]"
          >
            <Share2 className="h-4 w-4 text-sky-400" />
            Share Room Link
          </button>
          {isMatchStarted && hostUserId === user.id && (
            <button
              type="button"
              onClick={() => {
                setGearOpen(false);
                handleBackToLobby();
              }}
              className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-xs text-[var(--foreground)]"
            >
              <RotateCcw className="h-4 w-4 text-[var(--success)]" />
              Back to Lobby
            </button>
          )}
          <Link
            href="/chat"
            className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-xs text-[var(--foreground)]"
          >
            <MessageSquare className="h-4 w-4 text-[var(--gz-muted)]" />
            Back to Chat
          </Link>
        </div>
      )}

      {/* Bottom Ephemeral Bubble Bar + Gear */}
      {signalError && (
        <p role="status" className="px-3 pt-1 text-center text-[11px] text-[var(--warning)]">
          Game sync is unavailable. Check your connection.
        </p>
      )}
      <footer className="chat-footer-dock flex items-center gap-2 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2.5 sm:pb-2.5">
        <button
          type="button"
          onClick={() => setGearOpen(o => !o)}
          aria-label="Game options and invite"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--foreground)] hover:border-[var(--gz-accent-border)]"
        >
          <Settings className="h-4 w-4" />
        </button>

        <form onSubmit={onSubmitBubble} className="flex min-w-0 flex-1 items-center gap-1.5">
          <input
            value={bubbleDraft}
            onChange={e => setBubbleDraft(e.target.value)}
            placeholder="Say something…"
            maxLength={120}
            className="no-inner-focus gz-accent-ring h-9 min-w-0 flex-1 rounded-[9px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 text-xs text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)]"
          />
          <button
            type="submit"
            disabled={!bubbleDraft.trim()}
            aria-label="Send bubble message"
            className="ios-send-btn grid h-9 w-9 shrink-0 place-items-center rounded-[9px] disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>

        <div className="hidden items-center gap-1 sm:flex">
          {REACTION_EMOJIS.map(emoji => (
            <button
              key={emoji}
              type="button"
              onClick={() => sendBubble('', emoji)}
              className="grid h-8 w-8 place-items-center rounded-lg text-base hover:bg-[var(--gz-surface-2)] active:scale-95"
            >
              {emoji}
            </button>
          ))}
        </div>
      </footer>
    </section>
  );
}
