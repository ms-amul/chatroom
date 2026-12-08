export interface ScribbleStroke {
  color: string;
  width: number;
  points: Array<[number, number]>; // normalized 0..1000 coordinates
}

export interface ScribbleGuess {
  id: string;
  userId: string;
  username: string;
  text: string;
  correct: boolean;
}

export interface ScribbleScoreEntry {
  username: string;
  score: number;
}

export interface ScribblePublicState {
  status: 'waiting' | 'playing' | 'ended';
  round: number;
  maxRounds: number;
  roundEndsAt: string | null;
  currentDrawerId: string;
  currentDrawerName: string;
  currentWord?: string;
  wordLength: number;
  wordHint: string;
  guessedUserIds: string[];
  scores: Record<string, ScribbleScoreEntry>;
  strokes: ScribbleStroke[];
  guesses: ScribbleGuess[];
}

export const SCRIBBLE_ROUND_MS = 65_000;

export const SCRIBBLE_WORDS: readonly string[] = [
  'apple', 'rocket', 'guitar', 'elephant', 'bicycle', 'sunflower', 'pizza', 'castle',
  'rainbow', 'snowman', 'octopus', 'lighthouse', 'volcano', 'penguin', 'camera', 'umbrella',
  'backpack', 'butterfly', 'mushroom', 'telescope', 'helicopter', 'dolphin', 'cactus',
  'hamburger', 'snowflake', 'treasure', 'pirate', 'mermaid', 'astronaut', 'skateboard',
  'headphones', 'keyboard', 'sandwich', 'pineapple', 'strawberry', 'waterfall', 'mountain',
  'island', 'compass', 'lantern', 'candle', 'trophy', 'diamond', 'crown', 'dragon',
  'unicorn', 'ghost', 'robot', 'train', 'sailboat', 'balloon', 'popcorn', 'donut',
  'cupcake', 'iceberg', 'tornado', 'lightning', 'campfire', 'tent', 'violin',
];

export function pickScribbleWord(exclude?: string): string {
  const pool = exclude ? SCRIBBLE_WORDS.filter(w => w !== exclude) : SCRIBBLE_WORDS;
  return pool[Math.floor(Math.random() * pool.length)] || 'rocket';
}

export function buildWordHint(word: string): string {
  return word
    .split('')
    .map(ch => (ch === ' ' ? ' ' : '_'))
    .join(' ');
}

export function serializeScribbleState(
  raw: Record<string, unknown> | null | undefined,
  viewerId: string
): ScribblePublicState {
  const s = raw || {};
  const status = s.status === 'playing' || s.status === 'ended' ? s.status : 'waiting';
  const currentDrawerId = typeof s.currentDrawerId === 'string' ? s.currentDrawerId : '';
  const isDrawer = Boolean(currentDrawerId && currentDrawerId === viewerId);
  const currentWord = typeof s.currentWord === 'string' ? s.currentWord : '';
  return {
    status,
    round: typeof s.round === 'number' ? s.round : 0,
    maxRounds: typeof s.maxRounds === 'number' ? s.maxRounds : 3,
    roundEndsAt: s.roundEndsAt ? new Date(s.roundEndsAt as string | Date).toISOString() : null,
    currentDrawerId,
    currentDrawerName: typeof s.currentDrawerName === 'string' ? s.currentDrawerName : '',
    ...(isDrawer && status === 'playing' ? { currentWord } : {}),
    wordLength: typeof s.wordLength === 'number' ? s.wordLength : currentWord.length,
    wordHint: typeof s.wordHint === 'string' ? s.wordHint : '',
    guessedUserIds: Array.isArray(s.guessedUserIds) ? (s.guessedUserIds as string[]) : [],
    scores: (s.scores && typeof s.scores === 'object' ? s.scores : {}) as Record<string, ScribbleScoreEntry>,
    strokes: Array.isArray(s.strokes) ? (s.strokes as ScribbleStroke[]) : [],
    guesses: Array.isArray(s.guesses) ? (s.guesses as ScribbleGuess[]) : [],
  };
}
