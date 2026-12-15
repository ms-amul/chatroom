import type { Metadata } from 'next';
import LiveStudioClient from '@/app/components/live/LiveStudioClient';
import { SITE_NAME } from '@/lib/site';

export const metadata: Metadata = {
  title: `${SITE_NAME} · Live Spaces`,
  description: 'Create or join zero-trace Watch Parties, Video Rooms, Voice Rooms, and Collaborative Whiteboards.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function LiveIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  return <LiveStudioClient initialMode={params.mode} />;
}
