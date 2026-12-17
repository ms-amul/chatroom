'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePwa } from './PwaProvider';
import ThemeToggleButton from './ThemeToggleButton';
import {
  ArrowRight,
  AudioLines,
  Download,
  EyeOff,
  Gamepad2,
  MessageCircle,
  PenTool,
  Radio,
  Tv,
  Video,
  X,
  Zap,
} from 'lucide-react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

const CONFETTI_PIECES = [
  { top: '10%', left: '6%', w: 9, h: 4, tone: '1', dx: '26px', dy: '-22px', rot: '140deg', dur: '11s', delay: '0s', op: 0.36 },
  { top: '18%', left: '22%', w: 7, h: 7, tone: '3', dx: '-18px', dy: '24px', rot: '-90deg', dur: '14s', delay: '-2s', op: 0.30 },
  { top: '12%', left: '46%', w: 8, h: 8, tone: '4', dx: '22px', dy: '18px', rot: '135deg', dur: '13s', delay: '-4s', op: 0.28 },
  { top: '15%', right: '14%', w: 8, h: 8, tone: '3', dx: '-24px', dy: '-18px', rot: '160deg', dur: '12s', delay: '-1s', op: 0.32 },
  { top: '30%', right: '6%', w: 11, h: 4, tone: '1', dx: '-28px', dy: '20px', rot: '-140deg', dur: '15s', delay: '-3s', op: 0.30 },
  { top: '48%', left: '4%', w: 8, h: 4, tone: '2', dx: '22px', dy: '-26px', rot: '125deg', dur: '13s', delay: '-6s', op: 0.32 },
  { top: '65%', left: '16%', w: 7, h: 7, tone: '3', dx: '18px', dy: '22px', rot: '-110deg', dur: '16s', delay: '-5s', op: 0.28 },
  { top: '72%', left: '42%', w: 10, h: 4, tone: '1', dx: '-22px', dy: '-18px', rot: '95deg', dur: '12s', delay: '-7s', op: 0.30 },
  { top: '60%', right: '12%', w: 8, h: 8, tone: '4', dx: '24px', dy: '-22px', rot: '-130deg', dur: '14s', delay: '-2.5s', op: 0.30 },
  { top: '80%', right: '26%', w: 9, h: 4, tone: '2', dx: '-16px', dy: '-24px', rot: '150deg', dur: '15s', delay: '-8s', op: 0.28 },
  { top: '38%', left: '34%', w: 6, h: 6, tone: '3', dx: '14px', dy: '-18px', rot: '110deg', dur: '12.5s', delay: '-3.5s', op: 0.24 },
  { top: '86%', left: '8%', w: 10, h: 4, tone: '1', dx: '20px', dy: '-16px', rot: '-95deg', dur: '13.5s', delay: '-4.5s', op: 0.26 },
] as const;

