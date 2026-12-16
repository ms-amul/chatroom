'use client';

import { Dices, RotateCcw, Trophy } from 'lucide-react';
import { playGameSound } from '@/lib/soundEngine';

export interface LiveSnakesState {
  started: boolean;
  playerOrder: string[];
  playerNames: Record<string, string>;
  positions: Record<string, number>;
  turnIndex: number;
  lastDice: number | null;
  lastNote: string;
  winnerId: string | null;
  winnerName: string | null;
}

const LADDERS: Record<number, number> = { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92 };
const SNAKES: Record<number, number> = { 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 99: 41 };
const PLAYER_COLORS = ['#f43f5e', '#38bdf8', '#10b981', '#facc15'];

export function createInitialLiveSnakes(players: Array<{ userId: string; username: string }>): LiveSnakesState {
  const order = players.slice(0, 4).map(p => p.userId);
  const names: Record<string, string> = {};
  const positions: Record<string, number> = {};
  for (const p of players.slice(0, 4)) {
    names[p.userId] = p.username;
    positions[p.userId] = 1;
  }
  return {
    started: order.length >= 2,
    playerOrder: order,
    playerNames: names,
    positions,
    turnIndex: 0,
    lastDice: null,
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
  players: Array<{ userId: string; username: string }>;
  onUpdateState: (next: LiveSnakesState) => void;
  onRestart: () => void;
}) {
  const order = state.playerOrder;
  const activePlayerId = order[state.turnIndex] || '';
  const isMyTurn = !state.winnerId && state.started && activePlayerId === currentUserId;

  const rollDice = () => {
    if (!isMyTurn) return;
    const roll = Math.floor(Math.random() * 6) + 1;
    const curPos = state.positions[currentUserId] ?? 1;
    let nextPos = curPos + roll;
    let note = `${state.playerNames[currentUserId]} rolled ${roll}`;

    if (nextPos > 100) {
      nextPos = curPos;
      note = `${state.playerNames[currentUserId]} rolled ${roll} (need exact 100)`;
      playGameSound('dice');
    } else if (LADDERS[nextPos]) {
      const to = LADDERS[nextPos];
      note = `${state.playerNames[currentUserId]} rolled ${roll} & climbed ${nextPos} → ${to}!`;
      nextPos = to;
      playGameSound('climb');
    } else if (SNAKES[nextPos]) {
      const to = SNAKES[nextPos];
      note = `${state.playerNames[currentUserId]} rolled ${roll} & slid ${nextPos} → ${to}!`;
      nextPos = to;
      playGameSound('slide');
    } else {
      playGameSound(nextPos === 100 ? 'win' : 'dice');
    }

    const won = nextPos === 100;
    const nextTurn = won ? state.turnIndex : roll === 6 ? state.turnIndex : (state.turnIndex + 1) % order.length;
    if (!won && roll === 6) note += ' (Bonus roll!)';

    onUpdateState({
      ...state,
      positions: { ...state.positions, [currentUserId]: nextPos },
      lastDice: roll,
      turnIndex: nextTurn,
      lastNote: note,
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

  // Build 10x10 zig-zag grid top-to-bottom
  const gridNumbers: number[] = [];
  for (let r = 0; r < 10; r += 1) {
    const rowFromBottom = 9 - r;
    const base = rowFromBottom * 10;
    for (let c = 0; c < 10; c += 1) {
      gridNumbers.push(rowFromBottom % 2 === 0 ? base + c + 1 : base + (10 - c));
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-2.5 p-2.5 sm:p-4">
      {/* Players */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {order.map((pid, idx) => (
          <div
            key={pid}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
              activePlayerId === pid && !state.winnerId
                ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft)] font-semibold'
                : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PLAYER_COLORS[idx % 4] }} />
            <span>{state.playerNames[pid]}</span>
            <span className="text-[10px] text-[var(--gz-muted)]">#{state.positions[pid] ?? 1}</span>
          </div>
        ))}
      </div>

      {/* 10x10 Board */}
      <div className="relative aspect-square w-full max-w-[400px] overflow-hidden rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] shadow-xl">
        <div className="grid h-full w-full grid-cols-10 grid-rows-10">
          {gridNumbers.map(num => {
            const isLadder = Boolean(LADDERS[num]);
            const isSnake = Boolean(SNAKES[num]);
            return (
              <div
                key={num}
                className={`relative flex items-start justify-start border border-white/[0.05] p-0.5 text-[8px] font-semibold sm:text-[9px] ${
                  isLadder
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : isSnake
                      ? 'bg-rose-500/15 text-rose-300'
                      : num % 2 === 0
                        ? 'bg-white/[0.02] text-[var(--gz-muted)]'
                        : 'text-[var(--gz-muted)]'
                }`}
              >
                {num}
              </div>
            );
          })}
        </div>

        {/* SVG Ladders & Snakes */}
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full">
          {Object.entries(LADDERS).map(([fromStr, to]) => {
            const a = cellCenter(Number(fromStr));
            const b = cellCenter(to);
            return (
              <line
                key={`l-${fromStr}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="#34d399"
                strokeWidth="1.2"
                strokeDasharray="2 1.2"
                opacity="0.75"
              />
            );
          })}
          {Object.entries(SNAKES).map(([fromStr, to]) => {
            const a = cellCenter(Number(fromStr));
            const b = cellCenter(to);
            const mx = (a.x + b.x) / 2 + 6;
            const my = (a.y + b.y) / 2;
            return (
              <path
                key={`s-${fromStr}`}
                d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`}
                fill="none"
                stroke="#fb7185"
                strokeWidth="1.4"
                opacity="0.8"
              />
            );
          })}
          {order.map((pid, idx) => {
            const pos = state.positions[pid] ?? 1;
            const pt = cellCenter(pos);
            const offset = (idx - 1.5) * 1.4;
            return (
              <circle
                key={pid}
                cx={pt.x + offset}
                cy={pt.y}
                r="2.4"
                fill={PLAYER_COLORS[idx % 4]}
                stroke="#ffffff"
                strokeWidth="0.6"
              />
            );
          })}
        </svg>
      </div>

      {/* Controls */}
      <div className="flex w-full max-w-[400px] items-center justify-between gap-2 rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 py-2">
        <p className="min-w-0 flex-1 truncate text-[11px] text-[var(--gz-muted)]">{state.lastNote}</p>
        {state.winnerId ? (
          <button
            type="button"
            onClick={onRestart}
            className="ios-send-btn inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Trophy className="h-3.5 w-3.5" /> <RotateCcw className="h-3.5 w-3.5" /> Replay
          </button>
        ) : (
          <button
            type="button"
            disabled={!isMyTurn}
            onClick={rollDice}
            className="ios-send-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-45"
          >
            <Dices className="h-4 w-4" />
            {isMyTurn ? 'Roll Dice' : `Wait (${state.lastDice ?? '–'})`}
          </button>
        )}
      </div>
    </div>
  );
}
