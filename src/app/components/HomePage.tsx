'use client';

import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowRight, AudioLines, MessageCircle, ShieldCheck, Sparkles, UsersRound } from 'lucide-react';

interface Particle { x: number; y: number; vx: number; vy: number; size: number; phase: number }

export default function HomePage({ onEnter }: { onEnter: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pageRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const page = pageRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !page || !context) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0, height = 0, tick = 0, frame = 0;
    const pointer = { x: 0, y: 0 };
    let particles: Particle[] = [];
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = rect.width; height = rect.height;
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(76, Math.max(40, Math.round(width * height / 14500)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width, y: Math.random() * height,
        vx: (Math.random() - .5) * .24, vy: (Math.random() - .5) * .2,
        size: Math.random() * 1.5 + .55, phase: Math.random() * Math.PI * 2
      }));
    };
    const draw = () => {
      tick += 1;
      context.clearRect(0, 0, width, height);
      const lightTheme = document.documentElement.dataset.theme === 'light';
      const driftX = reducedMotion ? 0 : pointer.x * 12;
      const driftY = reducedMotion ? 0 : pointer.y * 8;
      const glow = context.createRadialGradient(width * .63 + driftX, height * .4 + driftY, 8, width * .63, height * .4, Math.max(width, height) * .56);
      glow.addColorStop(0, lightTheme ? 'rgba(183,120,69,.12)' : 'rgba(229,151,76,.18)');
      glow.addColorStop(.46, lightTheme ? 'rgba(168,104,60,.045)' : 'rgba(168,104,60,.065)');
      glow.addColorStop(1, lightTheme ? 'rgba(245,243,238,0)' : 'rgba(9,11,14,0)');
      context.fillStyle = glow; context.fillRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        const point = particles[i];
        if (!reducedMotion) {
          point.x += point.vx; point.y += point.vy;
          if (point.x < 0 || point.x > width) point.vx *= -1;
          if (point.y < 0 || point.y > height) point.vy *= -1;
        }
        const pulse = reducedMotion ? .75 : .58 + Math.sin(tick * .012 + point.phase) * .2;
        for (let j = i + 1; j < particles.length; j++) {
          const other = particles[j];
          const dx = point.x - other.x, dy = point.y - other.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 106) {
            context.strokeStyle = `${lightTheme ? 'rgba(147,104,69' : 'rgba(226,164,99'},${(1 - distance / 106) * .14 * pulse})`;
            context.lineWidth = .65; context.beginPath(); context.moveTo(point.x, point.y); context.lineTo(other.x, other.y); context.stroke();
          }
        }
        context.beginPath(); context.arc(point.x, point.y, point.size * pulse, 0, Math.PI * 2);
        context.fillStyle = lightTheme ? `rgba(141,95,58,${.12 + pulse * .23})` : `rgba(255,218,175,${.18 + pulse * .42})`; context.fill();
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
      pointer.x = 0; pointer.y = 0;
      page.style.setProperty('--pointer-x', '0');
      page.style.setProperty('--pointer-y', '0');
    };
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: .12 });
    page.querySelectorAll('.goszip-reveal').forEach(element => revealObserver.observe(element));
    resize(); draw();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    page.addEventListener('pointermove', onPointerMove, { passive: true });
    page.addEventListener('pointerleave', onPointerLeave, { passive: true });
    return () => { window.cancelAnimationFrame(frame); observer.disconnect(); revealObserver.disconnect(); page.removeEventListener('pointermove', onPointerMove); page.removeEventListener('pointerleave', onPointerLeave); };
  }, []);

  return <main ref={pageRef} className="goszip-home min-h-screen overflow-hidden">
    <canvas ref={canvasRef} className="goszip-home-particles" aria-hidden="true" />
    <nav className="goszip-home-nav relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
      <a href="#top" className="flex items-center gap-2.5" aria-label="Goszip home">
        <span className="goszip-home-mark"><MessageCircle className="h-[18px] w-[18px]" /></span>
        <span className="text-[17px] font-semibold tracking-[-.04em]">goszip</span>
      </a>
      <div className="hidden items-center gap-8 text-[13px] text-[#aaa39a] md:flex">
        <a className="goszip-home-navlink" href="#rooms">Rooms</a>
        <a className="goszip-home-navlink" href="#conversations">Conversations</a>
        <a className="goszip-home-navlink" href="#community">Community</a>
      </div>
      <button type="button" onClick={onEnter} className="goszip-home-nav-cta">Sign in <ArrowRight className="h-3.5 w-3.5" /></button>
    </nav>

    <section id="top" className="goszip-home-hero relative z-[1] mx-auto grid min-h-[min(780px,calc(100svh-72px))] max-w-7xl items-center gap-10 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-[1.08fr_.92fr] lg:px-12 lg:pb-28 lg:pt-8">
      <div className="goszip-hero-copy relative z-10 max-w-[650px]">
        <div className="goszip-eyebrow"><span className="goszip-live-dot" /> A little more room to be yourself</div>
        <h1 className="mt-7 text-[clamp(3.4rem,8vw,6.5rem)] font-medium leading-[.94] tracking-[-.075em]">Good people.<br /><span className="goszip-title-accent">Good conversation.</span></h1>
        <p className="mt-7 max-w-[470px] text-[15px] leading-7 text-[#a49d94] sm:text-base">A warm corner for the chats that turn into something. Meet in a room, start a one-to-one, and pick up right where you left off.</p>
        <div className="mt-9 flex flex-wrap items-center gap-3">
          <button type="button" onClick={onEnter} className="goszip-primary-cta">Step inside <ArrowRight className="h-4 w-4" /></button>
          <a href="#rooms" className="goszip-secondary-cta">Take a look <ArrowDown className="h-3.5 w-3.5" /></a>
        </div>
        <div className="mt-12 flex items-center gap-3 text-[11px] text-[#817b73]"><span className="flex -space-x-2"><i className="goszip-avatar-orb goszip-orb-one">g</i><i className="goszip-avatar-orb goszip-orb-two">o</i><i className="goszip-avatar-orb goszip-orb-three">✦</i></span><span>Small moments make a good community.</span></div>
      </div>

      <div className="goszip-hero-art relative mx-auto hidden h-[520px] w-full max-w-[540px] items-center justify-center lg:flex" aria-hidden="true">
        <div className="goszip-art-halo" />
        <div className="goszip-art-orbit goszip-art-orbit-a" /><div className="goszip-art-orbit goszip-art-orbit-b" />
        <div className="goszip-chat-preview goszip-parallax-card">
          <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4"><div className="flex items-center gap-3"><span className="goszip-room-icon"><UsersRound className="h-4 w-4" /></span><span><span className="block text-[12px] font-semibold">The Lounge</span><span className="mt-1 block text-[9px] text-[#858079]">A few good people are here</span></span></div><span className="goszip-online-indicator">● Live</span></div>
          <div className="space-y-5 p-5">
            <div className="flex items-end gap-2.5"><i className="goszip-mini-avatar goszip-mini-purple">m</i><div className="goszip-demo-bubble"><span className="goszip-demo-name">mira</span><p>Anyone up for a late-night playlist?</p></div></div>
            <div className="flex justify-end"><div className="goszip-demo-bubble goszip-demo-mine"><span className="goszip-demo-name">you</span><p>Already making one ✨</p></div></div>
            <div className="flex items-end gap-2.5"><i className="goszip-mini-avatar goszip-mini-blue">a</i><div className="goszip-demo-bubble"><span className="goszip-demo-name">ari</span><p>Save me a spot.</p></div></div>
          </div>
          <div className="flex items-center gap-3 border-t border-white/[.07] p-3"><div className="goszip-demo-input">Say something kind…</div><span className="goszip-demo-send"><ArrowRight className="h-3.5 w-3.5" /></span></div>
        </div>
        <div className="goszip-float-chip goszip-float-chip-top"><span className="goszip-float-icon"><Sparkles className="h-3.5 w-3.5" /></span><span><b>Find your people</b><small>One room at a time</small></span></div>
        <div className="goszip-float-chip goszip-float-chip-bottom"><span className="goszip-float-icon goszip-float-green"><ShieldCheck className="h-3.5 w-3.5" /></span><span><b>A little more personal</b><small>Chats that stay yours</small></span></div>
      </div>
      <a href="#rooms" aria-label="Scroll to rooms" className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-[9px] uppercase tracking-[.2em] text-[#69645e] lg:flex">Scroll to explore <ArrowDown className="h-3 w-3" /></a>
    </section>

    <section id="rooms" className="goszip-home-section goszip-reveal relative z-[1] mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
      <div className="goszip-section-rule" />
      <div className="grid gap-12 md:grid-cols-[.85fr_1.15fr] md:items-end">
        <div><p className="goszip-section-kicker">01 / Find your corner</p><h2 className="mt-5 max-w-xl text-4xl font-medium leading-[1.05] tracking-[-.055em] sm:text-5xl">A room for every kind of <span className="goszip-title-accent">conversation.</span></h2></div>
        <p className="max-w-lg text-sm leading-7 text-[#979087] md:justify-self-end">Drop into the Lounge, find a shared interest, or settle into a private room with your own people. The best conversations never need a big entrance.</p>
      </div>
      <div className="mt-12 grid gap-3 md:grid-cols-3">
        <article className="goszip-feature-card goszip-reveal"><span className="goszip-feature-icon"><UsersRound className="h-4 w-4" /></span><p className="goszip-card-index">OPEN ROOMS</p><h3>Meet in the moment</h3><p>Join the Lounge or find a topic that feels like yours. See who’s around before you say hello.</p></article>
        <article id="conversations" className="goszip-feature-card goszip-reveal"><span className="goszip-feature-icon goszip-feature-icon-peach"><MessageCircle className="h-4 w-4" /></span><p className="goszip-card-index">ONE TO ONE</p><h3>Pick up anytime</h3><p>Send a message even if someone’s away. Your conversation will be waiting when they return.</p></article>
        <article id="community" className="goszip-feature-card goszip-reveal"><span className="goszip-feature-icon goszip-feature-icon-sage"><AudioLines className="h-4 w-4" /></span><p className="goszip-card-index">LITTLE EXTRAS</p><h3>Make it feel alive</h3><p>Share a moment, celebrate a birthday, and let familiar faces become a community.</p></article>
      </div>
    </section>

    <section className="goszip-home-note goszip-reveal relative z-[1] mx-5 mb-20 overflow-hidden rounded-[28px] px-6 py-12 sm:mx-8 sm:px-12 sm:py-16 lg:mx-auto lg:mb-28 lg:max-w-7xl lg:px-16">
      <div className="goszip-note-glow" />
      <div className="relative z-[1] grid gap-8 md:grid-cols-[1fr_auto] md:items-end"><div><p className="goszip-section-kicker">A good place to come back to</p><h2 className="mt-5 max-w-2xl text-4xl font-medium leading-tight tracking-[-.055em] sm:text-5xl">Your people are just<br className="hidden sm:block" /> one hello away.</h2></div><button type="button" onClick={onEnter} className="goszip-primary-cta w-fit">Join the conversation <ArrowRight className="h-4 w-4" /></button></div>
    </section>

    <footer className="goszip-home-footer relative z-[1] mx-auto flex max-w-7xl flex-col gap-5 border-t border-white/[.08] px-5 py-8 text-[11px] text-[#77716a] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
      <div className="flex items-center gap-2"><span className="goszip-footer-mark"><MessageCircle className="h-3 w-3" /></span><span className="font-semibold tracking-tight text-[#c9c2b8]">goszip</span><span className="pl-1">A little space for good conversation.</span></div>
      <div className="flex items-center gap-5"><a href="#rooms" className="goszip-home-navlink">Explore</a><button type="button" onClick={onEnter} className="goszip-home-navlink">Sign in</button><span>© {new Date().getFullYear()} Goszip</span></div>
    </footer>
  </main>;
}
