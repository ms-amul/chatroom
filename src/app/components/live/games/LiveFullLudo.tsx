'use client';

import { Dices, RotateCcw, Trophy } from 'lucide-react';
import { playGameSound } from '@/lib/soundEngine';

export interface LiveLudoState {
  started: boolean;
  playerOrder: string[]; // up to 4
  playerNames: Record<string, string>;
  // Each player has 4 tokens: -1 = in yard, 0..50 = steps along personal 51-step outer track, 51..55 = home stretch, 56 = finished!
  tokens: Record<string, [number, number, number, number]>;
  turnIndex: number;
  dice: number | null;
  lastNote: string;
  winnerId: string | null;
  winnerName: string | null;
}

const SEAT_COLORS = [
  { name: 'Red', hex: '#f43f5e', bg: 'bg-rose-500', soft: 'bg-rose-500/20', startOffset: 0 },
  { name: 'Blue', hex: '#38bdf8', bg: 'bg-sky-500', soft: 'bg-sky-500/20', startOffset: 13 },
  { name: 'Green', hex: '#10b981', bg: 'bg-emerald-500', soft: 'bg-emerald-500/20', startOffset: 26 },
  { name: 'Yellow', hex: '#facc15', bg: 'bg-amber-400', soft: 'bg-amber-400/20', startOffset: 39 },
] as const;

const SAFE_GLOBAL_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export function createInitialLiveLudo(players: Array<{ userId: string; username: string }>): LiveLudoState {
  const order = players.slice(0, 4).map(p => p.userId);
  const names: Record<string, string> = {};
  const tokens: Record<string, [number, number, number, number]> = {};
  for (const p of players.slice(0, 4)) {
    names[p.userId] = p.username;
    tokens[p.userId] = [-1, -1, -1, -1];
  }
  return {
    started: order.length >= 2,
    playerOrder: order,
    playerNames: names,
    tokens,
    turnIndex: 0,
    dice: null,
    lastNote: order.length >= 2 ? `${names[order[0]]} rolls first!` : 'Waiting for another player…',
    winnerId: null,
    winnerName: null,
  };
}

// 52-cell outer loop coordinates on a 15x15 Ludo grid
const OUTER_LOOP: Array<[number, number]> = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

const HOME_STRETCH: Array<Array<[number, number]>> = [
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]], // Red (seat 0)
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]], // Blue (seat 1)
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]], // Green (seat 2)
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]], // Yellow (seat 3)
];

const YARD_SLOTS: Array<Array<[number, number]>> = [
  [[1.8, 1.8], [1.8, 3.6], [3.6, 1.8], [3.6, 3.6]],
  [[1.8, 10.8], [1.8, 12.6], [3.6, 10.8], [3.6, 12.6]],
  [[10.8, 10.8], [10.8, 12.6], [12.6, 10.8], [12.6, 12.6]],
  [[10.8, 1.8], [10.8, 3.6], [12.6, 1.8], [12.6, 3.6]],
];

function tokenCoords(seatIdx: number, tokenIdx: number, step: number): { x: number; y: number } {
  if (step < 0) {
    const [r, c] = YARD_SLOTS[seatIdx][tokenIdx];
    return { x: ((c + 0.5) / 15) * 100, y: ((r + 0.5) / 15) * 100 };
  }
  if (step <= 50) {
    const globalIdx = (SEAT_COLORS[seatIdx].startOffset + step) % 52;
    const [r, c] = OUTER_LOOP[globalIdx];
    return { x: ((c + 0.5) / 15) * 100, y: ((r + 0.5) / 15) * 100 };
  }
  const stretchIdx = Math.min(5, step - 51);
  const [r, c] = HOME_STRETCH[seatIdx][stretchIdx];
  return { x: ((c + 0.5) / 15) * 100, y: ((r + 0.5) / 15) * 100 };
}

