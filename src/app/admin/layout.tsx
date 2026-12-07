import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Owner Dashboard',
  description: 'Workspace administration, member management, and moderation overview for GosZip.',
  alternates: {
    canonical: '/admin',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
