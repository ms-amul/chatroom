import { BookOpen, Code2, Coffee, Gamepad2, Hash, Heart, Music2, Sparkles } from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import type { ChatGameState } from '@/lib/games';
import type { UserGender, UserStatus } from '@/lib/profile';
import type { ReplyQuote } from '@/lib/reply';

export interface Contact {
  id: string;
  username: string;
  unreadCount: number;
  lastMessage?: string;
  lastMessageAt?: string;
  lastActive?: string | null;
  profileImage?: string;
  gender?: string;
  status?: UserStatus;
  online?: boolean;
  badges?: string[];
  role?: 'user' | 'admin';
  birthday?: string | null;
}

export interface ProfileDetails extends ChatroomUser {
  isGuest?: boolean;
  isLiveBot?: boolean;
  liveBotId?: string | null;
  createdAt?: string;
  lastActive?: string | null;
  age?: number | null;
  dateOfBirth?: string | null;
  birthday?: string | null;
  ip?: string;
  ipIsAdminSet?: boolean;
  location?: {
    city?: string;
    region?: string;
    country?: string;
    latitude?: string;
    longitude?: string;
    organization?: string;
  };
  autoReplyEnabled?: boolean;
}

export interface LiveMedia {
  id: string;
  kind: 'image' | 'audio';
  mimeType: string;
  name: string;
  url?: string;
  payload?: string;
  expiresAt?: string;
  viewOnce?: boolean;
  viewOnceConsumed?: boolean;
}

export interface SharedYouTube {
  videoId: string;
  playlistId?: string;
  title: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  recipientId: string;
  senderUsername: string;
  anonymous?: boolean;
  anonymousAuthorUsername?: string;
  text: string;
  replyTo?: ReplyQuote | null;
  sentAt: string;
  roomId?: string;
  effect?: string;
  expiresAt?: string;
  media?: LiveMedia;
  game?: ChatGameState;
  youtube?: SharedYouTube;
  pending?: boolean;
}

export type RoomIconKey = 'hash' | 'code' | 'game' | 'music' | 'coffee' | 'book' | 'sparkles' | 'heart';

export const roomIcons = {
  hash: Hash,
  code: Code2,
  game: Gamepad2,
  music: Music2,
  coffee: Coffee,
  book: BookOpen,
  sparkles: Sparkles,
  heart: Heart,
};

export const roomIconLabels: Record<RoomIconKey, string> = {
  hash: 'General',
  code: 'Code',
  game: 'Games',
  music: 'Music',
  coffee: 'Coffee',
  book: 'Reading',
  sparkles: 'Ideas',
  heart: 'Community',
};

export interface ChatRoomInfo {
  id: string;
  name: string;
  description: string;
  visibility: 'public' | 'private';
  icon: RoomIconKey;
  memberCount: number;
  onlineCount: number;
  joined: boolean;
  requiresPassword: boolean;
  isDefault: boolean;
  isStaff?: boolean;
  isAdult?: boolean;
  roomType?: 'chat' | 'scribble' | 'video' | 'voice' | 'watch';
  scribbleStatus?: 'waiting' | 'playing' | 'ended';
  notificationsEnabled?: boolean;
  profanityFilterEnabled?: boolean;
  staffMemberIds?: string[];
  canManage: boolean;
  bannerText: string;
  bannerImageUrl: string;
}

export interface RoomNotificationSender {
  userId: string;
  username: string;
}

export interface RoomNotificationSummary {
  roomId: string;
  unreadCount: number;
  senders: RoomNotificationSender[];
  latestSenderUsername: string;
  latestText: string;
  latestSentAt: string;
}

export interface ConversationSummary {
  userId: string;
  unreadCount: number;
  lastMessage?: { text: string; sentAt?: string };
}

export type ScreenEffectAura = 'love' | 'angry' | 'sad' | 'confetti' | 'warm' | 'cool' | 'none';

export interface ActiveScreenEffect {
  id: string;
  emoji: string;
  aura: ScreenEffectAura;
}

