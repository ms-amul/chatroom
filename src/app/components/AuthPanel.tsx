'use client';

import { FormEvent, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, MessageCircle, ShieldCheck, UserRound } from 'lucide-react';
import type { UserStatus } from '@/lib/profile';

const loadProfileImagePicker = () => import('@/app/components/ProfileImagePicker');
const ProfileImagePicker = dynamic(loadProfileImagePicker, {
  loading: () => <div className="h-24 animate-pulse rounded-xl border border-indigo-400/15 bg-indigo-500/[0.04]" />,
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
    <main className="relative flex min-h-[100dvh] items-center justify-center overflow-x-hidden bg-[var(--background)] px-4 pb-10 pt-16 text-[var(--foreground)] sm:py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_70%_14%,var(--gz-accent-soft),transparent_44%),radial-gradient(ellipse_at_20%_84%,var(--gz-accent-glow),transparent_42%)]"
      />

      <section className="relative z-10 w-full max-w-[430px]">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="gz-accent-bg flex h-10 w-10 items-center justify-center rounded-xl shadow-md">
              <MessageCircle className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--gz-accent-3)]">GosZip</p>
              <p className="text-xs text-[var(--gz-muted)]">Ephemeral rooms &amp; live spaces</p>
            </div>
          </div>
          <span className="gz-accent-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium">
            <ShieldCheck className="h-3 w-3" />
            1d / 3d TTL
          </span>
        </div>

        <div className="ios-glass-panel rounded-3xl p-5 sm:p-7">
          {mode !== 'bootstrap' && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`h-9 rounded-xl text-xs font-semibold transition-colors ${
                  mode === 'login'
                    ? 'gz-accent-bg shadow-sm'
                    : 'text-[var(--gz-muted)] hover:text-[var(--foreground)]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onMouseEnter={() => void loadProfileImagePicker()}
                onFocus={() => void loadProfileImagePicker()}
                onClick={() => switchMode('signup')}
                className={`h-9 rounded-xl text-xs font-semibold transition-colors ${
                  mode === 'signup'
                    ? 'gz-accent-bg shadow-sm'
                    : 'text-[var(--gz-muted)] hover:text-[var(--foreground)]'
                }`}
              >
                Create account
              </button>
            </div>
          )}

          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{modeTitle}</h1>
          <p className="mt-1.5 text-xs leading-5 text-[#95a0c4] sm:text-sm">
            {mode === 'bootstrap'
              ? 'Enter your environment ADMIN_SETUP_KEY to create the owner account.'
              : mode === 'signup'
                ? 'Pick a handle and avatar. DMs auto-expire in 3 days; room chats in 1 day.'
                : 'Jump right back into your rooms, watch parties, and direct chats.'}
          </p>

          <form onSubmit={submit} className="mt-5 space-y-4">
            {mode === 'bootstrap' && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#d8cfe2]">Owner setup key</span>
                <span className="relative block">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c96b8]" />
                  <input
                    value={setupKey}
                    onChange={event => setSetupKey(event.target.value)}
                    required
                    type="password"
                    autoComplete="off"
                    placeholder="Enter ADMIN_SETUP_KEY"
                    className="gz-accent-ring h-11 w-full rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] pl-10 pr-3.5 text-base text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)] sm:text-sm"
                  />
                </span>
              </label>
            )}

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#d8cfe2]">Username</span>
              <span className="relative block">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c96b8]" />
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
                  className="gz-accent-ring h-11 w-full rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] pl-10 pr-3.5 text-base text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)] sm:text-sm"
                />
              </span>
            </label>

            {mode === 'signup' && (
              <>
                <ProfileImagePicker username={username} value={profileImage} onChange={setProfileImage} />
                <fieldset>
                  <legend className="mb-1.5 block text-xs font-medium text-[#d8cfe2]">
                    Profile ring accent (optional)
                  </legend>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { value: 'male', label: 'Male', dot: 'bg-sky-400' },
                      { value: 'female', label: 'Female', dot: 'bg-pink-400' },
                      { value: 'trans', label: 'Other', dot: 'bg-[var(--gz-accent-1)]' },
                    ] as const).map(option => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setGender(current => (current === option.value ? '' : option.value))}
                        aria-pressed={gender === option.value}
                        className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-medium transition-colors ${
                          gender === option.value
                            ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                            : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)] hover:bg-[var(--gz-accent-soft)]'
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
              <span className="mb-1.5 block text-xs font-medium text-[#d8cfe2]">Password</span>
              <span className="relative block">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c96b8]" />
                <input
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  required
                  minLength={mode === 'login' ? 1 : 8}
                  maxLength={72}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                  className="gz-accent-ring h-11 w-full rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] pl-10 pr-11 text-base text-[var(--foreground)] outline-none placeholder:text-[var(--gz-muted)] sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(current => !current)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[#8c96b8] hover:bg-white/[0.06] hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
            </label>

            {error && (
              <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-5 text-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="ios-send-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white transition-[filter,opacity] hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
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
            <div className="mt-5 border-t border-white/[0.08] pt-4 text-center">
              <button
                type="button"
                onClick={() => switchMode('bootstrap')}
                className="text-xs text-[var(--gz-muted)] underline decoration-[var(--gz-accent-border)] underline-offset-4 hover:text-[var(--gz-accent-3)]"
              >
                Set up GosZip owner
              </button>
            </div>
          )}

          {mode === 'bootstrap' && (
            <div className="mt-5 border-t border-white/[0.08] pt-4 text-center">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-xs font-medium text-[var(--gz-accent-3)] hover:underline"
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
