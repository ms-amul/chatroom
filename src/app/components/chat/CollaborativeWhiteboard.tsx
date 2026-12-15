'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Eraser, PenTool, Trash2, X } from 'lucide-react';

export interface WhiteboardStroke {
  id: string;
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
}

export interface WhiteboardEvent {
  action: 'stroke' | 'clear';
  stroke?: WhiteboardStroke;
}

interface CollaborativeWhiteboardProps {
  incomingEvents: WhiteboardEvent[];
  onEmitEvent: (event: WhiteboardEvent) => void;
  onClose?: () => void;
}

const COLORS = ['#8b5cf6', '#38bdf8', '#ffffff', '#6366f1', '#34d399', '#fbbf24'] as const;

export default function CollaborativeWhiteboard({
  incomingEvents,
  onEmitEvent,
  onClose,
}: CollaborativeWhiteboardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<WhiteboardStroke[]>([]);
  const activeStrokeRef = useRef<WhiteboardStroke | null>(null);
  const processedCountRef = useRef(0);
  const [color, setColor] = useState<string>(COLORS[0]);
  const [brushSize, setBrushSize] = useState<number>(3);
  const [eraser, setEraser] = useState(false);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const drawStroke = (stroke: WhiteboardStroke) => {
      if (stroke.points.length < 1) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      const first = stroke.points[0];
      ctx.moveTo(first.x * rect.width, first.y * rect.height);
      if (stroke.points.length === 1) {
        ctx.lineTo(first.x * rect.width + 0.1, first.y * rect.height + 0.1);
      } else {
        for (let i = 1; i < stroke.points.length; i += 1) {
          const pt = stroke.points[i];
          ctx.lineTo(pt.x * rect.width, pt.y * rect.height);
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const stroke of strokesRef.current) {
      drawStroke(stroke);
    }
    if (activeStrokeRef.current) {
      drawStroke(activeStrokeRef.current);
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => redraw());
    observer.observe(canvas);
    redraw();
    return () => observer.disconnect();
  }, [redraw]);

  useEffect(() => {
    if (incomingEvents.length <= processedCountRef.current) return;
    const fresh = incomingEvents.slice(processedCountRef.current);
    processedCountRef.current = incomingEvents.length;
    for (const evt of fresh) {
      if (evt.action === 'clear') {
        strokesRef.current = [];
      } else if (evt.action === 'stroke' && evt.stroke) {
        strokesRef.current.push(evt.stroke);
      }
    }
    redraw();
  }, [incomingEvents, redraw]);

  const normalizedPoint = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / Math.max(1, rect.height)));
    return { x, y };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = normalizedPoint(event);
    activeStrokeRef.current = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      points: [point],
      color: eraser ? '#110d19' : color,
      width: eraser ? brushSize * 3.5 : brushSize,
    };
    redraw();
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    activeStrokeRef.current.points.push(normalizedPoint(event));
    redraw();
  };

  const finishStroke = () => {
    const stroke = activeStrokeRef.current;
    if (!stroke) return;
    activeStrokeRef.current = null;
    strokesRef.current.push(stroke);
    redraw();
    onEmitEvent({ action: 'stroke', stroke });
  };

  const handleClear = () => {
    strokesRef.current = [];
    redraw();
    onEmitEvent({ action: 'clear' });
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-indigo-400/25 bg-[#110d19]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[.08] px-3 py-2">
        <div className="flex items-center gap-2">
          <PenTool className="h-3.5 w-3.5 text-sky-400" />
          <span className="text-xs font-semibold text-[#eceff8]">Whiteboard</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {COLORS.map(swatch => (
            <button
              key={swatch}
              type="button"
              onClick={() => {
                setEraser(false);
                setColor(swatch);
              }}
              aria-label={`Select color ${swatch}`}
              className={`h-5 w-5 rounded-full border transition-colors ${
                !eraser && color === swatch ? 'border-white ring-2 ring-sky-400/70' : 'border-white/25'
              }`}
              style={{ backgroundColor: swatch }}
            />
          ))}

          <div className="mx-1 h-4 w-px bg-white/10" />

          {[2, 4, 7].map(size => (
            <button
              key={size}
              type="button"
              onClick={() => setBrushSize(size)}
              className={`grid h-6 w-6 place-items-center rounded-lg border text-[10px] ${
                brushSize === size
                  ? 'border-sky-400/60 bg-indigo-500/25 text-white'
                  : 'border-white/10 text-[#b7adc2] hover:bg-white/[.06]'
              }`}
              aria-label={`Brush size ${size}`}
            >
              <span
                className="rounded-full bg-current"
                style={{ width: Math.min(12, size + 2), height: Math.min(12, size + 2) }}
              />
            </button>
          ))}

          <button
            type="button"
            onClick={() => setEraser(current => !current)}
            className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-medium ${
              eraser
                ? 'border-sky-400/60 bg-indigo-500/25 text-white'
                : 'border-white/10 text-[#c9bfd6] hover:bg-white/[.06]'
            }`}
            title="Eraser"
          >
            <Eraser className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/10 px-2 text-[10px] font-medium text-rose-300 hover:bg-rose-500/15"
            title="Clear board for everyone"
          >
            <Trash2 className="h-3 w-3" />
            <span className="hidden sm:inline">Clear</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-[#b7adc2] hover:bg-white/[.08] hover:text-white"
              aria-label="Close whiteboard"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="relative min-h-[220px] flex-1 bg-[#110d19]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="h-full w-full cursor-crosshair touch-none"
        />
      </div>
    </div>
  );
}
