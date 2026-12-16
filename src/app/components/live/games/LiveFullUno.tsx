'use client';

import { useState } from 'react';
import { BellRing, Layers, RotateCcw, Trophy } from 'lucide-react';
import { playGameSound } from '@/lib/soundEngine';

export type UnoColor = 'red' | 'blue' | 'green' | 'yellow';
export type UnoCardColor = UnoColor | 'wild';

export interface LiveUnoCard {
  color: UnoCardColor;
  value: string;
}

export interface LiveUnoState {
  started: boolean;
  playerOrder: string[];
  playerNames: Record<string, string>;
  hands: Record<string, LiveUnoCard[]>;
  topCard: LiveUnoCard;
  activeColor: UnoColor;
  direction: 1 | -1;
  turnIndex: number;
  unoShouted: Record<string, boolean>;
  lastNote: string;
  winnerId: string | null;
  winnerName: string | null;
}

const COLORS: UnoColor[] = ['red', 'blue', 'green', 'yellow'];
const CARD_VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'Skip', 'Reverse', '+2'];

function randomUnoCard(): LiveUnoCard {
  if (Math.random() < 0.14) {
    return { color: 'wild', value: Math.random() < 0.45 ? '+4' : 'Wild' };
  }
  return {
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    value: CARD_VALUES[Math.floor(Math.random() * CARD_VALUES.length)],
  };
}

export function createInitialLiveUno(players: Array<{ userId: string; username: string }>): LiveUnoState {
  const order = players.slice(0, 4).map(p => p.userId);
  const names: Record<string, string> = {};
  const hands: Record<string, LiveUnoCard[]> = {};
  for (const p of players.slice(0, 4)) {
    names[p.userId] = p.username;
    hands[p.userId] = Array.from({ length: 7 }, randomUnoCard);
  }
  const startColor = COLORS[Math.floor(Math.random() * COLORS.length)];
  const startVal = String(Math.floor(Math.random() * 9) + 1);
  return {
    started: order.length >= 2,
    playerOrder: order,
    playerNames: names,
    hands,
    topCard: { color: startColor, value: startVal },
    activeColor: startColor,
    direction: 1,
    turnIndex: 0,
    unoShouted: {},
    lastNote: order.length >= 2 ? `${names[order[0]]}'s turn!` : 'Waiting for another player to join…',
    winnerId: null,
    winnerName: null,
  };
}

const UNO_BG: Record<UnoCardColor, string> = {
  red: 'from-rose-500 to-red-600 border-rose-300/80 text-white',
  blue: 'from-sky-500 to-blue-600 border-sky-300/80 text-white',
  green: 'from-emerald-500 to-green-600 border-emerald-300/80 text-white',
  yellow: 'from-amber-400 to-yellow-500 border-amber-200/90 text-slate-950',
  wild: 'from-violet-600 via-fuchsia-600 to-amber-500 border-white/75 text-white',
};

const COLOR_DOT: Record<UnoColor, string> = {
  red: 'bg-rose-500',
  blue: 'bg-sky-500',
  green: 'bg-emerald-500',
  yellow: 'bg-amber-400',
};

