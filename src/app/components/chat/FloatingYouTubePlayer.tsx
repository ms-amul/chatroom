'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import {
  CirclePlay as Youtube,
  GripHorizontal,
  Minimize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Users,
  X,
} from 'lucide-react';
import type { SharedYouTube } from './types';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  nextVideo: () => void;
  previousVideo: () => void;
  playVideoAt?: (index: number) => void;
  getPlaylistIndex?: () => number;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  loadPlaylist: (opts: { list: string; listType: string; index?: number; startSeconds?: number }) => void;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement | string,
    opts: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (ev: { target: YTPlayerInstance }) => void;
        onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

let ytApiPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeApi(): Promise<YTGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  const win = window as unknown as { YT?: YTGlobal; onYouTubeIframeAPIReady?: () => void };
  if (win.YT?.Player) {
    return Promise.resolve(win.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal>((resolve, reject) => {
    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (win.YT?.Player) resolve(win.YT);
      else reject(new Error('YouTube API unavailable'));
    };
    const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube IFrame API'));
      };
      document.head.appendChild(script);
    }
    window.setTimeout(() => {
      if (win.YT?.Player) resolve(win.YT);
    }, 2000);
  });

  return ytApiPromise;
}

function formatYtTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export interface YouTubePlayerControls {
  play: () => void;
  pause: () => void;
  seekTo: (time: number) => void;
  next: () => void;
  prev: () => void;
  playVideoAt: (index: number) => void;
  getPlaylistIndex: () => number;
  getCurrentTime: () => number;
}

