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
      className="profanity-banner reply-banner-in mb-2 flex items-center justify-between gap-2.5 rounded-2xl border border-amber-300/35 bg-[#1b1610] px-3.5 py-2 text-xs text-amber-100"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#fbbf24]" />
        <p className="min-w-0 text-[11px] font-medium leading-4">{message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss reminder"
        className="shrink-0 rounded-lg p-1 text-amber-200/70 transition-colors hover:bg-white/[0.08] hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
