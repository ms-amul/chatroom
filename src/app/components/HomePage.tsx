'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  AudioLines,
  EyeOff,
  Gamepad2,
  MessageCircle,
  Mic,
  MonitorUp,
  PenTool,
  Radio,
  ShieldCheck,
  Tv,
  Video,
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

export default function HomePage({ onEnter, onPreload }: { onEnter: () => void; onPreload?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pageRef = useRef<HTMLElement>(null);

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
      const count = Math.min(56, Math.max(24, Math.round((width * height) / 19000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.2,
        vy: (Math.random() - 0.5) * 0.18,
        size: Math.random() * 1.4 + 0.5,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const draw = () => {
      tick += 1;
      context.clearRect(0, 0, width, height);
      const lightTheme = document.documentElement.dataset.theme === 'light';
      const driftX = reducedMotion ? 0 : pointer.x * 10;
      const driftY = reducedMotion ? 0 : pointer.y * 6;
      const glow = context.createRadialGradient(
        width * 0.65 + driftX,
        height * 0.36 + driftY,
        10,
        width * 0.65,
        height * 0.36,
        Math.max(width, height) * 0.55
      );
      glow.addColorStop(0, lightTheme ? 'rgba(71,85,122,.1)' : 'rgba(90,101,140,.14)');
      glow.addColorStop(0.45, lightTheme ? 'rgba(71,85,122,.05)' : 'rgba(68,80,117,.08)');
      glow.addColorStop(1, lightTheme ? 'rgba(246,247,249,0)' : 'rgba(11,12,16,0)');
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
        const pulse = reducedMotion ? 0.75 : 0.6 + Math.sin(tick * 0.014 + point.phase) * 0.2;
        for (let j = i + 1; j < particles.length; j += 1) {
          const other = particles[j];
          const distance = Math.hypot(point.x - other.x, point.y - other.y);
          if (distance < 96) {
            context.strokeStyle = `${lightTheme ? 'rgba(71,85,122' : 'rgba(120,134,175'},${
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
          ? `rgba(71,85,122,${0.14 + pulse * 0.18})`
          : `rgba(154,167,201,${0.18 + pulse * 0.28})`;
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
      { threshold: 0.1 }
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

      <nav className="goszip-home-nav relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <a href="#top" className="goszip-brand group relative flex items-center gap-2.5" aria-label="GosZip home">
          <span className="goszip-brand-wordmark text-[28px] leading-none tracking-tight sm:text-[34px]">
            Gos<span className="goszip-brand-zip">Zip</span>
          </span>
          <span className="goszip-live-dot mb-3 hidden sm:inline-block" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="goszip-brand-underline absolute -bottom-1 left-0 h-[2px] w-full origin-left rounded-full"
          />
        </a>

        <div className="flex items-center gap-3 text-xs font-medium sm:gap-5">
          <Link className="goszip-home-navlink hidden sm:inline" href="/live?mode=watch">
            Watch Party
          </Link>
          <Link className="goszip-home-navlink hidden sm:inline" href="/live?mode=video">
            Video &amp; Voice
          </Link>
          <Link className="goszip-home-navlink hidden md:inline" href="/live?mode=whiteboard">
            Whiteboard
          </Link>
          <button
            type="button"
            onClick={onEnter}
            onMouseEnter={onPreload}
            onFocus={onPreload}
            className="goszip-home-nav-cta"
          >
            Open Chatroom <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </nav>

      {/* Full-Width Animated Hero */}
      <section id="top" className="goszip-hero-stage flex w-full items-center">
        <div className="goszip-hero-mesh" aria-hidden="true">
          <div className="goszip-mesh-orb goszip-mesh-orb-a" />
          <div className="goszip-mesh-orb goszip-mesh-orb-b" />
          <div className="goszip-mesh-orb goszip-mesh-orb-c" />
          <div className="goszip-hero-grid" />
        </div>

        <div className="goszip-hero-confetti" aria-hidden="true">
          {[
            { top: '12%', left: '8%', w: 9, h: 4, tone: '1', dx: '26px', dy: '-22px', rot: '140deg', dur: '11s', delay: '0s', op: 0.34 },
            { top: '20%', left: '24%', w: 7, h: 7, tone: '3', dx: '-18px', dy: '24px', rot: '-90deg', dur: '14s', delay: '-2s', op: 0.28 },
            { top: '14%', left: '48%', w: 10, h: 4, tone: '2', dx: '20px', dy: '18px', rot: '115deg', dur: '13s', delay: '-4s', op: 0.3 },
            { top: '16%', right: '16%', w: 8, h: 8, tone: '3', dx: '-24px', dy: '-18px', rot: '160deg', dur: '12s', delay: '-1s', op: 0.32 },
            { top: '34%', right: '6%', w: 11, h: 4, tone: '1', dx: '-28px', dy: '20px', rot: '-140deg', dur: '15s', delay: '-3s', op: 0.28 },
            { top: '52%', left: '5%', w: 8, h: 4, tone: '2', dx: '22px', dy: '-26px', rot: '125deg', dur: '13s', delay: '-6s', op: 0.3 },
            { top: '68%', left: '18%', w: 7, h: 7, tone: '3', dx: '18px', dy: '22px', rot: '-110deg', dur: '16s', delay: '-5s', op: 0.26 },
            { top: '74%', left: '44%', w: 10, h: 4, tone: '1', dx: '-22px', dy: '-18px', rot: '95deg', dur: '12s', delay: '-7s', op: 0.28 },
            { top: '64%', right: '14%', w: 9, h: 4, tone: '2', dx: '24px', dy: '-22px', rot: '-130deg', dur: '14s', delay: '-2.5s', op: 0.32 },
            { top: '82%', right: '28%', w: 8, h: 8, tone: '3', dx: '-16px', dy: '-24px', rot: '150deg', dur: '15s', delay: '-8s', op: 0.25 },
          ].map((piece, idx) => (
            <span
              key={idx}
              className="goszip-confetti-bit"
              data-tone={piece.tone}
              style={{
                top: piece.top,
                left: piece.left,
                right: piece.right,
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

        <div className="relative z-[1] mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-10 sm:px-8 lg:grid-cols-[1.08fr_.92fr] lg:py-16">
          <div className="goszip-hero-copy relative z-10 max-w-[580px]">
            <h1 className="goszip-display-heading text-[clamp(2.45rem,5.4vw,4.25rem)] font-medium leading-[1.01] tracking-[-.035em] text-[var(--foreground)]">
              Talk freely.
              <br />
              <span className="goszip-title-accent">Stream &amp; hang out live.</span>
            </h1>
            <p className="goszip-home-copy mt-5 max-w-[480px] text-sm leading-6 text-[var(--gz-muted)] sm:text-[15px]">
              Instant community rooms, lightning-mode anonymous confessions, synchronized YouTube watch parties, and
              live video lounges built for speed.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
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
                Open Live Studio <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Animated 3-Step Onboarding Strip */}
            <div className="mt-8 grid grid-cols-3 gap-2.5">
              {[
                { step: '01', label: 'Pick a room', sub: 'Lounge or Live' },
                { step: '02', label: 'Go live', sub: 'Watch, Cam, Board' },
                { step: '03', label: 'Stay light', sub: 'Auto-expires' },
              ].map((item, idx) => (
                <div
                  key={item.step}
                  className="goszip-home-subbox rounded-xl px-3 py-2.5 transition-colors"
                  style={{ animationDelay: `${idx * 120}ms` }}
                >
                  <span className="gz-accent-text block text-[9px] font-bold tracking-wider">{item.step}</span>
                  <span className="mt-0.5 block truncate text-[11px] font-semibold">{item.label}</span>
                  <span className="goszip-home-subtle block truncate text-[9px]">{item.sub}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Authentic GosZip Workspace Preview */}
          <div className="goszip-hero-art relative mx-auto flex w-full max-w-[470px] items-center justify-center">
            <div className="goszip-art-halo" />
            <div className="goszip-chat-preview goszip-parallax-card w-full">
              {/* Workspace Top Pill */}
              <div className="flex items-center justify-between border-b border-[var(--gz-border)] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="goszip-room-icon">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <div>
                    <span className="block text-xs font-semibold">Lounge · #general</span>
                    <span className="goszip-home-subtle block text-[10px] text-[var(--gz-muted)]">
                      24h room TTL · Filter active
                    </span>
                  </div>
                </div>
                <span className="goszip-home-pill rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                  18 online
                </span>
              </div>

              <div className="space-y-3 p-4">
                {/* Real Reply + Thread Preview */}
                <div className="flex items-start gap-2.5">
                  <i className="goszip-mini-avatar mt-0.5 h-8 w-8">R</i>
                  <div className="min-w-0 flex-1">
                    <span className="goszip-demo-name">riya · 11:42 PM</span>
                    <div className="goszip-demo-bubble !max-w-full">
                      <div className="mb-1.5 rounded-r-md border-l-2 border-[var(--gz-accent-1)] bg-black/[.12] px-2 py-1 text-[9px] opacity-85">
                        <span className="block font-semibold text-[var(--gz-accent-3)]">@arjun</span>
                        Starting watch party after this round?
                      </div>
                      <p>
                        Just spun up a Watch Party — hop in: <span className="underline text-[var(--gz-accent-3)]">/live/w-84k2</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Anonymous Lightning Confession */}
                <div className="flex items-start gap-2.5">
                  <i className="goszip-mini-avatar goszip-mini-blue mt-0.5 h-8 w-8">
                    <Zap className="h-3.5 w-3.5" />
                  </i>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="goszip-demo-name !mb-0 flex items-center gap-1">
                        <Zap className="h-2.5 w-2.5" /> Anonymous
                      </span>
                      <span className="goszip-home-subtle text-[9px]">Confession mode</span>
                    </div>
                    <div className="goszip-demo-bubble goszip-demo-mine mt-1 !max-w-full">
                      <p>No traces, no clutter — just real conversations.</p>
                    </div>
                  </div>
                </div>

                {/* Quick Capabilities Footer */}
                <div className="goszip-home-subbox flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-[10px]">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Tv className="gz-accent-text h-3.5 w-3.5" /> Watch Party
                  </span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <PenTool className="gz-accent-text h-3.5 w-3.5" /> Whiteboard
                  </span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <Gamepad2 className="gz-accent-text h-3.5 w-3.5" /> Scribble
                  </span>
                </div>

                <div className="composer-anonymous-lightning flex items-center gap-2 rounded-xl border px-3 py-2">
                  <Zap className="gz-accent-text h-3.5 w-3.5 shrink-0" />
                  <span className="text-[11px] font-medium">Anonymous confession active</span>
                  <span className="goszip-demo-send ml-auto">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Spaces Bento */}
      <section id="live-spaces" className="relative z-[1] mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:py-10">
        <div className="goszip-section-rule !mb-6" />
        <div className="goszip-reveal mb-5 max-w-xl">
          <div className="goszip-section-kicker">
            <Radio className="h-3.5 w-3.5" /> Zero-Trace Live Spaces
          </div>
          <h2 className="goszip-display-heading mt-2 text-[clamp(1.45rem,3vw,2.1rem)] font-medium leading-[1.1] tracking-[-.03em]">
            Real-time rooms that leave nothing behind.
          </h2>
        </div>

        <div className="grid gap-3.5 lg:grid-cols-2">
          <article className="goszip-reveal goszip-feature-card !min-h-0 flex flex-col justify-between gap-4 !p-4">
            <div>
              <div className="flex items-center gap-3">
                <span className="goszip-feature-icon">
                  <Tv className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="!mt-0 text-base font-semibold">Watch Party Stage</h3>
                  <p className="goszip-home-subtle text-[11px] text-[var(--gz-muted)]">Synced YouTube · Screen Share · Live Bubbles</p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-6">
                Paste any YouTube link to sync playback for the room or share your screen onto the main stage. Messages
                and reactions float as bubbles and expire automatically.
              </p>
            </div>
            <div className="goszip-home-subbox flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[11px]">
              <span className="flex items-center gap-2 font-medium">
                <MonitorUp className="gz-accent-text h-3.5 w-3.5" /> Stage active · P2P WebRTC
              </span>
              <Link href="/live?mode=watch" className="goszip-home-pill rounded-md px-2.5 py-1 text-[10px] font-semibold">
                Launch Watch Party
              </Link>
            </div>
          </article>

          <article className="goszip-reveal goszip-feature-card flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center gap-3">
                <span className="goszip-feature-icon goszip-feature-icon-peach">
                  <Video className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="!mt-0 text-base font-semibold">Video, Voice &amp; Whiteboard</h3>
                  <p className="goszip-home-subtle text-[11px] text-[var(--gz-muted)]">2-Person Spotlight · 4 Aspect Ratios · Touch Canvas</p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-6">
                Switch participant camera tiles between 16:9, 4:3, 1:1, and 9:16, enjoy an automatic 2-person spotlight
                layout, or toggle the live collaborative whiteboard anytime.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/live?mode=video" className="goszip-home-pill rounded-lg px-2.5 py-1 text-[10px] font-semibold">
                Video Room
              </Link>
              <Link href="/live?mode=voice" className="goszip-home-pill rounded-lg px-2.5 py-1 text-[10px] font-semibold">
                Voice Room
              </Link>
              <Link href="/live?mode=whiteboard" className="goszip-home-subbox ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-medium">
                <PenTool className="gz-accent-text h-3 w-3" /> Whiteboard
              </Link>
            </div>
          </article>
        </div>
      </section>

      {/* Clean Capabilities List */}
      <section id="capabilities" className="relative z-[1] mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:py-10">
        <div className="goszip-section-rule !mb-6" />
        <div className="goszip-reveal mb-5">
          <h2 className="goszip-display-heading text-[clamp(1.35rem,2.6vw,1.85rem)] font-medium tracking-[-.03em]">
            Everything built into <code className="goszip-home-pill rounded-lg px-2 py-0.5 text-xs font-semibold">/chat</code>
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Zap,
              title: 'Anonymous Confessions',
              desc: 'Flip on lightning mode from the + menu to post anonymously in any room.',
            },
            {
              icon: EyeOff,
              title: 'View-Once 10s Media',
              desc: 'Protected canvas photos purge from storage and MongoDB the instant they close.',
            },
            {
              icon: MessageCircle,
              title: 'GIPHY & Clipboard Paste',
              desc: 'Search trending GIFs or paste images directly from your clipboard.',
            },
            {
              icon: AudioLines,
              title: 'Inline Voice Notes',
              desc: 'Record compressed mono voice messages directly inside the composer.',
            },
            {
              icon: Gamepad2,
              title: 'In-Chat Games & Scribble',
              desc: 'Tic-Tac-Toe, RPS, Dice, Coin Flip, Word Scramble, Polls, and Scribble rooms.',
            },
            {
              icon: ShieldCheck,
              title: 'Smart Filtering & DND',
              desc: 'Local EN/HI/TE Lounge filter, unfiltered Adult Room, and Free/Offline/DND status.',
            },
          ].map(item => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="goszip-reveal goszip-feature-card !min-h-0 flex items-start gap-3.5 !p-4">
                <span className="goszip-feature-icon shrink-0">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="!mt-0 text-sm font-semibold">{item.title}</h3>
                  <p className="mt-1 text-xs leading-5">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-[1] mx-auto max-w-6xl px-4 pb-10 pt-2 sm:px-8">
        <div className="goszip-home-note relative overflow-hidden rounded-2xl p-5 sm:p-6">
          <div className="goszip-note-glow" aria-hidden="true" />
          <div className="relative z-10 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="goszip-display-heading text-xl font-medium sm:text-2xl">
                Ready to jump into the Lounge?
              </h2>
              <p className="goszip-home-copy mt-1 text-xs text-[#a3add0] sm:text-sm">
                Sign in or create an account in seconds — DMs expire in 3 days, rooms in 1 day.
              </p>
            </div>
            <button
              type="button"
              onClick={onEnter}
              onMouseEnter={onPreload}
              onFocus={onPreload}
              className="goszip-primary-cta shrink-0"
            >
              Open Chatroom <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <footer className="goszip-home-footer relative z-[1] mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-white/[.08] px-4 py-6 text-xs text-[#8f98b8] sm:px-8">
        <span className="flex items-center gap-2 font-medium">
          <span className="goszip-footer-mark">G</span>
          GosZip · Live chat, watch parties &amp; zero-trace rooms
        </span>
        <span className="flex items-center gap-1.5">
          <Mic className="h-3.5 w-3.5" /> Mobile &amp; Desktop Ready
        </span>
      </footer>
    </main>
  );
}