interface FloatingYouTubePlayerProps {
  youtubePlayer: SharedYouTube;
  youtubePlayerMinimized: boolean;
  youtubePlaying: boolean;
  youtubePos: { x: number; y: number } | null;
  youtubeCardRef: RefObject<HTMLElement | null>;
  playerControlsRef?: RefObject<YouTubePlayerControls | null>;
  syncedPeerName?: string | null;
  onStartDrag: (event: ReactPointerEvent<HTMLElement>) => void;
  onPlayingChange: (playing: boolean) => void;
  onTogglePlay: () => void;
  onSeek?: (seconds: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onMinimize: () => void;
  onClose: () => void;
}

export default function FloatingYouTubePlayer({
  youtubePlayer,
  youtubePlayerMinimized,
  youtubePlaying,
  youtubePos,
  youtubeCardRef,
  playerControlsRef,
  syncedPeerName,
  onStartDrag,
  onPlayingChange,
  onTogglePlay,
  onSeek,
  onPrev,
  onNext,
  onMinimize,
  onClose,
}: FloatingYouTubePlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const readyRef = useRef(false);
  const wantPlayingRef = useRef(youtubePlaying);
  const lastVisibilityChangeAtRef = useRef(0);
  const seekingRef = useRef(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const hasPlaylist = Boolean(youtubePlayer.playlistId);

  useEffect(() => {
    wantPlayingRef.current = youtubePlaying;
  }, [youtubePlaying]);

  // Expose imperative controls to ChatRoom (for dock controls & DM sync)
  useEffect(() => {
    if (!playerControlsRef) return;
    playerControlsRef.current = {
      play: () => {
        if (readyRef.current) playerRef.current?.playVideo();
      },
      pause: () => {
        if (readyRef.current) playerRef.current?.pauseVideo();
      },
      seekTo: (sec: number) => {
        if (readyRef.current) {
          playerRef.current?.seekTo(sec, true);
          setCurrentTime(sec);
        }
      },
      next: () => {
        if (readyRef.current) playerRef.current?.nextVideo();
      },
      prev: () => {
        if (readyRef.current) playerRef.current?.previousVideo();
      },
      playVideoAt: (index: number) => {
        if (readyRef.current) playerRef.current?.playVideoAt?.(index);
      },
      getPlaylistIndex: () =>
        readyRef.current && playerRef.current?.getPlaylistIndex ? playerRef.current.getPlaylistIndex() : 0,
      getCurrentTime: () => (readyRef.current && playerRef.current ? playerRef.current.getCurrentTime() || 0 : 0),
    };
    return () => {
      if (playerControlsRef) playerControlsRef.current = null;
    };
  }, [playerControlsRef]);

  // Mount / update official YouTube IFrame API player with controls=0
  useEffect(() => {
    let active = true;
    const container = hostRef.current;
    if (!container) return;

    const mountPlayer = async () => {
      const YT = await loadYouTubeIframeApi().catch(() => null);
      if (!active || !YT || !hostRef.current) return;

      if (playerRef.current && readyRef.current) {
        if (youtubePlayer.playlistId && !youtubePlayer.videoId) {
          playerRef.current.loadPlaylist({ list: youtubePlayer.playlistId, listType: 'playlist' });
        } else if (youtubePlayer.videoId) {
          playerRef.current.loadVideoById(youtubePlayer.videoId, 0);
        }
        return;
      }

      hostRef.current.innerHTML = '';
      const mountEl = document.createElement('div');
      mountEl.className = 'h-full w-full';
      hostRef.current.appendChild(mountEl);

      const playerVars: Record<string, string | number> = {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        origin: window.location.origin,
      };
      if (youtubePlayer.playlistId) {
        playerVars.list = youtubePlayer.playlistId;
        if (!youtubePlayer.videoId) {
          playerVars.listType = 'playlist';
        }
      }

      playerRef.current = new YT.Player(mountEl, {
        width: '100%',
        height: '100%',
        ...(youtubePlayer.videoId ? { videoId: youtubePlayer.videoId } : {}),
        playerVars,
        events: {
          onReady: event => {
            if (!active) return;
            readyRef.current = true;
            if (wantPlayingRef.current) {
              try {
                event.target.playVideo();
              } catch {
                // Mobile browsers may block unmuted autoplay after async script load.
              }
              // If mobile browser blocked autoplay (stays unstarted/cued/paused), reflect paused state so user's tap triggers playVideo()
              window.setTimeout(() => {
                if (!active || !playerRef.current) return;
                const st = playerRef.current.getPlayerState?.();
                if (st !== 1 && st !== 3) {
                  onPlayingChange(false);
                }
              }, 450);
            }
            const d = event.target.getDuration?.() || 0;
            if (d > 0) setDuration(d);
          },
          onStateChange: event => {
            if (!active) return;
            const state = event.data;
            const d = event.target.getDuration?.() || 0;
            if (d > 0) setDuration(d);
            if (state === 1 || state === 3) {
              onPlayingChange(true);
            } else if (state === 2) {
              const recentVisibilityFlip = Date.now() - lastVisibilityChangeAtRef.current < 1600;
              if ((document.hidden || recentVisibilityFlip) && wantPlayingRef.current) {
                event.target.playVideo();
              } else {
                onPlayingChange(false);
              }
            } else if (state === 5 || state === -1) {
              onPlayingChange(false);
            } else if (state === 0 && !hasPlaylist) {
              onPlayingChange(false);
            }
          },
        },
      });
    };

    void mountPlayer();

    return () => {
      active = false;
    };
  }, [youtubePlayer.videoId, youtubePlayer.playlistId, hasPlaylist, onPlayingChange]);

  // Destroy player only on unmount (closing the floating player)
  useEffect(() => {
    return () => {
      readyRef.current = false;
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore teardown errors.
      }
      playerRef.current = null;
    };
  }, []);

  // Poll timeline progress cleanly every 500ms while playing
  useEffect(() => {
    if (!youtubePlaying) return;
    const timer = window.setInterval(() => {
      if (!readyRef.current || !playerRef.current || seekingRef.current) return;
      const t = playerRef.current.getCurrentTime?.() || 0;
      const d = playerRef.current.getDuration?.() || 0;
      setCurrentTime(t);
      if (d > 0) setDuration(d);
    }, 500);
    return () => window.clearInterval(timer);
  }, [youtubePlaying]);

  // Auto-resume on tab/app visibility switch when user expects playback
  useEffect(() => {
    const timers: number[] = [];
    const clearTimers = () => {
      while (timers.length) {
        const id = timers.pop();
        if (id) window.clearTimeout(id);
      }
    };
    const assertPlay = () => {
      if (!readyRef.current || !playerRef.current || !wantPlayingRef.current) return;
      try {
        playerRef.current.playVideo();
      } catch {
        // Ignore browser autoplay restrictions.
      }
    };
    const onVisibility = () => {
      lastVisibilityChangeAtRef.current = Date.now();
      clearTimers();
      if (!wantPlayingRef.current) return;
      assertPlay();
      timers.push(window.setTimeout(assertPlay, 100));
      timers.push(window.setTimeout(assertPlay, 350));
      timers.push(window.setTimeout(assertPlay, 900));
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onVisibility);
    return () => {
      clearTimers();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onVisibility);
    };
  }, []);

  const handleSeekInput = useCallback(
    (nextTime: number) => {
      setCurrentTime(nextTime);
      if (readyRef.current) {
        playerRef.current?.seekTo(nextTime, true);
      }
      onSeek?.(nextTime);
    },
    [onSeek]
  );

