'use client';

import { useState, type ComponentType, type ReactNode } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

export interface GameChunkProps {
  game: import('@/lib/games').ChatGameState;
  currentUserId: string;
  busy: boolean;
  sendMove: (move: Record<string, unknown>) => Promise<void>;
}

export function GameBoardFrame({
  title,
  Icon,
  statusLabel,
  winner,
  widthClass = 'w-full max-w-[320px]',
  children,
}: {
  title: string;
  Icon: ComponentType<{ className?: string }>;
  statusLabel: string;
  winner?: boolean;
  widthClass?: string;
  children: ReactNode;
}) {
  const [fullscreen, setFullscreen] = useState(false);

  const card = (
    <div
      onClick={event => event.stopPropagation()}
      className={`game-card-surface touch-manipulation rounded-2xl border p-3.5 transition-colors ${
        winner
          ? 'game-win-glow border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)]'
          : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
      } ${fullscreen ? 'w-full max-w-md shadow-2xl' : `mt-1 ${widthClass}`}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-[10px]">
        <span className="game-card-title inline-flex items-center gap-1 font-semibold text-[var(--gz-accent-3)]">
          <Icon className="h-3.5 w-3.5 text-[var(--gz-accent-1)]" />
          {title}
        </span>
        <div className="flex items-center gap-1.5">
          <span className={winner ? 'font-semibold text-emerald-500' : 'text-[var(--gz-muted)]'}>
            {statusLabel}
          </span>
          <button
            type="button"
            onClick={event => {
              event.stopPropagation();
              setFullscreen(f => !f);
            }}
            aria-label={fullscreen ? 'Exit full screen' : 'Expand game'}
            className="grid h-5 w-5 place-items-center rounded-md border border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--gz-muted)] hover:text-[var(--foreground)]"
          >
            {fullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          </button>
        </div>
      </div>
      {children}
    </div>
  );

  if (!fullscreen) return card;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={() => setFullscreen(false)}
    >
      {card}
    </div>
  );
}
