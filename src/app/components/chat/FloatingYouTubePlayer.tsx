'use client';

import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import {
  CirclePlay as Youtube,
  GripHorizontal,
  Minimize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { youtubeEmbedUrl, type SharedYouTube } from './types';

interface FloatingYouTubePlayerProps {
  youtubePlayer: SharedYouTube;
  youtubePlayerMinimized: boolean;
  youtubePlaying: boolean;
  youtubePos: { x: number; y: number } | null;
  youtubeCardRef: RefObject<HTMLElement | null>;
  youtubeIframeRef: RefObject<HTMLIFrameElement | null>;
  onStartDrag: (event: ReactPointerEvent<HTMLElement>) => void;
  onPlayingChange: (playing: boolean) => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onMinimize: () => void;
  onClose: () => void;
  onIframeLoad: () => void;
}

export default function FloatingYouTubePlayer({
  youtubePlayer,
  youtubePlayerMinimized,
  youtubePlaying,
  youtubePos,
  youtubeCardRef,
  youtubeIframeRef,
  onStartDrag,
  onPlayingChange,
  onTogglePlay,
  onPrev,
  onNext,
  onMinimize,
  onClose,
  onIframeLoad,
}: FloatingYouTubePlayerProps) {
  const wantPlayingRef = useRef(youtubePlaying);
  const lastVisibilityChangeAtRef = useRef(0);
  const hasPlaylist = Boolean(youtubePlayer.playlistId);

  useEffect(() => {
    wantPlayingRef.current = youtubePlaying;
  }, [youtubePlaying]);

  useEffect(() => {
    const timers: number[] = [];
    const clearTimers = () => {
      while (timers.length) {
        const id = timers.pop();
        if (id) window.clearTimeout(id);
      }
    };
    const postPlay = () => {
      const win = youtubeIframeRef.current?.contentWindow;
      if (!win || !wantPlayingRef.current) return;
      win.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
    };

    const onVisibility = () => {
      lastVisibilityChangeAtRef.current = Date.now();
      clearTimers();
      if (!wantPlayingRef.current) return;
      if (document.hidden) {
        // Re-assert playback when browsers emit an automatic visibility pause.
        postPlay();
        timers.push(window.setTimeout(postPlay, 80));
        timers.push(window.setTimeout(postPlay, 300));
        timers.push(window.setTimeout(postPlay, 800));
        timers.push(window.setTimeout(postPlay, 1500));
      } else {
        postPlay();
        timers.push(window.setTimeout(postPlay, 180));
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== 'https://www.youtube.com' && event.origin !== 'https://www.youtube-nocookie.com') return;
      let payload: unknown = event.data;
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload);
        } catch {
          return;
        }
      }
      if (!payload || typeof payload !== 'object') return;
      const record = payload as { event?: string; info?: { playerState?: number } | number };
      const playerState =
        typeof record.info === 'number'
          ? record.info
          : record.info && typeof record.info === 'object'
            ? record.info.playerState
            : undefined;
      if (typeof playerState !== 'number') return;

      if (playerState === 1 || playerState === 3) {
        onPlayingChange(true);
      } else if (playerState === 2) {
        const recentVisibilityFlip = Date.now() - lastVisibilityChangeAtRef.current < 1400;
        if ((document.hidden || recentVisibilityFlip) && wantPlayingRef.current) {
          postPlay();
        } else {
          onPlayingChange(false);
        }
      } else if (playerState === 0 && !hasPlaylist) {
        onPlayingChange(false);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('message', onMessage);
    return () => {
      clearTimers();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('message', onMessage);
    };
  }, [youtubeIframeRef, onPlayingChange, hasPlaylist]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported MediaSession action on this browser.
      }
    };
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: youtubePlayer.title || (hasPlaylist ? 'YouTube Playlist' : 'YouTube Video'),
        artist: 'GosZip Player',
        album: hasPlaylist ? 'Playlist Queue' : 'Watch Together',
        artwork: [
          { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      navigator.mediaSession.playbackState = youtubePlaying ? 'playing' : 'paused';
      setHandler('play', () => {
        if (!wantPlayingRef.current) onTogglePlay();
      });
      setHandler('pause', () => {
        if (wantPlayingRef.current) onTogglePlay();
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
      // Ignore MediaSession action restrictions on unsupported browsers.
    }
    return () => {
      if (!('mediaSession' in navigator)) return;
      setHandler('play', null);
      setHandler('pause', null);
      setHandler('stop', null);
      setHandler('previoustrack', null);
      setHandler('nexttrack', null);
    };
  }, [youtubePlayer.title, youtubePlaying, hasPlaylist, onTogglePlay, onPrev, onNext, onClose]);

  const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
  const embedSrc = useMemo(
    () =>
      youtubeEmbedUrl(
        { videoId: youtubePlayer.videoId, playlistId: youtubePlayer.playlistId },
        { autoplay: true, origin }
      ),
    [youtubePlayer.videoId, youtubePlayer.playlistId, origin]
  );

  return (
    <aside
      ref={youtubeCardRef}
      style={youtubePlayerMinimized ? undefined : youtubePos ? { left: youtubePos.x, top: youtubePos.y } : undefined}
      className={
        youtubePlayerMinimized
          ? 'pointer-events-none fixed bottom-0 right-0 z-[1] h-[200px] w-[320px] overflow-hidden opacity-[0.002]'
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
        <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-[var(--text-primary)]">{youtubePlayer.title}</span>
        {hasPlaylist && (
          <button
            type="button"
            onClick={onPrev}
            className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--glass-bg-hover)] hover:text-[var(--text-primary)]"
            aria-label="Previous video"
            title="Previous track"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onTogglePlay}
          className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--glass-background-hover)] hover:text-[var(--text-primary)]"
          aria-label={youtubePlaying ? 'Pause video' : 'Play video'}
          title={youtubePlaying ? 'Pause' : 'Play'}
        >
          {youtubePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        {hasPlaylist && (
          <button
            type="button"
            onClick={onNext}
            className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--glass-background-hover)] hover:text-[var(--text-primary)]"
            aria-label="Next video"
            title="Next track"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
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
        <iframe
          ref={youtubeIframeRef}
          onLoad={onIframeLoad}
          className="h-full w-full"
          src={embedSrc}
          title={youtubePlayer.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    </aside>
  );
}
