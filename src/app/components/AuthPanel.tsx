'use client';

import '@/app/styles/auth.css';
import { FormEvent, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, MessageCircle, UserRound } from 'lucide-react';
import type { UserStatus } from '@/lib/profile';
import ThemeToggleButton from './ThemeToggleButton';

const loadProfileImagePicker = () => import('@/app/components/ProfileImagePicker');
const ProfileImagePicker = dynamic(loadProfileImagePicker, {
  loading: () => <div className="h-24 animate-pulse rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)]" />,
});

export interface ChatroomUser {
  id: string;
  username: string;
  role: 'user' | 'admin';
  profileImage?: string;
  gender?: string;
  status?: UserStatus;
  badges?: string[];
  dateOfBirth?: string | null;
}

interface AuthPanelProps {
  onAuthenticated: (token: string, user: ChatroomUser) => void;
}

type AuthMode = 'login' | 'signup' | 'bootstrap';

export default function AuthPanel({ onAuthenticated }: AuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [profileImage, setProfileImage] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'trans' | ''>('');
  const [setupKey, setSetupKey] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bootstrapAvailable, setBootstrapAvailable] = useState(false);

  useEffect(() => {
    fetch('/api/admin/bootstrap')
      .then(response => response.json())
      .then(data => setBootstrapAvailable(Boolean(data.available)))
      .catch(() => setBootstrapAvailable(false));
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const endpoint = mode === 'bootstrap' ? '/api/admin/bootstrap' : `/api/auth/${mode}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(mode === 'bootstrap' ? { 'x-admin-setup-key': setupKey } : {}),
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
          ...(mode === 'signup' ? { profileImage, gender } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to continue.');
      onAuthenticated(data.token, data.user);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (next: AuthMode) => {
    setError('');
    setMode(next);
    if (next === 'signup') void loadProfileImagePicker();
  };

  const modeTitle =
    mode === 'signup'
      ? 'Create your account'
      : mode === 'bootstrap'
        ? 'Initialize owner'
        : 'Sign in to GosZip';

  return (
    <main className="relative flex min-h-[100dvh] items-center justify-center overflow-x-hidden px-4 pb-10 pt-16 text-[var(--text-primary)] sm:py-12">
      <div className="goszip-hero-mesh fixed inset-0" aria-hidden="true">
        <div className="goszip-mesh-orb goszip-mesh-orb-a" />
        <div className="goszip-mesh-orb goszip-mesh-orb-b" />
        <div className="goszip-hero-grid" />
      </div>
      <div className="goszip-hero-confetti fixed inset-0" aria-hidden="true">
        {[
          { top: '14%', left: '10%', w: 8, h: 4, tone: '1', dx: '22px', dy: '-18px', rot: '120deg', dur: '12s', delay: '0s', op: 0.28 },
          { top: '24%', right: '14%', w: 7, h: 7, tone: '3', dx: '-18px', dy: '20px', rot: '-110deg', dur: '14s', delay: '-3s', op: 0.24 },
          { top: '70%', left: '12%', w: 7, h: 7, tone: '3', dx: '18px', dy: '-22px', rot: '140deg', dur: '15s', delay: '-5s', op: 0.24 },
          { top: '78%', right: '12%', w: 9, h: 4, tone: '2', dx: '-20px', dy: '-16px', rot: '-130deg', dur: '13s', delay: '-2s', op: 0.26 },
        ].map((piece, idx) => (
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

      <section className="relative z-10 w-full max-w-[430px]">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-sm">
              <MessageCircle className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--accent-text)]">GosZip</p>
              <p className="text-xs text-[var(--text-secondary)]">Live rooms &amp; real-time chat</p>
            </div>
          </div>
          <ThemeToggleButton compact />
        </div>

        <div className="ios-glass-panel rounded-3xl p-5 sm:p-7">
          {mode !== 'bootstrap' && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`h-9 rounded-xl border text-xs font-semibold transition-colors ${
                  mode === 'login'
                    ? 'border-[var(--accent-border)] bg-[var(--surface-primary)] text-[var(--text-primary)] shadow-sm'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onMouseEnter={() => void loadProfileImagePicker()}
                onFocus={() => void loadProfileImagePicker()}
                onClick={() => switchMode('signup')}
                className={`h-9 rounded-xl border text-xs font-semibold transition-colors ${
                  mode === 'signup'
                    ? 'border-[var(--accent-border)] bg-[var(--surface-primary)] text-[var(--text-primary)] shadow-sm'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Create account
              </button>
            </div>
          )}

          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{modeTitle}</h1>
          <p className="mt-1.5 text-xs leading-5 text-[var(--text-secondary)] sm:text-sm">
            {mode === 'bootstrap'
              ? 'Enter your environment ADMIN_SETUP_KEY to create the owner account.'
              : mode === 'signup'
                ? 'Pick a handle and avatar to join the Lounge.'
                : 'Jump right back into your rooms, watch parties, and direct chats.'}
          </p>

          <form onSubmit={submit} className="mt-5 space-y-4">
            {mode === 'bootstrap' && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">Owner setup key</span>
                <span className="relative block">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    value={setupKey}
                    onChange={event => setSetupKey(event.target.value)}
                    required
                    type="password"
                    autoComplete="off"
                    placeholder="Enter ADMIN_SETUP_KEY"
                    className="gz-accent-ring h-11 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] pl-10 pr-3.5 text-base text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] sm:text-sm"
                  />
                </span>
              </label>
            )}

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">Username</span>
              <span className="relative block">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  value={username}
                  onChange={event => setUsername(event.target.value)}
                  required
                  minLength={3}
                  maxLength={24}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoComplete="username"
                  placeholder="3–24 letters, numbers, or _"
                  className="gz-accent-ring h-11 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] pl-10 pr-3.5 text-base text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] sm:text-sm"
                />
              </span>
            </label>

            {mode === 'signup' && (
              <>
                <ProfileImagePicker username={username} value={profileImage} onChange={setProfileImage} />
                <fieldset>
                  <legend className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">
                    Profile ring accent (optional)
                  </legend>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { value: 'male', label: 'Male', dot: 'bg-sky-400' },
                      { value: 'female', label: 'Female', dot: 'bg-pink-400' },
                      { value: 'trans', label: 'Other', dot: 'bg-[var(--accent)]' },
                    ] as const).map(option => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setGender(current => (current === option.value ? '' : option.value))}
                        aria-pressed={gender === option.value}
                        className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-medium transition-colors ${
                          gender === option.value
                            ? 'border-[var(--accent)] bg-[var(--accent-soft-2)] text-[var(--accent-text)]'
                            : 'border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)]'
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${option.dot}`} />
                        <span>{option.label}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
              </>
            )}

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]">Password</span>
              <span className="relative block">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  required
                  minLength={mode === 'login' ? 1 : 8}
                  maxLength={72}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                  className="gz-accent-ring h-11 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] pl-10 pr-11 text-base text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(current => !current)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
            </label>

            {error && (
              <p role="alert" className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs leading-5 text-[var(--danger)]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="ios-send-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:cursor-wait disabled:opacity-60"
            >
              {submitting
                ? 'Please wait…'
                : mode === 'signup'
                  ? 'Create account'
                  : mode === 'bootstrap'
                    ? 'Create owner account'
                    : 'Sign in'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {bootstrapAvailable && mode !== 'bootstrap' && (
            <div className="mt-5 border-t border-[var(--glass-border)] pt-4 text-center">
              <button
                type="button"
                onClick={() => switchMode('bootstrap')}
                className="text-xs text-[var(--text-secondary)] underline decoration-[var(--accent-border)] underline-offset-4 hover:text-[var(--accent-text)]"
              >
                Set up GosZip owner
              </button>
            </div>
          )}

          {mode === 'bootstrap' && (
            <div className="mt-5 border-t border-[var(--glass-border)] pt-4 text-center">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                Back to sign in
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
