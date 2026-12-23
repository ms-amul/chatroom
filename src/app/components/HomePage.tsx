'use client';

import '@/app/styles/home.css';
import Link from 'next/link';
import { type CSSProperties, useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  ChevronRight,
  Clock3,
  EyeOff,
  Gamepad2,
  Heart,
  LockKeyhole,
  MessageCircle,
  MessageSquare,
  Mic,
  MonitorPlay,
  Paintbrush,
  Plus,
  Send,
  Shield,
  Sparkles,
  UsersRound,
  Zap,
} from 'lucide-react';
import ThemeToggleButton from '@/app/components/ThemeToggleButton';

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
    detail: 'Rooms · DMs · Presence',
  },
  {
    number: '02',
    icon: EyeOff,
    title: 'Photos and voice notes',
    body: 'Send compressed media, record a voice note, or share an image that can be viewed once.',
    className: 'home-feature-media',
    detail: 'View once · Voice notes',
  },
  {
    number: '03',
    icon: Heart,
    title: 'Anonymous confessions',
    body: 'Post to the Lounge without showing your name to other members. Moderation still applies.',
    className: 'home-feature-confession',
    detail: 'Anonymous · Moderated',
  },
  {
    number: '04',
    icon: Gamepad2,
    title: 'Games in chat and Live Arena',
    body: 'Start a quick conversation game or invite everyone to a multiplayer match.',
    className: 'home-feature-games',
    detail: 'In-chat · Multiplayer',
  },
];

const GAMES = [
  { icon: Gamepad2, title: 'UNO', note: 'Play with 2–6 people' },
  { icon: Heart, title: 'Ludo', note: 'Play with 2–4 people' },
  { icon: Paintbrush, title: 'Scribble', note: 'Draw and guess together' },
  { icon: Zap, title: 'Space Duel', note: 'A fast multiplayer match' },
];

const CAPABILITIES = ['Rooms & private chat', 'Watch parties', 'Voice & video', 'Shared whiteboards', 'Multiplayer games'];

