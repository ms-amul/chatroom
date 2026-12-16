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
      className="profile-overlay fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !uploading) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="image-send-title"
        className="ios-glass-panel w-full max-w-md overflow-hidden rounded-3xl"
      >
        <header className="ios-glass-panel-header flex items-center justify-between px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-text)]">Ready to send</p>
            <h2 id="image-send-title" className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {fileName || 'Selected image'}
            </h2>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onCancel}
            aria-label="Cancel image upload"
            className="rounded-xl border border-[var(--glass-border)] p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="p-4 sm:p-5">
          <div className="relative overflow-hidden rounded-2xl border border-[var(--glass-border)] bg-[var(--surface-secondary)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Selected image preview" className="mx-auto max-h-[48dvh] w-full object-contain" />
            {viewOnce && (
              <span className="gz-accent-pill absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold shadow-lg">
                <Flame className="h-3 w-3 text-[var(--accent)]" />
                View once · 10s
              </span>
            )}
            {uploading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/65 text-xs font-medium text-white">
                <LoaderCircle className="h-6 w-6 animate-spin text-[var(--accent)]" />
                <span>Compressing &amp; uploading…</span>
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
                ? 'border-[var(--accent)] bg-[var(--accent-soft-2)] text-[var(--text-primary)]'
                : 'game-picker-tile border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:border-[var(--glass-border-strong)]'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
                  viewOnce
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--glass-border)] bg-[var(--surface-primary)] text-[var(--text-secondary)]'
                }`}
              >
                <Flame className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-[var(--text-primary)]">View once (10s timer)</span>
                <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">
                  Protected fullscreen view · erased from storage after closing
                </span>
              </span>
            </span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                viewOnce ? 'bg-[var(--accent)]' : 'bg-[var(--glass-border-strong)]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                  viewOnce ? 'translate-x-[18px]' : 'translate-x-[3px]'
                }`}
              />
            </span>
          </button>

          {error && (
            <p role="alert" className="mt-3 text-xs text-[var(--danger)]">
              {error}
            </p>
          )}

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={onCancel}
              className="h-10 rounded-xl border border-[var(--glass-border-strong)] px-4 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={onConfirmSend}
              className="ios-send-btn inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold disabled:opacity-70"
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
