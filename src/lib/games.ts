export type DmGameKind = 'tictactoe' | 'rps' | 'dice' | 'coin';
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
  custom?: { question?: string; options?: string[] }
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

export function applyGameMove(
  state: ChatGameState,
  actor: { id: string; username: string },
  move: { cell?: number; pick?: string; guess?: string; optionIndex?: number }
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

  return { next: state, error: 'Unsupported game action.' };
}

export function isGameFinished(game?: ChatGameState | null): boolean {
  if (!game || !game.kind) return true;
  if (game.kind === 'dice' || game.kind === 'coin') return true;
  if (game.kind === 'tictactoe') return Boolean(game.winnerId || game.draw);
  if (game.kind === 'rps') return Boolean(game.revealed);
  if (game.kind === 'scramble') return Boolean(game.winnerId);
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
  return state;
}
