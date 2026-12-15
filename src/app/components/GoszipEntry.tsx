'use client';

import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import HomePage from '@/app/components/HomePage';

export default function GoszipEntry({ initialHasChatParams = false }: { initialHasChatParams?: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!initialHasChatParams) return;
    router.replace(`/chat${window.location.search}`);
  }, [initialHasChatParams, router]);

  const preloadChatRoute = useCallback(() => {
    router.prefetch('/chat');
  }, [router]);

  const enter = useCallback(() => {
    router.push('/chat');
  }, [router]);

  return <HomePage onEnter={enter} onPreload={preloadChatRoute} />;
}
