'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, LoaderCircle, ShieldAlert, X } from 'lucide-react';
import type { LiveMedia } from './types';

interface ViewOnceLightboxProps {
  media: LiveMedia;
  viewerUsername: string;
  onConsume: (mediaId: string) => void;
  onClose: () => void;
}

const VIEW_ONCE_SECONDS = 10;

export default function ViewOnceLightbox({ media, viewerUsername, onConsume, onClose }: ViewOnceLightboxProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const consumedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [obscured, setObscured] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(VIEW_ONCE_SECONDS);

  const finalizeAndClose = useCallback(() => {
    if (!consumedRef.current) {
      consumedRef.current = true;
      onConsume(media.id);
    }
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    onClose();
  }, [media.id, onClose, onConsume]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadProtectedBitmap() {
      try {
        if (!media.url) throw new Error('This view-once image has already expired.');
        const response = await fetch(media.url, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error('This view-once image is no longer available.');
        const blob = await response.blob();
        const bitmap = await createImageBitmap(blob);
        if (!active) {
          bitmap.close();
          return;
        }
        const canvas = canvasRef.current;
        if (canvas) {
          const maxW = Math.min(window.innerWidth * 0.92, bitmap.width);
          const maxH = Math.min(window.innerHeight * 0.78, bitmap.height);
          const scale = Math.min(maxW / bitmap.width, maxH / bitmap.height, 1);
          const drawW = Math.max(1, Math.round(bitmap.width * scale));
          const drawH = Math.max(1, Math.round(bitmap.height * scale));
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          canvas.width = drawW * dpr;
          canvas.height = drawH * dpr;
          canvas.style.width = `${drawW}px`;
          canvas.style.height = `${drawH}px`;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.scale(dpr, dpr);
            ctx.drawImage(bitmap, 0, 0, drawW, drawH);
            ctx.save();
            ctx.globalAlpha = 0.14;
            ctx.fillStyle = '#ffffff';
            ctx.font = '600 12px system-ui, -apple-system, sans-serif';
            ctx.rotate(-0.35);
            const stamp = `@${viewerUsername} · VIEW ONCE`;
            for (let y = -drawH; y < drawH * 2; y += 90) {
              for (let x = -drawW; x < drawW * 2; x += 210) {
                ctx.fillText(stamp, x, y);
              }
            }
            ctx.restore();
          }
        }
        bitmap.close();
        setLoading(false);
      } catch (err) {
        if (!active || (err instanceof Error && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Unable to open view-once image.');
        setLoading(false);
      }
    }

    void loadProtectedBitmap();

    return () => {
      active = false;
      controller.abort();
      if (!consumedRef.current) {
        consumedRef.current = true;
        onConsume(media.id);
      }
    };
  }, [media.id, media.url, onConsume, viewerUsername]);

  useEffect(() => {
    if (loading || error) return;
    const interval = window.setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          window.clearInterval(interval);
          finalizeAndClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [error, finalizeAndClose, loading]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const ctrlOrMeta = event.ctrlKey || event.metaKey;
      if (
        event.key === 'PrintScreen' ||
        event.key === 'F12' ||
        (ctrlOrMeta && (key === 's' || key === 'p' || key === 'u')) ||
        (ctrlOrMeta && event.shiftKey && (key === 's' || key === 'i' || key === 'j' || key === 'c' || key === '3' || key === '4' || key === '5'))
      ) {
        event.preventDefault();
        event.stopPropagation();
        setObscured(true);
        finalizeAndClose();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        finalizeAndClose();
      }
    };

    const handleBlurOrHide = () => {
      setObscured(true);
    };

    const handleFocusOrShow = () => {
      if (document.visibilityState === 'visible') setObscured(false);
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('blur', handleBlurOrHide);
    window.addEventListener('focus', handleFocusOrShow);
    document.addEventListener('visibilitychange', handleBlurOrHide);
    window.addEventListener('beforeprint', handleBlurOrHide);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('blur', handleBlurOrHide);
      window.removeEventListener('focus', handleFocusOrShow);
      document.removeEventListener('visibilitychange', handleBlurOrHide);
      window.removeEventListener('beforeprint', handleBlurOrHide);
    };
  }, [finalizeAndClose]);

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / VIEW_ONCE_SECONDS) * 100));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Protected view-once image"
      onContextMenu={event => event.preventDefault()}
      onDragStart={event => event.preventDefault()}
      className="protected-viewer fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 p-4"
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-amber-300 to-rose-500 transition-[width] duration-1000 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="absolute inset-x-0 top-3 flex items-center justify-between px-4 sm:px-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/35 bg-[#15181d] px-3 py-1.5 text-xs text-[#f0e9df]">
          <Flame className="h-3.5 w-3.5 text-[#f59e0b]" />
          <span className="font-semibold">View once</span>
          {!loading && !error && <span className="tabular-nums text-amber-300">· {secondsLeft}s</span>}
        </div>
        <button
          type="button"
          onClick={finalizeAndClose}
          aria-label="Close view-once image"
          className="rounded-full border border-white/15 bg-black/70 p-2 text-white hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {loading ? (
        <div className="flex flex-col items-center gap-3 text-xs text-[#b8b1a7]">
          <LoaderCircle className="h-6 w-6 animate-spin text-[#efa64b]" />
          <span>Opening protected image…</span>
        </div>
      ) : error ? (
        <div className="max-w-xs rounded-2xl border border-rose-400/25 bg-rose-500/10 p-5 text-center text-xs text-rose-200">
          <ShieldAlert className="mx-auto mb-2 h-6 w-6 text-rose-400" />
          <p>{error}</p>
        </div>
      ) : obscured ? (
        <div className="max-w-xs rounded-2xl border border-amber-400/25 bg-[#161a20] p-5 text-center text-xs text-[#e7e1d9]">
          <ShieldAlert className="mx-auto mb-2 h-6 w-6 text-amber-400" />
          <p>Protected content hidden while window is inactive.</p>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          onContextMenu={event => event.preventDefault()}
          onDragStart={event => event.preventDefault()}
          className="pointer-events-none max-h-[80dvh] max-w-[92vw] rounded-2xl border border-white/10 shadow-2xl"
        />
      )}

      <p className="mt-4 text-[10px] text-[#8b867f]">
        Screenshots & downloads disabled · Permanently erased when closed
      </p>
    </div>
  );
}