export default function HomePage({ onEnter, onPreload }: HomePageProps) {
  const pageRef = useRef<HTMLDivElement>(null);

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

  const enterButtonProps = {
    onClick: onEnter,
    onMouseEnter: onPreload,
    onFocus: onPreload,
    onTouchStart: onPreload,
  };

  return (
    <div ref={pageRef} className="goszip-home min-h-screen overflow-x-clip text-[var(--text-primary)]">
      <header className="goszip-home-nav sticky top-0 z-30 border-b border-[var(--glass-border)]">
        <div className="mx-auto flex h-16 w-full max-w-[1680px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-12 2xl:px-16">
          <Link href="/" className="goszip-brand group relative inline-flex items-baseline py-1" aria-label="GosZip home">
            <span className="goszip-brand-wordmark text-[26px] leading-none sm:text-[29px]">
              Gos<span className="goszip-brand-zip">Zip</span>
            </span>
            <span aria-hidden="true" className="goszip-brand-underline absolute right-0 -bottom-1 left-0 h-[2px] origin-left" />
          </Link>

          <nav aria-label="Main navigation" className="flex items-center gap-2 sm:gap-5">
            <a href="#spaces" className="goszip-home-navlink hidden rounded-full px-2 py-2 text-[13px] font-medium sm:inline-flex">
              Spaces
            </a>
            <a href="#live" className="goszip-home-navlink hidden rounded-full px-2 py-2 text-[13px] font-medium sm:inline-flex">
              Live Arena
            </a>
            <a href="#privacy" className="goszip-home-navlink hidden rounded-full px-2 py-2 text-[13px] font-medium md:inline-flex">
              Your pace
            </a>
            <ThemeToggleButton compact />
            <button type="button" {...enterButtonProps} className="goszip-home-nav-cta">
              Open Chat <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </nav>
        </div>
      </header>

      <main>
        <section className="goszip-hero-stage relative">
          <div className="goszip-hero-glow goszip-hero-glow-one" aria-hidden="true" />
          <div className="goszip-hero-glow goszip-hero-glow-two" aria-hidden="true" />
          <div className="goszip-hero-grid" aria-hidden="true" />
          <div className="relative mx-auto grid min-h-[calc(100svh-64px)] w-full max-w-[1680px] items-center gap-12 px-4 pb-16 pt-12 sm:px-7 sm:pb-20 sm:pt-16 lg:grid-cols-12 lg:gap-12 lg:px-12 lg:pb-24 lg:pt-20 2xl:gap-20 2xl:px-16">
            <div className="goszip-hero-copy relative z-10 lg:col-span-6">
              <p className="goszip-eyebrow mb-5">
                <span className="goszip-live-dot" aria-hidden="true" />
                GosZip · Chat and live activities
              </p>
              <h1 className="goszip-display-heading max-w-[760px] text-[clamp(3.1rem,8vw,6.6rem)] leading-[.94] font-medium tracking-[-.065em] text-[var(--text-primary)]">
                Chat, watch,
                <br />
                play <span className="goszip-title-accent">together.</span>
              </h1>
              <p className="mt-6 max-w-[48ch] text-[15px] leading-[1.75] text-[var(--text-secondary)] sm:text-[17px]">
                Move from messages to watch parties, voice and video rooms, whiteboards, or multiplayer games—all in one place.
              </p>
              <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row min-[420px]:items-center">
                <button type="button" {...enterButtonProps} className="goszip-primary-cta min-h-12 w-full min-[420px]:w-auto">
                  Open the chat <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link href="/live" className="goszip-secondary-cta min-h-12 w-full min-[420px]:w-auto">
                  <MonitorPlay className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
                  See Live Arena
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-medium text-[var(--text-muted)] sm:text-xs">
                <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[var(--success)]" /> No download to get started</span>
                <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[var(--success)]" /> Works on mobile and desktop</span>
              </div>
            </div>

            <div className="goszip-hero-art relative mx-auto w-full max-w-[590px] lg:col-span-6 lg:max-w-none">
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
                        <div><p className="goszip-message-name">Maya <time>8:42</time></p><p className="goszip-message-bubble">Playlist is on. Who’s picking the next song?</p></div>
                      </div>
                      <div className="goszip-message-row message-out">
                        <div><p className="goszip-message-name">You <time>8:43</time></p><p className="goszip-message-bubble">I’ve got one that fits this exact mood ✨</p></div>
                      </div>
                      <div className="goszip-message-row message-in message-float">
                        <span className="goszip-mini-avatar avatar-mint">A</span>
                        <div><p className="goszip-message-name">Alex <time>8:44</time></p><p className="goszip-message-bubble">Deal. Then we’re starting a game.</p></div>
                      </div>
                      <div className="goszip-live-card">
                        <span className="goszip-live-card-icon"><Gamepad2 className="h-4 w-4" /></span>
                        <span><strong>UNO table</strong><small>4 friends · Join the fun</small></span>
                        <ChevronRight className="ml-auto h-4 w-4 text-[var(--text-muted)]" />
                      </div>
                    </div>
                    <div className="goszip-preview-composer">
                      <span className="goszip-composer-plus"><Plus className="h-4 w-4" /></span>
                      <span className="flex-1 truncate">Say something to the room…</span>
                      <span className="goszip-demo-send"><Send className="h-3.5 w-3.5" /></span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="goszip-float-chip chip-one"><span className="goszip-chip-icon"><AudioLines className="h-4 w-4" /></span><span><b>Voice room</b><small>just opened</small></span><span className="goszip-chip-wave" aria-hidden="true"><i /><i /><i /><i /></span></div>
              <div className="goszip-float-chip chip-two"><span className="goszip-chip-icon chip-icon-warm"><EyeOff className="h-4 w-4" /></span><span><b>View once</b><small>Here, then gone</small></span><Check className="ml-auto h-4 w-4 text-[var(--success)]" /></div>
            </div>
          </div>
          <a href="#spaces" className="goszip-scroll-cue hidden md:flex" aria-label="Scroll to explore">
            <span /> Scroll to explore
          </a>
        </section>

        <section className="goszip-capability-rail" aria-label="GosZip features">
          <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-center gap-x-7 gap-y-3 px-4 py-5 sm:px-7 lg:justify-between lg:px-12 2xl:px-16">
            <span className="goszip-capability-label">One place for</span>
            {CAPABILITIES.map(capability => <span className="goszip-capability-item" key={capability}><i aria-hidden="true" />{capability}</span>)}
          </div>
        </section>

        <section id="spaces" className="goszip-section mx-auto w-full max-w-[1680px] px-4 py-20 sm:px-7 sm:py-24 lg:px-12 lg:py-28 2xl:px-16">
          <div className="goszip-reveal goszip-section-heading">
            <div>
              <p className="goszip-section-kicker">Chat features</p>
              <h2 className="goszip-display-heading mt-3 max-w-[750px] text-[clamp(2.4rem,5vw,4.2rem)] leading-[1] font-medium tracking-[-.055em]">
              Everything your group needs,<br className="hidden sm:block" /> in one <span className="goszip-title-accent">place.</span>
              </h2>
            </div>
            <p className="max-w-[390px] text-[14px] leading-[1.8] text-[var(--text-secondary)] sm:text-[15px]">
              Start with a conversation. Add media, an in-chat game, or a live session whenever you want.
            </p>
          </div>

          <div className="goszip-feature-grid mt-10 grid gap-3 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4">
            {FEATURES.map(({ number, icon: Icon, title, body, className, detail }, index) => (
              <article key={number} className={`goszip-feature-card goszip-reveal ${className}`} style={{ '--reveal-order': index } as CSSProperties}>
              <div className="goszip-feature-card-top">
                <span className="goszip-feature-icon"><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <span className="goszip-feature-number">{number}</span>
              </div>
              <p className="goszip-feature-detail">{detail}</p>
              <h3 className="mt-2 text-[17px] font-semibold leading-snug tracking-[-.025em]">{title}</h3>
              <p className="mt-2 text-[12.5px] leading-[1.7] text-[var(--text-secondary)]">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="privacy" className="goszip-privacy-section relative overflow-hidden">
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
                <li className="goszip-privacy-point"><span><Check className="h-3.5 w-3.5" /></span><div><b>Take a moment, then it’s gone</b><small>Direct messages and room messages have limited retention windows.</small></div></li>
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

        <section id="live" className="mx-auto w-full max-w-[1680px] px-4 py-20 sm:px-7 sm:py-24 lg:px-12 lg:py-28 2xl:px-16">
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
              <div className="goszip-live-tile tile-watch"><span className="goszip-live-tile-icon"><MonitorPlay className="h-4 w-4" /></span><span><b>Watch together</b><small>Same moment, same room</small></span><span className="goszip-tile-live"><i /> LIVE</span><div className="goszip-watch-screen"><span className="goszip-play-button">▶</span><i /><i /><i /></div></div>
              <div className="goszip-live-tile tile-voice"><span className="goszip-live-tile-icon"><Mic className="h-4 w-4" /></span><span><b>Voice &amp; video</b><small>Hear the whole story</small></span><div className="goszip-voice-avatars"><i>M</i><i>J</i><i>A</i><span>+2</span></div></div>
              <div className="goszip-live-tile tile-board"><span className="goszip-live-tile-icon"><Paintbrush className="h-4 w-4" /></span><span><b>Whiteboard</b><small>Make a mess together</small></span>              <div className="goszip-board-preview" aria-hidden="true"><span /><i /><b /></div></div>
              <div className="goszip-live-tile tile-match"><span className="goszip-live-tile-icon"><Gamepad2 className="h-4 w-4" /></span><span><b>Game night</b><small>One link. Everyone in.</small></span><div className="goszip-match-cards"><i>UNO</i><i>UNO</i><i>UNO</i></div></div>
            </div>
          </div>
        </section>

        <section id="games" className="goszip-games-section">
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

        <section className="mx-auto w-full max-w-[1680px] px-4 py-20 sm:px-7 sm:py-24 lg:px-12 lg:py-28 2xl:px-16">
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

        <section className="mx-auto w-full max-w-[1680px] px-4 pb-16 sm:px-7 sm:pb-20 lg:px-12 lg:pb-20 2xl:px-16">
          <div className="goszip-final-cta goszip-reveal">
            <div className="relative">
              <p className="goszip-section-kicker">Start here</p>
              <h2 className="goszip-display-heading mt-3 text-[clamp(2.25rem,5vw,4rem)] leading-[.98] font-medium tracking-[-.055em]">Open GosZip.<br className="hidden sm:block" /> Start <span className="goszip-title-accent">chatting.</span></h2>
              <p className="mt-4 max-w-[48ch] text-[13px] leading-[1.75] text-[var(--text-secondary)] sm:text-[14px]">Join the Lounge or create a live session to get your group together.</p>
            </div>
            <div className="relative flex flex-col gap-3 sm:flex-row">
              <button type="button" {...enterButtonProps} className="goszip-primary-cta min-h-12">
                Open GosZip <ArrowRight className="h-4 w-4" />
              </button>
              <Link href="/live" className="goszip-secondary-cta min-h-12">Start a live session <ArrowUpRight className="h-4 w-4" /></Link>
            </div>
            <span className="goszip-final-stamp"><Clock3 className="h-3.5 w-3.5" /> Chat · Watch · Play</span>
          </div>
        </section>
      </main>

      <footer className="goszip-home-footer border-t border-[var(--glass-border)] px-4 py-7 sm:px-7 lg:px-10">
        <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-5 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-12 2xl:px-16">
          <div>
            <Link href="/" className="goszip-brand-wordmark text-[20px]">Gos<span className="goszip-brand-zip">Zip</span></Link>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">Rooms, games, and live hangouts for your people.</p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-[var(--text-secondary)]">
            <Link href="/chat" className="hover:text-[var(--text-primary)]">Chatroom</Link>
            <Link href="/live" className="hover:text-[var(--text-primary)]">Live Arena</Link>
            <a href="#spaces" className="hover:text-[var(--text-primary)]">Features</a>
            <a href="#privacy" className="hover:text-[var(--text-primary)]">Privacy</a>
          </nav>
          <p className="text-[10px] text-[var(--text-muted)]">© {new Date().getFullYear()} GosZip</p>
        </div>
      </footer>
    </div>
  );
}
