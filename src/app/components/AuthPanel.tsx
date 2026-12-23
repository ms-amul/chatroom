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

type AuthMode = 'login' | 'signup' | 'guest' | 'bootstrap';

export default function AuthPanel({ onAuthenticated }: AuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [profileImage, setProfileImage] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'trans' | 'other' | ''>('');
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
          ...(mode !== 'guest' ? { password } : {}),
          ...(mode === 'signup' || mode === 'guest' ? { profileImage, gender } : {}),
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
    if (next === 'guest') setPassword('');
    setMode(next);
    if (next === 'signup' || next === 'guest') void loadProfileImagePicker();
  };

  const modeTitle =
    mode === 'guest'
      ? 'Join as a guest'
      : mode === 'signup'
      ? 'Create your account'
      : mode === 'bootstrap'
        ? 'Initialize owner'
        : 'Sign in to GosZip';

  return (
    <main className="goszip-auth-page relative flex min-h-[100dvh] items-center justify-center overflow-x-hidden px-4 py-8 text-[var(--text-primary)] sm:py-10">
      <div className="goszip-hero-mesh fixed inset-0" aria-hidden="true">
        <div className="goszip-mesh-orb goszip-mesh-orb-a" />
        <div className="goszip-mesh-orb goszip-mesh-orb-b" />
        <div className="goszip-hero-grid" />
      </div>

      <section className="relative z-10 w-full max-w-[480px]">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <MessageCircle className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)]">GosZip</p>
              <p className="text-[11px] text-[var(--text-secondary)]">Chat and live hangouts</p>
            </div>
          </div>
          <ThemeToggleButton compact />
        </div>

        <div className="ios-glass-panel goszip-auth-card rounded-2xl p-4 sm:p-5">
          {mode !== 'bootstrap' && (
            <div
              className="goszip-auth-switch mb-4 grid grid-cols-3"
              data-mode={mode}
              role="group"
              aria-label="Choose sign-in option"
            >
              <span className="goszip-auth-switch-indicator" aria-hidden="true" />
              <button
                type="button"
                onClick={() => switchMode('login')}
                aria-pressed={mode === 'login'}
                className={`goszip-auth-switch-option ${
                  mode === 'login'
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onMouseEnter={() => void loadProfileImagePicker()}
                onFocus={() => void loadProfileImagePicker()}
                onClick={() => switchMode('signup')}
                aria-pressed={mode === 'signup'}
                className={`goszip-auth-switch-option ${
                  mode === 'signup'
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Create account
              </button>
              <button
                type="button"
                onMouseEnter={() => void loadProfileImagePicker()}
                onFocus={() => void loadProfileImagePicker()}
                onClick={() => switchMode('guest')}
                aria-pressed={mode === 'guest'}
                className={`goszip-auth-switch-option ${
                  mode === 'guest'
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Guest
              </button>
            </div>
          )}

          <h1 className="text-lg font-semibold tracking-tight sm:text-xl">{modeTitle}</h1>
          <p className="mt-1 text-[11px] leading-4 text-[var(--text-secondary)] sm:text-xs">
            {mode === 'bootstrap'
              ? 'Enter your environment ADMIN_SETUP_KEY to create the owner account.'
              : mode === 'signup'
                ? 'Pick a handle and avatar to join the Lounge.'
                : mode === 'guest'
                  ? 'Create a temporary profile. It is removed after 6 hours without activity.'
                  : 'Jump right back into your rooms, watch parties, and direct chats.'}
          </p>

          <form onSubmit={submit} className="mt-4 space-y-3">
            {mode === 'bootstrap' && (
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-[var(--text-primary)]">Owner setup key</span>
                <span className="relative block">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    value={setupKey}
                    onChange={event => setSetupKey(event.target.value)}
                    required
                    type="password"
                    autoComplete="off"
                    placeholder="Enter ADMIN_SETUP_KEY"
                    className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] pl-10 pr-3.5 text-base text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] sm:text-sm"
                  />
                </span>
              </label>
            )}

            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-[var(--text-primary)]">Username</span>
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
                  className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] pl-10 pr-3.5 text-base text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] sm:text-sm"
                />
              </span>
            </label>

            {(mode === 'signup' || mode === 'guest') && (
              <>
                <ProfileImagePicker username={username} value={profileImage} onChange={setProfileImage} />
                <fieldset>
                  <legend className="mb-1 block text-[11px] font-medium text-[var(--text-primary)]">
                    Gender (optional)
                  </legend>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { value: 'male', label: 'Male', dot: 'bg-sky-400' },
                      { value: 'female', label: 'Female', dot: 'bg-pink-400' },
                      { value: 'other', label: 'Others', dot: 'bg-[var(--accent)]' },
                    ] as const).map(option => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setGender(current => (current === option.value ? '' : option.value))}
                        aria-pressed={gender === option.value}
                        className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2 text-[11px] font-medium transition-colors ${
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

            {mode !== 'guest' && (
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-[var(--text-primary)]">Password</span>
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
                    className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] pl-10 pr-11 text-base text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] sm:text-sm"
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
            )}

            {error && (
              <p role="alert" className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3 py-2 text-[11px] leading-4 text-[var(--danger)]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="ios-send-btn flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold disabled:cursor-wait disabled:opacity-60"
            >
              {submitting
                ? 'Please wait…'
                : mode === 'signup'
                  ? 'Create account'
                  : mode === 'guest'
                    ? 'Continue as guest'
                  : mode === 'bootstrap'
                    ? 'Create owner account'
                    : 'Sign in'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {bootstrapAvailable && mode !== 'bootstrap' && (
            <div className="mt-4 border-t border-[var(--glass-border)] pt-3 text-center">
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
            <div className="mt-4 border-t border-[var(--glass-border)] pt-3 text-center">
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