export const GENDER_OPTIONS: ReadonlyArray<readonly [UserGender, string]> = [
  ['male', 'Male'],
  ['female', 'Female'],
  ['trans', 'Trans / Other'],
];

export const CHAT_EFFECTS: ReadonlyArray<{ emoji: string; label: string; aura: ScreenEffectAura }> = [
  { emoji: '❤️', label: 'Love rain', aura: 'love' },
  { emoji: '😘', label: 'Kiss rain', aura: 'love' },
  { emoji: '🫶', label: 'Heart hands', aura: 'love' },
  { emoji: '💘', label: 'Cupid love', aura: 'love' },
  { emoji: '🌹', label: 'Romantic rose', aura: 'love' },
  { emoji: '😡', label: 'Angry storm', aura: 'angry' },
  { emoji: '🤬', label: 'Fury blast', aura: 'angry' },
  { emoji: '💢', label: 'Anger pop', aura: 'angry' },
  { emoji: '😭', label: 'Tearfall', aura: 'sad' },
  { emoji: '😢', label: 'Raindrop sad', aura: 'sad' },
  { emoji: '💔', label: 'Heartbreak', aura: 'sad' },
  { emoji: '🥺', label: 'Puppy eyes', aura: 'sad' },
  { emoji: '🎊', label: 'Confetti cannon', aura: 'confetti' },
  { emoji: '🥳', label: 'Party confetti', aura: 'confetti' },
  { emoji: '🎉', label: 'Celebration', aura: 'confetti' },
  { emoji: '🔥', label: 'Fire storm', aura: 'warm' },
  { emoji: '⚡', label: 'Lightning rage', aura: 'angry' },
  { emoji: '❄️', label: 'Snowfall', aura: 'cool' },
  { emoji: '✨', label: 'Stardust', aura: 'cool' },
  { emoji: '😂', label: 'Laugh rain', aura: 'warm' },
];

export const EFFECT_PARTICLES = Array.from({ length: 56 }, (_, i) => {
  const layer = i < 16 ? 'fg' : i < 38 ? 'mid' : 'bg';
  const left = ((i * 29 + (i % 7) * 13 + 3) % 94) + 2;
  const delay = ((i * 5) % 14) * 0.075;
  const duration = layer === 'fg' ? 2.15 + (i % 4) * 0.2 : layer === 'mid' ? 2.55 + (i % 5) * 0.2 : 2.9 + (i % 4) * 0.22;
  const size = layer === 'fg' ? 27 + (i % 4) * 3 : layer === 'mid' ? 19 + (i % 4) * 2 : 13 + (i % 3) * 2;
  const drift = (i % 2 === 0 ? 1 : -1) * (18 + (i % 6) * 8);
  const rotate = (i % 2 === 0 ? 1 : -1) * (20 + (i % 5) * 10);
  const peakOpacity = layer === 'bg' ? 0.56 : 1;
  return {
    layer,
    left: `${left}%`,
    delay: `${delay.toFixed(2)}s`,
    duration: `${duration.toFixed(2)}s`,
    size: `${size}px`,
    drift: `${drift}px`,
    sway: `${-Math.round(drift * 0.6)}px`,
    rotate: `${rotate}deg`,
    peakOpacity,
  };
});

export const EFFECT_BURST_PARTICLES = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2;
  const radius = 115 + (i % 3) * 46;
  const bx = Math.round(Math.cos(angle) * radius);
  const by = Math.round(Math.sin(angle) * radius - 22);
  return {
    bx: `${bx}px`,
    by: `${by}px`,
    delay: `${(i % 4) * 0.035}s`,
    size: `${20 + (i % 3) * 5}px`,
    rotate: `${(i % 2 === 0 ? 1 : -1) * (25 + (i % 4) * 15)}deg`,
  };
});

const CONFETTI_COLORS = ['#fbbf24', '#f43f5e', '#38bdf8', '#34d399', '#c084fc', '#fb923c'] as const;

