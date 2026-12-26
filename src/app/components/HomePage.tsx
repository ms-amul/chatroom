'use client';

import '@/app/styles/home.css';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  EyeOff,
  Gamepad2,
  Heart,
  Image as ImageIcon,
  LockKeyhole,
  MessageCircle,
  MessageSquare,
  Mic,
  MonitorPlay,
  Paintbrush,
  Play,
  Plus,
  Send,
  Shield,
  Sparkles,
  UsersRound,
  Zap,
} from 'lucide-react';
import ThemeToggleButton from '@/app/components/ThemeToggleButton';

const ReferenceGlobe = dynamic(() => import('@/app/components/home/ReferenceGlobe'), {
  ssr: false,
  loading: () => null,
});

interface HomePageProps {
  onEnter: () => void;
  onPreload?: () => void;
}

const FEATURES = [
  {
    number: '01',
    icon: MessageCircle,
    title: 'Rooms and direct chats',
    body: 'Use the shared Lounge, create a private room, or message someone one-to-one.',
    className: 'home-feature-room',
    detail: 'Rooms, direct chats, presence',
  },
  {
    number: '02',
    icon: EyeOff,
    title: 'Photos and voice notes',
    body: 'Send compressed media, record a voice note, or share an image that can be viewed once.',
    className: 'home-feature-media',
    detail: 'View once, voice notes',
  },
  {
    number: '03',
    icon: Heart,
    title: 'Anonymous confessions',
    body: 'Post to the Lounge without showing your name to other members. Moderation still applies.',
    className: 'home-feature-confession',
    detail: 'Anonymous, moderated',
  },
  {
    number: '04',
    icon: Gamepad2,
    title: 'Games in chat and Live Arena',
    body: 'Start a quick conversation game or invite everyone to a multiplayer match.',
    className: 'home-feature-games',
    detail: 'In-chat, multiplayer',
  },
];

const GAMES = [
  { icon: Gamepad2, title: 'UNO', note: 'Play with 2 to 6 people' },
  { icon: Heart, title: 'Ludo', note: 'Play with 2 to 4 people' },
  { icon: Paintbrush, title: 'Scribble', note: 'Draw and guess together' },
  { icon: Zap, title: 'Space Duel', note: 'A fast multiplayer match' },
];


