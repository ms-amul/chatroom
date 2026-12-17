'use client';

import '@/app/styles/effects.css';
import type { CSSProperties } from 'react';
import { EFFECT_BURST_PARTICLES, EFFECT_CONFETTI_RIBBONS, EFFECT_PARTICLES, type ActiveScreenEffect } from './types';

export default function ScreenEffectOverlay({ effect }: { effect: ActiveScreenEffect }) {
  const showConfetti = effect.aura === 'confetti';
  const showShockRing =
    effect.aura === 'love' || effect.aura === 'angry' || effect.aura === 'confetti' || effect.aura === 'sad';

  return (
    <div
      key={effect.id}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[35] overflow-hidden contain-strict ${
        effect.aura === 'angry' ? 'effect-shake-frame' : ''
      }`}
    >
      {effect.aura === 'love' && <div className="effect-love-aura absolute inset-0" />}
      {effect.aura === 'angry' && <div className="effect-angry-aura absolute inset-0" />}
      {effect.aura === 'sad' && <div className="effect-sad-aura absolute inset-0" />}
      {effect.aura === 'confetti' && <div className="effect-confetti-aura absolute inset-0" />}
      {effect.aura === 'warm' && <div className="effect-warm-aura absolute inset-0" />}
      {effect.aura === 'cool' && <div className="effect-cool-aura absolute inset-0" />}

      {showShockRing && (
        <>
          <div
            className={`effect-shock-ring absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
              effect.aura === 'angry'
                ? 'border-rose-500/60'
                : effect.aura === 'sad'
                  ? 'border-sky-400/50'
                  : effect.aura === 'confetti'
                    ? 'border-amber-300/55'
                    : 'border-pink-400/55'
            }`}
          />
          <div
            style={{ animationDelay: '160ms' }}
            className={`effect-shock-ring absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
              effect.aura === 'angry'
                ? 'border-orange-500/40'
                : effect.aura === 'sad'
                  ? 'border-indigo-400/35'
                  : effect.aura === 'confetti'
                    ? 'border-emerald-300/40'
                    : 'border-rose-300/40'
            }`}
          />
        </>
      )}

      <div className="effect-hero-halo absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 select-none">
        <span className="effect-hero-emoji block leading-none">{effect.emoji}</span>
      </div>

      {showConfetti &&
        EFFECT_CONFETTI_RIBBONS.map((ribbon, index) => (
          <span
            key={`c-${index}`}
            className="effect-confetti-ribbon"
            style={
              {
                left: ribbon.left,
                width: ribbon.width,
                height: ribbon.height,
                backgroundColor: ribbon.color,
                '--fx-delay': ribbon.delay,
                '--fx-dur': ribbon.duration,
                '--cx': ribbon.cx,
                '--cy': ribbon.peakY,
                '--fx-rot': ribbon.rot,
              } as CSSProperties
            }
          />
        ))}

      {EFFECT_BURST_PARTICLES.map((particle, index) => (
        <span
          key={`b-${index}`}
          className="effect-burst-drop left-1/2 top-1/2 select-none"
          style={
            {
              fontSize: particle.size,
              '--bx': particle.bx,
              '--by': particle.by,
              '--fx-delay': particle.delay,
              '--fx-rot': particle.rotate,
            } as CSSProperties
          }
        >
          {effect.emoji}
        </span>
      ))}

      {EFFECT_PARTICLES.map((particle, index) => (
        <span
          key={`r-${index}`}
          className="effect-rain-drop select-none"
          style={
            {
              left: particle.left,
              fontSize: particle.size,
              '--fx-dur': particle.duration,
              '--fx-delay': particle.delay,
              '--fx-drift': particle.drift,
              '--fx-sway': particle.sway,
              '--fx-rot': particle.rotate,
              '--fx-opacity': particle.peakOpacity,
            } as CSSProperties
          }
        >
          {effect.emoji}
        </span>
      ))}
    </div>
  );
}
