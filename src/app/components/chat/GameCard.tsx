'use client';

import '@/app/styles/games.css';
import dynamic from 'next/dynamic';
import { memo, useEffect, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import type { ChatGameState } from '@/lib/games';
import { isGameFinished } from '@/lib/gameStatus';
import { playGameSound } from '@/lib/soundEngine';
import type { GameOutcome } from './games/GameResultOverlay';

const GameResultOverlay = dynamic(() => import('./games/GameResultOverlay'), { loading: () => null });

const GameChunkFallback = () => (
  <div className="game-card-surface mt-1 h-24 w-[240px] animate-pulse rounded-[11px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)]" />
);

const ArcadeBoardGames = dynamic(() => import('./games/ArcadeBoardGames'), { loading: GameChunkFallback });
const CardPartyGames = dynamic(() => import('./games/CardPartyGames'), { loading: GameChunkFallback });
const ClassicGames = dynamic(() => import('./games/ClassicGames'), { loading: GameChunkFallback });
const ReverseAudioGame = dynamic(() => import('./games/ReverseAudioGame'), { loading: GameChunkFallback });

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

const GameCard = memo(function GameCard({
  messageId,
  senderId,
  inRoom = false,
  game,
  currentUserId,
  onMove,
  onAutoDelete,
}: GameCardProps) {
  const [busy, setBusy] = useState(false);
  const [resultOutcome, setResultOutcome] = useState<GameOutcome | null>(null);
  const autoDeleteTriggeredRef = useRef(false);
  const finished = isGameFinished(game);
  const wasFinishedRef = useRef(finished);

  useEffect(() => {
    if (finished && !wasFinishedRef.current && game.kind !== 'dice' && game.kind !== 'coin') {
      const outcome: GameOutcome = game.draw ? 'draw' : game.winnerId === currentUserId ? 'win' : 'lose';
      setResultOutcome(outcome);
      playGameSound(outcome);
    }
    wasFinishedRef.current = finished;
  }, [currentUserId, finished, game.draw, game.kind, game.winnerId]);

  useEffect(() => {
    if (!finished || !onAutoDelete || autoDeleteTriggeredRef.current) return;
    const isViewerNotSender = senderId !== currentUserId;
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
      <div className="game-card-surface mt-1 min-w-[210px] rounded-[11px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="game-card-title inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--gz-accent-3)]">
            <Dices className="h-3.5 w-3.5 text-[var(--gz-accent-1)]" />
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
              className="gz-accent-pill rounded-lg px-2 py-1 text-[10px] font-semibold disabled:opacity-50"
            >
              Roll too
            </button>
          )}
        </div>
        <div className="mt-2 space-y-1.5">
          {rolls.map(roll => (
            <div key={roll.userId} className="game-card-row flex items-center justify-between rounded-[9px] border border-transparent bg-[var(--gz-surface)] px-2.5 py-1.5 text-xs">
              <span className="truncate text-[var(--foreground)]">{roll.username}</span>
              <span className="flex items-center gap-1.5 font-bold text-[var(--gz-accent-3)]">
                <span className="game-dice-tumble inline-block text-lg leading-none">{DIE_FACES[roll.value - 1] || '🎲'}</span>
                <span className="tabular-nums">{roll.value}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (game.kind === 'coin') {
    const isHeads = (game.coinResult || 'Heads') === 'Heads';
    return (
      <div className="game-card-surface mt-1 inline-flex min-w-[200px] items-center gap-3 rounded-[11px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-3.5 py-2.5">
        <span
          className={`game-coin-toss grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 text-sm font-bold shadow-sm ${
            isHeads
              ? 'border-[var(--warning)]/60 bg-[var(--warning)]/15 text-[var(--warning)]'
              : 'border-[var(--accent-border)] bg-[var(--accent-soft-2)] text-[var(--accent-text)]'
          }`}
        >
          {isHeads ? '👑' : '⚡'}
        </span>
        <div>
          <p className="text-xs font-bold text-[var(--foreground)]">
            {game.coinResult || 'Heads'}! <span className="font-normal text-[var(--gz-muted)]">({isHeads ? 'Crown side' : 'Bolt side'})</span>
          </p>
          <p className="text-[10px] text-[var(--gz-muted)]">Tossed by {game.flippedBy}</p>
        </div>
      </div>
    );
  }

  if (game.kind === 'reverseaudio') {
    return (
      <>
        <ReverseAudioGame game={game} currentUserId={currentUserId} busy={busy} sendMove={sendMove} />
        {resultOutcome && (
          <GameResultOverlay outcome={resultOutcome} winnerName={game.winnerName} onClose={() => setResultOutcome(null)} />
        )}
      </>
    );
  }

  if (game.kind === 'memory' || game.kind === 'ludo' || game.kind === 'checkers' || game.kind === 'connect4') {
    return (
      <>
        <ArcadeBoardGames game={game} currentUserId={currentUserId} busy={busy} sendMove={sendMove} />
        {resultOutcome && (
          <GameResultOverlay outcome={resultOutcome} winnerName={game.winnerName} onClose={() => setResultOutcome(null)} />
        )}
      </>
    );
  }

  if (game.kind === 'blackjack' || game.kind === 'uno' || game.kind === 'twotruths') {
    return (
      <>
        <CardPartyGames game={game} currentUserId={currentUserId} busy={busy} sendMove={sendMove} />
        {resultOutcome && (
          <GameResultOverlay outcome={resultOutcome} winnerName={game.winnerName} onClose={() => setResultOutcome(null)} />
        )}
      </>
    );
  }

  return (
    <>
      <ClassicGames game={game} currentUserId={currentUserId} busy={busy} sendMove={sendMove} />
      {resultOutcome && (
        <GameResultOverlay outcome={resultOutcome} winnerName={game.winnerName} onClose={() => setResultOutcome(null)} />
      )}
    </>
  );
});

export default GameCard;
