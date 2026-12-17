'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import Link from 'next/link';
import { Check, Eraser, MessageCircle, PenTool, Settings, Share2, Trash2, UserPlus, Users, X } from 'lucide-react';
import UserAvatar from '@/app/components/UserAvatar';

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

export interface WhiteboardParticipant {
  id: string;
  username: string;
  profileImage?: string | null;
  gender?: string | null;
}

interface CollaborativeWhiteboardProps {
  incomingEvents: WhiteboardEvent[];
  participants?: WhiteboardParticipant[];
  onEmitEvent: (event: WhiteboardEvent) => void;
  onClose?: () => void;
  onShareRoom?: () => void;
  copiedLink?: boolean;
  onOpenInvite?: () => void;
  onDeleteRoom?: () => void;
}

const COLORS = ['#8b5cf6', '#38bdf8', '#ffffff', '#6366f1', '#34d399', '#fbbf24'] as const;

export default function CollaborativeWhiteboard({
  incomingEvents,
  participants = [],
  onEmitEvent,
  onClose,
  onShareRoom,
  copiedLink,
  onOpenInvite,
  onDeleteRoom,
}: CollaborativeWhiteboardProps) {
  const [gearOpen, setGearOpen] = useState(false);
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
        const stroke = evt.stroke;
        if (!strokesRef.current.some(existing => existing.id === stroke.id)) {
          strokesRef.current.push(stroke);
        }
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

  const hasStandaloneMenu = Boolean(onShareRoom || onOpenInvite || onDeleteRoom);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[12px] border border-[var(--gz-border-strong)] bg-[var(--gz-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--gz-border)] px-3 py-2">
        <div className="flex items-center gap-2">
          {hasStandaloneMenu && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setGearOpen(open => !open)}
                aria-label="Room menu"
                aria-expanded={gearOpen}
                className="ios-glass-pill grid h-8 w-8 place-items-center rounded-[9px] text-[var(--foreground)] hover:text-[var(--gz-accent-3)]"
              >
                <Settings className={`h-3.5 w-3.5 transition-transform duration-200 ${gearOpen ? 'rotate-45 text-[var(--gz-accent-3)]' : ''}`} />
              </button>
              {gearOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => setGearOpen(false)}
                    className="fixed inset-0 z-20 cursor-default bg-transparent"
                  />
                  <div
                    role="menu"
                    className="ios-glass-popover absolute left-0 top-10 z-30 w-60 space-y-2.5 rounded-[11px] p-3 shadow-2xl"
                  >
                    {participants.length > 0 && (
                      <div>
                        <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                          <Users className="h-3 w-3" />
                          Joined ({participants.length})
                        </p>
                        <div className="max-h-28 space-y-1 overflow-y-auto">
                          {participants.map(p => (
                            <div
                              key={p.id}
                              className="flex items-center gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--foreground)]"
                            >
                              <UserAvatar username={p.username} src={p.profileImage} gender={p.gender} size="xxs" />
                              <span className="truncate">{p.username}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="space-y-1.5 border-t border-[var(--gz-border)] pt-2">
                      {onShareRoom && (
                        <button
                          type="button"
                          onClick={() => {
                            onShareRoom();
                            setGearOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]"
                        >
                          {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />}
                          <span>{copiedLink ? 'Link copied' : 'Share room link'}</span>
                        </button>
                      )}
                      {onOpenInvite && (
                        <button
                          type="button"
                          onClick={() => {
                            setGearOpen(false);
                            onOpenInvite();
                          }}
                          className="flex w-full items-center gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)] lg:hidden"
                        >
                          <UserPlus className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
                          <span>Invite people</span>
                        </button>
                      )}
                      <Link
                        href="/chat"
                        onClick={() => setGearOpen(false)}
                        className="flex w-full items-center gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--gz-surface-hover)]"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
                        <span>Chat page</span>
                      </Link>
                      {onDeleteRoom && (
                        <button
                          type="button"
                          onClick={() => {
                            setGearOpen(false);
                            onDeleteRoom();
                          }}
                          className="flex w-full items-center gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-2.5 py-2 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger)]/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete / Leave room</span>
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
          <PenTool className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
          <span className="text-xs font-semibold text-[var(--foreground)]">Whiteboard</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1.5">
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
                  !eraser && color === swatch ? 'border-white ring-2 ring-[var(--gz-accent-1)]' : 'border-white/25'
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>

          <div className="mx-0.5 hidden h-4 w-px bg-[var(--gz-border)] sm:block" />

          <div className="flex flex-nowrap items-center gap-1.5">
            {[2, 4, 7].map(size => (
              <button
                key={size}
                type="button"
                onClick={() => setBrushSize(size)}
                className={`grid h-7 w-7 place-items-center rounded-lg border text-[10px] ${
                  brushSize === size
                    ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--foreground)]'
                    : 'border-[var(--gz-border)] text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)]'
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
                  ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--foreground)]'
                  : 'border-[var(--gz-border)] text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)]'
              }`}
              title="Eraser"
            >
              <Eraser className="h-3 w-3" />
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-400/25 px-2 text-[10px] font-medium text-rose-400 hover:bg-rose-500/15"
              title="Clear board for everyone"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)] hover:text-[var(--foreground)]"
                aria-label="Close whiteboard"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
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
