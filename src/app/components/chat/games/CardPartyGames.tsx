'use client';

import { Layers, MessageSquareQuote, Spade } from 'lucide-react';
import { bjHandValue } from '@/lib/games';
import { GameBoardFrame, type GameChunkProps } from './GameFrame';

export default function CardPartyGames({ game, currentUserId, busy, sendMove }: GameChunkProps) {
  if (game.kind === 'twotruths') {
    const statements = game.statements || [];
    const canGuess = !game.revealed && currentUserId === game.oUserId;
    return (
      <div className="game-card-surface touch-manipulation mt-1 w-full max-w-[320px] overflow-hidden rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-3">
        <div className="mb-2 flex items-center justify-between gap-2 text-[10px]">
          <span className="game-card-title inline-flex items-center gap-1 font-semibold text-[var(--gz-accent-3)]">
            <MessageSquareQuote className="h-3.5 w-3.5 text-[var(--gz-accent-1)]" />
            2 Truths &amp; a Lie
          </span>
          <span className={game.revealed ? 'font-semibold text-emerald-500' : 'text-[var(--gz-muted)]'}>
            {game.revealed ? `${game.winnerName} wins!` : canGuess ? 'Spot the lie' : 'Waiting for guess'}
          </span>
        </div>
        <div className="space-y-1.5">
          {statements.map((stmt, idx) => {
            const isLie = game.revealed && game.lieIndex === idx;
            const isPicked = game.revealed && game.guessIndex === idx;
            return (
              <button
                key={idx}
                type="button"
                disabled={busy || !canGuess}
                onClick={event => {
                  event.stopPropagation();
                  void sendMove({ guessIndex: idx });
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] transition-colors ${
                  isLie
                    ? 'border-rose-500/60 bg-rose-500/15 text-rose-400'
                    : isPicked
                      ? 'border-amber-400/50 bg-amber-500/10 text-[var(--foreground)]'
                      : canGuess
                        ? 'border-[var(--gz-border-strong)] bg-[var(--gz-surface)] text-[var(--foreground)] hover:border-[var(--gz-accent-1)] hover:bg-[var(--gz-accent-soft)]'
                        : 'border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--foreground)] opacity-85'
                }`}
              >
                <span className="min-w-0 flex-1 break-words whitespace-normal">{stmt}</span>
                {game.revealed && (
                  <span className="shrink-0 text-[9px] font-bold uppercase">
                    {isLie ? 'Lie' : 'Truth'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (game.kind === 'blackjack') {
    const p1 = game.xUserId || '';
    const p2 = game.oUserId || '';
    const oppId = currentUserId === p1 ? p2 : p1;
    const oppName = currentUserId === p1 ? game.oName : game.xName;
    const myHand = game.bjHands?.[currentUserId] || [];
    const oppHand = game.bjHands?.[oppId] || [];
    const myVal = bjHandValue(myHand);
    const oppVal = bjHandValue(oppHand);
    const myTurn = !game.revealed && game.turnId === currentUserId;
    const statusLabel = game.revealed
      ? game.draw
        ? 'Push (Draw)!'
        : `${game.winnerName} wins!`
      : myTurn
        ? 'Your turn'
        : `Waiting for ${game.turnId === p1 ? game.xName : game.oName}`;

    return (
      <GameBoardFrame title="Blackjack 21" Icon={Spade} statusLabel={statusLabel} winner={Boolean(game.winnerId)}>
        <div className="space-y-2.5">
          <div className="rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface)] p-2">
            <div className="mb-1 flex items-center justify-between text-[10px] text-[var(--gz-muted)]">
              <span>{oppName}</span>
              <span className="font-semibold">{game.revealed ? `${oppVal}${oppVal > 21 ? ' BUST' : ''}` : `${oppHand.length} cards`}</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {oppHand.map((card, i) => {
                const hide = !game.revealed && i > 0;
                return (
                  <span
                    key={i}
                    className="inline-flex h-8 min-w-[34px] items-center justify-center rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-1.5 text-xs font-bold text-[var(--foreground)]"
                  >
                    {hide ? '🂠' : `${card.rank}${card.suit}`}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--gz-accent-border)] bg-[var(--gz-surface)] p-2">
            <div className="mb-1 flex items-center justify-between text-[10px]">
              <span className="font-semibold text-[var(--foreground)]">You</span>
              <span className={`font-bold ${myVal > 21 ? 'text-rose-400' : 'text-[var(--gz-accent-3)]'}`}>
                {myVal}{myVal > 21 ? ' BUST' : myVal === 21 ? ' BLACKJACK!' : ''}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {myHand.map((card, i) => (
                <span
                  key={i}
                  className="inline-flex h-8 min-w-[34px] items-center justify-center rounded-lg border border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] px-1.5 text-xs font-bold text-[var(--foreground)]"
                >
                  {card.rank}{card.suit}
                </span>
              ))}
            </div>
          </div>

          {myTurn && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendMove({ bjAction: 'hit' })}
                className="ios-send-btn rounded-xl py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                Hit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendMove({ bjAction: 'stand' })}
                className="rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface)] py-1.5 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--gz-accent-border)] disabled:opacity-50"
              >
                Stand
              </button>
            </div>
          )}
        </div>
      </GameBoardFrame>
    );
  }

  if (game.kind === 'uno') {
    const p1 = game.xUserId || '';
    const p2 = game.oUserId || '';
    const oppId = currentUserId === p1 ? p2 : p1;
    const oppName = currentUserId === p1 ? game.oName : game.xName;
    const myHand = game.unoHands?.[currentUserId] || [];
    const oppCount = (game.unoHands?.[oppId] || []).length;
    const top = game.unoTop || { color: 'red' as const, value: '1' };
    const myTurn = !game.winnerId && game.turnId === currentUserId;
    const colorStyles: Record<'red' | 'blue' | 'green' | 'yellow', string> = {
      red: 'border-rose-500/70 bg-rose-500/20 text-rose-400',
      blue: 'border-sky-500/70 bg-sky-500/20 text-sky-400',
      green: 'border-emerald-500/70 bg-emerald-500/20 text-emerald-400',
      yellow: 'border-amber-400/70 bg-amber-400/20 text-amber-300',
    };
    const statusLabel = game.winnerId
      ? `${game.winnerName} wins!`
      : myTurn
        ? 'Your turn'
        : `Waiting for ${game.turnId === p1 ? game.xName : game.oName}`;

    return (
      <GameBoardFrame title="Uno Lite" Icon={Layers} statusLabel={statusLabel} winner={Boolean(game.winnerId)} widthClass="w-full max-w-[320px]">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface)] px-2.5 py-2">
            <div className="flex items-center gap-2">
              <span className={`grid h-10 w-8 place-items-center rounded-lg border-2 text-xs font-extrabold ${colorStyles[top.color]}`}>
                {top.value}
              </span>
              <div className="text-[10px]">
                <p className="font-semibold text-[var(--foreground)]">Top card</p>
                <p className="text-[var(--gz-muted)]">{oppName}: {oppCount} left</p>
              </div>
            </div>
            {myTurn && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendMove({ unoDraw: true })}
                className="gz-accent-pill rounded-lg px-2.5 py-1 text-[10px] font-semibold disabled:opacity-50"
              >
                + Draw
              </button>
            )}
          </div>
          {game.unoLastNote && <p className="truncate text-[10px] text-[var(--gz-muted)]">{game.unoLastNote}</p>}
          <div className="flex flex-wrap gap-1.5">
            {myHand.map((card, idx) => {
              const playable = myTurn && (card.color === top.color || card.value === top.value);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={busy || !playable}
                  onClick={() => void sendMove({ cardIndex: idx })}
                  className={`grid h-11 min-w-[38px] place-items-center rounded-xl border-2 px-1.5 text-xs font-extrabold transition-transform ${colorStyles[card.color]} ${
                    playable ? 'hover:-translate-y-0.5' : 'opacity-45'
                  }`}
                >
                  {card.value}
                </button>
              );
            })}
          </div>
        </div>
      </GameBoardFrame>
    );
  }

  return null;
}
