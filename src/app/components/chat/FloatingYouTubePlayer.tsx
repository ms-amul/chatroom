'use client';

import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import {
  CirclePlay as Youtube,
  GripHorizontal,
  Maximize2,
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
  onRestore: () => void;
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
  onRestore,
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
        timers.push(window.setTimeout(postPlay, 120));
        timers.push(window.setTimeout(postPlay, 450));
        timers.push(window.setTimeout(postPlay, 950));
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
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: youtubePlayer.title || (hasPlaylist ? 'YouTube Playlist' : 'YouTube Video'),
        artist: 'Goszip Player',
      });
      navigator.mediaSession.playbackState = youtubePlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => {
        if (!wantPlayingRef.current) onTogglePlay();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (wantPlayingRef.current) onTogglePlay();
      });
      if (hasPlaylist) {
        navigator.mediaSession.setActionHandler('previoustrack', onPrev);
        navigator.mediaSession.setActionHandler('nexttrack', onNext);
      } else {
        navigator.mediaSession.setActionHandler('previoustrack', null);
        navigator.mediaSession.setActionHandler('nexttrack', null);
      }
    } catch {
      // Ignore MediaSession action restrictions on unsupported browsers.
    }
    return () => {
      if (!('mediaSession' in navigator)) return;
      try {
        navigator.mediaSession.setActionHandler('play', null);
        navigator.mediaSession.setActionHandler('pause', null);
        navigator.mediaSession.setActionHandler('previoustrack', null);
        navigator.mediaSession.setActionHandler('nexttrack', null);
      } catch {
        // Ignore cleanup errors.
      }
    };
  }, [youtubePlayer.title, youtubePlaying, hasPlaylist, onTogglePlay, onPrev, onNext]);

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
          ? 'fixed bottom-[70px] right-2.5 z-[64] w-[124px] overflow-hidden rounded-xl border border-white/[.18] bg-black shadow-xl sm:bottom-[68px] sm:w-[136px]'
          : `youtube-floating-player fixed z-[65] w-[min(92vw,360px)] overflow-hidden rounded-2xl border border-white/[.14] bg-[#101317] shadow-2xl ${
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
        <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-[#77736d]" />
        <Youtube className="h-3.5 w-3.5 shrink-0 text-red-400" />
        <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-[#d4cdc4]">{youtubePlayer.title}</span>
        {hasPlaylist && (
          <button
            type="button"
            onClick={onPrev}
            className="rounded-md p-1 text-[#aaa39a] hover:bg-white/[.08] hover:text-white"
            aria-label="Previous video"
            title="Previous track"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onTogglePlay}
          className="rounded-md p-1 text-[#aaa39a] hover:bg-white/[.08] hover:text-white"
          aria-label={youtubePlaying ? 'Pause video' : 'Play video'}
          title={youtubePlaying ? 'Pause' : 'Play'}
        >
          {youtubePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        {hasPlaylist && (
          <button
            type="button"
            onClick={onNext}
            className="rounded-md p-1 text-[#aaa39a] hover:bg-white/[.08] hover:text-white"
            aria-label="Next video"
            title="Next track"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onMinimize}
          className="rounded-md p-1 text-[#aaa39a] hover:bg-white/[.08] hover:text-white"
          aria-label="Minimize player"
          title="Minimize to dock"
        >
          <Minimize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-[#aaa39a] hover:bg-white/[.08] hover:text-white"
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
        {youtubePlayerMinimized && (
          <button
            type="button"
            onClick={onRestore}
            aria-label="Expand YouTube player"
            title={`Expand ${youtubePlayer.title}`}
            className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-md bg-black/70 text-white/90 transition-colors hover:bg-black"
          >
            <Maximize2 className="h-3 w-3" />
          </button>
        )}
      </div>
    </aside>
  );
}
