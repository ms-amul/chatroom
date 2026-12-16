'use client';

import { useState } from 'react';
import {
  Brain,
  CircleDot,
  Coins,
  Crown,
  Dices,
  Gamepad2,
  Grid3x3,
  Hand,
  Hash,
  Layers,
  MessageSquareQuote,
  Spade,
  Sparkles,
  Vote,
  X,
} from 'lucide-react';
import type { ChatGameKind } from '@/lib/games';

interface GamePickerModalProps {
  mode: 'dm' | 'room';
  onStartGame: (
    kind: ChatGameKind,
    custom?: { question?: string; options?: string[]; statements?: string[]; lieIndex?: number }
  ) => void;
  onClose: () => void;
}

export default function GamePickerModal({ mode, onStartGame, onClose }: GamePickerModalProps) {
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);

  const [truthsOpen, setTruthsOpen] = useState(false);
  const [statements, setStatements] = useState(['', '', '']);
  const [lieIndex, setLieIndex] = useState<number>(2);

  const dmGames: Array<{ kind: ChatGameKind; label: string; desc: string; Icon: typeof Grid3x3 }> = [
    { kind: 'tictactoe', label: 'Tic-Tac-Toe', desc: 'Classic 3×3 duel', Icon: Grid3x3 },
    { kind: 'bingo', label: 'Bingo 5×5', desc: 'Call 1–25, first to 5 lines', Icon: Hash },
    { kind: 'blackjack', label: 'Blackjack', desc: 'Head-to-head ♠️♥️♣️♦️ 21', Icon: Spade },
    { kind: 'uno', label: 'Uno Lite', desc: 'Match color/symbol +2 & Skip', Icon: Layers },
    { kind: 'ludo', label: 'Quick Ludo', desc: 'Dice race & captures', Icon: Dices },
    { kind: 'checkers', label: 'Checkers', desc: '6×6 jumps & Kings', Icon: Crown },
    { kind: 'connect4', label: 'Connect 4', desc: 'Drop discs, 4 in a row', Icon: CircleDot },
    { kind: 'memory', label: 'Memory Match', desc: 'Flip 2 cards per turn', Icon: Brain },
    { kind: 'twotruths', label: '2 Truths 1 Lie', desc: 'Write 3, spot the lie', Icon: MessageSquareQuote },
    { kind: 'rps', label: 'Rock Paper Scissors', desc: 'Secret picks & reveal', Icon: Hand },
    { kind: 'dice', label: 'Roll a Die', desc: 'Animated 1–6 roll', Icon: Dices },
    { kind: 'coin', label: 'Coin Flip', desc: 'Animated 3D coin toss', Icon: Coins },
  ];

  const roomGames: Array<{ kind: ChatGameKind; label: string; desc: string; Icon: typeof Grid3x3 }> = [
    { kind: 'scramble', label: 'Word Scramble', desc: 'First member to unscramble wins', Icon: Sparkles },
    { kind: 'dice', label: 'Roll a Die', desc: 'Group 1–6 dice roll-off', Icon: Dices },
    { kind: 'poll', label: 'Quick Group Poll', desc: 'Create a 2–4 option live vote', Icon: Vote },
  ];

  const items = mode === 'dm' ? dmGames : roomGames;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-picker-title"
        className="ios-glass-panel max-h-[86dvh] w-full overflow-y-auto rounded-t-3xl border border-[var(--gz-border)] bg-[var(--gz-surface)] p-4 sm:max-w-lg sm:rounded-3xl sm:p-5"
      >
        <header className="mb-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="gz-accent-soft grid h-9 w-9 place-items-center rounded-xl border">
              <Gamepad2 className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--gz-accent-3)]">
                {mode === 'dm' ? 'Personal chat arcade' : 'Room group games'}
              </p>
              <h2 id="game-picker-title" className="text-sm font-semibold text-[var(--foreground)]">
                {truthsOpen ? 'Two Truths & a Lie' : pollOpen ? 'Create group poll' : 'Start a live game'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close games"
            className="rounded-xl border border-[var(--gz-border)] p-2 text-[var(--gz-muted)] hover:bg-[var(--gz-surface-2)] hover:text-[var(--foreground)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {!pollOpen && !truthsOpen ? (
          <div className={mode === 'dm' ? 'grid grid-cols-2 gap-2' : 'grid gap-2'}>
            {items.map(({ kind, label, desc, Icon }) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  if (kind === 'poll') {
                    setPollOpen(true);
                    return;
                  }
                  if (kind === 'twotruths') {
                    setTruthsOpen(true);
                    return;
                  }
                  onStartGame(kind);
                }}
                className="game-picker-tile flex items-center gap-2.5 rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 py-2.5 text-left transition-colors hover:border-[var(--gz-accent-border)] hover:bg-[var(--gz-accent-soft)]"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--gz-accent-3)]">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-[var(--foreground)]">{label}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-[var(--gz-muted)]">{desc}</span>
                </span>
              </button>
            ))}
          </div>
        ) : truthsOpen ? (
          <form
            onSubmit={event => {
              event.preventDefault();
              onStartGame('twotruths', {
                statements: statements.map(s => s.trim()),
                lieIndex,
              });
            }}
            className="space-y-2.5"
          >
            <p className="text-[11px] text-[var(--gz-muted)]">Write 3 statements and tap which one is the lie:</p>
            {[0, 1, 2].map(idx => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  required
                  maxLength={120}
                  value={statements[idx]}
                  onChange={e =>
                    setStatements(curr => curr.map((item, i) => (i === idx ? e.target.value : item)))
                  }
                  placeholder={`Statement ${idx + 1}`}
                  className="gz-accent-ring h-9 flex-1 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 text-xs text-[var(--foreground)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setLieIndex(idx)}
                  className={`h-9 shrink-0 rounded-xl border px-2.5 text-[10px] font-semibold transition-colors ${
                    lieIndex === idx
                      ? 'border-rose-500/60 bg-rose-500/20 text-rose-400'
                      : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)]'
                  }`}
                >
                  {lieIndex === idx ? 'Lie' : 'Truth'}
                </button>
              </div>
            ))}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTruthsOpen(false)}
                className="rounded-xl border border-[var(--gz-border)] px-3 py-2 text-xs text-[var(--gz-muted)] hover:text-[var(--foreground)]"
              >
                Back
              </button>
              <button type="submit" className="ios-send-btn rounded-xl px-4 py-2 text-xs font-semibold text-white">
                Send game
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={event => {
              event.preventDefault();
              onStartGame('poll', {
                question: pollQuestion.trim() || 'Which one do you prefer?',
                options: pollOptions.map(o => o.trim()).filter(Boolean),
              });
            }}
            className="space-y-3"
          >
            <label className="block">
              <span className="mb-1 block text-[11px] text-[var(--gz-muted)]">Poll question</span>
              <input
                required
                maxLength={140}
                value={pollQuestion}
                onChange={event => setPollQuestion(event.target.value)}
                placeholder="Pizza or Tacos tonight?"
                className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 text-xs text-[var(--foreground)] outline-none"
              />
            </label>
            <div className="space-y-2">
              <span className="block text-[11px] text-[var(--gz-muted)]">Options (2–4)</span>
              {pollOptions.map((opt, idx) => (
                <input
                  key={idx}
                  required={idx < 2}
                  maxLength={60}
                  value={opt}
                  onChange={event =>
                    setPollOptions(curr => curr.map((item, i) => (i === idx ? event.target.value : item)))
                  }
                  placeholder={`Option ${idx + 1}`}
                  className="gz-accent-ring h-9 w-full rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 text-xs text-[var(--foreground)] outline-none"
                />
              ))}
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setPollOptions(curr => [...curr, ''])}
                  className="text-[11px] font-medium text-[var(--gz-accent-3)] hover:underline"
                >
                  + Add option
                </button>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPollOpen(false)}
                className="rounded-xl border border-[var(--gz-border)] px-3 py-2 text-xs text-[var(--gz-muted)] hover:text-[var(--foreground)]"
              >
                Back
              </button>
              <button type="submit" className="ios-send-btn rounded-xl px-4 py-2 text-xs font-semibold text-white">
                Send poll
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
