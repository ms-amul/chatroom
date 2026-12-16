'use client';

import { Sparkles, X } from 'lucide-react';

interface ProfanityBannerProps {
  message: string;
  onDismiss: () => void;
}

export default function ProfanityBanner({ message, onDismiss }: ProfanityBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="profanity-banner reply-banner-in mb-2 flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--warning)]/35 bg-[var(--warning)]/12 px-3.5 py-2 text-xs text-[var(--text-primary)]"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--warning)]" />
        <p className="min-w-0 text-[11px] font-medium leading-4">{message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss reminder"
        className="shrink-0 rounded-lg p-1 text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-bg-hover)] hover:text-[var(--text-primary)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