export default function HomePage({ onEnter, onPreload }: HomePageProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<HTMLDivElement>(null);
  const [navScrolled, setNavScrolled] = useState(false);
  const [mountGlobe, setMountGlobe] = useState(false);

  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => setMountGlobe(true), { timeout: 350 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setMountGlobe(true), 60);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = pageRef.current;
    const ace = root?.querySelector<HTMLElement>('.goszip-scroll-ace') || null;
    let rafId = 0;

    const waypoints = [
      { p: 0.0, x: 38, y: 12, rot: -45, s: 0.65, op: 0 },
      { p: 0.08, x: 34, y: 24, rot: 18, s: 1.0, op: 0.96 },
      { p: 0.21, x: 30, y: 34, rot: -10, s: 1.02, op: 0.98 }, // Settles on Platform card
      { p: 0.32, x: 4, y: 26, rot: 180, s: 0.94, op: 0.96 }, // Mid-flight spin
      { p: 0.43, x: -28, y: 36, rot: 370, s: 1.02, op: 0.98 }, // Settles on Privacy Retention card
      { p: 0.53, x: 2, y: 28, rot: 540, s: 0.94, op: 0.96 }, // Mid-flight spin
      { p: 0.64, x: 29, y: 40, rot: 710, s: 1.04, op: 0.98 }, // Settles on Live Arena / Game Night
      { p: 0.72, x: 0, y: 30, rot: 880, s: 0.95, op: 0.96 }, // Mid-flight spin
      { p: 0.82, x: -26, y: 38, rot: 1094, s: 1.04, op: 0.98 }, // Settles on Games grid
      { p: 0.94, x: 20, y: 62, rot: 1446, s: 0.96, op: 0.94 }, // Settles seamlessly at Footer
      { p: 1.0, x: 22, y: 68, rot: 1448, s: 0.94, op: 0.9 },
    ];

    const smoothstep = (t: number) => t * t * (3 - 2 * t);
    let targetP = 0;
    let currentP = 0;
    let initialized = false;

    const applyAceAtProgress = (p: number) => {
      if (!ace) return;
      let a = waypoints[0];
      let b = waypoints[waypoints.length - 1];
      for (let i = 0; i < waypoints.length - 1; i += 1) {
        if (p >= waypoints[i].p && p <= waypoints[i + 1].p) {
          a = waypoints[i];
          b = waypoints[i + 1];
          break;
        }
      }
      const span = Math.max(0.0001, b.p - a.p);
      const t = smoothstep(Math.min(1, Math.max(0, (p - a.p) / span)));
      const xVw = a.x + (b.x - a.x) * t;
      const yVh = a.y + (b.y - a.y) * t;
      const rotDeg = a.rot + (b.rot - a.rot) * t;
      const scale = a.s + (b.s - a.s) * t;
      const opacity = a.op + (b.op - a.op) * t;
      const tiltY = Math.sin(p * Math.PI * 6) * 18;
      const tiltX = Math.cos(p * Math.PI * 5) * 10;

      ace.style.setProperty('--ace-x', `${xVw.toFixed(2)}vw`);
      ace.style.setProperty('--ace-y', `${yVh.toFixed(2)}vh`);
      ace.style.setProperty('--ace-rot', `${rotDeg.toFixed(1)}deg`);
      ace.style.setProperty('--ace-tilty', `${tiltY.toFixed(1)}deg`);
      ace.style.setProperty('--ace-tiltx', `${tiltX.toFixed(1)}deg`);
      ace.style.setProperty('--ace-s', `${scale.toFixed(3)}`);
      ace.style.setProperty('--ace-opacity', `${opacity.toFixed(3)}`);
    };

    const tick = () => {
      rafId = 0;
      if (reducedMotion) {
        ace?.style.setProperty('--ace-opacity', '0');
        return;
      }
      // Silky-smooth exponential damping so the Ace card glides unhurriedly
      currentP += (targetP - currentP) * 0.068;
      if (Math.abs(targetP - currentP) < 0.0004) {
        currentP = targetP;
      }
      applyAceAtProgress(currentP);
      if (currentP !== targetP) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const syncScroll = () => {
      const scrollY = window.scrollY;
      setNavScrolled(scrollY > 28);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      targetP = Math.min(1, Math.max(0, scrollY / maxScroll));
      if (!initialized) {
        initialized = true;
        currentP = targetP;
        applyAceAtProgress(currentP);
        return;
      }
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const onScroll = () => {
      syncScroll();
    };

    syncScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    const root = pageRef.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );
    root.querySelectorAll<HTMLElement>('.goszip-reveal').forEach(element => observer.observe(element));
    root.classList.add('goszip-motion-ready');
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const root = pageRef.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const sections = Array.from(root.querySelectorAll<HTMLElement>('.goszip-vortex-section'));
    if (sections.length === 0) return;

    const spacesSection = root.querySelector<HTMLElement>('#spaces');
    const spaceCards = spacesSection ? Array.from(spacesSection.querySelectorAll<HTMLElement>('.goszip-editorial-feature')) : [];
    const gamesSection = root.querySelector<HTMLElement>('#games');
    const gameCards = gamesSection ? Array.from(gamesSection.querySelectorAll<HTMLElement>('.goszip-game-card')) : [];

    const visibleSet = new Set<HTMLElement>();
    const vortexState = new WeakMap<HTMLElement, { p: number; sign: number }>();
    const cardState = new WeakMap<HTMLElement, number>();
    let rafId = 0;

    const updateCardSequence = (section: HTMLElement | null, cards: HTMLElement[], vh: number): boolean => {
      if (!section || cards.length === 0 || !visibleSet.has(section)) return false;
      const rect = section.getBoundingClientRect();
      const span = Math.max(1, rect.height + vh * 0.45);
      const raw = (vh * 0.78 - rect.top) / span;
      const progress = Math.max(0, Math.min(1, raw));
      const activePos = progress * (cards.length - 1);
      let moving = false;
      cards.forEach((card, index) => {
        const dist = Math.abs(activePos - index);
        const targetFocus = Math.max(0, 1 - dist * 1.15);
        const prev = cardState.get(card) ?? targetFocus;
        const next = Math.abs(targetFocus - prev) < 0.002 ? targetFocus : prev + (targetFocus - prev) * 0.09;
        if (next !== targetFocus) moving = true;
        cardState.set(card, next);
        card.style.setProperty('--card-focus', next.toFixed(3));
        card.dataset.focused = next > 0.55 ? 'true' : 'false';
      });
      return moving;
    };

    const updateVortex = () => {
      rafId = 0;
      const vh = window.innerHeight || 800;
      let needsAnotherFrame = false;
      for (const section of visibleSet) {
        const rect = section.getBoundingClientRect();
        const centerDist = (rect.top + rect.height * 0.5 - vh * 0.5) / (vh * 0.85);
        const clamped = Math.max(-1, Math.min(1, centerDist));
        const absP = Math.abs(clamped);
        const targetP = absP <= 0.28 ? 0 : Math.min(1, (absP - 0.28) / 0.72);
        const targetSign = clamped >= 0 ? 1 : -1;
        const prev = vortexState.get(section) ?? { p: targetP, sign: targetSign };
        const nextP = Math.abs(targetP - prev.p) < 0.002 ? targetP : prev.p + (targetP - prev.p) * 0.085;
        if (nextP !== targetP) needsAnotherFrame = true;
        vortexState.set(section, { p: nextP, sign: targetSign });
        section.style.setProperty('--vortex-p', nextP.toFixed(3));
        section.style.setProperty('--vortex-sign', String(targetSign));
      }
      if (updateCardSequence(spacesSection, spaceCards, vh)) needsAnotherFrame = true;
      if (updateCardSequence(gamesSection, gameCards, vh)) needsAnotherFrame = true;
      if (needsAnotherFrame) {
        rafId = window.requestAnimationFrame(updateVortex);
      }
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateVortex);
    };

    const io =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            entries => {
              for (const entry of entries) {
                const el = entry.target as HTMLElement;
                if (entry.isIntersecting) visibleSet.add(el);
                else visibleSet.delete(el);
              }
              schedule();
            },
            { rootMargin: '120px 0px 120px 0px', threshold: 0 }
          )
        : null;

    sections.forEach(section => {
      if (io) io.observe(section);
      else visibleSet.add(section);
    });

    updateVortex();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      io?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      globe.dataset.active = String(entry.isIntersecting);
    }, { threshold: 0.05 });
    observer.observe(globe);
    return () => observer.disconnect();
  }, []);

  const enterButtonProps = {
    onClick: onEnter,
    onMouseEnter: onPreload,
    onFocus: onPreload,
    onTouchStart: onPreload,
  };

  return (
    <div ref={pageRef} className="goszip-home min-h-screen overflow-x-clip text-[var(--text-primary)]">
      <div className="goszip-scroll-ace" aria-hidden="true">
        <div className="goszip-scroll-ace-aura" />
        <div className="goszip-scroll-ace-paper">
          <div className="goszip-scroll-ace-card">
            <span className="ace-foil-frame" />
            <span className="ace-corner top">A<b>♠</b></span>
            <span className="ace-center">♠</span>
            <span className="ace-corner bottom">A<b>♠</b></span>
            <i className="ace-spark s1" />
            <i className="ace-spark s2" />
            <i className="ace-spark s3" />
            <i className="ace-spark s4" />
          </div>
        </div>
      </div>
      <div className="goszip-nav-shell">
        <header className={`goszip-home-nav z-30${navScrolled ? ' is-scrolled' : ''}`}>
          <div className="goszip-nav-inner mx-auto flex h-[68px] w-full max-w-[1680px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-12 2xl:px-16">
            <Link href="/" className="goszip-brand group relative inline-flex items-baseline py-1" aria-label="GosZip home">
              <span className="goszip-brand-wordmark text-[26px] leading-none sm:text-[29px]">
                Gos<span className="goszip-brand-zip">Zip</span>
              </span>
              <span aria-hidden="true" className="goszip-brand-underline absolute right-0 -bottom-1 left-0 h-[2px] origin-left" />
            </Link>

            <nav aria-label="Main navigation" className="goszip-nav-links flex items-center gap-2 sm:gap-5">
              <a href="#spaces" className="goszip-home-navlink hidden px-2 py-2 text-[12px] font-medium sm:inline-flex">What you can do</a>
              <Link href="/live" className="goszip-home-navlink hidden px-2 py-2 text-[12px] font-medium sm:inline-flex">Live rooms</Link>
              <ThemeToggleButton compact />
              <button type="button" {...enterButtonProps} className="goszip-home-nav-cta">
                Enter GosZip <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </nav>
          </div>
        </header>
      </div>

      <main>
        <section className="goszip-hero-stage relative">
          <div className="goszip-reference-hero relative mx-auto min-h-[calc(100svh-68px)] w-full max-w-[1680px] px-4 pb-10 pt-8 sm:px-7 lg:px-12 2xl:px-16">
            <div className="goszip-globe-scene" ref={globeRef} data-active="true" aria-label="A globe of moving light particles connecting people around the world" role="img">
              {mountGlobe && <ReferenceGlobe />}
            </div>
            <div className="goszip-reference-hero-copy">
              <p className="goszip-eyebrow">GOSZIP · CHAT AND LIVE HANGOUTS</p>
              <h1 className="goszip-display-heading">Where <span>your</span><br />world <i>meets.</i></h1>
              <div className="goszip-reference-deck">
                <p>Good conversations make the distance disappear. Find your people, share a moment, and stay a little longer.</p>
                <div className="flex flex-wrap gap-3">
                  <button type="button" {...enterButtonProps} className="goszip-primary-cta min-h-11">Enter GosZip <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
                  <Link href="/live" className="goszip-reference-text-link">Explore Live <ArrowUpRight className="h-4 w-4" /></Link>
                </div>
              </div>
            </div>
          </div>

            <div className="goszip-hero-art relative mx-auto hidden w-full max-w-[590px] lg:col-span-6 lg:max-w-none">
              <div className="goszip-chat-preview relative z-10">
                <div className="flex items-center justify-between gap-3 border-b border-[var(--glass-border)] bg-[var(--surface-secondary)] px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="goszip-window-dots" aria-hidden="true"><i /><i /><i /></span>
                    <span className="truncate text-[12px] font-semibold text-[var(--text-primary)]"># lounge</span>
                  </div>
                  <span className="goszip-sync-pill"><span className="goszip-live-dot" /> Together now</span>
                </div>
                <div className="goszip-preview-layout">
                  <aside className="goszip-preview-sidebar hidden sm:block" aria-label="Workspace preview">
                    <p className="goszip-preview-label">YOUR SPACES</p>
                    <p className="goszip-preview-room is-active"><span className="goszip-room-dot" /> Lounge <span>12</span></p>
                    <p className="goszip-preview-room"><span className="goszip-room-hash">#</span> After hours</p>
                    <p className="goszip-preview-room"><span className="goszip-room-hash">#</span> Game night</p>
                    <div className="goszip-preview-sidebar-rule" />
                    <p className="goszip-preview-label">AROUND</p>
                    <div className="goszip-preview-person"><span className="goszip-person-avatar avatar-coral">M</span><span>Maya</span><i /></div>
                    <div className="goszip-preview-person"><span className="goszip-person-avatar avatar-lilac">J</span><span>Jules</span><i /></div>
                    <div className="goszip-preview-person"><span className="goszip-person-avatar avatar-mint">A</span><span>Alex</span><i /></div>
                  </aside>
                  <div className="goszip-preview-chat">
                    <div className="goszip-chat-context">
                      <div><p className="font-semibold text-[var(--text-primary)]">The Lounge</p><p>Good people, open conversation.</p></div>
                      <span className="goszip-online-count"><span /> 12 here</span>
                    </div>
                    <div className="goszip-chat-messages">
                      <div className="goszip-message-row message-in">
                        <span className="goszip-mini-avatar avatar-coral">M</span>
                        <div><p className="goszip-message-name">Maya <time>8:42</time></p><p className="goszip-message-bubble">Playlist is on. Who is picking the next song?</p></div>
                      </div>
                      <div className="goszip-message-row message-out">
                        <div><p className="goszip-message-name">You <time>8:43</time></p><p className="goszip-message-bubble">I have one that fits this exact mood</p></div>
                      </div>
                      <div className="goszip-message-row message-in message-float">
                        <span className="goszip-mini-avatar avatar-mint">A</span>
                        <div><p className="goszip-message-name">Alex <time>8:44</time></p><p className="goszip-message-bubble">Deal. Then we are starting a game.</p></div>
                      </div>
                      <div className="goszip-live-card">
                        <span className="goszip-live-card-icon"><Gamepad2 className="h-4 w-4" /></span>
                        <span><strong>UNO table</strong><small>4 friends, join the fun</small></span>
                        <ChevronRight className="ml-auto h-4 w-4 text-[var(--text-muted)]" />
                      </div>
                    </div>
                    <div className="goszip-preview-composer">
                      <span className="goszip-composer-plus"><Plus className="h-4 w-4" /></span>
                      <span className="flex-1 truncate">Say something to the room</span>
                      <span className="goszip-demo-send"><Send className="h-3.5 w-3.5" /></span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          <a href="#spaces" className="goszip-scroll-cue hidden md:flex" aria-label="Scroll to explore">
            <span /> Scroll to explore
          </a>
        </section>

        <section id="spaces" className="goszip-vortex-section goszip-section mx-auto w-full max-w-[1680px] px-4 py-20 sm:px-7 sm:py-24 lg:px-12 lg:py-28 2xl:px-16" style={{ '--vortex-dir': 1 } as CSSProperties}>
          <div className="goszip-platform-heading goszip-reveal">
            <p className="goszip-section-kicker">[ THE PLATFORM ]</p>
            <h2 className="goszip-display-heading">Everything you need<br /><span>to be together.</span></h2>
          </div>
          <div className="goszip-editorial-features">
            {FEATURES.slice(0, 3).map(({ number, icon: Icon, title, body }, index) => (
              <article key={number} className="goszip-editorial-feature goszip-reveal" style={{ '--reveal-order': index } as CSSProperties}>
                <div className={`goszip-feature-art feature-art-${index + 1}`} aria-hidden="true">
                  {index === 0 ? (
                    <div className="feature-people"><i>M</i><i>J</i><i>A</i><span>+12</span></div>
                  ) : index === 1 ? (
                    <div className="feature-media-showcase">
                      <div className="feature-photo-card"><ImageIcon size={17} /><span>Photo</span></div>
                      <div className="feature-video-card"><span className="feature-video-scene" /><span className="feature-play"><Play size={15} fill="currentColor" /></span><small>Shared video</small></div>
                      <div className="feature-audio-card"><Mic size={13} /><span className="feature-waveform">{[8, 15, 10, 19, 12, 16, 7, 13, 18, 9].map((height, bar) => <i key={bar} style={{ height }} />)}</span><small>0:12</small></div>
                    </div>
                  ) : (
                    <div className="feature-window"><b /><i /><i /><i /></div>
                  )}
                </div>
                <div className="goszip-editorial-feature-copy"><span className="goszip-feature-number">{number} / <Icon size={13} /></span><h3>{title}</h3><p>{body}</p></div>
              </article>
            ))}
          </div>
        </section>

        <section id="privacy" className="goszip-vortex-section goszip-privacy-section relative overflow-hidden" style={{ '--vortex-dir': -1 } as CSSProperties}>
          <div className="goszip-privacy-glow" aria-hidden="true" />
          <div className="relative mx-auto grid w-full max-w-[1680px] items-center gap-12 px-4 py-20 sm:px-7 sm:py-24 lg:grid-cols-2 lg:gap-20 lg:px-12 lg:py-28 2xl:px-16">
            <div className="goszip-reveal">
              <p className="goszip-section-kicker"><Shield className="h-3.5 w-3.5" /> Privacy and controls</p>
              <h2 className="goszip-display-heading mt-4 text-[clamp(2.5rem,5.4vw,4.5rem)] leading-[.99] font-medium tracking-[-.055em]">
                Your chats.<br />Your <span className="goszip-title-accent">settings.</span>
              </h2>
              <p className="mt-5 max-w-[50ch] text-[14px] leading-[1.8] text-[var(--text-secondary)] sm:text-[15px]">
                Set your availability, choose who can message you, and use short retention windows for conversations and shared media.
              </p>
              <ul className="mt-7 space-y-3">
                <li className="goszip-privacy-point"><span><Check className="h-3.5 w-3.5" /></span><div><b>Take a moment, then it is gone</b><small>Direct messages and room messages have limited retention windows.</small></div></li>
                <li className="goszip-privacy-point"><span><Check className="h-3.5 w-3.5" /></span><div><b>Choose who can reach you</b><small>Availability controls help set the tone for direct messages.</small></div></li>
                <li className="goszip-privacy-point"><span><Check className="h-3.5 w-3.5" /></span><div><b>Share a view-once image</b><small>Use a short-lived viewer when a moment is meant to stay a moment.</small></div></li>
              </ul>
            </div>
            <div className="goszip-reveal goszip-retention-card">
              <div className="flex items-center justify-between gap-3">
                <div><p className="text-[11px] font-semibold uppercase tracking-[.14em] text-[var(--text-muted)]">A little less permanent</p><h3 className="mt-1 text-[19px] font-semibold tracking-[-.03em]">Messages have a window.</h3></div>
                <span className="goszip-retention-lock"><LockKeyhole className="h-4 w-4" /></span>
              </div>
              <div className="goszip-retention-row">
                <span className="goszip-retention-icon"><MessageCircle className="h-4 w-4" /></span>
                <span><b>Direct messages</b><small>Kept for up to three days</small></span>
                <span className="goszip-retention-time">3 days</span>
              </div>
              <div className="goszip-retention-row">
                <span className="goszip-retention-icon warm"><MessageSquare className="h-4 w-4" /></span>
                <span><b>Room conversations</b><small>Kept for up to one day</small></span>
                <span className="goszip-retention-time">1 day</span>
              </div>
              <div className="goszip-retention-row">
                <span className="goszip-retention-icon lilac"><EyeOff className="h-4 w-4" /></span>
                <span><b>View-once moments</b><small>Protected, short-lived viewing</small></span>
                <span className="goszip-retention-time">10 sec</span>
              </div>
              <p className="mt-4 text-[10px] leading-relaxed text-[var(--text-muted)]">Retention describes automatic cleanup windows; it is not a promise that content cannot be copied outside the app.</p>
              <div className="goszip-retention-progress" aria-hidden="true"><span /><span /><span /></div>
            </div>
          </div>
        </section>

        <section id="live" className="goszip-vortex-section mx-auto w-full max-w-[1680px] px-4 py-20 sm:px-7 sm:py-24 lg:px-12 lg:py-28 2xl:px-16" style={{ '--vortex-dir': 1 } as CSSProperties}>
          <div className="goszip-live-panel goszip-reveal">
            <div className="goszip-live-panel-glow" aria-hidden="true" />
            <div className="goszip-live-panel-copy">
              <p className="goszip-section-kicker"><span className="goszip-live-dot" /> Live Arena</p>
              <h2 className="goszip-display-heading mt-4 text-[clamp(2.4rem,5.4vw,4.45rem)] leading-[.98] font-medium tracking-[-.055em]">
                More than<br />a chat <span className="goszip-title-accent">room.</span>
              </h2>
              <p className="mt-4 max-w-[44ch] text-[14px] leading-[1.8] text-[var(--text-secondary)]">
                Create a link and invite your group to watch together, talk by voice or video, draw on a shared board, or play a multiplayer game.
              </p>
              <Link href="/live" className="goszip-primary-cta mt-7 min-h-12">
                Explore Live Arena <ArrowUpRight className="h-4 w-4" />
              </Link>
              <p className="mt-4 flex items-center gap-2 text-[10px] text-[var(--text-muted)]"><Zap className="h-3.5 w-3.5 text-[var(--accent-text)]" /> Live sessions run without chat-message history.</p>
            </div>
            <div className="goszip-live-collage" aria-label="Live Arena includes watch parties, whiteboards, voice and video rooms, and multiplayer games">
              <div className="goszip-live-tile tile-watch"><span className="goszip-live-tile-icon"><MonitorPlay className="h-4 w-4" /></span><span><b>Watch together</b><small>Same moment, same room</small></span><span className="goszip-tile-live"><i /> LIVE</span><div className="goszip-watch-screen"><span className="goszip-play-button">Play</span><i /><i /><i /></div></div>
              <div className="goszip-live-tile tile-voice">
                <span className="goszip-live-tile-icon"><Mic className="h-4 w-4" /></span>
                <span><b>Voice &amp; video</b><small>Hear the whole story</small></span>
                <div className="goszip-voice-stage">
                  <div className="goszip-call-tiles" aria-hidden="true">
                    <div className="goszip-call-tile is-speaking">
                      <span className="goszip-call-avatar a1">M</span>
                      <span className="goszip-call-eq"><i /><i /><i /></span>
                    </div>
                    <div className="goszip-call-tile">
                      <span className="goszip-call-avatar a2">J</span>
                      <span className="goszip-call-cam" />
                    </div>
                  </div>
                  <div className="goszip-voice-avatars"><i>A</i><span>+2</span></div>
                </div>
              </div>
              <div className="goszip-live-tile tile-board"><span className="goszip-live-tile-icon"><Paintbrush className="h-4 w-4" /></span><span><b>Whiteboard</b><small>Make a mess together</small></span><div className="goszip-board-preview" aria-hidden="true"><svg viewBox="0 0 140 56" fill="none" className="goszip-board-svg"><path d="M12 40C30 12 52 14 68 32C82 48 106 42 126 16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg><span /><b /></div></div>
              <div className="goszip-live-tile tile-match">
                <span className="goszip-live-tile-icon"><Gamepad2 className="h-4 w-4" /></span>
                <span><b>Game night</b><small>One link. Everyone in.</small></span>
                <div className="goszip-match-showcase" aria-hidden="true">
                  <div className="goszip-match-bj">
                    <span className="bj-card c1">A<b>♠</b></span>
                    <span className="bj-card c2">K<b>♥</b></span>
                    <i className="bj-spark s1" />
                    <i className="bj-spark s2" />
                  </div>
                  <div className="goszip-match-cards"><i>UNO</i><i>+4</i></div>
                  <div className="goszip-match-ludo"><span className="mini-die">⚅</span><b /></div>
                  <div className="goszip-match-snakes">
                    <svg viewBox="0 0 28 32" fill="none">
                      <path d="M6 28V4M14 28V4M6 10h8M6 18h8M6 25h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                      <path d="M21 6c3 4-3 8 0 12s-3 8 0 10" stroke="#49bd91" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="games" className="goszip-vortex-section goszip-games-section" style={{ '--vortex-dir': -1 } as CSSProperties}>
          <div className="mx-auto grid w-full max-w-[1680px] gap-12 px-4 py-20 sm:px-7 sm:py-24 lg:grid-cols-[.8fr_1.2fr] lg:items-center lg:gap-20 lg:px-12 lg:py-28 2xl:px-16">
            <div className="goszip-reveal">
              <p className="goszip-section-kicker"><Gamepad2 className="h-3.5 w-3.5" /> Same friends, new plans</p>
              <h2 className="goszip-display-heading mt-4 text-[clamp(2.5rem,5.2vw,4.25rem)] leading-[.98] font-medium tracking-[-.055em]">
                Choose a game.<br />Bring the <span className="goszip-title-accent">group.</span>
              </h2>
              <p className="mt-5 max-w-[43ch] text-[14px] leading-[1.8] text-[var(--text-secondary)]">
                Launch a quick game in a conversation or meet in a Live Arena lobby for a multiplayer match.
              </p>
              <Link href="/live" className="goszip-text-link mt-6">Find your next game <ArrowRight className="h-4 w-4" /></Link>
            </div>
            <div className="goszip-game-grid goszip-reveal">
              {GAMES.map(({ icon: Icon, title, note }, index) => (
                <article key={title} className={`goszip-game-card game-card-${index + 1}`}>
                  <div className="goszip-game-fx" aria-hidden="true">
                    {index === 0 && (
                      <div className="game-fx-uno">
                        <span>+2</span>
                        <span>UNO</span>
                        <span>↻</span>
                      </div>
                    )}
                    {index === 1 && (
                      <div className="game-fx-ludo">
                        <span className="ludo-die">⚅</span>
                        <i className="ludo-pip p1" />
                        <i className="ludo-pip p2" />
                      </div>
                    )}
                    {index === 2 && (
                      <svg className="game-fx-scribble" viewBox="0 0 110 44" fill="none">
                        <path
                          d="M6 32C20 8 36 8 48 26C58 40 74 36 86 16C92 6 100 10 104 20"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                    {index === 3 && (
                      <div className="game-fx-space">
                        <span className="space-laser l1" />
                        <span className="space-laser l2" />
                        <i className="space-star s1" />
                        <i className="space-star s2" />
                      </div>
                    )}
                  </div>
                  <span className="goszip-game-card-index">0{index + 1}</span>
                  <span className="goszip-game-icon"><Icon className="h-5 w-5" /></span>
                  <h3>{title}</h3>
                  <p>{note}</p>
                  <span className="goszip-game-arrow"><ArrowUpRight className="h-4 w-4" /></span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="goszip-vortex-section mx-auto w-full max-w-[1680px] px-4 py-20 sm:px-7 sm:py-24 lg:px-12 lg:py-28 2xl:px-16" style={{ '--vortex-dir': 1 } as CSSProperties}>
          <div className="goszip-reveal goszip-steps-heading">
            <p className="goszip-section-kicker">No big setup</p>
            <h2 className="goszip-display-heading mt-3 text-[clamp(2.4rem,5vw,4rem)] leading-none font-medium tracking-[-.05em]">Get started in <span className="goszip-title-accent">three steps.</span></h2>
          </div>
          <div className="goszip-steps-grid mt-10 grid gap-3 md:grid-cols-3">
            <article className="goszip-step-card goszip-reveal"><span className="goszip-step-number">01</span><UsersRound className="h-5 w-5 text-[var(--accent-text)]" /><h3>Open the Lounge</h3><p>Start chatting in the shared room or open a direct conversation.</p><span className="goszip-step-line" aria-hidden="true" /></article>
            <article className="goszip-step-card goszip-reveal"><span className="goszip-step-number">02</span><MessageCircle className="h-5 w-5 text-[var(--accent-text)]" /><h3>Invite your group</h3><p>Share a live session link with friends who want to join.</p><span className="goszip-step-line" aria-hidden="true" /></article>
            <article className="goszip-step-card goszip-reveal"><span className="goszip-step-number">03</span><Sparkles className="h-5 w-5 text-[var(--accent-text)]" /><h3>Choose an activity</h3><p>Keep messaging or switch to watching, calling, drawing, or playing.</p></article>
          </div>
        </section>

        <section className="goszip-vortex-section goszip-closing mx-auto w-full max-w-[1680px] px-4 pb-14 sm:px-7 lg:px-12 2xl:px-16" style={{ '--vortex-dir': -1 } as CSSProperties}>
          <div className="goszip-closing-line"><span>[ STAY AWHILE ]</span><button type="button" {...enterButtonProps}>Open the Lounge <ArrowUpRight size={14} /></button></div>
          <p className="goszip-giant-wordmark" aria-hidden="true">GOSZIP</p>
        </section>      </main>

      <footer className="goszip-home-footer">
        <div className="goszip-footer-inner">
          <span>© {new Date().getFullYear()} GosZip</span>
          <nav aria-label="Footer navigation"><Link href="/chat">Chat</Link><Link href="/live">Live</Link><a href="#spaces">Platform</a><a href="#privacy">Privacy</a></nav>
          <span>Made for your people.</span>
        </div>
      </footer>
    </div>
  );
}

