import type { GameToastEvent } from '@/app/components/live/games/LiveGameToast';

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

const UNO_COLORS: UnoColor[] = ['red', 'blue', 'green', 'yellow'];
const UNO_VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'Skip', 'Reverse', '+2'];

function randomUnoCard(): LiveUnoCard {
  if (Math.random() < 0.15) {
    return { color: 'wild', value: Math.random() < 0.45 ? '+4' : 'Wild' };
  }
  return {
    color: UNO_COLORS[Math.floor(Math.random() * UNO_COLORS.length)],
    value: UNO_VALUES[Math.floor(Math.random() * UNO_VALUES.length)],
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
  const startColor = UNO_COLORS[Math.floor(Math.random() * UNO_COLORS.length)];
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
            id: Date.now(),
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

export interface LiveLudoState {
  started: boolean;
  playerOrder: string[];
  playerNames: Record<string, string>;
  tokens: Record<string, [number, number, number, number]>;
  turnIndex: number;
  dice: number | null;
  lastDice?: number | null;
  lastRollerName?: string | null;
  rollTick?: number;
  lastNote: string;
  toast?: GameToastEvent | null;
  winnerId: string | null;
  winnerName: string | null;
}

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
    lastDice: null,
    lastRollerName: null,
    rollTick: 0,
    lastNote: order.length >= 2 ? `${names[order[0]]} rolls first!` : 'Waiting for another player…',
    winnerId: null,
    winnerName: null,
  };
}

export interface LiveSnakesState {
  started: boolean;
  playerOrder: string[];
  playerNames: Record<string, string>;
  positions: Record<string, number>;
  turnIndex: number;
  lastDice: number | null;
  lastRollerName?: string | null;
  rollTick?: number;
  lastNote: string;
  toast?: GameToastEvent | null;
  winnerId: string | null;
  winnerName: string | null;
}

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
    lastRollerName: null,
    rollTick: 0,
    lastNote: order.length >= 2 ? `${names[order[0]]} rolls first!` : 'Waiting for another player…',
    winnerId: null,
    winnerName: null,
  };
}