export default function LiveFullLudo({
  state,
  currentUserId,
  players,
  onUpdateState,
  onRestart,
}: {
  state: LiveLudoState;
  currentUserId: string;
  players: Array<{ userId: string; username: string }>;
  onUpdateState: (next: LiveLudoState) => void;
  onRestart: () => void;
}) {
  const order = state.playerOrder;
  const activePlayerId = order[state.turnIndex] || '';
  const isMyTurn = !state.winnerId && state.started && activePlayerId === currentUserId;
  const mySeat = order.indexOf(currentUserId);
  const myTokens = state.tokens[currentUserId] || [-1, -1, -1, -1];

  const canTokenMove = (step: number, roll: number) => {
    if (step === -1) return roll === 6;
    return step + roll <= 56;
  };

  const applyTokenMove = (tokenIdx: number, roll: number) => {
    if (!isMyTurn || mySeat < 0) return;
    const nextTokens = {
      ...state.tokens,
      [currentUserId]: [...myTokens] as [number, number, number, number],
    };
    const mine = nextTokens[currentUserId];
    const curStep = mine[tokenIdx];
    if (!canTokenMove(curStep, roll)) return;

    const nextStep = curStep === -1 ? 0 : curStep + roll;
    mine[tokenIdx] = nextStep;
    let note = `${state.playerNames[currentUserId]} rolled ${roll} → moved #${tokenIdx + 1}`;
    let bonus = roll === 6;

    // Check capture on shared outer loop (0..50)
    if (nextStep >= 0 && nextStep <= 50) {
      const myGlobal = (SEAT_COLORS[mySeat].startOffset + nextStep) % 52;
      if (!SAFE_GLOBAL_INDICES.has(myGlobal)) {
        order.forEach((oppId, oppSeat) => {
          if (oppId === currentUserId) return;
          const oppArr = [...(nextTokens[oppId] || [-1, -1, -1, -1])] as [number, number, number, number];
          let captured = false;
          oppArr.forEach((oppStep, i) => {
            if (oppStep >= 0 && oppStep <= 50) {
              const oppGlobal = (SEAT_COLORS[oppSeat].startOffset + oppStep) % 52;
              if (oppGlobal === myGlobal) {
                oppArr[i] = -1;
                captured = true;
              }
            }
          });
          if (captured) {
            nextTokens[oppId] = oppArr;
            bonus = true;
            note = `${state.playerNames[currentUserId]} captured ${state.playerNames[oppId]}'s token!`;
          }
        });
      }
    }

    const won = mine.every(s => s === 56);
    playGameSound(won ? 'win' : 'move');
    if (won) note = `${state.playerNames[currentUserId]} got all 4 tokens HOME!`;
    else if (bonus) note += ' (Bonus turn!)';

    onUpdateState({
      ...state,
      tokens: nextTokens,
      dice: null,
      turnIndex: won || bonus ? state.turnIndex : (state.turnIndex + 1) % order.length,
      lastNote: note,
      winnerId: won ? currentUserId : null,
      winnerName: won ? state.playerNames[currentUserId] : null,
    });
  };

  const rollDice = () => {
    if (!isMyTurn || state.dice !== null) return;
    playGameSound('dice');
    const roll = Math.floor(Math.random() * 6) + 1;
    const movableIndices = [0, 1, 2, 3].filter(i => canTokenMove(myTokens[i], roll));
    if (movableIndices.length === 0) {
      onUpdateState({
        ...state,
        dice: null,
        turnIndex: (state.turnIndex + 1) % order.length,
        lastNote: `${state.playerNames[currentUserId]} rolled ${roll} — no legal move`,
      });
      return;
    }
    if (movableIndices.length === 1) {
      applyTokenMove(movableIndices[0], roll);
      return;
    }
    onUpdateState({
      ...state,
      dice: roll,
      lastNote: `${state.playerNames[currentUserId]} rolled ${roll} — tap a highlighted token`,
    });
  };

  if (!state.started) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <Dices className="h-10 w-10 text-[var(--gz-accent-3)]" />
        <h2 className="text-base font-bold text-[var(--foreground)]">Waiting for players ({players.length}/4)</h2>
        <p className="max-w-xs text-xs text-[var(--gz-muted)]">
          Use the Gear icon below to invite friends. Classic Ludo starts as soon as 2–4 players join.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-2.5 p-2.5 sm:p-4">
      {/* Seat pills */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {order.map((pid, idx) => (
          <span
            key={pid}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
              activePlayerId === pid && !state.winnerId
                ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft)] font-semibold'
                : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
            }`}
          >
            <span className={`h-2.5 w-2.5 rounded-full ${SEAT_COLORS[idx].bg}`} />
            <span>{state.playerNames[pid]}</span>
          </span>
        ))}
      </div>

      {/* Classic 15x15 Ludo SVG Board */}
      <div className="relative aspect-square w-full max-w-[400px] overflow-hidden rounded-2xl border border-[var(--gz-border)] bg-[#0f131f] shadow-2xl">
        <svg viewBox="0 0 15 15" className="h-full w-full">
          {/* 4 Corner Yards */}
          <rect x="0" y="0" width="6" height="6" fill="rgba(244,63,94,0.22)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.06" />
          <rect x="9" y="0" width="6" height="6" fill="rgba(56,189,248,0.22)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.06" />
          <rect x="9" y="9" width="6" height="6" fill="rgba(16,185,129,0.22)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.06" />
          <rect x="0" y="9" width="6" height="6" fill="rgba(250,204,21,0.22)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.06" />

          {/* Center Home */}
          <polygon points="6,6 9,6 7.5,7.5" fill="rgba(56,189,248,0.35)" />
          <polygon points="9,6 9,9 7.5,7.5" fill="rgba(16,185,129,0.35)" />
          <polygon points="6,9 9,9 7.5,7.5" fill="rgba(250,204,21,0.35)" />
          <polygon points="6,6 6,9 7.5,7.5" fill="rgba(244,63,94,0.35)" />

          {/* Outer Track Cells */}
          {OUTER_LOOP.map(([r, c], idx) => (
            <rect
              key={`o-${idx}`}
              x={c}
              y={r}
              width="1"
              height="1"
              fill={SAFE_GLOBAL_INDICES.has(idx) ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.04)'}
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="0.04"
            />
          ))}

          {/* Home Stretches */}
          {HOME_STRETCH.map((cells, seatIdx) =>
            cells.slice(0, 5).map(([r, c], i) => (
              <rect
                key={`hs-${seatIdx}-${i}`}
                x={c}
                y={r}
                width="1"
                height="1"
                fill={SEAT_COLORS[seatIdx].hex}
                fillOpacity="0.32"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="0.04"
              />
            ))
          )}
        </svg>

        {/* Interactive Tokens Overlay */}
        <div className="absolute inset-0">
          {order.map((pid, seatIdx) => {
            const pTokens = state.tokens[pid] || [-1, -1, -1, -1];
            return pTokens.map((step, tIdx) => {
              const { x, y } = tokenCoords(seatIdx, tIdx, step);
              const isMine = pid === currentUserId;
              const movable = Boolean(isMine && isMyTurn && state.dice !== null && canTokenMove(step, state.dice));
              return (
                <button
                  key={`${pid}-${tIdx}`}
                  type="button"
                  disabled={!movable}
                  onClick={() => state.dice !== null && applyTokenMove(tIdx, state.dice)}
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    backgroundColor: SEAT_COLORS[seatIdx].hex,
                  }}
                  aria-label={`${state.playerNames[pid]} token ${tIdx + 1}`}
                  className={`absolute grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-[9px] font-extrabold text-white shadow-md transition-all sm:h-6 sm:w-6 ${
                    movable ? 'z-20 scale-125 animate-bounce cursor-pointer ring-2 ring-white' : 'z-10'
                  }`}
                >
                  {tIdx + 1}
                </button>
              );
            });
          })}
        </div>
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
            disabled={!isMyTurn || state.dice !== null}
            onClick={rollDice}
            className="ios-send-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-45"
          >
            <Dices className="h-4 w-4" />
            {state.dice !== null ? `Pick (${state.dice})` : isMyTurn ? 'Roll Dice' : 'Wait…'}
          </button>
        )}
      </div>
    </div>
  );
}
