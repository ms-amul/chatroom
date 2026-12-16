'use client';

export type SoundEffectKind =
  | 'win'
  | 'lose'
  | 'draw'
  | 'dice'
  | 'card'
  | 'uno'
  | 'laser'
  | 'hit'
  | 'explosion'
  | 'climb'
  | 'slide'
  | 'move';

let sharedAudioCtx: AudioContext | null = null;
let unlockBound = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

export function unlockWebAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore unlock race.
  }
}

export function bindAudioUnlockOnce() {
  if (typeof window === 'undefined' || unlockBound) return;
  unlockBound = true;
  const handler = () => unlockWebAudio();
  window.addEventListener('pointerdown', handler, { passive: true });
  window.addEventListener('touchstart', handler, { passive: true });
  window.addEventListener('keydown', handler, { passive: true });
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.14,
  endFreq?: number
) {
  const start = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
  }
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playGameSound(kind: SoundEffectKind) {
  bindAudioUnlockOnce();
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  try {
    switch (kind) {
      case 'win':
        playTone(ctx, 523.25, 0, 0.14, 'triangle', 0.16);
        playTone(ctx, 659.25, 0.1, 0.14, 'triangle', 0.16);
        playTone(ctx, 783.99, 0.2, 0.16, 'triangle', 0.18);
        playTone(ctx, 1046.5, 0.32, 0.42, 'triangle', 0.2);
        break;
      case 'lose':
        playTone(ctx, 392, 0, 0.18, 'sine', 0.14);
        playTone(ctx, 349.23, 0.16, 0.18, 'sine', 0.13);
        playTone(ctx, 293.66, 0.32, 0.38, 'sine', 0.13);
        break;
      case 'draw':
        playTone(ctx, 440, 0, 0.15, 'triangle', 0.13);
        playTone(ctx, 523.25, 0.14, 0.28, 'triangle', 0.14);
        break;
      case 'dice':
        playTone(ctx, 240, 0, 0.05, 'square', 0.06, 360);
        playTone(ctx, 340, 0.06, 0.05, 'square', 0.06, 220);
        playTone(ctx, 480, 0.12, 0.08, 'triangle', 0.11);
        break;
      case 'card':
        playTone(ctx, 620, 0, 0.06, 'triangle', 0.09, 920);
        break;
      case 'uno':
        playTone(ctx, 659.25, 0, 0.1, 'sawtooth', 0.11);
        playTone(ctx, 987.77, 0.09, 0.22, 'triangle', 0.16);
        break;
      case 'laser':
        playTone(ctx, 920, 0, 0.09, 'sawtooth', 0.08, 220);
        break;
      case 'hit':
        playTone(ctx, 220, 0, 0.1, 'sawtooth', 0.12, 80);
        break;
      case 'explosion':
        playTone(ctx, 160, 0, 0.28, 'sawtooth', 0.16, 36);
        break;
      case 'climb':
        playTone(ctx, 440, 0, 0.1, 'triangle', 0.12);
        playTone(ctx, 587.33, 0.08, 0.1, 'triangle', 0.12);
        playTone(ctx, 880, 0.16, 0.18, 'triangle', 0.14);
        break;
      case 'slide':
        playTone(ctx, 640, 0, 0.26, 'sine', 0.13, 180);
        break;
      case 'move':
      default:
        playTone(ctx, 520, 0, 0.06, 'sine', 0.08, 660);
        break;
    }
  } catch {
    // Ignore Web Audio errors on restricted devices.
  }
}
