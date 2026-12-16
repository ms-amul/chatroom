'use client';

import { useEffect, useRef, useState } from 'react';
import { Flame, Crosshair } from 'lucide-react';
import { playGameSound } from '@/lib/soundEngine';

interface ShipState {
  userId: string;
  username: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  score: number;
  color: string;
  updatedAt: number;
}

interface LaserBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ownerId: string;
  color: string;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  size: number;
}

interface Asteroid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

const ARENA_W = 640;
const ARENA_H = 420;
const SHIP_COLORS = ['#38bdf8', '#fb7185', '#34d399', '#facc15'];

export interface SpaceSyncPayload {
  kind: 'ship' | 'shot' | 'hit';
  userId: string;
  username: string;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  angle?: number;
  hp?: number;
  score?: number;
  targetId?: string;
}

export default function LiveSpaceFighter({
  currentUserId,
  currentUsername,
  players,
  incomingActions,
  onEmitAction,
}: {
  currentUserId: string;
  currentUsername: string;
  players: Array<{ userId: string; username: string }>;
  incomingActions: SpaceSyncPayload[];
  onEmitAction: (payload: SpaceSyncPayload) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shipsRef = useRef<Map<string, ShipState>>(new Map());
  const lasersRef = useRef<LaserBolt[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const asteroidsRef = useRef<Asteroid[]>(
    Array.from({ length: 6 }, (_, i) => ({
      x: ((i * 137 + 80) % (ARENA_W - 80)) + 40,
      y: ((i * 97 + 60) % (ARENA_H - 80)) + 40,
      vx: (i % 2 === 0 ? 1 : -1) * (0.4 + (i % 3) * 0.2),
      vy: (i % 3 === 0 ? 1 : -1) * (0.3 + (i % 2) * 0.25),
      r: 14 + (i % 3) * 6,
    }))
  );
  const keysRef = useRef<Set<string>>(new Set());
  const joyRef = useRef<{ active: boolean; dx: number; dy: number }>({ active: false, dx: 0, dy: 0 });
  const boostRef = useRef(false);
  const lastProcessedRef = useRef(0);
  const [hud, setHud] = useState<Array<{ userId: string; username: string; hp: number; score: number; color: string }>>([]);

  // Initialize self ship
  useEffect(() => {
    const idx = Math.max(0, players.findIndex(p => p.userId === currentUserId));
    if (!shipsRef.current.has(currentUserId)) {
      shipsRef.current.set(currentUserId, {
        userId: currentUserId,
        username: currentUsername,
        x: 120 + (idx % 2) * 380,
        y: 120 + Math.floor(idx / 2) * 180,
        vx: 0,
        vy: 0,
        angle: idx % 2 === 0 ? 0 : Math.PI,
        hp: 100,
        score: 0,
        color: SHIP_COLORS[idx % SHIP_COLORS.length],
        updatedAt: Date.now(),
      });
    }
  }, [currentUserId, currentUsername, players]);

  // Process incoming network actions
  useEffect(() => {
    if (incomingActions.length <= lastProcessedRef.current) return;
    const batch = incomingActions.slice(lastProcessedRef.current);
    lastProcessedRef.current = incomingActions.length;
    for (const act of batch) {
      if (act.userId === currentUserId) continue;
      const idx = Math.max(0, players.findIndex(p => p.userId === act.userId));
      const color = SHIP_COLORS[(idx >= 0 ? idx : 1) % SHIP_COLORS.length];
      if (act.kind === 'ship') {
        const prev = shipsRef.current.get(act.userId);
        shipsRef.current.set(act.userId, {
          userId: act.userId,
          username: act.username,
          x: act.x ?? prev?.x ?? 320,
          y: act.y ?? prev?.y ?? 210,
          vx: act.vx ?? 0,
          vy: act.vy ?? 0,
          angle: act.angle ?? 0,
          hp: act.hp ?? prev?.hp ?? 100,
          score: act.score ?? prev?.score ?? 0,
          color,
          updatedAt: Date.now(),
        });
      } else if (act.kind === 'shot' && typeof act.x === 'number' && typeof act.y === 'number' && typeof act.angle === 'number') {
        lasersRef.current.push({
          x: act.x,
          y: act.y,
          vx: Math.cos(act.angle) * 7.5,
          vy: Math.sin(act.angle) * 7.5,
          ownerId: act.userId,
          color,
          life: 65,
        });
      } else if (act.kind === 'hit' && act.targetId === currentUserId) {
        const me = shipsRef.current.get(currentUserId);
        if (me) {
          me.hp = Math.max(0, me.hp - 20);
          playGameSound(me.hp <= 0 ? 'explosion' : 'hit');
          for (let i = 0; i < 12; i += 1) {
            const a = Math.random() * Math.PI * 2;
            particlesRef.current.push({
              x: me.x,
              y: me.y,
              vx: Math.cos(a) * (1.5 + Math.random() * 3),
              vy: Math.sin(a) * (1.5 + Math.random() * 3),
              color: me.hp <= 0 ? '#fb7185' : '#facc15',
              life: 24,
              size: 2.5,
            });
          }
          if (me.hp <= 0) {
            me.hp = 100;
            me.x = 80 + Math.random() * (ARENA_W - 160);
            me.y = 80 + Math.random() * (ARENA_H - 160);
          }
        }
      }
    }
  }, [currentUserId, incomingActions, players]);

  const fireLaser = () => {
    const me = shipsRef.current.get(currentUserId);
    if (!me) return;
    playGameSound('laser');
    const noseX = me.x + Math.cos(me.angle) * 16;
    const noseY = me.y + Math.sin(me.angle) * 16;
    lasersRef.current.push({
      x: noseX,
      y: noseY,
      vx: Math.cos(me.angle) * 7.5,
      vy: Math.sin(me.angle) * 7.5,
      ownerId: currentUserId,
      color: me.color,
      life: 65,
    });
    onEmitAction({
      kind: 'shot',
      userId: currentUserId,
      username: currentUsername,
      x: noseX,
      y: noseY,
      angle: me.angle,
    });
  };

  // Keyboard bindings
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        if ((document.activeElement as HTMLElement)?.tagName !== 'INPUT') {
          keysRef.current.add(e.key.toLowerCase());
          if (e.key === ' ') {
            e.preventDefault();
            fireLaser();
          }
        }
      } else if (['w', 'a', 's', 'd'].includes(e.key.toLowerCase())) {
        if ((document.activeElement as HTMLElement)?.tagName !== 'INPUT') {
          keysRef.current.add(e.key.toLowerCase());
        }
      }
    };
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Main 60fps Canvas Loop + 90ms position broadcast
  useEffect(() => {
    const stars = Array.from({ length: 70 }, (_, i) => ({
      x: (i * 97) % ARENA_W,
      y: (i * 53) % ARENA_H,
      r: (i % 3) * 0.6 + 0.6,
      alpha: 0.35 + (i % 5) * 0.12,
    }));

    let rafId = 0;
    let lastBroadcast = 0;
    let lastHudUpdate = 0;

    const tick = () => {
      const me = shipsRef.current.get(currentUserId);
      const keys = keysRef.current;
      if (me) {
        let ax = 0;
        let ay = 0;
        if (keys.has('arrowleft') || keys.has('a')) ax -= 1;
        if (keys.has('arrowright') || keys.has('d')) ax += 1;
        if (keys.has('arrowup') || keys.has('w')) ay -= 1;
        if (keys.has('arrowdown') || keys.has('s')) ay += 1;
        if (joyRef.current.active) {
          ax = joyRef.current.dx;
          ay = joyRef.current.dy;
        }
        const accel = boostRef.current ? 0.55 : 0.32;
        me.vx = (me.vx + ax * accel) * 0.9;
        me.vy = (me.vy + ay * accel) * 0.9;
        me.x = Math.max(18, Math.min(ARENA_W - 18, me.x + me.vx));
        me.y = Math.max(18, Math.min(ARENA_H - 18, me.y + me.vy));
        if (Math.hypot(ax, ay) > 0.15) {
          me.angle = Math.atan2(ay, ax);
          if (Math.random() < 0.65) {
            particlesRef.current.push({
              x: me.x - Math.cos(me.angle) * 14,
              y: me.y - Math.sin(me.angle) * 14,
              vx: -Math.cos(me.angle) * 1.4 + (Math.random() - 0.5) * 0.6,
              vy: -Math.sin(me.angle) * 1.4 + (Math.random() - 0.5) * 0.6,
              color: boostRef.current ? '#38bdf8' : '#fb923c',
              life: 16,
              size: boostRef.current ? 3 : 2,
            });
          }
        }
      }

      const now = Date.now();
      if (me && now - lastBroadcast > 95) {
        lastBroadcast = now;
        onEmitAction({
          kind: 'ship',
          userId: currentUserId,
          username: currentUsername,
          x: Math.round(me.x),
          y: Math.round(me.y),
          vx: Number(me.vx.toFixed(2)),
          vy: Number(me.vy.toFixed(2)),
          angle: Number(me.angle.toFixed(2)),
          hp: me.hp,
          score: me.score,
        });
      }

      // Update asteroids
      for (const ast of asteroidsRef.current) {
        ast.x = (ast.x + ast.vx + ARENA_W) % ARENA_W;
        ast.y = (ast.y + ast.vy + ARENA_H) % ARENA_H;
      }

      // Update lasers & check hits
      const nextLasers: LaserBolt[] = [];
      for (const bolt of lasersRef.current) {
        bolt.x += bolt.vx;
        bolt.y += bolt.vy;
        bolt.life -= 1;
        if (bolt.life <= 0 || bolt.x < 0 || bolt.x > ARENA_W || bolt.y < 0 || bolt.y > ARENA_H) continue;

        let hitSomething = false;
        if (bolt.ownerId === currentUserId) {
          for (const [uid, ship] of shipsRef.current.entries()) {
            if (uid === currentUserId) continue;
            if (Math.hypot(bolt.x - ship.x, bolt.y - ship.y) < 18) {
              hitSomething = true;
              if (me) me.score += 10;
              playGameSound('hit');
              onEmitAction({
                kind: 'hit',
                userId: currentUserId,
                username: currentUsername,
                targetId: uid,
              });
              break;
            }
          }
        }
        if (!hitSomething) nextLasers.push(bolt);
      }
      lasersRef.current = nextLasers;

      // Update particles
      particlesRef.current = particlesRef.current.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 1;
        return p.life > 0;
      });

      // Render
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#070914';
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        // Subtle nebula
        const grad = ctx.createRadialGradient(ARENA_W * 0.5, ARENA_H * 0.45, 20, ARENA_W * 0.5, ARENA_H * 0.45, 280);
        grad.addColorStop(0, 'rgba(99, 102, 241, 0.16)');
        grad.addColorStop(1, 'rgba(7, 9, 20, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        // Stars
        for (const s of stars) {
          ctx.fillStyle = `rgba(255,255,255,${s.alpha})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Asteroids
        for (const ast of asteroidsRef.current) {
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(ast.x, ast.y, ast.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Particles
        for (const p of particlesRef.current) {
          ctx.globalAlpha = Math.max(0, p.life / 24);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Lasers
        for (const bolt of lasersRef.current) {
          ctx.strokeStyle = bolt.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(bolt.x, bolt.y);
          ctx.lineTo(bolt.x - bolt.vx * 1.8, bolt.y - bolt.vy * 1.8);
          ctx.stroke();
        }

        // Ships
        for (const ship of shipsRef.current.values()) {
          ctx.save();
          ctx.translate(ship.x, ship.y);
          ctx.rotate(ship.angle);
          ctx.fillStyle = ship.color;
          ctx.beginPath();
          ctx.moveTo(15, 0);
          ctx.lineTo(-11, -9);
          ctx.lineTo(-6, 0);
          ctx.lineTo(-11, 9);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${ship.username} (${ship.hp})`, ship.x, ship.y - 17);
        }
      }

      if (now - lastHudUpdate > 250) {
        lastHudUpdate = now;
        setHud([...shipsRef.current.values()].map(s => ({ userId: s.userId, username: s.username, hp: s.hp, score: s.score, color: s.color })));
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentUserId, currentUsername, onEmitAction]);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-2 p-2.5 sm:p-4">
      {/* Live Scoreboard */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {hud.map(p => (
          <div
            key={p.userId}
            className="flex items-center gap-1.5 rounded-full border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-1 text-[11px]"
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
            <span className="font-semibold text-[var(--foreground)]">{p.username}</span>
            <span className="text-[10px] text-[var(--gz-accent-3)]">{p.score} pts</span>
          </div>
        ))}
      </div>

      {/* 60fps Starfighter Arena */}
      <div className="relative w-full max-w-[640px] overflow-hidden rounded-2xl border border-[var(--gz-accent-border)] bg-[#070914] shadow-2xl">
        <canvas ref={canvasRef} width={ARENA_W} height={ARENA_H} className="aspect-[640/420] w-full touch-none block" />
      </div>

      {/* Mobile Touch Controls + Desktop Hint */}
      <div className="flex w-full max-w-[640px] items-center justify-between gap-3 px-1">
        <div
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const r = e.currentTarget.getBoundingClientRect();
            const dx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
            const dy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
            joyRef.current = { active: true, dx, dy };
          }}
          onPointerMove={e => {
            if (!joyRef.current.active) return;
            const r = e.currentTarget.getBoundingClientRect();
            const dx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
            const dy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
            joyRef.current = { active: true, dx, dy };
          }}
          onPointerUp={() => {
            joyRef.current = { active: false, dx: 0, dy: 0 };
          }}
          onPointerCancel={() => {
            joyRef.current = { active: false, dx: 0, dy: 0 };
          }}
          className="grid h-16 w-16 shrink-0 touch-none place-items-center rounded-full border-2 border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] text-[9px] font-bold text-[var(--gz-muted)] select-none"
        >
          STEER
        </div>

        <p className="hidden text-center text-[10px] text-[var(--gz-muted)] sm:block">
          Desktop: WASD / Arrows to fly · Space to fire
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => {
              boostRef.current = true;
            }}
            onPointerUp={() => {
              boostRef.current = false;
            }}
            onPointerLeave={() => {
              boostRef.current = false;
            }}
            className="grid h-14 w-14 touch-none place-items-center rounded-full border border-sky-400/50 bg-sky-500/20 text-sky-300 active:scale-95"
            aria-label="Boost thrusters"
          >
            <Flame className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={fireLaser}
            className="ios-send-btn grid h-16 w-16 touch-manipulation place-items-center rounded-full text-white shadow-lg active:scale-95"
            aria-label="Fire plasma laser"
          >
            <Crosshair className="h-6 w-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
