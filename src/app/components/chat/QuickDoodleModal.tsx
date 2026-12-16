'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Eraser, EyeOff, LoaderCircle, Pencil, Send, Undo2, X } from 'lucide-react';

interface QuickDoodleModalProps {
  onSendDoodle: (file: File, viewOnce: boolean) => Promise<void>;
  onClose: () => void;
}

const DOODLE_COLORS = ['#ffffff', '#a855f7', '#38bdf8', '#fb7185', '#facc15'] as const;
const BRUSH_SIZES = [3, 6, 12] as const;

export default function QuickDoodleModal({ onSendDoodle, onClose }: QuickDoodleModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const historyRef = useRef<ImageData[]>([]);
  const [color, setColor] = useState<string>(DOODLE_COLORS[0]);
  const [brushSize, setBrushSize] = useState<number>(6);
  const [hasStrokes, setHasStrokes] = useState(false);
  const [viewOnce, setViewOnce] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0b0d14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
  }, []);

  const getPoint = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = getPoint(event);
    drawingRef.current = true;
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y + 0.01);
    ctx.stroke();
    setHasStrokes(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getPoint(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    historyRef.current = [...historyRef.current.slice(-15), ctx.getImageData(0, 0, canvas.width, canvas.height)];
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length <= 1) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    ctx.putImageData(prev, 0, 0);
    setHasStrokes(historyRef.current.length > 1);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#0b0d14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
    setHasStrokes(false);
  };

  const handleSend = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokes || sending) return;
    setSending(true);
    try {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.88));
      if (!blob) return;
      const file = new File([blob], `doodle-${Date.now()}.webp`, { type: 'image/webp' });
      await onSendDoodle(file, viewOnce);
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !sending) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="doodle-modal-title"
        className="ios-glass-panel w-full rounded-t-3xl border border-[var(--gz-border)] bg-[var(--gz-surface)] p-4 sm:max-w-md sm:rounded-3xl sm:p-5"
      >
        <header className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="gz-accent-soft grid h-9 w-9 place-items-center rounded-xl border">
              <Pencil className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--gz-accent-3)]">
                Personal chat sketch
              </p>
              <h2 id="doodle-modal-title" className="text-sm font-semibold text-[var(--foreground)]">
                Quick Doodle
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            aria-label="Close doodle pad"
            className="rounded-xl border border-[var(--gz-border)] p-2 text-[var(--gz-muted)] hover:bg-[var(--gz-surface-2)] hover:text-[var(--foreground)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <canvas
          ref={canvasRef}
          width={450}
          height={340}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="aspect-[45/34] w-full touch-none rounded-2xl border border-[var(--gz-border)] bg-[#0b0d14] cursor-crosshair"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {DOODLE_COLORS.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Select color ${c}`}
                className={`h-6 w-6 rounded-full border-2 transition-transform ${
                  color === c ? 'scale-110 border-[var(--gz-accent-1)]' : 'border-white/20'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {BRUSH_SIZES.map(size => (
              <button
                key={size}
                type="button"
                onClick={() => setBrushSize(size)}
                aria-label={`Brush size ${size}`}
                className={`grid h-7 w-7 place-items-center rounded-lg border ${
                  brushSize === size
                    ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft)]'
                    : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)]'
                }`}
              >
                <span
                  className="rounded-full bg-[var(--foreground)]"
                  style={{ width: `${Math.max(4, size)}px`, height: `${Math.max(4, size)}px` }}
                />
              </button>
            ))}
            <button
              type="button"
              onClick={handleUndo}
              aria-label="Undo stroke"
              className="grid h-7 w-7 place-items-center rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)] hover:text-[var(--foreground)]"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear canvas"
              className="grid h-7 w-7 place-items-center rounded-lg border border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)] hover:text-[var(--foreground)]"
            >
              <Eraser className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--gz-border)] pt-3">
          <button
            type="button"
            onClick={() => setViewOnce(v => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
              viewOnce
                ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]'
                : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)]'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            View once (10s)
          </button>

          <button
            type="button"
            disabled={!hasStrokes || sending}
            onClick={() => void handleSend()}
            className="ios-send-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-45"
          >
            {sending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            {sending ? 'Sending…' : 'Send doodle'}
          </button>
        </div>
      </section>
    </div>
  );
}
