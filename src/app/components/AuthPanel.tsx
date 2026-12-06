'use client';

import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, ImagePlus, KeyRound, LockKeyhole, MessageCircle, UserRound } from 'lucide-react';
import UserAvatar from '@/app/components/UserAvatar';

export interface ChatroomUser {
  id: string;
  username: string;
  role: 'user' | 'admin';
  profileImage?: string;
  badges?: string[];
  dateOfBirth?: string | null;
  birthdayVisible?: boolean;
}

interface AuthPanelProps {
  onAuthenticated: (token: string, user: ChatroomUser) => void;
}

type AuthMode = 'login' | 'signup' | 'bootstrap';

export default function AuthPanel({ onAuthenticated }: AuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [profileImage, setProfileImage] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bootstrapAvailable, setBootstrapAvailable] = useState(false);

  useEffect(() => {
    fetch('/api/admin/bootstrap').then(response => response.json()).then(data => setBootstrapAvailable(Boolean(data.available))).catch(() => setBootstrapAvailable(false));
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
          ...(mode === 'bootstrap' ? { 'x-admin-setup-key': setupKey } : {})
        },
        body: JSON.stringify({ username, password, ...(mode === 'signup' ? { profileImage } : {}) })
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

  const modeTitle = mode === 'signup' ? 'Create your account' : mode === 'bootstrap' ? 'Create the first owner' : 'Welcome back';

  return (
    <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#090b0e] px-4 py-10 text-[#f3eee8]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_68%_18%,rgba(220,111,42,0.12),transparent_38%),radial-gradient(ellipse_at_18%_82%,rgba(233,169,79,0.07),transparent_34%)]" />
      <section className="relative w-full max-w-[410px]">
        <div className="mb-9 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#29170d]"><MessageCircle className="h-5 w-5" /></span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#c8874e]">Goszip</p>
            <p className="mt-0.5 text-xs text-[#8d8985]">A quiet place for live conversations</p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.09] bg-[#101317]/90 p-6 shadow-[0_24px_70px_rgba(0,0,0,0.34)] sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">{modeTitle}</h1>
          <p className="mt-2 text-sm leading-6 text-[#96938f]">
            {mode === 'bootstrap' ? 'Use the setup key from your environment to provision the Goszip owner.' : 'Message people whenever you like. Direct messages stay for seven days; room messages stay for three.'}
          </p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            {mode === 'bootstrap' && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#c5c0ba]">Owner setup key</span>
                <span className="relative block">
                  <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#79736d]" />
                  <input value={setupKey} onChange={event => setSetupKey(event.target.value)} required type="password" autoComplete="off" className="chat-input" />
                </span>
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#c5c0ba]">Username</span>
              <span className="relative block">
                <UserRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#79736d]" />
                <input value={username} onChange={event => setUsername(event.target.value)} required minLength={3} maxLength={24} autoComplete="username" className="chat-input" />
              </span>
            </label>
            {mode === 'signup' && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#c5c0ba]">Profile image link <span className="text-[#77736d]">(optional)</span></span>
                <span className="flex items-center gap-3">
                  <UserAvatar username={username || 'you'} src={profileImage} size="md" />
                  <span className="relative min-w-0 flex-1">
                    <ImagePlus className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#79736d]" />
                    <input value={profileImage} onChange={event => setProfileImage(event.target.value)} type="url" maxLength={500} placeholder="https://?/photo.jpg" autoComplete="url" className="chat-input" />
                  </span>
                </span>
                <span className="mt-1.5 block text-[10px] leading-4 text-[#77736d]">Images are cropped to a neat 1:1 avatar. You can edit it later.</span>
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#c5c0ba]">Password</span>
              <span className="relative block">
                <LockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#79736d]" />
                <input value={password} onChange={event => setPassword(event.target.value)} required minLength={mode === 'login' ? 1 : 8} maxLength={72} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="chat-input" />
              </span>
            </label>

            {mode === 'signup' && <p className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-[10px] leading-4 text-[#8d8985]">Goszip owners can see the approximate location associated with your recent sign-in IP. Birthday sharing is optional and can be changed later.</p>}

            {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/[0.08] px-3 py-2.5 text-xs leading-5 text-rose-200">{error}</p>}

            <button type="submit" disabled={submitting} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-300 via-orange-400 to-orange-500 text-sm font-semibold text-[#28180d] transition-[filter] hover:brightness-110 disabled:cursor-wait disabled:opacity-60">
              {submitting ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'bootstrap' ? 'Create owner account' : 'Sign in'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-6 border-t border-white/[0.08] pt-5 text-center text-xs text-[#8d8985]">
            {mode === 'login' ? (
              <>
                New to Goszip? <button onClick={() => { setError(''); setMode('signup'); }} className="font-medium text-[#efad61] hover:text-[#ffd095]">Create account</button>
                {bootstrapAvailable && <p className="mt-3"><button onClick={() => { setError(''); setMode('bootstrap'); }} className="text-[#77736e] underline decoration-white/15 underline-offset-4 hover:text-[#c5c0ba]">Set up Goszip owner</button></p>}
              </>
            ) : (
              <button onClick={() => { setError(''); setMode('login'); }} className="font-medium text-[#efad61] hover:text-[#ffd095]">Back to sign in</button>
            )}
          </div>
        </div>
        <p className="mt-5 text-center text-[11px] text-[#66645f]">Messages are automatically deleted after seven days.</p>
      </section>
    </main>
  );
}
