'use client';

import { Layers, MessageSquareQuote, Spade } from 'lucide-react';
import { bjHandValue } from '@/lib/games';
import { GameBoardFrame, type GameChunkProps } from './GameFrame';
import { PlayingCard } from './PlayingCard';

const UNO_STYLES: Record<
  'red' | 'blue' | 'green' | 'yellow',
  { bg: string; border: string; ring: string }
> = {
  red: {
    bg: 'bg-gradient-to-br from-rose-500 to-red-600 text-white',
    border: 'border-rose-300/80',
    ring: 'shadow-[0_0_14px_rgba(244,63,94,0.45)]',
  },
  blue: {
    bg: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white',
    border: 'border-sky-300/80',
    ring: 'shadow-[0_0_14px_rgba(56,189,248,0.45)]',
  },
  green: {
    bg: 'bg-gradient-to-br from-emerald-500 to-green-600 text-white',
    border: 'border-emerald-300/80',
    ring: 'shadow-[0_0_14px_rgba(16,185,129,0.45)]',
  },
  yellow: {
    bg: 'bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950',
    border: 'border-amber-200/90',
    ring: 'shadow-[0_0_14px_rgba(251,191,36,0.45)]',
  },
};

function UnoCard({
  color,
  value,
  compact = false,
  playable = false,
  disabled = false,
  onClick,
}: {
  color: 'red' | 'blue' | 'green' | 'yellow';
  value: string;
  compact?: boolean;
  playable?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const style = UNO_STYLES[color];
  const baseClass = `card-deal-in relative flex shrink-0 select-none items-center justify-center overflow-hidden rounded-[5px] border-2 font-black transition-all ${style.bg} ${style.border} ${
    compact ? 'h-12 w-9 text-xs sm:h-14 sm:w-10 sm:text-sm' : 'h-16 w-12 text-base sm:h-20 sm:w-14 sm:text-lg'
  } ${playable ? `${style.ring} cursor-pointer hover:-translate-y-1` : onClick ? 'opacity-45' : ''}`;

  const inner = (
    <>
      <span className={`absolute left-1 top-1 leading-none font-bold ${compact ? 'text-[8px]' : 'text-[10px]'}`}>
        {value}
      </span>
      <span className="grid h-[70%] w-[78%] -rotate-12 place-items-center rounded-full border border-white/40 bg-black/15 shadow-inner">
        <span className="rotate-12 drop-shadow-sm">{value}</span>
      </span>
      <span className={`absolute bottom-1 right-1 rotate-180 leading-none font-bold ${compact ? 'text-[8px]' : 'text-[10px]'}`}>
        {value}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button type="button" disabled={disabled} onClick={onClick} className={baseClass}>
        {inner}
      </button>
    );
  }
  return <div className={baseClass}>{inner}</div>;
}

