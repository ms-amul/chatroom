'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Coins, Dices, Grid3x3, Hand, Send, Sparkles, Trophy, Vote } from 'lucide-react';
import { isGameFinished, type ChatGameState } from '@/lib/games';

interface GameCardProps {
  messageId: string;
  senderId: string;
  inRoom?: boolean;
  game: ChatGameState;
  currentUserId: string;
  onMove: (messageId: string, move: Record<string, unknown>) => Promise<void> | void;
  onAutoDelete?: (messageId: string) => void;
}

const DIE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export default function GameCard({
  messageId,
  senderId,
  inRoom = false,
  game,
  currentUserId,
  onMove,
  onAutoDelete,
}: GameCardProps) {
  const [guessDraft, setGuessDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const autoDeleteTriggeredRef = useRef(false);
  const finished = isGameFinished(game);

  useEffect(() => {
    if (!finished || !onAutoDelete || autoDeleteTriggeredRef.current) return;
    const isViewerNotSender = senderId !== currentUserId;
    // In DMs, delete once the recipient has seen the finished/instant game; in rooms, delete after 10s.
    if (!inRoom && !isViewerNotSender) return;
    const delayMs = inRoom ? 10_000 : 7_000;
    const timer = window.setTimeout(() => {
      if (!autoDeleteTriggeredRef.current) {
        autoDeleteTriggeredRef.current = true;
        onAutoDelete(messageId);
      }
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [currentUserId, finished, inRoom, messageId, onAutoDelete, senderId]);

  const sendMove = async (move: Record<string, unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await onMove(messageId, move);
    } finally {
      setBusy(false);
    }
  };

  if (game.kind === 'dice') {
    const rolls = game.rolls || [];
    const alreadyRolled = rolls.some(r => r.userId === currentUserId);
    return (
      <div className="game-card-surface mt-1 min-w-[210px] rounded-2xl border border-indigo-400/25 bg-black/25 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="game-card-title inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-200">
            <Dices className="h-3.5 w-3.5 text-[#f5b55e]" />
            Roll a Die
          </span>
          {!alreadyRolled && (
            <button
              type="button"
              disabled={busy}
              onClick={event => {
                event.stopPropagation();
                void sendMove({});
              }}
              className="rounded-lg bg-indigo-500/20 px-2 py-1 text-[10px] font-semibold text-amber-500 hover:bg-indigo-500/30 disabled:opacity-50"
            >
              Roll too
            </button>
          )}
        </div>
        <div className="mt-2 space-y-1.5">
          {rolls.map(roll => (
            <div key={roll.userId} className="game-card-row flex items-center justify-between rounded-xl border border-transparent bg-white/[0.04] px-2.5 py-1.5 text-xs">
              <span className="truncate text-[#e7e1d9]">{roll.username}</span>
              <span className="flex items-center gap-1.5 font-bold text-sky-300">
                <span className="text-lg leading-none">{DIE_FACES[roll.value - 1] || '🎲'}</span>
                <span className="tabular-nums">{roll.value}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (game.kind === 'coin') {
    return (
      <div className="game-card-surface mt-1 inline-flex min-w-[190px] items-center gap-3 rounded-2xl border border-indigo-400/25 bg-black/25 px-3.5 py-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-indigo-400/40 bg-indigo-500/20 text-sky-300">
          <Coins className="h-4 w-4" />
        </span>
        <div>
          <p className="text-xs font-bold text-[#f0e9df]">{game.coinResult || 'Heads'}!</p>
          <p className="text-[10px] text-[#8b867f]">Flipped by {game.flippedBy}</p>
        </div>
      </div>
    );
  }

  if (game.kind === 'tictactoe') {
    const board = game.board || ['', '', '', '', '', '', '', '', ''];
    const myTurn = !game.winnerId && !game.draw && game.turnId === currentUserId;
    const statusLabel = game.winnerId
      ? `${game.winnerName} wins!`
      : game.draw
        ? 'Draw game!'
        : myTurn
          ? 'Your turn'
          : `Waiting for ${game.turnId === game.xUserId ? game.xName : game.oName}`;

    return (
      <div className="game-card-surface mt-1 w-[216px] rounded-2xl border border-indigo-400/25 bg-black/25 p-3">
        <div className="mb-2 flex items-center justify-between text-[10px]">
          <span className="game-card-title inline-flex items-center gap-1 font-semibold text-sky-200">
            <Grid3x3 className="h-3.5 w-3.5 text-[#f5b55e]" />
            Tic-Tac-Toe
          </span>
          <span className={game.winnerId ? 'font-semibold text-emerald-500' : myTurn ? 'font-semibold text-sky-300' : 'text-[#8b867f]'}>
            {statusLabel}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {board.map((cell, idx) => (
            <button
              key={idx}
              type="button"
              data-empty={!cell}
              disabled={busy || Boolean(cell) || !myTurn}
              onClick={event => {
                event.stopPropagation();
                void sendMove({ cell: idx });
              }}
              className={`game-ttt-cell grid h-14 place-items-center rounded-xl border text-lg font-bold transition-colors ${
                cell === 'X'
                  ? 'border-sky-400/45 bg-sky-500/15 text-sky-400'
                  : cell === 'O'
                    ? 'border-rose-400/45 bg-rose-500/15 text-rose-400'
                    : myTurn
                      ? 'border-white/15 bg-white/[0.05] hover:border-indigo-400/45 hover:bg-indigo-500/10'
                      : 'border-white/[0.08] bg-white/[0.02] opacity-70'
              }`}
            >
              {cell}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (game.kind === 'rps') {
    const picks = game.rpsPicks || {};
    const myPick = picks[currentUserId]?.pick || '';
    const emojiMap: Record<string, string> = { rock: '🪨', paper: '📄', scissors: '✂️' };
    return (
      <div className="game-card-surface mt-1 w-[236px] rounded-2xl border border-indigo-400/25 bg-black/25 p-3">
        <div className="mb-2 flex items-center justify-between text-[10px]">
          <span className="game-card-title inline-flex items-center gap-1 font-semibold text-sky-200">
            <Hand className="h-3.5 w-3.5 text-[#f5b55e]" />
            Rock Paper Scissors
          </span>
          {game.revealed && (
            <span className="font-semibold text-emerald-500">{game.draw ? 'Draw!' : `${game.winnerName} wins!`}</span>
          )}
        </div>
        {!game.revealed && !myPick && picks[currentUserId] ? (
          <div className="grid grid-cols-3 gap-1.5">
            {(['rock', 'paper', 'scissors'] as const).map(opt => (
              <button
                key={opt}
                type="button"
                disabled={busy}
                onClick={event => {
                  event.stopPropagation();
                  void sendMove({ pick: opt });
                }}
                className="game-card-row flex flex-col items-center gap-0.5 rounded-xl border border-white/15 bg-white/[0.05] py-2 text-[10px] font-medium capitalize text-[#eee9e2] hover:border-indigo-400/45 hover:bg-indigo-500/10"
              >
                <span className="text-base">{emojiMap[opt]}</span>
                {opt}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-1.5">
            {Object.entries(picks).map(([uid, entry]) => (
              <div key={uid} className="game-card-row flex items-center justify-between rounded-xl border border-transparent bg-white/[0.04] px-2.5 py-1.5 text-xs">
                <span className="truncate text-[#e7e1d9]">{entry.name}</span>
                <span className="font-semibold text-[#e7e1d9]">
                  {game.revealed ? `${emojiMap[entry.pick] || ''} ${entry.pick}` : entry.pick ? 'Locked ✓' : 'Choosing…'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (game.kind === 'scramble') {
    return (
      <div className="game-card-surface mt-1 w-[250px] rounded-2xl border border-indigo-400/25 bg-black/25 p-3">
        <div className="flex items-center justify-between text-[10px]">
          <span className="game-card-title inline-flex items-center gap-1 font-semibold text-sky-200">
            <Sparkles className="h-3.5 w-3.5 text-[#f5b55e]" />
            Word Scramble
          </span>
          {game.winnerId && (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
              <Trophy className="h-3 w-3" /> {game.winnerName}
            </span>
          )}
        </div>
        <p className="mt-2 text-center font-mono text-base font-bold tracking-[0.28em] text-[#f0e9df]">
          {game.winnerId ? game.answerWord : game.scrambledWord}
        </p>
        {game.hint && <p className="mt-1 text-center text-[10px] text-[#8b867f]">Hint: {game.hint}</p>}
        {!game.winnerId && (
          <form
            onSubmit={event => {
              event.preventDefault();
              event.stopPropagation();
              if (!guessDraft.trim()) return;
              void sendMove({ guess: guessDraft.trim() }).then(() => setGuessDraft(''));
            }}
            onClick={event => event.stopPropagation()}
            className="mt-2.5 flex gap-1.5"
          >
            <input
              value={guessDraft}
              onChange={event => setGuessDraft(event.target.value)}
              placeholder="Unscramble…"
              maxLength={24}
              className="game-card-row h-8 min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 px-2.5 text-xs text-[#eee9e2] outline-none focus:border-indigo-400/50"
            />
            <button
              type="submit"
              disabled={busy || !guessDraft.trim()}
              aria-label="Submit word guess"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-500 text-[#25170c] disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        )}
      </div>
    );
  }

  if (game.kind === 'poll') {
    const votes = game.votes || {};
    const myVote = votes[currentUserId];
    const totalVotes = Object.keys(votes).length;
    return (
      <div className="game-card-surface mt-1 w-[260px] rounded-2xl border border-indigo-400/25 bg-black/25 p-3">
        <div className="mb-1.5 flex items-center justify-between text-[10px]">
          <span className="game-card-title inline-flex items-center gap-1 font-semibold text-sky-200">
            <Vote className="h-3.5 w-3.5 text-[#f5b55e]" />
            Group Poll
          </span>
          <span className="text-[#8b867f]">
            {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
          </span>
        </div>
        <p className="text-xs font-medium leading-4 text-[#f0e9df]">{game.question}</p>
        <div className="mt-2 space-y-1.5">
          {(game.options || []).map((opt, idx) => {
            const count = Object.values(votes).filter(v => v === idx).length;
            const picked = myVote === idx;
            return (
              <button
                key={idx}
                type="button"
                disabled={busy}
                onClick={event => {
                  event.stopPropagation();
                  void sendMove({ optionIndex: idx });
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                  picked
                    ? 'border-indigo-400/50 bg-indigo-500/20 text-[#d97706]'
                    : 'game-card-row border-white/10 bg-white/[0.04] text-[#e7e1d9] hover:border-indigo-400/35'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  {picked && <Check className="h-3 w-3 shrink-0" />}
                  <span className="truncate">{opt}</span>
                </span>
                <span className="shrink-0 text-[10px] tabular-nums opacity-75">{count}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
}
