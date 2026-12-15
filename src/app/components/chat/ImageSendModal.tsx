'use client';

import { Flame, LoaderCircle, Send, X } from 'lucide-react';

interface ImageSendModalProps {
  previewUrl: string;
  fileName: string;
  viewOnce: boolean;
  uploading?: boolean;
  error?: string;
  onToggleViewOnce: (next: boolean) => void;
  onCancel: () => void;
  onConfirmSend: () => void;
}

export default function ImageSendModal({
  previewUrl,
  fileName,
  viewOnce,
  uploading = false,
  error = '',
  onToggleViewOnce,
  onCancel,
  onConfirmSend,
}: ImageSendModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !uploading) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="image-send-title"
        className="w-full max-w-md overflow-hidden rounded-3xl border border-white/[0.1] bg-[#101317] shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--gz-accent-3)]">Ready to send</p>
            <h2 id="image-send-title" className="truncate text-sm font-semibold text-[#f0e9df]">
              {fileName || 'Selected image'}
            </h2>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onCancel}
            aria-label="Cancel image upload"
            className="rounded-xl border border-white/[0.08] p-2 text-[#aaa39a] transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="p-4 sm:p-5">
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#090b0e]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Selected image preview" className="mx-auto max-h-[48dvh] w-full object-contain" />
            {viewOnce && (
              <span className="gz-accent-pill absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold shadow-lg">
                <Flame className="h-3 w-3 text-[#f59e0b]" />
                View once · 10s
              </span>
            )}
            {uploading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/65 text-xs font-medium text-[#f5ebd9]">
                <LoaderCircle className="h-6 w-6 animate-spin text-[var(--gz-accent-3)]" />
                <span>Compressing & uploading…</span>
              </div>
            )}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={viewOnce}
            disabled={uploading}
            onClick={() => onToggleViewOnce(!viewOnce)}
            className={`mt-3.5 flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors disabled:opacity-60 ${
              viewOnce
                ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--foreground)]'
                : 'game-picker-tile border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)] hover:border-[var(--gz-border-strong)]'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
                  viewOnce
                    ? 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]'
                    : 'border-[var(--gz-border)] bg-[var(--gz-surface)] text-[var(--gz-muted)]'
                }`}
              >
                <Flame className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold">View once (10s timer)</span>
                <span className="mt-0.5 block text-[10px] text-[#8b867f]">
                  Protected fullscreen view · erased from storage after closing
                </span>
              </span>
            </span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                viewOnce ? 'bg-[var(--gz-accent-1)]' : 'bg-white/[0.14]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-[#101317] transition-transform ${
                  viewOnce ? 'translate-x-[18px]' : 'translate-x-[3px]'
                }`}
              />
            </span>
          </button>

          {error && (
            <p role="alert" className="mt-3 text-xs text-rose-400">
              {error}
            </p>
          )}

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={onCancel}
              className="h-10 rounded-xl border border-white/[0.08] px-4 text-xs font-medium text-[#b8b1a7] transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={onConfirmSend}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 px-5 text-xs font-semibold text-[#28180d] transition-all hover:brightness-110 disabled:opacity-70"
            >
              {uploading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {uploading ? 'Uploading…' : viewOnce ? 'Send view once' : 'Send image'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