export default function CardPartyGames({ game, currentUserId, busy, sendMove }: GameChunkProps) {
  if (game.kind === 'twotruths') {
    const statements = game.statements || [];
    const canGuess = !game.revealed && currentUserId === game.oUserId;
    return (
      <div className="game-card-surface touch-manipulation mt-1 w-full max-w-[320px] overflow-hidden rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-3">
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
                className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-[11px] transition-colors ${
                  isLie
                    ? 'border-[var(--danger)]/55 bg-[var(--danger)]/15 text-[var(--danger)]'
                    : isPicked
                      ? 'border-[var(--warning)]/50 bg-[var(--warning)]/12 text-[var(--text-primary)]'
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
      <GameBoardFrame
        title="Blackjack 21"
        Icon={Spade}
        statusLabel={statusLabel}
        winner={Boolean(game.winnerId)}
        widthClass="w-full max-w-[332px]"
      >
        {isFullscreen => (
          <div className={`flex flex-col ${isFullscreen ? 'flex-1 justify-between gap-4' : 'gap-2.5'}`}>
            {/* Opponent Hand */}
            <div className="rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] p-3">
              <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--gz-muted)]">
                <span className="font-semibold">{oppName}</span>
                <span className="rounded-[6px] bg-[var(--gz-surface-2)] px-2 py-0.5 text-[10px] font-bold">
                  {game.revealed ? `${oppVal}${oppVal > 21 ? ' · BUST' : ''}` : `${oppHand.length} cards`}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {oppHand.map((card, i) => (
                  <PlayingCard
                    key={`${card.rank}-${card.suit}-${i}`}
                    rank={card.rank}
                    suit={card.suit}
                    hidden={!game.revealed && i > 0}
                    compact={!isFullscreen}
                  />
                ))}
              </div>
            </div>

            {isFullscreen && (
              <div className="flex items-center justify-center">
                <span className="rounded-[7px] border border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] px-4 py-1 text-[11px] font-semibold text-[var(--gz-accent-3)]">
                  Closest to 21 without busting wins
                </span>
              </div>
            )}

            {/* Your Hand & Controls */}
            <div className="space-y-2.5">
              <div className="rounded-lg border border-[var(--gz-accent-border)] bg-[var(--gz-surface)] p-3">
                <div className="mb-2 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--foreground)]">Your Hand</span>
                  <span
                    className={`rounded-[6px] px-2.5 py-0.5 text-[10px] font-bold ${
                      myVal > 21
                        ? 'bg-[var(--danger)]/18 text-[var(--danger)]'
                        : myVal === 21
                          ? 'bg-[var(--success)]/18 text-[var(--success)]'
                          : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    }`}
                  >
                    {myVal}
                    {myVal > 21 ? ' · BUST' : myVal === 21 ? ' · BLACKJACK!' : ''}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                  {myHand.map((card, i) => (
                    <PlayingCard
                      key={`${card.rank}-${card.suit}-${i}`}
                      rank={card.rank}
                      suit={card.suit}
                      compact={!isFullscreen}
                    />
                  ))}
                </div>
              </div>

              {myTurn && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendMove({ bjAction: 'hit' })}
                    className="ios-send-btn rounded-lg py-2.5 text-xs font-bold disabled:opacity-50"
                  >
                    Hit (+ Card)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendMove({ bjAction: 'stand' })}
                    className="rounded-lg border border-[var(--gz-border-strong)] bg-[var(--gz-surface)] py-2.5 text-xs font-bold text-[var(--foreground)] hover:border-[var(--gz-accent-border)] disabled:opacity-50"
                  >
                    Stand
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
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
    const statusLabel = game.winnerId
      ? `${game.winnerName} wins!`
      : myTurn
        ? 'Your turn'
        : `Waiting for ${game.turnId === p1 ? game.xName : game.oName}`;

    return (
      <GameBoardFrame
        title="Uno Lite"
        Icon={Layers}
        statusLabel={statusLabel}
        winner={Boolean(game.winnerId)}
        widthClass="w-full max-w-[336px]"
      >
        {isFullscreen => (
          <div className={`flex flex-col ${isFullscreen ? 'flex-1 justify-between gap-4' : 'gap-2.5'}`}>
            {/* Opponent Card Fan */}
            <div className="flex items-center justify-between rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] px-3 py-2">
              <span className="text-[11px] font-semibold text-[var(--foreground)]">{oppName}</span>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(7, oppCount) }).map((_, i) => (
                  <span
                    key={i}
                    className="h-5 w-3.5 -ml-1.5 first:ml-0 rounded-[2px] border border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] shadow-sm"
                  />
                ))}
                <span className="ml-1.5 text-[10px] font-semibold text-[var(--gz-muted)]">{oppCount} cards</span>
              </div>
            </div>

            {/* Center Table: Draw Pile + Active Top Card */}
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] py-3 px-3">
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  disabled={busy || !myTurn}
                  onClick={() => void sendMove({ unoDraw: true })}
                  title="Draw a card"
                  className={`flex flex-col items-center justify-center rounded-[5px] border-2 border-dashed border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] font-bold text-[var(--gz-accent-3)] transition-transform ${
                    isFullscreen ? 'h-16 w-12 text-xs sm:h-20 sm:w-14' : 'h-12 w-9 text-[9px] sm:h-14 sm:w-10 sm:text-[10px]'
                  } ${myTurn ? 'cursor-pointer hover:-translate-y-1 hover:bg-[var(--gz-accent-soft)]' : 'opacity-45'}`}
                >
                  <span>+1</span>
                  <span className="text-[8px] uppercase opacity-80">Draw</span>
                </button>

                <UnoCard color={top.color} value={top.value} compact={!isFullscreen} />
              </div>
              {game.unoLastNote && (
                <p className="max-w-full truncate text-center text-[10px] text-[var(--gz-muted)]">{game.unoLastNote}</p>
              )}
            </div>

            {/* Your Playable Hand */}
            <div className="rounded-lg border border-[var(--gz-accent-border)] bg-[var(--gz-surface)] p-2.5">
              <p className="mb-2 text-center text-[10px] font-semibold text-[var(--gz-muted)]">
                {myTurn ? 'Your turn — play a matching card or Draw +1' : 'Your hand'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {myHand.map((card, idx) => {
                  const playable = myTurn && (card.color === top.color || card.value === top.value);
                  return (
                    <UnoCard
                      key={`${card.color}-${card.value}-${idx}`}
                      color={card.color}
                      value={card.value}
                      compact={!isFullscreen}
                      playable={playable}
                      disabled={busy || !playable}
                      onClick={() => void sendMove({ cardIndex: idx })}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </GameBoardFrame>
    );
  }

  return null;
}
