'use client';

import { useState, type ComponentType, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2 } from 'lucide-react';

export interface GameChunkProps {
  game: import('@/lib/games').ChatGameState;
  currentUserId: string;
  busy: boolean;
  sendMove: (move: Record<string, unknown>) => Promise<void>;
  isFullscreen?: boolean;
}

export function GameBoardFrame({
  title,
  Icon,
  statusLabel,
  winner,
  widthClass = 'w-full max-w-[336px]',
  children,
}: {
  title: string;
  Icon: ComponentType<{ className?: string }>;
  statusLabel: string;
  winner?: boolean;
  widthClass?: string;
  children: ReactNode | ((isFullscreen: boolean) => ReactNode);
}) {
  const [fullscreen, setFullscreen] = useState(false);

  const card = (
    <div
      onClick={event => event.stopPropagation()}
      className={`game-card-surface touch-manipulation flex min-w-0 flex-col overflow-hidden rounded-2xl border p-2.5 sm:p-3.5 transition-colors ${
        winner
          ? 'game-win-glow border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)]'
          : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
      } ${fullscreen ? 'h-full max-h-[780px] w-full max-w-xl rounded-3xl p-3.5 sm:p-5 shadow-2xl' : `mt-1 ${widthClass}`}`}
    >
      <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2 text-[10px]">
        <span className="game-card-title inline-flex items-center gap-1.5 font-semibold text-[var(--gz-accent-3)]">
          <Icon className="h-3.5 w-3.5 text-[var(--gz-accent-1)]" />
          <span className={fullscreen ? 'text-xs' : ''}>{title}</span>
        </span>
        <div className="flex items-center gap-1.5">
          <span className={`${fullscreen ? 'text-xs' : ''} ${winner ? 'font-semibold text-emerald-500' : 'text-[var(--gz-muted)]'}`}>
            {statusLabel}
          </span>
          <button
            type="button"
            onClick={event => {
              event.stopPropagation();
              setFullscreen(f => !f);
            }}
            aria-label={fullscreen ? 'Exit full screen' : 'Expand game'}
            title={fullscreen ? 'Minimize' : 'Play fullscreen'}
            className="grid h-6 w-6 place-items-center rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--gz-muted)] hover:text-[var(--foreground)]"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
      <div className={fullscreen ? 'flex min-h-0 flex-1 flex-col justify-between overflow-y-auto' : 'min-w-0'}>
        {typeof children === 'function' ? children(fullscreen) : children}
      </div>
    </div>
  );

  if (!fullscreen) return card;
  const overlay = (
    <div
      className="profile-overlay fixed inset-0 z-[90] flex items-center justify-center p-2.5 sm:p-5"
      onClick={() => setFullscreen(false)}
    >
      {card}
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(overlay, document.body) : overlay;
}
