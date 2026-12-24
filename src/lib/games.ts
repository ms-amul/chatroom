export type DmGameKind =
  | 'tictactoe'
  | 'rps'
  | 'dice'
  | 'coin'
  | 'bingo'
  | 'twotruths'
  | 'blackjack'
  | 'uno'
  | 'memory'
  | 'ludo'
  | 'checkers'
  | 'connect4'
  | 'reverseaudio';
export type RoomGameKind = 'dice' | 'scramble' | 'poll';
export type ChatGameKind = DmGameKind | RoomGameKind;

export interface ChatGameState {
  kind: ChatGameKind;
  // Tic-Tac-Toe
  board?: Array<'X' | 'O' | ''>;
  xUserId?: string;
  oUserId?: string;
  xName?: string;
  oName?: string;
  turnId?: string;
  winnerId?: string | null;
  winnerName?: string | null;
  draw?: boolean;
  // Rock Paper Scissors
  rpsPicks?: Record<string, { name: string; pick: 'rock' | 'paper' | 'scissors' | '' }>;
  revealed?: boolean;
  // Dice
  rolls?: Array<{ userId: string; username: string; value: number }>;
  // Coin
  coinResult?: 'Heads' | 'Tails';
  flippedBy?: string;
  // Word Scramble
  scrambledWord?: string;
  answerWord?: string;
  hint?: string;
  // Trivia
  question?: string;
  options?: string[];
  correctIndex?: number;
  votes?: Record<string, number>; // userId -> optionIndex
  // Bingo (5x5 1-25)
  bingoBoards?: Record<string, number[]>;
  bingoCalled?: number[];
  bingoLines?: Record<string, number>;
  // Two Truths and a Lie
  statements?: string[];
  lieIndex?: number;
  guessIndex?: number | null;
  // Blackjack (Head-to-Head)
  bjDeck?: Array<{ rank: string; suit: string }>;
  bjHands?: Record<string, Array<{ rank: string; suit: string }>>;
  bjStand?: Record<string, boolean>;
  // Uno Lite
  unoHands?: Record<string, Array<{ color: 'red' | 'blue' | 'green' | 'yellow'; value: string }>>;
  unoTop?: { color: 'red' | 'blue' | 'green' | 'yellow'; value: string };
  unoLastNote?: string;
  // Memory Match (4x3 = 12 cards)
  memCards?: string[];
  memMatched?: number[];
  memFlipped?: number[];
  memScores?: Record<string, number>;
  // Quick Ludo (2 tokens each, 0 = base, 1..15 = track, 16 = home)
  ludoPos?: Record<string, [number, number]>;
  ludoDice?: number | null;
  ludoNote?: string;
  // Checkers (6x6 = 36 cells: '', 'r', 'R', 'b', 'B')
  checkersBoard?: string[];
  // Connect 4 (6x7 = 42 cells: '', 'R', 'Y')
  c4Board?: string[];
  // Reverse & Guess
  sourceAudio?: {
    id: string;
    kind: 'audio';
    mimeType: string;
    name: string;
    url?: string;
    expiresAt?: string;
  };
  guessText?: string;
}

const SCRAMBLE_WORDS: ReadonlyArray<{ word: string; hint: string }> = [
  { word: 'GALAXY', hint: 'Space system of stars' },
  { word: 'COFFEE', hint: 'Morning caffeine drink' },
  { word: 'GUITAR', hint: 'Six-string instrument' },
  { word: 'ROCKET', hint: 'Launches into orbit' },
  { word: 'DRAGON', hint: 'Mythical fire breather' },
  { word: 'LANTERN', hint: 'Portable glowing light' },
  { word: 'COMPASS', hint: 'Points north' },
  { word: 'PENGUIN', hint: 'Flightless tuxedo bird' },
  { word: 'VOLCANO', hint: 'Erupting mountain' },
  { word: 'DIAMOND', hint: 'Hardest gemstone' },
  { word: 'THUNDER', hint: 'Follows lightning' },
  { word: 'PHOENIX', hint: 'Rises from ashes' },
  { word: 'OCEAN', hint: 'Vast salty water' },
  { word: 'CASTLE', hint: 'Medieval stone fortress' },
  { word: 'PYRAMID', hint: 'Ancient Egyptian tomb' },
  { word: 'RAINBOW', hint: 'Seven-color sky arc' },
  { word: 'TSUNAMI', hint: 'Giant ocean wave' },
  { word: 'ECLIPSE', hint: 'Sun or moon shadow' },
  { word: 'TORNADO', hint: 'Spinning wind funnel' },
  { word: 'GLACIER', hint: 'Slow-moving ice river' },
  { word: 'ANCHOR', hint: 'Holds a ship steady' },
  { word: 'BALLOON', hint: 'Floats with helium' },
  { word: 'CAMERA', hint: 'Captures photographs' },
  { word: 'DESERT', hint: 'Dry sandy region' },
  { word: 'ENERGY', hint: 'Power to do work' },
  { word: 'FOREST', hint: 'Dense area of trees' },
  { word: 'GRAVITY', hint: 'Keeps us on the ground' },
  { word: 'HARBOR', hint: 'Safe port for boats' },
  { word: 'ISLAND', hint: 'Land surrounded by water' },
  { word: 'JUNGLE', hint: 'Tropical wild woods' },
  { word: 'KEYPAD', hint: 'Buttons for dialing' },
  { word: 'MAGNET', hint: 'Attracts iron' },
  { word: 'NEBULA', hint: 'Glowing cosmic cloud' },
  { word: 'OXYGEN', hint: 'Air we breathe' },
  { word: 'PLANET', hint: 'Orbits a star' },
  { word: 'QUARTZ', hint: 'Common crystal mineral' },
  { word: 'SAFARI', hint: 'Wildlife expedition' },
  { word: 'TEMPLE', hint: 'Sacred building' },
  { word: 'VOYAGE', hint: 'Long sea journey' },
  { word: 'WHISPER', hint: 'Very quiet speech' },
  { word: 'ZEPPELIN', hint: 'Classic rigid airship' },
  { word: 'AVOCADO', hint: 'Green toast fruit' },
  { word: 'PANCAKE', hint: 'Flat breakfast cake' },
  { word: 'POPCORN', hint: 'Movie theater snack' },
  { word: 'PRETZEL', hint: 'Twisted baked snack' },
  { word: 'ESPRESSO', hint: 'Strong shot of coffee' },
  { word: 'DOLPHIN', hint: 'Smart ocean mammal' },
  { word: 'CHEETAH', hint: 'Fastest land runner' },
  { word: 'OCTOPUS', hint: 'Eight-armed sea creature' },
  { word: 'FLAMINGO', hint: 'Pink one-legged bird' },
  { word: 'TRUMPET', hint: 'Brass horn instrument' },
  { word: 'VIOLIN', hint: 'Bowed string instrument' },
  { word: 'PRISM', hint: 'Splits white light' },
  { word: 'MIRAGE', hint: 'Desert optical illusion' },
  { word: 'HORIZON', hint: 'Where sky meets earth' },
  { word: 'SOLSTICE', hint: 'Longest or shortest day' },
];

