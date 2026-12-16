'use client';

import { useState } from 'react';
import { Check, Grid3x3, Hand, Hash, Send, Sparkles, Trophy, Vote } from 'lucide-react';
import type { GameChunkProps } from './GameFrame';

export default function ClassicGames({ game, currentUserId, busy, sendMove }: GameChunkProps) {
  const [guessDraft, setGuessDraft] = useState('');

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
      <div className="game-card-surface touch-manipulation mt-1 w-full max-w-[260px] rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-3">
        <div className="mb-2 flex items-center justify-between text-[10px]">
          <span className="game-card-title inline-flex items-center gap-1 font-semibold text-[var(--gz-accent-3)]">
            <Grid3x3 className="h-3.5 w-3.5 text-[var(--gz-accent-1)]" />
            Tic-Tac-Toe
          </span>
          <span className={game.winnerId ? 'font-semibold text-emerald-500' : myTurn ? 'font-semibold text-[var(--gz-accent-3)]' : 'text-[var(--gz-muted)]'}>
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
              className={`game-ttt-cell grid h-12 sm:h-14 place-items-center rounded-md border text-base sm:text-lg font-bold transition-colors ${
                cell === 'X'
                  ? 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                  : cell === 'O'
                    ? 'border-rose-400/45 bg-rose-500/15 text-rose-400'
                    : myTurn
                      ? 'border-[var(--gz-border-strong)] bg-[var(--gz-surface)] hover:border-[var(--gz-accent-1)] hover:bg-[var(--gz-accent-soft)]'
                      : 'border-[var(--gz-border)] bg-[var(--gz-surface)] opacity-70'
              }`}
            >
              {cell}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (game.kind === 'bingo') {
    const myBoard = game.bingoBoards?.[currentUserId] || [];
    const called = game.bingoCalled || [];
    const calledSet = new Set(called);
    const lastCalled = called.length > 0 ? called[called.length - 1] : null;
    const myLines = game.bingoLines?.[currentUserId] ?? 0;
    const oppId = currentUserId === game.xUserId ? game.oUserId : game.xUserId;
    const oppName = currentUserId === game.xUserId ? game.oName : game.xName;
    const oppLines = oppId ? (game.bingoLines?.[oppId] ?? 0) : 0;
    const myTurn = !game.winnerId && !game.draw && game.turnId === currentUserId;
    const statusLabel = game.winnerId
      ? `${game.winnerName} BINGO!`
      : game.draw
        ? 'Double BINGO draw!'
        : myTurn
          ? 'Your call'
          : `Waiting for ${game.turnId === game.xUserId ? game.xName : game.oName}`;

    return (
      <div className="game-card-surface touch-manipulation mt-1 w-full max-w-[290px] rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-3">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px]">
          <span className="game-card-title inline-flex items-center gap-1 font-semibold text-[var(--gz-accent-3)]">
            <Hash className="h-3.5 w-3.5 text-[var(--gz-accent-1)]" />
            Bingo
          </span>
          <span className={game.winnerId ? 'font-semibold text-emerald-500' : myTurn ? 'font-semibold text-[var(--gz-accent-3)]' : 'text-[var(--gz-muted)]'}>
            {statusLabel}
          </span>
        </div>

        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {(['B', 'I', 'N', 'G', 'O'] as const).map((letter, idx) => {
              const lit = idx < myLines;
              return (
                <span
                  key={letter}
                  className={`grid h-5 w-5 place-items-center rounded-[4px] border text-[10px] font-bold transition-colors ${
                    lit
                      ? 'border-[var(--accent-deep)] bg-[var(--accent-deep)] text-white'
                      : 'border-[var(--glass-border)] bg-[var(--surface-primary)] text-[var(--text-secondary)]'
                  }`}
                >
                  {letter}
                </span>
              );
            })}
          </div>
          <span className="truncate text-[10px] text-[var(--gz-muted)]">
            {lastCalled !== null ? `#${lastCalled} · ` : ''}
            {oppName}: {Math.min(5, oppLines)}/5
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1">
          {myBoard.map(num => {
            const marked = calledSet.has(num);
            const isLatest = lastCalled === num;
            return (
              <button
                key={num}
                type="button"
                disabled={busy || marked || !myTurn}
                onClick={event => {
                  event.stopPropagation();
                  void sendMove({ number: num });
                }}
                className={`grid h-8 sm:h-9 place-items-center rounded-[4px] border text-[10px] sm:text-[11px] font-semibold tabular-nums transition-colors ${
                  isLatest
                    ? 'border-[var(--accent-deep)] bg-[var(--accent-deep)] text-white'
                    : marked
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft-2)] text-[var(--accent-text)]'
                      : myTurn
                        ? 'border-[var(--glass-border-strong)] bg-[var(--surface-primary)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]'
                        : 'border-[var(--glass-border)] bg-[var(--surface-primary)] text-[var(--text-muted)] opacity-75'
                }`}
              >
                {num}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (game.kind === 'rps') {
    const picks = game.rpsPicks || {};
    const myPick = picks[currentUserId]?.pick || '';
    const emojiMap: Record<string, string> = { rock: '🪨', paper: '📄', scissors: '✂️' };
    return (
      <div className="game-card-surface touch-manipulation mt-1 w-full max-w-[280px] rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-3">
        <div className="mb-2 flex items-center justify-between text-[10px]">
          <span className="game-card-title inline-flex items-center gap-1 font-semibold text-[var(--gz-accent-3)]">
            <Hand className="h-3.5 w-3.5 text-[var(--gz-accent-1)]" />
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
                className="game-card-row flex flex-col items-center gap-0.5 rounded-md border border-[var(--gz-border)] bg-[var(--gz-surface)] py-2 text-[10px] font-medium capitalize text-[var(--foreground)] hover:border-[var(--gz-accent-border)] hover:bg-[var(--gz-accent-soft)]"
              >
                <span className="text-base">{emojiMap[opt]}</span>
                {opt}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-1.5">
            {Object.entries(picks).map(([uid, entry]) => (
              <div key={uid} className="game-card-row flex items-center justify-between rounded-md border border-transparent bg-[var(--gz-surface)] px-2.5 py-1.5 text-xs">
                <span className="truncate text-[var(--foreground)]">{entry.name}</span>
                <span className="font-semibold text-[var(--foreground)]">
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
      <div className="game-card-surface touch-manipulation mt-1 w-full max-w-[300px] rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-3">
        <div className="flex items-center justify-between text-[10px]">
          <span className="game-card-title inline-flex items-center gap-1 font-semibold text-[var(--gz-accent-3)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--gz-accent-1)]" />
            Word Scramble
          </span>
          {game.winnerId && (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
              <Trophy className="h-3 w-3" /> {game.winnerName}
            </span>
          )}
        </div>
        <p className="mt-2 text-center font-mono text-base font-bold tracking-[0.28em] text-[var(--foreground)]">
          {game.winnerId ? game.answerWord : game.scrambledWord}
        </p>
        {game.hint && <p className="mt-1 text-center text-[10px] text-[var(--gz-muted)]">Hint: {game.hint}</p>}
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
              className="game-card-row gz-accent-ring h-8 min-w-0 flex-1 rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] px-2.5 text-xs text-[var(--foreground)] outline-none"
            />
            <button
              type="submit"
              disabled={busy || !guessDraft.trim()}
              aria-label="Submit word guess"
              className="gz-accent-btn grid h-8 w-8 shrink-0 place-items-center rounded-lg disabled:opacity-40"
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
      <div className="game-card-surface touch-manipulation mt-1 w-full max-w-[310px] rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-3">
        <div className="mb-1.5 flex items-center justify-between text-[10px]">
          <span className="game-card-title inline-flex items-center gap-1 font-semibold text-[var(--gz-accent-3)]">
            <Vote className="h-3.5 w-3.5 text-[var(--gz-accent-1)]" />
            Group Poll
          </span>
          <span className="text-[var(--gz-muted)]">
            {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
          </span>
        </div>
        <p className="text-xs font-medium leading-4 text-[var(--foreground)]">{game.question}</p>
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
                className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                  picked
                    ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                    : 'game-card-row border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--foreground)] hover:border-[var(--gz-accent-border)]'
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
