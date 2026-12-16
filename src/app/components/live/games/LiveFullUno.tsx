'use client';

import { useState } from 'react';
import { AlertTriangle, Ban, BellRing, Layers, RefreshCw, RotateCcw, Trophy } from 'lucide-react';
import { playGameSound } from '@/lib/soundEngine';
import type { GameToastEvent } from './LiveGameToast';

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
  unoExposedId?: string | null;
  lastNote: string;
  toast?: GameToastEvent | null;
  winnerId: string | null;
  winnerName: string | null;
}

const COLORS: UnoColor[] = ['red', 'blue', 'green', 'yellow'];
const CARD_VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'Skip', 'Reverse', '+2'];
let unoToastSeq = 0;
const nextUnoToastId = () => {
  unoToastSeq += 1;
  return unoToastSeq;
};

function randomUnoCard(): LiveUnoCard {
  if (Math.random() < 0.15) {
    return { color: 'wild', value: Math.random() < 0.45 ? '+4' : 'Wild' };
  }
  return {
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    value: CARD_VALUES[Math.floor(Math.random() * CARD_VALUES.length)],
  };
}

export function createInitialLiveUno(players: Array<{ userId: string; username: string }>): LiveUnoState {
  const order = players.slice(0, 6).map(p => p.userId);
  const names: Record<string, string> = {};
  const hands: Record<string, LiveUnoCard[]> = {};
  for (const p of players.slice(0, 6)) {
    names[p.userId] = p.username;
    hands[p.userId] = Array.from({ length: 7 }, randomUnoCard);
  }
  const startColor = COLORS[Math.floor(Math.random() * COLORS.length)];
  const startVal = String(Math.floor(Math.random() * 9) + 1);
  const firstPlayer = names[order[0]] || 'Player 1';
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
    unoExposedId: null,
    lastNote:
      order.length >= 2
        ? `Starting color: ${startColor.toUpperCase()} · ${firstPlayer}'s turn!`
        : 'Waiting for another player to join…',
    toast:
      order.length >= 2
        ? {
            id: nextUnoToastId(),
            mood: 'hype',
            title: `Starting Color: ${startColor.toUpperCase()}`,
            subtitle: `${firstPlayer} goes first!`,
            fallbackEmoji: '🃏',
          }
        : null,
    winnerId: null,
    winnerName: null,
  };
}

const UNO_PALETTE: Record<UnoCardColor, { shell: string; glow: string }> = {
  red: {
    shell: 'bg-gradient-to-br from-rose-500 via-red-600 to-rose-700 border-rose-200/75 text-white',
    glow: 'shadow-[0_0_18px_rgba(244,63,94,0.5)] ring-2 ring-rose-300/60',
  },
  blue: {
    shell: 'bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-700 border-sky-200/75 text-white',
    glow: 'shadow-[0_0_18px_rgba(56,189,248,0.5)] ring-2 ring-sky-300/60',
  },
  green: {
    shell: 'bg-gradient-to-br from-emerald-400 via-emerald-600 to-teal-700 border-emerald-200/75 text-white',
    glow: 'shadow-[0_0_18px_rgba(16,185,129,0.5)] ring-2 ring-emerald-300/60',
  },
  yellow: {
    shell: 'bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 border-amber-100/85 text-slate-950',
    glow: 'shadow-[0_0_18px_rgba(251,191,36,0.5)] ring-2 ring-amber-200/70',
  },
  wild: {
    shell: 'bg-gradient-to-br from-slate-800 via-slate-900 to-black border-white/65 text-white',
    glow: 'shadow-[0_0_18px_rgba(168,85,247,0.5)] ring-2 ring-purple-300/65',
  },
};

const COLOR_DOT: Record<UnoColor, string> = {
  red: 'bg-rose-500',
  blue: 'bg-sky-500',
  green: 'bg-emerald-500',
  yellow: 'bg-amber-400',
};