function scrambleWord(word: string): string {
  const chars = word.split('');
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  const result = chars.join('');
  return result === word ? chars.reverse().join('') : result;
}

export function createInitialGameState(
  kind: ChatGameKind,
  creator: { id: string; username: string },
  peer?: { id: string; username: string } | null,
  custom?: {
    question?: string;
    options?: string[];
    statements?: string[];
    lieIndex?: number;
    sourceAudio?: ChatGameState['sourceAudio'];
  }
): ChatGameState | null {
  if (kind === 'tictactoe' && peer) {
    return {
      kind: 'tictactoe',
      board: ['', '', '', '', '', '', '', '', ''],
      xUserId: creator.id,
      oUserId: peer.id,
      xName: creator.username,
      oName: peer.username,
      turnId: peer.id,
      winnerId: null,
      winnerName: null,
      draw: false,
    };
  }
  if (kind === 'rps' && peer) {
    return {
      kind: 'rps',
      rpsPicks: {
        [creator.id]: { name: creator.username, pick: '' },
        [peer.id]: { name: peer.username, pick: '' },
      },
      revealed: false,
      winnerId: null,
      winnerName: null,
      draw: false,
    };
  }
  if (kind === 'dice') {
    const value = Math.floor(Math.random() * 6) + 1;
    return {
      kind: 'dice',
      rolls: [{ userId: creator.id, username: creator.username, value }],
    };
  }
  if (kind === 'coin') {
    return {
      kind: 'coin',
      coinResult: Math.random() < 0.5 ? 'Heads' : 'Tails',
      flippedBy: creator.username,
    };
  }
  if (kind === 'scramble') {
    const item = SCRAMBLE_WORDS[Math.floor(Math.random() * SCRAMBLE_WORDS.length)];
    return {
      kind: 'scramble',
      scrambledWord: scrambleWord(item.word),
      answerWord: item.word,
      hint: item.hint,
      winnerId: null,
      winnerName: null,
    };
  }
  if (kind === 'bingo' && peer) {
    const makeBoard = () => {
      const nums = Array.from({ length: 25 }, (_, i) => i + 1);
      for (let i = nums.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [nums[i], nums[j]] = [nums[j], nums[i]];
      }
      return nums;
    };
    return {
      kind: 'bingo',
      bingoBoards: {
        [creator.id]: makeBoard(),
        [peer.id]: makeBoard(),
      },
      bingoCalled: [],
      bingoLines: {
        [creator.id]: 0,
        [peer.id]: 0,
      },
      xUserId: creator.id,
      oUserId: peer.id,
      xName: creator.username,
      oName: peer.username,
      turnId: peer.id,
      winnerId: null,
      winnerName: null,
      draw: false,
    };
  }
  if (kind === 'twotruths' && peer) {
    const cleanStatements = (custom?.statements || [])
      .map(s => s.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 3);
    const statements =
      cleanStatements.length === 3
        ? cleanStatements
        : ['I can speak 3 languages', 'I have never broken a bone', 'I once met a celebrity'];
    const lieIndex =
      typeof custom?.lieIndex === 'number' && custom.lieIndex >= 0 && custom.lieIndex <= 2 ? custom.lieIndex : 2;
    return {
      kind: 'twotruths',
      statements,
      lieIndex,
      guessIndex: null,
      revealed: false,
      xUserId: creator.id,
      oUserId: peer.id,
      xName: creator.username,
      oName: peer.username,
      turnId: peer.id,
      winnerId: null,
      winnerName: null,
    };
  }
  if (kind === 'reverseaudio' && peer && custom?.sourceAudio?.id && custom.sourceAudio.url) {
    return {
      kind: 'reverseaudio',
      sourceAudio: custom.sourceAudio,
      xUserId: creator.id,
      oUserId: peer.id,
      xName: creator.username,
      oName: peer.username,
      winnerId: null,
      winnerName: null,
      revealed: false,
      guessText: '',
    };
  }
  if (kind === 'blackjack' && peer) {
    const suits = ['♠️', '♥️', '♣️', '♦️'];
    const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const deck: Array<{ rank: string; suit: string }> = [];
    for (const suit of suits) {
      for (const rank of ranks) deck.push({ rank, suit });
    }
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const h1 = [deck.pop()!, deck.pop()!];
    const h2 = [deck.pop()!, deck.pop()!];
    return {
      kind: 'blackjack',
      bjDeck: deck,
      bjHands: { [creator.id]: h1, [peer.id]: h2 },
      bjStand: { [creator.id]: false, [peer.id]: false },
      xUserId: creator.id,
      oUserId: peer.id,
      xName: creator.username,
      oName: peer.username,
      turnId: peer.id,
      revealed: false,
      winnerId: null,
      winnerName: null,
      draw: false,
    };
  }
  if (kind === 'uno' && peer) {
    const colors: Array<'red' | 'blue' | 'green' | 'yellow'> = ['red', 'blue', 'green', 'yellow'];
    const values = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '+2', 'Skip'];
    const randomCard = () => ({
      color: colors[Math.floor(Math.random() * colors.length)],
      value: values[Math.floor(Math.random() * values.length)],
    });
    const topCard = {
      color: colors[Math.floor(Math.random() * colors.length)],
      value: String(Math.floor(Math.random() * 9) + 1),
    };
    return {
      kind: 'uno',
      unoHands: {
        [creator.id]: Array.from({ length: 5 }, randomCard),
        [peer.id]: Array.from({ length: 5 }, randomCard),
      },
      unoTop: topCard,
      unoLastNote: `${creator.username} dealt 5 cards each`,
      xUserId: creator.id,
      oUserId: peer.id,
      xName: creator.username,
      oName: peer.username,
      turnId: peer.id,
      winnerId: null,
      winnerName: null,
    };
  }
  if (kind === 'memory' && peer) {
    const emojis = ['🚀', '💎', '🦊', '🌙', '🔥', '⚡'];
    const cards = [...emojis, ...emojis];
    for (let i = cards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return {
      kind: 'memory',
      memCards: cards,
      memMatched: [],
      memFlipped: [],
      memScores: { [creator.id]: 0, [peer.id]: 0 },
      xUserId: creator.id,
      oUserId: peer.id,
      xName: creator.username,
      oName: peer.username,
      turnId: peer.id,
      winnerId: null,
      winnerName: null,
      draw: false,
    };
  }
  if (kind === 'ludo' && peer) {
    return {
      kind: 'ludo',
      ludoPos: { [creator.id]: [0, 0], [peer.id]: [0, 0] },
      ludoDice: null,
      ludoNote: `${peer.username} rolls first!`,
      xUserId: creator.id,
      oUserId: peer.id,
      xName: creator.username,
      oName: peer.username,
      turnId: peer.id,
      winnerId: null,
      winnerName: null,
    };
  }
  if (kind === 'checkers' && peer) {
    // 6x6 board: rows 0..1 = 'b' (peer), rows 4..5 = 'r' (creator)
    const board = Array(36).fill('');
    for (let r = 0; r < 6; r += 1) {
      for (let c = 0; c < 6; c += 1) {
        if ((r + c) % 2 === 1) {
          if (r < 2) board[r * 6 + c] = 'b';
          else if (r > 3) board[r * 6 + c] = 'r';
        }
      }
    }
    return {
      kind: 'checkers',
      checkersBoard: board,
      xUserId: creator.id,
      oUserId: peer.id,
      xName: creator.username,
      oName: peer.username,
      turnId: peer.id,
      winnerId: null,
      winnerName: null,
    };
  }
  if (kind === 'connect4' && peer) {
    return {
      kind: 'connect4',
      c4Board: Array(42).fill(''),
      xUserId: creator.id,
      oUserId: peer.id,
      xName: creator.username,
      oName: peer.username,
      turnId: peer.id,
      winnerId: null,
      winnerName: null,
      draw: false,
    };
  }
  if (kind === 'poll') {
    const cleanQ = (custom?.question || '').trim().slice(0, 140) || 'Quick group vote: which one?';
    const cleanOpts = (custom?.options || [])
      .map(opt => opt.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 4);
    const options = cleanOpts.length >= 2 ? cleanOpts : ['Option A', 'Option B'];
    return {
      kind: 'poll',
      question: cleanQ,
      options,
      votes: {},
    };
  }
  return null;
}

