import type { Metadata } from 'next';
import ChatEntry from '@/app/components/ChatEntry';
import { SITE_NAME } from '@/lib/site';

export const metadata: Metadata = {
  title: `${SITE_NAME} · Chatroom`,
  description: 'Enter live chatrooms, watch parties, video & voice lounges, and private direct chats on GosZip.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ChatPage() {
  return <ChatEntry />;
}
