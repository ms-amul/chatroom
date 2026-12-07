'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import AuthPanel from '@/app/components/AuthPanel';
import ChatRoom from '@/app/components/ChatRoom';
import HomePage from '@/app/components/HomePage';
import InitialLoader from '@/app/components/InitialLoader';

type EntryView = 'boot' | 'home' | 'auth' | 'chat';

export default function GoszipEntry({ initialHasChatParams = false }: { initialHasChatParams?: boolean }) {
  const [view, setView] = useState<EntryView>(initialHasChatParams ? 'boot' : 'home');

  useEffect(() => {
    if (!initialHasChatParams) return;
    const savedToken = localStorage.getItem('chatroom-token');
    queueMicrotask(() => {
      if (savedToken) {
        setView('chat');
      } else {
        window.history.replaceState(window.history.state, '', '/');
        window.scrollTo({ top: 0, behavior: 'auto' });
        setView('home');
      }
    });
  }, [initialHasChatParams]);

  const handleSessionInvalid = useCallback(() => {
    window.history.replaceState(window.history.state, '', '/');
    window.scrollTo({ top: 0, behavior: 'auto' });
    setView('home');
  }, []);

  if (view === 'boot') return <InitialLoader label="Opening your space" />;
  if (view === 'chat') return <ChatRoom onSessionInvalid={initialHasChatParams ? handleSessionInvalid : undefined} />;
  if (view === 'auth') return <div className="relative">
    <button type="button" onClick={() => setView('home')} className="goszip-auth-back" aria-label="Back to the GosZip home page"><ArrowLeft className="h-4 w-4" />Home</button>
    <AuthPanel onAuthenticated={(token) => { localStorage.setItem('chatroom-token', token); setView('chat'); }} />
  </div>;

  const enter = () => setView(localStorage.getItem('chatroom-token') ? 'chat' : 'auth');
  return <HomePage onEnter={enter} />;
}
