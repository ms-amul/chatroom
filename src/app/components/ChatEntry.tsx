'use client';

import { startTransition, useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import InitialLoader from '@/app/components/InitialLoader';

const AuthPanel = dynamic(() => import('@/app/components/AuthPanel'), {
  loading: () => <InitialLoader label="Preparing sign in" />,
});

const ChatRoom = dynamic(() => import('@/app/components/ChatRoom'), {
  loading: () => <InitialLoader label="Opening your space" />,
});

export default function ChatEntry() {
  const [mode, setMode] = useState<'boot' | 'auth' | 'chat'>('boot');

  useEffect(() => {
    const savedToken = localStorage.getItem('chatroom-token');
    queueMicrotask(() => {
      setMode(savedToken ? 'chat' : 'auth');
    });
  }, []);

  const handleSessionInvalid = useCallback(() => {
    localStorage.removeItem('chatroom-token');
    startTransition(() => setMode('auth'));
  }, []);

  if (mode === 'boot') {
    return <InitialLoader label="Opening your space" />;
  }

  if (mode === 'chat') {
    return <ChatRoom onSessionInvalid={handleSessionInvalid} />;
  }

  return (
    <div className="relative">
      <Link href="/" className="goszip-auth-back" aria-label="Back to the GosZip home page">
        <ArrowLeft className="h-4 w-4" />
        Home
      </Link>
      <AuthPanel
        onAuthenticated={token => {
          localStorage.setItem('chatroom-token', token);
          startTransition(() => setMode('chat'));
        }}
      />
    </div>
  );
}
