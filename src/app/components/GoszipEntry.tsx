'use client';

import { startTransition, useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowLeft } from 'lucide-react';
import HomePage from '@/app/components/HomePage';
import InitialLoader from '@/app/components/InitialLoader';

const loadAuthPanel = () => import('@/app/components/AuthPanel');
const loadChatRoom = () => import('@/app/components/ChatRoom');

const AuthPanel = dynamic(loadAuthPanel, {
  loading: () => <InitialLoader label="Preparing sign in" />,
});

const ChatRoom = dynamic(loadChatRoom, {
  loading: () => <InitialLoader label="Opening your space" />,
});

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

  const preloadNextView = useCallback(() => {
    if (typeof window !== 'undefined' && localStorage.getItem('chatroom-token')) {
      void loadChatRoom();
    } else {
      void loadAuthPanel();
    }
  }, []);

  if (view === 'boot') return <InitialLoader label="Opening your space" />;
  if (view === 'chat') return <ChatRoom onSessionInvalid={initialHasChatParams ? handleSessionInvalid : undefined} />;
  if (view === 'auth') return (
    <div className="relative">
      <button type="button" onClick={() => setView('home')} className="goszip-auth-back" aria-label="Back to the GosZip home page">
        <ArrowLeft className="h-4 w-4" />Home
      </button>
      <AuthPanel onAuthenticated={(token) => { localStorage.setItem('chatroom-token', token); startTransition(() => setView('chat')); }} />
    </div>
  );

  const enter = () => {
    const nextView = localStorage.getItem('chatroom-token') ? 'chat' : 'auth';
    startTransition(() => setView(nextView));
  };
  return <HomePage onEnter={enter} onPreload={preloadNextView} />;
}
