'use client';

import { FormEvent, KeyboardEvent, PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AudioLines, Bell, BookOpen, Cake, Check, ChevronLeft, CirclePlay as Youtube, Code2, Coffee, CornerUpLeft, Gamepad2, GripHorizontal, Hash, Heart, ImagePlus,
  LoaderCircle, LockKeyhole, Menu, Music2, LogOut, MapPin, MessageCircle, Minimize2, MoreHorizontal, Pencil, Play,
  Search, Send, Settings2, Shield, Sparkles, Sun, Moon, Monitor, Trash2, UserRound, X
} from 'lucide-react';
import AuthPanel, { ChatroomUser } from '@/app/components/AuthPanel';
import InitialLoader from '@/app/components/InitialLoader';
import MemberBadges from '@/app/components/MemberBadges';
import ProfileImagePicker from '@/app/components/ProfileImagePicker';
import UserAvatar from '@/app/components/UserAvatar';
import { useThemePreference } from '@/app/components/ThemeProvider';
import { BADGE_LABELS, MEMBER_BADGES, sortUsersByRank, type MemberBadge } from '@/lib/badges';
import type { ReplyQuote } from '@/lib/reply';

interface Contact {
  id: string;
  username: string;
  unreadCount: number;
  lastMessage?: string;
  lastMessageAt?: string;
  lastActive?: string | null;
  profileImage?: string;
  badges?: string[];
  role?: 'user' | 'admin';
  birthday?: string | null;
}

interface ProfileDetails extends ChatroomUser {
  createdAt?: string;
  lastActive?: string | null;
  dateOfBirth?: string | null;
  birthday?: string | null;
  ip?: string;
  location?: { city?: string; region?: string; country?: string; latitude?: string; longitude?: string; organization?: string };
  ipLocationConfigured?: boolean;
}

interface ChatMessage {
  id: string;
  senderId: string;
  recipientId: string;
  senderUsername: string;
  text: string;
  replyTo?: ReplyQuote | null;
  sentAt: string;
  roomId?: string;
  media?: LiveMedia;
  youtube?: SharedYouTube;
}

interface LiveMedia { id: string; kind: 'image' | 'audio'; mimeType: string; name: string; payload: string }
interface SharedYouTube { videoId: string; title: string }

function youtubeVideoId(value: string): string | null {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let id = '';
    if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else id = url.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/)?.[1] || '';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