function UnoCornerLabel({ value }: { value: string }) {
  if (value === 'Skip') return <Ban className="h-2.5 w-2.5" />;
  if (value === 'Reverse') return <RefreshCw className="h-2.5 w-2.5" />;
  if (value === 'Wild') return <span className="text-[8px] font-black">W</span>;
  return <span className="text-[9px] font-black leading-none">{value}</span>;
}

function UnoCenterGlyph({ value }: { value: string }) {
  if (value === 'Skip') return <Ban className="h-6 w-6 stroke-[2.5] drop-shadow sm:h-7 sm:w-7" />;
  if (value === 'Reverse') return <RefreshCw className="h-6 w-6 stroke-[2.5] drop-shadow sm:h-7 sm:w-7" />;
  if (value === 'Wild') {
    return (
      <div className="grid h-7 w-7 rotate-45 grid-cols-2 overflow-hidden rounded-full border-2 border-white/80 shadow sm:h-8 sm:w-8">
        <span className="bg-rose-500" />
        <span className="bg-sky-500" />
        <span className="bg-amber-400" />
        <span className="bg-emerald-500" />
      </div>
    );
  }
  if (value === '+4') {
    return (
      <div className="relative flex h-7 w-7 items-center justify-center sm:h-8 sm:w-8">
        <span className="absolute -left-0.5 top-0.5 h-3.5 w-2.5 -rotate-12 rounded-sm border border-white/80 bg-rose-500" />
        <span className="absolute left-1 top-0 h-3.5 w-2.5 -rotate-3 rounded-sm border border-white/80 bg-sky-500" />
        <span className="absolute right-1 bottom-0.5 h-3.5 w-2.5 rotate-6 rounded-sm border border-white/80 bg-amber-400" />
        <span className="absolute -right-0.5 bottom-0 h-3.5 w-2.5 rotate-12 rounded-sm border border-white/80 bg-emerald-500" />
        <span className="relative z-10 rounded bg-black/60 px-1 text-[10px] font-black text-white">+4</span>
      </div>
    );
  }
  if (value === '+2') {
    return (
      <div className="relative flex items-center justify-center">
        <span className="absolute -left-2 -top-1.5 h-4 w-3 -rotate-12 rounded-sm border border-white/75 bg-white/25" />
        <span className="relative text-lg font-black tracking-tight drop-shadow sm:text-xl">+2</span>
      </div>
    );
  }
  return <span className="text-xl font-black tracking-tight drop-shadow sm:text-2xl">{value}</span>;
}

