'use client';

import { Flame, Send, X } from 'lucide-react';

interface ImageSendModalProps {
  previewUrl: string;
  fileName: string;
  viewOnce: boolean;
  onToggleViewOnce: (next: boolean) => void;
  onCancel: () => void;
  onConfirmSend: () => void;
}

export default function ImageSendModal({
  previewUrl,
  fileName,
  viewOnce,
  onToggleViewOnce,
  onCancel,
  onConfirmSend,
}: ImageSendModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="image-send-title"
        className="w-full max-w-md overflow-hidden rounded-3xl border border-white/[0.1] bg-[#101317] shadow-[0_28px_90px_rgba(0,0,0,0.65)]"
      >
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c8874e]">Ready to send</p>
            <h2 id="image-send-title" className="truncate text-sm font-semibold text-[#f0e9df]">
              {fileName || 'Selected image'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel image upload"
            className="rounded-xl border border-white/[0.08] p-2 text-[#aaa39a] transition-colors hover:bg-white/[0.05] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="p-4 sm:p-5">
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#090b0e]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Selected image preview" className="mx-auto max-h-[48dvh] w-full object-contain" />
            {viewOnce && (
              <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border border-amber-300/45 bg-[#1b140d] px-2.5 py-1 text-[10px] font-semibold text-amber-200 shadow-lg">
                <Flame className="h-3 w-3 text-[#f59e0b]" />
                View once · 10s
              </span>
            )}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={viewOnce}
            onClick={() => onToggleViewOnce(!viewOnce)}
            className={`mt-3.5 flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
              viewOnce
                ? 'border-amber-300/45 bg-amber-400/[0.1] text-[#f4e9da]'
                : 'border-white/[0.08] bg-[#161a20] text-[#cfc7bd] hover:border-white/[0.15]'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
                  viewOnce
                    ? 'border-amber-300/40 bg-amber-400/20 text-[#f5b55e]'
                    : 'border-white/[0.08] bg-white/[0.03] text-[#8b867f]'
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
                viewOnce ? 'bg-amber-400' : 'bg-white/[0.14]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-[#101317] transition-transform ${
                  viewOnce ? 'translate-x-[18px]' : 'translate-x-[3px]'
                }`}
              />
            </span>
          </button>

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="h-10 rounded-xl border border-white/[0.08] px-4 text-xs font-medium text-[#b8b1a7] transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirmSend}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 px-5 text-xs font-semibold text-[#28180d] transition-all hover:brightness-110"
            >
              <Send className="h-3.5 w-3.5" />
              {viewOnce ? 'Send view once' : 'Send image'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
