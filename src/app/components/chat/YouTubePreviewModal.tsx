'use client';

import { CirclePlay as Youtube, Play, X } from 'lucide-react';
import type { SharedYouTube } from './types';

interface YouTubePreviewModalProps {
  video: SharedYouTube;
  onShare: (videoId: string) => void;
  onPlayFloating: (video: SharedYouTube) => void;
  onClose: () => void;
}

export default function YouTubePreviewModal({
  video,
  onShare,
  onPlayFloating,
  onClose,
}: YouTubePreviewModalProps) {
  return (
    <div
      className="profile-overlay fixed inset-0 z-[75] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="youtube-preview-title"
        className="profile-panel w-full max-w-2xl overflow-hidden rounded-3xl border border-white/[.1] bg-[#101317] shadow-2xl"
      >
        <header className="flex items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-2">
            <Youtube className="h-4 w-4 shrink-0 text-red-400" />
            <h2 id="youtube-preview-title" className="truncate text-sm font-semibold">
              {video.title}
            </h2>
          </div>
          <button onClick={onClose} aria-label="Close YouTube preview" className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="aspect-video bg-black">
          <iframe
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${video.videoId}?playsinline=1&rel=0`}
            title="YouTube video preview"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
        <footer className="flex flex-wrap justify-end gap-2 p-4">
          <button onClick={() => onShare(video.videoId)} className="h-9 rounded-xl border border-white/[.1] px-3 text-[11px] text-[#d4cdc4]">
            Share to chat
          </button>
          <button
            onClick={() => onPlayFloating(video)}
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-red-500 px-3 text-[11px] font-semibold text-white"
          >
            <Play className="h-3.5 w-3.5" />
            Play floating
          </button>
        </footer>
      </section>
    </div>
  );
}
