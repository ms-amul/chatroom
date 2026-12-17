'use client';

import { Dices, RotateCcw, Trophy } from 'lucide-react';
import UserAvatar from '@/app/components/UserAvatar';
import type { LiveSnakesState } from '@/lib/liveGameInit';
import { playGameSound } from '@/lib/soundEngine';
import type { GameToastEvent } from './LiveGameToast';

const LADDERS: Record<number, number> = { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92 };
const SNAKES: Array<{ from: number; to: number; body: string; belly: string }> = [
  { from: 27, to: 5, body: '#f43f5e', belly: '#fda4af' },
  { from: 40, to: 3, body: '#ec4899', belly: '#f9a8d4' },
  { from: 43, to: 18, body: '#f97316', belly: '#fdba74' },
  { from: 54, to: 31, body: '#a855f7', belly: '#d8b4fe' },
  { from: 66, to: 45, body: '#ef4444', belly: '#fca5a5' },
  { from: 76, to: 58, body: '#e11d48', belly: '#fda4af' },
  { from: 89, to: 53, body: '#8b5cf6', belly: '#c4b5fd' },
  { from: 99, to: 41, body: '#be123c', belly: '#fda4af' },
];
const SNAKE_MAP: Record<number, number> = Object.fromEntries(SNAKES.map(s => [s.from, s.to]));
const PLAYER_COLORS = ['#f43f5e', '#38bdf8', '#10b981', '#facc15'];
const DIE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export function createInitialLiveSnakes(players: Array<{ userId: string; username: string }>): LiveSnakesState {
  const order = players.slice(0, 4).map(p => p.userId);
  const names: Record<string, string> = {};
  const positions: Record<string, number> = {};
  for (const p of players.slice(0, 4)) {
    names[p.userId] = p.username;
    positions[p.userId] = 1;
  }
  return {
    matchId: `snakes-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    rev: 1,
    started: order.length >= 2,
    playerOrder: order,
    playerNames: names,
    positions,
    turnIndex: 0,
    lastDice: null,
    lastRollerName: null,
    rollTick: 0,
    lastNote: order.length >= 2 ? `${names[order[0]]} rolls first!` : 'Waiting for another player…',
    winnerId: null,
    winnerName: null,
  };
}

function cellCenter(num: number): { x: number; y: number } {
  const zero = num - 1;
  const rowFromBottom = Math.floor(zero / 10);
  const colRaw = zero % 10;
  const col = rowFromBottom % 2 === 0 ? colRaw : 9 - colRaw;
  const row = 9 - rowFromBottom;
  return { x: col * 10 + 5, y: row * 10 + 5 };
}

export default function LiveSnakesLadders({
  state,
  currentUserId,
  players,
  onUpdateState,
  onRestart,
}: {
  state: LiveSnakesState;
  currentUserId: string;
  players: Array<{ userId: string; username: string; profileImage?: string | null; gender?: string | null }>;
  onUpdateState: (next: LiveSnakesState) => void;
  onRestart: () => void;
}) {
  const order = Array.isArray(state.playerOrder) ? state.playerOrder : [];
  const positions = state.positions || {};
  const activePlayerId = order[state.turnIndex] || '';
  const isMyTurn = !state.winnerId && Boolean(state.started) && activePlayerId === currentUserId;
  const playerMetaMap = new Map(players.map(p => [p.userId, p]));
  const activeMeta = playerMetaMap.get(activePlayerId);

  const rollDice = () => {
    if (!isMyTurn) return;
    const roll = Math.floor(Math.random() * 6) + 1;
    const curPos = state.positions[currentUserId] ?? 1;
    let nextPos = curPos + roll;
    let note = `${state.playerNames[currentUserId]} rolled ${roll}`;
    let toast: GameToastEvent | null = null;

    if (nextPos > 100) {
      nextPos = curPos;
      note = `${state.playerNames[currentUserId]} rolled ${roll} (need exact 100)`;
      playGameSound('dice');
    } else if (LADDERS[nextPos]) {
      const to = LADDERS[nextPos];
      note = `${state.playerNames[currentUserId]} climbed ladder ${nextPos} → ${to}!`;
      playGameSound('climb');
      toast = {
        id: Date.now(),
        mood: 'hype',
        title: `Ladder boost! ${nextPos} → ${to}`,
        subtitle: `${state.playerNames[currentUserId]} is flying up! 🚀`,
        fallbackEmoji: '🪜',
      };
      nextPos = to;
    } else if (SNAKE_MAP[nextPos]) {
      const to = SNAKE_MAP[nextPos];
      note = `${state.playerNames[currentUserId]} hit snake ${nextPos} → ${to}!`;
      playGameSound('slide');
      toast = {
        id: Date.now(),
        mood: 'tease',
        title: `Snake bite! ${nextPos} → ${to} 🐍`,
        subtitle: `Ouch! ${state.playerNames[currentUserId]} slid all the way down 😂`,
        fallbackEmoji: '🐍',
      };
      nextPos = to;
    } else {
      playGameSound(nextPos === 100 ? 'win' : 'dice');
    }

    const won = nextPos === 100;
    const nextTurn = won ? state.turnIndex : roll === 6 ? state.turnIndex : (state.turnIndex + 1) % order.length;
    if (won) {
      toast = {
        id: Date.now(),
        mood: 'win',
        title: `${state.playerNames[currentUserId]} reached 100!`,
        subtitle: 'Snakes & Ladders Champion 👑',
        fallbackEmoji: '👑',
      };
    } else if (roll === 6) {
      note += ' (Bonus roll!)';
    }

    onUpdateState({
      ...state,
      rev: (state.rev ?? 1) + 1,
      positions: { ...state.positions, [currentUserId]: nextPos },
      lastDice: roll,
      lastRollerName: state.playerNames[currentUserId],
      rollTick: (state.rollTick ?? 0) + 1,
      turnIndex: nextTurn,
      lastNote: note,
      toast,
      winnerId: won ? currentUserId : null,
      winnerName: won ? state.playerNames[currentUserId] : null,
    });
  };

  if (!state.started) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <Dices className="h-10 w-10 text-[var(--gz-accent-3)]" />
        <h2 className="text-base font-bold text-[var(--foreground)]">Waiting for players ({players.length}/4)</h2>
        <p className="max-w-xs text-xs text-[var(--gz-muted)]">
          Invite a friend with the Gear icon below to start Snakes &amp; Ladders!
        </p>
      </div>
    );
  }

  const gridNumbers: number[] = [];
  for (let r = 0; r < 10; r += 1) {
    const rowFromBottom = 9 - r;
    const base = rowFromBottom * 10;
    for (let c = 0; c < 10; c += 1) {
      gridNumbers.push(rowFromBottom % 2 === 0 ? base + c + 1 : base + (10 - c));
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-2 p-2.5 sm:p-4">
      {!state.winnerId && (
        <div
          className={`flex w-full max-w-[420px] items-center justify-between gap-2 rounded-xl border px-3 py-1.5 transition-all ${
            isMyTurn
              ? 'border-[var(--accent)] bg-[var(--accent-soft-2)] shadow-[0_0_16px_var(--accent-glow)]'
              : 'border-[var(--glass-border)] bg-[var(--surface-secondary)]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <UserAvatar
              username={state.playerNames[activePlayerId] || 'Player'}
              src={activeMeta?.profileImage}
              gender={activeMeta?.gender}
              size="xs"
            />
            <span className="truncate text-xs font-bold text-[var(--text-primary)]">
              {isMyTurn ? 'YOUR TURN · Roll the dice!' : `${state.playerNames[activePlayerId] || 'Player'}'s turn`}
            </span>
          </div>
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: PLAYER_COLORS[Math.max(0, order.indexOf(activePlayerId)) % 4] }}
          />
        </div>
      )}

      {/* Players */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {order.map((pid, idx) => {
          const pMeta = playerMetaMap.get(pid);
          return (
            <div
              key={pid}
              className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition-all ${
                activePlayerId === pid && !state.winnerId
                  ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft)] font-semibold shadow-[0_0_12px_var(--gz-accent-glow)]'
                  : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
              }`}
            >
              <UserAvatar username={state.playerNames[pid] || 'P'} src={pMeta?.profileImage} gender={pMeta?.gender} size="xxs" />
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: PLAYER_COLORS[idx % 4] }} />
              <span>{state.playerNames[pid]}</span>
              <span className="text-[10px] text-[var(--gz-muted)]">#{state.positions[pid] ?? 1}</span>
            </div>
          );
        })}
      </div>

      {/* 10x10 Board with Wooden Ladders & Illustrated Serpents */}
      <div className="relative aspect-square w-full max-w-[420px] overflow-hidden rounded-xl border border-[var(--gz-border)] bg-[#0b0e18] shadow-2xl">
        <div className="grid h-full w-full grid-cols-10 grid-rows-10">
          {gridNumbers.map(num => {
            const isLadder = Boolean(LADDERS[num]);
            const isSnake = Boolean(SNAKE_MAP[num]);
            return (
              <div
                key={num}
                className={`relative flex items-start justify-start border border-white/[0.05] p-0.5 text-[8px] font-bold sm:text-[9px] ${
                  num === 100
                    ? 'bg-amber-400/25 text-amber-300'
                    : num === 1
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : isLadder
                        ? 'bg-emerald-500/10 text-emerald-300'
                        : isSnake
                          ? 'bg-rose-500/10 text-rose-300'
                          : num % 2 === 0
                            ? 'bg-white/[0.03] text-slate-400'
                            : 'bg-white/[0.01] text-slate-500'
                }`}
              >
                {num === 100 ? '👑' : num}
              </div>
            );
          })}
        </div>

        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full">
          {/* Wooden Ladders */}
          {Object.entries(LADDERS).map(([fromStr, to]) => {
            const a = cellCenter(Number(fromStr));
            const b = cellCenter(to);
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.hypot(dx, dy) || 1;
            const nx = (-dy / len) * 1.35;
            const ny = (dx / len) * 1.35;
            const rungs = Math.max(4, Math.floor(len / 4));
            return (
              <g key={`lad-${fromStr}`} opacity="0.9">
                <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#d97706" strokeWidth="0.9" strokeLinecap="round" />
                <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#f59e0b" strokeWidth="0.9" strokeLinecap="round" />
                {Array.from({ length: rungs }).map((_, i) => {
                  const t = (i + 1) / (rungs + 1);
                  const rx = a.x + dx * t;
                  const ry = a.y + dy * t;
                  return (
                    <line
                      key={i}
                      x1={rx + nx}
                      y1={ry + ny}
                      x2={rx - nx}
                      y2={ry - ny}
                      stroke="#fbbf24"
                      strokeWidth="0.7"
                      strokeLinecap="round"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Illustrated Serpents */}
          {SNAKES.map((snake, idx) => {
            const head = cellCenter(snake.from);
            const tail = cellCenter(snake.to);
            const dx = tail.x - head.x;
            const dy = tail.y - head.y;
            const sway = idx % 2 === 0 ? 7 : -7;
            const c1x = head.x + dx * 0.3 + sway;
            const c1y = head.y + dy * 0.25;
            const c2x = head.x + dx * 0.7 - sway;
            const c2y = head.y + dy * 0.75;
            const d = `M ${head.x} ${head.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tail.x} ${tail.y}`;
            return (
              <g key={`sn-${snake.from}`} opacity="0.92">
                <path d={d} fill="none" stroke={snake.body} strokeWidth="2.1" strokeLinecap="round" />
                <path d={d} fill="none" stroke={snake.belly} strokeWidth="0.85" strokeDasharray="1.8 2.2" strokeLinecap="round" />
                <circle cx={head.x} cy={head.y} r="2" fill={snake.body} />
                <circle cx={head.x - 0.65} cy={head.y - 0.55} r="0.45" fill="#ffffff" />
                <circle cx={head.x + 0.65} cy={head.y - 0.55} r="0.45" fill="#ffffff" />
              </g>
            );
          })}

          {/* Player Tokens */}
          {order.map((pid, idx) => {
            const pos = positions[pid] ?? 1;
            const pt = cellCenter(pos);
            const offset = (idx - (order.length - 1) / 2) * 1.7;
            return (
              <g key={pid} className="transition-all duration-300">
                <circle cx={pt.x + offset} cy={pt.y} r="2.7" fill={PLAYER_COLORS[idx % 4]} stroke="#ffffff" strokeWidth="0.7" />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live Shared Dice + Controls */}
      <div className="flex w-full max-w-[420px] items-center justify-between gap-2.5 rounded-[10px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div
            key={state.rollTick ?? 0}
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-[9px] border border-[var(--gz-accent-border)] bg-[var(--gz-surface)] text-2xl leading-none shadow-inner ${
              state.lastDice ? 'game-dice-tumble' : ''
            }`}
          >
            {state.lastDice ? DIE_FACES[state.lastDice - 1] : '🎲'}
          </div>
          <div className="min-w-0">
            {state.lastDice && state.lastRollerName && (
              <p className="truncate text-[10px] font-bold text-[var(--gz-accent-3)]">
                {state.lastRollerName} rolled {state.lastDice}
              </p>
            )}
            <p className="truncate text-[11px] text-[var(--gz-muted)]">{state.lastNote}</p>
          </div>
        </div>

        {state.winnerId ? (
          <button
            type="button"
            onClick={onRestart}
            className="ios-send-btn inline-flex shrink-0 items-center gap-1 rounded-[9px] px-3 py-2 text-xs font-semibold"
          >
            <Trophy className="h-3.5 w-3.5" /> <RotateCcw className="h-3.5 w-3.5" /> Replay
          </button>
        ) : (
          <button
            type="button"
            disabled={!isMyTurn}
            onClick={rollDice}
            className="ios-send-btn inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-4 py-2 text-xs font-bold disabled:opacity-45"
          >
            <Dices className="h-4 w-4" />
            {isMyTurn ? 'Roll' : 'Wait'}
          </button>
        )}
      </div>
    </div>
  );
}
