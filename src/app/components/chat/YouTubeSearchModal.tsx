'use client';

import { Play, Search, X } from 'lucide-react';
import { parseYouTubeShare, type SharedYouTube } from './types';

interface YouTubeSearchModalProps {
  youtubeSearchQuery: string;
  onSearchQueryChange: (value: string) => void;
  youtubeUrlDraft: string;
  onUrlDraftChange: (value: string) => void;
  canShareToChat: boolean;
  onPreview: (video: SharedYouTube) => void;
  onPlayMini: (video: SharedYouTube) => void;
  onShareLink: () => void;
  onClose: () => void;
}

export default function YouTubeSearchModal({
  youtubeSearchQuery,
  onSearchQueryChange,
  youtubeUrlDraft,
  onUrlDraftChange,
  canShareToChat,
  onPreview,
  onPlayMini,
  onShareLink,
  onClose,
}: YouTubeSearchModalProps) {
  const { videoId: youtubeDraftVideoId, playlistId: youtubeDraftPlaylistId } = parseYouTubeShare(youtubeUrlDraft);
  const hasValidShare = Boolean(youtubeDraftVideoId || youtubeDraftPlaylistId);
  const shareObj: SharedYouTube = {
    videoId: youtubeDraftVideoId || '',
    ...(youtubeDraftPlaylistId ? { playlistId: youtubeDraftPlaylistId } : {}),
    title: youtubeDraftPlaylistId && !youtubeDraftVideoId ? 'YouTube playlist' : youtubeDraftPlaylistId ? 'YouTube video + playlist' : 'YouTube video',
  };

  return (
    <div
      className="profile-overlay fixed inset-0 z-[70] grid place-items-center bg-black/75 p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="youtube-search-title"
        className="profile-panel w-full max-w-lg rounded-3xl border border-white/[.1] bg-[#101317] p-5 shadow-2xl sm:p-6"
      >
        <header className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[.17em] text-red-300">YouTube</p>
            <h2 id="youtube-search-title" className="mt-1 text-sm font-semibold">
              Find and share a video
            </h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close YouTube search">
            <X className="h-4 w-4" />
          </button>
        </header>

        <label className="mb-2 block text-[11px] font-medium text-[#c5bfb7]" htmlFor="youtube-search-query">
          Search on YouTube
        </label>
        <div className="flex gap-2">
          <input
            id="youtube-search-query"
            value={youtubeSearchQuery}
            onChange={event => onSearchQueryChange(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && youtubeSearchQuery.trim()) {
                window.open(
                  `https://www.youtube.com/results?search_query=${encodeURIComponent(youtubeSearchQuery.trim())}`,
                  '_blank',
                  'noopener,noreferrer'
                );
              }
            }}
            placeholder="Artist or video name"
            className="h-10 min-w-0 flex-1 rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-red-400/40"
          />
          <a
            href={
              youtubeSearchQuery.trim()
                ? `https://www.youtube.com/results?search_query=${encodeURIComponent(youtubeSearchQuery.trim())}`
                : undefined
            }
            target="_blank"
            rel="noreferrer"
            aria-disabled={!youtubeSearchQuery.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-red-500 px-3 text-[11px] font-semibold text-white aria-disabled:opacity-40"
          >
            <Search className="h-3.5 w-3.5" />
            Search
          </a>
        </div>
        <p className="mt-2 text-[10px] leading-4 text-[#8b867f]">
          Search opens YouTube. Copy a video link and paste it here to preview or share it. No API key needed.
        </p>

        <label className="mb-2 mt-5 block text-[11px] font-medium text-[#c5bfb7]" htmlFor="youtube-video-url">
          Video or playlist link
        </label>
        <input
          id="youtube-video-url"
          type="url"
          inputMode="url"
          value={youtubeUrlDraft}
          onChange={event => onUrlDraftChange(event.target.value)}
          placeholder="https://youtu.be/… or https://youtube.com/playlist?list=…"
          className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-red-400/40"
        />

        {youtubeUrlDraft && !hasValidShare && (
          <p role="alert" className="mt-2 text-[10px] text-rose-300">
            Paste a valid YouTube video or playlist URL.
          </p>
        )}

        {hasValidShare && (
          <div className="mt-4 overflow-hidden rounded-2xl border border-white/[.08] bg-black/15">
            {youtubeDraftVideoId ? (
              <img
                src={`https://i.ytimg.com/vi/${youtubeDraftVideoId}/hqdefault.jpg`}
                alt="YouTube video preview"
                className="aspect-video w-full object-cover"
              />
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-1 bg-white/[0.04] text-xs text-[#d4cdc4]">
                <Play className="h-7 w-7 text-red-400" />
                <span className="font-semibold">YouTube Playlist Ready</span>
                <span className="text-[10px] text-[#8b867f]">{youtubeDraftPlaylistId}</span>
              </div>
            )}
            <div className="flex flex-wrap gap-2 p-3">
              <button
                type="button"
                onClick={() => onPreview(shareObj)}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/[.1] px-3 text-[11px] text-[#d4cdc4] hover:bg-white/[.05]"
              >
                <Play className="h-3.5 w-3.5" />
                Preview
              </button>
              <button
                type="button"
                onClick={() => onPlayMini(shareObj)}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-red-500 px-3 text-[11px] font-semibold text-white"
              >
                <Play className="h-3.5 w-3.5" />
                Play in mini player
              </button>
              <button
                type="button"
                onClick={onShareLink}
                disabled={!canShareToChat}
                className="ml-auto inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 px-3 text-[11px] font-semibold text-[#28180d] disabled:opacity-40"
              >
                Share to chat
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
