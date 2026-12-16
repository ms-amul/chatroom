'use client';

import { useEffect, useState } from 'react';

export type GameToastMood = 'tease' | 'hype' | 'oops' | 'win';

export interface GameToastEvent {
  id: string | number;
  mood: GameToastMood;
  title: string;
  subtitle?: string;
  fallbackEmoji: string;
}

const STICKER_QUERIES: Record<GameToastMood, string> = {
  tease: 'laughing taunt',
  hype: 'fire lets go hype',
  oops: 'oops shocked fail',
  win: 'trophy celebration winner',
};

const stickerCache = new Map<GameToastMood, string[]>();
const stickerInflight = new Map<GameToastMood, Promise<string[]>>();

async function loadMoodStickers(mood: GameToastMood, token?: string | null): Promise<string[]> {
  const cached = stickerCache.get(mood);
  if (cached) return cached;
  if (!token) return [];
  const existing = stickerInflight.get(mood);
  if (existing) return existing;

  const p = fetch(
    `/api/chat/giphy?type=stickers&q=${encodeURIComponent(STICKER_QUERIES[mood])}&limit=8`,
    { headers: { Authorization: `Bearer ${token}` } }
  )
    .then(async res => {
      if (!res.ok) return [] as string[];
      const data = (await res.json()) as { gifs?: Array<{ previewUrl?: string; url?: string }> };
      const urls = (data.gifs || [])
        .map(g => g.previewUrl || g.url || '')
        .filter(Boolean);
      if (urls.length > 0) stickerCache.set(mood, urls);
      return urls;
    })
    .catch(() => [] as string[])
    .finally(() => {
      stickerInflight.delete(mood);
    });
  stickerInflight.set(mood, p);
  return p;
}

export default function LiveGameToast({
  event,
  token,
}: {
  event: GameToastEvent | null;
  token?: string | null;
}) {
  const [stickerUrl, setStickerUrl] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!event) return;
    let active = true;
    const showTimer = window.setTimeout(() => {
      if (active) setVisible(true);
    }, 10);
    const hideTimer = window.setTimeout(() => {
      if (active) setVisible(false);
    }, 2800);

    const cached = stickerCache.get(event.mood);
    if (cached && cached.length > 0) {
      const idx = Math.abs(String(event.id).length + event.title.length) % cached.length;
      window.setTimeout(() => {
        if (active) setStickerUrl(cached[idx]);
      }, 0);
    } else {
      window.setTimeout(() => {
        if (active) setStickerUrl(null);
      }, 0);
      void loadMoodStickers(event.mood, token).then(urls => {
        if (!active || urls.length === 0) return;
        setStickerUrl(urls[Math.floor(Math.random() * urls.length)]);
      });
    }

    return () => {
      active = false;
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [event, token]);

  if (!event || !visible) return null;

  const moodBorder =
    event.mood === 'win'
      ? 'border-emerald-400/60 shadow-[0_12px_36px_rgba(16,185,129,0.28)]'
      : event.mood === 'tease'
        ? 'border-amber-400/55 shadow-[0_12px_36px_rgba(245,158,11,0.25)]'
        : event.mood === 'oops'
          ? 'border-rose-400/55 shadow-[0_12px_36px_rgba(244,63,94,0.25)]'
          : 'border-[var(--gz-accent-border)] shadow-[0_12px_36px_var(--gz-accent-glow)]';

  return (
    <div className="pointer-events-none fixed left-1/2 top-4 z-40 w-[min(92vw,320px)] -translate-x-1/2">
      <div
        className={`card-deal-in flex items-center gap-3 rounded-2xl border bg-[var(--gz-surface)]/95 px-3 py-2 backdrop-blur-md ${moodBorder}`}
      >
        <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-transparent">
          {stickerUrl ? (
            <img src={stickerUrl} alt="" className="h-12 w-12 object-contain" />
          ) : (
            <span className="game-dice-tumble text-2xl leading-none">{event.fallbackEmoji}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-[var(--foreground)]">{event.title}</p>
          {event.subtitle && (
            <p className="truncate text-[10.5px] text-[var(--gz-muted)]">{event.subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
}
