import type { Metadata } from 'next';
import LiveStudioClient from '@/app/components/live/LiveStudioClient';
import { SITE_NAME } from '@/lib/site';

export const metadata: Metadata = {
  title: `${SITE_NAME} · Live Room`,
  description: 'Join a live zero-trace Watch Party, Video Room, Voice Room, or Collaborative Whiteboard.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function LiveRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  return <LiveStudioClient roomCode={code} initialMode={query.mode} />;
}
