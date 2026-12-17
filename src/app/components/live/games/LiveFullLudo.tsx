'use client';

import { Dices, RotateCcw, Trophy } from 'lucide-react';
import UserAvatar from '@/app/components/UserAvatar';
import type { LiveLudoState } from '@/lib/liveGameInit';
import { playGameSound } from '@/lib/soundEngine';
import type { GameToastEvent } from './LiveGameToast';

const SEAT_COLORS = [
  { name: 'Red', hex: '#f43f5e', bg: 'bg-rose-500', startOffset: 0 },
  { name: 'Blue', hex: '#38bdf8', bg: 'bg-sky-500', startOffset: 13 },
  { name: 'Green', hex: '#10b981', bg: 'bg-emerald-500', startOffset: 26 },
  { name: 'Yellow', hex: '#facc15', bg: 'bg-amber-400', startOffset: 39 },
] as const;

const SAFE_GLOBAL_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const DIE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
let ludoToastSeq = 0;
const nextLudoToastId = () => {
  ludoToastSeq += 1;
  return ludoToastSeq;
};
const rollLudoDie = () => Math.floor(Math.random() * 6) + 1;

export function createInitialLiveLudo(players: Array<{ userId: string; username: string }>): LiveLudoState {
  const order = players.slice(0, 4).map(p => p.userId);
  const names: Record<string, string> = {};
  const tokens: Record<string, [number, number, number, number]> = {};
  for (const p of players.slice(0, 4)) {
    names[p.userId] = p.username;
    tokens[p.userId] = [-1, -1, -1, -1];
  }
  return {
    matchId: `ludo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    rev: 1,
    started: order.length >= 2,
    playerOrder: order,
    playerNames: names,
    tokens,
    turnIndex: 0,
    dice: null,
    lastDice: null,
    lastRollerName: null,
    rollTick: 0,
    lastNote: order.length >= 2 ? `${names[order[0]]} rolls first!` : 'Waiting for another player…',
    winnerId: null,
    winnerName: null,
  };
}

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
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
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
  players: Array<{ userId: string; username: string; profileImage?: string | null; gender?: string | null }>;
  onUpdateState: (next: LiveLudoState) => void;
  onRestart: () => void;
}) {
  const order = Array.isArray(state.playerOrder) ? state.playerOrder : [];
  const tokens = state.tokens || {};
  const playerNames = state.playerNames || {};
  const playerMetaMap = new Map(players.map(p => [p.userId, p]));
  const activePlayerId = order[state.turnIndex] || '';
  const isMyTurn = !state.winnerId && Boolean(state.started) && activePlayerId === currentUserId;
  const mySeat = order.indexOf(currentUserId);
  const myTokens = tokens[currentUserId] || [-1, -1, -1, -1];

  const canTokenMove = (step: number, roll: number) => {
    if (step === -1) return roll === 6;
    return step + roll <= 56;
  };

  const applyTokenMove = (tokenIdx: number, roll: number, rollTickOverride?: number) => {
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
    let note = `${state.playerNames[currentUserId]} rolled ${roll} → token #${tokenIdx + 1}`;
    let bonus = roll === 6;
    let toast: GameToastEvent | null = null;

    if (nextStep >= 0 && nextStep <= 50) {
      const myGlobal = (SEAT_COLORS[mySeat].startOffset + nextStep) % 52;
      if (SAFE_GLOBAL_INDICES.has(myGlobal)) {
        note += ' (Safe ★)';
      } else {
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
            toast = {
              id: nextLudoToastId(),
              mood: 'tease',
              title: `${state.playerNames[oppId]} got knocked out!`,
              subtitle: `Back to home yard — ${state.playerNames[currentUserId]} gets a bonus roll 💥`,
              fallbackEmoji: '💥',
            };
          }
        });
      }
    }

    const won = mine.every(s => s === 56);
    playGameSound(won ? 'win' : 'move');
    if (won) {
      note = `${state.playerNames[currentUserId]} got all 4 tokens HOME!`;
      toast = {
        id: nextLudoToastId(),
        mood: 'win',
        title: `${state.playerNames[currentUserId]} wins Ludo!`,
        subtitle: 'All 4 tokens safely home 👑',
        fallbackEmoji: '👑',
      };
    } else if (roll === 6 && !toast) {
      note += ' (Bonus turn!)';
      toast = {
        id: nextLudoToastId(),
        mood: 'hype',
        title: `${state.playerNames[currentUserId]} rolled a 6!`,
        subtitle: 'Bonus turn unlocked 🎲🔥',
        fallbackEmoji: '🎲',
      };
    } else if (bonus) {
      note += ' (Bonus turn!)';
    }

    onUpdateState({
      ...state,
      rev: (state.rev ?? 1) + 1,
      tokens: nextTokens,
      dice: null,
      lastDice: roll,
      lastRollerName: state.playerNames[currentUserId],
      rollTick: rollTickOverride ?? state.rollTick ?? 0,
      turnIndex: won || bonus ? state.turnIndex : (state.turnIndex + 1) % order.length,
      lastNote: note,
      toast,
      winnerId: won ? currentUserId : null,
      winnerName: won ? state.playerNames[currentUserId] : null,
    });
  };

  const rollDice = () => {
    if (!isMyTurn || state.dice !== null) return;
    playGameSound('dice');
    const roll = rollLudoDie();
    const nextTick = (state.rollTick ?? 0) + 1;
    const movableIndices = [0, 1, 2, 3].filter(i => canTokenMove(myTokens[i], roll));
    if (movableIndices.length === 0) {
      onUpdateState({
        ...state,
        rev: (state.rev ?? 1) + 1,
        dice: null,
        lastDice: roll,
        lastRollerName: state.playerNames[currentUserId],
        rollTick: nextTick,
        turnIndex: (state.turnIndex + 1) % order.length,
        lastNote: `${state.playerNames[currentUserId]} rolled ${roll} — no legal move`,
      });
      return;
    }
    if (movableIndices.length === 1) {
      applyTokenMove(movableIndices[0], roll, nextTick);
      return;
    }
    onUpdateState({
      ...state,
      rev: (state.rev ?? 1) + 1,
      dice: roll,
      lastDice: roll,
      lastRollerName: state.playerNames[currentUserId],
      rollTick: nextTick,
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

  const activeMeta = playerMetaMap.get(activePlayerId);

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
              username={playerNames[activePlayerId] || 'Player'}
              src={activeMeta?.profileImage}
              gender={activeMeta?.gender}
              size="xs"
            />
            <span className="truncate text-xs font-bold text-[var(--text-primary)]">
              {isMyTurn
                ? state.dice !== null
                  ? `YOUR TURN · Pick a token (${state.dice})`
                  : 'YOUR TURN · Roll the dice!'
                : `${playerNames[activePlayerId] || 'Player'}'s turn`}
            </span>
          </div>
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              SEAT_COLORS[Math.max(0, order.indexOf(activePlayerId)) % 4].bg
            }`}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {order.map((pid, idx) => {
          const pMeta = playerMetaMap.get(pid);
          return (
            <span
              key={pid}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition-all ${
                activePlayerId === pid && !state.winnerId
                  ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft)] font-semibold shadow-[0_0_12px_var(--gz-accent-glow)]'
                  : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
              }`}
            >
              <UserAvatar username={playerNames[pid] || 'P'} src={pMeta?.profileImage} gender={pMeta?.gender} size="xxs" />
              <span className={`h-2 w-2 rounded-full ${SEAT_COLORS[idx % 4].bg}`} />
              <span>{playerNames[pid] || 'Player'}</span>
            </span>
          );
        })}
      </div>

      {/* Classic 15x15 Board with Safe Star Spots */}
      <div className="relative aspect-square w-full max-w-[420px] overflow-hidden rounded-xl border border-[var(--gz-border)] bg-[#0c101b] shadow-2xl">
        <svg viewBox="0 0 15 15" className="h-full w-full">
          <rect x="0" y="0" width="6" height="6" fill="rgba(244,63,94,0.22)" stroke="rgba(255,255,255,0.14)" strokeWidth="0.06" />
          <rect x="9" y="0" width="6" height="6" fill="rgba(56,189,248,0.22)" stroke="rgba(255,255,255,0.14)" strokeWidth="0.06" />
          <rect x="9" y="9" width="6" height="6" fill="rgba(16,185,129,0.22)" stroke="rgba(255,255,255,0.14)" strokeWidth="0.06" />
          <rect x="0" y="9" width="6" height="6" fill="rgba(250,204,21,0.22)" stroke="rgba(255,255,255,0.14)" strokeWidth="0.06" />

          {/* Inner Yard Bases */}
          <rect x="0.9" y="0.9" width="4.2" height="4.2" rx="0.6" fill="rgba(10,14,24,0.68)" stroke="rgba(244,63,94,0.5)" strokeWidth="0.06" />
          <rect x="9.9" y="0.9" width="4.2" height="4.2" rx="0.6" fill="rgba(10,14,24,0.68)" stroke="rgba(56,189,248,0.5)" strokeWidth="0.06" />
          <rect x="9.9" y="9.9" width="4.2" height="4.2" rx="0.6" fill="rgba(10,14,24,0.68)" stroke="rgba(16,185,129,0.5)" strokeWidth="0.06" />
          <rect x="0.9" y="9.9" width="4.2" height="4.2" rx="0.6" fill="rgba(10,14,24,0.68)" stroke="rgba(250,204,21,0.5)" strokeWidth="0.06" />

          <polygon points="6,6 9,6 7.5,7.5" fill="rgba(56,189,248,0.4)" />
          <polygon points="9,6 9,9 7.5,7.5" fill="rgba(16,185,129,0.4)" />
          <polygon points="6,9 9,9 7.5,7.5" fill="rgba(250,204,21,0.4)" />
          <polygon points="6,6 6,9 7.5,7.5" fill="rgba(244,63,94,0.4)" />
          <circle cx="7.5" cy="7.5" r="0.6" fill="rgba(255,255,255,0.9)" />

          {OUTER_LOOP.map(([r, c], idx) => {
            const safe = SAFE_GLOBAL_INDICES.has(idx);
            return (
              <g key={`o-${idx}`}>
                <rect
                  x={c}
                  y={r}
                  width="1"
                  height="1"
                  fill={safe ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.03)'}
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="0.04"
                />
                {safe && (
                  <text
                    x={c + 0.5}
                    y={r + 0.68}
                    textAnchor="middle"
                    fontSize="0.58"
                    fill="rgba(255,255,255,0.6)"
                  >
                    ★
                  </text>
                )}
              </g>
            );
          })}

          {HOME_STRETCH.map((cells, seatIdx) =>
            cells.slice(0, 5).map(([r, c], i) => (
              <rect
                key={`hs-${seatIdx}-${i}`}
                x={c}
                y={r}
                width="1"
                height="1"
                fill={SEAT_COLORS[seatIdx].hex}
                fillOpacity="0.34"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="0.04"
              />
            ))
          )}
        </svg>

        <div className="absolute inset-0">
          {order.map((pid, seatIdx) => {
            const pTokens = tokens[pid] || [-1, -1, -1, -1];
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
                  aria-label={`${playerNames[pid] || 'Player'} token ${tIdx + 1}`}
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

      {/* Live Shared Die + Controls */}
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
            disabled={!isMyTurn || state.dice !== null}
            onClick={rollDice}
            className="ios-send-btn inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-4 py-2 text-xs font-bold disabled:opacity-45"
          >
            <Dices className="h-4 w-4" />
            {state.dice !== null ? `Pick (${state.dice})` : isMyTurn ? 'Roll' : 'Wait'}
          </button>
        )}
      </div>
    </div>
  );
}
