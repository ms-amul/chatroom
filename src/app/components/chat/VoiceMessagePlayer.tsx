'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

function fmtSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

export default function VoiceMessagePlayer({
  src,
  isActive,
  onActivate,
}: {
  src: string;
  isActive: boolean;
  onActivate: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!isActive && !el.paused) {
      el.pause();
    }
  }, [isActive]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    onActivate();
    if (!el.paused) {
      el.pause();
    } else {
      void el.play().catch(() => setPlaying(false));
    }
  };

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      onClick={event => event.stopPropagation()}
      className="mt-1 flex w-[220px] max-w-full items-center gap-2 rounded-2xl border border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] px-2.5 py-1.5 sm:w-[244px]"
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={e => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d)) setDuration(d);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
        className="ios-send-btn grid h-7 w-7 shrink-0 place-items-center rounded-full text-white"
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-1.5">
          <div className="flex h-3 items-end gap-0.5" aria-hidden="true">
            {[45, 85, 60, 100, 55].map((h, idx) => (
              <span
                key={idx}
                className={`w-0.5 rounded-full bg-[var(--gz-accent-3)] transition-all ${
                  playing ? 'animate-pulse' : 'opacity-50'
                }`}
                style={{
                  height: playing ? `${h}%` : `${Math.max(30, h * 0.55)}%`,
                  animationDelay: `${idx * 120}ms`,
                }}
              />
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.05}
            value={currentTime}
            onChange={e => {
              const next = Number(e.target.value);
              setCurrentTime(next);
              if (audioRef.current) audioRef.current.currentTime = next;
            }}
            aria-label="Seek voice message"
            className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-[var(--gz-border-strong)] accent-[var(--gz-accent-1)]"
            style={{
              background: `linear-gradient(to right, var(--gz-accent-1) ${progress}%, var(--gz-border-strong) ${progress}%)`,
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[9px] tabular-nums text-[var(--gz-muted)]">
          <span>{fmtSec(currentTime)}</span>
          <span>{duration > 0 ? fmtSec(duration) : 'Voice'}</span>
        </div>
      </div>
    </div>
  );
}