  // MediaSession lockscreen & notification controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported MediaSession action.
      }
    };
    try {
      const thumbUrl = youtubePlayer.videoId
        ? `https://i.ytimg.com/vi/${youtubePlayer.videoId}/hqdefault.jpg`
        : '/icons/icon-512x512.png';
      navigator.mediaSession.metadata = new MediaMetadata({
        title: youtubePlayer.title || (hasPlaylist ? 'YouTube Playlist' : 'YouTube Video'),
        artist: syncedPeerName ? `Watch with ${syncedPeerName}` : 'GosZip Player',
        album: hasPlaylist ? 'Playlist Queue' : 'Watch Together',
        artwork: [
          { src: thumbUrl, sizes: '480x360', type: 'image/jpeg' },
          { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      navigator.mediaSession.playbackState = youtubePlaying ? 'playing' : 'paused';
      if (duration > 0 && typeof navigator.mediaSession.setPositionState === 'function') {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: 1,
          position: Math.min(duration, Math.max(0, currentTime)),
        });
      }
      setHandler('play', () => {
        if (!wantPlayingRef.current) onTogglePlay();
      });
      setHandler('pause', () => {
        if (wantPlayingRef.current) onTogglePlay();
      });
      setHandler('seekto', details => {
        if (typeof details.seekTime === 'number') handleSeekInput(details.seekTime);
      });
      setHandler('stop', onClose);
      if (hasPlaylist) {
        setHandler('previoustrack', onPrev);
        setHandler('nexttrack', onNext);
      } else {
        setHandler('previoustrack', null);
        setHandler('nexttrack', null);
      }
    } catch {
      // Ignore MediaSession restrictions.
    }
    return () => {
      if (!('mediaSession' in navigator)) return;
      setHandler('play', null);
      setHandler('pause', null);
      setHandler('seekto', null);
      setHandler('stop', null);
      setHandler('previoustrack', null);
      setHandler('nexttrack', null);
    };
  }, [
    youtubePlayer.videoId,
    youtubePlayer.title,
    youtubePlaying,
    hasPlaylist,
    syncedPeerName,
    duration,
    currentTime,
    onTogglePlay,
    handleSeekInput,
    onPrev,
    onNext,
    onClose,
  ]);

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <aside
      ref={youtubeCardRef}
      style={youtubePlayerMinimized ? undefined : youtubePos ? { left: youtubePos.x, top: youtubePos.y } : undefined}
      className={
        youtubePlayerMinimized
          ? 'pointer-events-none fixed bottom-0 right-0 z-[1] h-[1px] w-[1px] overflow-hidden opacity-[0.002]'
          : `youtube-floating-player ios-glass-panel fixed z-[65] w-[min(92vw,360px)] overflow-hidden rounded-2xl shadow-2xl ${
              youtubePos ? '' : 'bottom-4 right-4'
            }`
      }
      aria-label="Floating YouTube player"
    >
      <header
        onPointerDown={onStartDrag}
        className={
          youtubePlayerMinimized
            ? 'hidden'
            : 'flex h-9 cursor-grab touch-none select-none items-center gap-1.5 px-2.5 active:cursor-grabbing'
        }
        title="Drag player"
      >
        <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
        <Youtube className="h-3.5 w-3.5 shrink-0 text-red-500" />
        <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-[var(--text-primary)]">
          {youtubePlayer.title}
        </span>
        {syncedPeerName && (
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--accent-text)]"
            title={`Synced with ${syncedPeerName}`}
          >
            <Users className="h-2.5 w-2.5" />
            Sync
          </span>
        )}
        <button
          type="button"
          onClick={onMinimize}
          className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--glass-background-hover)] hover:text-[var(--text-primary)]"
          aria-label="Minimize player"
          title="Minimize to dock"
        >
          <Minimize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--glass-background-hover)] hover:text-[var(--text-primary)]"
          aria-label="Stop and close player"
          title="Close player"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </header>

      <div className="relative aspect-video bg-black">
        <div ref={hostRef} className="h-full w-full pointer-events-none" />
        {!youtubePlayerMinimized && (
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={youtubePlaying ? 'Pause video' : 'Play video'}
            className="absolute inset-0 z-10 grid cursor-pointer place-items-center bg-transparent"
          >
            {!youtubePlaying && (
              <span className="grid h-12 w-12 place-items-center rounded-full bg-red-600/95 text-white shadow-xl ring-2 ring-white/25 transition-transform hover:scale-105">
                <Play className="h-5 w-5 translate-x-[1px] fill-current" />
              </span>
            )}
          </button>
        )}
      </div>

      {!youtubePlayerMinimized && (
        <div className="flex items-center gap-2 border-t border-[var(--glass-border)] bg-[var(--surface-primary)] px-2.5 py-2">
          {hasPlaylist && (
            <button
              type="button"
              onClick={onPrev}
              className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
              aria-label="Previous video"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onTogglePlay}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--cta-bg)] text-[var(--cta-text)] transition-opacity hover:opacity-90"
            aria-label={youtubePlaying ? 'Pause video' : 'Play video'}
          >
            {youtubePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
          </button>
          {hasPlaylist && (
            <button
              type="button"
              onClick={onNext}
              className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
              aria-label="Next video"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="shrink-0 text-[10px] font-medium tabular-nums text-[var(--text-secondary)]">
            {formatYtTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(duration))}
            value={Math.min(Math.floor(duration || 1), Math.floor(currentTime))}
            onPointerDown={() => {
              seekingRef.current = true;
            }}
            onPointerUp={() => {
              seekingRef.current = false;
            }}
            onChange={event => handleSeekInput(Number(event.target.value))}
            aria-label="YouTube timeline"
            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--accent)]"
            style={{
              background: `linear-gradient(to right, var(--accent) ${progressPct}%, var(--surface-secondary) ${progressPct}%)`,
            }}
          />
          <span className="shrink-0 text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
            {formatYtTime(duration)}
          </span>
        </div>
      )}
    </aside>
  );
}