export default function HomePage({ onEnter, onPreload }: { onEnter: () => void; onPreload?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pageRef = useRef<HTMLElement>(null);
  const { canInstall, installing, iosHintOpen, setIosHintOpen, promptInstall } = usePwa();

  useEffect(() => {
    const canvas = canvasRef.current;
    const page = pageRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !page || !context) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let tick = 0;
    let frame = 0;
    const pointer = { x: 0, y: 0 };
    let particles: Particle[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(54, Math.max(22, Math.round((width * height) / 20000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.2,
        size: Math.random() * 1.4 + 0.55,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const draw = () => {
      tick += 1;
      context.clearRect(0, 0, width, height);
      const lightTheme = document.documentElement.dataset.theme === 'light';
      const driftX = reducedMotion ? 0 : pointer.x * 12;
      const driftY = reducedMotion ? 0 : pointer.y * 8;
      const glow = context.createRadialGradient(
        width * 0.64 + driftX,
        height * 0.36 + driftY,
        10,
        width * 0.64,
        height * 0.36,
        Math.max(width, height) * 0.56
      );
      glow.addColorStop(0, lightTheme ? 'rgba(232,117,69,.11)' : 'rgba(104,144,216,.13)');
      glow.addColorStop(0.45, lightTheme ? 'rgba(232,117,69,.04)' : 'rgba(79,118,190,.07)');
      glow.addColorStop(1, lightTheme ? 'rgba(244,242,238,0)' : 'rgba(11,13,18,0)');
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const point = particles[i];
        if (!reducedMotion) {
          point.x += point.vx;
          point.y += point.vy;
          if (point.x < 0 || point.x > width) point.vx *= -1;
          if (point.y < 0 || point.y > height) point.vy *= -1;
        }
        const pulse = reducedMotion ? 0.75 : 0.6 + Math.sin(tick * 0.014 + point.phase) * 0.22;
        for (let j = i + 1; j < particles.length; j += 1) {
          const other = particles[j];
          const distance = Math.hypot(point.x - other.x, point.y - other.y);
          if (distance < 96) {
            context.strokeStyle = `${lightTheme ? 'rgba(232,117,69' : 'rgba(104,144,216'},${
              (1 - distance / 96) * 0.14 * pulse
            })`;
            context.lineWidth = 0.6;
            context.beginPath();
            context.moveTo(point.x, point.y);
            context.lineTo(other.x, other.y);
            context.stroke();
          }
        }
        context.beginPath();
        context.arc(point.x, point.y, point.size * pulse, 0, Math.PI * 2);
        context.fillStyle = lightTheme
          ? `rgba(232,117,69,${0.18 + pulse * 0.2})`
          : `rgba(162,190,237,${0.18 + pulse * 0.26})`;
        context.fill();
      }
      if (!reducedMotion) frame = window.requestAnimationFrame(draw);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (reducedMotion) return;
      const bounds = page.getBoundingClientRect();
      pointer.x = (event.clientX - bounds.left - bounds.width / 2) / bounds.width;
      pointer.y = (event.clientY - bounds.top - bounds.height / 2) / bounds.height;
      page.style.setProperty('--pointer-x', String(pointer.x));
      page.style.setProperty('--pointer-y', String(pointer.y));
    };

    const onPointerLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
      page.style.setProperty('--pointer-x', '0');
      page.style.setProperty('--pointer-y', '0');
    };

    const revealObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    page.querySelectorAll('.goszip-reveal').forEach(element => revealObserver.observe(element));
    resize();
    draw();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    page.addEventListener('pointermove', onPointerMove, { passive: true });
    page.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      revealObserver.disconnect();
      page.removeEventListener('pointermove', onPointerMove);
      page.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <main ref={pageRef} className="goszip-home min-h-screen overflow-x-hidden">
      <canvas ref={canvasRef} className="goszip-home-particles" aria-hidden="true" />

      <nav className="goszip-home-nav relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <a href="#top" className="goszip-brand group relative flex items-center gap-2" aria-label="GosZip home">
          <span className="goszip-brand-wordmark text-[26px] leading-none tracking-tight sm:text-[32px]">
            Gos<span className="goszip-brand-zip">Zip</span>
          </span>
          <span className="goszip-live-dot mb-2.5 hidden sm:inline-block" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="goszip-brand-underline absolute -bottom-1 left-0 h-[2px] w-full origin-left rounded-full"
          />
        </a>

        <div className="flex items-center gap-2.5 text-xs font-medium sm:gap-4">
          <Link className="goszip-home-navlink hidden sm:inline" href="/live?mode=watch">
            Watch Party
          </Link>
          <Link className="goszip-home-navlink hidden sm:inline" href="/live?mode=uno">
            Live Games
          </Link>
          <Link className="goszip-home-navlink hidden md:inline" href="/live?mode=whiteboard">
            Whiteboard
          </Link>
          <ThemeToggleButton compact />
          <button
            type="button"
            onClick={onEnter}
            onMouseEnter={onPreload}
            onFocus={onPreload}
            className="goszip-home-nav-cta"
          >
            Open Chat <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </nav>

      {/* Full-Width Animated Mesh + Confetti Hero */}
      <section id="top" className="goszip-hero-stage flex w-full items-center">
        <div className="goszip-hero-mesh" aria-hidden="true">
          <div className="goszip-mesh-orb goszip-mesh-orb-a" />
          <div className="goszip-mesh-orb goszip-mesh-orb-b" />
          <div className="goszip-mesh-orb goszip-mesh-orb-c" />
          <div className="goszip-hero-grid" />
        </div>

        <div className="goszip-hero-confetti" aria-hidden="true">
          {CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={idx}
              className="goszip-confetti-bit"
              data-tone={piece.tone}
              style={{
                top: piece.top,
                left: 'left' in piece ? piece.left : undefined,
                right: 'right' in piece ? piece.right : undefined,
                width: `${piece.w}px`,
                height: `${piece.h}px`,
                ['--hc-dx' as string]: piece.dx,
                ['--hc-dy' as string]: piece.dy,
                ['--hc-rot' as string]: piece.rot,
                ['--hc-dur' as string]: piece.dur,
                ['--hc-delay' as string]: piece.delay,
                ['--hc-op' as string]: piece.op,
              }}
            />
          ))}
        </div>

        <div className="relative z-[1] mx-auto grid w-full max-w-6xl items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1.06fr_.94fr] lg:py-12">
          <div className="goszip-hero-copy relative z-10 max-w-[540px]">
            <div className="goszip-eyebrow mb-3">
              <span className="goszip-live-dot" aria-hidden="true" />
              Real-time lounge &amp; live studio
            </div>

            <h1 className="goszip-display-heading text-[clamp(2.2rem,5.2vw,3.9rem)] font-medium leading-[1.02] tracking-[-.035em] text-[var(--text-primary)]">
              Talk freely.
              <br />
              <span className="goszip-title-accent">Hang out live.</span>
            </h1>

            <p className="goszip-home-copy mt-4 max-w-[440px] text-sm leading-6 text-[var(--text-secondary)]">
              Rooms, private DMs, anonymous confessions, synced watch parties, whiteboards, and multiplayer games — all
              in one fast space.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onEnter}
                onMouseEnter={onPreload}
                onFocus={onPreload}
                className="goszip-primary-cta"
              >
                Enter Chatroom <ArrowRight className="h-4 w-4" />
              </button>
              <Link href="/live" className="goszip-secondary-cta">
                Live Studio <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {canInstall && (
                <button
                  type="button"
                  disabled={installing}
                  onClick={() => void promptInstall()}
                  className="goszip-secondary-cta"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  {installing ? 'Installing…' : 'Install App'}
                </button>
              )}
            </div>
            {iosHintOpen && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--surface-primary)] px-3 py-2 text-[11px] text-[var(--text-secondary)] shadow-sm">
                <span>Tap Safari&apos;s Share button, then choose &ldquo;Add to Home Screen&rdquo; to install GosZip.</span>
                <button
                  type="button"
                  onClick={() => setIosHintOpen(false)}
                  aria-label="Dismiss install hint"
                  className="rounded-md p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Compact Point-to-Point Highlights */}
            <div className="mt-7 grid grid-cols-3 gap-2">
              {[
                { step: '01', label: 'Rooms & DMs' },
                { step: '02', label: 'Watch & Calls' },
                { step: '03', label: 'Live Games' },
              ].map(item => (
                <div key={item.step} className="goszip-home-subbox rounded-xl px-3 py-2">
                  <span className="gz-accent-text block text-[9px] font-bold tracking-wider">{item.step}</span>
                  <span className="mt-0.5 block truncate text-[11px] font-semibold">{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Compact Animated Workspace Preview */}
          <div className="goszip-hero-art relative mx-auto flex w-full max-w-[420px] items-center justify-center">
            <div className="goszip-chat-preview goszip-parallax-card w-full">
              <div className="flex items-center justify-between border-b border-[var(--glass-border)] px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="goszip-room-icon">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <div>
                    <span className="block text-xs font-semibold">Lounge</span>
                    <span className="goszip-home-subtle block text-[10px]">Public room</span>
                  </div>
                </div>
                <span className="goszip-home-pill rounded-full px-2.5 py-0.5 text-[10px] font-semibold">18 online</span>
              </div>

              <div className="space-y-3 p-4">
                <div className="flex items-start gap-2.5">
                  <i className="goszip-mini-avatar mt-0.5 h-7 w-7">R</i>
                  <div className="min-w-0 flex-1">
                    <span className="goszip-demo-name">Riya · 11:42 PM</span>
                    <div className="goszip-demo-bubble !max-w-full">
                      <p>Watch party is live — UNO right after!</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <i className="goszip-mini-avatar goszip-mini-blue mt-0.5 h-7 w-7">
                    <Zap className="h-3.5 w-3.5" />
                  </i>
                  <div className="min-w-0 flex-1">
                    <span className="goszip-demo-name flex items-center gap-1">
                      <Zap className="h-2.5 w-2.5" /> Anonymous
                    </span>
                    <div className="goszip-demo-bubble goszip-demo-mine !max-w-full">
                      <p>Clean vibe, zero clutter.</p>
                    </div>
                  </div>
                </div>

                <div className="composer-anonymous-lightning flex items-center gap-2 rounded-xl border px-3 py-2">
                  <Zap className="gz-accent-text h-3.5 w-3.5 shrink-0" />
                  <span className="text-[11px] font-medium">Confession mode</span>
                  <span className="goszip-demo-send ml-auto">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Compact Capabilities Grid */}
      <section className="relative z-[1] mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="goszip-section-rule !mb-5" />
        <div className="goszip-reveal mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="goszip-section-kicker">
              <Radio className="h-3.5 w-3.5" /> Live Studio &amp; Chat
            </div>
            <h2 className="goszip-display-heading mt-1.5 text-[clamp(1.35rem,2.6vw,1.9rem)] font-medium leading-tight tracking-[-.03em]">
              Everything you need, ready in one tap.
            </h2>
          </div>
          <Link href="/live" className="goszip-home-pill rounded-full px-3 py-1 text-[11px] font-semibold">
            Explore Live Studio →
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Tv,
              title: 'Watch Parties',
              desc: 'Synced YouTube playback, screen share, and floating reactions.',
              href: '/live?mode=watch',
            },
            {
              icon: Video,
              title: 'Video, Voice & Board',
              desc: 'Live rooms with multi-ratio cams and a shared drawing canvas.',
              href: '/live?mode=video',
            },
            {
              icon: Gamepad2,
              title: 'Multiplayer Games',
              desc: 'Full UNO, Ludo, Snakes & Ladders, Space Duel, plus Scribble.',
              href: '/live?mode=uno',
            },
            {
              icon: Zap,
              title: 'Anonymous Mode',
              desc: 'Flip on lightning mode to send anonymous confessions in any room.',
            },
            {
              icon: EyeOff,
              title: 'View-Once Media',
              desc: 'Share protected 10-second photos that vanish right after closing.',
            },
            {
              icon: AudioLines,
              title: 'Voice, GIFs & Paste',
              desc: 'Inline voice notes, GIPHY search, and instant clipboard paste.',
            },
          ].map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="goszip-reveal goszip-feature-card flex items-start gap-3 p-4"
                style={{ transitionDelay: `${index * 45}ms` }}
              >
                <span className="goszip-feature-icon shrink-0">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="!mt-0 text-sm font-semibold">{item.title}</h3>
                    {item.href && (
                      <Link href={item.href} className="gz-accent-text shrink-0 text-[10px] font-semibold hover:underline">
                        Open
                      </Link>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Compact CTA */}
      <section className="relative z-[1] mx-auto max-w-6xl px-4 pb-8 pt-2 sm:px-6">
        <div className="goszip-home-note relative overflow-hidden rounded-2xl p-5 sm:p-6">
          <div className="relative z-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="goszip-display-heading text-lg font-medium sm:text-xl">Ready to jump in?</h2>
              <p className="goszip-home-copy mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
                Sign in or create an account in seconds.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href="/live?mode=whiteboard" className="goszip-secondary-cta !min-h-[40px]">
                <PenTool className="h-3.5 w-3.5" /> Whiteboard
              </Link>
              <button
                type="button"
                onClick={onEnter}
                onMouseEnter={onPreload}
                onFocus={onPreload}
                className="goszip-primary-cta !min-h-[40px]"
              >
                Enter Chatroom <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="goszip-home-footer relative z-[1] mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-[var(--glass-border)] px-4 py-5 text-xs text-[var(--text-secondary)] sm:px-6">
        <span className="flex items-center gap-2 font-medium">
          <span className="goszip-footer-mark">G</span>
          GosZip
        </span>
        <span>Chat rooms · Watch parties · Live games</span>
      </footer>
    </main>
  );
}
