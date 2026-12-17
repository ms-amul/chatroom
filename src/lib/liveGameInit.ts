import type { GameToastEvent } from '@/app/components/live/games/LiveGameToast';

export type UnoColor = 'red' | 'blue' | 'green' | 'yellow';
export type UnoCardColor = UnoColor | 'wild';
export type UnoPreset = 'classic' | 'no_mercy' | 'chaos';

export interface UnoModeConfig {
  preset: UnoPreset;
  maxPlayers: number;
  stacking: boolean;
  mercyLimit: number;
  sevenZero: boolean;
  powerCards: boolean;
  drawUntilPlayable: boolean;
  startingHandSize: number;
}

export function normalizeUnoMaxPlayers(value?: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 12;
  return Math.max(2, Math.min(12, n));
}

export const UNO_PRESETS: Record<UnoPreset, UnoModeConfig> = {
  classic: {
    preset: 'classic',
    maxPlayers: 12,
    stacking: false,
    mercyLimit: 0,
    sevenZero: false,
    powerCards: false,
    drawUntilPlayable: false,
    startingHandSize: 7,
  },
  no_mercy: {
    preset: 'no_mercy',
    maxPlayers: 12,
    stacking: true,
    mercyLimit: 25,
    sevenZero: true,
    powerCards: true,
    drawUntilPlayable: false,
    startingHandSize: 7,
  },
  chaos: {
    preset: 'chaos',
    maxPlayers: 12,
    stacking: true,
    mercyLimit: 20,
    sevenZero: true,
    powerCards: true,
    drawUntilPlayable: true,
    startingHandSize: 5,
  },
};

export interface LiveUnoCard {
  color: UnoCardColor;
  value: string;
}

export interface LiveUnoState {
  matchId?: string;
  rev?: number;
  started: boolean;
  config: UnoModeConfig;
  playerOrder: string[];
  playerNames: Record<string, string>;
  hands: Record<string, LiveUnoCard[]>;
  eliminatedIds: string[];
  topCard: LiveUnoCard;
  activeColor: UnoColor;
  direction: 1 | -1;
  turnIndex: number;
  pendingDraw: number;
  pendingMinDraw: number;
  unoShouted: Record<string, boolean>;
  unoExposedId?: string | null;
  lastNote: string;
  toast?: GameToastEvent | null;
  winnerId: string | null;
  winnerName: string | null;
}

const UNO_COLORS: UnoColor[] = ['red', 'blue', 'green', 'yellow'];
const UNO_COLOR_RANK: Record<UnoCardColor, number> = { red: 0, blue: 1, green: 2, yellow: 3, wild: 4 };
const CLASSIC_VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'Skip', 'Reverse', '+2'];
const POWER_COLOR_VALUES = ['SkipAll', 'DropAll'];
const POWER_WILD_VALUES = ['Wild', '+4', 'Rev+4', '+6', '+10'];

export function drawPowerOfUnoCard(value: string): number {
  if (value === '+2') return 2;
  if (value === '+4' || value === 'Rev+4') return 4;
  if (value === '+6') return 6;
  if (value === '+10') return 10;
  return 0;
}

export function canPlayUnoCard(
  card: LiveUnoCard,
  activeColor: UnoColor,
  topCard: LiveUnoCard,
  pendingDraw: number,
  pendingMinDraw: number,
  stacking: boolean
): boolean {
  if (pendingDraw > 0) {
    if (!stacking) return false;
    return drawPowerOfUnoCard(card.value) >= pendingMinDraw;
  }
  return card.color === 'wild' || card.color === activeColor || card.value === topCard.value;
}

export function nextAliveUnoIndex(
  order: string[],
  fromIdx: number,
  dir: 1 | -1,
  steps = 1,
  elimSet = new Set<string>()
): number {
  const len = order.length;
  if (len === 0) return 0;
  let idx = fromIdx;
  let remaining = steps;
  let guard = 0;
  while (remaining > 0 && guard < len * 3) {
    idx = (((idx + dir) % len) + len) % len;
    if (!elimSet.has(order[idx])) {
      remaining -= 1;
    }
    guard += 1;
  }
  return idx;
}

export function sortUnoHand(hand: LiveUnoCard[]): Array<{ card: LiveUnoCard; origIdx: number }> {
  return hand
    .map((card, origIdx) => ({ card, origIdx }))
    .sort((a, b) => {
      const ca = UNO_COLOR_RANK[a.card.color] ?? 5;
      const cb = UNO_COLOR_RANK[b.card.color] ?? 5;
      if (ca !== cb) return ca - cb;
      return a.card.value.localeCompare(b.card.value, undefined, { numeric: true });
    });
}