function lastSeenLabel(value?: string | null): string {
  if (!value) return 'Offline';
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  if (!Number.isFinite(elapsed)) return 'Offline';
  if (elapsed < 60_000) return 'Last seen just now';
  if (elapsed < 3_600_000) return `Last seen ${Math.floor(elapsed / 60_000)}m ago`;
  if (elapsed < 86_400_000) return `Last seen ${Math.floor(elapsed / 3_600_000)}h ago`;
  const date = new Date(value);
  return `Last seen ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

type RoomIconKey = 'hash' | 'code' | 'game' | 'music' | 'coffee' | 'book' | 'sparkles' | 'heart';
const roomIcons = { hash: Hash, code: Code2, game: Gamepad2, music: Music2, coffee: Coffee, book: BookOpen, sparkles: Sparkles, heart: Heart };
const roomIconLabels: Record<RoomIconKey, string> = { hash: 'General', code: 'Code', game: 'Games', music: 'Music', coffee: 'Coffee', book: 'Reading', sparkles: 'Ideas', heart: 'Community' };

interface ChatRoomInfo { id: string; name: string; description: string; visibility: 'public' | 'private'; icon: RoomIconKey; memberCount: number; onlineCount: number; joined: boolean; requiresPassword: boolean; isDefault: boolean; isStaff?: boolean; staffMemberIds?: string[]; canManage: boolean; bannerText: string; bannerImageUrl: string }

interface ConversationSummary {
  userId: string;
  unreadCount: number;
  lastMessage?: { text: string; sentAt?: string };
}

function RoomGlyph({ icon, className = 'h-4 w-4' }: { icon: RoomIconKey; className?: string }) {
  const Icon = roomIcons[icon] || Hash;
  return <Icon className={className} aria-hidden="true" />;
}

export default function ChatRoom({ onSessionInvalid }: { onSessionInvalid?: () => void } = {}) {
  const { theme, setTheme } = useThemePreference();
  const [user, setUser] = useState<ChatroomUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [peopleTab, setPeopleTab] = useState<'conversations' | 'rooms' | 'all'>('rooms');
  const [rooms, setRooms] = useState<ChatRoomInfo[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomMessages, setRoomMessages] = useState<Record<string, ChatMessage[]>>({});
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [urlReady, setUrlReady] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [youtubeModalOpen, setYoutubeModalOpen] = useState(false);
  const [youtubeSearchQuery, setYoutubeSearchQuery] = useState('');
  const [youtubeUrlDraft, setYoutubeUrlDraft] = useState('');
  const [youtubePlayer, setYoutubePlayer] = useState<SharedYouTube | null>(null);
  const [youtubePlayerMinimized, setYoutubePlayerMinimized] = useState(false);
  const [youtubePos, setYoutubePos] = useState<{ x: number; y: number } | null>(null);
  const [youtubePreview, setYoutubePreview] = useState<SharedYouTube | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [birthdayOpen, setBirthdayOpen] = useState(false);
  const [roomCreateOpen, setRoomCreateOpen] = useState(false);
  const [roomNameDraft, setRoomNameDraft] = useState('');
  const [roomCreateError, setRoomCreateError] = useState('');
  const [roomIconDraft, setRoomIconDraft] = useState<RoomIconKey>('hash');
  const [roomPrivateDraft, setRoomPrivateDraft] = useState(false);
  const [roomPasswordDraft, setRoomPasswordDraft] = useState('');
  const [roomBannerTextDraft, setRoomBannerTextDraft] = useState('');
  const [roomBannerImageDraft, setRoomBannerImageDraft] = useState('');
  const [roomPassTarget, setRoomPassTarget] = useState<string | null>(null);
  const [roomPassDraft, setRoomPassDraft] = useState('');
  const [roomJoinError, setRoomJoinError] = useState('');
  const [roomJoinLoading, setRoomJoinLoading] = useState(false);
  const [roomSettingsOpen, setRoomSettingsOpen] = useState(false);
  const [roomSettingsSaving, setRoomSettingsSaving] = useState(false);
  const [roomSettingsError, setRoomSettingsError] = useState('');
  const [roomSettingsIconDraft, setRoomSettingsIconDraft] = useState<RoomIconKey>('hash');
  const [roomSettingsBannerTextDraft, setRoomSettingsBannerTextDraft] = useState('');
  const [roomSettingsBannerImageDraft, setRoomSettingsBannerImageDraft] = useState('');
  const [roomSettingsPasswordDraft, setRoomSettingsPasswordDraft] = useState('');
  const [roomSettingsMembersDraft, setRoomSettingsMembersDraft] = useState<string[]>([]);
  const [roomSettingsMemberSearch, setRoomSettingsMemberSearch] = useState('');
  const [staffAccessModalOpen, setStaffAccessModalOpen] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ReplyQuote | null>(null);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
  const [deleteChatTarget, setDeleteChatTarget] = useState<Contact | null>(null);
  const [deletingChat, setDeletingChat] = useState(false);
  const [notifPermission, setNotifPermission] = useState<'default' | 'granted' | 'denied' | 'unsupported'>(() =>
    typeof window === 'undefined' || !('Notification' in window) ? 'unsupported' : Notification.permission
  );
  const [notifPromptNote, setNotifPromptNote] = useState('');
  const [badgeDraft, setBadgeDraft] = useState('');
  const [viewedImage, setViewedImage] = useState<LiveMedia | null>(null);
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [profileTarget, setProfileTarget] = useState<string | null>(null);
  const [profileDetails, setProfileDetails] = useState<ProfileDetails | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileImageDraft, setProfileImageDraft] = useState('');
  const [usernameDraft, setUsernameDraft] = useState('');
  const [birthDateDraft, setBirthDateDraft] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const profileCloseTimerRef = useRef<number | null>(null);
  const [draft, setDraft] = useState('');
  const [socketStatus, setSocketStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'unconfigured'>('connecting');
  const [socketIssue, setSocketIssue] = useState('');
  const [contactsLoading, setContactsLoading] = useState(true);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [messageError, setMessageError] = useState('');
  const socketRef = useRef<WebSocket | null>(null);
  const socketStatusRef = useRef<'connecting' | 'connected' | 'disconnected' | 'unconfigured'>('connecting');
  const selectedIdRef = useRef<string | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const contactsRef = useRef<Contact[]>([]);
  const presenceClientIdRef = useRef('');
  const loadedConversationIds = useRef(new Set<string>());
  const loadedRoomIds = useRef(new Set<string>());
  const seenMessageIdsRef = useRef(new Set<string>());
  const messageListRef = useRef<HTMLDivElement>(null);
  const lastScrollKeyRef = useRef('');
  const stickToBottomRef = useRef(true);
  const lastListHeightRef = useRef(0);
  const keyboardScrollTimersRef = useRef<number[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const notifContainerRef = useRef<HTMLDivElement>(null);
  const notificationAudioRef = useRef<HTMLAudioElement | null>(null);
  const keepaliveAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const notifRequestedRef = useRef(false);
  const lastSoundAtRef = useRef(0);
  const youtubeCardRef = useRef<HTMLElement>(null);
  const youtubeIframeRef = useRef<HTMLIFrameElement>(null);
  const youtubeDragRef = useRef<{ startX: number; startY: number; originX: number; originY: number; width: number; height: number } | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const selectedContact = contacts.find(contact => contact.id === selectedId) || null;
  const selectedRoom = rooms.find(room => room.id === activeRoomId) || null;
  const youtubeDraftVideoId = youtubeVideoId(youtubeUrlDraft);
  const unreadContacts = useMemo(() => contacts
    .filter(contact => contact.unreadCount > 0 && contact.id !== selectedId)
    .sort((left, right) => right.unreadCount - left.unreadCount || (right.lastMessageAt || '').localeCompare(left.lastMessageAt || '') || left.username.localeCompare(right.username)),
  [contacts, selectedId]);
  const unreadTotal = unreadContacts.reduce((total, contact) => total + contact.unreadCount, 0);
  const visibleContacts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (peopleTab === 'all') {
      return query ? contacts.filter(contact => contact.username.toLowerCase().includes(query)) : contacts;
    }
    return contacts
      .filter(contact => (contact.lastMessage || messages[contact.id]?.length) && contact.username.toLowerCase().includes(query))
      .sort((left, right) => Number(onlineIds.has(right.id)) - Number(onlineIds.has(left.id)) || right.unreadCount - left.unreadCount || left.username.localeCompare(right.username));
  }, [contacts, messages, onlineIds, peopleTab, search]);
  const activeMessages = selectedRoom ? roomMessages[selectedRoom.id] || [] : selectedId ? messages[selectedId] || [] : [];
  const upcomingBirthdays = useMemo(() => contacts
    .filter(contact => contact.birthday)
    .map(contact => {
      const [month, day] = (contact.birthday as string).split('-').map(Number);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let next = new Date(today.getFullYear(), month - 1, day);
      if (next < today) next = new Date(today.getFullYear() + 1, month - 1, day);
      return { contact, next, days: Math.round((next.getTime() - today.getTime()) / 86_400_000) };
    })
    .sort((left, right) => left.days - right.days), [contacts]);

  const markConversationRead = (peerId: string) => {
    const realtime = socketRef.current;
    if (realtime instanceof WebSocket && realtime.readyState === WebSocket.OPEN) {
      realtime.send(JSON.stringify({ type: 'chat:read', userId: peerId }));
    }
  };

  const clearAllNotifications = () => {
    const targets = unreadContacts.map(contact => contact.id);
    setNotifOpen(false);
    if (!targets.length) return;
    const targetSet = new Set(targets);
    setContacts(current => current.map(contact => targetSet.has(contact.id) ? { ...contact, unreadCount: 0 } : contact));
    for (const peerId of targets) {
      markConversationRead(peerId);
      if (token) {
        void fetch(`/api/chat/conversations/${peerId}`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` }
        }).catch(() => {});
      }
    }
  };

  function removeLiveMedia(mediaId: string) {
    setMessages(current => Object.fromEntries(Object.entries(current).map(([peerId, items]) => [peerId, items.filter(item => item.id !== mediaId)])));
    setRoomMessages(current => Object.fromEntries(Object.entries(current).map(([roomId, items]) => [roomId, items.filter(item => item.id !== mediaId)])));
    setActiveAudioId(null);
    setViewedImage(current => current?.id === mediaId ? null : current);
  }

  useEffect(() => {
    const savedToken = localStorage.getItem('chatroom-token');
    if (!savedToken) {
      queueMicrotask(() => setSessionLoading(false));
      return;
    }
    fetch('/api/auth/session', { headers: { Authorization: `Bearer ${savedToken}` } })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || !data.user) throw new Error('Session expired');
        setToken(savedToken);
        setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem('chatroom-token');
        onSessionInvalid?.();
      })
      .finally(() => setSessionLoading(false));
  }, [onSessionInvalid]);

  const playNotificationSound = useCallback((senderName?: string, messagePreview?: string, tag?: string) => {
    const now = Date.now();
    if (now - lastSoundAtRef.current >= 450) {
      lastSoundAtRef.current = now;
      try {
        if (!notificationAudioRef.current) {
          const audio = new Audio('/notification.mp3');
          audio.volume = 0.72;
          notificationAudioRef.current = audio;
        }
        if (audioCtxRef.current?.state === 'suspended') {
          void audioCtxRef.current.resume().catch(() => {});
        }
        notificationAudioRef.current.currentTime = 0;
        void notificationAudioRef.current.play().catch(() => {
          const ctx = audioCtxRef.current;
          if (!ctx) return;
          try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.09);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.36);
          } catch { /* Ignore audio synth errors. */ }
        });
      } catch {
        // Ignore audio playback errors when blocked before user interaction.
      }
    }
    if (senderName && typeof document !== 'undefined' && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const title = `${senderName} · Goszip`;
        const options: NotificationOptions = {
          body: messagePreview || 'New personal message',
          icon: '/icon.svg',
          tag: tag || `msg-${senderName}`
        };
        if ('serviceWorker' in navigator) {
          void navigator.serviceWorker.getRegistration().then(registration => {
            if (registration) {
              return registration.showNotification(title, options);
            }
            const notice = new Notification(title, options);
            notice.onclick = () => {
              window.focus();
              notice.close();
            };
          }).catch(() => {});
        } else {
          const notice = new Notification(title, options);
          notice.onclick = () => {
            window.focus();
            notice.close();
          };
        }
      } catch {
        // Ignore OS notification errors where restricted.
      }
    }
  }, []);

  useEffect(() => {
    if (!user || !token) return;
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    let keepaliveUrl = '';
    const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const ensureKeepaliveAudio = (force = false) => {
      if (!force && !isCoarsePointer && !document.hidden) return;
      if (!keepaliveAudioRef.current) {
        // Ultra-low-amplitude 18Hz sub-audible WAV keeps mobile/background Chromium tabs active without pausing JS/sockets.
        const sampleRate = 8000;
        const sampleCount = 8000;
        const buffer = new ArrayBuffer(44 + sampleCount);
        const view = new DataView(buffer);
        const writeStr = (offset: number, str: string) => {
          for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
        };
        writeStr(0, 'RIFF');
        view.setUint32(4, 36 + sampleCount, true);
        writeStr(8, 'WAVE');
        writeStr(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate, true);
        view.setUint16(32, 1, true);
        view.setUint16(34, 8, true);
        writeStr(36, 'data');
        view.setUint32(40, sampleCount, true);
        for (let i = 0; i < sampleCount; i += 1) {
          view.setUint8(44 + i, 128 + Math.round(Math.sin((2 * Math.PI * 18 * i) / sampleRate) * 2));
        }
        keepaliveUrl = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
        const audio = new Audio(keepaliveUrl);
        audio.loop = true;
        audio.volume = 0.002;
        keepaliveAudioRef.current = audio;
      }
      if (keepaliveAudioRef.current.paused) {
        void keepaliveAudioRef.current.play().then(() => {
          if (!youtubePlayer && 'mediaSession' in navigator) {
            try {
              navigator.mediaSession.metadata = new MediaMetadata({
                title: 'Goszip',
                artist: 'Live Chat Active'
              });
              navigator.mediaSession.playbackState = 'playing';
            } catch { /* Ignore MediaSession errors. */ }
          }
        }).catch(() => {});
      }
    };
    const unlockBackgroundAudio = () => {
      try {
        if (!notificationAudioRef.current) {
          const audio = new Audio('/notification.mp3');
          audio.volume = 0.72;
          audio.preload = 'auto';
          notificationAudioRef.current = audio;
          audio.load();
        }
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx && !audioCtxRef.current) {
          audioCtxRef.current = new Ctx();
        }
        if (audioCtxRef.current?.state === 'suspended') {
          void audioCtxRef.current.resume().catch(() => {});
        }
        ensureKeepaliveAudio(isCoarsePointer);
        if (!notifRequestedRef.current && 'Notification' in window && Notification.permission === 'default') {
          notifRequestedRef.current = true;
          void Notification.requestPermission().then(next => setNotifPermission(next)).catch(() => {});
        }
      } catch {
        // Audio unlock will retry on next user gesture.
      }
    };
    const onVisibilityKeepalive = () => {
      if ('Notification' in window) setNotifPermission(Notification.permission);
      if (document.hidden || isCoarsePointer) {
        ensureKeepaliveAudio(true);
      } else if (keepaliveAudioRef.current && !keepaliveAudioRef.current.paused && !isCoarsePointer) {
        keepaliveAudioRef.current.pause();
      }
    };
    window.addEventListener('pointerup', unlockBackgroundAudio, { passive: true });
    window.addEventListener('keydown', unlockBackgroundAudio, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityKeepalive);
    return () => {
      window.removeEventListener('pointerup', unlockBackgroundAudio);
      window.removeEventListener('keydown', unlockBackgroundAudio);
      document.removeEventListener('visibilitychange', onVisibilityKeepalive);
      if (keepaliveAudioRef.current) {
        keepaliveAudioRef.current.pause();
        keepaliveAudioRef.current = null;
      }
      if (keepaliveUrl) URL.revokeObjectURL(keepaliveUrl);
    };
  }, [user, token, youtubePlayer]);

  useEffect(() => {
    socketStatusRef.current = socketStatus;
  }, [socketStatus]);

  useEffect(() => {
    contactsRef.current = contacts;
  }, [contacts]);

  const sendYoutubeCommand = useCallback((func: 'playVideo' | 'pauseVideo') => {
    const frameWindow = youtubeIframeRef.current?.contentWindow;
    if (!frameWindow) return;
    frameWindow.postMessage(JSON.stringify({ event: 'command', func, args: '' }), '*');
  }, []);

  const pinListToBottom = useCallback(() => {
    const list = messageListRef.current;
    if (!list || !stickToBottomRef.current) return;
    list.scrollTop = list.scrollHeight;
  }, []);

  const handleMessageListScroll = useCallback(() => {
    const list = messageListRef.current;
    if (!list) return;
    if (Math.abs(list.clientHeight - lastListHeightRef.current) > 2) {
      lastListHeightRef.current = list.clientHeight;
      if (stickToBottomRef.current) list.scrollTop = list.scrollHeight;
      return;
    }
    lastListHeightRef.current = list.clientHeight;
    stickToBottomRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < 140;
  }, []);

  const scheduleKeyboardBottomPin = useCallback(() => {
    if (!stickToBottomRef.current) return;
    keyboardScrollTimersRef.current.forEach(id => window.clearTimeout(id));
    keyboardScrollTimersRef.current = [40, 140, 280, 440].map(delay =>
      window.setTimeout(() => pinListToBottom(), delay)
    );
  }, [pinListToBottom]);

  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    let lastVvHeight = vv ? Math.round(vv.height) : window.innerHeight;
    const syncViewport = () => {
      const currentHeight = vv ? Math.round(vv.height) : window.innerHeight;
      if (vv) root.style.setProperty('--chat-vh', `${currentHeight}px`);
      if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
      if (stickToBottomRef.current) {
        window.requestAnimationFrame(() => pinListToBottom());
        if (currentHeight < lastVvHeight) {
          scheduleKeyboardBottomPin();
        }
      }
      lastVvHeight = currentHeight;
    };
    syncViewport();
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    return () => {
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      keyboardScrollTimersRef.current.forEach(id => window.clearTimeout(id));
      keyboardScrollTimersRef.current = [];
      root.style.removeProperty('--chat-vh');
    };
  }, [pinListToBottom, scheduleKeyboardBottomPin]);

  useEffect(() => {
    const list = messageListRef.current;
    if (!list) return;
    lastListHeightRef.current = list.clientHeight;
    const observer = new ResizeObserver(() => {
      const prevHeight = lastListHeightRef.current;
      const nextHeight = list.clientHeight;
      lastListHeightRef.current = nextHeight;
      if (stickToBottomRef.current || (nextHeight < prevHeight && list.scrollHeight - list.scrollTop - prevHeight < 160)) {
        stickToBottomRef.current = true;
        list.scrollTop = list.scrollHeight;
        window.requestAnimationFrame(() => pinListToBottom());
      }
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [selectedId, activeRoomId, historyLoading, pinListToBottom]);

  useEffect(() => {
    if (!youtubePlayer) return;
    let wakeLockSentinel: { release: () => Promise<void> } | null = null;
    const requestWakeLock = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } };
        if (nav.wakeLock && !wakeLockSentinel) {
          wakeLockSentinel = await nav.wakeLock.request('screen');
        }
      } catch {
        // Wake lock is optional and may not be supported in all browsers.
      }
    };
    void requestWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void requestWakeLock();
      } else {
        wakeLockSentinel = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (wakeLockSentinel) void wakeLockSentinel.release().catch(() => {});
    };
  }, [youtubePlayer]);

  useEffect(() => {
    if (!notifOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setNotifOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen]);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const drag = youtubeDragRef.current;
      if (!drag) return;
      const maxX = Math.max(8, window.innerWidth - drag.width - 8);
      const maxY = Math.max(8, window.innerHeight - drag.height - 8);
      setYoutubePos({
        x: Math.min(maxX, Math.max(8, drag.originX + (event.clientX - drag.startX))),
        y: Math.min(maxY, Math.max(8, drag.originY + (event.clientY - drag.startY)))
      });
    };
    const onPointerUp = () => {
      youtubeDragRef.current = null;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  useEffect(() => {
    if (!user || !token) return;
    let cancelled = false;
    let disposeRealtime: () => void = () => {};
    let syncingUsers = false;
    const applyUsersRoster = (usersList: Array<Omit<Contact, 'unreadCount' | 'lastMessage' | 'lastMessageAt'>>) => {
      setContacts(current => {
        const previousMap = new Map(current.map(contact => [contact.id, contact]));
        return sortUsersByRank(usersList.map(item => {
          const prev = previousMap.get(item.id);
          return {
            ...item,
            lastActive: prev?.lastActive && (!item.lastActive || prev.lastActive > item.lastActive) ? prev.lastActive : item.lastActive,
            unreadCount: prev?.unreadCount || 0,
            lastMessage: prev?.lastMessage,
            lastMessageAt: prev?.lastMessageAt
          };
        }));
      });
    };
    const syncUsersList = async () => {
      if (syncingUsers || cancelled) return;
      syncingUsers = true;
      try {
        const response = await fetch('/api/chat/users', { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled && data.success && Array.isArray(data.users)) {
          applyUsersRoster(data.users);
        }
      } catch {
        // Socket roster sync or next refresh will recover.
      } finally {
        syncingUsers = false;
      }
    };
    const handlePresence = (userIds: string[], roomOnlineCounts?: { roomId: string; onlineCount: number }[]) => {
      const nextIds = userIds.filter(id => id !== user.id);
      setOnlineIds(new Set(nextIds));
      if (roomOnlineCounts) {
        const counts = new Map(roomOnlineCounts.map(item => [item.roomId, item.onlineCount]));
        setRooms(current => current.map(room => ({ ...room, onlineCount: counts.get(room.id) ?? 0 })));
      }
      const knownIds = new Set(contactsRef.current.map(contact => contact.id));
      if (nextIds.some(id => !knownIds.has(id))) {
        void syncUsersList();
      }
    };
    const handleIncomingMessage = (message: ChatMessage) => {
      const peerId = message.senderId === user.id ? message.recipientId : message.senderId;
      const alreadySeen = seenMessageIdsRef.current.has(message.id);
      seenMessageIdsRef.current.add(message.id);
      const isCurrentThread = selectedIdRef.current === peerId;
      if (!alreadySeen && message.senderId !== user.id && !isCurrentThread) {
        playNotificationSound(message.senderUsername, message.text || 'Live media shared', peerId);
      }
      if (!contactsRef.current.some(contact => contact.id === peerId)) {
        void syncUsersList();
      }
      setMessages(current => {
        const existing = current[peerId] || [];
        return existing.some(item => item.id === message.id) ? current : { ...current, [peerId]: [...existing, message] };
      });
      setContacts(current => current.map(contact => {
        if (contact.id !== peerId) return contact;
        return {
          ...contact,
          lastMessage: message.text,
          lastMessageAt: message.sentAt,
          unreadCount: message.senderId === user.id || isCurrentThread ? 0 : (alreadySeen ? contact.unreadCount : contact.unreadCount + 1)
        };
      }));
      if (message.senderId !== user.id && isCurrentThread) {
        markConversationRead(peerId);
      }
    };
    const handleRoomMessage = (roomId: string, message: ChatMessage) => {
      setRoomMessages(current => {
        const existing = current[roomId] || [];
        return existing.some(item => item.id === message.id) ? current : { ...current, [roomId]: [...existing, { ...message, roomId }] };
      });
    };
    const handleUnread = (notice: { userId: string; unreadCount: number }) => {
      if (selectedIdRef.current === notice.userId) return;
      setContacts(current => current.map(contact => contact.id === notice.userId ? { ...contact, unreadCount: notice.unreadCount } : contact));
    };
    const syncThreadMessages = (existing: ChatMessage[], incoming: ChatMessage[], roomId?: string) => {
      const incomingIds = new Set(incoming.map(item => item.id));
      const volatileMedia = existing.filter(item => Boolean(item.media) && !incomingIds.has(item.id));
      const next = incoming.map(item => {
        seenMessageIdsRef.current.add(item.id);
        return roomId ? { ...item, roomId } : item;
      });
      return [...next, ...volatileMedia].sort((left, right) => new Date(left.sentAt).getTime() - new Date(right.sentAt).getTime());
    };
    let syncingThread = false;
    const syncActiveThread = async () => {
      if (syncingThread || cancelled) return;
      syncingThread = true;
      try {
        const peerId = selectedIdRef.current;
        const roomId = activeRoomIdRef.current;
        if (peerId) {
          const response = await fetch('/api/chat/conversations/' + peerId, { headers: { Authorization: 'Bearer ' + token } });
          const data = await response.json();
          if (!cancelled && data.success && Array.isArray(data.messages)) {
            setMessages(current => ({ ...current, [peerId]: syncThreadMessages(current[peerId] || [], data.messages) }));
            await fetch('/api/chat/conversations/' + peerId, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token } });
            setContacts(current => current.map(contact => contact.id === peerId ? { ...contact, unreadCount: 0 } : contact));
          }
        }
        if (roomId) {
          const response = await fetch(`/api/chat/rooms/${roomId}/messages`, { headers: { Authorization: `Bearer ${token}` } });
          const data = await response.json();
          if (!cancelled && data.success && Array.isArray(data.messages)) {
            setRoomMessages(current => ({ ...current, [roomId]: syncThreadMessages(current[roomId] || [], data.messages, roomId) }));
          }
        }
        const convResponse = await fetch('/api/chat/conversations', { headers: { Authorization: `Bearer ${token}` } });
        const convData = await convResponse.json();
        if (!cancelled && convData.success && Array.isArray(convData.conversations)) {
          const summaryMap = new Map<string, ConversationSummary>(
            convData.conversations.map((conversation: ConversationSummary) => [conversation.userId, conversation])
          );
          let latestUnreadNotice: { username: string; text: string; userId: string } | null = null;
          setContacts(current => current.map(contact => {
            const summary = summaryMap.get(contact.id);
            if (!summary) {
              if (!contact.lastMessage && !contact.unreadCount) return contact;
              return { ...contact, unreadCount: 0, lastMessage: undefined, lastMessageAt: undefined };
            }
            const nextUnread = selectedIdRef.current === contact.id ? 0 : summary.unreadCount;
            if (nextUnread > contact.unreadCount) {
              latestUnreadNotice = {
                username: contact.username,
                text: summary.lastMessage?.text || 'New personal message',
                userId: contact.id
              };
            }
            return {
              ...contact,
              unreadCount: nextUnread,
              lastMessage: summary.lastMessage?.text ?? contact.lastMessage,
              lastMessageAt: summary.lastMessage?.sentAt ?? contact.lastMessageAt
            };
          }));
          if (latestUnreadNotice) {
            const notice = latestUnreadNotice as { username: string; text: string; userId: string };
            playNotificationSound(notice.username, notice.text, notice.userId);
          }
        }
      } catch {
        // Next sync or socket poll will recover missed updates.
      } finally {
        syncingThread = false;
      }
    };

      const clearPresence = (event?: PageTransitionEvent) => {
        if (event?.persisted) return;
        void fetch('/api/chat/presence', { method: 'DELETE', keepalive: true, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId: presenceClientId }) });
      };
      let reconnectDelay = 1000;
      let reconnectTimer: number | undefined;
      let heartbeatTimer: number | undefined;
      let fallbackTick = 0;
      const endpoint = new URL('/api/chat/realtime', window.location.origin);
      endpoint.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

      const connect = () => {
        if (cancelled) return;
        if (socketRef.current && (socketRef.current.readyState === WebSocket.OPEN || socketRef.current.readyState === WebSocket.CONNECTING)) {
          return;
        }
        setSocketStatus('connecting');
        const socket = new WebSocket(endpoint);
        socketRef.current = socket;
        socket.onopen = () => socket.send(JSON.stringify({ type: 'auth', token }));
        socket.onmessage = event => {
          try {
            const message = JSON.parse(String(event.data));
            if (message.type === 'auth:ok') {
              setSocketStatus('connected');
              setSocketIssue('');
              reconnectDelay = 1000;
              void syncActiveThread();
              void refreshPresence();
              if (heartbeatTimer) window.clearInterval(heartbeatTimer);
              heartbeatTimer = window.setInterval(() => {
                if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'heartbeat' }));
              }, 15000);
            } else if (message.type === 'presence:list') {
              handlePresence(message.userIds || [], Array.isArray(message.roomOnlineCounts) ? message.roomOnlineCounts : undefined);
            } else if (message.type === 'users:sync') {
              if (Array.isArray(message.users)) applyUsersRoster(message.users);
            } else if (message.type === 'presence:update') {
              if (!message.online) {
                const lastActive = new Date().toISOString();
                setContacts(current => current.map(contact => contact.id === message.userId ? { ...contact, lastActive } : contact));
              }
              setOnlineIds(current => {
                const next = new Set(current);
                if (message.online && message.userId !== user.id) next.add(message.userId);
                else next.delete(message.userId);
                return next;
              });
              if (message.online && message.userId !== user.id && !contactsRef.current.some(contact => contact.id === message.userId)) {
                void syncUsersList();
              }
              void refreshPresence();
            } else if (message.type === 'chat:message') {
              handleIncomingMessage(message.message);
            } else if (message.type === 'room:message') {
              handleRoomMessage(message.roomId, message.message);
            } else if (message.type === 'chat:message:deleted') {
              const peerId = Array.isArray(message.peerIds) ? (message.peerIds as string[]).find(id => id !== user.id) : null;
              if (peerId) {
                setMessages(current => ({ ...current, [peerId]: (current[peerId] || []).filter(item => item.id !== message.messageId) }));
              }
            } else if (message.type === 'room:message:deleted') {
              setRoomMessages(current => ({ ...current, [message.roomId]: (current[message.roomId] || []).filter(item => item.id !== message.messageId) }));
            } else if (message.type === 'chat:cleared') {
              const peerId = Array.isArray(message.userIds) ? (message.userIds as string[]).find(id => id !== user.id) : null;
              if (peerId) {
                loadedConversationIds.current.delete(peerId);
                setMessages(current => {
                  const next = { ...current };
                  delete next[peerId];
                  return next;
                });
                setContacts(current => current.map(contact => contact.id === peerId ? { ...contact, unreadCount: 0, lastMessage: undefined, lastMessageAt: undefined } : contact));
              }
            } else if (message.type === 'rooms:cleared') {
              setRoomMessages({});
            } else if (message.type === 'media:live') {
              const mediaMessage: ChatMessage = { id: message.media.id, senderId: message.senderId, recipientId: message.recipientId || '', senderUsername: message.senderUsername, text: '', sentAt: message.sentAt, roomId: message.roomId || undefined, media: message.media };
              if (message.roomId) {
                setRoomMessages(current => ({ ...current, [message.roomId]: [...(current[message.roomId] || []).filter(item => item.id !== mediaMessage.id), mediaMessage] }));
              } else {
                const peerId = message.senderId === user.id ? message.recipientId : message.senderId;
                if (peerId) setMessages(current => ({ ...current, [peerId]: [...(current[peerId] || []).filter(item => item.id !== mediaMessage.id), mediaMessage] }));
              }
              if (mediaMessage.media?.kind === 'audio') window.setTimeout(() => removeLiveMedia(mediaMessage.id), 120_000);
            } else if (message.type === 'media:status' && !message.success) {
              setMessageError(message.error || 'Live media could not be delivered.');
              setMessages(current => Object.fromEntries(Object.entries(current).map(([peerId, items]) => [peerId, items.filter(item => item.id !== message.mediaId)])));
              setRoomMessages(current => Object.fromEntries(Object.entries(current).map(([roomId, items]) => [roomId, items.filter(item => item.id !== message.mediaId)])));
            } else if (message.type === 'chat:unread') {
              handleUnread(message);
            } else if (message.type === 'chat:error') {
              setSocketIssue(message.error || 'Realtime service error.');
            }
          } catch {
            setSocketIssue('Received an invalid realtime response.');
          }
        };
        socket.onerror = () => {
          setSocketStatus('disconnected');
          setSocketIssue('The Vercel WebSocket endpoint could not be reached.');
        };
        socket.onclose = event => {
          if (socketRef.current === socket) socketRef.current = null;
          if (heartbeatTimer) window.clearInterval(heartbeatTimer);
          setSocketStatus('disconnected');
          if (event.code === 4401) {
            setOnlineIds(new Set());
            setSocketIssue('Your session is invalid or expired. Sign out and sign in again.');
            return;
          }
          if (!cancelled) {
            const delay = reconnectDelay + Math.random() * 500;
            reconnectDelay = Math.min(reconnectDelay * 2, 10000);
            reconnectTimer = window.setTimeout(connect, delay);
          }
        };
      };

      const onResume = () => {
        if (document.visibilityState === 'hidden') return;
        reconnectDelay = 1000;
        if (reconnectTimer) {
          window.clearTimeout(reconnectTimer);
          reconnectTimer = undefined;
        }
        const activeSocket = socketRef.current;
        if (activeSocket?.readyState === WebSocket.OPEN) {
          activeSocket.send(JSON.stringify({ type: 'heartbeat' }));
        } else {
          connect();
        }
        void refreshPresence();
        void syncUsersList();
        void syncActiveThread();
      };
      const presenceClientId = crypto.randomUUID();
      presenceClientIdRef.current = presenceClientId;
      const refreshPresence = async () => {
        try {
          const response = await fetch('/api/chat/presence', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId: presenceClientId }) });
          if (!response.ok) return;
          const data = await response.json();
          if (Array.isArray(data.userIds)) handlePresence(data.userIds, Array.isArray(data.roomOnlineCounts) ? data.roomOnlineCounts : undefined);
        } catch { /* Socket and the next heartbeat can recover presence. */ }
      };
      void refreshPresence();
      const presenceTimer = window.setInterval(() => void refreshPresence(), 12000);
      const fallbackSyncTimer = window.setInterval(() => {
        fallbackTick += 1;
        if (socketStatusRef.current !== 'connected' || fallbackTick % 3 === 0) {
          void syncActiveThread();
        }
      }, 2500);
      let keepaliveWorker: Worker | null = null;
      let workerBlobUrl = '';
      try {
        workerBlobUrl = URL.createObjectURL(new Blob(['setInterval(() => postMessage(1), 8000);'], { type: 'application/javascript' }));
        keepaliveWorker = new Worker(workerBlobUrl);
        let workerTick = 0;
        keepaliveWorker.onmessage = () => {
          if (cancelled) return;
          workerTick += 1;
          const activeSocket = socketRef.current;
          if (activeSocket?.readyState === WebSocket.OPEN) {
            activeSocket.send(JSON.stringify({ type: 'heartbeat' }));
          } else {
            connect();
          }
          void syncActiveThread();
          if (workerTick % 2 === 0) void refreshPresence();
        };
      } catch {
        // Fallback timers remain active where Web Workers are blocked.
      }
      window.addEventListener('pagehide', clearPresence);
      window.addEventListener('pageshow', onResume);
      window.addEventListener('focus', onResume);
      window.addEventListener('online', onResume);
      document.addEventListener('visibilitychange', onResume);

      connect();
      disposeRealtime = () => {
        cancelled = true;
        if (reconnectTimer) window.clearTimeout(reconnectTimer);
        if (heartbeatTimer) window.clearInterval(heartbeatTimer);
        if (presenceTimer) window.clearInterval(presenceTimer);
        if (fallbackSyncTimer) window.clearInterval(fallbackSyncTimer);
        if (keepaliveWorker) keepaliveWorker.terminate();
        if (workerBlobUrl) URL.revokeObjectURL(workerBlobUrl);
        window.removeEventListener('pagehide', clearPresence);
        window.removeEventListener('pageshow', onResume);
        window.removeEventListener('focus', onResume);
        window.removeEventListener('online', onResume);
        document.removeEventListener('visibilitychange', onResume);
        clearPresence();
        const realtime = socketRef.current;
        if (realtime instanceof WebSocket) realtime.close();
      };
    Promise.all([
      fetch('/api/chat/users', { headers: { Authorization: `Bearer ${token}` } }).then(response => response.json()),
      fetch('/api/chat/conversations', { headers: { Authorization: `Bearer ${token}` } }).then(response => response.json()),
      fetch('/api/chat/rooms', { headers: { Authorization: `Bearer ${token}` } }).then(response => response.json())
    ])
      .then(async ([usersData, conversationsData, roomsData]: [
        { success: boolean; users: Array<Omit<Contact, 'unreadCount' | 'lastMessage'>> },
        { success: boolean; conversations: ConversationSummary[] },
        { success: boolean; rooms: ChatRoomInfo[] }
      ]) => {
        if (cancelled || !usersData.success) return;
        const summaries = new Map(conversationsData.conversations.map(conversation => [conversation.userId, conversation]));
        const nextContacts = sortUsersByRank(usersData.users.map((contact: Omit<Contact, 'unreadCount' | 'lastMessage'>) => {
          const summary = summaries.get(contact.id);
          return { ...contact, unreadCount: summary?.unreadCount || 0, lastMessage: summary?.lastMessage?.text, lastMessageAt: summary?.lastMessage?.sentAt };
        }));
        setContacts(nextContacts);
        if (roomsData.success) setRooms(roomsData.rooms);
        const lounge = roomsData.rooms?.find(room => room.isDefault);
        const initialParams = new URLSearchParams(window.location.search);
        const requestedTab = initialParams.get('tab');
        if (requestedTab === 'rooms' || requestedTab === 'conversations' || requestedTab === 'all') setPeopleTab(requestedTab);
        const linkedRoom = roomsData.rooms?.find(room => room.id === initialParams.get('room'));
        const linkedContact = nextContacts.find(contact => contact.id === initialParams.get('chat'));
        if (nextContacts.some(contact => contact.unreadCount > 0 && contact.id !== linkedContact?.id)) {
          playNotificationSound();
        }
        if (linkedRoom) {
          await openRoom(linkedRoom);
        } else if (linkedContact) {
          await openConversation(linkedContact);
        } else if (lounge && !selectedIdRef.current) {
          activeRoomIdRef.current = lounge.id;
          setActiveRoomId(lounge.id);
          try {
            const response = await fetch(`/api/chat/rooms/${lounge.id}/messages`, { headers: { Authorization: `Bearer ${token}` } });
            const data = await response.json();
            if (!cancelled && data.success) {
              loadedRoomIds.current.add(lounge.id);
              setRoomMessages(current => ({ ...current, [lounge.id]: data.messages }));
            }
          } catch { /* The room will recover on the next open. */ }
        }
        setUrlReady(true);
      })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) { setContactsLoading(false); setRoomsLoading(false); setUrlReady(true); } });

    return () => {
      cancelled = true;
      disposeRealtime();
      socketRef.current = null;
    };
  }, [token, user, playNotificationSound]);

  useEffect(() => {
    if (contactsLoading || roomsLoading || historyLoading) return;
    const list = messageListRef.current;
    if (!list) return;
    const chatKey = `${selectedId || ''}:${activeRoomId || ''}`;
    const switchedChat = lastScrollKeyRef.current !== chatKey;
    if (switchedChat) stickToBottomRef.current = true;
    lastScrollKeyRef.current = chatKey;
    let innerFrame = 0;
    const outerFrame = window.requestAnimationFrame(() => {
      list.scrollTo({
        top: list.scrollHeight,
        behavior: switchedChat ? 'auto' : 'smooth'
      });
      innerFrame = window.requestAnimationFrame(() => {
        if (switchedChat) list.scrollTop = list.scrollHeight;
      });
    });
    return () => {
      window.cancelAnimationFrame(outerFrame);
      if (innerFrame) window.cancelAnimationFrame(innerFrame);
    };
  }, [activeMessages.length, selectedId, activeRoomId, historyLoading, contactsLoading, roomsLoading]);

  const onAuthenticated = (nextToken: string, nextUser: ChatroomUser) => {
    setLogoutConfirmOpen(false);
    setUrlReady(false);
    loadedConversationIds.current.clear();
    loadedRoomIds.current.clear();
    localStorage.setItem('chatroom-token', nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setContactsLoading(true);
    setRoomsLoading(true);
  };

  const logout = () => {
    setLogoutConfirmOpen(false);
    setNotifOpen(false);
    setYoutubePlayer(null);
    setYoutubePos(null);
    if (token && presenceClientIdRef.current) {
      void fetch('/api/chat/presence', {
        method: 'DELETE',
        keepalive: true,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: presenceClientIdRef.current })
      });
    }
    const realtime = socketRef.current;
    if (realtime instanceof WebSocket) realtime.close();
    socketRef.current = null;
    localStorage.removeItem('chatroom-token');
    setUrlReady(false);
    loadedConversationIds.current.clear();
    loadedRoomIds.current.clear();
    seenMessageIdsRef.current.clear();
    const url = new URL(window.location.href);
    url.searchParams.delete('chat');
    url.searchParams.delete('room');
    url.searchParams.delete('tab');
    url.hash = '';
    window.history.replaceState(window.history.state, '', url);
    setToken(null);
    setUser(null);
    setContacts([]);
    setOnlineIds(new Set());
    setMessages({});
    setSelectedId(null);
    setActiveRoomId(null);
    selectedIdRef.current = null;
    activeRoomIdRef.current = null;
  };

  async function openRoom(room: ChatRoomInfo) {
    let activeRoom = room;
    if (!activeRoom.joined) {
      if (activeRoom.isStaff) {
        if (user?.role !== 'admin') {
          setStaffAccessModalOpen(true);
          return;
        }
      } else if (activeRoom.requiresPassword) {
        setRoomPassTarget(activeRoom.id);
        setRoomPassDraft('');
        setRoomJoinError('');
        return;
      }
      const join = await fetch(`/api/chat/rooms/${activeRoom.id}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: '' }) });
      const result = await join.json();
      if (!join.ok) { setMessageError(result.error || 'Unable to join this room.'); return; }
      activeRoom = { ...activeRoom, joined: true, memberCount: activeRoom.memberCount + (activeRoom.visibility === 'public' ? 1 : 0), onlineCount: activeRoom.onlineCount + 1 };
      setRooms(current => current.map(item => item.id === activeRoom.id ? activeRoom : item));
    }
    setSelectedId(null); selectedIdRef.current = null; activeRoomIdRef.current = activeRoom.id; setActiveRoomId(activeRoom.id); setSidebarOpen(false); setMessageError(''); setReplyTarget(null); setSelectedMessageId(null);
    if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'room:join', roomId: activeRoom.id }));
    if (loadedRoomIds.current.has(activeRoom.id)) { setHistoryLoading(false); return; }
    setHistoryLoading(true);
    try {
      const response = await fetch(`/api/chat/rooms/${activeRoom.id}/messages`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load room history.');
      loadedRoomIds.current.add(activeRoom.id);
      setRoomMessages(current => ({ ...current, [activeRoom.id]: data.messages }));
    } catch (error) { setMessageError(error instanceof Error ? error.message : 'Unable to load room history.'); }
    finally { setHistoryLoading(false); }
  }

  const joinPrivateRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!roomPassTarget) return;
    setRoomJoinLoading(true); setRoomJoinError('');
    try {
      const response = await fetch(`/api/chat/rooms/${roomPassTarget}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: roomPassDraft }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to enter this room.');
      const room = rooms.find(item => item.id === roomPassTarget);
      if (!room) throw new Error('Room no longer exists.');
      const joined = { ...room, joined: true, memberCount: room.memberCount, onlineCount: room.onlineCount + 1 };
      setRooms(current => current.map(item => item.id === room.id ? joined : item));
      setRoomPassTarget(null); setRoomPassDraft('');
      await openRoom(joined);
    } catch (error) { setRoomJoinError(error instanceof Error ? error.message : 'Unable to enter this room.'); }
    finally { setRoomJoinLoading(false); }
  };

  const createRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRoomCreateError('');
    try {
      const response = await fetch('/api/chat/rooms', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: roomNameDraft, icon: roomIconDraft, visibility: roomPrivateDraft ? 'private' : 'public', password: roomPasswordDraft, bannerText: roomBannerTextDraft, bannerImageUrl: roomBannerImageDraft }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to create room.');
      setRooms(current => [...current, data.room]); setRoomCreateOpen(false); setRoomNameDraft(''); setRoomIconDraft('hash'); setRoomPrivateDraft(false); setRoomPasswordDraft(''); setRoomBannerTextDraft(''); setRoomBannerImageDraft(''); void openRoom(data.room);
    } catch (error) { setRoomCreateError(error instanceof Error ? error.message : 'Unable to create room.'); }
  };

  const openRoomSettings = (room: ChatRoomInfo) => {
    setRoomSettingsIconDraft(room.icon); setRoomSettingsBannerTextDraft(room.bannerText); setRoomSettingsBannerImageDraft(room.bannerImageUrl); setRoomSettingsPasswordDraft(''); setRoomSettingsMembersDraft(room.staffMemberIds || []); setRoomSettingsMemberSearch(''); setRoomSettingsError(''); setRoomSettingsOpen(true);
  };

  const saveRoomSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!selectedRoom) return;
    setRoomSettingsSaving(true); setRoomSettingsError('');
    try {
      const payload: Record<string, unknown> = {
        icon: roomSettingsIconDraft,
        bannerText: roomSettingsBannerTextDraft,
        bannerImageUrl: roomSettingsBannerImageDraft
      };
      if (selectedRoom.isStaff) {
        payload.memberIds = roomSettingsMembersDraft;
      } else if (selectedRoom.visibility === 'private' && roomSettingsPasswordDraft.trim()) {
        payload.password = roomSettingsPasswordDraft;
      }
      const response = await fetch(`/api/chat/rooms/${selectedRoom.id}`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Unable to save room settings.');
      setRooms(current => current.map(room => room.id === selectedRoom.id ? { ...room, ...data.room, onlineCount: room.onlineCount } : room)); setRoomSettingsPasswordDraft(''); setRoomSettingsOpen(false);
    } catch (error) { setRoomSettingsError(error instanceof Error ? error.message : 'Unable to save room settings.'); }
    finally { setRoomSettingsSaving(false); }
  };

  const deleteRoom = async (room: ChatRoomInfo) => {
    if (!window.confirm(`Delete the #${room.name} room? Its messages will expire on the normal seven-day schedule.`)) return;
    const response = await fetch(`/api/chat/rooms/${room.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json();
    if (!response.ok) { setMessageError(data.error || 'Unable to delete room.'); return; }
    setRooms(current => current.filter(item => item.id !== room.id));
    if (activeRoomId === room.id) { activeRoomIdRef.current = null; setActiveRoomId(null); setRoomMessages(current => { const next = { ...current }; delete next[room.id]; return next; }); }
  };

  const closeProfileModal = useCallback(() => {
    if (profileCloseTimerRef.current) {
      window.clearTimeout(profileCloseTimerRef.current);
      profileCloseTimerRef.current = null;
    }
    setProfileSaved(false);
    setProfileTarget(null);
  }, []);

  const openProfile = async (userId: string) => {
    if (profileCloseTimerRef.current) {
      window.clearTimeout(profileCloseTimerRef.current);
      profileCloseTimerRef.current = null;
    }
    setProfileSaved(false);
    setNotifPromptNote('');
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPermission(Notification.permission);
    }
    setProfileTarget(userId);
    setProfileDetails(null);
    setProfileError('');
    setProfileLoading(true);
    const ownProfile = userId === user?.id;
    const endpoint = ownProfile
      ? '/api/profile'
      : user?.role === 'admin'
        ? '/api/admin/users/' + userId
        : '/api/users/' + userId;
    try {
      const response = await fetch(endpoint, { headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to load profile.');
      const details = (data.profile || data.user) as ProfileDetails;
      setProfileDetails(details);
      setProfileImageDraft(details.profileImage || '');
      setUsernameDraft(details.username || '');
      setBirthDateDraft(details.dateOfBirth || '');
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to load profile.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePushNotificationsClick = async () => {
    setNotifPromptNote('');
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      setNotifPromptNote('Push notifications are not supported in this browser.');
      return;
    }
    if (Notification.permission === 'granted') {
      setNotifPermission('granted');
      try {
        const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
        if (reg) await reg.showNotification('Goszip', { body: 'Push notifications are enabled.', icon: '/icon.svg', tag: 'goszip-test' });
        else new Notification('Goszip', { body: 'Push notifications are enabled.', icon: '/icon.svg', tag: 'goszip-test' });
      } catch { /* Ignore display failure. */ }
      return;
    }
    try {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
      const next = await Notification.requestPermission();
      setNotifPermission(next);
      if (next === 'granted') {
        setNotifPromptNote('');
      } else if (next === 'denied') {
        setNotifPromptNote('Notifications are blocked in browser settings. Open site settings from the address bar icon to allow them.');
      }
    } catch {
      setNotifPromptNote('Unable to request notification permission.');
    }
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (profileSaving || profileSaved) return;
    setProfileSaving(true);
    setProfileSaved(false);
    setProfileError('');
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameDraft.trim(), profileImage: profileImageDraft.trim(), dateOfBirth: birthDateDraft || null })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to save profile.');
      setProfileDetails(data.profile);
      setUser(current => current ? { ...current, ...data.profile } : current);
      setContacts(current => current.map(contact => contact.id === data.profile.id ? { ...contact, username: data.profile.username, profileImage: data.profile.profileImage } : contact));
      setProfileSaved(true);
      profileCloseTimerRef.current = window.setTimeout(() => {
        profileCloseTimerRef.current = null;
        setProfileSaved(false);
        setProfileTarget(null);
      }, 650);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const updateMemberBadge = async (badge: string, grant: boolean) => {
    if (!profileDetails || !profileTarget || profileTarget === user?.id || !MEMBER_BADGES.includes(badge as MemberBadge)) return;
    const badges = grant ? [badge] : [];
    const response = await fetch('/api/admin/users/' + profileTarget, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ badges }) });
    const data = await response.json();
    if (!response.ok) { setProfileError(data.error || 'Unable to update member badges.'); return; }
    setProfileDetails(current => current ? { ...current, badges: data.user.badges } : current);
    setContacts(current => sortUsersByRank(current.map(contact => contact.id === profileTarget ? { ...contact, badges: data.user.badges } : contact)));
    setBadgeDraft('');
  };

  async function openConversation(contact: Contact) {
    const hadUnread = contact.unreadCount > 0;
    selectedIdRef.current = contact.id;
    activeRoomIdRef.current = null;
    setSelectedId(contact.id);
    setActiveRoomId(null);
    setSidebarOpen(false);
    setDraft('');
    setReplyTarget(null);
    setSelectedMessageId(null);
    setMessageError('');
    setHistoryLoading(!loadedConversationIds.current.has(contact.id));
    setContacts(current => current.map(item => item.id === contact.id ? { ...item, unreadCount: 0 } : item));
    markConversationRead(contact.id);

    if (loadedConversationIds.current.has(contact.id)) {
      setHistoryLoading(false);
      if (hadUnread) void fetch(`/api/chat/conversations/${contact.id}`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
      return;
    }

    try {
      const response = await fetch(`/api/chat/conversations/${contact.id}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to load messages.');
      loadedConversationIds.current.add(contact.id);
      setMessages(current => ({ ...current, [contact.id]: data.messages }));
      if (hadUnread) await fetch(`/api/chat/conversations/${contact.id}`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to load messages.');
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    if (!urlReady) return;
    const url = new URL(window.location.href);
    url.searchParams.set('tab', peopleTab);
    url.hash = '';
    if (selectedId) {
      url.searchParams.set('chat', selectedId);
      url.searchParams.delete('room');
    } else if (activeRoomId || roomPassTarget) {
      url.searchParams.set('room', activeRoomId || roomPassTarget!);
      url.searchParams.delete('chat');
    } else {
      url.searchParams.delete('chat');
      url.searchParams.delete('room');
    }
    window.history.replaceState(window.history.state, '', url);
  }, [urlReady, peopleTab, selectedId, activeRoomId, roomPassTarget]);

  const tagUserInComposer = (username: string) => {
    const clean = username.trim();
    if (!clean) return;
    setDraft(current => {
      const prefix = current && !/\s$/.test(current) ? `${current} ` : current;
      return `${prefix}@${clean} `.slice(0, 2000);
    });
    window.requestAnimationFrame(() => {
      const input = composerRef.current;
      if (!input) return;
      input.focus({ preventScroll: true });
      input.style.height = '38px';
      input.style.height = `${Math.min(input.scrollHeight, 128)}px`;
    });
  };

  const renderMessageText = (text: string) => {
    const parts = text.split(/(@[A-Za-z0-9_]{3,24}\b)/g);
    if (parts.length === 1) return text;
    return parts.map((part, index) => {
      if (!part.startsWith('@')) return <span key={index}>{part}</span>;
      const handle = part.slice(1).toLowerCase();
      const isMe = user?.username.toLowerCase() === handle;
      const matched = contacts.find(contact => contact.username.toLowerCase() === handle);
      if (!isMe && !matched) return <span key={index}>{part}</span>;
      return (
        <button
          key={index}
          type="button"
          onClick={() => { if (matched) void openProfile(matched.id); }}
          className={`mention-tag ${isMe ? 'mention-tag-self' : ''} ${matched ? 'cursor-pointer hover:brightness-110' : 'cursor-default'}`}
        >
          {part}
        </button>
      );
    });
  };

  const deleteMessageItem = async (message: ChatMessage) => {
    if ((!selectedRoom && !selectedContact) || deletingMessageId) return;
    setDeletingMessageId(message.id);
    setMessageError('');
    try {
      const endpoint = selectedRoom
        ? `/api/chat/rooms/${selectedRoom.id}/messages?messageId=${encodeURIComponent(message.id)}`
        : `/api/chat/conversations/${selectedContact!.id}?messageId=${encodeURIComponent(message.id)}`;
      const response = await fetch(endpoint, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to delete message.');
      if (selectedRoom) {
        setRoomMessages(current => ({
          ...current,
          [selectedRoom.id]: (current[selectedRoom.id] || []).filter(item => item.id !== message.id)
        }));
      } else if (selectedContact) {
        setMessages(current => ({
          ...current,
          [selectedContact.id]: (current[selectedContact.id] || []).filter(item => item.id !== message.id)
        }));
      }
      if (replyTarget?.id === message.id) setReplyTarget(null);
      if (selectedMessageId === message.id) setSelectedMessageId(null);
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to delete message.');
    } finally {
      setDeletingMessageId(null);
    }
  };

  const confirmDeleteConversation = async () => {
    if (!deleteChatTarget || deletingChat) return;
    const targetId = deleteChatTarget.id;
    setDeletingChat(true);
    setMessageError('');
    try {
      const response = await fetch(`/api/chat/conversations/${targetId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to delete conversation.');
      loadedConversationIds.current.delete(targetId);
      setMessages(current => {
        const next = { ...current };
        delete next[targetId];
        return next;
      });
      setContacts(current => current.map(contact => contact.id === targetId ? { ...contact, unreadCount: 0, lastMessage: undefined, lastMessageAt: undefined } : contact));
      if (selectedIdRef.current === targetId) {
        selectedIdRef.current = null;
        setSelectedId(null);
        setReplyTarget(null);
      }
      setDeleteChatTarget(null);
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to delete conversation.');
    } finally {
      setDeletingChat(false);
    }
  };

  const sendMessageText = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || (!selectedContact && !selectedRoom)) return;
    const activeReply = replyTarget;
    stickToBottomRef.current = true;
    setMessageError('');
    setDraft('');
    setReplyTarget(null);
    if (composerRef.current) {
      composerRef.current.style.height = '38px';
      composerRef.current.focus({ preventScroll: true });
    }
    try {
      const endpoint = selectedRoom ? `/api/chat/rooms/${selectedRoom.id}/messages` : '/api/chat/conversations/' + selectedContact!.id;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, ...(activeReply ? { replyTo: activeReply } : {}) })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Message could not be sent.');
      const savedMessage = data.message as ChatMessage;
      seenMessageIdsRef.current.add(savedMessage.id);
      if (selectedRoom) setRoomMessages(current => ({ ...current, [selectedRoom.id]: [...(current[selectedRoom.id] || []), { ...savedMessage, roomId: selectedRoom.id }] }));
      else {
        setMessages(current => {
          const existing = current[selectedContact!.id] || [];
          return existing.some(message => message.id === savedMessage.id) ? current : { ...current, [selectedContact!.id]: [...existing, savedMessage] };
        });
        setContacts(current => current.map(contact => contact.id === selectedContact!.id ? { ...contact, lastMessage: savedMessage.text, lastMessageAt: savedMessage.sentAt } : contact));
      }
    } catch (error) {
      setDraft(current => current || rawText);
      setMessageError(error instanceof Error ? error.message : 'Message could not be sent.');
    }
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await sendMessageText(draft);
  };

  const playYoutube = (video: SharedYouTube) => {
    setYoutubePlayer(video);
    setYoutubePlayerMinimized(false);
    setYoutubePreview(null);
    setYoutubeModalOpen(false);
    setShareMenuOpen(false);
  };

  const startYoutubeDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    const card = youtubeCardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    youtubeDragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height
    };
  };

  const shareYoutubeVideo = async (videoId: string) => {
    if (!videoId) return;
    const url = `https://youtu.be/${videoId}`;
    await sendMessageText(url);
    setYoutubeModalOpen(false);
    setYoutubePreview(null);
    setShareMenuOpen(false);
    setYoutubeUrlDraft('');
    setYoutubeSearchQuery('');
  };

  const shareYoutubeLink = async () => {
    const videoId = youtubeVideoId(youtubeUrlDraft);
    if (videoId) await shareYoutubeVideo(videoId);
  };

  const handleComposerKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessageText(draft);
    }
  };

  const sendLiveMedia = (file: File | undefined) => {
    if (!file) return;
    const socket = socketRef.current;
    const allowed = file.type.startsWith('image/')
      ? ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)
      : ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/x-wav'].includes(file.type);
    if (!allowed) { setMessageError('Choose a JPG, PNG, WebP, GIF, or supported audio file.'); return; }
    if (file.size > 1_048_576) { setMessageError('Live media must be smaller than 1 MB. Nothing was uploaded.'); return; }
    if (!socket || socket.readyState !== WebSocket.OPEN || (!selectedRoom && !selectedContact)) { setMessageError('Connect to a chat before sharing live media.'); return; }
    setMessageError('');
    const reader = new FileReader();
    reader.onerror = () => setMessageError('This file could not be read.');
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const payload = dataUrl.split(',')[1];
      if (!payload) { setMessageError('This file could not be prepared.'); return; }
      const mediaId = crypto.randomUUID();
      const media: LiveMedia = { id: mediaId, kind: file.type.startsWith('image/') ? 'image' : 'audio', mimeType: file.type, name: file.name.slice(0, 80), payload };
      const saved: ChatMessage = { id: mediaId, senderId: user!.id, recipientId: selectedContact?.id || '', senderUsername: user!.username, text: '', sentAt: new Date().toISOString(), roomId: selectedRoom?.id, media };
      if (selectedRoom) setRoomMessages(current => ({ ...current, [selectedRoom.id]: [...(current[selectedRoom.id] || []), saved] }));
      else setMessages(current => ({ ...current, [selectedContact!.id]: [...(current[selectedContact!.id] || []), saved] }));
      if (media.kind === 'audio') window.setTimeout(() => removeLiveMedia(mediaId), 120_000);
      socket.send(JSON.stringify({ type: 'media:live', mediaId, mimeType: media.mimeType, name: media.name, payload, roomId: selectedRoom?.id || null, recipientId: selectedContact?.id || null }));
    };
    reader.readAsDataURL(file);
  };

  if (sessionLoading) return <InitialLoader label="Opening your space" />;
  if (!user || !token) return <AuthPanel onAuthenticated={onAuthenticated} />;
  if (contactsLoading || roomsLoading) return <InitialLoader />;

  return (
    <main className="chat-shell relative flex h-[100dvh] overflow-hidden bg-[#090b0e] text-[#eee9e2]">
      {sidebarOpen && <button className="fixed inset-0 z-30 cursor-default bg-black/60 backdrop-blur-[2px] md:hidden" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)} />}
      <aside className={`chat-sidebar fixed inset-y-0 left-0 z-40 flex w-[min(88vw,360px)] shrink-0 flex-col border-r border-white/[0.08] bg-[#0f1216] shadow-[24px_0_80px_rgba(0,0,0,.45)] transition-transform duration-300 md:relative md:translate-x-0 md:shadow-none ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {sidebarOpen && <button type="button" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar" title="Close sidebar" className="absolute -right-4 bottom-[58px] z-50 grid h-9 w-9 place-items-center rounded-xl border border-white/[0.12] bg-[#20252b] text-[#c8c1b8] shadow-lg transition-colors hover:bg-[#30363e] hover:text-white md:hidden"><span aria-hidden="true" className="-mt-0.5 text-2xl font-light leading-none">‹</span></button>}
        <div className="shrink-0 px-4 pb-3 pt-5">
          <label className="relative block">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77736d]" />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search people" className="h-11 w-full rounded-xl border border-white/[0.06] bg-[#171b20] pl-10 pr-4 text-sm outline-none transition-colors placeholder:text-[#77736d] focus:border-orange-400/50" />
          </label>
        </div>

        <nav aria-label="Chat sections" className="chat-section-tabs mx-3 mb-3 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-[#111519] p-1">
          {([
            { id: 'rooms', label: 'Rooms', count: rooms.length, title: 'Chat rooms' },
            { id: 'conversations', label: 'Chats', count: contacts.filter(contact => Boolean(contact.lastMessage || messages[contact.id]?.length)).length, title: 'Conversations' },
            { id: 'all', label: 'All users', count: contacts.length, title: 'All users' }
          ] as const).map(tab => (
            <button key={tab.id} type="button" onClick={() => setPeopleTab(tab.id)} aria-pressed={peopleTab === tab.id} title={tab.title}
              className={"flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-[10px] font-semibold transition-colors sm:text-[11px] " + (peopleTab === tab.id ? "bg-[#2a2119] text-[#f1b46a] shadow-sm" : "text-[#8b867f] hover:bg-white/[0.04] hover:text-[#d3cdc4]")}>
              <span className="truncate">{tab.label}</span>
              <span className={"shrink-0 text-[9px] tabular-nums " + (peopleTab === tab.id ? "text-[#d5a15e]" : "text-[#625e58]")}>{tab.count}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center justify-between px-5 pb-2 pt-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#79756f]">{peopleTab === 'rooms' ? 'Chat rooms' : 'People'}</span>
          <span className="text-[10px] tabular-nums text-[#79756f]">{onlineIds.size}</span>
        </div>

        {peopleTab === 'rooms' ? <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {rooms.map(room => <div key={room.id} className={`mb-1 flex items-center rounded-xl transition-colors ${activeRoomId === room.id ? 'bg-[#2a2119]' : 'hover:bg-white/[0.035]'}`}><button onClick={() => void openRoom(room)} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-[#e7ae6b]"><RoomGlyph icon={room.icon} className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 truncate text-sm font-medium">{room.name}{(room.visibility === 'private' || room.requiresPassword) && <LockKeyhole className="h-3 w-3 shrink-0 text-[#a88b69]" />}</span><span className="mt-0.5 block truncate text-[10px] text-[#817c75]">{room.onlineCount} online{!room.isDefault && room.description ? ` · ${room.description}` : ''}</span></span></button>{user.role === 'admin' && !room.isDefault && !room.isStaff && <button type="button" onClick={() => void deleteRoom(room)} className="mr-1 rounded-lg p-2 text-[#716b65] transition-colors hover:bg-rose-400/[.08] hover:text-rose-300" title={`Delete ${room.name}`} aria-label={`Delete ${room.name}`}><Trash2 className="h-3.5 w-3.5" /></button>}</div>)}
          {user.role === 'admin' && <button onClick={() => setRoomCreateOpen(true)} className="mx-2 mt-2 w-[calc(100%-1rem)] rounded-xl border border-dashed border-white/[0.12] py-2.5 text-xs text-[#c9a276] hover:border-amber-300/30 hover:bg-amber-300/[0.04]">+ Create a room</button>}
        </div> : <>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
          {contactsLoading ? (
            <div className="flex justify-center py-10"><LoaderCircle className="h-5 w-5 animate-spin text-[#8b8177]" /></div>
          ) : visibleContacts.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-[#827d76]"><UserRound className="h-5 w-5" /></div>
              <p className="text-xs font-medium text-[#c5bfb7]">
                {socketStatus === 'unconfigured'
                  ? 'Realtime is not configured'
                  : socketStatus === 'disconnected'
                    ? 'Realtime service is offline'
                    : peopleTab === 'conversations'
                      ? 'No conversations yet. Choose All users to start a chat.'
                      : 'No other users are registered yet.'}
              </p>
              <p className="mt-1 text-[11px] leading-5 text-[#77736d]">
                {socketStatus === 'unconfigured'
                  ? 'Enable Fluid Compute and confirm MONGODB_URI and JWT_SECRET are set in Vercel.'
                  : socketStatus === 'disconnected'
                    ? socketIssue || 'Check that Fluid Compute and the realtime route are enabled.'
                    : peopleTab === 'all'
                      ? 'Registered users will appear here.'
                      : 'Your list will update when you start or receive a conversation.'}
              </p>
            </div>
          ) : visibleContacts.map(contact => {
            const active = selectedId === contact.id;
            return (
              <div key={contact.id} data-active={active} className="user-list-card group mb-1 flex min-h-[44px] items-center gap-2.5 rounded-xl px-2.5 py-1.5 transition-colors">
                <button type="button" onClick={() => void openProfile(contact.id)} className="relative inline-flex shrink-0 items-center justify-center rounded-full" aria-label={`View ${contact.username}'s profile`}>
                  <UserAvatar username={contact.username} src={contact.profileImage} size="sm" />
                  <span className={"absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0f1216] " + (onlineIds.has(contact.id) ? "bg-emerald-400" : "bg-[#77736d]")} />
                </button>
                <button onClick={() => openConversation(contact)} className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
                    <MemberBadges badges={contact.badges} role={contact.role} size="xs" />
                    <span className="min-w-0 truncate text-[13px] font-medium leading-tight text-[#e7e1d9]">{contact.username}</span>
                  </span>
                  {contact.unreadCount > 0 && <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-bold text-[#25170c]" aria-label={contact.unreadCount + ' unread messages'}>{contact.unreadCount}</span>}
                </button>
                {peopleTab === 'conversations' && (
                  <button
                    type="button"
                    onClick={event => { event.stopPropagation(); setDeleteChatTarget(contact); }}
                    aria-label={`Delete chat with ${contact.username}`}
                    title={`Delete chat with ${contact.username}`}
                    className="shrink-0 rounded-lg p-1.5 text-[#7c766e] opacity-75 transition-colors hover:bg-rose-400/[.1] hover:text-rose-300 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div></>}

        <footer className="relative flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.07] px-3 py-2">
          <button type="button" onClick={() => void openProfile(user.id)} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-0.5 text-left transition-opacity hover:opacity-80" aria-label="View your profile">
            <UserAvatar username={user.username} src={user.profileImage} size="sm" />
            <span className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
              <MemberBadges badges={user.badges} role={user.role} size="xs" />
              <span className="min-w-0 truncate text-[13px] font-semibold leading-tight text-[#d3cdc4]">{user.username}</span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-0.5">
            <button type="button" onClick={() => void openProfile(user.id)} aria-label="Edit profile" title="Edit profile" className="rounded-lg p-1.5 text-[#8b867f] transition-colors hover:bg-white/[0.05] hover:text-[#f1ae62]">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <div className="relative">
              <button type="button" onClick={() => setThemeMenuOpen(open => !open)} aria-label="Choose theme" aria-expanded={themeMenuOpen} title="Choose theme" className="theme-toggle rounded-lg p-1.5 text-[#8b867f] transition-colors hover:bg-white/[0.05] hover:text-[#f1ae62]">
                {theme === 'system' ? <Monitor className="theme-toggle-icon h-3.5 w-3.5" /> : theme === 'light' ? <Sun className="theme-toggle-icon h-3.5 w-3.5" /> : <Moon className="theme-toggle-icon h-3.5 w-3.5" />}
              </button>
              {themeMenuOpen && <div role="menu" aria-label="Theme" className="theme-menu absolute bottom-12 right-0 z-40 w-44 space-y-1.5 rounded-2xl border border-white/[0.12] bg-[#15181d]/90 p-2.5 shadow-2xl backdrop-blur-2xl">
                {([['light', Sun, 'Light'], ['dark', Moon, 'Dark'], ['system', Monitor, 'System']] as const).map(([value, Icon, label]) => <button key={value} type="button" role="menuitemradio" aria-checked={theme === value} onClick={() => { setTheme(value); setThemeMenuOpen(false); }} className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${theme === value ? 'bg-amber-300/[0.12] text-[#efbd83]' : 'text-[#c2bcb4] hover:bg-white/[0.06]'}`}><Icon className="h-3.5 w-3.5" />{label}{theme === value && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-amber-300" />}</button>)}
              </div>}
            </div>
            {user.role === 'admin' && <Link href="/admin" title="Owner panel" className="rounded-lg p-1.5 text-[#8b867f] transition-colors hover:bg-white/[0.05] hover:text-[#f1ae62]"><Shield className="h-3.5 w-3.5" /></Link>}
            <button onClick={() => setLogoutConfirmOpen(true)} aria-label="Log out" title="Log out" className="rounded-lg p-1.5 text-[#8b867f] transition-colors hover:bg-white/[0.05] hover:text-rose-300"><LogOut className="h-3.5 w-3.5" /></button>
          </div>
        </footer>
      </aside>

      <section className="relative min-w-0 flex-1 flex flex-col">
        {unreadTotal > 0 && (
          <div ref={notifContainerRef} className={`absolute right-3 z-30 sm:right-5 ${selectedContact || selectedRoom ? 'top-[68px]' : 'top-4'}`}>
            <button
              type="button"
              onClick={() => setNotifOpen(open => !open)}
              aria-expanded={notifOpen}
              aria-label={`${unreadTotal} unread personal message${unreadTotal === 1 ? '' : 's'}`}
              title="Unread personal messages"
              className="notification-pill flex items-center gap-2 rounded-full border border-amber-300/35 py-1.5 pl-2.5 pr-1.5 text-xs shadow-[0_12px_32px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl transition-transform hover:scale-[1.03]"
            >
              <span className="relative flex items-center justify-center text-[#f1b46a]">
                <Bell className="h-3.5 w-3.5" />
                <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-amber-400" />
              </span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[10px] font-bold tabular-nums text-[#25170c]">
                {unreadTotal}
              </span>
            </button>
            {notifOpen && (
              <div role="dialog" aria-label="Unread personal messages" className="notification-popover absolute right-0 mt-2 w-[min(86vw,300px)] overflow-hidden rounded-2xl border border-amber-300/30 p-1.5 shadow-[0_22px_54px_rgba(0,0,0,0.46),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-2xl">
                <div className="flex items-center justify-between px-2.5 py-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#c8874e]">
                    Personal messages · {unreadTotal}
                  </span>
                  <button type="button" onClick={() => setNotifOpen(false)} aria-label="Close notifications" className="rounded-md p-1 text-[#aaa39a] hover:bg-white/[.08] hover:text-[#eee9e2]">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="max-h-72 space-y-1 overflow-y-auto">
                  {unreadContacts.map(sender => (
                    <button
                      key={sender.id}
                      type="button"
                      onClick={() => { setNotifOpen(false); void openConversation(sender); }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-amber-200/[.1]"
                    >
                      <span className="relative inline-flex shrink-0">
                        <UserAvatar username={sender.username} src={sender.profileImage} size="sm" />
                        <span className={"absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#15181d] " + (onlineIds.has(sender.id) ? "bg-emerald-400" : "bg-[#77736d]")} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1">
                          <MemberBadges badges={sender.badges} role={sender.role} />
                          <span className="truncate text-xs font-semibold text-[#eee9e2]">{sender.username}</span>
                        </span>
                        {sender.lastMessage && <span className="mt-0.5 block truncate text-[10px] text-[#8b867f]">{sender.lastMessage}</span>}
                      </span>
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[10px] font-bold tabular-nums text-[#25170c]">
                        {sender.unreadCount}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 border-t border-white/[.1] pt-1.5">
                  <button
                    type="button"
                    onClick={clearAllNotifications}
                    className="notification-clear-btn flex h-8 w-full items-center justify-center rounded-xl border border-amber-200/20 text-[11px] font-semibold text-[#e6bd8d] transition-colors"
                  >
                    Clear all
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
        {selectedContact || selectedRoom ? (
          <>
            <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-white/[0.07] bg-[#0f1216] px-4 py-2 sm:px-5">
              {selectedContact ? <button type="button" onClick={() => void openProfile(selectedContact.id)} className="relative inline-flex shrink-0 items-center justify-center rounded-full" aria-label={`View ${selectedContact.username}'s profile`}>
                <UserAvatar username={selectedContact.username} src={selectedContact.profileImage} size="sm" />
                <span className={"absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0f1216] " + (onlineIds.has(selectedContact.id) ? "bg-emerald-400" : "bg-[#77736d]")} />
              </button> : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-[#e7ae6b]"><RoomGlyph icon={selectedRoom!.icon} className="h-3.5 w-3.5" /></span>}
              <div className="min-w-0 flex-1">
                {selectedContact ? (
                  <button type="button" onClick={() => void openProfile(selectedContact.id)} className="block min-w-0 max-w-full text-left">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <MemberBadges badges={selectedContact.badges} role={selectedContact.role} />
                      <h2 className="min-w-0 truncate text-sm font-semibold leading-tight">{selectedContact.username}</h2>
                    </span>
                    <p className={"mt-0.5 truncate text-[9px] leading-tight " + (onlineIds.has(selectedContact.id) ? "text-emerald-400" : "text-[#8b867f]")}>{onlineIds.has(selectedContact.id) ? "Online now" : lastSeenLabel(selectedContact.lastActive)}</p>
                  </button>
                ) : (
                  <><h2 className="truncate text-sm font-semibold leading-tight">{selectedRoom!.name}</h2><p className="mt-0.5 truncate text-[9px] leading-tight text-[#8b867f]">{selectedRoom!.onlineCount} online{selectedRoom!.visibility === 'private' ? ' · Private room' : ''}</p></>
                )}
              </div>
              {selectedRoom?.isDefault && <button onClick={() => setBirthdayOpen(true)} className="rounded-lg border border-white/[0.07] p-1.5 text-[#aaa39a] transition-colors hover:border-amber-300/20 hover:bg-white/[0.05] hover:text-amber-200" aria-label="Member birthdays" title="Member birthdays"><Cake className="h-3.5 w-3.5" /></button>}
              {selectedRoom && user.role === 'admin' && <button onClick={() => openRoomSettings(selectedRoom)} className="rounded-lg border border-white/[0.07] p-1.5 text-[#aaa39a] transition-colors hover:border-amber-300/20 hover:bg-white/[0.05] hover:text-amber-200" aria-label="Room settings" title="Room banner and icon"><Settings2 className="h-3.5 w-3.5" /></button>}
              {selectedContact && <button onClick={() => void openProfile(selectedContact.id)} className="rounded-lg border border-white/[0.07] p-1.5 text-[#aaa39a] transition-colors hover:border-amber-300/20 hover:bg-white/[0.05] hover:text-amber-200" aria-label="View profile and account details" title="Profile and details"><MoreHorizontal className="h-4 w-4" /></button>}
            </header>

            <div ref={messageListRef} onScroll={handleMessageListScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-5 sm:px-8">
              <div className="mx-auto flex min-h-full max-w-3xl flex-col">
                {selectedRoom && (selectedRoom.bannerText || selectedRoom.bannerImageUrl) && <section className="room-sticky-banner sticky top-3 z-10 mb-4 shrink-0 overflow-hidden rounded-2xl border border-amber-200/[.14] bg-[#14171c]/92 text-left shadow-[0_10px_28px_rgba(0,0,0,0.32)] backdrop-blur-md">{selectedRoom.bannerImageUrl && <img src={selectedRoom.bannerImageUrl} alt="Room banner" className="max-h-24 w-full object-cover sm:max-h-28" />}{selectedRoom.bannerText && <p className="px-4 py-2.5 text-xs leading-5 text-[#ead8c0]">{selectedRoom.bannerText}</p>}</section>}
                <div className="flex flex-1 flex-col justify-end">
                  {selectedRoom?.isDefault && <section className="mb-5 rounded-2xl border border-amber-200/[.1] bg-gradient-to-br from-amber-300/[0.06] to-transparent p-3.5 text-left"><div className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><Cake className="h-4 w-4 shrink-0 text-[#efad61]" /><div className="min-w-0"><p className="text-[10px] font-semibold text-[#ead8c0]">Birthday wall</p><p className="mt-0.5 truncate text-[10px] text-[#a89c8c]">{upcomingBirthdays.some(item => item.days === 0) ? upcomingBirthdays.filter(item => item.days === 0).map(item => item.contact.username).join(', ') + ' today' : upcomingBirthdays.length ? `${upcomingBirthdays.length} upcoming member birthday${upcomingBirthdays.length === 1 ? '' : 's'}` : 'Celebrate members who choose to share'}</p></div></div><button onClick={() => setBirthdayOpen(true)} className="shrink-0 rounded-lg border border-amber-200/[0.12] px-2.5 py-1.5 text-[10px] font-medium text-[#e8bd8d] hover:bg-amber-200/[0.06]">View</button></div>{upcomingBirthdays.filter(item => item.days === 0).length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{upcomingBirthdays.filter(item => item.days === 0).map(item => <button key={item.contact.id} onClick={() => void openConversation(item.contact)} className="rounded-full border border-white/[.08] bg-black/10 px-2 py-1 text-[9px] text-[#dec7aa] hover:bg-white/[.06]">{item.contact.username} · Say happy birthday</button>)}</div>}</section>}
                  {historyLoading ? (
                    <div className="my-auto flex justify-center"><LoaderCircle className="h-5 w-5 animate-spin text-[#d38a42]" /></div>
                  ) : activeMessages.length === 0 ? (
                    <div className="my-auto text-center">
                      <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.025] text-[#efa64b]"><MessageCircle className="h-6 w-6" /></span>
                      <h3 className="text-sm font-semibold text-[#e7e1d9]">{selectedRoom ? `Welcome to ${selectedRoom.name}` : `Your chat with ${selectedContact?.username}`}</h3>
                      <p className="mt-1 text-xs text-[#8b867f]">{selectedRoom ? selectedRoom.description || 'Start the conversation with everyone in this room.' : 'Say hello to start a conversation.'}</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activeMessages.map(message => {
                        const mine = message.senderId === user.id;
                        const canDelete = !message.media && (mine || user.role === 'admin');
                        const isSelected = selectedMessageId === message.id;
                        const isReplyingToThis = replyTarget?.id === message.id;
                        const actionControls = isSelected && (!message.media || canDelete) ? (
                          <div className="reply-actions reply-actions-in flex shrink-0 items-center gap-0.5 rounded-full border border-white/[.08] bg-[#14181d]/90 px-1 py-0.5 shadow-md">
                            {!message.media && (
                              <button type="button" onClick={() => { setSelectedMessageId(null); setReplyTarget({ id: message.id, senderUsername: message.senderUsername, text: message.text.slice(0, 140) || 'Attachment' }); composerRef.current?.focus(); }} aria-label="Reply to message" title="Reply" className="rounded-full p-1 text-[#b7afa4] transition-colors hover:bg-white/[.08] hover:text-[#f1b46a]">
                                <CornerUpLeft className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button type="button" disabled={deletingMessageId === message.id} onClick={() => void deleteMessageItem(message)} aria-label="Delete message" title="Delete message" className="rounded-full p-1 text-[#b7afa4] transition-colors hover:bg-rose-400/[.14] hover:text-rose-300 disabled:opacity-40">
                                {deletingMessageId === message.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                              </button>
                            )}
                          </div>
                        ) : null;
                        return (
                          <div key={message.id} className={`flex items-center gap-1.5 ${mine ? 'justify-end' : 'justify-start'}`}>
                            {mine && actionControls}
                            <div
                              onClick={event => {
                                if ((event.target as HTMLElement).closest('button, a, audio')) return;
                                setSelectedMessageId(current => current === message.id ? null : message.id);
                              }}
                              className={`max-w-[82%] cursor-pointer break-words rounded-xl px-3 py-1.5 transition-[box-shadow,transform] duration-200 sm:max-w-[68%] ${mine ? 'sent-message-bubble rounded-br-md' : 'received-message-bubble rounded-bl-md border border-white/[0.06] bg-[#171b20] text-[#e8e1d9]'} ${isReplyingToThis ? 'ring-1 ring-amber-400/55 shadow-[0_0_16px_rgba(239,173,97,0.16)] scale-[1.01]' : isSelected ? 'ring-1 ring-white/[0.16]' : ''}`}
                            >
                              {selectedRoom && <div className="mb-1 flex min-w-0 items-center gap-1.5">{!mine && <button type="button" onClick={() => void openProfile(message.senderId)} className="inline-flex shrink-0 items-center justify-center rounded-full" aria-label={`View ${message.senderUsername}'s profile`}><UserAvatar username={message.senderUsername} src={contacts.find(contact => contact.id === message.senderId)?.profileImage} size="xxs" /></button>}<MemberBadges badges={mine ? user.badges : contacts.find(contact => contact.id === message.senderId)?.badges} role={mine ? user.role : contacts.find(contact => contact.id === message.senderId)?.role} size="xs" /><button type="button" onClick={() => tagUserInComposer(message.senderUsername)} title={`Tag @${message.senderUsername}`} className={`inline-flex min-w-0 max-w-[150px] items-center text-[11px] font-semibold leading-normal sm:max-w-[220px] ${mine ? 'sent-message-name hover:underline' : 'text-[#bd9d78] hover:underline'}`}><span className="truncate">{mine ? 'You' : message.senderUsername}</span></button></div>}
                              {message.replyTo && (
                                <div className="mb-1.5 rounded-r-lg border-l-2 border-amber-400/75 bg-black/[0.14] px-2 py-1 text-[11px] leading-4">
                                  <p className="truncate text-[10px] font-semibold text-[#e6bd8d]">@{message.replyTo.senderUsername}</p>
                                  <p className="truncate opacity-80">{message.replyTo.text}</p>
                                </div>
                              )}
                              <div className="flex items-end gap-2">
                              <div className="min-w-0 flex-1">
                                {message.text && (youtubeVideoId(message.text.trim()) ? <button type="button" onClick={() => setYoutubePreview({ videoId: youtubeVideoId(message.text.trim())!, title: 'YouTube video' })} className="youtube-link-card mt-1 flex w-[min(68vw,280px)] items-center gap-3 overflow-hidden rounded-xl border border-current/10 bg-black/[.06] p-2 text-left"><img src={`https://i.ytimg.com/vi/${youtubeVideoId(message.text.trim())}/mqdefault.jpg`} alt="" className="aspect-video w-24 rounded-lg object-cover" /><span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold">YouTube video</span><span className="mt-1 block truncate text-[9px] opacity-70">Tap to preview · {message.text.trim()}</span></span><Play className="h-4 w-4 shrink-0" /></button> : <p className="whitespace-pre-wrap text-sm leading-5">{renderMessageText(message.text)}</p>)}
                                {message.media?.kind === 'image' && <button type="button" onClick={() => setViewedImage(message.media!)} className="mt-1 block overflow-hidden rounded-xl border border-current/15 bg-black/[.08]" aria-label="Expand live image"><img src={`data:${message.media.mimeType};base64,${message.media.payload}`} alt="Live image shared in chat" className="h-36 w-36 object-cover" /></button>}
                                {message.media?.kind === 'audio' && (activeAudioId === message.id ? <audio className="mt-1 h-9 max-w-[220px]" controls src={`data:${message.media.mimeType};base64,${message.media.payload}`} onEnded={() => removeLiveMedia(message.id)} aria-label="One-time audio" /> : <button type="button" onClick={() => setActiveAudioId(message.id)} className="mt-1 flex h-9 max-w-[220px] items-center gap-2 rounded-full border border-current/15 bg-black/[.08] px-3 text-[10px]" aria-label="Listen to one-time audio"><AudioLines className="h-4 w-4" />Tap to listen<span className="max-w-24 truncate opacity-70">{message.media.name}</span></button>)}
                              </div>
                                <div className={`mb-0.5 flex shrink-0 items-center gap-0.5 text-[8px] leading-none ${mine ? 'sent-message-time' : 'text-[#88827b]'}`}>
                                  <time>{new Date(message.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                                </div>
                              </div>
                            </div>
                            {!mine && actionControls}
                          </div>
                        );
                      })}
                      <div ref={bottomRef} />
                    </div>
                  )}
                  {messageError && <p role="alert" className="mt-4 text-center text-xs text-rose-300">{messageError}</p>}
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-white/[0.07] bg-[#0f1216] px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-6 sm:pb-3.5">
              <form onSubmit={sendMessage} className="mx-auto max-w-3xl">
                  {replyTarget && (
                    <div key={replyTarget.id} className="reply-banner reply-banner-in mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-300/25 bg-[#1b1f25]/95 px-3 py-1.5 text-xs shadow-[0_6px_18px_rgba(239,173,97,0.08)]">
                      <div className="flex min-w-0 flex-1 items-center gap-2 border-l-2 border-amber-400 pl-2">
                        <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-[#efa64b]" />
                        <div className="min-w-0 flex-1">
                          <p className="reply-banner-author truncate text-[10px] font-semibold text-[#e6bd8d]">Replying to @{replyTarget.senderUsername}</p>
                          <p className="reply-banner-text truncate text-[11px] text-[#9b948b]">{replyTarget.text}</p>
                        </div>
                      </div>
                      <button type="button" onClick={() => setReplyTarget(null)} aria-label="Cancel reply" className="rounded-lg p-1 text-[#8b867f] transition-colors hover:bg-white/[.06] hover:text-white"><X className="h-3.5 w-3.5" /></button>
                    </div>
                  )}
                  <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={event => { sendLiveMedia(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                  <input ref={audioInputRef} type="file" accept="audio/webm,audio/mp4,audio/mpeg,audio/ogg,audio/wav,audio/x-wav" className="hidden" onChange={event => { sendLiveMedia(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                  <div className="chat-composer flex items-end gap-2 rounded-2xl border border-white/[0.09] bg-[#171b20] p-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.18)] transition-colors focus-within:border-orange-400/55 focus-within:ring-2 focus-within:ring-orange-400/10">
                    <div className="relative mb-0.5">
                      <button type="button" disabled={socketStatus !== 'connected'} onClick={() => setShareMenuOpen(open => !open)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[#a49a8d] transition-colors hover:bg-white/[.06] hover:text-amber-200 disabled:opacity-40" aria-label="Share image or YouTube video" aria-expanded={shareMenuOpen} title="Share live media"><ImagePlus className="h-4 w-4" /></button>
                      {shareMenuOpen && <div role="menu" className="share-media-menu absolute bottom-11 left-0 z-30 w-56 rounded-2xl border border-white/[.1] bg-[#15181d]/95 p-1.5 shadow-2xl backdrop-blur-xl"><button type="button" role="menuitem" onClick={() => { setShareMenuOpen(false); imageInputRef.current?.click(); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs text-[#d4cdc4] hover:bg-white/[.06]"><ImagePlus className="h-4 w-4 text-[#e8bd8d]" /><span><span className="block font-medium">Image or GIF</span><span className="mt-0.5 block text-[9px] text-[#8b867f]">Live only · up to 1 MB</span></span></button><button type="button" role="menuitem" onClick={() => { setShareMenuOpen(false); setYoutubeModalOpen(true); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs text-[#d4cdc4] hover:bg-white/[.06]"><Youtube className="h-4 w-4 text-red-400" /><span><span className="block font-medium">Find YouTube video</span><span className="mt-0.5 block text-[9px] text-[#8b867f]">Search and paste a video link</span></span></button></div>}
                    </div>
                    <button type="button" disabled={socketStatus !== 'connected'} onClick={() => audioInputRef.current?.click()} className="mb-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[#a49a8d] transition-colors hover:bg-white/[.06] hover:text-amber-200 disabled:opacity-40" aria-label="Share one-time audio" title="Live audio · up to 1 MB"><AudioLines className="h-4 w-4" /></button>
                    <textarea ref={composerRef} value={draft} enterKeyHint="send" onFocus={scheduleKeyboardBottomPin} onChange={event => {
                      setDraft(event.target.value.slice(0, 2000));
                      event.target.style.height = '38px';
                      event.target.style.height = `${Math.min(event.target.scrollHeight, 128)}px`;
                    }} onKeyDown={handleComposerKey} placeholder="Write a message…" rows={1} maxLength={2000} className="max-h-32 min-h-[38px] flex-1 resize-none bg-transparent px-3 py-2 text-sm leading-5 text-[#eee9e2] outline-none placeholder:text-[#79736d]" aria-label="Message" />
                    <button type="submit" onPointerDown={event => event.preventDefault()} disabled={!draft.trim()} aria-label="Send message" className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#28180d] shadow-sm transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35">
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-1 pt-1.5 text-[9px] text-[#8b867f]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSidebarOpen(true)}
                        aria-label="Open sidebar"
                        title="Open chats and rooms"
                        className="composer-menu-btn inline-flex h-[22px] w-7 items-center justify-center rounded-md border border-amber-300/20 text-[#e8bd8d] transition-all hover:border-amber-300/40 active:scale-95 md:hidden"
                      >
                        <Menu className="h-3 w-3 stroke-[2.2]" />
                      </button>
                      <span className="hidden sm:inline">Enter to send <span className="text-[#625e58]">&middot;</span> Shift + Enter for a new line</span>
                    </div>
                    <span className="ml-auto tabular-nums">{draft.length}<span className="text-[#625e58]">/2000</span></span>
                  </div>
              </form>
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center overflow-y-auto px-5 py-8 text-center">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.025] text-[#efa64b]"><MessageCircle className="h-6 w-6" /></span>
            <h2 className="text-base font-semibold text-[#e7e1d9]">Your conversations</h2>
            <p className="mt-1 max-w-xs text-sm text-[#8b867f]">Choose someone to open your conversation.</p>
            <div className="mt-4 md:hidden"><button onClick={() => setSidebarOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-xs text-[#d5cec5] hover:bg-white/[0.06]"><Menu className="h-4 w-4" />Open chats</button></div>
            {unreadTotal > 0 && <p className="mt-2 text-xs text-[#efa64b]">{unreadTotal} unread message{unreadTotal === 1 ? '' : 's'} from past conversations</p>}

          </div>
        )}
      </section>
      {roomCreateOpen && <div className="profile-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) setRoomCreateOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="room-create-title" className="profile-panel max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-white/[0.09] bg-[#101317] p-5 shadow-[0_28px_100px_rgba(0,0,0,.55)] sm:max-w-xl sm:rounded-3xl"><div className="mb-5 flex items-center justify-between"><div><p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[#c8874e]">Workspace</p><h2 id="room-create-title" className="mt-1 text-sm font-semibold">Create a room</h2></div><button onClick={() => setRoomCreateOpen(false)} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close"><X className="h-4 w-4" /></button></div><form onSubmit={createRoom} className="space-y-4"><label className="block"><span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Room name</span><input required minLength={2} maxLength={48} value={roomNameDraft} onChange={event => setRoomNameDraft(event.target.value)} placeholder="Design lounge" className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-sm outline-none focus:border-orange-400/50" /></label><fieldset><legend className="mb-2 text-[11px] text-[#c5bfb7]">Choose a room icon</legend><div className="grid grid-cols-4 gap-2 sm:grid-cols-8">{(Object.keys(roomIcons) as RoomIconKey[]).map(icon => <button key={icon} type="button" onClick={() => setRoomIconDraft(icon)} aria-label={roomIconLabels[icon]} title={roomIconLabels[icon]} aria-pressed={roomIconDraft === icon} className={`grid h-10 place-items-center rounded-xl border transition-colors ${roomIconDraft === icon ? 'border-amber-300/45 bg-amber-300/[.1] text-amber-200' : 'border-white/[.07] bg-white/[.02] text-[#8f887f] hover:bg-white/[.05]'}`}><RoomGlyph icon={icon} /></button>)}</div></fieldset><label className="flex items-center gap-2.5 rounded-xl border border-white/[.07] bg-white/[.02] p-3 text-xs text-[#d4cdc4]"><input type="checkbox" checked={roomPrivateDraft} onChange={event => setRoomPrivateDraft(event.target.checked)} className="accent-orange-400" />Private room with a password</label>{roomPrivateDraft && <label className="block"><span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Room password</span><input type="password" required minLength={4} maxLength={72} autoComplete="new-password" value={roomPasswordDraft} onChange={event => setRoomPasswordDraft(event.target.value)} placeholder="At least 4 characters" className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-sm outline-none focus:border-orange-400/50" /></label>}<div className="grid gap-3 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Room banner text</span><input maxLength={180} value={roomBannerTextDraft} onChange={event => setRoomBannerTextDraft(event.target.value)} placeholder="Optional announcement" className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-orange-400/50" /></label><label className="block"><span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Banner image URL</span><input type="url" maxLength={500} value={roomBannerImageDraft} onChange={event => setRoomBannerImageDraft(event.target.value)} placeholder="https://…" className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-orange-400/50" /></label></div>{roomCreateError && <p role="alert" className="text-xs text-rose-300">{roomCreateError}</p>}<button className="h-10 w-full rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 text-xs font-semibold text-[#28180d]">Create room</button></form></section></div>}
      {roomPassTarget && <div className="profile-overlay fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-sm" onMouseDown={event => { if (event.target === event.currentTarget) setRoomPassTarget(null); }}><section role="dialog" aria-modal="true" aria-labelledby="room-password-title" className="profile-panel w-full max-w-sm rounded-3xl border border-white/[.09] bg-[#101317] p-5 shadow-2xl"><div className="mb-4 flex items-center justify-between"><div className="flex items-center gap-2"><LockKeyhole className="h-4 w-4 text-[#e8bd8d]" /><div><p className="text-[9px] uppercase tracking-[.16em] text-[#a58d72]">Private room</p><h2 id="room-password-title" className="text-sm font-semibold">Enter room password</h2></div></div><button onClick={() => setRoomPassTarget(null)} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close"><X className="h-4 w-4" /></button></div><form onSubmit={joinPrivateRoom} className="space-y-3"><input autoFocus required type="password" value={roomPassDraft} onChange={event => setRoomPassDraft(event.target.value)} placeholder="Room password" autoComplete="current-password" className="h-11 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-sm outline-none focus:border-orange-400/50" />{roomJoinError && <p role="alert" className="text-xs text-rose-300">{roomJoinError}</p>}<button disabled={roomJoinLoading} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 text-xs font-semibold text-[#28180d] disabled:opacity-50">{roomJoinLoading && <LoaderCircle className="h-4 w-4 animate-spin" />}Enter room</button></form></section></div>}
      {roomSettingsOpen && selectedRoom && <div className="profile-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) setRoomSettingsOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="room-settings-title" className="profile-panel max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl border border-white/[.09] bg-[#101317] p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl"><header className="mb-5 flex items-center justify-between"><div><p className="text-[9px] uppercase tracking-[.16em] text-[#a58d72]">Owner tools</p><h2 id="room-settings-title" className="text-sm font-semibold">#{selectedRoom.name} settings</h2></div><button onClick={() => setRoomSettingsOpen(false)} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close"><X className="h-4 w-4" /></button></header><form onSubmit={saveRoomSettings} className="space-y-4"><fieldset><legend className="mb-2 text-[11px] text-[#c5bfb7]">Room icon</legend><div className="grid grid-cols-4 gap-2 sm:grid-cols-8">{(Object.keys(roomIcons) as RoomIconKey[]).map(icon => <button key={icon} type="button" onClick={() => setRoomSettingsIconDraft(icon)} aria-label={roomIconLabels[icon]} title={roomIconLabels[icon]} aria-pressed={roomSettingsIconDraft === icon} className={`grid h-10 place-items-center rounded-xl border transition-colors ${roomSettingsIconDraft === icon ? 'border-amber-300/45 bg-amber-300/[.1] text-amber-200' : 'border-white/[.07] bg-white/[.02] text-[#8f887f] hover:bg-white/[.05]'}`}><RoomGlyph icon={icon} /></button>)}</div></fieldset><label className="block"><span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Banner text</span><input maxLength={180} value={roomSettingsBannerTextDraft} onChange={event => setRoomSettingsBannerTextDraft(event.target.value)} placeholder="Announcement for this room" className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-orange-400/50" /></label><label className="block"><span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Banner image (HTTPS URL)</span><input type="url" maxLength={500} value={roomSettingsBannerImageDraft} onChange={event => setRoomSettingsBannerImageDraft(event.target.value)} placeholder="https://…" className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-orange-400/50" /></label>{selectedRoom.isStaff && <div className="rounded-xl border border-white/[.08] bg-white/[.02] p-3"><div className="mb-2 flex items-center justify-between gap-2"><span className="text-[11px] font-medium text-[#c5bfb7]">Staff Room members</span><span className="text-[10px] tabular-nums text-[#8b867f]">{roomSettingsMembersDraft.length} selected</span></div><div className="relative mb-2.5"><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#77736d]" /><input value={roomSettingsMemberSearch} onChange={event => setRoomSettingsMemberSearch(event.target.value)} placeholder="Search users to add…" aria-label="Search users for Staff Room" className="h-9 w-full rounded-lg border border-white/[.08] bg-[#171b20] pl-8 pr-3 text-xs text-[#eee9e2] outline-none placeholder:text-[#77736d] focus:border-orange-400/45" /></div><div className="max-h-44 space-y-1 overflow-y-auto pr-1">{contacts.filter(contact => !roomSettingsMemberSearch.trim() || contact.username.toLowerCase().includes(roomSettingsMemberSearch.trim().toLowerCase())).map(contact => { const checked = roomSettingsMembersDraft.includes(contact.id) || contact.role === 'admin'; return <label key={contact.id} className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-[#d4cdc4] hover:bg-white/[.04]"><span className="flex min-w-0 items-center gap-2"><input type="checkbox" checked={checked} disabled={contact.role === 'admin'} onChange={() => setRoomSettingsMembersDraft(current => current.includes(contact.id) ? current.filter(id => id !== contact.id) : [...current, contact.id])} className="accent-orange-400" /><UserAvatar username={contact.username} src={contact.profileImage} size="xxs" /><MemberBadges badges={contact.badges} role={contact.role} size="xs" /><span className="truncate">{contact.username}</span></span>{contact.role === 'admin' && <span className="shrink-0 text-[9px] uppercase tracking-wider text-[#c8874e]">Owner</span>}</label>; })}</div></div>}{!selectedRoom.isStaff && selectedRoom.visibility === 'private' && <label className="block"><span className="mb-1.5 block text-[11px] text-[#c5bfb7]">New room password (optional)</span><input type="password" minLength={4} maxLength={72} autoComplete="new-password" value={roomSettingsPasswordDraft} onChange={event => setRoomSettingsPasswordDraft(event.target.value)} placeholder="Leave blank to keep current password" className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-orange-400/50" /></label>}{roomSettingsError && <p role="alert" className="text-xs text-rose-300">{roomSettingsError}</p>}<button disabled={roomSettingsSaving} className="h-10 w-full rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 text-xs font-semibold text-[#28180d] disabled:opacity-50">{roomSettingsSaving ? 'Saving…' : 'Save room settings'}</button></form></section></div>}
      {birthdayOpen && <div className="profile-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) setBirthdayOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="birthday-title" className="profile-panel max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border border-white/[.09] bg-[#101317] shadow-[0_28px_100px_rgba(0,0,0,.55)] sm:max-w-md sm:rounded-3xl"><header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[.07] bg-[#101317]/95 px-5 py-4 backdrop-blur-xl"><div className="flex items-center gap-2"><Cake className="h-4 w-4 text-[#efad61]" /><div><p className="text-[9px] uppercase tracking-[.16em] text-[#a58d72]">Community</p><h2 id="birthday-title" className="text-sm font-semibold">Member birthdays</h2></div></div><button onClick={() => setBirthdayOpen(false)} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close birthdays"><X className="h-4 w-4" /></button></header><div className="divide-y divide-white/[.05] p-3">{upcomingBirthdays.length ? upcomingBirthdays.map(({ contact, next, days }) => <button key={contact.id} onClick={() => { setBirthdayOpen(false); void openConversation(contact); }} className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left hover:bg-white/[.035]"><UserAvatar username={contact.username} src={contact.profileImage} size="sm" /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-1"><MemberBadges badges={contact.badges} role={contact.role} /><span className="truncate text-xs font-medium">{contact.username}</span></span><span className="mt-1 block text-[10px] text-[#858079]">{days === 0 ? 'Birthday today · Send a message' : days === 1 ? 'Birthday tomorrow' : `Birthday in ${days} days`}</span></span><time className="text-[11px] text-[#e6bd8d]">{next.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></button>) : <p className="p-6 text-center text-xs text-[#8b867f]">No members have shared a birthday yet.</p>}</div></section></div>}
      {viewedImage && <div className="profile-overlay fixed inset-0 z-[60] grid place-items-center bg-black/85 p-4 backdrop-blur-md" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setViewedImage(null); }}><div className="relative max-h-[88dvh] max-w-[92vw] overflow-hidden rounded-2xl border border-white/[.1] bg-[#101317] p-2 shadow-2xl"><button onClick={() => setViewedImage(null)} className="absolute right-3 top-3 z-10 rounded-full bg-black/60 p-2 text-white" aria-label="Close image preview"><X className="h-4 w-4" /></button><img src={`data:${viewedImage.mimeType};base64,${viewedImage.payload}`} alt="Live image shared in chat" className="max-h-[82dvh] max-w-[88vw] rounded-xl object-contain" /></div></div>}
      {youtubeModalOpen && <div className="profile-overlay fixed inset-0 z-[70] grid place-items-center bg-black/65 p-4 backdrop-blur-sm" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setYoutubeModalOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="youtube-search-title" className="profile-panel w-full max-w-lg rounded-3xl border border-white/[.1] bg-[#101317] p-5 shadow-2xl sm:p-6"><header className="mb-5 flex items-center justify-between"><div><p className="text-[9px] font-semibold uppercase tracking-[.17em] text-red-300">YouTube</p><h2 id="youtube-search-title" className="mt-1 text-sm font-semibold">Find and share a video</h2></div><button onClick={() => setYoutubeModalOpen(false)} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close YouTube search"><X className="h-4 w-4" /></button></header><label className="mb-2 block text-[11px] font-medium text-[#c5bfb7]" htmlFor="youtube-search-query">Search on YouTube</label><div className="flex gap-2"><input id="youtube-search-query" value={youtubeSearchQuery} onChange={event => setYoutubeSearchQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && youtubeSearchQuery.trim()) window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(youtubeSearchQuery.trim())}`, '_blank', 'noopener,noreferrer'); }} placeholder="Artist or video name" className="h-10 min-w-0 flex-1 rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-red-400/40" /><a href={youtubeSearchQuery.trim() ? `https://www.youtube.com/results?search_query=${encodeURIComponent(youtubeSearchQuery.trim())}` : undefined} target="_blank" rel="noreferrer" aria-disabled={!youtubeSearchQuery.trim()} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-red-500 px-3 text-[11px] font-semibold text-white aria-disabled:opacity-40"><Search className="h-3.5 w-3.5" />Search</a></div><p className="mt-2 text-[10px] leading-4 text-[#8b867f]">Search opens YouTube. Copy a video link and paste it here to preview or share it. No API key needed.</p><label className="mb-2 mt-5 block text-[11px] font-medium text-[#c5bfb7]" htmlFor="youtube-video-url">Video link</label><input id="youtube-video-url" type="url" inputMode="url" value={youtubeUrlDraft} onChange={event => setYoutubeUrlDraft(event.target.value)} placeholder="https://youtu.be/…" className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-red-400/40" />{youtubeUrlDraft && !youtubeDraftVideoId && <p role="alert" className="mt-2 text-[10px] text-rose-300">Paste a valid YouTube video URL.</p>}{youtubeDraftVideoId && <div className="mt-4 overflow-hidden rounded-2xl border border-white/[.08] bg-black/15"><img src={`https://i.ytimg.com/vi/${youtubeDraftVideoId}/hqdefault.jpg`} alt="YouTube video preview" className="aspect-video w-full object-cover" /><div className="flex flex-wrap gap-2 p-3"><button type="button" onClick={() => setYoutubePreview({ videoId: youtubeDraftVideoId, title: 'YouTube video' })} className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/[.1] px-3 text-[11px] text-[#d4cdc4] hover:bg-white/[.05]"><Play className="h-3.5 w-3.5" />Preview</button><button type="button" onClick={() => playYoutube({ videoId: youtubeDraftVideoId, title: 'YouTube video' })} className="inline-flex h-9 items-center gap-2 rounded-xl bg-red-500 px-3 text-[11px] font-semibold text-white"><Play className="h-3.5 w-3.5" />Play in mini player</button><button type="button" onClick={() => void shareYoutubeLink()} disabled={!selectedContact && !selectedRoom} className="ml-auto inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 px-3 text-[11px] font-semibold text-[#28180d] disabled:opacity-40">Share to chat</button></div></div>}</section></div>}
      {youtubePreview && <div className="profile-overlay fixed inset-0 z-[75] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setYoutubePreview(null); }}><section role="dialog" aria-modal="true" aria-labelledby="youtube-preview-title" className="profile-panel w-full max-w-2xl overflow-hidden rounded-3xl border border-white/[.1] bg-[#101317] shadow-2xl"><header className="flex items-center justify-between gap-3 p-4"><div className="flex min-w-0 items-center gap-2"><Youtube className="h-4 w-4 shrink-0 text-red-400" /><h2 id="youtube-preview-title" className="truncate text-sm font-semibold">{youtubePreview.title}</h2></div><button onClick={() => setYoutubePreview(null)} aria-label="Close YouTube preview" className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]"><X className="h-4 w-4" /></button></header><div className="aspect-video bg-black"><iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${youtubePreview.videoId}?playsinline=1&rel=0`} title="YouTube video preview" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div><footer className="flex flex-wrap justify-end gap-2 p-4"><button onClick={() => void shareYoutubeVideo(youtubePreview.videoId)} className="h-9 rounded-xl border border-white/[.1] px-3 text-[11px] text-[#d4cdc4]">Share to chat</button><button onClick={() => playYoutube(youtubePreview)} className="inline-flex h-9 items-center gap-2 rounded-xl bg-red-500 px-3 text-[11px] font-semibold text-white"><Play className="h-3.5 w-3.5" />Play floating</button></footer></section></div>}
      {youtubePlayer && (
        <>
          <aside
            ref={youtubeCardRef}
            style={youtubePlayerMinimized ? undefined : youtubePos ? { left: youtubePos.x, top: youtubePos.y } : undefined}
            className={youtubePlayerMinimized
              ? 'pointer-events-none fixed bottom-2 right-2 z-[1] h-2 w-2 overflow-hidden opacity-[0.01]'
              : `youtube-floating-player fixed z-[65] w-[min(90vw,360px)] overflow-hidden rounded-2xl border border-white/[.14] bg-[#101317] shadow-2xl ${youtubePos ? '' : 'bottom-4 right-4'}`}
            aria-label="Floating YouTube player"
            aria-hidden={youtubePlayerMinimized}
          >
            <header
              onPointerDown={startYoutubeDrag}
              className="flex h-9 cursor-grab touch-none select-none items-center gap-2 px-2.5 active:cursor-grabbing"
              title="Drag player"
            >
              <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-[#77736d]" />
              <Youtube className="h-3.5 w-3.5 shrink-0 text-red-400" />
              <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-[#d4cdc4]">{youtubePlayer.title}</span>
              <button type="button" onClick={() => { setYoutubePlayerMinimized(true); window.setTimeout(() => sendYoutubeCommand('playVideo'), 80); }} className="rounded-md p-1 text-[#aaa39a] hover:bg-white/[.08]" aria-label="Minimize player" title="Minimize to background"><Minimize2 className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => { setYoutubePlayer(null); setYoutubePos(null); setYoutubePlayerMinimized(false); }} className="rounded-md p-1 text-[#aaa39a] hover:bg-white/[.08]" aria-label="Stop and close player" title="Close player"><X className="h-3.5 w-3.5" /></button>
            </header>
            <div className="aspect-video bg-black">
              <iframe
                ref={youtubeIframeRef}
                onLoad={() => {
                  youtubeIframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*');
                }}
                className="h-full w-full"
                src={`https://www.youtube-nocookie.com/embed/${youtubePlayer.videoId}?autoplay=1&playsinline=1&rel=0&enablejsapi=1${typeof window !== 'undefined' ? `&origin=${encodeURIComponent(window.location.origin)}` : ''}`}
                title={youtubePlayer.title}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share"
                allowFullScreen
              />
            </div>
          </aside>
          {youtubePlayerMinimized && (
            <button
              type="button"
              onClick={() => setYoutubePlayerMinimized(false)}
              aria-label="Open YouTube player controls"
              title={`Playing: ${youtubePlayer.title} · Click to open controls`}
              className="youtube-mini-dock fixed right-0 top-1/2 z-[65] flex -translate-y-1/2 items-center gap-1.5 rounded-l-2xl border border-r-0 border-white/[.16] bg-[#15181d]/95 py-2.5 pl-2.5 pr-2 text-[#eee9e2] shadow-2xl backdrop-blur-xl transition-transform hover:-translate-x-0.5"
            >
              <ChevronLeft className="h-3.5 w-3.5 text-[#aaa39a]" />
              <span className="relative flex items-center justify-center">
                <Youtube className="h-4 w-4 text-red-400" />
                <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-red-400 animate-ping" />
              </span>
            </button>
          )}
        </>
      )}
      {logoutConfirmOpen && <div className="profile-overlay fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setLogoutConfirmOpen(false); }}><section role="alertdialog" aria-modal="true" aria-labelledby="logout-title" aria-describedby="logout-description" className="profile-panel w-full max-w-sm rounded-2xl border border-white/[.1] bg-[#101317] p-5 shadow-2xl"><div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-rose-300/15 bg-rose-300/[.07] text-rose-200"><LogOut className="h-4 w-4" /></div><h2 id="logout-title" className="text-base font-semibold">Sign out of Goszip?</h2><p id="logout-description" className="mt-2 text-xs leading-5 text-[#9a948b]">You can sign back in whenever you’re ready.</p><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setLogoutConfirmOpen(false)} className="rounded-lg border border-white/[.1] px-3.5 py-2 text-xs font-medium text-[#c8c1b8] transition-colors hover:bg-white/[.05]">Stay signed in</button><button type="button" onClick={logout} className="rounded-lg bg-rose-400/90 px-3.5 py-2 text-xs font-semibold text-[#261311] transition-colors hover:bg-rose-300">Sign out</button></div></section></div>}
      {staffAccessModalOpen && (
        <div className="profile-overlay fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-sm" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setStaffAccessModalOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="staff-access-title" className="profile-panel w-full max-w-sm rounded-3xl border border-white/[.09] bg-[#101317] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/20 bg-amber-300/[.08] text-[#efa64b]">
                  <Shield className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-[.16em] text-[#a58d72]">Restricted room</p>
                  <h2 id="staff-access-title" className="text-sm font-semibold text-[#eee9e2]">Staff Room</h2>
                </div>
              </div>
              <button onClick={() => setStaffAccessModalOpen(false)} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <p className="text-xs leading-5 text-[#9a948b]">Contact an admin for access to join the Staff Room.</p>
            <div className="mt-5 flex justify-end">
              <button type="button" onClick={() => setStaffAccessModalOpen(false)} className="rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 px-4 py-2 text-xs font-semibold text-[#28180d]">Got it</button>
            </div>
          </section>
        </div>
      )}
      {deleteChatTarget && (
        <div className="profile-overlay fixed inset-0 z-[80] grid place-items-center bg-black/65 p-4 backdrop-blur-sm" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !deletingChat) setDeleteChatTarget(null); }}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="delete-chat-title" aria-describedby="delete-chat-description" className="profile-panel w-full max-w-sm rounded-2xl border border-white/[.1] bg-[#101317] p-5 shadow-2xl">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-rose-300/15 bg-rose-300/[.07] text-rose-200"><Trash2 className="h-4 w-4" /></div>
            <h2 id="delete-chat-title" className="text-base font-semibold">Delete chat with {deleteChatTarget.username}?</h2>
            <p id="delete-chat-description" className="mt-2 text-xs leading-5 text-[#9a948b]">This will permanently delete every message in this conversation for both of you. This cannot be undone.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" disabled={deletingChat} onClick={() => setDeleteChatTarget(null)} className="rounded-lg border border-white/[.1] px-3.5 py-2 text-xs font-medium text-[#c8c1b8] transition-colors hover:bg-white/[.05] disabled:opacity-45">Cancel</button>
              <button type="button" disabled={deletingChat} onClick={() => void confirmDeleteConversation()} className="inline-flex items-center gap-2 rounded-lg bg-rose-400/90 px-3.5 py-2 text-xs font-semibold text-[#261311] transition-colors hover:bg-rose-300 disabled:opacity-60">
                {deletingChat && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                {deletingChat ? 'Deleting…' : 'Delete chat'}
              </button>
            </div>
          </section>
        </div>
      )}
      {profileTarget && (
        <div className="profile-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !profileSaving) closeProfileModal(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="profile-title" className="profile-panel max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-white/[0.09] bg-[#101317] shadow-[0_28px_100px_rgba(0,0,0,0.55)] sm:max-w-lg sm:rounded-3xl">
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.07] bg-[#101317]/95 px-5 py-4 backdrop-blur-xl sm:px-6">
              <div><p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[#c8874e]">Member profile</p><h2 id="profile-title" className="mt-1 text-sm font-semibold text-[#eee9e2]">{profileTarget === user.id ? 'Your profile' : 'About this member'}</h2></div>
              <button onClick={closeProfileModal} disabled={profileSaving} className="rounded-xl border border-white/[0.08] p-2 text-[#aaa39a] transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-40" aria-label="Close profile"><X className="h-4 w-4" /></button>
            </header>
            {profileLoading ? <div className="grid min-h-56 place-items-center"><LoaderCircle className="h-5 w-5 animate-spin text-[#efa64b]" /></div> : profileError && !profileDetails ? <p role="alert" className="p-6 text-sm text-rose-300">{profileError}</p> : profileDetails && (
              <div className="space-y-5 p-5 sm:p-6">
                <div className="flex flex-col items-center gap-2.5 text-center">
                  <UserAvatar username={profileTarget === user.id ? (usernameDraft || profileDetails.username) : profileDetails.username} src={profileTarget === user.id ? profileImageDraft : profileDetails.profileImage} size="profile" className="ring-4 ring-white/[0.06] shadow-[0_12px_40px_rgba(0,0,0,.22)]" />
                  <h3 className="max-w-full break-all text-xl font-semibold text-[#f0e9df]">{profileDetails.username}</h3>
                  {(profileDetails.badges?.length || profileDetails.role === 'admin') ? <MemberBadges badges={profileDetails.badges} role={profileDetails.role} variant="pill" /> : null}
                </div>

                {profileTarget === user.id ? (
                  <form onSubmit={saveProfile} className="space-y-4 border-t border-white/[0.07] pt-5">
                    <label className="block"><span className="mb-1.5 block text-[11px] font-medium text-[#c5bfb7]">Username</span><input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" value={usernameDraft} onChange={event => setUsernameDraft(event.target.value)} className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#171b20] px-3 text-xs text-[#eee9e2] outline-none focus:border-orange-400/50" /></label>
                    <ProfileImagePicker username={usernameDraft || profileDetails.username} value={profileImageDraft} onChange={setProfileImageDraft} showPreview={false} />
                    <label className="block"><span className="mb-1.5 block text-[11px] font-medium text-[#c5bfb7]">Date of birth</span><input type="date" value={birthDateDraft} onChange={event => setBirthDateDraft(event.target.value)} max={new Date().toISOString().slice(0, 10)} className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#171b20] px-3 text-xs text-[#eee9e2] outline-none focus:border-orange-400/50" /><span className="mt-1.5 block text-[10px] leading-4 text-[#77736d]">Only the month and day appear on the Lounge birthday wall. Your birth year stays private.</span></label>
                    <div>
                      <button
                        type="button"
                        onClick={() => void handlePushNotificationsClick()}
                        className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 text-xs font-medium transition-colors ${
                          notifPermission === 'granted'
                            ? 'push-notif-allowed border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                            : 'border-white/[0.09] bg-white/[0.03] text-[#d8cfc4] hover:border-amber-300/35 hover:bg-amber-300/[0.06]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {notifPermission === 'granted' ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" /> : <Bell className="h-3.5 w-3.5 shrink-0 text-[#efa64b]" />}
                          <span>{notifPermission === 'granted' ? 'Push notifications · Allowed' : notifPermission === 'denied' ? 'Push notifications · Blocked (tap to retry)' : 'Enable push notifications'}</span>
                        </span>
                        <span className={`text-[10px] ${notifPermission === 'granted' ? 'text-emerald-300/80' : 'text-[#9b948b]'}`}>
                          {notifPermission === 'granted' ? 'Active' : 'Prompt'}
                        </span>
                      </button>
                      {notifPromptNote && <p className="mt-1.5 text-[10px] leading-4 text-[#b39d82]">{notifPromptNote}</p>}
                    </div>
                    {profileError && <p role="alert" className="text-xs text-rose-300">{profileError}</p>}
                    <button
                      disabled={profileSaving || profileSaved}
                      className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold shadow-sm transition-all duration-300 ${
                        profileSaved
                          ? 'scale-[1.01] bg-emerald-500 text-[#052314] shadow-[0_6px_22px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-r from-amber-300 to-orange-500 text-[#28180d] hover:brightness-110 disabled:opacity-65'
                      }`}
                    >
                      {profileSaving ? (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                      ) : profileSaved ? (
                        <Check className="theme-toggle-icon h-4 w-4 stroke-[2.6]" />
                      ) : (
                        <Pencil className="h-3.5 w-3.5" />
                      )}
                      {profileSaving ? 'Saving profile…' : profileSaved ? 'Profile saved' : 'Save profile'}
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4 border-t border-white/[0.07] pt-5">
                    {user.role === 'admin' && <section className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#a69a89]">Member badge · one at a time</p><div className="flex flex-wrap items-center gap-1.5">{(profileDetails.badges || []).slice(0, 1).map(badge => <button key={badge} onClick={() => void updateMemberBadge(badge, false)} className="flex items-center gap-1 rounded-full hover:opacity-70" title="Remove badge"><MemberBadges badges={[badge]} variant="pill" /><span className="text-[10px] text-[#8a8176]">×</span></button>)}<select aria-label="Set member badge" value={badgeDraft} onChange={event => { const value = event.target.value; setBadgeDraft(value); if (value) void updateMemberBadge(value, true); }} className="h-6 rounded-full border border-white/[0.09] bg-[#171b20] px-2 text-[9px] text-[#c5bfb7]"><option value="">Set badge…</option>{MEMBER_BADGES.filter(value => (profileDetails.badges || [])[0] !== value).map(value => <option key={value} value={value}>{BADGE_LABELS[value]}</option>)}</select></div></section>}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><p className="text-[9px] uppercase tracking-wider text-[#77736d]">Birthday</p><p className="mt-1 text-xs text-[#d5cec5]">{profileDetails.dateOfBirth ? new Date(profileDetails.dateOfBirth).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : profileDetails.birthday ? new Date('2000-' + profileDetails.birthday + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'long', day: 'numeric', timeZone: 'UTC' }) : 'Not shared'}</p></div>
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><p className="text-[9px] uppercase tracking-wider text-[#77736d]">Member since</p><p className="mt-1 text-xs text-[#d5cec5]">{profileDetails.createdAt ? new Date(profileDetails.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '—'}</p></div>
                    </div>
                    {profileDetails.ip !== undefined && <section className="rounded-2xl border border-amber-200/[0.1] bg-gradient-to-br from-amber-300/[0.06] to-transparent p-4">
                      <div className="mb-3 flex items-center gap-2"><MapPin className="h-4 w-4 text-[#efad61]" /><h3 className="text-xs font-semibold text-[#e8dfd3]">Recent sign-in location</h3></div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-[11px]">
                        <div><p className="text-[9px] uppercase tracking-wider text-[#77736d]">IP address</p><p className="mt-1 break-all text-[#cfc7bd]">{profileDetails.ip || 'Unavailable'}</p></div>
                        <div><p className="text-[9px] uppercase tracking-wider text-[#77736d]">Location</p><p className="mt-1 text-[#cfc7bd]">{[profileDetails.location?.city, profileDetails.location?.region, profileDetails.location?.country].filter(Boolean).join(', ') || 'Unavailable'}</p></div>
                        <div><p className="text-[9px] uppercase tracking-wider text-[#77736d]">Organization</p><p className="mt-1 text-[#cfc7bd]">{profileDetails.location?.organization || 'Unavailable'}</p></div>
                        <div><p className="text-[9px] uppercase tracking-wider text-[#77736d]">Coordinates</p><p className="mt-1 text-[#cfc7bd]">{profileDetails.location?.latitude && profileDetails.location?.longitude ? profileDetails.location.latitude + ', ' + profileDetails.location.longitude : 'Unavailable'}</p></div>
                      </div>
                      <p className="mt-3 text-[9px] leading-4 text-[#77736d]">Approximate IP geolocation can be inaccurate, especially when using a VPN or mobile network. {profileDetails.ipLocationConfigured ? '' : 'Set IPINFO_TOKEN to enable enriched city and organization details.'}</p>
                    </section>}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
