'use client';

import { useState } from 'react';
import { Coins, Dices, Gamepad2, Grid3x3, Hand, HelpCircle, Sparkles, Vote, X } from 'lucide-react';
import type { ChatGameKind } from '@/lib/games';

interface GamePickerModalProps {
  mode: 'dm' | 'room';
  onStartGame: (kind: ChatGameKind, custom?: { question?: string; options?: string[] }) => void;
  onClose: () => void;
}

export default function GamePickerModal({ mode, onStartGame, onClose }: GamePickerModalProps) {
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);

  const dmGames: Array<{ kind: ChatGameKind; label: string; desc: string; Icon: typeof Grid3x3 }> = [
    { kind: 'tictactoe', label: 'Tic-Tac-Toe', desc: 'Classic 3×3 duel in chat', Icon: Grid3x3 },
    { kind: 'rps', label: 'Rock Paper Scissors', desc: 'Secret picks, simultaneous reveal', Icon: Hand },
    { kind: 'dice', label: 'Roll a Die', desc: 'Instant 1–6 roll & compare', Icon: Dices },
    { kind: 'coin', label: 'Coin Flip', desc: 'Quick Heads or Tails', Icon: Coins },
  ];

  const roomGames: Array<{ kind: ChatGameKind; label: string; desc: string; Icon: typeof Grid3x3 }> = [
    { kind: 'scramble', label: 'Word Scramble', desc: 'First member to unscramble wins', Icon: Sparkles },
    { kind: 'trivia', label: 'Quick Trivia', desc: '4-choice group brain teaser', Icon: HelpCircle },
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
        className="w-full rounded-t-3xl border border-white/[0.1] bg-[#101317] p-5 shadow-[0_28px_90px_rgba(0,0,0,0.6)] sm:max-w-md sm:rounded-3xl"
      >
        <header className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-amber-300/25 bg-amber-300/10 text-[#efa64b]">
              <Gamepad2 className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c8874e]">
                {mode === 'dm' ? 'Personal chat games' : 'Room group games'}
              </p>
              <h2 id="game-picker-title" className="text-sm font-semibold text-[#f0e9df]">
                Start a lightweight game
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close games"
            className="rounded-xl border border-white/[0.08] p-2 text-[#aaa39a] hover:bg-white/[0.05] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {!pollOpen ? (
          <div className="grid gap-2">
            {items.map(({ kind, label, desc, Icon }) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  if (kind === 'poll') {
                    setPollOpen(true);
                    return;
                  }
                  onStartGame(kind);
                }}
                className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#161a20] px-3.5 py-3 text-left transition-colors hover:border-amber-300/35 hover:bg-amber-300/[0.06]"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-[#efa64b]">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[#f0e9df]">{label}</span>
                  <span className="mt-0.5 block text-[10px] text-[#8b867f]">{desc}</span>
                </span>
              </button>
            ))}
          </div>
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
              <span className="mb-1 block text-[11px] text-[#c5bfb7]">Poll question</span>
              <input
                required
                maxLength={140}
                value={pollQuestion}
                onChange={event => setPollQuestion(event.target.value)}
                placeholder="Pizza or Tacos tonight?"
                className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#171b20] px-3 text-xs text-[#eee9e2] outline-none focus:border-amber-300/50"
              />
            </label>
            <div className="space-y-2">
              <span className="block text-[11px] text-[#c5bfb7]">Options (2–4)</span>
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
                  className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#171b20] px-3 text-xs text-[#eee9e2] outline-none focus:border-amber-300/50"
                />
              ))}
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setPollOptions(curr => [...curr, ''])}
                  className="text-[11px] font-medium text-[#efa64b] hover:underline"
                >
                  + Add option
                </button>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPollOpen(false)}
                className="h-9 rounded-xl border border-white/[0.08] px-3.5 text-xs text-[#b8b1a7]"
              >
                Back
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 px-4 text-xs font-semibold text-[#28180d]"
              >
                Post poll
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
