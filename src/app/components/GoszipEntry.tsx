'use client';

import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import AuthPanel from '@/app/components/AuthPanel';
import ChatRoom from '@/app/components/ChatRoom';
import HomePage from '@/app/components/HomePage';

type EntryView = 'home' | 'auth' | 'chat';

export default function GoszipEntry() {
  const [view, setView] = useState<EntryView>('home');

  if (view === 'chat') return <ChatRoom />;
  if (view === 'auth') return <div className="relative">
    <button type="button" onClick={() => setView('home')} className="goszip-auth-back" aria-label="Back to the Goszip home page"><ArrowLeft className="h-4 w-4" />Home</button>
    <AuthPanel onAuthenticated={(token) => { localStorage.setItem('chatroom-token', token); setView('chat'); }} />
  </div>;

  const enter = () => setView(localStorage.getItem('chatroom-token') ? 'chat' : 'auth');
  return <HomePage onEnter={enter} />;
}
