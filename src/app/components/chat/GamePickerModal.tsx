'use client';

import '@/app/styles/games.css';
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

type GameOption = { kind: ChatGameKind; label: string; desc: string; Icon: typeof Grid3x3 };

const DM_SECTIONS: ReadonlyArray<{ title: string; items: GameOption[] }> = [
  {
    title: 'Quick Duels',
    items: [
      { kind: 'tictactoe', label: 'Tic-Tac-Toe', desc: 'Classic 3×3', Icon: Grid3x3 },
      { kind: 'rps', label: 'Rock Paper Scissors', desc: 'Secret reveal', Icon: Hand },
      { kind: 'dice', label: 'Roll a Die', desc: 'Animated 1–6', Icon: Dices },
      { kind: 'coin', label: 'Coin Flip', desc: '3D coin toss', Icon: Coins },
    ],
  },
  {
    title: 'Card & Party',
    items: [
      { kind: 'blackjack', label: 'Blackjack 21', desc: 'Head-to-head ♠️', Icon: Spade },
      { kind: 'uno', label: 'Uno Lite', desc: '+2 & Skip chaos', Icon: Layers },
      { kind: 'twotruths', label: '2 Truths 1 Lie', desc: 'Spot the bluff', Icon: MessageSquareQuote },
      { kind: 'bingo', label: 'Bingo 5×5', desc: 'First to 5 lines', Icon: Hash },
    ],
  },
  {
    title: 'Board Arcade',
    items: [
      { kind: 'ludo', label: 'Quick Ludo', desc: 'Dice & captures', Icon: Dices },
      { kind: 'checkers', label: 'Checkers 6×6', desc: 'Jumps & Kings', Icon: Crown },
      { kind: 'connect4', label: 'Connect 4', desc: 'Drop 4 in a row', Icon: CircleDot },
      { kind: 'memory', label: 'Memory Match', desc: 'Flip 2 per turn', Icon: Brain },
    ],
  },
];

export default function GamePickerModal({ mode, onStartGame, onClose }: GamePickerModalProps) {
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);

  const [truthsOpen, setTruthsOpen] = useState(false);
  const [statements, setStatements] = useState(['', '', '']);
  const [lieIndex, setLieIndex] = useState<number>(2);

  const roomGames: GameOption[] = [
    { kind: 'scramble', label: 'Word Scramble', desc: 'First member to unscramble wins', Icon: Sparkles },
    { kind: 'dice', label: 'Roll a Die', desc: 'Group 1–6 dice roll-off', Icon: Dices },
    { kind: 'poll', label: 'Quick Group Poll', desc: 'Create a 2–4 option live vote', Icon: Vote },
  ];

  const renderTile = ({ kind, label, desc, Icon }: GameOption) => (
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
      className="game-picker-tile group touch-manipulation flex items-center gap-3 rounded-[10px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3.5 py-3 text-left transition-colors hover:border-[var(--gz-accent-border)] hover:bg-[var(--gz-accent-soft)]"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--gz-accent-3)] transition-colors group-hover:border-[var(--gz-accent-border)] group-hover:bg-[var(--gz-accent-soft-2)]">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold text-[var(--foreground)]">{label}</span>
        <span className="mt-0.5 block truncate text-[10px] text-[var(--gz-muted)]">{desc}</span>
      </span>
    </button>
  );

  return (
    <div
      className="profile-overlay fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-picker-title"
        className="profile-panel ios-glass-panel max-h-[86dvh] w-full overflow-y-auto rounded-t-[16px] sm:max-w-lg sm:rounded-[14px]"
      >
        <header className="ios-glass-panel-header sticky top-0 z-10 flex items-center justify-between gap-3 bg-[var(--surface-primary)] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="gz-accent-soft grid h-10 w-10 place-items-center rounded-[10px] border">
              <Gamepad2 className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-text)]">
                {mode === 'dm' ? 'Personal chat arcade' : 'Room group games'}
              </p>
              <h2 id="game-picker-title" className="text-sm font-semibold text-[var(--text-primary)]">
                {truthsOpen ? 'Two Truths & a Lie' : pollOpen ? 'Create group poll' : 'Pick a live game'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close games"
            className="rounded-xl border border-[var(--glass-border)] p-2 text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="p-5 sm:p-6">

        {!pollOpen && !truthsOpen ? (
          mode === 'dm' ? (
            <div className="space-y-4">
              {DM_SECTIONS.map(section => (
                <div key={section.title}>
                  <p className="mb-2 px-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--gz-muted)]">
                    {section.title}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {section.items.map(renderTile)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-2.5">{roomGames.map(renderTile)}</div>
          )
        ) : truthsOpen ? (
          <form
            onSubmit={event => {
              event.preventDefault();
              onStartGame('twotruths', {
                statements: statements.map(s => s.trim()),
                lieIndex,
              });
            }}
            className="space-y-3"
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
                  className="gz-accent-ring h-10 flex-1 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3 text-xs text-[var(--foreground)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setLieIndex(idx)}
                  className={`h-10 shrink-0 rounded-xl border px-3 text-[10px] font-semibold transition-colors ${
                    lieIndex === idx
                      ? 'border-[var(--danger)]/55 bg-[var(--danger)]/15 text-[var(--danger)]'
                      : 'border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                  }`}
                >
                  {lieIndex === idx ? 'Lie' : 'Truth'}
                </button>
              </div>
            ))}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTruthsOpen(false)}
                className="rounded-xl border border-[var(--gz-border)] px-3.5 py-2 text-xs text-[var(--gz-muted)] hover:text-[var(--foreground)]"
              >
                Back
              </button>
              <button type="submit" className="ios-send-btn rounded-xl px-4 py-2 text-xs font-semibold">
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
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPollOpen(false)}
                className="rounded-xl border border-[var(--gz-border)] px-3.5 py-2 text-xs text-[var(--gz-muted)] hover:text-[var(--foreground)]"
              >
                Back
              </button>
              <button type="submit" className="ios-send-btn rounded-xl px-4 py-2 text-xs font-semibold">
                Send poll
              </button>
            </div>
          </form>
        )}
        </div>
      </section>
    </div>
  );
}