export function randomUnoCardForConfig(config: UnoModeConfig = UNO_PRESETS.classic): LiveUnoCard {
  if (Math.random() < (config.powerCards ? 0.22 : 0.15)) {
    const wilds = config.powerCards ? POWER_WILD_VALUES : ['Wild', '+4'];
    return { color: 'wild', value: wilds[Math.floor(Math.random() * wilds.length)] };
  }
  const pool = config.powerCards ? [...CLASSIC_VALUES, ...POWER_COLOR_VALUES] : CLASSIC_VALUES;
  return {
    color: UNO_COLORS[Math.floor(Math.random() * UNO_COLORS.length)],
    value: pool[Math.floor(Math.random() * pool.length)],
  };
}

function createShuffledUnoDeck(playerCount: number, config: UnoModeConfig): LiveUnoCard[] {
  const deckCount = Math.max(1, Math.min(3, Math.ceil(playerCount / 4)));
  const shoe: LiveUnoCard[] = [];
  for (let d = 0; d < deckCount; d += 1) {
    for (const color of UNO_COLORS) {
      shoe.push({ color, value: '0' });
      for (const val of CLASSIC_VALUES.slice(1)) {
        shoe.push({ color, value: val }, { color, value: val });
      }
      if (config.powerCards) {
        for (const pval of POWER_COLOR_VALUES) {
          shoe.push({ color, value: pval }, { color, value: pval });
        }
      }
    }
    const wildSet = config.powerCards ? POWER_WILD_VALUES : ['Wild', '+4'];
    for (let w = 0; w < 4; w += 1) {
      for (const wildVal of wildSet) {
        if (!config.powerCards || wildVal === 'Wild' || wildVal === '+4' || w < 2) {
          shoe.push({ color: 'wild', value: wildVal });
        }
      }
    }
  }
  for (let i = shoe.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = shoe[i];
    shoe[i] = shoe[j];
    shoe[j] = tmp;
  }
  return shoe;
}

export function createInitialLiveUno(
  players: Array<{ userId: string; username: string }>,
  config: UnoModeConfig = UNO_PRESETS.classic
): LiveUnoState {
  const maxPlayers = normalizeUnoMaxPlayers(config.maxPlayers);
  const normalizedConfig: UnoModeConfig = { ...config, maxPlayers };
  const seated = players.slice(0, maxPlayers);
  const order = seated.map(p => p.userId);
  const names: Record<string, string> = {};
  const hands: Record<string, LiveUnoCard[]> = {};
  const handCount = Math.max(4, Math.min(10, normalizedConfig.startingHandSize || 7));
  const shoe = createShuffledUnoDeck(seated.length, normalizedConfig);
  let cursor = 0;
  for (const p of seated) {
    names[p.userId] = p.username;
    hands[p.userId] = Array.from({ length: handCount }, () => {
      const dealt = shoe[cursor];
      cursor += 1;
      return dealt || randomUnoCardForConfig(normalizedConfig);
    });
  }
  const startColor = UNO_COLORS[Math.floor(Math.random() * UNO_COLORS.length)];
  const startVal = String(Math.floor(Math.random() * 8) + 1);
  const firstPlayer = names[order[0]] || 'Player 1';
  const modeTag =
    normalizedConfig.preset === 'no_mercy'
      ? 'No Mercy'
      : normalizedConfig.preset === 'chaos'
        ? 'Chaos Speed'
        : 'Classic';
  return {
    matchId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    rev: 1,
    started: order.length >= 2,
    config: normalizedConfig,
    playerOrder: order,
    playerNames: names,
    hands,
    eliminatedIds: [],
    topCard: { color: startColor, value: startVal },
    activeColor: startColor,
    direction: 1,
    turnIndex: 0,
    pendingDraw: 0,
    pendingMinDraw: 0,
    unoShouted: {},
    unoExposedId: null,
    lastNote:
      order.length >= 2
        ? `${modeTag} (${order.length}P) · Color: ${startColor.toUpperCase()} · ${firstPlayer}'s turn!`
        : 'Waiting for another player to join…',
    toast:
      order.length >= 2
        ? {
            id: Date.now(),
            mood: 'hype',
            title: `${modeTag} UNO · ${order.length} Players`,
            subtitle: `${firstPlayer} goes first (${startColor.toUpperCase()})!`,
            fallbackEmoji: normalizedConfig.preset === 'no_mercy' ? '🔥' : '🃏',
          }
        : null,
    winnerId: null,
    winnerName: null,
  };
}

export interface LiveLudoState {
  matchId?: string;
  rev?: number;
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

export interface LiveSnakesState {
  matchId?: string;
  rev?: number;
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
