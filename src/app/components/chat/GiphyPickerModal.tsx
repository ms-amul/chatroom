'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LoaderCircle, Search, Sparkles, X } from 'lucide-react';
import type { GiphyGifResult } from '@/app/api/chat/giphy/route';

interface GiphyPickerModalProps {
  token: string;
  onSelectGif: (gif: GiphyGifResult) => Promise<void> | void;
  onClose: () => void;
}

const QUICK_TAGS = ['Trending', 'Haha', 'Love', 'Celebrate', 'Wave', 'Dance', 'Shocked', 'Sad'] as const;
const PAGE_SIZE = 24;

export default function GiphyPickerModal({ token, onSelectGif, onClose }: GiphyPickerModalProps) {
  const [query, setQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string>('Trending');
  const [gifs, setGifs] = useState<GiphyGifResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [totalCount, setTotalCount] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchGifs = useCallback(
    async (searchText: string, offset = 0, append = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const params = new URLSearchParams({
          limit: String(PAGE_SIZE),
          offset: String(offset),
        });
        if (searchText.trim()) {
          params.set('q', searchText.trim());
        }

        const response = await fetch(`/api/chat/giphy?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const data = (await response.json()) as {
          gifs?: GiphyGifResult[];
          totalCount?: number;
          error?: string;
        };

        if (!response.ok) {
          throw new Error(data.error || 'Unable to load GIFs.');
        }

        const nextGifs = Array.isArray(data.gifs) ? data.gifs : [];
        setGifs(current => {
          if (!append) return nextGifs;
          const seen = new Set(current.map(item => item.id));
          return [...current, ...nextGifs.filter(item => !seen.has(item.id))];
        });
        setTotalCount(typeof data.totalCount === 'number' ? data.totalCount : nextGifs.length);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Unable to load GIFs.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [token]
  );

  useEffect(() => {
    inputRef.current?.focus();
    const timer = window.setTimeout(() => {
      const effectiveQuery = query.trim();
      void fetchGifs(effectiveQuery, 0, false);
    }, query.trim() ? 320 : 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fetchGifs, query]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleTagClick = (tag: string) => {
    setActiveTag(tag);
    setQuery(tag === 'Trending' ? '' : tag);
  };

  const handlePick = async (gif: GiphyGifResult) => {
    if (sendingId) return;
    setSendingId(gif.id);
    try {
      await onSelectGif(gif);
    } finally {
      setSendingId(null);
    }
  };

  const hasMore = gifs.length > 0 && gifs.length < totalCount;

  return (
    <div
      className="profile-overlay fixed inset-0 z-[70] grid place-items-center bg-black/75 p-3 sm:p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="giphy-picker-title"
        className="profile-panel flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-white/[.1] bg-[#101317] shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-white/[.08] px-5 py-4">
          <div>
            <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[.17em] text-[var(--gz-accent-3)]">
              <Sparkles className="h-3 w-3" />
              GIPHY
            </p>
            <h2 id="giphy-picker-title" className="mt-0.5 text-sm font-semibold">
              Search and send a GIF
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]"
            aria-label="Close GIPHY picker"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="shrink-0 space-y-2.5 border-b border-white/[.06] px-5 py-3">
          <form
            onSubmit={event => {
              event.preventDefault();
              void fetchGifs(query.trim(), 0, false);
            }}
            className="relative"
          >
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b867f]" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={event => {
                setQuery(event.target.value);
                if (!event.target.value.trim()) setActiveTag('Trending');
                else setActiveTag('');
              }}
              placeholder="Search GIFs (reactions, memes, moods…)"
              className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] pl-10 pr-9 text-base outline-none transition-colors placeholder:text-[var(--gz-muted)] sm:text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveTag('Trending');
                }}
                aria-label="Clear GIF search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#8b867f] hover:bg-white/[.06] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </form>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
            {QUICK_TAGS.map(tag => {
              const selected = (tag === 'Trending' && !query.trim()) || activeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleTagClick(tag)}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    selected
                      ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                      : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-h-[240px] flex-1 overflow-y-auto px-4 py-3 sm:px-5">
          {loading ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[4/3] animate-pulse rounded-xl border border-white/[.06] bg-white/[.04]"
                />
              ))}
            </div>
          ) : error ? (
            <div className="flex h-52 flex-col items-center justify-center gap-2 text-center">
              <p className="text-xs text-rose-300">{error}</p>
              <button
                type="button"
                onClick={() => void fetchGifs(query.trim(), 0, false)}
                className="rounded-xl border border-white/[.1] px-3 py-1.5 text-[11px] font-medium text-[#e7e1d9] hover:bg-white/[.06]"
              >
                Try again
              </button>
            </div>
          ) : gifs.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center gap-1 text-center">
              <p className="text-xs font-medium text-[#d4cdc4]">No GIFs found</p>
              <p className="text-[11px] text-[#8b867f]">Try another keyword or pick a quick mood above.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {gifs.map(gif => {
                  const isSending = sendingId === gif.id;
                  return (
                    <button
                      key={gif.id}
                      type="button"
                      disabled={Boolean(sendingId)}
                      onClick={() => void handlePick(gif)}
                      title={gif.title}
                      aria-label={`Send GIF: ${gif.title}`}
                      className="ios-glass-tile group relative aspect-[4/3] overflow-hidden rounded-xl border border-white/[.08] bg-black/25 text-left transition-colors disabled:opacity-60"
                    >
                      <img
                        src={gif.previewUrl}
                        alt={gif.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      {isSending && (
                        <div className="absolute inset-0 grid place-items-center bg-black/55">
                          <LoaderCircle className="h-5 w-5 animate-spin text-[var(--gz-accent-3)]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
              {hasMore && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void fetchGifs(query.trim(), gifs.length, true)}
                    className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/[.1] bg-white/[.04] px-4 text-[11px] font-semibold text-[#e7e1d9] hover:bg-white/[.08] disabled:opacity-50"
                  >
                    {loadingMore && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                    Load more GIFs
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between border-t border-white/[.07] px-5 py-2.5 text-[10px] text-[#8b867f]">
          <span>Tap any GIF to send immediately</span>
          <span className="font-semibold tracking-wider text-[#aaa39a]">Powered by GIPHY</span>
        </footer>
      </section>
    </div>
  );
}