const TTT_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const countBingoLines = (board: number[], calledSet: Set<number>): number => {
  let lines = 0;
  for (let r = 0; r < 5; r += 1) {
    if ([0, 1, 2, 3, 4].every(c => calledSet.has(board[r * 5 + c]))) lines += 1;
  }
  for (let c = 0; c < 5; c += 1) {
    if ([0, 1, 2, 3, 4].every(r => calledSet.has(board[r * 5 + c]))) lines += 1;
  }
  if ([0, 6, 12, 18, 24].every(idx => calledSet.has(board[idx]))) lines += 1;
  if ([4, 8, 12, 16, 20].every(idx => calledSet.has(board[idx]))) lines += 1;
  return lines;
};

export function bjHandValue(hand: Array<{ rank: string; suit: string }>): number {
  let total = 0;
  let aces = 0;
  for (const card of hand) {
    if (card.rank === 'A') {
      total += 11;
      aces += 1;
    } else if (['K', 'Q', 'J'].includes(card.rank)) {
      total += 10;
    } else {
      total += Number(card.rank) || 0;
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

const checkConnect4Win = (board: string[], mark: string): boolean => {
  const rows = 6;
  const cols = 7;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      if (board[idx] !== mark) continue;
      if (c + 3 < cols && board[idx + 1] === mark && board[idx + 2] === mark && board[idx + 3] === mark) return true;
      if (r + 3 < rows && board[(r + 1) * cols + c] === mark && board[(r + 2) * cols + c] === mark && board[(r + 3) * cols + c] === mark) return true;
      if (r + 3 < rows && c + 3 < cols && board[(r + 1) * cols + c + 1] === mark && board[(r + 2) * cols + c + 2] === mark && board[(r + 3) * cols + c + 3] === mark) return true;
      if (r + 3 < rows && c - 3 >= 0 && board[(r + 1) * cols + c - 1] === mark && board[(r + 2) * cols + c - 2] === mark && board[(r + 3) * cols + c - 3] === mark) return true;
    }
  }
  return false;
};

export function applyGameMove(
  state: ChatGameState,
  actor: { id: string; username: string },
  move: {
    cell?: number;
    pick?: string;
    guess?: string;
    optionIndex?: number;
    number?: number;
    guessIndex?: number;
    correct?: boolean;
    bjAction?: 'hit' | 'stand';
    cardIndex?: number;
    unoDraw?: boolean;
    ludoRoll?: boolean;
    tokenIndex?: number;
    fromCell?: number;
    toCell?: number;
    col?: number;
  }
): { next: ChatGameState; error?: string } {
  if (state.kind === 'tictactoe') {
    if (state.winnerId || state.draw) return { next: state, error: 'Game already finished.' };
    if (state.turnId !== actor.id) return { next: state, error: 'Wait for your turn.' };
    const cell = move.cell;
    if (typeof cell !== 'number' || cell < 0 || cell > 8 || !Number.isInteger(cell)) {
      return { next: state, error: 'Invalid square.' };
    }
    const board = [...(state.board || ['', '', '', '', '', '', '', '', ''])];
    if (board[cell]) return { next: state, error: 'Square already taken.' };
    const mark: 'X' | 'O' = actor.id === state.xUserId ? 'X' : 'O';
    board[cell] = mark;
    let winnerId: string | null = null;
    let winnerName: string | null = null;
    for (const [a, b, c] of TTT_LINES) {
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        winnerId = actor.id;
        winnerName = actor.username;
        break;
      }
    }
    const draw = !winnerId && board.every(Boolean);
    const nextTurn = actor.id === state.xUserId ? state.oUserId : state.xUserId;
    return {
      next: { ...state, board, turnId: winnerId || draw ? '' : nextTurn, winnerId, winnerName, draw },
    };
  }

  if (state.kind === 'rps') {
    if (state.revealed) return { next: state, error: 'Round already finished.' };
    const pick = move.pick;
    if (pick !== 'rock' && pick !== 'paper' && pick !== 'scissors') {
      return { next: state, error: 'Pick rock, paper, or scissors.' };
    }
    const picks = { ...(state.rpsPicks || {}) };
    if (!picks[actor.id]) return { next: state, error: 'You are not in this match.' };
    if (picks[actor.id].pick) return { next: state, error: 'You already locked your choice.' };
    picks[actor.id] = { name: actor.username, pick };
    const ids = Object.keys(picks);
    const bothPicked = ids.length === 2 && ids.every(id => Boolean(picks[id]?.pick));
    if (!bothPicked) {
      return { next: { ...state, rpsPicks: picks } };
    }
    const [p1, p2] = ids;
    const a = picks[p1].pick;
    const b = picks[p2].pick;
    let winnerId: string | null = null;
    let winnerName: string | null = null;
    let draw = false;
    if (a === b) {
      draw = true;
    } else if (
      (a === 'rock' && b === 'scissors') ||
      (a === 'paper' && b === 'rock') ||
      (a === 'scissors' && b === 'paper')
    ) {
      winnerId = p1;
      winnerName = picks[p1].name;
    } else {
      winnerId = p2;
      winnerName = picks[p2].name;
    }
    return { next: { ...state, rpsPicks: picks, revealed: true, winnerId, winnerName, draw } };
  }

  if (state.kind === 'dice') {
    const rolls = [...(state.rolls || [])];
    if (rolls.some(r => r.userId === actor.id)) {
      return { next: state, error: 'You already rolled in this round.' };
    }
    const value = Math.floor(Math.random() * 6) + 1;
    rolls.push({ userId: actor.id, username: actor.username, value });
    return { next: { ...state, rolls: rolls.slice(0, 12) } };
  }

  if (state.kind === 'scramble') {
    if (state.winnerId) return { next: state, error: 'Word already solved!' };
    const guess = (move.guess || '').trim().toUpperCase();
    if (!guess) return { next: state, error: 'Enter a word guess.' };
    if (guess === state.answerWord) {
      return { next: { ...state, winnerId: actor.id, winnerName: actor.username } };
    }
    return { next: state, error: 'Not quite — try again!' };
  }

  if (state.kind === 'poll') {
    const idx = move.optionIndex;
    if (typeof idx !== 'number' || !state.options || idx < 0 || idx >= state.options.length) {
      return { next: state, error: 'Invalid option.' };
    }
    const votes = { ...(state.votes || {}) };
    votes[actor.id] = idx;
    return { next: { ...state, votes } };
  }

  if (state.kind === 'bingo') {
    if (state.winnerId || state.draw) return { next: state, error: 'Game already finished.' };
    if (state.turnId !== actor.id) return { next: state, error: 'Wait for your turn.' };
    const num = move.number;
    if (typeof num !== 'number' || !Number.isInteger(num) || num < 1 || num > 25) {
      return { next: state, error: 'Pick a number between 1 and 25.' };
    }
    const called = [...(state.bingoCalled || [])];
    if (called.includes(num)) return { next: state, error: 'Number already called.' };
    called.push(num);
    const calledSet = new Set(called);
    const boards = state.bingoBoards || {};
    const p1 = state.xUserId || '';
    const p2 = state.oUserId || '';
    const lines1 = boards[p1] ? countBingoLines(boards[p1], calledSet) : 0;
    const lines2 = boards[p2] ? countBingoLines(boards[p2], calledSet) : 0;
    const bingoLines = { [p1]: lines1, [p2]: lines2 };

    const p1Won = lines1 >= 5;
    const p2Won = lines2 >= 5;
    let winnerId: string | null = null;
    let winnerName: string | null = null;
    let draw = false;
    if (p1Won && p2Won) {
      draw = true;
    } else if (p1Won) {
      winnerId = p1;
      winnerName = state.xName || 'Player 1';
    } else if (p2Won) {
      winnerId = p2;
      winnerName = state.oName || 'Player 2';
    }
    const nextTurn = actor.id === p1 ? p2 : p1;
    return {
      next: {
        ...state,
        bingoCalled: called,
        bingoLines,
        turnId: winnerId || draw ? '' : nextTurn,
        winnerId,
        winnerName,
        draw,
      },
    };
  }

  if (state.kind === 'twotruths') {
    if (state.revealed) return { next: state, error: 'Already revealed.' };
    if (actor.id !== state.oUserId) return { next: state, error: 'Only the other player can guess the lie.' };
    const idx = move.guessIndex;
    if (typeof idx !== 'number' || idx < 0 || idx > 2) return { next: state, error: 'Pick 1, 2, or 3.' };
    const correct = idx === state.lieIndex;
    return {
      next: {
        ...state,
        guessIndex: idx,
        revealed: true,
        turnId: '',
        winnerId: correct ? actor.id : state.xUserId || null,
        winnerName: correct ? actor.username : state.xName || 'Creator',
      },
    };
  }

  if (state.kind === 'reverseaudio') {
    if (state.revealed) return { next: state, error: 'Round already finished.' };
    const creatorId = state.xUserId;
    const guesserId = state.oUserId;
    if (actor.id !== creatorId && actor.id !== guesserId) {
      return { next: state, error: 'You are not in this game.' };
    }

    if (!state.guessText) {
      if (actor.id !== guesserId) return { next: state, error: 'Only the other player can submit a guess.' };
      const guessText = (move.guess || '').trim().slice(0, 80);
      if (!guessText) return { next: state, error: 'Enter your guess first.' };
      return { next: { ...state, guessText } };
    }

    if (actor.id !== creatorId) return { next: state, error: 'Only the game creator can confirm the guess.' };
    if (typeof move.correct !== 'boolean') return { next: state, error: 'Choose Yes or No.' };
    const winnerId = move.correct ? guesserId || null : creatorId || null;
    const winnerName = move.correct ? state.oName || 'Player 2' : state.xName || 'Creator';
    return {
      next: { ...state, revealed: true, winnerId, winnerName, draw: false },
    };
  }

  if (state.kind === 'blackjack') {
    if (state.revealed) return { next: state, error: 'Hand already settled.' };
    if (state.turnId !== actor.id) return { next: state, error: 'Wait for your turn.' };
    const action = move.bjAction;
    if (action !== 'hit' && action !== 'stand') return { next: state, error: 'Choose Hit or Stand.' };
    const deck = [...(state.bjDeck || [])];
    const hands = { ...(state.bjHands || {}) };
    const stand = { ...(state.bjStand || {}) };
    const p1 = state.xUserId || '';
    const p2 = state.oUserId || '';
    const myHand = [...(hands[actor.id] || [])];

    if (action === 'hit') {
      const card = deck.pop();
      if (card) myHand.push(card);
      hands[actor.id] = myHand;
      if (bjHandValue(myHand) >= 21) {
        stand[actor.id] = true;
      }
    } else {
      stand[actor.id] = true;
    }

    const otherId = actor.id === p1 ? p2 : p1;
    const bothDone = Boolean(stand[p1] && stand[p2]);
    const myBust = bjHandValue(myHand) > 21;

    if (!bothDone && !myBust) {
      return {
        next: {
          ...state,
          bjDeck: deck,
          bjHands: hands,
          bjStand: stand,
          turnId: stand[otherId] ? actor.id : otherId,
        },
      };
    }

    const v1 = bjHandValue(hands[p1] || []);
    const v2 = bjHandValue(hands[p2] || []);
    const s1 = v1 > 21 ? -1 : v1;
    const s2 = v2 > 21 ? -1 : v2;
    let winnerId: string | null = null;
    let winnerName: string | null = null;
    let draw = false;
    if (s1 === s2) {
      draw = true;
    } else if (s1 > s2) {
      winnerId = p1;
      winnerName = state.xName || 'Player 1';
    } else {
      winnerId = p2;
      winnerName = state.oName || 'Player 2';
    }
    return {
      next: {
        ...state,
        bjDeck: deck,
        bjHands: hands,
        bjStand: { [p1]: true, [p2]: true },
        revealed: true,
        turnId: '',
        winnerId,
        winnerName,
        draw,
      },
    };
  }

  if (state.kind === 'uno') {
    if (state.winnerId) return { next: state, error: 'Game finished.' };
    if (state.turnId !== actor.id) return { next: state, error: 'Wait for your turn.' };
    const p1 = state.xUserId || '';
    const p2 = state.oUserId || '';
    const otherId = actor.id === p1 ? p2 : p1;
    const hands = { ...(state.unoHands || {}) };
    const myHand = [...(hands[actor.id] || [])];
    const oppHand = [...(hands[otherId] || [])];
    const top = state.unoTop || { color: 'red' as const, value: '1' };
    const colors: Array<'red' | 'blue' | 'green' | 'yellow'> = ['red', 'blue', 'green', 'yellow'];
    const values = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '+2', 'Skip'];
    const randomCard = () => ({
      color: colors[Math.floor(Math.random() * colors.length)],
      value: values[Math.floor(Math.random() * values.length)],
    });

    if (move.unoDraw) {
      myHand.push(randomCard());
      hands[actor.id] = myHand;
      return {
        next: {
          ...state,
          unoHands: hands,
          unoLastNote: `${actor.username} drew a card`,
          turnId: otherId,
        },
      };
    }

    const idx = move.cardIndex;
    if (typeof idx !== 'number' || idx < 0 || idx >= myHand.length) {
      return { next: state, error: 'Select a valid card.' };
    }
    const card = myHand[idx];
    if (card.color !== top.color && card.value !== top.value) {
      return { next: state, error: 'Card must match color or symbol.' };
    }
    myHand.splice(idx, 1);
    hands[actor.id] = myHand;

    if (myHand.length === 0) {
      return {
        next: {
          ...state,
          unoHands: hands,
          unoTop: card,
          unoLastNote: `${actor.username} played ${card.value} and won!`,
          turnId: '',
          winnerId: actor.id,
          winnerName: actor.username,
        },
      };
    }

    let nextTurn = otherId;
    let note = `${actor.username} played ${card.color} ${card.value}`;
    if (card.value === '+2') {
      oppHand.push(randomCard(), randomCard());
      hands[otherId] = oppHand;
      nextTurn = actor.id;
      note = `${actor.username} hit +2! Opponent draws 2`;
    } else if (card.value === 'Skip') {
      nextTurn = actor.id;
      note = `${actor.username} played Skip! Go again`;
    }

    return {
      next: {
        ...state,
        unoHands: hands,
        unoTop: card,
        unoLastNote: note,
        turnId: nextTurn,
      },
    };
  }

  if (state.kind === 'memory') {
    if (state.winnerId || state.draw) return { next: state, error: 'Game finished.' };
    if (state.turnId !== actor.id) return { next: state, error: 'Wait for your turn.' };
    const cell = move.cell;
    const cards = state.memCards || [];
    if (typeof cell !== 'number' || cell < 0 || cell >= cards.length) {
      return { next: state, error: 'Invalid card.' };
    }
    const matched = new Set(state.memMatched || []);
    if (matched.has(cell)) return { next: state, error: 'Card already matched.' };

    const prevFlipped = state.memFlipped || [];
    // If previous turn left 2 mismatched cards visible, clear them on the new player's first flip
    const activeFlipped = prevFlipped.length >= 2 ? [] : [...prevFlipped];
    if (activeFlipped.includes(cell)) return { next: state, error: 'Pick a second card.' };
    activeFlipped.push(cell);

    if (activeFlipped.length === 1) {
      return { next: { ...state, memFlipped: activeFlipped } };
    }

    const [a, b] = activeFlipped;
    const scores = { ...(state.memScores || {}) };
    const p1 = state.xUserId || '';
    const p2 = state.oUserId || '';
    const otherId = actor.id === p1 ? p2 : p1;

    if (cards[a] === cards[b]) {
      matched.add(a);
      matched.add(b);
      scores[actor.id] = (scores[actor.id] || 0) + 1;
      const nextMatched = [...matched];
      if (nextMatched.length >= cards.length) {
        const s1 = scores[p1] || 0;
        const s2 = scores[p2] || 0;
        const draw = s1 === s2;
        const winnerId = draw ? null : s1 > s2 ? p1 : p2;
        const winnerName = draw ? null : s1 > s2 ? state.xName || 'Player 1' : state.oName || 'Player 2';
        return {
          next: {
            ...state,
            memMatched: nextMatched,
            memFlipped: [],
            memScores: scores,
            turnId: '',
            winnerId,
            winnerName,
            draw,
          },
        };
      }
      return {
        next: {
          ...state,
          memMatched: nextMatched,
          memFlipped: [],
          memScores: scores,
          turnId: actor.id,
        },
      };
    }

    return {
      next: {
        ...state,
        memFlipped: [a, b],
        memScores: scores,
        turnId: otherId,
      },
    };
  }

  if (state.kind === 'ludo') {
    if (state.winnerId) return { next: state, error: 'Race finished.' };
    if (state.turnId !== actor.id) return { next: state, error: 'Wait for your turn.' };
    const p1 = state.xUserId || '';
    const p2 = state.oUserId || '';
    const otherId = actor.id === p1 ? p2 : p1;
    const pos: Record<string, [number, number]> = {
      [p1]: [...(state.ludoPos?.[p1] || [0, 0])] as [number, number],
      [p2]: [...(state.ludoPos?.[p2] || [0, 0])] as [number, number],
    };

    const moveToken = (roll: number, tokenIdx: number) => {
      const mine = pos[actor.id];
      const targetPos = mine[tokenIdx] + roll;
      if (targetPos > 16) return { error: 'Need exact roll to finish!' };
      mine[tokenIdx] = targetPos;
      let note = `${actor.username} rolled ${roll} → token #${tokenIdx + 1} at ${targetPos === 16 ? 'HOME!' : targetPos}`;
      const safeSpots = new Set([1, 5, 9, 13, 16]);
      if (targetPos > 0 && targetPos < 16 && !safeSpots.has(targetPos)) {
        const opp = pos[otherId];
        for (let i = 0; i < 2; i += 1) {
          if (opp[i] === targetPos) {
            opp[i] = 0;
            note = `${actor.username} rolled ${roll} and captured ${actor.id === p1 ? state.oName : state.xName}'s token!`;
          }
        }
      }
      const won = mine[0] === 16 && mine[1] === 16;
      const nextTurn = won ? '' : roll === 6 ? actor.id : otherId;
      if (!won && roll === 6) note += ' (Bonus roll!)';
      return {
        next: {
          ...state,
          ludoPos: pos,
          ludoDice: null,
          ludoNote: note,
          turnId: nextTurn,
          winnerId: won ? actor.id : null,
          winnerName: won ? actor.username : null,
        },
      };
    };

    if (move.ludoRoll) {
      if (state.ludoDice !== null && state.ludoDice !== undefined) {
        return { next: state, error: 'Pick a token to move.' };
      }
      const roll = Math.floor(Math.random() * 6) + 1;
      const mine = pos[actor.id];
      const canMove0 = mine[0] + roll <= 16;
      const canMove1 = mine[1] + roll <= 16;
      if (!canMove0 && !canMove1) {
        return {
          next: {
            ...state,
            ludoDice: null,
            ludoNote: `${actor.username} rolled ${roll} — no move available`,
            turnId: otherId,
          },
        };
      }
      if (canMove0 && !canMove1) return moveToken(roll, 0) as { next: ChatGameState; error?: string };
      if (!canMove0 && canMove1) return moveToken(roll, 1) as { next: ChatGameState; error?: string };
      return {
        next: {
          ...state,
          ludoDice: roll,
          ludoNote: `${actor.username} rolled ${roll} — tap token 1 or 2`,
        },
      };
    }

    if (typeof move.tokenIndex === 'number' && (move.tokenIndex === 0 || move.tokenIndex === 1)) {
      const roll = state.ludoDice;
      if (!roll) return { next: state, error: 'Roll the dice first.' };
      const res = moveToken(roll, move.tokenIndex);
      if ('error' in res && res.error) return { next: state, error: res.error };
      return res as { next: ChatGameState };
    }
    return { next: state, error: 'Invalid Ludo action.' };
  }

  if (state.kind === 'checkers') {
    if (state.winnerId) return { next: state, error: 'Game finished.' };
    if (state.turnId !== actor.id) return { next: state, error: 'Wait for your turn.' };
    const from = move.fromCell;
    const to = move.toCell;
    if (
      typeof from !== 'number' ||
      typeof to !== 'number' ||
      from < 0 ||
      from > 35 ||
      to < 0 ||
      to > 35
    ) {
      return { next: state, error: 'Invalid square.' };
    }
    const board = [...(state.checkersBoard || [])];
    const isCreator = actor.id === state.xUserId;
    const piece = board[from];
    if (!piece || (isCreator ? piece.toLowerCase() !== 'r' : piece.toLowerCase() !== 'b')) {
      return { next: state, error: 'Select your own piece.' };
    }
    if (board[to]) return { next: state, error: 'Destination is occupied.' };
    const fr = Math.floor(from / 6);
    const fc = from % 6;
    const tr = Math.floor(to / 6);
    const tc = to % 6;
    const dr = tr - fr;
    const dc = tc - fc;
    const isKing = piece === 'R' || piece === 'B';
    if (!isKing && ((isCreator && dr >= 0) || (!isCreator && dr <= 0))) {
      return { next: state, error: 'Pieces move forward unless Kinged.' };
    }

    let captured = false;
    if (Math.abs(dr) === 1 && Math.abs(dc) === 1) {
      // Simple step
    } else if (Math.abs(dr) === 2 && Math.abs(dc) === 2) {
      const mr = (fr + tr) / 2;
      const mc = (fc + tc) / 2;
      const mid = board[mr * 6 + mc];
      if (!mid || (isCreator ? mid.toLowerCase() === 'r' : mid.toLowerCase() === 'b')) {
        return { next: state, error: 'Must jump an opponent piece.' };
      }
      board[mr * 6 + mc] = '';
      captured = true;
    } else {
      return { next: state, error: 'Move diagonally 1 square or jump 2.' };
    }

    board[from] = '';
    const promote = (isCreator && tr === 0) || (!isCreator && tr === 5);
    board[to] = promote ? (isCreator ? 'R' : 'B') : piece;

    const oppHasPieces = board.some(c => c && (isCreator ? c.toLowerCase() === 'b' : c.toLowerCase() === 'r'));
    const otherId = isCreator ? state.oUserId || '' : state.xUserId || '';
    return {
      next: {
        ...state,
        checkersBoard: board,
        turnId: oppHasPieces ? otherId : '',
        winnerId: oppHasPieces ? null : actor.id,
        winnerName: oppHasPieces ? null : actor.username,
        ...(captured ? {} : {}),
      },
    };
  }

  if (state.kind === 'connect4') {
    if (state.winnerId || state.draw) return { next: state, error: 'Game finished.' };
    if (state.turnId !== actor.id) return { next: state, error: 'Wait for your turn.' };
    const col = move.col;
    if (typeof col !== 'number' || col < 0 || col > 6 || !Number.isInteger(col)) {
      return { next: state, error: 'Invalid column.' };
    }
    const board = [...(state.c4Board || Array(42).fill(''))];
    let targetRow = -1;
    for (let r = 5; r >= 0; r -= 1) {
      if (!board[r * 7 + col]) {
        targetRow = r;
        break;
      }
    }
    if (targetRow === -1) return { next: state, error: 'Column is full.' };
    const mark = actor.id === state.xUserId ? 'R' : 'Y';
    board[targetRow * 7 + col] = mark;
    const won = checkConnect4Win(board, mark);
    const draw = !won && board.every(Boolean);
    const otherId = actor.id === state.xUserId ? state.oUserId || '' : state.xUserId || '';
    return {
      next: {
        ...state,
        c4Board: board,
        turnId: won || draw ? '' : otherId,
        winnerId: won ? actor.id : null,
        winnerName: won ? actor.username : null,
        draw,
      },
    };
  }

  return { next: state, error: 'Unsupported game action.' };
}

