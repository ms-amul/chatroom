'use client';

import { useEffect, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { CirclePlay as Youtube, GripHorizontal, Minimize2, X } from 'lucide-react';
import { youtubeEmbedUrl, type SharedYouTube } from './types';

interface FloatingYouTubePlayerProps {
  youtubePlayer: SharedYouTube;
  youtubePlayerMinimized: boolean;
  youtubePos: { x: number; y: number } | null;
  youtubeCardRef: RefObject<HTMLElement | null>;
  youtubeIframeRef: RefObject<HTMLIFrameElement | null>;
  onStartDrag: (event: ReactPointerEvent<HTMLElement>) => void;
  onMinimize: () => void;
  onClose: () => void;
  onIframeLoad: () => void;
}

export default function FloatingYouTubePlayer({
  youtubePlayer,
  youtubePlayerMinimized,
  youtubePos,
  youtubeCardRef,
  youtubeIframeRef,
  onStartDrag,
  onMinimize,
  onClose,
  onIframeLoad,
}: FloatingYouTubePlayerProps) {
  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden && youtubeIframeRef.current?.contentWindow) {
        youtubeIframeRef.current.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [youtubeIframeRef]);

  const embedSrc = youtubeEmbedUrl(youtubePlayer, {
    autoplay: true,
    origin: typeof window !== 'undefined' ? window.location.origin : undefined,
  });

  return (
    <aside
      ref={youtubeCardRef}
      style={youtubePlayerMinimized ? undefined : youtubePos ? { left: youtubePos.x, top: youtubePos.y } : undefined}
      className={
        youtubePlayerMinimized
          ? 'pointer-events-none fixed bottom-2 right-2 z-0 h-[64px] w-[114px] overflow-hidden rounded-lg opacity-95'
          : `youtube-floating-player fixed z-[65] w-[min(90vw,360px)] overflow-hidden rounded-2xl border border-white/[.14] bg-[#101317] shadow-2xl ${
              youtubePos ? '' : 'bottom-4 right-4'
            }`
      }
      aria-label="Floating YouTube player"
      aria-hidden={youtubePlayerMinimized}
    >
      <header
        onPointerDown={onStartDrag}
        className="flex h-9 cursor-grab touch-none select-none items-center gap-2 px-2.5 active:cursor-grabbing"
        title="Drag player"
      >
        <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-[#77736d]" />
        <Youtube className="h-3.5 w-3.5 shrink-0 text-red-400" />
        <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-[#d4cdc4]">{youtubePlayer.title}</span>
        <button
          type="button"
          onClick={onMinimize}
          className="rounded-md p-1 text-[#aaa39a] hover:bg-white/[.08]"
          aria-label="Minimize player"
          title="Minimize to background"
        >
          <Minimize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-[#aaa39a] hover:bg-white/[.08]"
          aria-label="Stop and close player"
          title="Close player"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </header>
      <div className="aspect-video bg-black">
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