export default function LiveFullUno({
  state,
  currentUserId,
  players,
  onUpdateState,
  onRestart,
}: {
  state: LiveUnoState;
  currentUserId: string;
  players: Array<{ userId: string; username: string }>;
  onUpdateState: (next: LiveUnoState) => void;
  onRestart: () => void;
}) {
  const [wildChoiceIdx, setWildChoiceIdx] = useState<number | null>(null);

  const order = state.playerOrder;
  const activePlayerId = order[state.turnIndex] || '';
  const isMyTurn = !state.winnerId && state.started && activePlayerId === currentUserId;
  const myHand = state.hands[currentUserId] || [];

  const canPlayCard = (card: LiveUnoCard) =>
    card.color === 'wild' || card.color === state.activeColor || card.value === state.topCard.value;

  const advanceTurn = (fromIdx: number, dir: 1 | -1, steps = 1) => {
    const len = order.length;
    return (((fromIdx + dir * steps) % len) + len) % len;
  };

  const playCard = (idx: number, chosenColor?: UnoColor) => {
    if (!isMyTurn) return;
    const card = myHand[idx];
    if (!card || !canPlayCard(card)) return;
    if (card.color === 'wild' && !chosenColor) {
      setWildChoiceIdx(idx);
      return;
    }
    setWildChoiceIdx(null);

    const nextHand = [...myHand];
    nextHand.splice(idx, 1);
    const nextHands = { ...state.hands, [currentUserId]: nextHand };
    const nextColor: UnoColor = card.color === 'wild' ? chosenColor! : card.color;
    let nextDir = state.direction;
    let steps = 1;
    let note = `${state.playerNames[currentUserId]} played ${card.color === 'wild' ? `${nextColor.toUpperCase()} ` : ''}${card.value}`;

    const nextUno = { ...state.unoShouted };
    if (nextHand.length === 1 && !nextUno[currentUserId]) {
      // Auto-draw 2 penalty if player forgot to hit UNO! when dropping to 1 card
      nextHand.push(randomUnoCard(), randomUnoCard());
      note = `${state.playerNames[currentUserId]} forgot UNO! +2 penalty`;
      playGameSound('slide');
    } else {
      playGameSound(nextHand.length === 0 ? 'win' : card.color === 'wild' ? 'uno' : 'card');
    }
    if (nextHand.length !== 1) delete nextUno[currentUserId];

    if (nextHand.length === 0) {
      onUpdateState({
        ...state,
        hands: nextHands,
        topCard: card,
        activeColor: nextColor,
        unoShouted: nextUno,
        lastNote: `${state.playerNames[currentUserId]} won Full UNO!`,
        winnerId: currentUserId,
        winnerName: state.playerNames[currentUserId] || 'Player',
      });
      return;
    }

    if (card.value === 'Reverse') {
      if (order.length === 2) {
        steps = 2;
        note = `${state.playerNames[currentUserId]} played Reverse (go again!)`;
      } else {
        nextDir = (state.direction * -1) as 1 | -1;
      }
    } else if (card.value === 'Skip') {
      steps = 2;
    } else if (card.value === '+2' || card.value === '+4') {
      const victimIdx = advanceTurn(state.turnIndex, nextDir, 1);
      const victimId = order[victimIdx];
      const count = card.value === '+4' ? 4 : 2;
      nextHands[victimId] = [
        ...(nextHands[victimId] || []),
        ...Array.from({ length: count }, randomUnoCard),
      ];
      steps = 2;
      note = `${state.playerNames[currentUserId]} hit ${state.playerNames[victimId]} with ${card.value}!`;
    }

    onUpdateState({
      ...state,
      hands: nextHands,
      topCard: card,
      activeColor: nextColor,
      direction: nextDir,
      turnIndex: advanceTurn(state.turnIndex, nextDir, steps),
      unoShouted: nextUno,
      lastNote: note,
    });
  };

  const drawCard = () => {
    if (!isMyTurn) return;
    playGameSound('card');
    const nextHands = {
      ...state.hands,
      [currentUserId]: [...myHand, randomUnoCard()],
    };
    const nextUno = { ...state.unoShouted };
    delete nextUno[currentUserId];
    onUpdateState({
      ...state,
      hands: nextHands,
      turnIndex: advanceTurn(state.turnIndex, state.direction, 1),
      unoShouted: nextUno,
      lastNote: `${state.playerNames[currentUserId]} drew a card`,
    });
  };

  const shoutUno = () => {
    playGameSound('uno');
    onUpdateState({
      ...state,
      unoShouted: { ...state.unoShouted, [currentUserId]: true },
      lastNote: `${state.playerNames[currentUserId]} shouted UNO!!`,
    });
  };

  if (!state.started) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <Layers className="h-10 w-10 text-[var(--gz-accent-3)]" />
        <h2 className="text-base font-bold text-[var(--foreground)]">Waiting for players ({players.length}/4)</h2>
        <p className="max-w-xs text-xs text-[var(--gz-muted)]">
          Use the Gear icon below to invite friends. Full UNO starts automatically as soon as 2+ players join.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-3 p-3 sm:p-5">
      {/* Opponents Bar */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {order
          .filter(id => id !== currentUserId)
          .map(pid => {
            const active = activePlayerId === pid && !state.winnerId;
            const count = (state.hands[pid] || []).length;
            return (
              <div
                key={pid}
                className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-xs transition-all ${
                  active
                    ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft)] shadow-[0_0_16px_var(--gz-accent-glow)]'
                    : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
                }`}
              >
                <span className="font-semibold text-[var(--foreground)]">{state.playerNames[pid]}</span>
                <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-bold text-[var(--gz-accent-3)]">
                  {count} {count === 1 ? 'card' : 'cards'}
                </span>
              </div>
            );
          })}
      </div>

      {/* Center Tabletop */}
      <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-4 sm:p-6">
        {state.winnerId ? (
          <div className="flex flex-col items-center gap-2 text-center">
            <Trophy className="h-10 w-10 text-emerald-400" />
            <p className="text-base font-bold text-[var(--foreground)]">{state.winnerName} wins UNO!</p>
            <button
              type="button"
              onClick={onRestart}
              className="ios-send-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Play Again
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 text-xs">
              <span className={`h-3 w-3 rounded-full ${COLOR_DOT[state.activeColor]}`} />
              <span className="font-semibold capitalize text-[var(--foreground)]">Active: {state.activeColor}</span>
              <span className="text-[var(--gz-muted)]">· {state.direction === 1 ? 'Clockwise ↻' : 'Counter ↺'}</span>
            </div>

            <div className="flex items-center justify-center gap-5">
              <button
                type="button"
                disabled={!isMyTurn}
                onClick={drawCard}
                className={`flex h-24 w-16 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--gz-accent-border)] bg-[var(--gz-surface)] text-xs font-bold text-[var(--gz-accent-3)] transition-transform sm:h-28 sm:w-20 ${
                  isMyTurn ? 'cursor-pointer hover:-translate-y-1 hover:bg-[var(--gz-accent-soft)]' : 'opacity-45'
                }`}
              >
                <span className="text-base">+1</span>
                <span className="text-[9px] uppercase">Draw</span>
              </button>

              <div
                className={`relative flex h-24 w-16 items-center justify-center rounded-2xl border-2 bg-gradient-to-br text-xl font-black shadow-xl sm:h-28 sm:w-20 sm:text-2xl ${UNO_BG[state.topCard.color]}`}
              >
                <span className="grid h-[70%] w-[78%] -rotate-12 place-items-center rounded-full border border-white/40 bg-black/15">
                  <span className="rotate-12">{state.topCard.value}</span>
                </span>
              </div>
            </div>

            <p className="text-center text-[11px] font-medium text-[var(--gz-muted)]">{state.lastNote}</p>
          </>
        )}
      </div>

      {/* Wild Color Picker Modal */}
      {wildChoiceIdx !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="ios-glass-panel w-full max-w-xs rounded-3xl p-4 text-center">
            <p className="mb-3 text-xs font-bold text-[var(--foreground)]">Choose Wild Color</p>
            <div className="grid grid-cols-2 gap-2">
              {COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => playCard(wildChoiceIdx, c)}
                  className={`h-11 rounded-xl font-bold capitalize text-white shadow ${COLOR_DOT[c]}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Your Hand */}
      <div className="rounded-3xl border border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--foreground)]">
            {isMyTurn ? 'Your Turn — tap a glowing card' : `Your Hand (${myHand.length})`}
          </span>
          {myHand.length <= 2 && !state.unoShouted[currentUserId] && (
            <button
              type="button"
              onClick={shoutUno}
              className="inline-flex animate-pulse items-center gap-1 rounded-xl bg-rose-500 px-3 py-1 text-[11px] font-extrabold text-white shadow"
            >
              <BellRing className="h-3.5 w-3.5" /> UNO!
            </button>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {myHand.map((card, idx) => {
            const playable = isMyTurn && canPlayCard(card);
            return (
              <button
                key={`${card.color}-${card.value}-${idx}`}
                type="button"
                disabled={!playable}
                onClick={() => playCard(idx)}
                className={`relative flex h-20 w-14 shrink-0 items-center justify-center rounded-xl border-2 bg-gradient-to-br text-sm font-black transition-all sm:h-24 sm:w-16 sm:text-base ${UNO_BG[card.color]} ${
                  playable ? 'cursor-pointer shadow-lg hover:-translate-y-1.5' : 'opacity-45'
                }`}
              >
                <span className="grid h-[70%] w-[78%] -rotate-12 place-items-center rounded-full border border-white/40 bg-black/15">
                  <span className="rotate-12">{card.value}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
