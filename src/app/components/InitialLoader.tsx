'use client';

import '@/app/styles/loader.css';
import { useEffect, useRef } from 'react';
import { MessageCircle } from 'lucide-react';

interface Particle { x: number; y: number; vx: number; vy: number; r: number; phase: number }

export default function InitialLoader({ label = 'Preparing your conversations' }: { label?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0, height = 0, frame = 0, frameHandle = 0;
    const particles: Particle[] = [];
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = box.width; height = box.height;
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(88, Math.max(42, Math.round(width * height / 15000)));
      particles.splice(0, particles.length, ...Array.from({ length: count }, () => ({
        x: Math.random() * width, y: Math.random() * height,
        vx: (Math.random() - .5) * .34, vy: (Math.random() - .5) * .34,
        r: Math.random() * 1.7 + .6, phase: Math.random() * Math.PI * 2
      })));
    };
    const draw = () => {
      frame++;
      context.clearRect(0, 0, width, height);
      const lightTheme = document.documentElement.dataset.theme === 'light';
      const centerGlow = context.createRadialGradient(width * .5, height * .46, 2, width * .5, height * .46, Math.max(width, height) * .55);
      centerGlow.addColorStop(0, lightTheme ? 'rgba(232,117,69,.12)' : 'rgba(155,134,245,.16)'); centerGlow.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = centerGlow; context.fillRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        const point = particles[i];
        if (!reducedMotion) {
          point.x += point.vx; point.y += point.vy;
          if (point.x < -5 || point.x > width + 5) point.vx *= -1;
          if (point.y < -5 || point.y > height + 5) point.vy *= -1;
        }
        const pulse = reducedMotion ? .72 : .5 + (Math.sin(frame * .025 + point.phase) + 1) * .25;
        for (let j = i + 1; j < particles.length; j++) {
          const other = particles[j], dx = point.x - other.x, dy = point.y - other.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < 112) {
            context.strokeStyle = `${lightTheme ? 'rgba(232,117,69' : 'rgba(155,134,245'},${(1 - distance / 112) * .20 * pulse})`;
            context.lineWidth = .7; context.beginPath(); context.moveTo(point.x, point.y); context.lineTo(other.x, other.y); context.stroke();
          }
        }
        context.beginPath(); context.arc(point.x, point.y, point.r * pulse, 0, Math.PI * 2);
        context.fillStyle = `${lightTheme ? 'rgba(232,117,69' : 'rgba(155,134,245'},${.2 + pulse * .5})`; context.fill();
      }
      if (!reducedMotion) frameHandle = window.requestAnimationFrame(draw);
    };
    resize(); draw();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => { window.cancelAnimationFrame(frameHandle); observer.disconnect(); };
  }, []);

  return <main className="goszip-loader grid min-h-[100dvh] place-items-center overflow-hidden px-5 text-center">
    <canvas ref={canvasRef} className="goszip-loader-canvas" aria-hidden="true" />
    <div className="goszip-loader-content relative z-10 flex flex-col items-center">
      <div className="goszip-loader-mark"><span className="goszip-loader-orbit goszip-loader-orbit-one" /><span className="goszip-loader-orbit goszip-loader-orbit-two" /><span className="goszip-loader-core"><MessageCircle className="h-7 w-7" /></span><span className="goszip-loader-spark goszip-loader-spark-one" /><span className="goszip-loader-spark goszip-loader-spark-two" /></div>
      <p className="mt-5 text-[11px] font-bold uppercase tracking-[.24em] text-[var(--accent-text)]">Goszip</p>
      <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">{label}</p>
      <div className="goszip-loader-progress mt-4" aria-hidden="true"><span /></div>
    </div>
  </main>;
}