export const EFFECT_CONFETTI_RIBBONS = Array.from({ length: 40 }, (_, i) => {
  const angle = -Math.PI * 0.85 + (i / 39) * Math.PI * 0.7;
  const speed = 150 + (i % 5) * 52;
  const cx = Math.round(Math.cos(angle) * speed * (i % 2 === 0 ? 1 : 0.78));
  const peakY = Math.round(-Math.abs(Math.sin(angle)) * speed - 60);
  return {
    left: `${12 + ((i * 23) % 76)}%`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    width: `${6 + (i % 3) * 3}px`,
    height: `${11 + (i % 4) * 4}px`,
    delay: `${((i * 3) % 10) * 0.055}s`,
    duration: `${2.25 + (i % 4) * 0.25}s`,
    cx: `${cx}px`,
    peakY: `${peakY}px`,
    rot: `${(i % 2 === 0 ? 1 : -1) * (320 + (i % 5) * 90)}deg`,
  };
});

export function RoomGlyph({ icon, className = 'h-4 w-4' }: { icon: RoomIconKey; className?: string }) {
  const Icon = roomIcons[icon] || Hash;
  return <Icon className={className} aria-hidden="true" />;
}

export function parseYouTubeShare(value: string): { videoId: string | null; playlistId: string | null } {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let id = '';
    if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else id = url.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/)?.[1] || '';
    } else {
      return { videoId: null, playlistId: null };
    }
    const videoId = /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    const rawList = url.searchParams.get('list') || '';
    const playlistId = /^[A-Za-z0-9_-]{4,80}$/.test(rawList) ? rawList : null;
    return { videoId, playlistId };
  } catch {
    return { videoId: null, playlistId: null };
  }
}

export function youtubeVideoId(value: string): string | null {
  return parseYouTubeShare(value).videoId;
}

export function youtubeEmbedUrl(
  share: { videoId?: string; playlistId?: string },
  options: { autoplay?: boolean; origin?: string } = {}
): string {
  const params = new URLSearchParams({ playsinline: '1', rel: '0', enablejsapi: '1' });
  if (options.autoplay) params.set('autoplay', '1');
  if (options.origin) params.set('origin', options.origin);
  if (share.playlistId) {
    params.set('list', share.playlistId);
    if (!share.videoId) {
      params.set('listType', 'playlist');
      return `https://www.youtube.com/embed?${params.toString()}`;
    }
    return `https://www.youtube.com/embed/${share.videoId}?${params.toString()}`;
  }
  const path = share.videoId ? share.videoId : 'videoseries';
  return `https://www.youtube-nocookie.com/embed/${path}?${params.toString()}`;
}

export function giphyUrlFromText(value: string): string | null {
  try {
    const trimmed = value.trim();
    if (!trimmed || /\s/.test(trimmed)) return null;
    const url = new URL(trimmed);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    const isGiphyHost = /^media[0-9]*\.giphy\.com$/.test(host) || host === 'i.giphy.com';
    if (!isGiphyHost) return null;
    if (!/\.(gif|webp)$/i.test(url.pathname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function lastSeenLabel(value?: string | null): string {
  if (!value) return 'Offline';
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  if (!Number.isFinite(elapsed)) return 'Offline';
  if (elapsed < 60_000) return 'Last seen just now';
  if (elapsed < 3_600_000) return `Last seen ${Math.floor(elapsed / 60_000)}m ago`;
  if (elapsed < 86_400_000) return `Last seen ${Math.floor(elapsed / 3_600_000)}h ago`;
  const days = Math.floor(elapsed / 86_400_000);
  if (days <= 7) {
    return `Last seen ${days} ${days === 1 ? 'day' : 'days'} ago`;
  }
  const date = new Date(value);
  const currentYear = new Date().getFullYear();
  return `Last seen ${date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== currentYear ? { year: 'numeric' } : {}),
  })}`;
}

export function getChatDayKey(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function formatChatDayLabel(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((todayStart - targetStart) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}
