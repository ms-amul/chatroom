'use client';

import '@/app/styles/scribble.css';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Brush, Eraser, Info, LoaderCircle, Play, Send, SkipForward, Square, Trash2, Trophy, Users, X } from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import { hasAdminAccess } from '@/lib/badges';
import type { ScribbleGuess, ScribblePublicState, ScribbleStroke } from '@/lib/scribble';
import { RoomGlyph, type ChatRoomInfo } from './types';

interface ScribbleWorkspaceProps {
  selectedRoom: ChatRoomInfo;
  hasOverlayChat: boolean;
  user: ChatroomUser;
  token: string;
  incomingEvent?: { roomId: string; event: string; scribble?: ScribblePublicState; strokes?: ScribbleStroke[]; guess?: ScribbleGuess } | null;
  onOpenRoomSettings: (room: ChatRoomInfo) => void;
  notificationBell?: ReactNode;
  hasNotifications?: boolean;
}

const COLORS = ['#f8fafc', '#fbbf24', '#fb7185', '#38bdf8', '#34d399', '#a78bfa', '#f97316', '#18181b'];
const WIDTHS = [4, 9, 16];

export default function ScribbleWorkspace({
  selectedRoom,
  hasOverlayChat,
  user,
  token,
  incomingEvent,
  onOpenRoomSettings,
  notificationBell,
  hasNotifications = false,
}: ScribbleWorkspaceProps) {
  const [scribble, setScribble] = useState<ScribblePublicState | null>(null);
  const [lobbyPlayers, setLobbyPlayers] = useState<Array<{ id: string; username: string; online: boolean }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [guessDraft, setGuessDraft] = useState('');
  const [scorecardOpen, setScorecardOpen] = useState(false);
  const [brushColor, setBrushColor] = useState('#f8fafc');
  const [brushWidth, setBrushWidth] = useState(4);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const activePointsRef = useRef<Array<[number, number]>>([]);
  const pendingStrokesRef = useRef<ScribbleStroke[]>([]);
  const flushTimerRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string>('waiting');

  const isAdmin = hasAdminAccess(user);
  const isDrawer = Boolean(scribble?.status === 'playing' && scribble.currentDrawerId === user.id);

  const fetchScribbleState = useCallback(async () => {
    try {
      const response = await fetch(`/api/chat/rooms/${selectedRoom.id}/scribble`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setScribble(data.scribble);
        if (Array.isArray(data.players)) setLobbyPlayers(data.players);
        setError('');
      } else {
        setError(data.error || 'Unable to load Scribble room.');
      }
    } catch {
      setError('Unable to reach Scribble room.');
    } finally {
      setLoading(false);
    }
  }, [selectedRoom.id, token]);

  useEffect(() => {
    let active = true;
    void fetch(`/api/chat/rooms/${selectedRoom.id}/scribble`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(data => {
        if (!active) return;
        if (data.success) {
          setScribble(data.scribble);
          if (Array.isArray(data.players)) setLobbyPlayers(data.players);
          setError('');
        } else {
          setError(data.error || 'Unable to load Scribble room.');
        }
      })
      .catch(() => {
        if (active) setError('Unable to reach Scribble room.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRoom.id, token]);

  useEffect(() => {
    if (!incomingEvent || incomingEvent.roomId !== selectedRoom.id) return;
    const timer = window.setTimeout(() => {
      if (incomingEvent.event === 'state' && incomingEvent.scribble) {
        if (incomingEvent.scribble.currentDrawerId === user.id) {
          void fetchScribbleState();
        } else {
          setScribble(incomingEvent.scribble);
        }
      } else if (incomingEvent.event === 'stroke' && incomingEvent.strokes) {
        setScribble(curr => (curr ? { ...curr, strokes: [...curr.strokes, ...incomingEvent.strokes!].slice(-260) } : curr));
      } else if (incomingEvent.event === 'clear') {
        setScribble(curr => (curr ? { ...curr, strokes: [] } : curr));
      } else if (incomingEvent.event === 'guess' && incomingEvent.guess) {
        setScribble(curr =>
          curr ? { ...curr, guesses: [...curr.guesses, incomingEvent.guess!].slice(-18) } : curr
        );
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchScribbleState, incomingEvent, selectedRoom.id, user.id]);

  // Sync lobby players while waiting, or strokes/guesses while playing for non-drawers
  useEffect(() => {
    if (scribble?.status === 'playing' && isDrawer) return;
    let active = true;
    let timerId = 0;
    const scheduleNext = () => {
      if (!active) return;
      const intervalMs = scribble?.status === 'playing' ? 950 : 2500;
      timerId = window.setTimeout(async () => {
        if (!active) return;
        if (document.visibilityState === 'visible') {
          await fetchScribbleState();
        }
        scheduleNext();
      }, intervalMs);
    };
    scheduleNext();
    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [fetchScribbleState, isDrawer, scribble?.status]);

  // Auto-open scorecard when game ends
  useEffect(() => {
    if (scribble?.status === 'ended' && prevStatusRef.current === 'playing') {
      const timer = window.setTimeout(() => setScorecardOpen(true), 0);
      prevStatusRef.current = scribble.status;
      return () => window.clearTimeout(timer);
    }
    if (scribble?.status) prevStatusRef.current = scribble.status;
  }, [scribble?.status]);

  // Round countdown timer
  useEffect(() => {
    if (scribble?.status !== 'playing' || !scribble.roundEndsAt) return;
    const updateTick = () => {
      const diff = Math.max(0, Math.ceil((new Date(scribble.roundEndsAt!).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    const init = window.setTimeout(updateTick, 0);
    const timer = window.setInterval(updateTick, 1000);
    return () => {
      window.clearTimeout(init);
      window.clearInterval(timer);
    };
  }, [scribble?.roundEndsAt, scribble?.status]);

  // Render strokes onto canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0d1015';
    ctx.fillRect(0, 0, w, h);

    const drawStroke = (stroke: ScribbleStroke) => {
      if (!stroke.points.length) return;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = (stroke.width / 600) * w;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const [x0, y0] = stroke.points[0];
      ctx.moveTo((x0 / 1000) * w, (y0 / 1000) * h);
      if (stroke.points.length === 1) {
        ctx.lineTo((x0 / 1000) * w + 0.1, (y0 / 1000) * h + 0.1);
      } else {
        for (let i = 1; i < stroke.points.length; i += 1) {
          const [xi, yi] = stroke.points[i];
          ctx.lineTo((xi / 1000) * w, (yi / 1000) * h);
        }
      }
      ctx.stroke();
    };

    for (const s of scribble?.strokes || []) drawStroke(s);
    for (const s of pendingStrokesRef.current) drawStroke(s);
  }, [scribble?.strokes]);

  const postAction = useCallback(
    async (payload: Record<string, unknown>) => {
      const response = await fetch(`/api/chat/rooms/${selectedRoom.id}/scribble`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Action failed.');
        return null;
      }
      setError('');
      if (data.scribble) setScribble(data.scribble);
      return data;
    },
    [selectedRoom.id, token]
  );

  const flushStrokes = useCallback(() => {
    if (flushTimerRef.current) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (!pendingStrokesRef.current.length) return;
    const batch = pendingStrokesRef.current.splice(0, pendingStrokesRef.current.length);
    setScribble(curr => (curr ? { ...curr, strokes: [...curr.strokes, ...batch].slice(-260) } : curr));
    void postAction({ action: 'stroke', strokes: batch });
  }, [postAction]);

  const toNormPoint = (event: ReactPointerEvent<HTMLCanvasElement>): [number, number] | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = Math.max(0, Math.min(1000, Math.round(((event.clientX - rect.left) / rect.width) * 1000)));
    const y = Math.max(0, Math.min(1000, Math.round(((event.clientY - rect.top) / rect.height) * 1000)));
    return [x, y];
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer) return;
    const pt = toNormPoint(event);
    if (!pt) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    activePointsRef.current = [pt];
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || !drawingRef.current) return;
    const pt = toNormPoint(event);
    if (!pt) return;
    const pts = activePointsRef.current;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 4) return;
    pts.push(pt);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx && last) {
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = (brushWidth / 600) * canvas.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo((last[0] / 1000) * canvas.width, (last[1] / 1000) * canvas.height);
      ctx.lineTo((pt[0] / 1000) * canvas.width, (pt[1] / 1000) * canvas.height);
      ctx.stroke();
    }
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (activePointsRef.current.length > 0) {
      pendingStrokesRef.current.push({
        color: brushColor,
        width: brushWidth,
        points: [...activePointsRef.current],
      });
      activePointsRef.current = [];
      if (!flushTimerRef.current) {
        flushTimerRef.current = window.setTimeout(flushStrokes, 220);
      }
    }
  };

  const rankedScores = useMemo(() => {
    const entries = Object.entries(scribble?.scores || {}).map(([id, entry]) => ({ id, ...entry }));
    return entries.sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));
  }, [scribble?.scores]);

  const alreadyGuessed = Boolean(scribble?.guessedUserIds?.includes(user.id));

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" aria-hidden={hasOverlayChat}>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2.5 px-3 pb-1.5 pt-2.5 sm:px-5 sm:pt-3">
        {isAdmin ? (
          <button
            type="button"
            onClick={() => onOpenRoomSettings(selectedRoom)}
            aria-label={`${selectedRoom.name} settings`}
            title="Room settings"
            className="ios-glass-pill pointer-events-auto flex min-w-0 max-w-[calc(100%-6.5rem)] items-center gap-2.5 rounded-full py-1.5 pl-2 pr-4 text-left"
          >
            <span className="gz-accent-soft grid h-8 w-8 shrink-0 place-items-center rounded-full border">
              <RoomGlyph icon={selectedRoom.icon} className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold leading-tight text-[var(--text-primary)]">{selectedRoom.name}</span>
              <span className="mt-0.5 block truncate text-[9px] leading-tight text-[var(--text-secondary)]">
                {scribble?.status === 'playing'
                  ? `Round ${scribble.round}/${scribble.maxRounds} · ${scribble.currentDrawerName} drawing`
                  : scribble?.status === 'ended'
                    ? 'Game ended · Tap Scorecard'
                    : `${selectedRoom.onlineCount} online · Scribble lobby`}
              </span>
            </span>
          </button>
        ) : (
          <div className="ios-glass-pill pointer-events-auto flex min-w-0 max-w-[calc(100%-6.5rem)] items-center gap-2.5 rounded-full py-1.5 pl-2 pr-4">
            <span className="gz-accent-soft grid h-8 w-8 shrink-0 place-items-center rounded-full border">
              <RoomGlyph icon={selectedRoom.icon} className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold leading-tight text-[var(--text-primary)]">{selectedRoom.name}</h2>
              <p className="mt-0.5 truncate text-[9px] leading-tight text-[var(--text-secondary)]">
                {scribble?.status === 'playing'
                  ? `Round ${scribble.round}/${scribble.maxRounds} · ${scribble.currentDrawerName} drawing`
                  : scribble?.status === 'ended'
                    ? 'Game ended · View Scorecard'
                    : `${selectedRoom.onlineCount} online · Scribble lobby`}
              </p>
            </div>
          </div>
        )}

        <div className="ios-glass-pill pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-full p-1">
          <button
            type="button"
            onClick={() => setScorecardOpen(open => !open)}
            aria-label="Live scorecard"
            title="Live scorecard"
            className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--gz-accent-soft)] hover:text-[var(--gz-accent-3)]"
          >
            <Info className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
            <span className="hidden sm:inline">Scorecard</span>
          </button>
          {hasNotifications && <span aria-hidden="true" className="h-4 w-px bg-[var(--gz-border)]" />}
          {notificationBell}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-[68px] sm:px-8 sm:pb-4 sm:pt-[78px]">
        <div className="mx-auto flex h-full max-w-3xl flex-col gap-3">
          {loading ? (
            <div className="my-auto flex justify-center">
              <LoaderCircle className="h-5 w-5 animate-spin text-[var(--gz-accent-3)]" />
            </div>
          ) : scribble?.status === 'playing' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Brush className="h-4 w-4 text-[var(--gz-accent-3)]" />
                  {isDrawer ? (
                    <span className="text-xs font-semibold text-emerald-500">
                      Draw: <span className="tracking-wider uppercase text-[var(--gz-accent-3)]">{scribble.currentWord}</span>
                    </span>
                  ) : (
                    <span className="font-mono text-sm font-bold tracking-[0.22em] text-[var(--text-primary)]">
                      {scribble.wordHint} <span className="text-[11px] font-normal tracking-normal text-[var(--text-secondary)]">({scribble.wordLength})</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="scribble-timer rounded-lg bg-[var(--surface-secondary)] px-2 py-1 text-xs font-semibold tabular-nums text-[var(--accent)]">
                    {secondsLeft}s
                  </span>
                  {(isAdmin || isDrawer) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setBusy(true);
                        void postAction({ action: 'next_round' }).finally(() => setBusy(false));
                      }}
                      className="scribble-next-btn inline-flex items-center gap-1 rounded-lg border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
                    >
                      <SkipForward className="h-3 w-3" />
                      Next
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setBusy(true);
                        void postAction({ action: 'stop' }).finally(() => setBusy(false));
                      }}
                      className="scribble-stop-btn inline-flex items-center gap-1 rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/12 px-2.5 py-1 text-[11px] font-medium text-[var(--danger)] hover:bg-[var(--danger)]/20"
                    >
                      <Square className="h-3 w-3" />
                      Stop
                    </button>
                  )}
                </div>
              </div>

              <div className="relative overscroll-none touch-none select-none overflow-hidden rounded-2xl border border-[var(--glass-border)] bg-[#0d1015]">
                <canvas
                  ref={canvasRef}
                  width={1000}
                  height={620}
                  style={{ touchAction: 'none' }}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className={`aspect-[1000/620] max-h-[46dvh] w-full touch-none sm:max-h-none ${isDrawer ? 'cursor-crosshair' : 'cursor-default'}`}
                />
              </div>

              {isDrawer ? (
                <div className="ios-glass-tile flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {COLORS.map(color => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setBrushColor(color)}
                        aria-label={`Color ${color}`}
                        style={{ backgroundColor: color }}
                        className={`h-6 w-6 rounded-full border-2 transition-transform ${
                          brushColor === color ? 'scale-110 border-[var(--accent)]' : 'border-[var(--glass-border-strong)]'
                        }`}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => setBrushColor('#0d1015')}
                      aria-label="Eraser"
                      title="Eraser"
                      className={`grid h-7 w-7 place-items-center rounded-lg border ${
                        brushColor === '#0d1015' ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]' : 'border-[var(--gz-border)] text-[var(--gz-muted)]'
                      }`}
                    >
                      <Eraser className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {WIDTHS.map(w => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setBrushWidth(w)}
                        aria-label={`Brush size ${w}`}
                        className={`grid h-7 w-7 place-items-center rounded-lg border ${
                          brushWidth === w ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)]' : 'border-[var(--gz-border)]'
                        }`}
                      >
                        <span className="rounded-full bg-[var(--text-primary)]" style={{ width: Math.min(14, w + 2), height: Math.min(14, w + 2) }} />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        pendingStrokesRef.current = [];
                        setScribble(curr => (curr ? { ...curr, strokes: [] } : curr));
                        void postAction({ action: 'clear' });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--glass-border)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--glass-bg-hover)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {scribble.guesses.length > 0 && (
                    <div className="ios-glass-tile flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-2xl p-2.5">
                      {scribble.guesses.map(g => (
                        <span
                          key={g.id}
                          className={`rounded-lg px-2 py-1 text-[11px] ${
                            g.correct
                              ? 'bg-emerald-500/20 font-semibold text-emerald-500'
                              : 'scribble-guess-chip border border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <strong className="text-[var(--text-primary)]">{g.username}:</strong> {g.text}
                        </span>
                      ))}
                    </div>
                  )}
                  <form
                    onSubmit={event => {
                      event.preventDefault();
                      if (!guessDraft.trim() || alreadyGuessed || busy) return;
                      const g = guessDraft.trim();
                      setGuessDraft('');
                      void postAction({ action: 'guess', guess: g });
                    }}
                    className="flex gap-2"
                  >
                    <input
                      value={guessDraft}
                      disabled={alreadyGuessed}
                      onChange={event => setGuessDraft(event.target.value)}
                      placeholder={alreadyGuessed ? 'You guessed the word!' : 'Type your guess…'}
                      maxLength={60}
                      className="scribble-input gz-accent-ring h-11 min-w-0 flex-1 rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-4 text-base text-[var(--foreground)] outline-none disabled:opacity-55 sm:text-sm"
                    />
                    <button
                      type="submit"
                      disabled={alreadyGuessed || !guessDraft.trim()}
                      className="gz-accent-btn inline-flex h-11 items-center gap-1.5 rounded-2xl px-4 text-xs font-semibold disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Guess
                    </button>
                  </form>
                </div>
              )}
            </>
          ) : (
            <div className="my-auto mx-auto w-full max-w-md rounded-[14px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-6 text-center">
              <span className="gz-accent-soft mx-auto mb-3 grid h-12 w-12 place-items-center rounded-[10px] border">
                {scribble?.status === 'ended' ? <Trophy className="h-6 w-6" /> : <Brush className="h-6 w-6" />}
              </span>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {scribble?.status === 'ended' ? 'Scribble Game Ended' : 'Scribble Room Lobby'}
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {scribble?.status === 'ended'
                  ? 'Final standings are ready on the Scorecard.'
                  : 'No free chat here — draw & guess together once an admin starts the game.'}
              </p>
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--gz-border)] bg-[var(--gz-surface)] px-3 py-1 text-[11px] text-[var(--gz-muted)]">
                <Users className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
                {selectedRoom.onlineCount} online in room
              </div>
              {isAdmin ? (
                <div className="mt-5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setBusy(true);
                      void postAction({ action: 'start' }).finally(() => setBusy(false));
                    }}
                    className="gz-accent-btn inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {scribble?.status === 'ended' ? 'Play again' : 'Start Scribble Game'}
                  </button>
                </div>
              ) : (
                <p className="mt-4 text-[11px] text-amber-500">Waiting for an admin to start the game…</p>
              )}

              {lobbyPlayers.length > 0 && (
                <div className="mt-5 border-t border-[var(--glass-border)] pt-4 text-left">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Joined players ({lobbyPlayers.length})
                  </p>
                  <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                    {lobbyPlayers.map(player => (
                      <span
                        key={player.id}
                        className="scribble-guess-chip inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] text-[var(--text-primary)]"
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${player.online ? 'bg-emerald-500' : 'bg-[var(--text-muted)]'}`}
                          aria-hidden="true"
                        />
                        <span>{player.username}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-center text-xs text-[var(--danger)]">
              {error}
            </p>
          )}
        </div>
      </div>

      {scorecardOpen && (
        <div
          className="profile-overlay fixed inset-0 z-50 flex items-center justify-center p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setScorecardOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Live Scorecard"
            className="ios-glass-panel w-full max-w-sm rounded-[14px] p-5 shadow-2xl"
          >
            <header className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[var(--accent)]" />
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Live Scorecard</h3>
              </div>
              <button
                type="button"
                onClick={() => setScorecardOpen(false)}
                aria-label="Close scorecard"
                className="rounded-xl border border-[var(--glass-border)] p-1.5 text-[var(--text-muted)] hover:bg-[var(--glass-bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            {rankedScores.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-secondary)]">No scores recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {rankedScores.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="ios-glass-tile flex items-center justify-between rounded-[10px] px-3.5 py-2.5 text-xs"
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="gz-accent-soft grid h-6 w-6 place-items-center rounded-[7px] text-[10px] font-bold">
                        {idx + 1}
                      </span>
                      <span className="font-medium text-[var(--text-primary)]">{entry.username}</span>
                    </span>
                    <span className="font-bold tabular-nums text-[var(--gz-accent-3)]">{entry.score} pts</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
