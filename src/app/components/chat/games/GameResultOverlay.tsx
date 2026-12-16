'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Award, Handshake, ShieldAlert, Trophy, X } from 'lucide-react';

export type GameOutcome = 'win' | 'lose' | 'draw';

interface GameResultOverlayProps {
  outcome: GameOutcome;
  winnerName?: string | null;
  onClose: () => void;
}

export default function GameResultOverlay({ outcome, winnerName, onClose }: GameResultOverlayProps) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 3800);
    return () => window.clearTimeout(timer);
  }, [onClose]);

  const isWin = outcome === 'win';
  const isDraw = outcome === 'draw';

  const title = isWin ? 'Victory!' : isDraw ? "It's a Draw!" : 'Good Game!';
  const subtitle = isWin
    ? 'You won this round'
    : isDraw
      ? 'Evenly matched — neck and neck'
      : `${winnerName || 'Opponent'} won this round`;

  const overlay = (
    <div
      role="status"
      aria-live="polite"
      onClick={onClose}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/45 p-4"
    >
      <div
        onClick={event => event.stopPropagation()}
        className={`ios-glass-panel relative w-full max-w-xs overflow-hidden rounded-3xl border p-5 text-center shadow-2xl transition-transform ${
          isWin
            ? 'game-win-glow border-emerald-400/50 bg-[var(--gz-surface)]'
            : isDraw
              ? 'border-[var(--gz-accent-border)] bg-[var(--gz-surface)]'
              : 'border-rose-400/40 bg-[var(--gz-surface)]'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss result"
          className="absolute right-3 top-3 rounded-lg p-1 text-[var(--gz-muted)] hover:bg-[var(--gz-surface-2)] hover:text-[var(--foreground)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <div
          className={`mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl border ${
            isWin
              ? 'game-dice-tumble border-emerald-400/50 bg-emerald-500/20 text-emerald-400'
              : isDraw
                ? 'game-coin-toss border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]'
                : 'border-rose-400/40 bg-rose-500/15 text-rose-400'
          }`}
        >
          {isWin ? (
            <Trophy className="h-7 w-7" />
          ) : isDraw ? (
            <Handshake className="h-7 w-7" />
          ) : (
            <ShieldAlert className="h-7 w-7" />
          )}
        </div>

        <h3 className="text-base font-bold text-[var(--foreground)]">{title}</h3>
        <p className="mt-1 text-xs text-[var(--gz-muted)]">{subtitle}</p>

        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-medium text-[var(--gz-accent-3)]">
          <Award className="h-3.5 w-3.5" />
          <span>{isWin ? 'Winner takes the crown' : isDraw ? 'Rematch anytime' : 'Run it back!'}</span>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(overlay, document.body) : overlay;
}
