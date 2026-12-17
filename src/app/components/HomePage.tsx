'use client';

import '@/app/styles/home.css';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  EyeOff,
  Gamepad2,
  MessageSquare,
  Mic,
  Plus,
  Send,
  Shield,
  Tv,
} from 'lucide-react';
import ThemeToggleButton from '@/app/components/ThemeToggleButton';

interface HomePageProps {
  onEnter: () => void;
  onPreload?: () => void;
}

export default function HomePage({ onEnter, onPreload }: HomePageProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;

    const reveals = Array.from(root.querySelectorAll<HTMLElement>('.goszip-reveal'));
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    reveals.forEach(el => observer.observe(el));

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canvas || !ctx || reduced) return () => observer.disconnect();

    let w = 0;
    let h = 0;
    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pts = Array.from({ length: 24 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      vx: (((i % 5) - 2) || 1) * 0.00014,
      vy: (((i % 3) - 1) || 0.7) * 0.00011,
      r: (i % 3) + 1.1,
    }));

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const particleColor = isLight ? '232, 117, 69' : '104, 144, 216';
      pts.forEach((p, idx) => {
        p.x = (p.x + p.vx + 1) % 1;
        p.y = (p.y + p.vy + 1) % 1;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${particleColor}, ${idx % 3 === 0 ? 0.28 : 0.14})`;
        ctx.fill();
      });
      raf = window.requestAnimationFrame(draw);
    };

    resize();
    draw();
    window.addEventListener('resize', resize, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={pageRef}
      className="goszip-home relative min-h-screen overflow-x-clip text-[var(--text-primary)]"
    >
      <header className="goszip-home-nav relative z-20 border-b border-[var(--glass-border)]">
        <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            className="goszip-brand group relative inline-flex items-baseline py-1 select-none"
          >
            <span className="goszip-brand-wordmark text-[25px] leading-none sm:text-[28px]">
              Gos<span className="goszip-brand-zip">Zip</span>
            </span>
            <span
              aria-hidden="true"
              className="goszip-brand-underline absolute right-0 -bottom-0.5 left-0 h-[1.5px] origin-left"
            />
          </Link>

          <nav className="flex items-center gap-4 sm:gap-6">
            <a
              href="#spaces"
              className="goszip-home-navlink hidden text-[13px] font-medium sm:inline"
            >
              Spaces
            </a>
            <Link
              href="/live"
              className="goszip-home-navlink hidden text-[13px] font-medium sm:inline"
            >
              Live Arena
            </Link>
            <ThemeToggleButton compact />
            <button
              type="button"
              onClick={onEnter}
              onMouseEnter={onPreload}
              onFocus={onPreload}
              onTouchStart={onPreload}
              className="goszip-home-nav-cta"
            >
              <span>Open Chat</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </nav>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero */}
        <section className="goszip-hero-stage border-b border-[var(--glass-border)]">
          <canvas ref={canvasRef} aria-hidden="true" className="goszip-home-particles" />
          <div aria-hidden="true" className="goszip-hero-grid" />

          <div className="relative z-10 mx-auto grid max-w-[1160px] items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
            <div className="goszip-hero-copy lg:col-span-6">
              <p className="goszip-eyebrow mb-4">
                <span className="goszip-live-dot" aria-hidden="true" />
                Ephemeral rooms · Live hangout
              </p>

              <h1 className="goszip-display-heading text-[clamp(2.45rem,5.2vw,4.15rem)] leading-[1.01] font-semibold tracking-[-0.032em] text-[var(--text-primary)]">
                Talk freely.
                <br />
                Hang out <span className="goszip-title-accent">live.</span>
              </h1>

              <p className="mt-4 max-w-[44ch] text-[15px] leading-[1.6] text-[var(--text-secondary)]">
                Fast group lounges, private invite rooms, anonymous confessions, view-once drops,
                and real-time watch &amp; game sessions — built to stay light.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onEnter}
                  onMouseEnter={onPreload}
                  onFocus={onPreload}
                  onTouchStart={onPreload}
                  className="goszip-primary-cta"
                >
                  <span>Enter Chatroom</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link href="/live" className="goszip-secondary-cta">
                  <Tv className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
                  <span>Open Live Arena</span>
                </Link>
              </div>

              <dl className="mt-9 grid grid-cols-3 gap-4 border-t border-[var(--glass-border)] pt-5">
                <div>
                  <dt className="text-[11px] font-medium text-[var(--text-muted)]">Rooms &amp; DMs</dt>
                  <dd className="mt-1 text-[13px] font-semibold text-[var(--text-primary)]">
                    Auto-expiring
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-[var(--text-muted)]">Live Arena</dt>
                  <dd className="mt-1 text-[13px] font-semibold text-[var(--text-primary)]">
                    Zero DB trace
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-[var(--text-muted)]">Built-in Play</dt>
                  <dd className="mt-1 text-[13px] font-semibold text-[var(--text-primary)]">
                    UNO · Ludo · Scribble
                  </dd>
                </div>
              </dl>
            </div>

            {/* Product Specimen */}
            <div className="goszip-hero-art lg:col-span-6">
              <div className="goszip-chat-preview" aria-label="GosZip workspace preview">
                {/* Window Top Bar */}
                <div className="flex items-center justify-between gap-3 border-b border-[var(--glass-border)] bg-[var(--surface-secondary)] px-4 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
                    <span className="truncate text-[12.5px] font-semibold text-[var(--text-primary)]">
                      #lounge
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">14 active</span>
                  </div>
                  <span className="rounded-[6px] border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                    Live Sync
                  </span>
                </div>

                {/* Thread Body */}
                <div className="space-y-3.5 p-4 sm:p-5">
                  <div className="flex items-start gap-2.5">
                    <span className="goszip-mini-avatar" aria-hidden="true">M</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                          Maya
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)]">2m</span>
                      </div>
                      <div className="mt-1 rounded-[10px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 py-2 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                        Queued our late-night playlist in Live Arena + spun up an 8-player UNO table.
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <span className="goszip-mini-avatar goszip-mini-blue" aria-hidden="true">?</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                          Anonymous
                        </span>
                        <span className="rounded-[5px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-1.5 py-0.5 text-[9.5px] font-medium text-[var(--text-muted)]">
                          Confession
                        </span>
                      </div>
                      <div className="mt-1 rounded-[10px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 py-2 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                        Honestly these late night whiteboard sessions beat every group call app.
                      </div>
                    </div>
                  </div>

                  {/* Outgoing View-Once + Live Invite */}
                  <div className="flex justify-end">
                    <div className="max-w-[82%] space-y-1.5">
                      <div className="flex items-center justify-end gap-2 rounded-[10px] border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-[12px] font-medium text-[var(--text-primary)]">
                        <EyeOff className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
                        <span>View-once snapshot (10s)</span>
                      </div>
                      <p className="text-right text-[10px] text-[var(--text-muted)]">
                        Seen · expires automatically
                      </p>
                    </div>
                  </div>
                </div>

                {/* Attached Composer Bar */}
                <div className="flex items-center gap-2 border-t border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3.5 py-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-primary)] text-[var(--text-secondary)]">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="flex-1 truncate text-[12px] text-[var(--text-muted)]">
                    Message #lounge or drop a game…
                  </span>
                  <span className="goszip-demo-send" aria-hidden="true">
                    <Send className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Architectural Bento Capabilities */}
        <section id="spaces" className="mx-auto max-w-[1160px] px-5 py-16 sm:px-8 sm:py-20">
          <div className="goszip-reveal mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="goszip-section-kicker mb-2">Inside GosZip</p>
              <h2 className="goszip-display-heading text-[clamp(1.75rem,3.4vw,2.55rem)] leading-[1.08] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
                Built for rooms, not feeds.
              </h2>
            </div>
            <p className="max-w-[40ch] text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
              Every space is tuned for live conversation, shared playback, and instant turn-based play.
            </p>
          </div>

          <div className="goszip-reveal grid grid-cols-1 gap-px overflow-hidden rounded-[14px] border border-[var(--glass-border)] bg-[var(--glass-border)] md:grid-cols-12">
            <article className="goszip-bento-cell p-6 md:col-span-7">
              <div className="flex items-start justify-between gap-3">
                <span className="goszip-feature-icon">
                  <Tv className="h-4 w-4" aria-hidden="true" />
                </span>
                <Link
                  href="/live"
                  className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-text)]"
                >
                  <span>Launch /live</span>
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
              <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                Live Arena &amp; Collaborative Whiteboards
              </h3>
              <p className="mt-2 max-w-[52ch] text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                Spin up standalone shareable sessions for synchronized Watch Parties, Voice &amp; Video rooms,
                and real-time canvas Whiteboards with zero persisted message logs.
              </p>
            </article>

            <article className="goszip-bento-cell p-6 md:col-span-5">
              <span className="goszip-feature-icon">
                <Gamepad2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                Multiplayer &amp; In-Chat Games
              </h3>
              <p className="mt-2 text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                Host 2–12 player UNO, Ludo, Snakes &amp; Ladders, Space Duel, and Scribble drawing rooms,
                or launch instant Blackjack, Bingo, and Checkers straight inside DMs.
              </p>
            </article>

            <article className="goszip-bento-cell p-6 md:col-span-4">
              <span className="goszip-feature-icon">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                Anonymous Confessions
              </h3>
              <p className="mt-2 text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                Toggle anonymous mode inside room threads to speak openly while keeping moderation tools active.
              </p>
            </article>

            <article className="goszip-bento-cell p-6 md:col-span-4">
              <span className="goszip-feature-icon">
                <Mic className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                View-Once &amp; Voice Notes
              </h3>
              <p className="mt-2 text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                Paste clipboard images into a 10-second protected viewer or record compact inline voice clips on the fly.
              </p>
            </article>

            <article className="goszip-bento-cell p-6 md:col-span-4">
              <span className="goszip-feature-icon">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                Private Rooms &amp; Direct Chats
              </h3>
              <p className="mt-2 text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                Password-gated rooms with 24-hour passes, `@mentions`, DND controls, and floating DM dock windows.
              </p>
            </article>
          </div>
        </section>

        {/* Closing Action Band */}
        <section className="mx-auto max-w-[1160px] px-5 pb-14 sm:px-8">
          <div className="goszip-reveal flex flex-col items-start justify-between gap-5 rounded-[14px] border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] px-6 py-7 sm:flex-row sm:items-center sm:px-8">
            <div>
              <h2 className="goszip-display-heading text-[clamp(1.4rem,2.6vw,1.9rem)] leading-tight font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Ready when your group is.
              </h2>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Step into Lounge or open a shareable live table in one click.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onEnter}
                onMouseEnter={onPreload}
                onFocus={onPreload}
                onTouchStart={onPreload}
                className="goszip-primary-cta"
              >
                <span>Open Chatroom</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <Link href="/live" className="goszip-secondary-cta">
                <span>Live Arena</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[var(--glass-border)] px-5 py-6 sm:px-8">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--text-muted)]">
          <div className="flex items-center gap-2">
            <span className="goszip-brand-wordmark text-[15px]">
              Gos<span className="goszip-brand-zip">Zip</span>
            </span>
            <span>· Ephemeral chat, games &amp; live hangout</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/chat" className="transition-colors hover:text-[var(--text-primary)]">
              Chatroom
            </Link>
            <Link href="/live" className="transition-colors hover:text-[var(--text-primary)]">
              Live Arena
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
