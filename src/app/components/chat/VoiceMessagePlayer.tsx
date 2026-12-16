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
  const probingDurationRef = useRef(false);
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

  const readValidDuration = (el: HTMLAudioElement) => {
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
      return true;
    }
    if (el.seekable && el.seekable.length > 0) {
      const end = el.seekable.end(el.seekable.length - 1);
      if (Number.isFinite(end) && end > 0) {
        setDuration(end);
        return true;
      }
    }
    return false;
  };

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    onActivate();
    if (!el.paused) {
      el.pause();
    } else {
      void el.play().catch(() => {});
    }
  };

  const maxDuration = duration > 0 ? duration : Math.max(1, currentTime);
  const progress = maxDuration > 0 ? Math.min(100, (currentTime / maxDuration) * 100) : 0;

  return (
    <div
      onClick={event => event.stopPropagation()}
      className="mt-1 flex w-[228px] max-w-full items-center gap-2.5 rounded-2xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 py-2 sm:w-[252px]"
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={e => {
          const el = e.currentTarget;
          if (!readValidDuration(el) && !probingDurationRef.current) {
            // Fix Chromium MediaRecorder WebM blobs whose initial duration is Infinity
            probingDurationRef.current = true;
            el.currentTime = 1e7;
          }
        }}
        onDurationChange={e => {
          readValidDuration(e.currentTarget);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={e => {
          const el = e.currentTarget;
          if (probingDurationRef.current) {
            probingDurationRef.current = false;
            readValidDuration(el);
            el.currentTime = 0;
            setCurrentTime(0);
            return;
          }
          readValidDuration(el);
          setCurrentTime(el.currentTime);
        }}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
        className="ios-send-btn grid h-8 w-8 shrink-0 place-items-center rounded-full shadow-sm transition-transform active:scale-95"
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <div className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
            {[40, 85, 55, 100, 65].map((h, idx) => (
              <span
                key={idx}
                className={`w-[2.5px] rounded-full bg-[var(--gz-accent-3)] transition-all duration-200 ${
                  playing ? 'animate-pulse' : 'opacity-45'
                }`}
                style={{
                  height: playing ? `${h}%` : `${Math.max(28, h * 0.45)}%`,
                  animationDelay: `${idx * 110}ms`,
                }}
              />
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={maxDuration}
            step={0.05}
            value={Math.min(currentTime, maxDuration)}
            onChange={e => {
              const next = Number(e.target.value);
              setCurrentTime(next);
              if (audioRef.current) audioRef.current.currentTime = next;
            }}
            aria-label="Seek voice message"
            className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full accent-[var(--gz-accent-1)]"
            style={{
              background: `linear-gradient(to right, var(--accent) ${progress}%, var(--glass-border-strong) ${progress}%)`,
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[9.5px] font-medium tabular-nums text-[var(--text-secondary)]">
          <span>{fmtSec(currentTime)}</span>
          <span>{duration > 0 ? fmtSec(duration) : '0:00'}</span>
        </div>
      </div>
    </div>
  );
}
