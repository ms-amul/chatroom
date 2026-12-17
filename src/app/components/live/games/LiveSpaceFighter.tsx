'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Flame } from 'lucide-react';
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
  const knobRef = useRef<HTMLDivElement | null>(null);
  const shipsRef = useRef<Map<string, ShipState>>(new Map());
  const lasersRef = useRef<LaserBolt[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const asteroidsRef = useRef<Asteroid[]>(
    Array.from({ length: 6 }, (_, i) => ({
      x: ((i * 137 + 80) % (ARENA_W - 80)) + 40,
      y: ((i * 97 + 60) % (ARENA_H - 80)) + 40,
      vx: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.14),
      vy: (i % 3 === 0 ? 1 : -1) * (0.22 + (i % 2) * 0.16),
      r: 14 + (i % 3) * 5,
    }))
  );
  const keysRef = useRef<Set<string>>(new Set());
  const joyRef = useRef<{ active: boolean; dx: number; dy: number }>({ active: false, dx: 0, dy: 0 });
  const boostRef = useRef(false);
  const firingRef = useRef(false);
  const lastShotAtRef = useRef(0);
  const lastProcessedRef = useRef(0);
  const [hud, setHud] = useState<Array<{ userId: string; username: string; hp: number; score: number; color: string }>>([]);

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
          vx: Math.cos(act.angle) * 7.2,
          vy: Math.sin(act.angle) * 7.2,
          ownerId: act.userId,
          color,
          life: 68,
        });
      } else if (act.kind === 'hit' && act.targetId === currentUserId) {
        const me = shipsRef.current.get(currentUserId);
        if (me) {
          me.hp = Math.max(0, me.hp - 20);
          playGameSound(me.hp <= 0 ? 'explosion' : 'hit');
          for (let i = 0; i < 14; i += 1) {
            const a = Math.random() * Math.PI * 2;
            particlesRef.current.push({
              x: me.x,
              y: me.y,
              vx: Math.cos(a) * (1.5 + Math.random() * 3),
              vy: Math.sin(a) * (1.5 + Math.random() * 3),
              color: me.hp <= 0 ? '#fb7185' : '#facc15',
              life: 24,
              size: 2.6,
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

  const fireLaser = useCallback(() => {
    const now = Date.now();
    if (now - lastShotAtRef.current < 165) return;
    const me = shipsRef.current.get(currentUserId);
    if (!me) return;
    lastShotAtRef.current = now;
    playGameSound('laser');
    const noseX = me.x + Math.cos(me.angle) * 16;
    const noseY = me.y + Math.sin(me.angle) * 16;
    lasersRef.current.push({
      x: noseX,
      y: noseY,
      vx: Math.cos(me.angle) * 7.2,
      vy: Math.sin(me.angle) * 7.2,
      ownerId: currentUserId,
      color: me.color,
      life: 68,
    });
    onEmitAction({
      kind: 'shot',
      userId: currentUserId,
      username: currentUsername,
      x: noseX,
      y: noseY,
      angle: me.angle,
    });
  }, [currentUserId, currentUsername, onEmitAction]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if ((document.activeElement as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        keysRef.current.add(k);
      } else if (e.key === ' ') {
        e.preventDefault();
        firingRef.current = true;
        fireLaser();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k);
      if (e.key === ' ') firingRef.current = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [fireLaser]);

  useEffect(() => {
    const stars = Array.from({ length: 85 }, (_, i) => ({
      x: (i * 97) % ARENA_W,
      y: (i * 53) % ARENA_H,
      r: (i % 3) * 0.6 + 0.6,
      alpha: 0.35 + (i % 5) * 0.13,
    }));

    let rafId = 0;
    let lastBroadcast = 0;
    let lastHudUpdate = 0;
    let lastSentSig = '';

    const tick = () => {
      const me = shipsRef.current.get(currentUserId);
      const keys = keysRef.current;
      if (firingRef.current) {
        fireLaser();
      }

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
        const mag = Math.hypot(ax, ay);
        if (mag > 1) {
          ax /= mag;
          ay /= mag;
        }

        const accel = boostRef.current ? 0.48 : 0.28;
        me.vx = (me.vx + ax * accel) * 0.88;
        me.vy = (me.vy + ay * accel) * 0.88;
        me.x = Math.max(20, Math.min(ARENA_W - 20, me.x + me.vx));
        me.y = Math.max(20, Math.min(ARENA_H - 20, me.y + me.vy));
        if (mag > 0.14) {
          const targetAngle = Math.atan2(ay, ax);
          let diff = targetAngle - me.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          me.angle += diff * 0.28;
          if (Math.random() < 0.7) {
            particlesRef.current.push({
              x: me.x - Math.cos(me.angle) * 14,
              y: me.y - Math.sin(me.angle) * 14,
              vx: -Math.cos(me.angle) * 1.4 + (Math.random() - 0.5) * 0.6,
              vy: -Math.sin(me.angle) * 1.4 + (Math.random() - 0.5) * 0.6,
              color: boostRef.current ? '#38bdf8' : '#fb923c',
              life: 16,
              size: boostRef.current ? 3.2 : 2.1,
            });
          }
        }
      }

      const now = Date.now();
      if (me && now - lastBroadcast > 105) {
        const rx = Math.round(me.x);
        const ry = Math.round(me.y);
        const ra = Number(me.angle.toFixed(2));
        const sig = `${rx}:${ry}:${ra}:${me.hp}:${me.score}`;
        if (sig !== lastSentSig) {
          lastBroadcast = now;
          lastSentSig = sig;
          onEmitAction({
            kind: 'ship',
            userId: currentUserId,
            username: currentUsername,
            x: rx,
            y: ry,
            vx: Number(me.vx.toFixed(2)),
            vy: Number(me.vy.toFixed(2)),
            angle: ra,
            hp: me.hp,
            score: me.score,
          });
        }
      }

      for (const ast of asteroidsRef.current) {
        ast.x = (ast.x + ast.vx + ARENA_W) % ARENA_W;
        ast.y = (ast.y + ast.vy + ARENA_H) % ARENA_H;
      }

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
            if (Math.hypot(bolt.x - ship.x, bolt.y - ship.y) < 22) {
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

      particlesRef.current = particlesRef.current.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 1;
        return p.life > 0;
      });

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#060812';
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        const grad = ctx.createRadialGradient(ARENA_W * 0.5, ARENA_H * 0.45, 20, ARENA_W * 0.5, ARENA_H * 0.45, 300);
        grad.addColorStop(0, 'rgba(99, 102, 241, 0.2)');
        grad.addColorStop(0.5, 'rgba(168, 85, 247, 0.08)');
        grad.addColorStop(1, 'rgba(6, 8, 18, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        for (const s of stars) {
          ctx.fillStyle = `rgba(255,255,255,${s.alpha})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const ast of asteroidsRef.current) {
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(ast.x, ast.y, ast.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        for (const p of particlesRef.current) {
          ctx.globalAlpha = Math.max(0, p.life / 24);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        for (const bolt of lasersRef.current) {
          ctx.strokeStyle = bolt.color;
          ctx.lineWidth = 4;
          ctx.globalAlpha = 0.45;
          ctx.beginPath();
          ctx.moveTo(bolt.x, bolt.y);
          ctx.lineTo(bolt.x - bolt.vx * 2.1, bolt.y - bolt.vy * 2.1);
          ctx.stroke();

          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(bolt.x, bolt.y);
          ctx.lineTo(bolt.x - bolt.vx * 1.4, bolt.y - bolt.vy * 1.4);
          ctx.stroke();
        }

        for (const ship of shipsRef.current.values()) {
          ctx.save();
          ctx.translate(ship.x, ship.y);
          ctx.rotate(ship.angle);
          ctx.fillStyle = ship.color;
          ctx.beginPath();
          ctx.moveTo(17, 0);
          ctx.lineTo(-10, -11);
          ctx.lineTo(-5, -3);
          ctx.lineTo(-12, 0);
          ctx.lineTo(-5, 3);
          ctx.lineTo(-10, 11);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.3;
          ctx.stroke();

          // Cockpit glow
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.ellipse(3, 0, 4.5, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // HP bar + Name
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.fillRect(ship.x - 18, ship.y - 24, 36, 4);
          ctx.fillStyle = ship.hp > 40 ? '#34d399' : '#fb7185';
          ctx.fillRect(ship.x - 18, ship.y - 24, (36 * ship.hp) / 100, 4);

          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(ship.username, ship.x, ship.y - 28);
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
  }, [currentUserId, currentUsername, fireLaser, onEmitAction]);

  const updateJoystick = (clientX: number, clientY: number, rect: DOMRect) => {
    const rawX = ((clientX - rect.left) / rect.width - 0.5) * 2;
    const rawY = ((clientY - rect.top) / rect.height - 0.5) * 2;
    const dist = Math.hypot(rawX, rawY);
    const dx = dist > 1 ? rawX / dist : rawX;
    const dy = dist > 1 ? rawY / dist : rawY;
    joyRef.current = { active: true, dx, dy };
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx * 24}px, ${dy * 24}px, 0)`;
    }
  };

  const resetJoystick = () => {
    joyRef.current = { active: false, dx: 0, dy: 0 };
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-2 p-2.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {hud.map(p => (
          <div
            key={p.userId}
            className="flex items-center gap-1.5 rounded-[8px] border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-1 text-[11px]"
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
            <span className="font-semibold text-[var(--foreground)]">{p.username}</span>
            <span className="text-[10px] text-[var(--gz-accent-3)]">{p.score} pts</span>
          </div>
        ))}
      </div>

      <div className="relative w-full max-w-[640px] overflow-hidden rounded-[12px] border border-[var(--gz-accent-border)] bg-[#060812] shadow-2xl">
        <canvas ref={canvasRef} width={ARENA_W} height={ARENA_H} className="block aspect-[640/420] w-full touch-none" />
      </div>

      {/* Responsive Dual-Thumb Touch Controls */}
      <div className="flex w-full max-w-[640px] items-center justify-between gap-3 px-2">
        <div
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId);
            updateJoystick(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
          }}
          onPointerMove={e => {
            if (!joyRef.current.active) return;
            updateJoystick(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
          }}
          onPointerUp={resetJoystick}
          onPointerCancel={resetJoystick}
          className="relative grid h-24 w-24 shrink-0 touch-none place-items-center rounded-full border-2 border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] select-none"
        >
          <div
            ref={knobRef}
            className="pointer-events-none grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-[var(--gz-accent-1)] text-[8px] font-bold text-white shadow-lg transition-transform duration-75"
          >
            FLY
          </div>
        </div>

        <p className="hidden text-center text-[10px] text-[var(--gz-muted)] sm:block">
          Desktop: WASD / Arrows to fly · Hold Space to rapid-fire
        </p>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={e => {
              e.currentTarget.setPointerCapture(e.pointerId);
              boostRef.current = true;
            }}
            onPointerUp={() => {
              boostRef.current = false;
            }}
            onPointerCancel={() => {
              boostRef.current = false;
            }}
            className="flex h-16 w-16 touch-none flex-col items-center justify-center gap-0.5 rounded-[10px] border border-sky-500/45 bg-sky-500/15 text-sky-500 active:scale-95"
            aria-label="Boost thrusters"
          >
            <Flame className="h-5 w-5" />
            <span className="text-[9px] font-bold uppercase">Boost</span>
          </button>

          <button
            type="button"
            onPointerDown={e => {
              e.currentTarget.setPointerCapture(e.pointerId);
              firingRef.current = true;
              fireLaser();
            }}
            onPointerUp={() => {
              firingRef.current = false;
            }}
            onPointerCancel={() => {
              firingRef.current = false;
            }}
            className="ios-send-btn flex h-20 w-20 touch-none flex-col items-center justify-center gap-0.5 rounded-[14px] shadow-xl active:scale-95"
            aria-label="Hold to fire plasma laser"
          >
            <Crosshair className="h-6 w-6" />
            <span className="text-[10px] font-extrabold uppercase">Fire</span>
          </button>
        </div>
      </div>
    </div>
  );
}