function UnoCardView({
  card,
  large = false,
  playable = false,
  disabled = false,
  onClick,
}: {
  card: LiveUnoCard;
  large?: boolean;
  playable?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const pal = UNO_PALETTE[card?.color] || UNO_PALETTE.wild;
  const cls = `card-deal-in relative flex shrink-0 select-none items-center justify-center overflow-hidden rounded-2xl border-2 transition-all duration-150 ${
    pal.shell
  } ${large ? 'h-28 w-20 sm:h-32 sm:w-22' : 'h-20 w-14 sm:h-24 sm:w-16'} ${
    playable ? `${pal.glow} cursor-pointer hover:-translate-y-2 active:scale-95` : onClick ? 'opacity-40 grayscale-[20%]' : 'shadow-xl'
  }`;

  const content = (
    <>
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-black/25" />
      <span className="absolute left-1.5 top-1.5">
        <UnoCornerLabel value={card.value} />
      </span>
      <span className="relative grid h-[68%] w-[78%] -rotate-12 place-items-center rounded-full border border-white/35 bg-black/20 shadow-inner">
        <span className="rotate-12">
          <UnoCenterGlyph value={card.value} />
        </span>
      </span>
      <span className="absolute bottom-1.5 right-1.5 rotate-180">
        <UnoCornerLabel value={card.value} />
      </span>
    </>
  );

  if (onClick) {
    return (
      <button type="button" disabled={disabled} onClick={onClick} className={cls}>
        {content}
      </button>
    );
  }
  return <div className={cls}>{content}</div>;
}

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

  const order = Array.isArray(state.playerOrder) ? state.playerOrder : [];
  const hands = state.hands || {};
  const playerNames = state.playerNames || {};
  const unoShouted = state.unoShouted || {};
  const topCard = state.topCard || { color: 'red' as const, value: '1' };
  const activeColor = state.activeColor || 'red';
  const activePlayerId = order[state.turnIndex] || '';
  const isMyTurn = !state.winnerId && Boolean(state.started) && activePlayerId === currentUserId;
  const myHand = hands[currentUserId] || [];

  const canPlayCard = (card: LiveUnoCard) =>
    card.color === 'wild' || card.color === activeColor || card.value === topCard.value;

  const advanceTurn = (fromIdx: number, dir: 1 | -1, steps = 1) => {
    const len = order.length;
    if (len === 0) return 0;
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
    const nextHands = { ...hands, [currentUserId]: nextHand };
    const nextColor: UnoColor = card.color === 'wild' ? chosenColor! : card.color;
    let nextDir = state.direction;
    let steps = 1;
    const myName = playerNames[currentUserId] || 'Player';
    let note = `${myName} played ${card.color === 'wild' ? `${nextColor.toUpperCase()} ` : ''}${card.value}`;
    let toast: GameToastEvent | null = null;

    const nextUno = { ...unoShouted };
    let nextExposedId: string | null = null;
    if (nextHand.length === 1 && !nextUno[currentUserId]) {
      nextExposedId = currentUserId;
      toast = {
        id: nextUnoToastId(),
        mood: 'oops',
        title: `${myName} has 1 card left!`,
        subtitle: 'Tap UNO! before someone catches you!',
        fallbackEmoji: '🫣',
      };
    } else if (nextHand.length !== 1) {
      delete nextUno[currentUserId];
    }

    if (nextHand.length === 0) {
      playGameSound('win');
      onUpdateState({
        ...state,
        hands: nextHands,
        topCard: card,
        activeColor: nextColor,
        unoShouted: nextUno,
        unoExposedId: null,
        lastNote: `${myName} won Full UNO!`,
        toast: {
          id: nextUnoToastId(),
          mood: 'win',
          title: `${myName} wins UNO!`,
          subtitle: 'Out of cards — clean sweep 🏆',
          fallbackEmoji: '🏆',
        },
        winnerId: currentUserId,
        winnerName: myName,
      });
      return;
    }

    if (card.value === 'Reverse') {
      playGameSound('card');
      if (order.length === 2) {
        steps = 2;
        note = `${myName} reversed back to themselves!`;
      } else {
        nextDir = (state.direction * -1) as 1 | -1;
      }
      toast = {
        id: nextUnoToastId(),
        mood: 'hype',
        title: 'Direction Reversed!',
        subtitle: `${myName} flipped the table ↻`,
        fallbackEmoji: '🔄',
      };
    } else if (card.value === 'Skip') {
      playGameSound('card');
      const skippedId = order[advanceTurn(state.turnIndex, nextDir, 1)];
      const skippedName = playerNames[skippedId] || 'Player';
      steps = 2;
      toast = {
        id: nextUnoToastId(),
        mood: 'tease',
        title: `${skippedName} got skipped!`,
        subtitle: 'Better luck next turn 😅',
        fallbackEmoji: '🚫',
      };
    } else if (card.value === '+2' || card.value === '+4') {
      playGameSound('uno');
      const victimIdx = advanceTurn(state.turnIndex, nextDir, 1);
      const victimId = order[victimIdx];
      const victimName = playerNames[victimId] || 'Player';
      const count = card.value === '+4' ? 4 : 2;
      nextHands[victimId] = [
        ...(nextHands[victimId] || []),
        ...Array.from({ length: count }, randomUnoCard),
      ];
      steps = 2;
      note = `${myName} hit ${victimName} with ${card.value}!`;
      toast = {
        id: nextUnoToastId(),
        mood: 'tease',
        title: `${victimName} took ${card.value}!`,
        subtitle: card.value === '+4' ? 'Brutal Wild +4 💀' : 'Stack those cards 😂',
        fallbackEmoji: '💥',
      };
    } else {
      playGameSound('card');
    }

    onUpdateState({
      ...state,
      hands: nextHands,
      topCard: card,
      activeColor: nextColor,
      direction: nextDir,
      turnIndex: advanceTurn(state.turnIndex, nextDir, steps),
      unoShouted: nextUno,
      unoExposedId: nextExposedId,
      lastNote: note,
      toast,
    });
  };

  const drawCard = () => {
    if (!isMyTurn) return;
    playGameSound('card');
    const nextHands = {
      ...hands,
      [currentUserId]: [...myHand, randomUnoCard()],
    };
    const nextUno = { ...unoShouted };
    delete nextUno[currentUserId];
    onUpdateState({
      ...state,
      hands: nextHands,
      turnIndex: advanceTurn(state.turnIndex, state.direction, 1),
      unoShouted: nextUno,
      unoExposedId: state.unoExposedId === currentUserId ? null : state.unoExposedId,
      lastNote: `${playerNames[currentUserId] || 'Player'} drew a card`,
      toast: null,
    });
  };

  const shoutUno = () => {
    playGameSound('uno');
    const myName = playerNames[currentUserId] || 'Player';
    onUpdateState({
      ...state,
      unoShouted: { ...unoShouted, [currentUserId]: true },
      unoExposedId: state.unoExposedId === currentUserId ? null : state.unoExposedId,
      lastNote: `${myName} shouted UNO!!`,
      toast: {
        id: nextUnoToastId(),
        mood: 'hype',
        title: `${myName} yelled UNO!`,
        subtitle: 'Safe! 1 card remaining 🔥',
        fallbackEmoji: '🔥',
      },
    });
  };

  const catchUnoFailure = (targetId: string) => {
    if (state.unoExposedId !== targetId) return;
    playGameSound('slide');
    const targetHand = [...(hands[targetId] || []), randomUnoCard(), randomUnoCard()];
    const myName = playerNames[currentUserId] || 'Player';
    const targetName = playerNames[targetId] || 'Player';
    onUpdateState({
      ...state,
      hands: { ...hands, [targetId]: targetHand },
      unoExposedId: null,
      lastNote: `${myName} caught ${targetName}! +2 penalty`,
      toast: {
        id: nextUnoToastId(),
        mood: 'tease',
        title: `CAUGHT! ${targetName} +2`,
        subtitle: `Forgot to yell UNO — ${myName} snitched 😂`,
        fallbackEmoji: '🚨',
      },
    });
  };

  if (!state.started) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <Layers className="h-10 w-10 text-[var(--gz-accent-3)]" />
        <h2 className="text-base font-bold text-[var(--foreground)]">Waiting for players ({players.length}/6)</h2>
        <p className="max-w-xs text-xs text-[var(--gz-muted)]">
          Use the Gear icon below to invite friends (2–6 players). Full UNO starts as soon as 2+ join.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-2.5 p-2.5 sm:p-5">
      {/* Up to 5 Opponent Pills + Catch Penalty Button */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        {order
          .filter(id => id !== currentUserId)
          .map(pid => {
            const active = activePlayerId === pid && !state.winnerId;
            const count = (hands[pid] || []).length;
            const catchable = state.unoExposedId === pid && count === 1;
            return (
              <div
                key={pid}
                className={`flex items-center gap-1.5 rounded-2xl border px-2.5 py-1 text-xs transition-all ${
                  active
                    ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft)] shadow-[0_0_16px_var(--gz-accent-glow)]'
                    : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
                }`}
              >
                <span className="max-w-[90px] truncate font-semibold text-[var(--foreground)]">{playerNames[pid] || 'Player'}</span>
                <span className="rounded-full bg-black/25 px-1.5 py-0.5 text-[10px] font-bold text-[var(--gz-accent-3)]">
                  {count}
                </span>
                {catchable && (
                  <button
                    type="button"
                    onClick={() => catchUnoFailure(pid)}
                    className="inline-flex animate-pulse items-center gap-1 rounded-lg bg-rose-500 px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow"
                  >
                    <AlertTriangle className="h-2.5 w-2.5" /> Catch +2
                  </button>
                )}
              </div>
            );
          })}
      </div>

      {/* Arena Center */}
      <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[var(--gz-border)] bg-gradient-to-b from-[var(--gz-surface-2)] to-[var(--gz-surface)] p-4 sm:p-6 shadow-xl">
        {state.winnerId ? (
          <div className="flex flex-col items-center gap-2.5 text-center">
            <Trophy className="h-11 w-11 text-emerald-400" />
            <p className="text-base font-bold text-[var(--foreground)]">{state.winnerName} wins Full UNO!</p>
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
            <div className="flex items-center gap-2 rounded-full border border-[var(--gz-border)] bg-[var(--gz-surface)] px-3 py-1 text-xs">
              <span className="text-[11px] text-[var(--gz-muted)]">Color:</span>
              <span className={`h-2.5 w-2.5 rounded-full ${COLOR_DOT[activeColor] || COLOR_DOT.red}`} />
              <span className="font-semibold capitalize text-[var(--foreground)]">{activeColor}</span>
              <span className="text-[var(--gz-muted)]">· {state.direction === 1 ? 'Clockwise ↻' : 'Counter ↺'}</span>
            </div>

            <div className="flex items-center justify-center gap-6">
              <button
                type="button"
                disabled={!isMyTurn}
                onClick={drawCard}
                className={`relative flex h-28 w-20 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--gz-accent-border)] bg-[var(--gz-surface)] text-xs font-bold text-[var(--gz-accent-3)] transition-transform sm:h-32 sm:w-22 ${
                  isMyTurn ? 'cursor-pointer hover:-translate-y-1 hover:bg-[var(--gz-accent-soft)]' : 'opacity-45'
                }`}
              >
                <span className="text-lg font-black">+1</span>
                <span className="mt-0.5 text-[9px] uppercase tracking-wider">Draw</span>
              </button>

              <UnoCardView key={`${topCard.color}-${topCard.value}-${state.lastNote}`} card={topCard} large />
            </div>

            <p className="text-center text-[11px] font-medium text-[var(--gz-muted)]">{state.lastNote}</p>
          </>
        )}
      </div>

      {/* Wild Color Modal */}
      {wildChoiceIdx !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="ios-glass-panel w-full max-w-xs rounded-3xl p-4 text-center">
            <p className="mb-3 text-xs font-bold text-[var(--foreground)]">Choose Wild Color</p>
            <div className="grid grid-cols-2 gap-2.5">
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

      {/* Your Hand + Permanent/Glowing UNO! Shout Button */}
      <div className="rounded-3xl border border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--foreground)]">
            {isMyTurn
              ? 'Your Turn · Play a matching card or Draw +1'
              : `${playerNames[activePlayerId] || 'Opponent'}'s turn · Hand (${myHand.length})`}
          </span>
          <button
            type="button"
            disabled={myHand.length > 2 || Boolean(unoShouted[currentUserId])}
            onClick={shoutUno}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 text-[11px] font-extrabold transition-all ${
              myHand.length <= 2 && !unoShouted[currentUserId]
                ? 'animate-bounce bg-rose-500 text-white shadow-lg'
                : unoShouted[currentUserId]
                  ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                  : 'border border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--gz-muted)] opacity-45'
            }`}
          >
            <BellRing className="h-3.5 w-3.5" />
            {unoShouted[currentUserId] ? 'UNO Safe!' : 'UNO!'}
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 pt-2">
          {myHand.map((card, idx) => {
            const playable = isMyTurn && canPlayCard(card);
            return (
              <UnoCardView
                key={`${card.color}-${card.value}-${idx}`}
                card={card}
                playable={playable}
                disabled={!playable}
                onClick={() => playCard(idx)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