export function isGameFinished(game?: ChatGameState | null): boolean {
  if (!game || !game.kind) return true;
  if (game.kind === 'dice' || game.kind === 'coin') return true;
  if (game.kind === 'tictactoe' || game.kind === 'bingo' || game.kind === 'memory' || game.kind === 'connect4') {
    return Boolean(game.winnerId || game.draw);
  }
  if (game.kind === 'rps' || game.kind === 'twotruths' || game.kind === 'blackjack' || game.kind === 'reverseaudio') {
    return Boolean(game.revealed);
  }
  if (game.kind === 'scramble' || game.kind === 'uno' || game.kind === 'ludo' || game.kind === 'checkers') {
    return Boolean(game.winnerId);
  }
  return false;
}

export function sanitizeGameForClient(state?: ChatGameState | null): ChatGameState | undefined {
  if (!state || !state.kind) return undefined;
  if (state.kind === 'rps' && !state.revealed && state.rpsPicks) {
    const masked: Record<string, { name: string; pick: 'rock' | 'paper' | 'scissors' | '' }> = {};
    for (const [uid, entry] of Object.entries(state.rpsPicks)) {
      masked[uid] = { name: entry.name, pick: entry.pick ? 'rock' : '' }; // hide actual choice until both pick!
    }
    return { ...state, rpsPicks: masked };
  }
  if (state.kind === 'scramble' && !state.winnerId) {
    const rest = { ...state };
    delete rest.answerWord;
    return rest;
  }
  if (state.kind === 'twotruths' && !state.revealed) {
    const rest = { ...state };
    delete rest.lieIndex;
    return rest;
  }
  if (state.kind === 'blackjack') {
    const rest = { ...state };
    delete rest.bjDeck;
    return rest;
  }
  return state;
}
