'use client';

import { useState } from 'react';
import { Brain, CircleDot, Crown, Dices } from 'lucide-react';
import { GameBoardFrame, type GameChunkProps } from './GameFrame';

const DIE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export default function ArcadeBoardGames({ game, currentUserId, busy, sendMove }: GameChunkProps) {
  const [selectedCheckerCell, setSelectedCheckerCell] = useState<number | null>(null);

  if (game.kind === 'memory') {
    const cards = game.memCards || [];
    const matched = new Set(game.memMatched || []);
    const flipped = new Set(game.memFlipped || []);
    const p1 = game.xUserId || '';
    const p2 = game.oUserId || '';
    const myScore = game.memScores?.[currentUserId] ?? 0;
    const oppId = currentUserId === p1 ? p2 : p1;
    const oppName = currentUserId === p1 ? game.oName : game.xName;
    const oppScore = game.memScores?.[oppId] ?? 0;
    const myTurn = !game.winnerId && !game.draw && game.turnId === currentUserId;
    const statusLabel = game.winnerId
      ? `${game.winnerName} wins!`
      : game.draw
        ? 'Tie game!'
        : myTurn
          ? 'Flip 2 cards'
          : `Waiting for ${game.turnId === p1 ? game.xName : game.oName}`;

    return (
      <GameBoardFrame title="Memory Match" Icon={Brain} statusLabel={statusLabel} winner={Boolean(game.winnerId)}>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] text-[var(--gz-muted)]">
            <span>You: <strong className="text-[var(--gz-accent-3)]">{myScore}</strong></span>
            <span>{oppName}: <strong className="text-[var(--foreground)]">{oppScore}</strong></span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {cards.map((emoji, idx) => {
              const isMatched = matched.has(idx);
              const isUp = isMatched || flipped.has(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={busy || isMatched || !myTurn}
                  onClick={() => void sendMove({ cell: idx })}
                  className={`grid h-12 place-items-center rounded-md border text-base transition-colors ${
                    isMatched
                      ? 'border-emerald-500/50 bg-emerald-500/15'
                      : isUp
                        ? 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft-2)]'
                        : myTurn
                          ? 'border-[var(--gz-border-strong)] bg-[var(--gz-surface)] hover:border-[var(--gz-accent-1)]'
                          : 'border-[var(--gz-border)] bg-[var(--gz-surface)] opacity-70'
                  }`}
                >
                  {isUp ? emoji : '?'}
                </button>
              );
            })}
          </div>
        </div>
      </GameBoardFrame>
    );
  }

  if (game.kind === 'ludo') {
    const p1 = game.xUserId || '';
    const p2 = game.oUserId || '';
    const oppId = currentUserId === p1 ? p2 : p1;
    const oppName = currentUserId === p1 ? game.oName : game.xName;
    const myTokens = game.ludoPos?.[currentUserId] || [0, 0];
    const oppTokens = game.ludoPos?.[oppId] || [0, 0];
    const myTurn = !game.winnerId && game.turnId === currentUserId;
    const dice = game.ludoDice;
    const statusLabel = game.winnerId
      ? `${game.winnerName} wins!`
      : myTurn
        ? dice ? `Pick token (${dice})` : 'Roll dice'
        : `Waiting for ${game.turnId === p1 ? game.xName : game.oName}`;

    return (
      <GameBoardFrame title="Quick Ludo" Icon={Dices} statusLabel={statusLabel} winner={Boolean(game.winnerId)} widthClass="w-full max-w-[320px]">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--gz-border)] bg-[var(--gz-surface)] px-2.5 py-2">
            <div className="flex items-center gap-2">
              <span className={`text-xl leading-none ${dice ? 'game-dice-tumble' : ''}`}>
                {dice ? DIE_FACES[dice - 1] : '🎲'}
              </span>
              <p className="text-[10px] text-[var(--gz-muted)]">{game.ludoNote || 'Race 2 tokens to 16'}</p>
            </div>
            {myTurn && !dice && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendMove({ ludoRoll: true })}
                className="ios-send-btn shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-semibold disabled:opacity-50"
              >
                Roll
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {[0, 1].map(idx => {
              const pos = myTokens[idx] ?? 0;
              const canPick = Boolean(myTurn && dice && pos + dice <= 16);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={busy || !canPick}
                  onClick={() => void sendMove({ tokenIndex: idx })}
                  className={`flex w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-[10px] transition-colors ${
                    canPick
                      ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft)] text-[var(--foreground)]'
                      : 'border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--gz-muted)]'
                  }`}
                >
                  <span className="font-semibold text-[var(--gz-accent-3)]">You #{idx + 1}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                    <span className="block h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${(pos / 16) * 100}%` }} />
                  </span>
                  <span className="w-8 text-right font-mono">{pos === 16 ? 'HOME' : `${pos}/16`}</span>
                </button>
              );
            })}
            {[0, 1].map(idx => {
              const pos = oppTokens[idx] ?? 0;
              return (
                <div
                  key={`opp-${idx}`}
                  className="flex items-center gap-2 rounded-md border border-[var(--glass-border)] bg-[var(--surface-primary)] px-2.5 py-1 text-[10px] text-[var(--text-secondary)] opacity-85"
                >
                  <span className="truncate font-medium">{oppName} #{idx + 1}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                    <span className="block h-full rounded-full bg-amber-400 transition-all" style={{ width: `${(pos / 16) * 100}%` }} />
                  </span>
                  <span className="w-8 text-right font-mono">{pos === 16 ? 'HOME' : `${pos}/16`}</span>
                </div>
              );
            })}
          </div>
        </div>
      </GameBoardFrame>
    );
  }

  if (game.kind === 'checkers') {
    const board = game.checkersBoard || Array(36).fill('');
    const isCreator = currentUserId === game.xUserId;
    const myTurn = !game.winnerId && game.turnId === currentUserId;
    const statusLabel = game.winnerId
      ? `${game.winnerName} wins!`
      : myTurn
        ? selectedCheckerCell !== null ? 'Tap destination' : 'Select piece'
        : `Waiting for ${game.turnId === game.xUserId ? game.xName : game.oName}`;

    return (
      <GameBoardFrame title="Checkers 6×6" Icon={Crown} statusLabel={statusLabel} winner={Boolean(game.winnerId)}>
        <div className="grid grid-cols-6 gap-0.5 rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] p-1">
          {board.map((cell, idx) => {
            const r = Math.floor(idx / 6);
            const c = idx % 6;
            const dark = (r + c) % 2 === 1;
            const isMine = Boolean(cell && (isCreator ? cell.toLowerCase() === 'r' : cell.toLowerCase() === 'b'));
            const isSelected = selectedCheckerCell === idx;
            const isKing = cell === 'R' || cell === 'B';
            return (
              <button
                key={idx}
                type="button"
                disabled={busy || !dark || !myTurn}
                onClick={() => {
                  if (isMine) {
                    setSelectedCheckerCell(idx === selectedCheckerCell ? null : idx);
                    return;
                  }
                  if (selectedCheckerCell !== null && !cell) {
                    const from = selectedCheckerCell;
                    setSelectedCheckerCell(null);
                    void sendMove({ fromCell: from, toCell: idx });
                  }
                }}
                className={`grid aspect-square place-items-center rounded-[3px] text-xs font-bold transition-colors ${
                  !dark
                    ? 'bg-[var(--surface-secondary)]'
                    : isSelected
                      ? 'bg-[var(--accent-soft-2)] ring-2 ring-[var(--accent)]'
                      : 'bg-[var(--surface-elevated)] hover:bg-[var(--accent-soft)]'
                }`}
              >
                {cell && (
                  <span
                    className={`grid h-5 w-5 place-items-center rounded-full border text-[9px] shadow-sm ${
                      cell.toLowerCase() === 'r'
                        ? 'border-rose-300/70 bg-rose-500 text-white'
                        : 'border-sky-300/70 bg-sky-500 text-white'
                    }`}
                  >
                    {isKing ? '👑' : ''}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </GameBoardFrame>
    );
  }

  if (game.kind === 'connect4') {
    const board = game.c4Board || Array(42).fill('');
    const myTurn = !game.winnerId && !game.draw && game.turnId === currentUserId;
    const statusLabel = game.winnerId
      ? `${game.winnerName} wins!`
      : game.draw
        ? 'Draw!'
        : myTurn
          ? 'Your drop'
          : `Waiting for ${game.turnId === game.xUserId ? game.xName : game.oName}`;

    return (
      <GameBoardFrame title="Connect 4" Icon={CircleDot} statusLabel={statusLabel} winner={Boolean(game.winnerId)} widthClass="w-full max-w-[320px]">
        <div className="grid grid-cols-7 gap-1 rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] p-1.5">
          {board.map((cell, idx) => {
            const col = idx % 7;
            return (
              <button
                key={idx}
                type="button"
                disabled={busy || !myTurn}
                onClick={() => void sendMove({ col })}
                className="grid aspect-square place-items-center rounded-full border border-[var(--glass-border)] bg-[var(--surface-secondary)] transition-colors hover:border-[var(--accent)]"
              >
                {cell && (
                  <span
                    className={`h-4/5 w-4/5 rounded-full shadow-inner ${
                      cell === 'R' ? 'bg-rose-500' : 'bg-amber-400'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </GameBoardFrame>
    );
  }

  return null;
}
