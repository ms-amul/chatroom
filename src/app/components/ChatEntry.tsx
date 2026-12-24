'use client';

import '@/app/styles/auth.css';
import { Suspense, startTransition, useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ChatShellSkeleton } from '@/app/components/chat/ChatSkeletons';

const AuthPanel = dynamic(() => import('@/app/components/AuthPanel'), {
  loading: () => <div className="min-h-[100dvh] bg-[var(--background)]" />,
});

const ChatRoom = dynamic(() => import('@/app/components/ChatRoom'), {
  loading: () => <ChatShellSkeleton />,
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
    return <ChatShellSkeleton />;
  }

  if (mode === 'chat') {
    return (
      <Suspense fallback={<ChatShellSkeleton />}>
        <ChatRoom onSessionInvalid={handleSessionInvalid} />
      </Suspense>
    );
  }

  return (
    <div className="goszip-auth-entry relative">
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
