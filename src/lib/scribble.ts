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
  // Easy everyday objects & food
  'apple', 'banana', 'pizza', 'burger', 'donut', 'cake', 'cookie', 'bread',
  'cheese', 'egg', 'coffee', 'tea', 'cup', 'spoon', 'fork', 'knife',
  'plate', 'bottle', 'glass', 'ice cream', 'popcorn', 'candy', 'watermelon', 'grapes',
  'strawberry', 'pineapple', 'carrot', 'tomato', 'onion', 'mushroom', 'sandwich', 'taco',
  // Nature & weather
  'sun', 'moon', 'star', 'cloud', 'rain', 'rainbow', 'snow', 'snowman',
  'tree', 'flower', 'sunflower', 'leaf', 'grass', 'mountain', 'river', 'ocean',
  'wave', 'island', 'beach', 'volcano', 'waterfall', 'fire', 'campfire', 'lightning',
  // Animals (easy to medium)
  'cat', 'dog', 'fish', 'bird', 'duck', 'frog', 'cow', 'pig',
  'horse', 'sheep', 'chicken', 'rabbit', 'turtle', 'snake', 'lion', 'tiger',
  'bear', 'elephant', 'giraffe', 'monkey', 'penguin', 'dolphin', 'whale', 'shark',
  'octopus', 'butterfly', 'bee', 'spider', 'crab', 'owl', 'panda', 'unicorn',
  // Transport & places
  'car', 'bus', 'train', 'bike', 'bicycle', 'boat', 'sailboat', 'ship',
  'plane', 'airplane', 'rocket', 'helicopter', 'bridge', 'house', 'tent', 'castle',
  'lighthouse', 'school', 'hospital', 'church', 'tower', 'pyramid', 'windmill', 'road',
  // Everyday items & tech
  'book', 'pen', 'pencil', 'bag', 'backpack', 'hat', 'glasses', 'shoe',
  'shirt', 'watch', 'clock', 'key', 'lock', 'door', 'window', 'bed',
  'chair', 'table', 'lamp', 'candle', 'camera', 'phone', 'laptop', 'tv',
  'headphones', 'guitar', 'piano', 'drum', 'umbrella', 'scissors', 'hammer', 'ladder',
  // Fun / medium concepts
  'crown', 'diamond', 'trophy', 'medal', 'balloon', 'kite', 'gift', 'heart',
  'smile', 'ghost', 'robot', 'alien', 'dragon', 'pirate', 'mermaid', 'astronaut',
  'ninja', 'wizard', 'angel', 'cactus', 'compass', 'lantern', 'telescope', 'skateboard',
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
