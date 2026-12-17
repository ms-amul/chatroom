'use client';

import { memo, useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpDown,
  Ban,
  BellRing,
  Flame,
  Layers,
  RefreshCw,
  RotateCcw,
  Skull,
  Trophy,
  Zap,
} from 'lucide-react';
import UserAvatar from '@/app/components/UserAvatar';
import {
  UNO_PRESETS,
  canPlayUnoCard,
  drawPowerOfUnoCard,
  nextAliveUnoIndex,
  randomUnoCardForConfig,
  sortUnoHand,
  type LiveUnoCard,
  type LiveUnoState,
  type UnoCardColor,
  type UnoColor,
} from '@/lib/liveGameInit';
import { playGameSound } from '@/lib/soundEngine';
import type { GameToastEvent } from './LiveGameToast';

const COLORS: UnoColor[] = ['red', 'blue', 'green', 'yellow'];
let unoToastSeq = 0;
const nextUnoToastId = () => {
  unoToastSeq += 1;
  return unoToastSeq;
};

const UNO_PALETTE: Record<UnoCardColor, { shell: string; glow: string }> = {
  red: {
    shell: 'bg-gradient-to-br from-rose-500 via-red-600 to-rose-700 border-rose-200/80 text-white',
    glow: 'shadow-[0_0_16px_rgba(244,63,94,0.52)] ring-2 ring-rose-300/70',
  },
  blue: {
    shell: 'bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-700 border-sky-200/80 text-white',
    glow: 'shadow-[0_0_16px_rgba(56,189,248,0.52)] ring-2 ring-sky-300/70',
  },
  green: {
    shell: 'bg-gradient-to-br from-emerald-400 via-emerald-600 to-teal-700 border-emerald-200/80 text-white',
    glow: 'shadow-[0_0_16px_rgba(16,185,129,0.52)] ring-2 ring-emerald-300/70',
  },
  yellow: {
    shell: 'bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 border-amber-100/90 text-slate-950',
    glow: 'shadow-[0_0_16px_rgba(251,191,36,0.52)] ring-2 ring-amber-200/80',
  },
  wild: {
    shell: 'bg-gradient-to-br from-slate-800 via-slate-900 to-black border-white/75 text-white',
    glow: 'shadow-[0_0_16px_rgba(104,144,216,0.55)] ring-2 ring-sky-300/70',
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
  if (value === 'SkipAll') return <span className="text-[8px] font-black">ALL</span>;
  if (value === 'DropAll') return <span className="text-[8px] font-black">DROP</span>;
  if (value === 'Reverse') return <RefreshCw className="h-2.5 w-2.5" />;
  if (value === 'Rev+4') return <span className="text-[8px] font-black">R+4</span>;
  if (value === 'Wild') return <span className="text-[8px] font-black">W</span>;
  return <span className="text-[9px] font-black leading-none">{value}</span>;
}

function UnoCenterGlyph({ value }: { value: string }) {
  if (value === 'Skip') return <Ban className="h-6 w-6 stroke-[2.5] drop-shadow sm:h-7 sm:w-7" />;
  if (value === 'SkipAll') {
    return (
      <div className="flex flex-col items-center leading-none">
        <Zap className="h-5 w-5 stroke-[2.5] drop-shadow" />
        <span className="mt-0.5 text-[7px] font-black uppercase tracking-wider">Skip All</span>
      </div>
    );
  }
  if (value === 'DropAll') {
    return (
      <div className="flex flex-col items-center leading-none">
        <Layers className="h-5 w-5 stroke-[2.5] drop-shadow" />
        <span className="mt-0.5 text-[7px] font-black uppercase tracking-wider">Drop All</span>
      </div>
    );
  }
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
  if (value === '+4' || value === 'Rev+4') {
    return (
      <div className="relative flex h-7 w-8 items-center justify-center sm:h-8 sm:w-9">
        <span className="absolute -left-0.5 top-0.5 h-3.5 w-2.5 -rotate-12 rounded-[2px] border border-white/80 bg-rose-500" />
        <span className="absolute left-1.5 top-0 h-3.5 w-2.5 -rotate-3 rounded-[2px] border border-white/80 bg-sky-500" />
        <span className="absolute right-1.5 bottom-0.5 h-3.5 w-2.5 rotate-6 rounded-[2px] border border-white/80 bg-amber-400" />
        <span className="relative z-10 rounded-[3px] bg-black/70 px-1 text-[10px] font-black text-white">{value}</span>
      </div>
    );
  }
  if (value === '+6' || value === '+10') {
    return (
      <div className="flex flex-col items-center leading-none">
        <Flame className="h-4 w-4 text-rose-400 drop-shadow" />
        <span className="text-base font-black tracking-tight text-white drop-shadow">{value}</span>
      </div>
    );
  }
  if (value === '+2') {
    return (
      <div className="relative flex items-center justify-center">
        <span className="absolute -left-2 -top-1.5 h-4 w-3 -rotate-12 rounded-[2px] border border-white/75 bg-white/25" />
        <span className="relative text-lg font-black tracking-tight drop-shadow sm:text-xl">+2</span>
      </div>
    );
  }
  return <span className="text-xl font-black tracking-tight drop-shadow sm:text-2xl">{value}</span>;
}

const UnoCardView = memo(function UnoCardView({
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
  const cls = `card-deal-in relative flex shrink-0 select-none items-center justify-center overflow-hidden border-2 transition-all duration-150 ${
    pal.shell
  } ${large ? 'h-28 w-20 rounded-md sm:h-32 sm:w-22' : 'h-20 w-14 rounded-[5px] sm:h-24 sm:w-16'} ${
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
});

const OpponentSeatCard = memo(function OpponentSeatCard({
  pid,
  username,
  profileImage,
  gender,
  count,
  isActive,
  isKo,
  catchable,
  onCatch,
}: {
  pid: string;
  username: string;
  profileImage?: string | null;
  gender?: string | null;
  count: number;
  isActive: boolean;
  isKo: boolean;
  catchable: boolean;
  onCatch: (pid: string) => void;
}) {
  return (
    <div
      className={`flex shrink-0 items-center justify-between gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors ${
        isKo
          ? 'border-[var(--danger)]/35 bg-[var(--danger)]/10 opacity-60'
          : isActive
            ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-[0_0_10px_var(--accent-glow)]'
            : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
      }`}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <UserAvatar username={username || 'P'} src={profileImage} gender={gender} size="xxs" />
        <span className="max-w-[76px] truncate font-semibold text-[var(--foreground)]">{username || 'Player'}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {isKo ? (
          <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/20 px-1 py-0.5 text-[9px] font-bold text-[var(--danger)]">
            <Skull className="h-2.5 w-2.5" /> KO
          </span>
        ) : (
          <span className="rounded border border-[var(--glass-border)] bg-[var(--surface-primary)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-text)]">
            {count}
          </span>
        )}
        {catchable && (
          <button
            type="button"
            onClick={() => onCatch(pid)}
            className="inline-flex animate-pulse items-center gap-0.5 rounded bg-rose-500 px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow"
          >
            <AlertTriangle className="h-2.5 w-2.5" /> +2
          </button>
        )}
      </div>
    </div>
  );
});

export default function LiveFullUno({
  state,
  currentUserId,
  players,
  onUpdateState,
  onRestart,
}: {
  state: LiveUnoState;
  currentUserId: string;
  players: Array<{ userId: string; username: string; profileImage?: string | null; gender?: string | null }>;
  onUpdateState: (next: LiveUnoState) => void;
  onRestart: () => void;
}) {
  const [wildChoiceIdx, setWildChoiceIdx] = useState<number | null>(null);
  const [swapPending, setSwapPending] = useState<{
    cardIndex: number;
    chosenColor?: UnoColor;
  } | null>(null);
  const [sortByColor, setSortByColor] = useState(false);

  const config = state.config || UNO_PRESETS.classic;
  const order = useMemo(() => (Array.isArray(state.playerOrder) ? state.playerOrder : []), [state.playerOrder]);
  const eliminatedIds = useMemo(
    () => (Array.isArray(state.eliminatedIds) ? state.eliminatedIds : []),
    [state.eliminatedIds]
  );
  const eliminated = useMemo(() => new Set(eliminatedIds), [eliminatedIds]);
  const aliveOrder = useMemo(() => order.filter(id => !eliminated.has(id)), [eliminated, order]);
  const hands = useMemo(() => state.hands || {}, [state.hands]);
  const playerNames = useMemo(() => state.playerNames || {}, [state.playerNames]);
  const unoShouted = state.unoShouted || {};
  const topCard = useMemo(() => state.topCard || { color: 'red' as const, value: '1' }, [state.topCard]);
  const activeColor = state.activeColor || 'red';
  const pendingDraw = state.pendingDraw || 0;
  const pendingMinDraw = state.pendingMinDraw || 0;
  const activePlayerId = order[state.turnIndex] || '';
  const isParticipant = order.includes(currentUserId);
  const isMyTurn =
    !state.winnerId &&
    Boolean(state.started) &&
    isParticipant &&
    activePlayerId === currentUserId &&
    !eliminated.has(currentUserId);
  const myHand = useMemo(() => hands[currentUserId] || [], [currentUserId, hands]);
  const displayedHand = useMemo(
    () => (sortByColor ? sortUnoHand(myHand) : myHand.map((card, origIdx) => ({ card, origIdx }))),
    [myHand, sortByColor]
  );
  const playerMetaMap = useMemo(() => new Map(players.map(p => [p.userId, p])), [players]);

  const commitState = useCallback(
    (next: LiveUnoState) => {
      onUpdateState({
        ...next,
        rev: (state.rev || 1) + 1,
      });
    },
    [onUpdateState, state.rev]
  );

  const canPlayCard = useCallback(
    (card: LiveUnoCard) =>
      canPlayUnoCard(card, activeColor, topCard, pendingDraw, pendingMinDraw, Boolean(config.stacking)),
    [activeColor, config.stacking, pendingDraw, pendingMinDraw, topCard]
  );

  const nextAliveIndex = useCallback(
    (fromIdx: number, dir: 1 | -1, steps = 1, elimSet = eliminated): number =>
      nextAliveUnoIndex(order, fromIdx, dir, steps, elimSet),
    [eliminated, order]
  );

  const checkMercyKnockouts = (
    nextHands: Record<string, LiveUnoCard[]>,
    currentElim: string[]
  ): { elimIds: string[]; newlyElimNames: string[]; survivorWinnerId: string | null } => {
    if (!config.mercyLimit || config.mercyLimit <= 0) {
      return { elimIds: currentElim, newlyElimNames: [], survivorWinnerId: null };
    }
    const elimSet = new Set(currentElim);
    const newly: string[] = [];
    for (const pid of order) {
      if (!elimSet.has(pid) && (nextHands[pid]?.length || 0) >= config.mercyLimit) {
        elimSet.add(pid);
        newly.push(playerNames[pid] || 'Player');
      }
    }
    const remaining = order.filter(pid => !elimSet.has(pid));
    return {
      elimIds: [...elimSet],
      newlyElimNames: newly,
      survivorWinnerId: remaining.length === 1 ? remaining[0] : null,
    };
  };

  const playCard = (idx: number, chosenColor?: UnoColor, swapTargetId?: string) => {
    if (!isMyTurn) return;
    const card = myHand[idx];
    if (!card || !canPlayCard(card)) return;
    if (card.color === 'wild' && !chosenColor) {
      setWildChoiceIdx(idx);
      return;
    }
    setWildChoiceIdx(null);

    if (config.sevenZero && card.value === '7' && aliveOrder.length > 2 && !swapTargetId && myHand.length > 1) {
      setSwapPending({ cardIndex: idx, chosenColor });
      return;
    }
    setSwapPending(null);

    let nextHand = [...myHand];
    nextHand.splice(idx, 1);
    const nextColor: UnoColor = card.color === 'wild' ? chosenColor! : card.color;

    // Discard All removes every card of matching color in hand
    if (card.value === 'DropAll' && card.color !== 'wild') {
      nextHand = nextHand.filter(c => c.color !== card.color);
    }

    const nextHands: Record<string, LiveUnoCard[]> = { ...hands, [currentUserId]: nextHand };
    let nextDir = state.direction;
    let steps = 1;
    let nextPendingDraw = pendingDraw;
    let nextPendingMinDraw = pendingMinDraw;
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

    // Win by empty hand
    if (nextHand.length === 0) {
      playGameSound('win');
      commitState({
        ...state,
        hands: nextHands,
        topCard: card,
        activeColor: nextColor,
        pendingDraw: 0,
        pendingMinDraw: 0,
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

    const drawPow = drawPowerOfUnoCard(card.value);
    if (card.value === 'SkipAll') {
      playGameSound('uno');
      steps = 0; // Same player goes again!
      note = `${myName} skipped EVERYONE — plays again!`;
      toast = {
        id: nextUnoToastId(),
        mood: 'hype',
        title: 'Skip Everyone!',
        subtitle: `${myName} takes another turn ⚡`,
        fallbackEmoji: '⚡',
      };
    } else if (card.value === 'DropAll') {
      playGameSound('card');
      note = `${myName} dropped ALL ${nextColor.toUpperCase()} cards!`;
      toast = {
        id: nextUnoToastId(),
        mood: 'hype',
        title: `Discard All ${nextColor.toUpperCase()}!`,
        subtitle: `${myName} cleared their hand 🔥`,
        fallbackEmoji: '💨',
      };
    } else if (config.sevenZero && card.value === '0') {
      playGameSound('uno');
      const snapshot = aliveOrder.map(pid => nextHands[pid] || []);
      aliveOrder.forEach((pid, i) => {
        const srcIdx = nextDir === 1 ? (i - 1 + aliveOrder.length) % aliveOrder.length : (i + 1) % aliveOrder.length;
        nextHands[pid] = snapshot[srcIdx];
      });
      note = `${myName} played 0 — ALL hands rotated!`;
      toast = {
        id: nextUnoToastId(),
        mood: 'hype',
        title: '0 · Hands Rotated!',
        subtitle: 'Everyone passed their hand!',
        fallbackEmoji: '🌀',
      };
    } else if (config.sevenZero && card.value === '7') {
      const targetId = swapTargetId || aliveOrder.find(id => id !== currentUserId);
      if (targetId && nextHands[targetId]) {
        playGameSound('uno');
        const temp = nextHands[currentUserId];
        nextHands[currentUserId] = nextHands[targetId];
        nextHands[targetId] = temp;
        const targetName = playerNames[targetId] || 'Player';
        note = `${myName} played 7 — swapped hands with ${targetName}!`;
        toast = {
          id: nextUnoToastId(),
          mood: 'tease',
          title: `7 · Hand Swap!`,
          subtitle: `${myName} traded hands with ${targetName} 🤝`,
          fallbackEmoji: '🤝',
        };
      } else {
        playGameSound('card');
      }
    } else if (card.value === 'Reverse') {
      playGameSound('card');
      if (aliveOrder.length === 2) {
        steps = 0;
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
      const skippedIdx = nextAliveIndex(state.turnIndex, nextDir, 1);
      const skippedName = playerNames[order[skippedIdx]] || 'Player';
      steps = 2;
      toast = {
        id: nextUnoToastId(),
        mood: 'tease',
        title: `${skippedName} got skipped!`,
        subtitle: 'Better luck next turn 😅',
        fallbackEmoji: '🚫',
      };
    } else if (drawPow > 0) {
      playGameSound('uno');
      if (card.value === 'Rev+4') {
        nextDir = (state.direction * -1) as 1 | -1;
      }
      if (config.stacking) {
        nextPendingDraw = pendingDraw + drawPow;
        nextPendingMinDraw = drawPow;
        steps = 1;
        note = `${myName} stacked ${card.value} (Total: +${nextPendingDraw})!`;
        toast = {
          id: nextUnoToastId(),
          mood: 'hype',
          title: `Stack at +${nextPendingDraw}!`,
          subtitle: `Next player must play +${drawPow} or higher — or draw ${nextPendingDraw}!`,
          fallbackEmoji: '💣',
        };
      } else {
        const victimIdx = nextAliveIndex(state.turnIndex, nextDir, 1);
        const victimId = order[victimIdx];
        const victimName = playerNames[victimId] || 'Player';
        nextHands[victimId] = [
          ...(nextHands[victimId] || []),
          ...Array.from({ length: drawPow }, () => randomUnoCardForConfig(config)),
        ];
        steps = 2;
        note = `${myName} hit ${victimName} with ${card.value}!`;
        toast = {
          id: nextUnoToastId(),
          mood: 'tease',
          title: `${victimName} took ${card.value}!`,
          subtitle: drawPow >= 4 ? 'Brutal Wild Penalty 💀' : 'Stack those cards 😂',
          fallbackEmoji: '💥',
        };
      }
    } else {
      playGameSound('card');
    }

    const koCheck = checkMercyKnockouts(nextHands, state.eliminatedIds || []);
    if (koCheck.newlyElimNames.length > 0) {
      note = `${koCheck.newlyElimNames.join(', ')} hit ${config.mercyLimit} cards — KNOCKED OUT!`;
      toast = {
        id: nextUnoToastId(),
        mood: 'oops',
        title: `MERCY KNOCKOUT!`,
        subtitle: `${koCheck.newlyElimNames.join(', ')} reached ${config.mercyLimit} cards 💀`,
        fallbackEmoji: '💀',
      };
    }

    if (koCheck.survivorWinnerId) {
      playGameSound('win');
      const winName = playerNames[koCheck.survivorWinnerId] || 'Player';
      commitState({
        ...state,
        hands: nextHands,
        eliminatedIds: koCheck.elimIds,
        topCard: card,
        activeColor: nextColor,
        direction: nextDir,
        pendingDraw: 0,
        pendingMinDraw: 0,
        unoShouted: nextUno,
        unoExposedId: null,
        lastNote: `${winName} is the last survivor — Mercy Win!`,
        toast: {
          id: nextUnoToastId(),
          mood: 'win',
          title: `${winName} Wins No Mercy!`,
          subtitle: 'Last player standing 🏆',
          fallbackEmoji: '👑',
        },
        winnerId: koCheck.survivorWinnerId,
        winnerName: winName,
      });
      return;
    }

    const nextElimSet = new Set(koCheck.elimIds);
    const nextTurnIdx =
      steps === 0 && !nextElimSet.has(currentUserId)
        ? state.turnIndex
        : nextAliveIndex(state.turnIndex, nextDir, Math.max(1, steps), nextElimSet);

    commitState({
      ...state,
      hands: nextHands,
      eliminatedIds: koCheck.elimIds,
      topCard: card,
      activeColor: nextColor,
      direction: nextDir,
      turnIndex: nextTurnIdx,
      pendingDraw: nextPendingDraw,
      pendingMinDraw: nextPendingMinDraw,
      unoShouted: nextUno,
      unoExposedId: nextExposedId,
      lastNote: note,
      toast,
    });
  };

  const drawCards = () => {
    if (!isMyTurn) return;
    const myName = playerNames[currentUserId] || 'Player';

    if (pendingDraw > 0) {
      playGameSound('slide');
      const drawn = Array.from({ length: pendingDraw }, () => randomUnoCardForConfig(config));
      const nextHands = { ...hands, [currentUserId]: [...myHand, ...drawn] };
      const koCheck = checkMercyKnockouts(nextHands, state.eliminatedIds || []);
      const nextElimSet = new Set(koCheck.elimIds);
      const survivorId = koCheck.survivorWinnerId;
      if (survivorId) playGameSound('win');
      commitState({
        ...state,
        hands: nextHands,
        eliminatedIds: koCheck.elimIds,
        pendingDraw: 0,
        pendingMinDraw: 0,
        turnIndex: survivorId ? state.turnIndex : nextAliveIndex(state.turnIndex, state.direction, 1, nextElimSet),
        unoExposedId: state.unoExposedId === currentUserId ? null : state.unoExposedId,
        lastNote: koCheck.newlyElimNames.length
          ? `${myName} drew +${pendingDraw} and got KNOCKED OUT!`
          : `${myName} took +${pendingDraw} penalty cards`,
        toast: survivorId
          ? {
              id: nextUnoToastId(),
              mood: 'win',
              title: `${playerNames[survivorId]} Wins!`,
              subtitle: 'No Mercy knockout victory 👑',
              fallbackEmoji: '👑',
            }
          : {
              id: nextUnoToastId(),
              mood: 'tease',
              title: `${myName} took +${pendingDraw}!`,
              subtitle: koCheck.newlyElimNames.length ? 'Mercy limit exceeded 💀' : 'Ouch, stack absorbed 💥',
              fallbackEmoji: koCheck.newlyElimNames.length ? '💀' : '🃏',
            },
        winnerId: survivorId,
        winnerName: survivorId ? playerNames[survivorId] || 'Player' : null,
      });
      return;
    }

    playGameSound('card');
    const drawnCard = randomUnoCardForConfig(config);
    const updatedMyHand = [...myHand, drawnCard];
    const nextHands = { ...hands, [currentUserId]: updatedMyHand };
    const nextUno = { ...unoShouted };
    delete nextUno[currentUserId];

    const koCheck = checkMercyKnockouts(nextHands, state.eliminatedIds || []);
    const nextElimSet = new Set(koCheck.elimIds);
    if (koCheck.survivorWinnerId) {
      playGameSound('win');
      commitState({
        ...state,
        hands: nextHands,
        eliminatedIds: koCheck.elimIds,
        unoShouted: nextUno,
        lastNote: `${playerNames[koCheck.survivorWinnerId]} wins by Mercy knockout!`,
        winnerId: koCheck.survivorWinnerId,
        winnerName: playerNames[koCheck.survivorWinnerId] || 'Player',
      });
      return;
    }

    const staysTurn = config.drawUntilPlayable && !canPlayCard(drawnCard) && !nextElimSet.has(currentUserId);
    commitState({
      ...state,
      hands: nextHands,
      eliminatedIds: koCheck.elimIds,
      turnIndex: staysTurn ? state.turnIndex : nextAliveIndex(state.turnIndex, state.direction, 1, nextElimSet),
      unoShouted: nextUno,
      unoExposedId: state.unoExposedId === currentUserId ? null : state.unoExposedId,
      lastNote: staysTurn ? `${myName} drew a card (draw until playable)` : `${myName} drew a card`,
      toast: null,
    });
  };

  const shoutUno = () => {
    playGameSound('uno');
    const myName = playerNames[currentUserId] || 'Player';
    commitState({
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

  const catchUnoFailure = useCallback(
    (targetId: string) => {
      if (state.unoExposedId !== targetId) return;
      playGameSound('slide');
      const targetHand = [
        ...(hands[targetId] || []),
        randomUnoCardForConfig(config),
        randomUnoCardForConfig(config),
      ];
      const myName = playerNames[currentUserId] || 'Player';
      const targetName = playerNames[targetId] || 'Player';
      commitState({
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
    },
    [commitState, config, currentUserId, hands, playerNames, state]
  );

  const activeMeta = playerMetaMap.get(activePlayerId);

  const modeLabel =
    config.preset === 'no_mercy' ? 'No Mercy' : config.preset === 'chaos' ? 'Chaos Speed' : 'Classic UNO';
  const activeRuleSummary = [
    config.stacking ? 'Stack +Draw' : 'No stacking',
    config.mercyLimit > 0 ? `${config.mercyLimit}-card KO` : null,
    config.sevenZero ? '7 swaps · 0 rotates' : null,
    config.powerCards ? 'Power cards (+6/+10/SkipAll)' : null,
    config.drawUntilPlayable ? 'Draw until playable' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-2 p-2.5 sm:p-4">
      {/* Crystal-Clear Active Turn & Mode Rules Banner */}
      {!state.winnerId && (
        <div
          className={`mx-auto flex w-full max-w-2xl flex-col gap-1.5 rounded-[9px] border px-3 py-2 transition-all ${
            isMyTurn
              ? 'border-[var(--accent)] bg-[var(--accent-soft-2)] shadow-[0_0_14px_var(--accent-glow)]'
              : 'border-[var(--glass-border)] bg-[var(--surface-secondary)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <UserAvatar
                username={playerNames[activePlayerId] || 'Player'}
                src={activeMeta?.profileImage}
                gender={activeMeta?.gender}
                size="xs"
              />
              <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                {isMyTurn
                  ? pendingDraw > 0
                    ? `YOUR TURN · Play +${pendingMinDraw}+ or Take +${pendingDraw}`
                    : 'YOUR TURN · Play a card or Draw'
                  : `${playerNames[activePlayerId] || 'Player'}'s turn`}
              </span>
            </div>
            <span className="shrink-0 rounded-[5px] border border-[var(--glass-border)] bg-[var(--surface-primary)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
              {order.length}P · {modeLabel}
            </span>
          </div>
          <p className="border-t border-[var(--glass-border)]/70 pt-1 text-[10.5px] leading-snug text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">{modeLabel}:</span> {activeRuleSummary}
          </p>
        </div>
      )}

      {/* Opponent Strip — horizontal scroll on mobile, multi-col grid on desktop for 2–12P */}
      <div className="flex w-full gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible lg:grid-cols-6">
        {order
          .filter(id => id !== currentUserId)
          .map(pid => {
            const pMeta = playerMetaMap.get(pid);
            const count = (hands[pid] || []).length;
            const isKo = eliminated.has(pid);
            return (
              <OpponentSeatCard
                key={pid}
                pid={pid}
                username={playerNames[pid] || 'Player'}
                profileImage={pMeta?.profileImage}
                gender={pMeta?.gender}
                count={count}
                isActive={activePlayerId === pid && !state.winnerId}
                isKo={isKo}
                catchable={!isKo && state.unoExposedId === pid && count === 1}
                onCatch={catchUnoFailure}
              />
            );
          })}
      </div>

      {/* Arena Center */}
      <div className="ios-glass-panel flex flex-col items-center justify-center gap-3 rounded-[9px] p-4 sm:p-5">
        {state.winnerId ? (
          <div className="flex flex-col items-center gap-2.5 text-center">
            <Trophy className="h-11 w-11 text-emerald-400" />
            <p className="text-base font-bold text-[var(--foreground)]">{state.winnerName} wins UNO!</p>
            <button
              type="button"
              onClick={onRestart}
              className="ios-send-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Play Again
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-[7px] border border-[var(--gz-border)] bg-[var(--gz-surface)] px-3 py-1 text-xs">
              <span className="text-[11px] text-[var(--gz-muted)]">Color:</span>
              <span className={`h-2.5 w-2.5 rounded-[3px] ${COLOR_DOT[activeColor] || COLOR_DOT.red}`} />
              <span className="font-semibold capitalize text-[var(--foreground)]">{activeColor}</span>
              <span className="text-[var(--gz-muted)]">· {state.direction === 1 ? 'Clockwise ↻' : 'Counter ↺'}</span>
              {pendingDraw > 0 && (
                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-black text-[var(--danger)]">
                  STACK +{pendingDraw}
                </span>
              )}
            </div>

            <div className="flex items-center justify-center gap-6">
              <button
                type="button"
                disabled={!isMyTurn}
                onClick={drawCards}
                className={`relative flex h-28 w-20 flex-col items-center justify-center rounded-lg border-2 border-dashed bg-[var(--gz-surface)] text-xs font-bold transition-transform sm:h-32 sm:w-22 ${
                  pendingDraw > 0
                    ? 'border-[var(--danger)] text-[var(--danger)]'
                    : 'border-[var(--gz-accent-border)] text-[var(--gz-accent-3)]'
                } ${isMyTurn ? 'cursor-pointer hover:-translate-y-1 hover:bg-[var(--gz-accent-soft)]' : 'opacity-45'}`}
              >
                <span className="text-lg font-black">{pendingDraw > 0 ? `+${pendingDraw}` : '+1'}</span>
                <span className="mt-0.5 text-[9px] uppercase tracking-wider">
                  {pendingDraw > 0 ? 'Take Stack' : 'Draw'}
                </span>
              </button>

              <UnoCardView key={`${topCard.color}-${topCard.value}-${state.lastNote}`} card={topCard} large />
            </div>

            <p className="text-center text-[11px] font-medium text-[var(--gz-muted)]">{state.lastNote}</p>
          </>
        )}
      </div>

      {/* Wild Color Modal */}
      {wildChoiceIdx !== null && (
        <div className="profile-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ios-glass-panel w-full max-w-xs rounded-[10px] p-4 text-center">
            <p className="mb-3 text-xs font-bold text-[var(--foreground)]">Choose Wild Color</p>
            <div className="grid grid-cols-2 gap-2.5">
              {COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => playCard(wildChoiceIdx, c)}
                  className={`h-11 rounded-lg font-bold capitalize text-white shadow ${COLOR_DOT[c]}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7 Swap Hands Target Modal */}
      {swapPending !== null && (
        <div className="profile-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ios-glass-panel w-full max-w-xs rounded-[10px] p-4 text-center">
            <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--foreground)]">
              <ArrowLeftRight className="h-4 w-4 text-[var(--accent-text)]" />
              7 · Swap Hands With…
            </p>
            <p className="mb-3 text-[11px] text-[var(--text-secondary)]">Pick a player to trade hands with</p>
            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
              {aliveOrder
                .filter(pid => pid !== currentUserId)
                .map(pid => {
                  const pMeta = playerMetaMap.get(pid);
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => playCard(swapPending.cardIndex, swapPending.chosenColor, pid)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                    >
                      <span className="flex items-center gap-2">
                        <UserAvatar username={playerNames[pid] || 'P'} src={pMeta?.profileImage} gender={pMeta?.gender} size="xs" />
                        <span>{playerNames[pid]}</span>
                      </span>
                      <span className="rounded bg-[var(--surface-primary)] px-2 py-0.5 text-[10px] text-[var(--accent-text)]">
                        {(hands[pid] || []).length} cards
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Your Hand + Sort + UNO! Button */}
      <div className="rounded-lg border border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--foreground)]">
            {!isParticipant
              ? `Spectating (${order.length}-Player Match)`
              : eliminated.has(currentUserId)
                ? 'Knocked Out (Mercy Rule) · Spectating'
                : `Your Hand (${myHand.length}${config.mercyLimit > 0 ? `/${config.mercyLimit}` : ''})`}
          </span>
          {isParticipant && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={sortByColor}
                onClick={() => setSortByColor(s => !s)}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors ${
                  sortByColor
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--glass-border)] bg-[var(--surface-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <ArrowUpDown className="h-3 w-3" />
                Sort
              </button>
              <button
                type="button"
                disabled={myHand.length > 2 || Boolean(unoShouted[currentUserId]) || eliminated.has(currentUserId)}
                onClick={shoutUno}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-[11px] font-extrabold transition-all ${
                  myHand.length <= 2 && !unoShouted[currentUserId] && !eliminated.has(currentUserId)
                    ? 'animate-bounce bg-rose-500 text-white shadow-lg'
                    : unoShouted[currentUserId]
                      ? 'border border-[var(--success)]/45 bg-[var(--success)]/16 text-[var(--success)]'
                      : 'border border-[var(--glass-border)] bg-[var(--surface-primary)] text-[var(--text-secondary)] opacity-55'
                }`}
              >
                <BellRing className="h-3.5 w-3.5" />
                {unoShouted[currentUserId] ? 'UNO Safe!' : 'UNO!'}
              </button>
            </div>
          )}
        </div>
        {isParticipant && (
          <div className="flex gap-2 overflow-x-auto pb-1 pt-2">
            {displayedHand.map(({ card, origIdx }) => {
              const playable = isMyTurn && canPlayCard(card);
              return (
                <UnoCardView
                  key={`${card.color}-${card.value}-${origIdx}`}
                  card={card}
                  playable={playable}
                  disabled={!playable}
                  onClick={() => playCard(origIdx)}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
