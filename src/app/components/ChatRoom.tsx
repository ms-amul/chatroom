'use client';

import '@/app/styles/chat.css';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  FormEvent,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import dynamic from 'next/dynamic';
import { Bell, Menu, MessageCircle, X } from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import { useThemePreference } from '@/app/components/ThemeProvider';
import { hasAdminAccess, sortUsersByRank } from '@/lib/badges';
import type { ChatGameKind } from '@/lib/games';
import { isGameFinished } from '@/lib/gameStatus';
import {
  DEFAULT_NOTIFICATION_PREFS,
  loadNotificationPrefs,
  saveNotificationPrefs,
  type NotificationCategory,
  type NotificationPreferences,
} from '@/lib/notificationPrefs';
import type { UserGender, UserStatus } from '@/lib/profile';
import type { ReplyQuote } from '@/lib/reply';
import type { ScribbleGuess, ScribblePublicState, ScribbleStroke } from '@/lib/scribble';
import {
  DEFAULT_SITE_THEME,
  readCachedSiteTheme,
  resolveChatBackgroundUrl,
  writeCachedSiteTheme,
  type SiteThemeConfig,
} from '@/lib/siteTheme';
import type { VoiceRecordingState } from './chat/ChatComposer';
import type { YouTubePlayerControls } from './chat/FloatingYouTubePlayer';
import { ChatShellSkeleton } from './chat/ChatSkeletons';

const ChatComposer = dynamic(() => import('./chat/ChatComposer'), { loading: () => null });
const ChatSidebar = dynamic(() => import('./chat/ChatSidebar'), { loading: () => null });
const NotificationBell = dynamic(() => import('./chat/NotificationBell'), { loading: () => null });
const RoomWorkspace = dynamic(() => import('./chat/RoomWorkspace'), { loading: () => null });
import {
  CHAT_EFFECTS,
  parseYouTubeShare,
  type ActiveScreenEffect,
  type ChatMessage,
  type ChatRoomInfo,
  type Contact,
  type ConversationSummary,
  type LiveMedia,
  type ProfileDetails,
  type RoomIconKey,
  type RoomNotificationSummary,
  type SharedYouTube,
} from './chat/types';
import { useBackgroundKeepalive } from './chat/useBackgroundKeepalive';

const AuthPanel = dynamic(() => import('@/app/components/AuthPanel'), {
  loading: () => <div className="min-h-[100dvh] bg-[var(--background)]" />,
});

const DirectChatOverlay = dynamic(() => import('./chat/DirectChatOverlay'), { loading: () => null });
const ScreenEffectOverlay = dynamic(() => import('./chat/ScreenEffectOverlay'), { loading: () => null });
const ProfileModal = dynamic(() => import('./chat/ProfileModal'), { loading: () => null });
const RoomCreateModal = dynamic(() => import('./chat/RoomCreateModal'), { loading: () => null });
const RoomPasswordModal = dynamic(() => import('./chat/RoomPasswordModal'), { loading: () => null });
const RoomSettingsModal = dynamic(() => import('./chat/RoomSettingsModal'), { loading: () => null });
const BirthdaysModal = dynamic(() => import('./chat/BirthdaysModal'), { loading: () => null });
const ImageLightbox = dynamic(() => import('./chat/ImageLightbox'), { loading: () => null });
const ImageSendModal = dynamic(() => import('./chat/ImageSendModal'), { loading: () => null });
const ViewOnceLightbox = dynamic(() => import('./chat/ViewOnceLightbox'), { loading: () => null });
const GamePickerModal = dynamic(() => import('./chat/GamePickerModal'), { loading: () => null });
const QuickDoodleModal = dynamic(() => import('./chat/QuickDoodleModal'), { loading: () => null });
const ScribbleWorkspace = dynamic(() => import('./chat/ScribbleWorkspace'), { loading: () => null });
const ProfanityBanner = dynamic(() => import('./chat/ProfanityBanner'), { loading: () => null });
const YouTubeSearchModal = dynamic(() => import('./chat/YouTubeSearchModal'), { loading: () => null });
const GiphyPickerModal = dynamic(() => import('./chat/GiphyPickerModal'), { loading: () => null });
const YouTubePreviewModal = dynamic(() => import('./chat/YouTubePreviewModal'), { loading: () => null });
const FloatingYouTubePlayer = dynamic(() => import('./chat/FloatingYouTubePlayer'), { loading: () => null });
const LogoutConfirmModal = dynamic(() => import('./chat/ConfirmDialogs').then(m => m.LogoutConfirmModal), {
  loading: () => null,
});
const StaffAccessModal = dynamic(() => import('./chat/ConfirmDialogs').then(m => m.StaffAccessModal), {
  loading: () => null,
});
const DeleteChatModal = dynamic(() => import('./chat/ConfirmDialogs').then(m => m.DeleteChatModal), {
  loading: () => null,
});

export default function ChatRoom({ onSessionInvalid }: { onSessionInvalid?: () => void } = {}) {
  const { theme, resolvedTheme, setTheme } = useThemePreference();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedBotId = searchParams.get('managedBot');
  const [user, setUser] = useState<ChatroomUser | null>(null);
  const [siteTheme, setSiteTheme] = useState<SiteThemeConfig>(() => readCachedSiteTheme() || DEFAULT_SITE_THEME);
  const [token, setToken] = useState<string | null>(null);
  const [managedBotSession, setManagedBotSession] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [peopleTab, setPeopleTab] = useState<'conversations' | 'rooms' | 'all'>('conversations');
  const [rooms, setRooms] = useState<ChatRoomInfo[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomMessages, setRoomMessages] = useState<Record<string, ChatMessage[]>>({});
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [urlReady, setUrlReady] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [anonymousMode, setAnonymousMode] = useState(false);
  const [youtubeModalOpen, setYoutubeModalOpen] = useState(false);
  const [giphyModalOpen, setGiphyModalOpen] = useState(false);
  const [youtubeSearchQuery, setYoutubeSearchQuery] = useState('');
  const [youtubeUrlDraft, setYoutubeUrlDraft] = useState('');
  const [youtubePlayer, setYoutubePlayer] = useState<SharedYouTube | null>(null);
  const [youtubePlayerMinimized, setYoutubePlayerMinimized] = useState(false);
  const [youtubePlaying, setYoutubePlaying] = useState(true);
  const [youtubeSyncPeerId, setYoutubeSyncPeerId] = useState<string | null>(null);
  const [youtubePos, setYoutubePos] = useState<{ x: number; y: number } | null>(null);
  const [youtubePreview, setYoutubePreview] = useState<SharedYouTube | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roomNotifications, setRoomNotifications] = useState<Record<string, RoomNotificationSummary>>({});
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [birthdayOpen, setBirthdayOpen] = useState(false);
  const [roomCreateOpen, setRoomCreateOpen] = useState(false);
  const [roomNameDraft, setRoomNameDraft] = useState('');
  const [roomCreateError, setRoomCreateError] = useState('');
  const [roomIconDraft, setRoomIconDraft] = useState<RoomIconKey>('hash');
  const [roomTypeDraft, setRoomTypeDraft] = useState<'chat' | 'scribble'>('chat');
  const [liveInviteBanner, setLiveInviteBanner] = useState<{
    fromUsername: string;
    roomCode: string;
    mode: string;
  } | null>(null);
  const [gamesModalOpen, setGamesModalOpen] = useState(false);
  const [doodleModalOpen, setDoodleModalOpen] = useState(false);
  const [adminBroadcast, setAdminBroadcast] = useState<{
    id: string;
    title: string;
    body: string;
    sentByUsername: string;
  } | null>(null);
  const seenBroadcastIdsRef = useRef(new Set<string>());
  const [scribbleEvent, setScribbleEvent] = useState<{
    roomId: string;
    event: string;
    scribble?: ScribblePublicState;
    strokes?: ScribbleStroke[];
    guess?: ScribbleGuess;
  } | null>(null);
  const [roomPrivateDraft, setRoomPrivateDraft] = useState(false);
  const [roomPasswordDraft, setRoomPasswordDraft] = useState('');
  const [roomBannerTextDraft, setRoomBannerTextDraft] = useState('');
  const [roomBannerImageDraft, setRoomBannerImageDraft] = useState('');
  const [roomNotificationsDraft, setRoomNotificationsDraft] = useState(false);
  const [roomFilterDraft, setRoomFilterDraft] = useState(false);
  const [roomSettingsFilterDraft, setRoomSettingsFilterDraft] = useState(false);
  const [profanityWarning, setProfanityWarning] = useState<string | null>(null);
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
  const [roomSettingsNotificationsDraft, setRoomSettingsNotificationsDraft] = useState(false);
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
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(() =>
    typeof window !== 'undefined' ? loadNotificationPrefs() : DEFAULT_NOTIFICATION_PREFS
  );
  const notifPrefsRef = useRef<NotificationPreferences>(notifPrefs);
  const [badgeDraft, setBadgeDraft] = useState('');
  const [viewedImage, setViewedImage] = useState<LiveMedia | null>(null);
  const [pendingImage, setPendingImage] = useState<{
    file: File;
    previewUrl: string;
    viewOnce: boolean;
    targetContact: Contact | null;
    targetRoom: ChatRoomInfo | null;
  } | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [pendingImageError, setPendingImageError] = useState('');
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [profileTarget, setProfileTarget] = useState<string | null>(null);
  const [profileDetails, setProfileDetails] = useState<ProfileDetails | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileImageDraft, setProfileImageDraft] = useState('');
  const [usernameDraft, setUsernameDraft] = useState('');
  const [genderDraft, setGenderDraft] = useState<UserGender | ''>('');
  const [statusDraft, setStatusDraft] = useState<UserStatus>('free');
  const [birthDateDraft, setBirthDateDraft] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [impersonatingBot, setImpersonatingBot] = useState(false);
  const profileCloseTimerRef = useRef<number | null>(null);
  const [minimizedChatIds, setMinimizedChatIds] = useState<string[]>([]);
  const [chatClosing, setChatClosing] = useState(false);
  const chatCloseTimerRef = useRef<number | null>(null);
  const [effectsMenuOpen, setEffectsMenuOpen] = useState(false);
  const [activeEffect, setActiveEffect] = useState<ActiveScreenEffect | null>(null);
  const effectTimerRef = useRef<number | null>(null);
  const [typingPeers, setTypingPeers] = useState<Record<string, { username: string; expiresAt: number }>>({});
  const typingPruneTimerRef = useRef<number | null>(null);
  const lastTypingSentAtRef = useRef(0);
  const typingIdleTimerRef = useRef<number | null>(null);
  const typingTargetRef = useRef<{ kind: 'dm' | 'room'; id: string } | null>(null);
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
  const roomsRef = useRef<ChatRoomInfo[]>([]);
  const presenceClientIdRef = useRef('');
  const loadedConversationIds = useRef(new Set<string>());
  const loadedRoomIds = useRef(new Set<string>());
  const seenMessageIdsRef = useRef(new Set<string>());
  const gamesModRef = useRef<typeof import('@/lib/games') | null>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const lastScrollKeyRef = useRef('');
  const stickToBottomRef = useRef(true);
  const lastListHeightRef = useRef(0);
  const keyboardScrollTimersRef = useRef<number[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const notifContainerRef = useRef<HTMLDivElement>(null);
  const youtubeCardRef = useRef<HTMLElement>(null);
  const youtubeControlsRef = useRef<YouTubePlayerControls | null>(null);
  const youtubeSyncPeerIdRef = useRef<string | null>(null);
  const dmYtClientIdRef = useRef('');
  const dmYtSinceRef = useRef('');
  const dmYtSeenIdsRef = useRef<Set<string>>(new Set());
  const applyDmYoutubeSyncRef = useRef<(fromUserId: string, sync: Record<string, unknown>) => void>(() => {});
  const youtubeDragRef = useRef<{ startX: number; startY: number; originX: number; originY: number; width: number; height: number } | null>(
    null
  );
  const [recordingState, setRecordingState] = useState<VoiceRecordingState>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingActionRef = useRef<'send' | 'cancel' | null>(null);
  const recordingTickRef = useRef<number | null>(null);
  const recordingMimeRef = useRef<string>('audio/webm');
  const playedEffectIdsRef = useRef<Set<string>>(new Set());
  const recordedCancelRef = useRef<() => void>(() => {});
  const backHandlerRef = useRef<() => void>(() => {});
  const effectExpiryTimerRef = useRef<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const selectedContact = contacts.find(contact => contact.id === selectedId) || null;
  const selectedRoom = rooms.find(room => room.id === activeRoomId) || null;
  const resolvedChatBg = useMemo(
    () => resolveChatBackgroundUrl(siteTheme, resolvedTheme),
    [resolvedTheme, siteTheme]
  );

  useEffect(() => {
    let active = true;
    void fetch('/api/theme', { cache: 'no-store' })
      .then(async res => {
        if (!active || !res.ok) return;
        const data = (await res.json()) as { theme?: SiteThemeConfig };
        if (active && data.theme) {
          setSiteTheme(data.theme);
          writeCachedSiteTheme(data.theme);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const unreadContacts = useMemo(
    () =>
      !notifPrefs.dm.enabled
        ? []
        : contacts
            .filter(contact => contact.unreadCount > 0 && contact.id !== selectedId)
            .sort(
              (left, right) =>
                right.unreadCount - left.unreadCount ||
                (right.lastMessageAt || '').localeCompare(left.lastMessageAt || '') ||
                left.username.localeCompare(right.username)
            ),
    [contacts, selectedId, notifPrefs.dm.enabled]
  );
  const unreadTotal = unreadContacts.reduce((total, contact) => total + contact.unreadCount, 0);
  const unreadRooms = useMemo(
    () =>
      Object.values(roomNotifications)
        .filter(summary => summary.unreadCount > 0 && !(activeRoomId === summary.roomId && !selectedId))
        .map(summary => {
          const room = rooms.find(item => item.id === summary.roomId);
          return room ? { room, summary } : null;
        })
        .filter((item): item is { room: ChatRoomInfo; summary: RoomNotificationSummary } => item !== null)
        .sort((left, right) => right.summary.latestSentAt.localeCompare(left.summary.latestSentAt)),
    [roomNotifications, rooms, activeRoomId, selectedId]
  );

  useEffect(() => {
    const total = unreadTotal + unreadRooms.reduce((sum, item) => sum + item.summary.unreadCount, 0);
    const nav = navigator as Navigator & {
      setAppBadge?: (contents?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (total > 0) {
      void nav.setAppBadge?.(total).catch(() => {});
    } else {
      void nav.clearAppBadge?.().catch(() => {});
    }
  }, [unreadRooms, unreadTotal]);
  const visibleContacts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (peopleTab === 'all') {
      return query ? contacts.filter(contact => contact.username.toLowerCase().includes(query)) : contacts;
    }
    return contacts
      .filter(contact => (contact.lastMessage || messages[contact.id]?.length) && contact.username.toLowerCase().includes(query))
      .sort(
        (left, right) =>
          Number(onlineIds.has(right.id)) - Number(onlineIds.has(left.id)) ||
          right.unreadCount - left.unreadCount ||
          left.username.localeCompare(right.username)
      );
  }, [contacts, messages, onlineIds, peopleTab, search]);

  const activeMessages = selectedId ? messages[selectedId] || [] : selectedRoom ? roomMessages[selectedRoom.id] || [] : [];
  const minimizedContacts = useMemo(
    () =>
      minimizedChatIds
        .map(id => contacts.find(contact => contact.id === id))
        .filter((contact): contact is Contact => contact !== undefined && contact.id !== selectedId),
    [contacts, minimizedChatIds, selectedId]
  );
  const activeTypers = useMemo(() => {
    if (selectedId) {
      const entry = typingPeers[`dm:${selectedId}`];
      return entry ? [entry.username] : [];
    }
    if (selectedRoom) {
      const prefix = `room:${selectedRoom.id}:`;
      return Object.entries(typingPeers)
        .filter(([key]) => key.startsWith(prefix))
        .map(([, value]) => value.username);
    }
    return [];
  }, [selectedId, selectedRoom, typingPeers]);

  const typingUserIds = useMemo(() => {
    const ids = new Set<string>();
    for (const key of Object.keys(typingPeers)) {
      if (key.startsWith('dm:')) ids.add(key.slice(3));
    }
    return ids;
  }, [typingPeers]);

  const upcomingBirthdays = useMemo(
    () =>
      contacts
        .filter(contact => contact.birthday)
        .map(contact => {
          const [month, day] = (contact.birthday as string).split('-').map(Number);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          let next = new Date(today.getFullYear(), month - 1, day);
          if (next < today) next = new Date(today.getFullYear() + 1, month - 1, day);
          return { contact, next, days: Math.round((next.getTime() - today.getTime()) / 86_400_000) };
        })
        .filter(item => item.days >= 0 && item.days <= 7)
        .sort((left, right) => left.days - right.days),
    [contacts]
  );

  const markConversationRead = (peerId: string) => {
    const realtime = socketRef.current;
    if (realtime instanceof WebSocket && realtime.readyState === WebSocket.OPEN) {
      realtime.send(JSON.stringify({ type: 'chat:read', userId: peerId }));
    }
  };

  const clearAllNotifications = () => {
    const targets = unreadContacts.map(contact => contact.id);
    setNotifOpen(false);
    setRoomNotifications({});
    if (!targets.length) return;
    const targetSet = new Set(targets);
    setContacts(current => current.map(contact => (targetSet.has(contact.id) ? { ...contact, unreadCount: 0 } : contact)));
    for (const peerId of targets) {
      markConversationRead(peerId);
      if (token) {
        void fetch(`/api/chat/conversations/${peerId}`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
    }
  };

  const cleanupVoiceRecorder = useCallback(() => {
    recordingActionRef.current = 'cancel';
    if (recordingTickRef.current) {
      window.clearInterval(recordingTickRef.current);
      recordingTickRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore recorder already stopped errors.
      }
    }
    mediaRecorderRef.current = null;
    const stream = mediaStreamRef.current;
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    recordingChunksRef.current = [];
    setRecordingSeconds(0);
    setRecordingState('idle');
  }, []);

  const persistPlayedEffects = useCallback((userId: string, nextSet: Set<string>) => {
    try {
      const compact = Array.from(nextSet).slice(-120);
      localStorage.setItem(`goszip-played-effects:${userId}`, JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors.
    }
  }, []);

  const showScreenEffect = useCallback((emoji: string) => {
    const clean = emoji.trim();
    if (!clean) return;
    const matched = CHAT_EFFECTS.find(item => item.emoji === clean);
    const aura = matched
      ? matched.aura
      : ['❤️', '😘', '🫶', '💘', '💕', '💖', '😍'].includes(clean)
        ? 'love'
        : ['😡', '🤬', '💢', '⚡'].includes(clean)
          ? 'angry'
          : ['🎊', '🥳', '🎉'].includes(clean)
            ? 'confetti'
            : 'cool';
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setActiveEffect({ id, emoji: clean, aura });
    if (effectTimerRef.current) window.clearTimeout(effectTimerRef.current);
    effectTimerRef.current = window.setTimeout(() => {
      effectTimerRef.current = null;
      setActiveEffect(current => (current?.id === id ? null : current));
    }, 3650);
  }, []);

  const scheduleTypingPrune = useCallback((nextPeers: Record<string, { username: string; expiresAt: number }>) => {
    if (typingPruneTimerRef.current) {
      window.clearTimeout(typingPruneTimerRef.current);
      typingPruneTimerRef.current = null;
    }
    const entries = Object.values(nextPeers);
    if (!entries.length) return;
    const earliest = Math.min(...entries.map(item => item.expiresAt));
    const delay = Math.max(120, earliest - Date.now() + 30);
    typingPruneTimerRef.current = window.setTimeout(() => {
      typingPruneTimerRef.current = null;
      const now = Date.now();
      setTypingPeers(current => {
        const filtered: Record<string, { username: string; expiresAt: number }> = {};
        let changed = false;
        for (const [key, value] of Object.entries(current)) {
          if (value.expiresAt > now) filtered[key] = value;
          else changed = true;
        }
        if (!changed) return current;
        return filtered;
      });
    }, delay);
  }, []);

  useEffect(() => {
    scheduleTypingPrune(typingPeers);
  }, [typingPeers, scheduleTypingPrune]);

  const stopTyping = useCallback(() => {
    if (typingIdleTimerRef.current) {
      window.clearTimeout(typingIdleTimerRef.current);
      typingIdleTimerRef.current = null;
    }
    const target = typingTargetRef.current;
    typingTargetRef.current = null;
    lastTypingSentAtRef.current = 0;
    if (!target) return;
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      if (target.kind === 'dm') {
        socket.send(JSON.stringify({ type: 'chat:typing', recipientId: target.id, isTyping: false }));
      } else {
        socket.send(JSON.stringify({ type: 'room:typing', roomId: target.id, isTyping: false }));
      }
    }
  }, []);

  const emitTyping = useCallback(
    (hasContent: boolean) => {
      if (!hasContent) {
        stopTyping();
        return;
      }
      const currentDm = selectedIdRef.current;
      const currentRoom = currentDm ? null : activeRoomIdRef.current;
      const nextTarget: { kind: 'dm' | 'room'; id: string } | null = currentDm
        ? { kind: 'dm', id: currentDm }
        : currentRoom
          ? { kind: 'room', id: currentRoom }
          : null;
      if (!nextTarget) return;
      const prev = typingTargetRef.current;
      if (prev && (prev.kind !== nextTarget.kind || prev.id !== nextTarget.id)) {
        stopTyping();
      }
      typingTargetRef.current = nextTarget;
      const now = Date.now();
      const socket = socketRef.current;
      if (socket?.readyState === WebSocket.OPEN && (!typingIdleTimerRef.current || now - lastTypingSentAtRef.current >= 1800)) {
        lastTypingSentAtRef.current = now;
        if (nextTarget.kind === 'dm') {
          socket.send(JSON.stringify({ type: 'chat:typing', recipientId: nextTarget.id, isTyping: true }));
        } else {
          socket.send(JSON.stringify({ type: 'room:typing', roomId: nextTarget.id, isTyping: true }));
        }
      }
      if (typingIdleTimerRef.current) window.clearTimeout(typingIdleTimerRef.current);
      typingIdleTimerRef.current = window.setTimeout(() => {
        stopTyping();
      }, 2400);
    },
    [stopTyping]
  );

  useEffect(
    () => () => {
      if (effectTimerRef.current) window.clearTimeout(effectTimerRef.current);
      if (effectExpiryTimerRef.current) window.clearTimeout(effectExpiryTimerRef.current);
      if (chatCloseTimerRef.current) window.clearTimeout(chatCloseTimerRef.current);
      if (typingPruneTimerRef.current) window.clearTimeout(typingPruneTimerRef.current);
      if (typingIdleTimerRef.current) window.clearTimeout(typingIdleTimerRef.current);
      cleanupVoiceRecorder();
    },
    [cleanupVoiceRecorder]
  );

  useEffect(() => {
    if (!user?.id) {
      playedEffectIdsRef.current = new Set();
      return;
    }
    try {
      const raw = localStorage.getItem(`goszip-played-effects:${user.id}`);
      const parsed = raw ? JSON.parse(raw) : [];
      playedEffectIdsRef.current = new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
    } catch {
      playedEffectIdsRef.current = new Set();
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !selectedId || chatClosing) return;
    const thread = messages[selectedId] || [];
    if (!thread.length) return;
    const now = Date.now();
    const unseen = thread.filter(item => {
      if (!item.effect) return false;
      if (item.expiresAt && new Date(item.expiresAt).getTime() <= now) return false;
      return !playedEffectIdsRef.current.has(item.id);
    });
    if (!unseen.length) return;
    unseen.forEach(item => playedEffectIdsRef.current.add(item.id));
    persistPlayedEffects(user.id, playedEffectIdsRef.current);
    const latestEffect = unseen[unseen.length - 1].effect;
    if (latestEffect) {
      window.requestAnimationFrame(() => showScreenEffect(latestEffect));
    }
  }, [messages, selectedId, chatClosing, user?.id, persistPlayedEffects, showScreenEffect]);

  useEffect(() => {
    if (effectExpiryTimerRef.current) {
      window.clearTimeout(effectExpiryTimerRef.current);
      effectExpiryTimerRef.current = null;
    }
    const now = Date.now();
    let earliest = Infinity;
    let hasExpired = false;

    const inspectList = (items: ChatMessage[]) => {
      for (const item of items) {
        if (item.effect && item.expiresAt) {
          const ts = new Date(item.expiresAt).getTime();
          if (ts <= now) hasExpired = true;
          else if (ts < earliest) earliest = ts;
        }
        if (item.media?.expiresAt) {
          const ts = new Date(item.media.expiresAt).getTime();
          if (ts <= now) hasExpired = true;
          else if (ts < earliest) earliest = ts;
        }
      }
    };

    Object.values(messages).forEach(inspectList);
    Object.values(roomMessages).forEach(inspectList);

    const pruneExpired = () => {
      const cutoff = Date.now();
      const filterMessages = (items: ChatMessage[]) => {
        let changed = false;
        const next: ChatMessage[] = [];
        for (const item of items) {
          if (item.effect && item.expiresAt && new Date(item.expiresAt).getTime() <= cutoff) {
            changed = true;
            continue;
          }
          if (item.media?.expiresAt && new Date(item.media.expiresAt).getTime() <= cutoff) {
            changed = true;
            next.push({ ...item, media: undefined });
            continue;
          }
          next.push(item);
        }
        return changed ? next : items;
      };

      setMessages(current => {
        let anyChanged = false;
        const next: Record<string, ChatMessage[]> = {};
        for (const [key, items] of Object.entries(current)) {
          const pruned = filterMessages(items);
          if (pruned !== items) anyChanged = true;
          next[key] = pruned;
        }
        return anyChanged ? next : current;
      });

      setRoomMessages(current => {
        let anyChanged = false;
        const next: Record<string, ChatMessage[]> = {};
        for (const [key, items] of Object.entries(current)) {
          const pruned = filterMessages(items);
          if (pruned !== items) anyChanged = true;
          next[key] = pruned;
        }
        return anyChanged ? next : current;
      });
    };

    if (hasExpired) {
      effectExpiryTimerRef.current = window.setTimeout(pruneExpired, 0);
    } else if (Number.isFinite(earliest)) {
      const delay = Math.max(500, Math.min(earliest - now + 150, 2_147_483_647));
      effectExpiryTimerRef.current = window.setTimeout(pruneExpired, delay);
    }
  }, [messages, roomMessages]);

  useEffect(() => {
    if (!shareMenuOpen && !effectsMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('[data-composer-menu]')) {
        setShareMenuOpen(false);
        setEffectsMenuOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShareMenuOpen(false);
        setEffectsMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [shareMenuOpen, effectsMenuOpen]);

  useEffect(() => {
    const controller = new AbortController();
    const savedToken = localStorage.getItem('chatroom-token');
    let sessionToken = savedToken;
    let hasManagedToken = false;
    if (requestedBotId) {
      try {
        const managedToken = sessionStorage.getItem('goszip-managed-bot-token');
        if (managedToken) {
          sessionToken = managedToken;
          hasManagedToken = true;
        }
      } catch {
        hasManagedToken = false;
      }
      if (!hasManagedToken) {
        router.replace('/admin');
        return () => controller.abort();
      }
    }
    if (!sessionToken) {
      queueMicrotask(() => {
        if (!controller.signal.aborted) setSessionLoading(false);
      });
      return () => controller.abort();
    }
    fetch('/api/auth/session', { headers: { Authorization: `Bearer ${sessionToken}` } })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || !data.user) throw new Error('Session expired');
        if (controller.signal.aborted) return;
        if (requestedBotId && data.user.id !== requestedBotId) {
          throw new Error('Managed profile does not match the requested chat.');
        }
        if (requestedBotId) {
          setContacts([]);
          contactsRef.current = [];
          setOnlineIds(new Set());
          setMessages({});
          setRooms([]);
          roomsRef.current = [];
          setRoomMessages({});
          setSelectedId(null);
          selectedIdRef.current = null;
          setActiveRoomId(null);
          activeRoomIdRef.current = null;
          setMinimizedChatIds([]);
          loadedConversationIds.current.clear();
          loadedRoomIds.current.clear();
          seenMessageIdsRef.current.clear();
          setRoomNotifications({});
        }
        setToken(sessionToken);
        setUser(data.user);
        setManagedBotSession(Boolean(requestedBotId && hasManagedToken && data.user.id === requestedBotId));
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        if (hasManagedToken) {
          try {
            sessionStorage.removeItem('goszip-managed-bot-token');
          } catch {
            // Ignore storage restrictions.
          }
          router.replace('/admin');
        } else {
          localStorage.removeItem('chatroom-token');
          onSessionInvalid?.();
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSessionLoading(false);
      });
    return () => controller.abort();
  }, [onSessionInvalid, requestedBotId, router]);

  const { playNotificationSound } = useBackgroundKeepalive({
    user,
    token,
    youtubePlayer,
    onSyncPermission: setNotifPermission,
  });

  useEffect(() => {
    socketStatusRef.current = socketStatus;
  }, [socketStatus]);

  useEffect(() => {
    contactsRef.current = contacts;
  }, [contacts]);

  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);

  useEffect(() => {
    youtubeSyncPeerIdRef.current = youtubeSyncPeerId;
  }, [youtubeSyncPeerId]);

  const emitDmYoutubeSync = useCallback(
    (
      targetPeerId: string | null,
      sync: {
        action: 'open' | 'play' | 'pause' | 'seek' | 'prev' | 'next' | 'close';
        video?: SharedYouTube;
        time?: number;
        playlistIndex?: number;
        syncId?: string;
      }
    ) => {
      if (!targetPeerId || selectedIdRef.current !== targetPeerId || !token || !user?.id) return;
      const syncId = sync.syncId || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const payload = { ...sync, syncId };
      dmYtSeenIdsRef.current.add(syncId);

      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(
          JSON.stringify({
            type: 'dm:youtube:sync',
            recipientId: targetPeerId,
            sync: payload,
          })
        );
      }

      if (!dmYtClientIdRef.current) {
        dmYtClientIdRef.current =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `dm-yt-${Date.now()}`;
      }
      const dmRoomId = `dm-yt-${[user.id, targetPeerId].sort().join('-')}`;
      void fetch('/api/live/signal', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'dm:youtube:sync',
          roomId: dmRoomId,
          socketId: dmYtClientIdRef.current,
          targetSocketId: targetPeerId,
          payload,
        }),
        cache: 'no-store',
      }).catch(() => {});
    },
    [token, user?.id]
  );

  useEffect(() => {
    applyDmYoutubeSyncRef.current = (fromUserId: string, sync: Record<string, unknown>) => {
      if (selectedIdRef.current !== fromUserId) return;
      const syncId = typeof sync.syncId === 'string' ? sync.syncId : '';
      if (syncId) {
        if (dmYtSeenIdsRef.current.has(syncId)) return;
        dmYtSeenIdsRef.current.add(syncId);
      }
      const action = typeof sync.action === 'string' ? sync.action : '';
      if (!action) return;

      if (action === 'open' && sync.video && typeof sync.video === 'object') {
        const video = sync.video as SharedYouTube;
        setYoutubeSyncPeerId(fromUserId);
        setYoutubePlayer(video);
        setYoutubePlayerMinimized(false);
        setYoutubePlaying(true);
        setYoutubePreview(null);
      } else if (action === 'play') {
        if (typeof sync.time === 'number') {
          youtubeControlsRef.current?.seekTo(sync.time);
        }
        youtubeControlsRef.current?.play();
        setYoutubePlaying(true);
      } else if (action === 'pause') {
        if (typeof sync.time === 'number') {
          youtubeControlsRef.current?.seekTo(sync.time);
        }
        youtubeControlsRef.current?.pause();
        setYoutubePlaying(false);
      } else if (action === 'seek' && typeof sync.time === 'number') {
        youtubeControlsRef.current?.seekTo(sync.time);
      } else if (action === 'prev') {
        if (typeof sync.playlistIndex === 'number') {
          youtubeControlsRef.current?.playVideoAt(sync.playlistIndex);
        } else {
          youtubeControlsRef.current?.prev();
        }
        setYoutubePlaying(true);
      } else if (action === 'next') {
        if (typeof sync.playlistIndex === 'number') {
          youtubeControlsRef.current?.playVideoAt(sync.playlistIndex);
        } else {
          youtubeControlsRef.current?.next();
        }
        setYoutubePlaying(true);
      } else if (action === 'close') {
        setYoutubePlayer(null);
        setYoutubeSyncPeerId(null);
        setYoutubePos(null);
        setYoutubePlayerMinimized(false);
        setYoutubePlaying(true);
      }
    };
  }, []);

  // Cross-instance backup sync only while that personal chat is open
  useEffect(() => {
    if (!selectedId || !token || !user?.id) return;
    const activePeerId = selectedId;
    if (!dmYtClientIdRef.current) {
      dmYtClientIdRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `dm-yt-${Date.now()}`;
    }
    if (!dmYtSinceRef.current) {
      dmYtSinceRef.current = new Date(Date.now() - 3000).toISOString();
    }
    const dmRoomId = `dm-yt-${[user.id, activePeerId].sort().join('-')}`;
    let active = true;

    const timer = window.setInterval(() => {
      if (!active || document.visibilityState === 'hidden') return;
      void fetch(
        `/api/live/signal?roomId=${encodeURIComponent(dmRoomId)}&socketId=${encodeURIComponent(dmYtClientIdRef.current)}&since=${encodeURIComponent(dmYtSinceRef.current)}`,
        { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } }
      )
        .then(res => (res.ok ? res.json() : null))
        .then(
          (
            data: {
              events?: Array<{ id: string; type: string; fromUserId?: string; payload?: unknown }>;
              serverTime?: string;
            } | null
          ) => {
            if (!active || !data) return;
            if (data.serverTime) dmYtSinceRef.current = data.serverTime;
            for (const ev of data.events || []) {
              if (ev.type === 'dm:youtube:sync' && ev.payload && typeof ev.payload === 'object') {
                applyDmYoutubeSyncRef.current(ev.fromUserId || activePeerId, ev.payload as Record<string, unknown>);
              }
            }
          }
        )
        .catch(() => {});
    }, socketStatusRef.current === 'connected' ? 3000 : 1000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [selectedId, token, user?.id]);

  const sendYoutubeCommand = useCallback(
    (func: 'playVideo' | 'pauseVideo' | 'nextVideo' | 'previousVideo') => {
      const controls = youtubeControlsRef.current;
      const peerId = youtubeSyncPeerIdRef.current;
      if (func === 'playVideo') {
        controls?.play();
        setYoutubePlaying(true);
        emitDmYoutubeSync(peerId, { action: 'play', time: controls?.getCurrentTime() ?? 0 });
      } else if (func === 'pauseVideo') {
        controls?.pause();
        setYoutubePlaying(false);
        emitDmYoutubeSync(peerId, { action: 'pause', time: controls?.getCurrentTime() ?? 0 });
      } else if (func === 'nextVideo') {
        controls?.next();
        setYoutubePlaying(true);
        window.setTimeout(() => {
          emitDmYoutubeSync(peerId, {
            action: 'next',
            playlistIndex: controls?.getPlaylistIndex(),
          });
        }, 120);
      } else if (func === 'previousVideo') {
        controls?.prev();
        setYoutubePlaying(true);
        window.setTimeout(() => {
          emitDmYoutubeSync(peerId, {
            action: 'prev',
            playlistIndex: controls?.getPlaylistIndex(),
          });
        }, 120);
      }
    },
    [emitDmYoutubeSync]
  );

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
    keyboardScrollTimersRef.current = [40, 140, 280, 440].map(delay => window.setTimeout(() => pinListToBottom(), delay));
  }, [pinListToBottom]);

  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    let lastVvHeight = vv ? Math.round(vv.height) : window.innerHeight;
    let lastVvTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
    const syncViewport = () => {
      const currentHeight = vv ? Math.floor(vv.height) : window.innerHeight;
      const currentTop = vv ? Math.max(0, Math.floor(vv.offsetTop)) : 0;
      if (vv) {
        root.style.setProperty('--chat-vh', `${currentHeight}px`);
        root.style.setProperty('--chat-top', `${currentTop}px`);
      }
      if (stickToBottomRef.current) {
        window.requestAnimationFrame(() => pinListToBottom());
        if (currentHeight < lastVvHeight || currentTop !== lastVvTop) {
          scheduleKeyboardBottomPin();
        }
      }
      lastVvHeight = currentHeight;
      lastVvTop = currentTop;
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
      root.style.removeProperty('--chat-top');
    };
  }, [pinListToBottom, scheduleKeyboardBottomPin]);

  useEffect(() => {
    if (activeTypers.length > 0 && stickToBottomRef.current) {
      window.requestAnimationFrame(() => pinListToBottom());
    }
  }, [activeTypers.length, pinListToBottom]);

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
        y: Math.min(maxY, Math.max(8, drag.originY + (event.clientY - drag.startY))),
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

  const wsUserId = user?.id ?? '';

  useEffect(() => {
    if (!user || !token) return;
    let cancelled = false;
    let disposeRealtime: () => void = () => {};
    let syncingUsers = false;

    const applyUsersRoster = (usersList: Array<Omit<Contact, 'unreadCount' | 'lastMessage' | 'lastMessageAt'>>) => {
      setContacts(current => {
        const previousMap = new Map(current.map(contact => [contact.id, contact]));
        return sortUsersByRank(
          usersList.map(item => {
            const prev = previousMap.get(item.id);
            return {
              ...item,
              lastActive: prev?.lastActive && (!item.lastActive || prev.lastActive > item.lastActive) ? prev.lastActive : item.lastActive,
              unreadCount: prev?.unreadCount || 0,
              lastMessage: prev?.lastMessage,
              lastMessageAt: prev?.lastMessageAt,
            };
          })
        );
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

    const syncRoomsList = async () => {
      if (cancelled) return;
      try {
        const response = await fetch('/api/chat/rooms', { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled && data.success && Array.isArray(data.rooms)) {
          setRooms(data.rooms);
        }
      } catch {
        // Next refresh will recover.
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
      const previewText =
        message.text ||
        (message.effect
          ? message.effect
          : message.media?.kind === 'audio'
            ? 'Voice message'
            : message.media?.kind === 'image'
              ? 'Shared an image'
              : message.game
                ? 'Started a game'
                : 'New message');
      const isWindowFocused = typeof document !== 'undefined' && !document.hidden && document.hasFocus();
      if (!alreadySeen && message.senderId !== user.id && (!isCurrentThread || !isWindowFocused) && notifPrefsRef.current.dm.enabled) {
        const senderAvatar = contactsRef.current.find(c => c.id === message.senderId)?.profileImage;
        playNotificationSound(
          message.senderUsername,
          previewText,
          peerId,
          notifPrefsRef.current.dm.sound,
          {
            chatId: peerId,
            url: `/chat?chat=${encodeURIComponent(peerId)}`,
          },
          senderAvatar
        );
      }
      if (!contactsRef.current.some(contact => contact.id === peerId)) {
        void syncUsersList();
      }
      setMessages(current => {
        const existing = current[peerId] || [];
        const map = new Map<string, ChatMessage>();
        for (const item of existing) map.set(item.id, item);
        map.set(message.id, message);
        const ordered = Array.from(map.values()).sort(
          (left, right) => new Date(left.sentAt).getTime() - new Date(right.sentAt).getTime() || left.id.localeCompare(right.id)
        );
        return { ...current, [peerId]: ordered };
      });
      setContacts(current =>
        current.map(contact => {
          if (contact.id !== peerId) return contact;
          return {
            ...contact,
            lastMessage: previewText,
            lastMessageAt: message.sentAt,
            unreadCount: message.senderId === user.id || isCurrentThread ? 0 : alreadySeen ? contact.unreadCount : contact.unreadCount + 1,
          };
        })
      );
      setTypingPeers(current => {
        const key = `dm:${message.senderId}`;
        if (!(key in current)) return current;
        const next = { ...current };
        delete next[key];
        return next;
      });
      if (message.senderId !== user.id && isCurrentThread) {
        markConversationRead(peerId);
      }
    };

    const handleRoomMessage = (roomId: string, message: ChatMessage) => {
      const alreadySeen = seenMessageIdsRef.current.has(message.id);
      seenMessageIdsRef.current.add(message.id);
      setTypingPeers(current => {
        const key = `room:${roomId}:${message.senderId}`;
        if (!(key in current)) return current;
        const next = { ...current };
        delete next[key];
        return next;
      });
      setRoomMessages(current => {
        const existing = current[roomId] || [];
        const map = new Map<string, ChatMessage>();
        for (const item of existing) map.set(item.id, item);
        map.set(message.id, { ...message, roomId });
        const ordered = Array.from(map.values()).sort(
          (left, right) => new Date(left.sentAt).getTime() - new Date(right.sentAt).getTime() || left.id.localeCompare(right.id)
        );
        return { ...current, [roomId]: ordered };
      });
      const targetRoom = roomsRef.current.find(room => room.id === roomId);
      const isWindowFocused = typeof document !== 'undefined' && !document.hidden && document.hasFocus();
      const viewingRoom = !selectedIdRef.current && activeRoomIdRef.current === roomId && isWindowFocused;
      const escapedUsername = user.username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const isMentioned =
        message.senderId !== user.id &&
        Boolean(message.text) &&
        new RegExp(`(?:^|\\s)@${escapedUsername}(?=$|[^a-zA-Z0-9_])`, 'i').test(message.text);
      const mentionAllowed = isMentioned && notifPrefsRef.current.mentions.enabled;
      const roomAllowed = Boolean(
        targetRoom && !targetRoom.isDefault && targetRoom.notificationsEnabled && notifPrefsRef.current.rooms.enabled
      );
      if (!alreadySeen && message.senderId !== user.id && targetRoom && !viewingRoom && (mentionAllowed || roomAllowed)) {
        const msgPreview =
          message.text?.trim() ||
          (message.media?.kind === 'audio'
            ? 'Voice message'
            : message.media?.kind === 'image'
              ? 'Shared an image'
              : message.game
                ? 'Started a game'
                : 'New message');
        const soundAllowed = mentionAllowed ? notifPrefsRef.current.mentions.sound : notifPrefsRef.current.rooms.sound;
        const senderAvatar = message.anonymous
          ? undefined
          : contactsRef.current.find(c => c.id === message.senderId)?.profileImage;
        playNotificationSound(
          `#${targetRoom.name} · ${message.senderUsername}`,
          msgPreview,
          `room:${roomId}`,
          soundAllowed,
          {
            roomId,
            url: `/chat?room=${encodeURIComponent(roomId)}`,
          },
          senderAvatar
        );
        setRoomNotifications(current => {
          const prev = current[roomId];
          const nextSenders = [
            { userId: message.senderId, username: message.senderUsername },
            ...(prev?.senders || []).filter(sender => sender.userId !== message.senderId),
          ].slice(0, 6);
          return {
            ...current,
            [roomId]: {
              roomId,
              unreadCount: (prev?.unreadCount || 0) + 1,
              senders: nextSenders,
              latestSenderUsername: message.senderUsername,
              latestText: msgPreview,
              latestSentAt: message.sentAt,
            },
          };
        });
      }
    };

    const handleUnread = (notice: { userId: string; unreadCount: number }) => {
      if (selectedIdRef.current === notice.userId) return;
      setContacts(current =>
        current.map(contact => (contact.id === notice.userId ? { ...contact, unreadCount: notice.unreadCount } : contact))
      );
    };

    const syncThreadMessages = (existing: ChatMessage[], incoming: ChatMessage[], roomId?: string) => {
      const now = Date.now();
      const map = new Map<string, ChatMessage>();
      for (const item of existing) {
        if (item.pending) {
          map.set(item.id, roomId ? { ...item, roomId } : item);
        }
      }
      for (const item of incoming) {
        if (item.effect && item.expiresAt && new Date(item.expiresAt).getTime() <= now) continue;
        seenMessageIdsRef.current.add(item.id);
        map.set(item.id, roomId ? { ...item, roomId } : item);
      }
      const next = Array.from(map.values()).sort(
        (left, right) => new Date(left.sentAt).getTime() - new Date(right.sentAt).getTime() || left.id.localeCompare(right.id)
      );

      if (
        existing.length === next.length &&
        existing.every((prev, idx) => {
          const cur = next[idx];
          return (
            prev.id === cur.id &&
            prev.pending === cur.pending &&
            prev.media?.viewOnceConsumed === cur.media?.viewOnceConsumed &&
            JSON.stringify(prev.game ?? null) === JSON.stringify(cur.game ?? null)
          );
        })
      ) {
        return existing;
      }
      return next;
    };

    let syncingThread = false;
    const syncActiveThread = async (syncSummary = true) => {
      if (syncingThread || cancelled) return;
      syncingThread = true;
      try {
        const peerId = selectedIdRef.current;
        const roomId = activeRoomIdRef.current;
        if (peerId) {
          const response = await fetch('/api/chat/conversations/' + peerId, {
            cache: 'no-store',
            headers: { Authorization: 'Bearer ' + token },
          });
          const data = await response.json();
          if (!cancelled && data.success && Array.isArray(data.messages)) {
            setMessages(current => {
              const prev = current[peerId] || [];
              const next = syncThreadMessages(prev, data.messages);
              return next === prev ? current : { ...current, [peerId]: next };
            });
            if (syncSummary) {
              await fetch('/api/chat/conversations/' + peerId, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token } });
              setContacts(current => current.map(contact => (contact.id === peerId ? { ...contact, unreadCount: 0 } : contact)));
            }
          }
        }
        if (roomId) {
          const response = await fetch(`/api/chat/rooms/${roomId}/messages`, {
            cache: 'no-store',
            headers: { Authorization: `Bearer ${token}` },
          });
          const data = await response.json();
          if (!cancelled && data.success && Array.isArray(data.messages)) {
            setRoomMessages(current => {
              const prev = current[roomId] || [];
              const next = syncThreadMessages(prev, data.messages, roomId);
              return next === prev ? current : { ...current, [roomId]: next };
            });
          }
        }
        if (!syncSummary) return;
        const convResponse = await fetch('/api/chat/conversations', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        });
        const convData = await convResponse.json();
        if (!cancelled && convData.success && Array.isArray(convData.conversations)) {
          const summaryMap = new Map<string, ConversationSummary>(
            convData.conversations.map((conversation: ConversationSummary) => [conversation.userId, conversation])
          );
          let latestUnreadNotice: { username: string; text: string; userId: string; profileImage?: string } | null = null;
          setContacts(current =>
            current.map(contact => {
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
                  userId: contact.id,
                  profileImage: contact.profileImage,
                };
              }
              return {
                ...contact,
                unreadCount: nextUnread,
                lastMessage: summary.lastMessage?.text ?? contact.lastMessage,
                lastMessageAt: summary.lastMessage?.sentAt ?? contact.lastMessageAt,
              };
            })
          );
          if (latestUnreadNotice && notifPrefsRef.current.dm.enabled) {
            const notice = latestUnreadNotice as {
              username: string;
              text: string;
              userId: string;
              profileImage?: string;
            };
            playNotificationSound(
              notice.username,
              notice.text,
              notice.userId,
              notifPrefsRef.current.dm.sound,
              {
                chatId: notice.userId,
                url: `/chat?chat=${encodeURIComponent(notice.userId)}`,
              },
              notice.profileImage
            );
          }
        }
      } catch {
        // Next sync or socket poll will recover missed updates.
      } finally {
        syncingThread = false;
      }
    };

    const presenceClientId = crypto.randomUUID();
    presenceClientIdRef.current = presenceClientId;
    const clearPresence = (event?: PageTransitionEvent) => {
      if (event?.persisted) return;
      void fetch('/api/chat/presence', {
        method: 'DELETE',
        keepalive: true,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: presenceClientId }),
      });
    };

    let reconnectDelay = 1000;
    let reconnectTimer: number | undefined;
    let heartbeatTimer: number | undefined;
    const endpoint = new URL('/api/chat/realtime', window.location.origin);
    endpoint.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

    const refreshPresence = async () => {
      try {
        const response = await fetch('/api/chat/presence', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId: presenceClientId,
            activeRoomId: selectedIdRef.current ? '' : activeRoomIdRef.current,
            activeConversationId: selectedIdRef.current || '',
          }),
        });
        if (!response.ok) return;
        const data = await response.json();
        if (Array.isArray(data.userIds)) {
          handlePresence(data.userIds, Array.isArray(data.roomOnlineCounts) ? data.roomOnlineCounts : undefined);
        }
      } catch {
        // Socket and the next heartbeat can recover presence.
      }
    };

    const connect = () => {
      if (cancelled) return;
      if (socketRef.current && (socketRef.current.readyState === WebSocket.OPEN || socketRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }
      setSocketStatus('connecting');
      const socket = new WebSocket(endpoint);
      socketRef.current = socket;
      socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'auth', token }));
      };
      socket.onmessage = event => {
        try {
          const message = JSON.parse(String(event.data));
          if (message.type === 'auth:ok') {
            setSocketStatus('connected');
            setSocketIssue('');
            reconnectDelay = 1000;
            if (activeRoomIdRef.current && socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'room:join', roomId: activeRoomIdRef.current }));
            }
            socket.send(JSON.stringify({ type: 'chat:active', userId: selectedIdRef.current || '' }));
            void syncActiveThread();
            void refreshPresence();
            if (heartbeatTimer) window.clearInterval(heartbeatTimer);
            heartbeatTimer = window.setInterval(() => {
              if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'heartbeat' }));
            }, 30000);
          } else if (message.type === 'presence:list') {
            handlePresence(message.userIds || [], Array.isArray(message.roomOnlineCounts) ? message.roomOnlineCounts : undefined);
          } else if (message.type === 'users:sync') {
            if (Array.isArray(message.users)) applyUsersRoster(message.users);
          } else if (message.type === 'presence:update') {
            if (!message.online) {
              const lastActive = new Date().toISOString();
              setContacts(current => current.map(contact => (contact.id === message.userId ? { ...contact, lastActive } : contact)));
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
          } else if (message.type === 'chat:view-once:consumed' && typeof message.mediaId === 'string') {
            const consumedId = message.mediaId;
            const peerId = Array.isArray(message.peerIds) ? (message.peerIds as string[]).find(id => id !== user.id) : null;
            if (peerId) {
              setMessages(current => ({
                ...current,
                [peerId]: (current[peerId] || []).map(item =>
                  item.media && item.media.id === consumedId
                    ? { ...item, media: { ...item.media, url: '', viewOnce: true, viewOnceConsumed: true } }
                    : item
                ),
              }));
            }
          } else if (message.type === 'room:view-once:consumed' && typeof message.roomId === 'string' && typeof message.mediaId === 'string') {
            const consumedId = message.mediaId;
            setRoomMessages(current => ({
              ...current,
              [message.roomId]: (current[message.roomId] || []).map(item =>
                item.media && item.media.id === consumedId
                  ? { ...item, media: { ...item.media, url: '', viewOnce: true, viewOnceConsumed: true } }
                  : item
              ),
            }));
          } else if (message.type === 'chat:message:updated' && message.message) {
            const updated = message.message as ChatMessage;
            const peerId = updated.senderId === user.id ? updated.recipientId : updated.senderId;
            setMessages(current => ({
              ...current,
              [peerId]: (current[peerId] || []).map(item => (item.id === updated.id ? updated : item)),
            }));
          } else if (message.type === 'room:message:updated' && typeof message.roomId === 'string' && message.message) {
            const updated = { ...(message.message as ChatMessage), roomId: message.roomId };
            setRoomMessages(current => ({
              ...current,
              [message.roomId]: (current[message.roomId] || []).map(item => (item.id === updated.id ? updated : item)),
            }));
          } else if (message.type === 'scribble:event' && typeof message.roomId === 'string') {
            const nextScribble = message.scribble as ScribblePublicState | undefined;
            if (message.event === 'state' && nextScribble?.status) {
              setRooms(current =>
                current.map(r => (r.id === message.roomId ? { ...r, scribbleStatus: nextScribble.status } : r))
              );
            }
            setScribbleEvent({
              roomId: message.roomId,
              event: String(message.event || ''),
              scribble: nextScribble,
              strokes: message.strokes as ScribbleStroke[] | undefined,
              guess: message.guess as ScribbleGuess | undefined,
            });
          } else if (message.type === 'room:scribble:status' && typeof message.roomId === 'string') {
            const nextStatus = message.status as 'waiting' | 'playing' | 'ended';
            setRooms(current =>
              current.map(r => (r.id === message.roomId ? { ...r, scribbleStatus: nextStatus } : r))
            );
          } else if (message.type === 'dm:youtube:sync' && typeof message.fromUserId === 'string' && message.sync && typeof message.sync === 'object') {
            applyDmYoutubeSyncRef.current(message.fromUserId, message.sync as Record<string, unknown>);
          } else if (message.type === 'live:invite' && typeof message.roomCode === 'string') {
            const fromUsername = String(message.fromUsername || 'Someone');
            const inviteMode = String(message.mode || 'video');
            setLiveInviteBanner({
              fromUsername,
              roomCode: message.roomCode,
              mode: inviteMode,
            });
            const inviterAvatar = contactsRef.current.find(c => c.id === message.fromUserId)?.profileImage;
            if (notifPrefsRef.current.dm.enabled) {
              playNotificationSound(
                `${fromUsername} · Live Invite`,
                `Invited you to a live ${inviteMode} session`,
                `invite:${message.roomCode}`,
                notifPrefsRef.current.dm.sound,
                { url: `/live/${encodeURIComponent(message.roomCode)}` },
                inviterAvatar
              );
            }
          } else if (message.type === 'admin:broadcast' && message.broadcast) {
            const b = message.broadcast as { id: string; title: string; body: string; sentByUsername: string };
            let alreadySeen = seenBroadcastIdsRef.current.has(b.id);
            if (!alreadySeen) {
              seenBroadcastIdsRef.current.add(b.id);
              try {
                const raw = localStorage.getItem('goszip-seen-broadcasts');
                const parsed = raw ? (JSON.parse(raw) as string[]) : [];
                if (Array.isArray(parsed) && parsed.includes(b.id)) {
                  alreadySeen = true;
                } else {
                  const nextIds = [...(Array.isArray(parsed) ? parsed : []), b.id].slice(-40);
                  localStorage.setItem('goszip-seen-broadcasts', JSON.stringify(nextIds));
                }
              } catch {
                // Ignore storage restrictions.
              }
            }
            if (!alreadySeen) {
              setAdminBroadcast(b);
              playNotificationSound(b.title || 'GosZip Announcement', b.body, `broadcast:${b.id}`, true, {
                url: '/chat',
              });
            }
          } else if (message.type === 'chat:cleared') {
            if (message.all === true) {
              loadedConversationIds.current.clear();
              setMessages({});
              setContacts(current =>
                current.map(contact => ({ ...contact, unreadCount: 0, lastMessage: undefined, lastMessageAt: undefined }))
              );
            } else {
              const peerId = Array.isArray(message.userIds) ? (message.userIds as string[]).find(id => id !== user.id) : null;
              if (peerId) {
                loadedConversationIds.current.delete(peerId);
                setMessages(current => {
                  const next = { ...current };
                  delete next[peerId];
                  return next;
                });
                setContacts(current =>
                  current.map(contact => (contact.id === peerId ? { ...contact, unreadCount: 0, lastMessage: undefined, lastMessageAt: undefined } : contact))
                );
              }
            }
          } else if (message.type === 'rooms:cleared') {
            setRoomMessages({});
            setRoomNotifications({});
          } else if (message.type === 'theme:updated' && message.theme && typeof message.theme === 'object') {
            const incoming = message.theme as SiteThemeConfig;
            setSiteTheme(incoming);
            writeCachedSiteTheme(incoming);
          } else if (message.type === 'chat:unread') {
            handleUnread(message);
          } else if (message.type === 'chat:typing' && typeof message.userId === 'string') {
            const key = `dm:${message.userId}`;
            setTypingPeers(current => {
              if (!message.isTyping) {
                if (!(key in current)) return current;
                const next = { ...current };
                delete next[key];
                return next;
              }
              const next = {
                ...current,
                [key]: { username: String(message.username || 'Someone'), expiresAt: Date.now() + 4500 },
              };
              return next;
            });
          } else if (message.type === 'room:typing' && typeof message.roomId === 'string' && typeof message.userId === 'string') {
            const key = `room:${message.roomId}:${message.userId}`;
            setTypingPeers(current => {
              if (!message.isTyping) {
                if (!(key in current)) return current;
                const next = { ...current };
                delete next[key];
                return next;
              }
              const next = {
                ...current,
                [key]: { username: String(message.username || 'Someone'), expiresAt: Date.now() + 4500 },
              };
              return next;
            });
          } else if (message.type === 'user:status' && typeof message.userId === 'string' && typeof message.status === 'string') {
            const nextStatus = message.status as UserStatus;
            setContacts(current =>
              current.map(contact => (contact.id === message.userId ? { ...contact, status: nextStatus } : contact))
            );
            if (message.userId === user.id) {
              setUser(current => (current ? { ...current, status: nextStatus } : current));
            }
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
      void syncRoomsList();
      void syncActiveThread();
    };

    void refreshPresence();
    const presenceTimer = window.setInterval(() => {
      if (socketStatusRef.current !== 'connected') {
        void refreshPresence();
      }
    }, 35000);
    // A healthy WebSocket already streams message events. Avoid repeatedly
    // downloading the full active thread while it is connected; reconcile
    // from HTTP only during an outage, with the socket poll as a fallback.
    const fallbackSyncTimer = window.setInterval(() => {
      if (socketStatusRef.current === 'connected') return;
      void syncActiveThread();
      void syncRoomsList();
    }, 5000);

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
          if (workerTick % 4 === 0) {
            activeSocket.send(JSON.stringify({ type: 'heartbeat' }));
          }
        } else {
          connect();
          void syncActiveThread();
          if (workerTick % 4 === 0) void refreshPresence();
        }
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
      fetch('/api/chat/users', { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } }).then(response => response.json()),
      fetch('/api/chat/conversations', { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } }).then(response => response.json()),
      fetch('/api/chat/rooms', { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } }).then(response => response.json()),
    ])
      .then(
        async ([usersData, conversationsData, roomsData]: [
          { success: boolean; users: Array<Omit<Contact, 'unreadCount' | 'lastMessage'>> },
          { success: boolean; conversations: ConversationSummary[] },
          { success: boolean; rooms: ChatRoomInfo[] },
        ]) => {
          if (cancelled || !usersData.success) return;
          const summaries = new Map(conversationsData.conversations.map(conversation => [conversation.userId, conversation]));
          const nextContacts = sortUsersByRank(
            usersData.users.map((contact: Omit<Contact, 'unreadCount' | 'lastMessage'>) => {
              const summary = summaries.get(contact.id);
              return { ...contact, unreadCount: summary?.unreadCount || 0, lastMessage: summary?.lastMessage?.text, lastMessageAt: summary?.lastMessage?.sentAt };
            })
          );
          setContacts(nextContacts);
          if (roomsData.success) setRooms(roomsData.rooms);
          const lounge = roomsData.rooms?.find(room => room.isDefault);
          const initialParams = new URLSearchParams(window.location.search);
          const requestedTab = initialParams.get('tab');
          if (requestedTab === 'rooms' || requestedTab === 'conversations' || requestedTab === 'all') setPeopleTab(requestedTab);
          const linkedRoom = roomsData.rooms?.find(room => room.id === initialParams.get('room'));
          const linkedContact = nextContacts.find(contact => contact.id === initialParams.get('chat'));
          const rawMin = initialParams.get('min');
          if (rawMin) {
            const validMinimized = rawMin
              .split(',')
              .map(id => id.trim())
              .filter(
                (id, index, list) =>
                  Boolean(id) &&
                  list.indexOf(id) === index &&
                  id !== linkedContact?.id &&
                  nextContacts.some(contact => contact.id === id)
              )
              .slice(-2);
            if (validMinimized.length) setMinimizedChatIds(validMinimized);
          }
          if (nextContacts.some(contact => contact.unreadCount > 0 && contact.id !== linkedContact?.id) && notifPrefsRef.current.dm.enabled) {
            playNotificationSound(undefined, undefined, undefined, notifPrefsRef.current.dm.sound);
          }
          if (linkedRoom) {
            await openRoom(linkedRoom);
          } else if (linkedContact) {
            if (lounge) {
              activeRoomIdRef.current = lounge.id;
              setActiveRoomId(lounge.id);
              void fetch(`/api/chat/rooms/${lounge.id}/messages`, { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } })
                .then(response => response.json())
                .then(data => {
                  if (!cancelled && data.success && Array.isArray(data.messages)) {
                    loadedRoomIds.current.add(lounge.id);
                    setRoomMessages(current => {
                      const map = new Map<string, ChatMessage>();
                      for (const item of data.messages as ChatMessage[]) map.set(item.id, { ...item, roomId: lounge.id });
                      for (const item of current[lounge.id] || []) map.set(item.id, item);
                      const ordered = Array.from(map.values()).sort(
                        (left, right) => new Date(left.sentAt).getTime() - new Date(right.sentAt).getTime() || left.id.localeCompare(right.id)
                      );
                      return { ...current, [lounge.id]: ordered };
                    });
                  }
                })
                .catch(() => undefined);
            }
            await openConversation(linkedContact);
          } else if (lounge && !selectedIdRef.current) {
            activeRoomIdRef.current = lounge.id;
            setActiveRoomId(lounge.id);
            try {
              const response = await fetch(`/api/chat/rooms/${lounge.id}/messages`, { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } });
              const data = await response.json();
              if (!cancelled && data.success && Array.isArray(data.messages)) {
                loadedRoomIds.current.add(lounge.id);
                setRoomMessages(current => {
                  const map = new Map<string, ChatMessage>();
                  for (const item of data.messages as ChatMessage[]) map.set(item.id, { ...item, roomId: lounge.id });
                  for (const item of current[lounge.id] || []) map.set(item.id, item);
                  const ordered = Array.from(map.values()).sort(
                    (left, right) => new Date(left.sentAt).getTime() - new Date(right.sentAt).getTime() || left.id.localeCompare(right.id)
                  );
                  return { ...current, [lounge.id]: ordered };
                });
              }
            } catch {
              // The room will recover on the next open.
            }
          }
          setUrlReady(true);
        }
      )
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) {
          setContactsLoading(false);
          setRoomsLoading(false);
          setUrlReady(true);
        }
      });

    return () => {
      cancelled = true;
      disposeRealtime();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bootstrap WebSocket and initial workspace once per authenticated session
  }, [token, wsUserId, playNotificationSound, showScreenEffect]);

  useEffect(() => {
    if (!activeRoomId || socketStatus !== 'connected') return;
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'room:join', roomId: activeRoomId }));
    }
  }, [activeRoomId, socketStatus]);

  useEffect(() => {
    if (!token || !presenceClientIdRef.current) return;
    const currentRoomId = selectedId ? '' : activeRoomId;
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'chat:active', userId: selectedId || '' }));
    }
    void fetch('/api/chat/presence', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: presenceClientIdRef.current,
        activeRoomId: currentRoomId,
        activeConversationId: selectedId || '',
      }),
    })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (data && Array.isArray(data.roomOnlineCounts)) {
          const counts = new Map(
            (data.roomOnlineCounts as Array<{ roomId: string; onlineCount: number }>).map(item => [
              item.roomId,
              item.onlineCount,
            ])
          );
          setRooms(current => current.map(room => ({ ...room, onlineCount: counts.get(room.id) ?? 0 })));
        }
      })
      .catch(() => undefined);
  }, [activeRoomId, selectedId, token]);

  useEffect(() => {
    if (contactsLoading || roomsLoading || historyLoading) return;
    const list = messageListRef.current;
    if (!list) return;
    const chatKey = `${selectedId || ''}:${activeRoomId || ''}`;
    const switchedChat = lastScrollKeyRef.current !== chatKey;
    if (switchedChat) stickToBottomRef.current = true;
    lastScrollKeyRef.current = chatKey;
    const pinNow = (smooth: boolean) => {
      if (!stickToBottomRef.current) return;
      list.scrollTo({
        top: list.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
      if (!smooth) list.scrollTop = list.scrollHeight;
    };
    let innerFrame = 0;
    const outerFrame = window.requestAnimationFrame(() => {
      pinNow(!switchedChat);
      innerFrame = window.requestAnimationFrame(() => {
        if (switchedChat) pinNow(false);
      });
    });
    const contentEl = list.firstElementChild;
    const observer =
      contentEl && 'ResizeObserver' in window
        ? new ResizeObserver(() => {
            if (stickToBottomRef.current) {
              list.scrollTop = list.scrollHeight;
            }
          })
        : null;
    if (observer && contentEl) observer.observe(contentEl);
    return () => {
      window.cancelAnimationFrame(outerFrame);
      if (innerFrame) window.cancelAnimationFrame(innerFrame);
      observer?.disconnect();
    };
  }, [activeMessages.length, selectedId, activeRoomId, historyLoading, contactsLoading, roomsLoading]);

  const onAuthenticated = (nextToken: string, nextUser: ChatroomUser) => {
    setLogoutConfirmOpen(false);
    setUrlReady(false);
    setMinimizedChatIds([]);
    setRoomNotifications({});
    setTypingPeers({});
    setActiveEffect(null);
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
        body: JSON.stringify({ clientId: presenceClientIdRef.current, immediate: true }),
      });
    };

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
    url.searchParams.delete('min');
    url.hash = '';
    window.history.replaceState(window.history.state, '', url);
    setToken(null);
    setUser(null);
    setContacts([]);
    setOnlineIds(new Set());
    setMessages({});
    setRoomNotifications({});
    setSelectedId(null);
    setActiveRoomId(null);
    setMinimizedChatIds([]);
    setRoomNotifications({});
    setTypingPeers({});
    setActiveEffect(null);
    setChatClosing(false);
    setShareMenuOpen(false);
    setEffectsMenuOpen(false);
    cleanupVoiceRecorder();
    stopTyping();
    selectedIdRef.current = null;
    activeRoomIdRef.current = null;
  };

  const exitManagedBotSession = () => {
    try {
      sessionStorage.removeItem('goszip-managed-bot-token');
    } catch {
      // Ignore storage restrictions.
    }
    setManagedBotSession(false);
    router.replace('/admin');
  };

  async function openRoom(room: ChatRoomInfo) {
    let activeRoom = room;
    if (!activeRoom.joined) {
      if (activeRoom.roomType === 'scribble' && activeRoom.scribbleStatus === 'playing') {
        setMessageError('This Scribble game has already started. Wait for it to finish before joining.');
        return;
      }
      if (activeRoom.isStaff) {
        if (!hasAdminAccess(user)) {
          setStaffAccessModalOpen(true);
          return;
        }
      } else if (activeRoom.requiresPassword) {
        setRoomPassTarget(activeRoom.id);
        setRoomPassDraft('');
        setRoomJoinError('');
        return;
      }
      const join = await fetch(`/api/chat/rooms/${activeRoom.id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: '' }),
      });
      const result = await join.json();
      if (!join.ok) {
        setMessageError(result.error || 'Unable to join this room.');
        return;
      }
      activeRoom = {
        ...activeRoom,
        joined: true,
        memberCount: activeRoom.memberCount + (activeRoom.visibility === 'public' ? 1 : 0),
      };
      setRooms(current => current.map(item => (item.id === activeRoom.id ? activeRoom : item)));
    }
    stopTyping();
    cleanupVoiceRecorder();
    if (chatCloseTimerRef.current) {
      window.clearTimeout(chatCloseTimerRef.current);
      chatCloseTimerRef.current = null;
    }
    setChatClosing(false);
    setShareMenuOpen(false);
    setEffectsMenuOpen(false);
    setSelectedId(null);
    selectedIdRef.current = null;
    activeRoomIdRef.current = activeRoom.id;
    setActiveRoomId(activeRoom.id);
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistration('/sw.js')
        .then(reg => reg?.getNotifications({ tag: `room:${activeRoom.id}` }))
        .then(list => list?.forEach(n => n.close()))
        .catch(() => {});
    }
    setRoomNotifications(current => {
      if (!(activeRoom.id in current)) return current;
      const next = { ...current };
      delete next[activeRoom.id];
      return next;
    });
    setSidebarOpen(false);
    setMessageError('');
    setReplyTarget(null);
    setSelectedMessageId(null);
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'room:join', roomId: activeRoom.id }));
    }
    if (loadedRoomIds.current.has(activeRoom.id)) {
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    try {
      const response = await fetch(`/api/chat/rooms/${activeRoom.id}/messages`, { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (response.status === 403 && activeRoom.requiresPassword) {
        setRooms(current => current.map(item => (item.id === activeRoom.id ? { ...item, joined: false } : item)));
        setRoomPassTarget(activeRoom.id);
        setRoomPassDraft('');
        setRoomJoinError('');
        return;
      }
      if (!response.ok) throw new Error(data.error || 'Unable to load room history.');
      loadedRoomIds.current.add(activeRoom.id);
      setRoomMessages(current => {
        const map = new Map<string, ChatMessage>();
        for (const item of (data.messages || []) as ChatMessage[]) map.set(item.id, { ...item, roomId: activeRoom.id });
        for (const item of current[activeRoom.id] || []) map.set(item.id, item);
        const ordered = Array.from(map.values()).sort(
          (left, right) => new Date(left.sentAt).getTime() - new Date(right.sentAt).getTime() || left.id.localeCompare(right.id)
        );
        return { ...current, [activeRoom.id]: ordered };
      });
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to load room history.');
    } finally {
      setHistoryLoading(false);
    }
  }

  const joinPrivateRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!roomPassTarget) return;
    setRoomJoinLoading(true);
    setRoomJoinError('');
    try {
      const response = await fetch(`/api/chat/rooms/${roomPassTarget}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: roomPassDraft }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to enter this room.');
      const room = rooms.find(item => item.id === roomPassTarget);
      if (!room) throw new Error('Room no longer exists.');
      const joined = { ...room, joined: true, memberCount: room.memberCount };
      setRooms(current => current.map(item => (item.id === room.id ? joined : item)));
      setRoomPassTarget(null);
      setRoomPassDraft('');
      await openRoom(joined);
    } catch (error) {
      setRoomJoinError(error instanceof Error ? error.message : 'Unable to enter this room.');
    } finally {
      setRoomJoinLoading(false);
    }
  };

  const createRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRoomCreateError('');
    try {
      const response = await fetch('/api/chat/rooms', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roomNameDraft,
          icon: roomIconDraft,
          roomType: roomTypeDraft,
          visibility: roomPrivateDraft ? 'private' : 'public',
          password: roomPasswordDraft,
          bannerText: roomBannerTextDraft,
          bannerImageUrl: roomBannerImageDraft,
          notificationsEnabled: roomNotificationsDraft,
          profanityFilterEnabled: roomFilterDraft,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to create room.');
      setRooms(current => [...current, data.room]);
      setRoomCreateOpen(false);
      setRoomNameDraft('');
      setRoomIconDraft('hash');
      setRoomTypeDraft('chat');
      setRoomPrivateDraft(false);
      setRoomPasswordDraft('');
      setRoomBannerTextDraft('');
      setRoomBannerImageDraft('');
      setRoomNotificationsDraft(false);
      setRoomFilterDraft(false);
      void openRoom(data.room);
    } catch (error) {
      setRoomCreateError(error instanceof Error ? error.message : 'Unable to create room.');
    }
  };

  const openRoomSettings = (room: ChatRoomInfo) => {
    setRoomSettingsIconDraft(room.icon);
    setRoomSettingsBannerTextDraft(room.bannerText);
    setRoomSettingsBannerImageDraft(room.bannerImageUrl);
    setRoomSettingsNotificationsDraft(!room.isDefault && Boolean(room.notificationsEnabled));
    setRoomSettingsFilterDraft(!room.isDefault && Boolean(room.profanityFilterEnabled));
    setRoomSettingsPasswordDraft('');
    setRoomSettingsMembersDraft(room.staffMemberIds || []);
    setRoomSettingsMemberSearch('');
    setRoomSettingsError('');
    setRoomSettingsOpen(true);
  };

  const saveRoomSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedRoom) return;
    setRoomSettingsSaving(true);
    setRoomSettingsError('');
    try {
      const payload: Record<string, unknown> = {
        icon: roomSettingsIconDraft,
        bannerText: roomSettingsBannerTextDraft,
        bannerImageUrl: roomSettingsBannerImageDraft,
      };
      if (!selectedRoom.isDefault) {
        payload.notificationsEnabled = roomSettingsNotificationsDraft;
        payload.profanityFilterEnabled = roomSettingsFilterDraft;
      }
      if (selectedRoom.isStaff) {
        payload.memberIds = roomSettingsMembersDraft;
      } else if (selectedRoom.visibility === 'private' && roomSettingsPasswordDraft.trim()) {
        payload.password = roomSettingsPasswordDraft;
      }
      const response = await fetch(`/api/chat/rooms/${selectedRoom.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save room settings.');
      setRooms(current =>
        current.map(room => (room.id === selectedRoom.id ? { ...room, ...data.room, onlineCount: room.onlineCount } : room))
      );
      setRoomSettingsPasswordDraft('');
      setRoomSettingsOpen(false);
    } catch (error) {
      setRoomSettingsError(error instanceof Error ? error.message : 'Unable to save room settings.');
    } finally {
      setRoomSettingsSaving(false);
    }
  };

  const deleteRoom = async (room: ChatRoomInfo) => {
    if (!window.confirm(`Delete the #${room.name} room? Its messages will expire on the normal one-day schedule.`)) return;
    const response = await fetch(`/api/chat/rooms/${room.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json();
    if (!response.ok) {
      setMessageError(data.error || 'Unable to delete room.');
      return;
    }
    setRooms(current => current.filter(item => item.id !== room.id));
    if (activeRoomId === room.id) {
      activeRoomIdRef.current = null;
      setActiveRoomId(null);
      setRoomMessages(current => {
        const next = { ...current };
        delete next[room.id];
        return next;
      });
    }
  };

  const closeProfileModal = useCallback(() => {
    if (profileCloseTimerRef.current) {
      window.clearTimeout(profileCloseTimerRef.current);
      profileCloseTimerRef.current = null;
    }
    setProfileSaved(false);
    setProfileTarget(null);
  }, []);

  const impersonateBotFromProfile = async (liveBotId: string) => {
    if (!token || !user || !hasAdminAccess(user) || impersonatingBot) return;
    setImpersonatingBot(true);
    setProfileError('');
    try {
      const response = await fetch(`/api/admin/livebots/${liveBotId}/session`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
      });
      const data = await response.json();
      if (!response.ok || !data.success || typeof data.token !== 'string' || typeof data.userId !== 'string') {
        throw new Error(data.error || 'Unable to open managed profile.');
      }
      sessionStorage.setItem('goszip-managed-bot-token', data.token);
      closeProfileModal();
      setSessionLoading(true);
      router.push(`/chat?managedBot=${encodeURIComponent(data.userId)}`);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to open managed profile.');
    } finally {
      setImpersonatingBot(false);
    }
  };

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
    setProfileLoading(true);
    setProfileError('');
    setProfileDetails(null);
    setBadgeDraft('');
    const ownProfile = userId === user?.id;
    const endpoint = ownProfile ? '/api/profile' : hasAdminAccess(user) ? '/api/admin/users/' + userId : '/api/users/' + userId;
    try {
      const response = await fetch(endpoint, { headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to load profile.');
      const details = (data.profile || data.user) as ProfileDetails;
      setProfileDetails(details);
      setProfileImageDraft(details.profileImage || '');
      setUsernameDraft(details.username || '');
      setGenderDraft((details.gender as UserGender) || '');
      setStatusDraft(details.status || 'free');
      setBirthDateDraft(details.dateOfBirth || '');
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to load profile.');
    } finally {
      setProfileLoading(false);
    }
  };

  const updateNotifPref = (category: NotificationCategory, field: 'enabled' | 'sound', value: boolean) => {
    setNotifPrefs(current => {
      const next: NotificationPreferences = {
        ...current,
        [category]: {
          ...current[category],
          [field]: value,
        },
      };
      notifPrefsRef.current = next;
      saveNotificationPrefs(next);
      return next;
    });
  };

  const handlePushNotificationsClick = async () => {
    setNotifPromptNote('');
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      setNotifPromptNote('Push notifications are not supported in this browser.');
      return;
    }
    const showBlockedGuide = () => {
      const ua = navigator.userAgent || '';
      if (/iPhone|iPad|iPod/i.test(ua)) {
        setNotifPromptNote(
          'Notifications were blocked earlier. Open iOS Settings → Notifications (or Safari site settings in the address bar), set Goszip to Allow, then tap here to re-check.'
        );
      } else if (/Android/i.test(ua)) {
        setNotifPromptNote(
          'Notifications were blocked earlier. Tap the tune/lock icon in the address bar → Permissions → Notifications → Allow, then tap here to re-check.'
        );
      } else {
        setNotifPromptNote(
          'Notifications were blocked earlier (browsers block re-prompting). Click the tune/lock icon beside the URL → Site settings → Notifications → Allow, then tap here to re-check.'
        );
      }
    };
    const sendTestNotification = async () => {
      try {
        const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.ready.catch(() => undefined) : undefined;
        if (reg) {
          await reg.showNotification('GosZip', {
            body: 'Push notifications are enabled.',
            icon: '/icons/icon-192x192.png',
            badge: '/icons/badge-96x96.png',
            tag: `goszip-test-${Date.now()}`,
            data: { url: '/chat' },
          });
        } else {
          new Notification('GosZip', {
            body: 'Push notifications are enabled.',
            icon: '/icons/icon-192x192.png',
            tag: `goszip-test-${Date.now()}`,
          });
        }
      } catch {
        // Ignore display failure.
      }
    };
    if (Notification.permission === 'granted') {
      setNotifPermission('granted');
      await sendTestNotification();
      return;
    }
    try {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
      }
      const next = await Notification.requestPermission();
      setNotifPermission(next);
      if (next === 'granted') {
        setNotifPromptNote('');
        await sendTestNotification();
      } else if (next === 'denied') {
        showBlockedGuide();
      }
    } catch {
      if (Notification.permission === 'denied') showBlockedGuide();
      else setNotifPromptNote('Unable to request notification permission.');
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
        body: JSON.stringify({
          username: usernameDraft.trim(),
          profileImage: profileImageDraft.trim(),
          gender: genderDraft,
          status: statusDraft,
          dateOfBirth: birthDateDraft || null,
          autoReplyEnabled: profileDetails?.autoReplyEnabled ?? false,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to save profile.');
      setProfileDetails(data.profile);
      setUser(current => (current ? { ...current, ...data.profile } : current));
      setContacts(current =>
        current.map(contact =>
          contact.id === data.profile.id
            ? {
                ...contact,
                username: data.profile.username,
                profileImage: data.profile.profileImage,
                gender: data.profile.gender,
                status: data.profile.status,
              }
            : contact
        )
      );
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

  const updateAutoReply = async (enabled: boolean) => {
    setProfileError('');
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoReplyEnabled: enabled }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to update auto reply.');
      setProfileDetails(current => current ? { ...current, autoReplyEnabled: enabled } : current);
      setUser(current => current ? { ...current, autoReplyEnabled: enabled } : current);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to update auto reply.');
    }
  };

  const updateMemberBadge = async (badge: string, grant: boolean) => {
    if (!profileDetails || !profileTarget || profileTarget === user?.id) return;
    const badges = grant ? [badge] : [];
    const response = await fetch('/api/admin/users/' + profileTarget, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ badges }),
    });
    const data = await response.json();
    if (!response.ok) {
      setProfileError(data.error || 'Unable to update member badges.');
      return;
    }
    setProfileDetails(current => (current ? { ...current, badges: data.user.badges } : current));
    setContacts(current =>
      sortUsersByRank(current.map(contact => (contact.id === profileTarget ? { ...contact, badges: data.user.badges } : contact)))
    );
    setBadgeDraft('');
  };

  const minimizeActiveChat = () => {
    const activeId = selectedIdRef.current;
    if (!activeId || chatClosing) return;
    stopTyping();
    cleanupVoiceRecorder();
    setShareMenuOpen(false);
    setEffectsMenuOpen(false);
    setChatClosing(true);
    if (!activeRoomIdRef.current) {
      const lounge = rooms.find(room => room.isDefault);
      if (lounge) {
        activeRoomIdRef.current = lounge.id;
        setActiveRoomId(lounge.id);
      }
    }
    if (chatCloseTimerRef.current) window.clearTimeout(chatCloseTimerRef.current);
    chatCloseTimerRef.current = window.setTimeout(() => {
      chatCloseTimerRef.current = null;
      setMinimizedChatIds(current => [...current.filter(id => id !== activeId), activeId].slice(-2));
      selectedIdRef.current = null;
      setSelectedId(null);
      if (activeRoomIdRef.current) {
        const revealedRoomId = activeRoomIdRef.current;
        setRoomNotifications(current => {
          if (!(revealedRoomId in current)) return current;
          const next = { ...current };
          delete next[revealedRoomId];
          return next;
        });
      }
      setReplyTarget(null);
      setSelectedMessageId(null);
      setMessageError('');
      setChatClosing(false);
    }, 210);
  };

  const triggerScreenEffect = async (emoji: string) => {
    setEffectsMenuOpen(false);
    const targetContact = selectedContact;
    if (!targetContact || !token || !user?.id) return;
    setMessageError('');
    try {
      const response = await fetch(`/api/chat/conversations/${targetContact.id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ effect: emoji }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to send screen effect.');
      const savedMessage = data.message as ChatMessage;
      seenMessageIdsRef.current.add(savedMessage.id);
      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ type: 'chat:notify', messageId: savedMessage.id }));
      }
      playedEffectIdsRef.current.add(savedMessage.id);
      persistPlayedEffects(user.id, playedEffectIdsRef.current);
      showScreenEffect(savedMessage.effect || emoji);
      setMessages(current => {
        const existing = current[targetContact.id] || [];
        return existing.some(item => item.id === savedMessage.id)
          ? current
          : { ...current, [targetContact.id]: [...existing, savedMessage] };
      });
      setContacts(current =>
        current.map(contact =>
          contact.id === targetContact.id
            ? { ...contact, lastMessage: savedMessage.effect || emoji, lastMessageAt: savedMessage.sentAt }
            : contact
        )
      );
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to send screen effect.');
    }
  };

  async function openConversation(contact: Contact) {
    stopTyping();
    cleanupVoiceRecorder();
    if (chatCloseTimerRef.current) {
      window.clearTimeout(chatCloseTimerRef.current);
      chatCloseTimerRef.current = null;
    }
    setChatClosing(false);
    setShareMenuOpen(false);
    setEffectsMenuOpen(false);
    const hadUnread = contact.unreadCount > 0;
    selectedIdRef.current = contact.id;
    if (!activeRoomIdRef.current) {
      const lounge = rooms.find(room => room.isDefault);
      if (lounge) {
        activeRoomIdRef.current = lounge.id;
        setActiveRoomId(lounge.id);
      }
    }
    setMinimizedChatIds(current => current.filter(id => id !== contact.id));
    setSelectedId(contact.id);
    setSidebarOpen(false);
    setDraft('');
    setReplyTarget(null);
    setSelectedMessageId(null);
    setMessageError('');
    setHistoryLoading(!loadedConversationIds.current.has(contact.id));
    setContacts(current => current.map(item => (item.id === contact.id ? { ...item, unreadCount: 0 } : item)));
    markConversationRead(contact.id);
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistration('/sw.js')
        .then(reg => reg?.getNotifications({ tag: contact.id }))
        .then(list => list?.forEach(n => n.close()))
        .catch(() => {});
    }

    if (loadedConversationIds.current.has(contact.id)) {
      setHistoryLoading(false);
      if (hadUnread) void fetch(`/api/chat/conversations/${contact.id}`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
      return;
    }

    try {
      const response = await fetch(`/api/chat/conversations/${contact.id}`, { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to load messages.');
      loadedConversationIds.current.add(contact.id);
      setMessages(current => {
        const map = new Map<string, ChatMessage>();
        for (const item of (data.messages || []) as ChatMessage[]) map.set(item.id, item);
        for (const item of current[contact.id] || []) map.set(item.id, item);
        const ordered = Array.from(map.values()).sort(
          (left, right) => new Date(left.sentAt).getTime() - new Date(right.sentAt).getTime() || left.id.localeCompare(right.id)
        );
        return { ...current, [contact.id]: ordered };
      });
      if (hadUnread) await fetch(`/api/chat/conversations/${contact.id}`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to load messages.');
    } finally {
      setHistoryLoading(false);
    }
  }

  const openTargetsRef = useRef({ openRoom, openConversation });
  useEffect(() => {
    openTargetsRef.current = { openRoom, openConversation };
  });

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const payload = event.data as
        | { type?: string; data?: { chatId?: string; roomId?: string; url?: string } }
        | undefined;
      if (!payload || payload.type !== 'goszip:notification-click') return;
      const chatId = payload.data?.chatId;
      const roomId = payload.data?.roomId;
      const targetUrl = payload.data?.url;
      if (chatId) {
        const contact = contactsRef.current.find(c => c.id === chatId);
        if (contact) void openTargetsRef.current.openConversation(contact);
      } else if (roomId) {
        const room = roomsRef.current.find(r => r.id === roomId);
        if (room) void openTargetsRef.current.openRoom(room);
      } else if (typeof targetUrl === 'string' && targetUrl.startsWith('/live/')) {
        router.push(targetUrl);
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, [router]);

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
    if (minimizedChatIds.length > 0) {
      url.searchParams.set('min', minimizedChatIds.join(','));
    } else {
      url.searchParams.delete('min');
    }
    const prevState =
      window.history.state && typeof window.history.state === 'object' ? (window.history.state as Record<string, unknown>) : {};
    window.history.replaceState({ ...prevState, goszipLock: true }, '', url);
  }, [urlReady, peopleTab, selectedId, activeRoomId, roomPassTarget, minimizedChatIds]);

  useEffect(() => {
    backHandlerRef.current = () => {
      if (viewedImage) {
        setViewedImage(null);
      } else if (youtubePreview) {
        setYoutubePreview(null);
      } else if (youtubeModalOpen) {
        setYoutubeModalOpen(false);
      } else if (roomSettingsOpen) {
        setRoomSettingsOpen(false);
      } else if (roomCreateOpen) {
        setRoomCreateOpen(false);
      } else if (roomPassTarget) {
        setRoomPassTarget(null);
      } else if (birthdayOpen) {
        setBirthdayOpen(false);
      } else if (staffAccessModalOpen) {
        setStaffAccessModalOpen(false);
      } else if (deleteChatTarget) {
        setDeleteChatTarget(null);
      } else if (logoutConfirmOpen) {
        setLogoutConfirmOpen(false);
      } else if (profileTarget) {
        closeProfileModal();
      } else if (notifOpen) {
        setNotifOpen(false);
      } else if (shareMenuOpen || effectsMenuOpen || themeMenuOpen) {
        setShareMenuOpen(false);
        setEffectsMenuOpen(false);
        setThemeMenuOpen(false);
      } else if (recordingState !== 'idle') {
        recordedCancelRef.current();
      } else if (sidebarOpen) {
        setSidebarOpen(false);
      } else if (selectedIdRef.current) {
        minimizeActiveChat();
      } else if (selectedRoom && !selectedRoom.isDefault) {
        const lounge = rooms.find(room => room.isDefault);
        if (lounge) void openRoom(lounge);
      }
    };
  });

  useEffect(() => {
    if (!urlReady || !user?.id) return;
    const ensureHistoryLock = () => {
      const state = window.history.state as { goszipLock?: boolean } | null;
      if (!state?.goszipLock) {
        window.history.pushState({ goszipLock: true }, '', window.location.href);
      }
    };
    const baseState =
      window.history.state && typeof window.history.state === 'object' ? (window.history.state as Record<string, unknown>) : {};
    if (!baseState.goszipLock) {
      window.history.replaceState({ ...baseState, goszipBase: true }, '', window.location.href);
      window.history.pushState({ goszipLock: true }, '', window.location.href);
    }

    const onPopState = () => {
      window.history.pushState({ goszipLock: true }, '', window.location.href);
      backHandlerRef.current();
    };
    const onUserActivation = () => {
      ensureHistoryLock();
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('pointerdown', onUserActivation, { passive: true });
    window.addEventListener('keydown', onUserActivation, { passive: true });
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pointerdown', onUserActivation);
      window.removeEventListener('keydown', onUserActivation);
    };
  }, [urlReady, user?.id]);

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
    });
  };

  const deleteMessageItem = async (message: ChatMessage) => {
    if ((!selectedRoom && !selectedContact) || deletingMessageId) return;
    setDeletingMessageId(message.id);
    setMessageError('');
    try {
      const endpoint = selectedContact
        ? `/api/chat/conversations/${selectedContact.id}?messageId=${encodeURIComponent(message.id)}`
        : `/api/chat/rooms/${selectedRoom!.id}/messages?messageId=${encodeURIComponent(message.id)}`;
      const response = await fetch(endpoint, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to delete message.');
      if (selectedContact) {
        setMessages(current => ({
          ...current,
          [selectedContact.id]: (current[selectedContact.id] || []).filter(item => item.id !== message.id),
        }));
      } else if (selectedRoom) {
        setRoomMessages(current => ({
          ...current,
          [selectedRoom.id]: (current[selectedRoom.id] || []).filter(item => item.id !== message.id),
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
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to delete conversation.');
      loadedConversationIds.current.delete(targetId);
      setMessages(current => {
        const next = { ...current };
        delete next[targetId];
        return next;
      });
      setContacts(current =>
        current.map(contact => (contact.id === targetId ? { ...contact, unreadCount: 0, lastMessage: undefined, lastMessageAt: undefined } : contact))
      );
      setMinimizedChatIds(current => current.filter(id => id !== targetId));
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

  const profanityFilterActive = Boolean(
    !selectedContact && selectedRoom && (selectedRoom.isDefault || selectedRoom.profanityFilterEnabled)
  );
  const profanityCheckerRef = useRef<((text: string) => { flagged: boolean; message: string }) | null>(null);

  useEffect(() => {
    if (!profanityFilterActive) return;
    let active = true;
    void import('@/lib/profanityFilter').then(mod => {
      if (active) profanityCheckerRef.current = mod.checkProfanity;
    });
    return () => {
      active = false;
    };
  }, [profanityFilterActive]);

  const sendMessageText = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || !user || (!selectedContact && !selectedRoom)) return;
    if (profanityFilterActive) {
      const checkFn = profanityCheckerRef.current || (await import('@/lib/profanityFilter')).checkProfanity;
      profanityCheckerRef.current = checkFn;
      const result = checkFn(text);
      if (result.flagged) {
        setProfanityWarning(result.message);
        return;
      }
    }
    setProfanityWarning(null);
    stopTyping();
    const targetContact = selectedContact;
    const targetRoom = targetContact ? null : selectedRoom;
    const activeReply = replyTarget;
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const isAnonRoom = !targetContact && anonymousMode;
    const optimisticMessage: ChatMessage = {
      id: tempId,
      senderId: isAnonRoom ? 'anonymous' : user.id,
      recipientId: targetContact ? targetContact.id : '',
      senderUsername: isAnonRoom ? 'Anonymous' : user.username,
      ...(isAnonRoom ? { anonymous: true } : {}),
      ...(targetRoom ? { roomId: targetRoom.id } : {}),
      text,
      ...(activeReply ? { replyTo: activeReply } : {}),
      sentAt: new Date().toISOString(),
      pending: true,
    };

    stickToBottomRef.current = true;
    setMessageError('');
    setDraft('');
    setReplyTarget(null);
    if (targetContact) {
      setMessages(current => ({
        ...current,
        [targetContact.id]: [...(current[targetContact.id] || []), optimisticMessage],
      }));
      setContacts(current =>
        current.map(contact =>
          contact.id === targetContact.id ? { ...contact, lastMessage: text, lastMessageAt: optimisticMessage.sentAt } : contact
        )
      );
    } else if (targetRoom) {
      setRoomMessages(current => ({
        ...current,
        [targetRoom.id]: [...(current[targetRoom.id] || []), optimisticMessage],
      }));
    }
    if (composerRef.current) {
      composerRef.current.focus({ preventScroll: true });
    }
    try {
      const endpoint = targetContact ? '/api/chat/conversations/' + targetContact.id : `/api/chat/rooms/${targetRoom!.id}/messages`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          ...(activeReply ? { replyTo: activeReply } : {}),
          ...(isAnonRoom ? { anonymous: true } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Message could not be sent.');
      const savedMessage = data.message as ChatMessage;
      seenMessageIdsRef.current.add(savedMessage.id);
      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(
          JSON.stringify(
            targetContact
              ? { type: 'chat:notify', messageId: savedMessage.id }
              : { type: 'room:notify', roomId: targetRoom!.id, messageId: savedMessage.id }
          )
        );
      }
      if (targetContact) {
        setMessages(current => {
          const existing = (current[targetContact.id] || []).filter(message => message.id !== tempId && message.id !== savedMessage.id);
          return { ...current, [targetContact.id]: [...existing, savedMessage] };
        });
        setContacts(current =>
          current.map(contact =>
            contact.id === targetContact.id
              ? { ...contact, lastMessage: savedMessage.text, lastMessageAt: savedMessage.sentAt }
              : contact
          )
        );
      } else if (targetRoom) {
        setRoomMessages(current => {
          const existing = (current[targetRoom.id] || []).filter(message => message.id !== tempId && message.id !== savedMessage.id);
          return { ...current, [targetRoom.id]: [...existing, { ...savedMessage, roomId: targetRoom.id }] };
        });
      }
    } catch (error) {
      if (targetContact) {
        setMessages(current => ({
          ...current,
          [targetContact.id]: (current[targetContact.id] || []).filter(message => message.id !== tempId),
        }));
      } else if (targetRoom) {
        setRoomMessages(current => ({
          ...current,
          [targetRoom.id]: (current[targetRoom.id] || []).filter(message => message.id !== tempId),
        }));
      }
      setDraft(current => current || rawText);
      if (activeReply) setReplyTarget(current => current || activeReply);
      setMessageError(error instanceof Error ? error.message : 'Message could not be sent.');
    }
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await sendMessageText(draft);
  };

  const playYoutube = (video: SharedYouTube, options?: { syncWithPeerId?: string | null }) => {
    const syncPeer = options?.syncWithPeerId ?? null;
    setYoutubeSyncPeerId(syncPeer);
    setYoutubePlayer(video);
    setYoutubePlayerMinimized(false);
    setYoutubePlaying(true);
    setYoutubePreview(null);
    setYoutubeModalOpen(false);
    setShareMenuOpen(false);
    if (syncPeer) {
      emitDmYoutubeSync(syncPeer, { action: 'open', video, time: 0 });
    }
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
      height: rect.height,
    };
  };

  const shareYoutubeVideo = async (video: SharedYouTube) => {
    if (!video.videoId && !video.playlistId) return;
    const url = video.videoId
      ? video.playlistId
        ? `https://www.youtube.com/watch?v=${video.videoId}&list=${video.playlistId}`
        : `https://youtu.be/${video.videoId}`
      : `https://www.youtube.com/playlist?list=${video.playlistId}`;
    await sendMessageText(url);
    setYoutubeModalOpen(false);
    setYoutubePreview(null);
    setShareMenuOpen(false);
    setYoutubeUrlDraft('');
    setYoutubeSearchQuery('');
  };

  const shareYoutubeLink = async () => {
    const parsed = parseYouTubeShare(youtubeUrlDraft);
    if (parsed.videoId || parsed.playlistId) {
      await shareYoutubeVideo({
        videoId: parsed.videoId || '',
        ...(parsed.playlistId ? { playlistId: parsed.playlistId } : {}),
        title: parsed.playlistId && !parsed.videoId ? 'YouTube playlist' : 'YouTube video',
      });
    }
  };

  const handleGameMove = useCallback(
    async (messageId: string, move: Record<string, unknown>) => {
      if (!token || !user) return;
      const scope = selectedContact ? 'dm' : 'room';
      const peerId = selectedContact?.id;
      const roomId = selectedRoom?.id;
      let previousMessage: ChatMessage | undefined;

      const { applyGameMove, sanitizeGameForClient } =
        gamesModRef.current ?? (gamesModRef.current = await import('@/lib/games'));

      // Optimistic local state update for deterministic games
      if (scope === 'dm' && peerId) {
        setMessages(current => {
          const list = current[peerId] || [];
          const target = list.find(item => item.id === messageId);
          if (
            !target?.game ||
            !['tictactoe', 'rps', 'poll', 'bingo', 'memory', 'checkers', 'connect4', 'twotruths', 'reverseaudio'].includes(
              target.game.kind
            )
          ) {
            return current;
          }
          const { next, error } = applyGameMove(target.game, { id: user.id, username: user.username }, move);
          if (error) return current;
          previousMessage = target;
          const optimistic: ChatMessage = { ...target, game: sanitizeGameForClient(next) };
          return { ...current, [peerId]: list.map(item => (item.id === messageId ? optimistic : item)) };
        });
      } else if (scope === 'room' && roomId) {
        setRoomMessages(current => {
          const list = current[roomId] || [];
          const target = list.find(item => item.id === messageId);
          if (
            !target?.game ||
            !['tictactoe', 'rps', 'poll', 'bingo', 'memory', 'checkers', 'connect4', 'twotruths'].includes(
              target.game.kind
            )
          ) {
            return current;
          }
          const { next, error } = applyGameMove(target.game, { id: user.id, username: user.username }, move);
          if (error) return current;
          previousMessage = target;
          const optimistic: ChatMessage = { ...target, game: sanitizeGameForClient(next) };
          return { ...current, [roomId]: list.map(item => (item.id === messageId ? optimistic : item)) };
        });
      }

      const rollback = () => {
        if (!previousMessage) return;
        const prev = previousMessage;
        if (scope === 'dm' && peerId) {
          setMessages(current => ({
            ...current,
            [peerId]: (current[peerId] || []).map(item => (item.id === messageId ? prev : item)),
          }));
        } else if (scope === 'room' && roomId) {
          setRoomMessages(current => ({
            ...current,
            [roomId]: (current[roomId] || []).map(item => (item.id === messageId ? prev : item)),
          }));
        }
      };

      try {
        const response = await fetch(`/api/chat/games/${messageId}/move`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ scope, ...move }),
        });
        const data = await response.json();
        if (!response.ok) {
          rollback();
          setMessageError(data.error || 'Unable to make game move.');
          return;
        }
        const updated = data.message as ChatMessage;
        if (socketRef.current?.readyState === WebSocket.OPEN) {
          socketRef.current.send(
            JSON.stringify(
              scope === 'dm'
                ? { type: 'chat:notify', messageId: updated.id, updated: true }
                : { type: 'room:notify', roomId: roomId!, messageId: updated.id, updated: true }
            )
          );
        }
        if (scope === 'dm' && peerId) {
          setMessages(current => ({
            ...current,
            [peerId]: (current[peerId] || []).map(item => (item.id === updated.id ? updated : item)),
          }));
        } else if (scope === 'room' && roomId) {
          setRoomMessages(current => ({
            ...current,
            [roomId]: (current[roomId] || []).map(item => (item.id === updated.id ? updated : item)),
          }));
        }
      } catch {
        rollback();
        setMessageError('Unable to update game.');
      }
    },
    [selectedContact, selectedRoom, token, user]
  );

  const autoDeleteGameMessage = useCallback(
    (messageId: string) => {
      if (!token) return;
      const peerId = selectedIdRef.current;
      const roomId = activeRoomIdRef.current;
      const endpoint = peerId
        ? `/api/chat/conversations/${peerId}?messageId=${encodeURIComponent(messageId)}`
        : roomId
          ? `/api/chat/rooms/${roomId}/messages?messageId=${encodeURIComponent(messageId)}`
          : '';
      if (!endpoint) return;
      void fetch(endpoint, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
        .then(res => {
          if (!res.ok) return;
          if (peerId) {
            setMessages(current => ({ ...current, [peerId]: (current[peerId] || []).filter(item => item.id !== messageId) }));
          } else if (roomId) {
            setRoomMessages(current => ({ ...current, [roomId]: (current[roomId] || []).filter(item => item.id !== messageId) }));
          }
        })
        .catch(() => undefined);
    },
    [token]
  );

  const startChatGame = async (
    kind: ChatGameKind,
    custom?: { question?: string; options?: string[]; statements?: string[]; lieIndex?: number; mediaId?: string }
  ) => {
    setGamesModalOpen(false);
    if (!token || !user) return;
    const targetContact = selectedContact;
    const targetRoom = targetContact ? null : selectedRoom;
    if (!targetContact && !targetRoom) return;
    const threadMessages = targetContact ? messages[targetContact.id] || [] : roomMessages[targetRoom!.id] || [];
    if (threadMessages.some(item => item.senderId === user.id && item.game && !isGameFinished(item.game))) {
      setMessageError('Finish or delete your active game before starting a new one.');
      return;
    }
    stickToBottomRef.current = true;
    try {
      const endpoint = targetContact
        ? `/api/chat/conversations/${targetContact.id}`
        : `/api/chat/rooms/${targetRoom!.id}/messages`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ game: { kind, ...(custom || {}) } }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to start game.');
      }
      const savedMessage = data.message as ChatMessage;
      seenMessageIdsRef.current.add(savedMessage.id);
      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(
          JSON.stringify(
            targetContact
              ? { type: 'chat:notify', messageId: savedMessage.id }
              : { type: 'room:notify', roomId: targetRoom!.id, messageId: savedMessage.id }
          )
        );
      }
      if (targetContact) {
        setMessages(current => {
          const existing = current[targetContact.id] || [];
          return existing.some(item => item.id === savedMessage.id)
            ? current
            : { ...current, [targetContact.id]: [...existing, savedMessage] };
        });
      } else if (targetRoom) {
        setRoomMessages(current => ({
          ...current,
          [targetRoom.id]: [
            ...(current[targetRoom.id] || []).filter(item => item.id !== savedMessage.id),
            { ...savedMessage, roomId: targetRoom.id },
          ],
        }));
      }
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to start game.');
    }
  };

  const uploadGameAudio = async (file: File): Promise<string> => {
    const targetContact = selectedContact;
    if (!token || !targetContact) {
      throw new Error('Open a direct chat before sending a Reverse & Guess clue.');
    }
    setMessageError('');
    const { compressMediaForUpload } = await import('@/lib/clientMediaCompression');
    const preparedFile = await compressMediaForUpload(file);
    if (preparedFile.size > 1_048_576) {
      throw new Error('Voice clue must be smaller than 1 MB.');
    }
    const formData = new FormData();
    formData.append('file', preparedFile);
    formData.append('recipientId', targetContact.id);
    const response = await fetch('/api/chat/media', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await response.json();
    if (!response.ok || !data.success || typeof data.media?.id !== 'string') {
      throw new Error(data.error || 'Unable to upload the voice clue.');
    }
    return data.media.id;
  };

  const startWatchTogether = useCallback(async () => {
    if (!token || !selectedContact) return;
    const rawId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const code = rawId.slice(0, 8);
    const watchUrl = `${window.location.origin}/live/${code}`;
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(
        JSON.stringify({
          type: 'live:invite',
          roomCode: code,
          mode: 'watch',
          targetUserId: selectedContact.id,
        })
      );
    }
    try {
      const response = await fetch(`/api/chat/conversations/${selectedContact.id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `📺 Watch Together! Join me live: ${watchUrl}` }),
      });
      const data = await response.json();
      if (response.ok && data.success && data.message) {
        const saved = data.message as ChatMessage;
        seenMessageIdsRef.current.add(saved.id);
        setMessages(current => {
          const existing = current[selectedContact.id] || [];
          return existing.some(item => item.id === saved.id)
            ? current
            : { ...current, [selectedContact.id]: [...existing, saved] };
        });
      }
    } catch {
      // Navigate into the watch room even if invite message fails.
    }
    router.push(`/live/${code}?mode=watch`);
  }, [router, selectedContact, token]);

  const handleComposerKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessageText(draft);
    }
  };

  const uploadAndSendMediaFile = useCallback(
    async (file: File, targetContact: Contact | null, targetRoom: ChatRoomInfo | null, viewOnce = false) => {
      if (!token || (!targetContact && !targetRoom)) {
        setMessageError('Open a chat or room before sharing media.');
        return;
      }
      setMessageError('');
      const { compressMediaForUpload } = await import('@/lib/clientMediaCompression');
      const preparedFile = await compressMediaForUpload(file);
      if (preparedFile.size > 1_048_576) {
        setMessageError('Media could not be compressed under 1 MB. Nothing was uploaded.');
        return;
      }
      stickToBottomRef.current = true;
      const formData = new FormData();
      formData.append('file', preparedFile);
      if (viewOnce) formData.append('viewOnce', 'true');
      if (targetContact) formData.append('recipientId', targetContact.id);
      else formData.append('roomId', targetRoom!.id);

      const uploadResponse = await fetch('/api/chat/media', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok || !uploadData.success || !uploadData.media?.id) {
        throw new Error(uploadData.error || 'Media upload failed.');
      }

      const activeReply = replyTarget;
      const messageEndpoint = targetContact
        ? `/api/chat/conversations/${targetContact.id}`
        : `/api/chat/rooms/${targetRoom!.id}/messages`;
      const msgResponse = await fetch(messageEndpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaId: uploadData.media.id,
          ...(activeReply ? { replyTo: activeReply } : {}),
          ...(!targetContact && anonymousMode ? { anonymous: true } : {}),
        }),
      });
      const msgData = await msgResponse.json();
      if (!msgResponse.ok || !msgData.success) {
        throw new Error(msgData.error || 'Media message could not be sent.');
      }
      if (activeReply) setReplyTarget(null);
      const savedMessage = msgData.message as ChatMessage;
      seenMessageIdsRef.current.add(savedMessage.id);
      if (targetContact) {
        setMessages(current => {
          const existing = current[targetContact.id] || [];
          return existing.some(item => item.id === savedMessage.id)
            ? current
            : { ...current, [targetContact.id]: [...existing, savedMessage] };
        });
        setContacts(current =>
          current.map(contact =>
            contact.id === targetContact.id
              ? {
                  ...contact,
                  lastMessage:
                    uploadData.media.kind === 'audio'
                      ? 'Voice message'
                      : uploadData.media.viewOnce
                        ? 'View once photo'
                        : 'Shared an image',
                  lastMessageAt: savedMessage.sentAt,
                }
              : contact
          )
        );
      } else if (targetRoom) {
        setRoomMessages(current => ({
          ...current,
          [targetRoom.id]: [
            ...(current[targetRoom.id] || []).filter(item => item.id !== savedMessage.id),
            { ...savedMessage, roomId: targetRoom.id },
          ],
        }));
      }
    },
    [token, replyTarget, anonymousMode]
  );

  const sendLiveMedia = (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setMessageError('Choose a JPG, PNG, WebP, or GIF image (or tap Voice message to record audio).');
      return;
    }
    const targetContact = selectedContact;
    const targetRoom = targetContact ? null : selectedRoom;
    setPendingImageError('');
    const previewUrl = URL.createObjectURL(file);
    setPendingImage(prev => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return { file, previewUrl, viewOnce: false, targetContact, targetRoom };
    });
  };

  const confirmSendPendingImage = async () => {
    if (!pendingImage || uploadingMedia) return;
    const { file, previewUrl, viewOnce, targetContact, targetRoom } = pendingImage;
    setUploadingMedia(true);
    setPendingImageError('');
    try {
      await uploadAndSendMediaFile(file, targetContact, targetRoom, viewOnce);
      setPendingImage(null);
      URL.revokeObjectURL(previewUrl);
    } catch (error) {
      setPendingImageError(error instanceof Error ? error.message : 'Image upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const cancelPendingImage = () => {
    if (!pendingImage || uploadingMedia) return;
    URL.revokeObjectURL(pendingImage.previewUrl);
    setPendingImageError('');
    setPendingImage(null);
  };

  const consumeViewOnceMedia = useCallback(
    (mediaId: string) => {
      const markConsumed = (list: ChatMessage[]) =>
        list.map(item =>
          item.media?.id === mediaId
            ? { ...item, media: { ...item.media, url: '', viewOnce: true, viewOnceConsumed: true } }
            : item
        );
      setMessages(current => {
        const next: Record<string, ChatMessage[]> = {};
        for (const [key, list] of Object.entries(current)) {
          next[key] = markConsumed(list);
        }
        return next;
      });
      setRoomMessages(current => {
        const next: Record<string, ChatMessage[]> = {};
        for (const [key, list] of Object.entries(current)) {
          next[key] = markConsumed(list);
        }
        return next;
      });
      if (!token) return;
      void fetch(`/api/chat/media/${mediaId}/consume`, {
        method: 'POST',
        keepalive: true,
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    },
    [token]
  );

  const sendVoiceRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    recordingActionRef.current = 'send';
    setRecordingState('uploading');
    if (recordingTickRef.current) {
      window.clearInterval(recordingTickRef.current);
      recordingTickRef.current = null;
    }
    try {
      recorder.stop();
    } catch {
      cleanupVoiceRecorder();
    }
  }, [cleanupVoiceRecorder]);

  const cancelVoiceRecording = useCallback(() => {
    cleanupVoiceRecorder();
  }, [cleanupVoiceRecorder]);

  useEffect(() => {
    recordedCancelRef.current = cancelVoiceRecording;
  }, [cancelVoiceRecording]);

  const startVoiceRecording = useCallback(async () => {
    if (recordingState !== 'idle') return;
    const targetContact = selectedContact;
    const targetRoom = targetContact ? null : selectedRoom;
    if (!targetContact && !targetRoom) {
      setMessageError('Open a chat or room before recording a voice message.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMessageError('Voice recording is not supported in this browser.');
      return;
    }

    stopTyping();
    setMessageError('');
    setRecordingState('requesting');
    setRecordingSeconds(0);
    recordingChunksRef.current = [];
    recordingActionRef.current = null;

    try {
      const stream = await navigator.mediaDevices
        .getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
            sampleRate: 16000,
          },
        })
        .catch(() => navigator.mediaDevices.getUserMedia({ audio: true }));
      if (recordingActionRef.current === 'cancel') {
        stream.getTracks().forEach(track => track.stop());
        setRecordingState('idle');
        return;
      }
      mediaStreamRef.current = stream;

      const preferredTypes = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg'];
      const mimeType =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? preferredTypes.find(type => MediaRecorder.isTypeSupported(type)) || ''
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 14_000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 14_000 });
      mediaRecorderRef.current = recorder;
      recordingMimeRef.current = recorder.mimeType || mimeType || 'audio/webm';

      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) {
          recordingChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const action = recordingActionRef.current;
        const chunks = recordingChunksRef.current;
        const resolvedMime = (recorder.mimeType || recordingMimeRef.current || 'audio/webm').split(';')[0].trim();
        if (recordingTickRef.current) {
          window.clearInterval(recordingTickRef.current);
          recordingTickRef.current = null;
        }
        stream.getTracks().forEach(track => track.stop());
        if (mediaStreamRef.current === stream) mediaStreamRef.current = null;
        if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;
        recordingChunksRef.current = [];

        if (action !== 'send' || !chunks.length) {
          setRecordingSeconds(0);
          setRecordingState('idle');
          return;
        }

        const ext = resolvedMime.includes('mp4') ? 'm4a' : resolvedMime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(chunks, { type: resolvedMime });
        const file = new File([blob], `voice-${Date.now()}.${ext}`, { type: resolvedMime });
        void uploadAndSendMediaFile(file, targetContact, targetRoom)
          .catch(error => {
            setMessageError(error instanceof Error ? error.message : 'Voice message could not be sent.');
          })
          .finally(() => {
            setRecordingSeconds(0);
            setRecordingState('idle');
          });
      };

      recorder.start(250);
      setRecordingState('recording');
      recordingTickRef.current = window.setInterval(() => {
        setRecordingSeconds(prev => {
          const next = prev + 1;
          if (next >= 60) {
            window.setTimeout(() => sendVoiceRecording(), 0);
          }
          return next;
        });
      }, 1000);
    } catch {
      cleanupVoiceRecorder();
      setMessageError('Microphone permission is needed to record voice messages.');
    }
  }, [cleanupVoiceRecorder, recordingState, selectedContact, selectedRoom, sendVoiceRecording, stopTyping, uploadAndSendMediaFile]);

  if (sessionLoading || (requestedBotId && (!managedBotSession || user?.id !== requestedBotId))) {
    return <ChatShellSkeleton />;
  }
  if (!user || !token) return <AuthPanel onAuthenticated={onAuthenticated} />;

  const optimisticLounge: ChatRoomInfo = {
    id: 'lounge-loading',
    name: 'Lounge',
    description: 'Main community room',
    visibility: 'public',
    icon: 'sparkles',
    memberCount: 0,
    onlineCount: 0,
    joined: true,
    requiresPassword: false,
    isDefault: true,
    roomType: 'chat',
    canManage: false,
    bannerText: '',
    bannerImageUrl: '',
  };
  const activeWorkspaceRoom = selectedRoom || (roomsLoading && !selectedContact ? optimisticLounge : null);

  const handleReplyPick = (reply: ReplyQuote) => {
    setSelectedMessageId(null);
    setReplyTarget(reply);
    composerRef.current?.focus();
  };

  const dndDmBlocked = Boolean(
    selectedContact &&
      selectedContact.status === 'dnd' &&
      !historyLoading &&
      !activeMessages.some(msg => msg.senderId === selectedContact.id)
  );
  const totalNotificationCount = unreadTotal + unreadRooms.reduce((sum, item) => sum + item.summary.unreadCount, 0);

  const renderNotificationBell = (embedded: boolean) => (
    <NotificationBell
      unreadTotal={unreadTotal}
      unreadContacts={unreadContacts}
      unreadRooms={unreadRooms}
      contacts={contacts}
      embedded={embedded}
      hasHeader={Boolean(selectedContact || selectedRoom)}
      notifOpen={notifOpen}
      notifContainerRef={notifContainerRef}
      onlineIds={onlineIds}
      onToggleNotif={() => setNotifOpen(open => !open)}
      onCloseNotif={() => setNotifOpen(false)}
      onOpenConversation={sender => void openConversation(sender)}
      onOpenRoom={room => void openRoom(room)}
      onClearAll={clearAllNotifications}
    />
  );

  const composerElement = (
    <ChatComposer
      disabled={dndDmBlocked || (!selectedContact && !selectedRoom)}
      disabledPlaceholder={
        selectedContact
          ? `${selectedContact.username} is on DND · Ask them in the Lounge first`
          : !selectedRoom
            ? 'Loading Lounge…'
            : 'Messaging is disabled'
      }
      draft={draft}
      onDraftChange={next => {
        setDraft(next);
        if (profanityWarning) setProfanityWarning(null);
        emitTyping(Boolean(next.trim()));
      }}
      topBanner={
        profanityFilterActive && profanityWarning ? (
          <ProfanityBanner message={profanityWarning} onDismiss={() => setProfanityWarning(null)} />
        ) : null
      }
      onSend={sendMessage}
      onComposerKeyDown={handleComposerKey}
      onFocusComposer={scheduleKeyboardBottomPin}
      onBlurComposer={stopTyping}
      replyTarget={replyTarget}
      onCancelReply={() => setReplyTarget(null)}
      composerRef={composerRef}
      imageInputRef={imageInputRef}
      shareMenuOpen={shareMenuOpen}
      onToggleShareMenu={() => {
        setEffectsMenuOpen(false);
        setShareMenuOpen(open => !open);
      }}
      showEffects={Boolean(selectedContact)}
      anonymousMode={anonymousMode}
      onToggleAnonymousMode={() => setAnonymousMode(current => !current)}
      effectsMenuOpen={effectsMenuOpen}
      onToggleEffectsMenu={() => {
        setShareMenuOpen(false);
        setEffectsMenuOpen(open => !open);
      }}
      onTriggerEffect={emoji => void triggerScreenEffect(emoji)}
      onOpenYouTubeModal={() => setYoutubeModalOpen(true)}
      onOpenGiphyModal={() => setGiphyModalOpen(true)}
      onOpenGamesModal={() => setGamesModalOpen(true)}
      onOpenDoodleModal={() => setDoodleModalOpen(true)}
      onStartWatchTogether={() => void startWatchTogether()}
      onSendLiveMedia={sendLiveMedia}
      recordingState={recordingState}
      recordingSeconds={recordingSeconds}
      onStartRecording={() => void startVoiceRecording()}
      onCancelRecording={cancelVoiceRecording}
      onSendRecording={sendVoiceRecording}
      youtubePlayer={youtubePlayer}
      youtubePlayerMinimized={youtubePlayerMinimized}
      youtubePlaying={youtubePlaying}
      onToggleYouTubePlay={() => sendYoutubeCommand(youtubePlaying ? 'pauseVideo' : 'playVideo')}
      onPrevYouTube={() => sendYoutubeCommand('previousVideo')}
      onNextYouTube={() => sendYoutubeCommand('nextVideo')}
      onRestoreYouTube={() => setYoutubePlayerMinimized(false)}
      minimizedContacts={minimizedContacts}
      onRestoreChat={chat => void openConversation(chat)}
    />
  );

  return (
    <main className="chat-shell flex overflow-hidden text-[var(--text-primary)]">
      <ChatSidebar
        sidebarOpen={sidebarOpen}
        onCloseSidebar={() => setSidebarOpen(false)}
        search={search}
        onSearchChange={setSearch}
        peopleTab={peopleTab}
        onTabChange={setPeopleTab}
        rooms={rooms}
        roomsLoading={roomsLoading}
        contacts={contacts}
        messages={messages}
        visibleContacts={visibleContacts}
        contactsLoading={contactsLoading}
        onlineIds={onlineIds}
        typingUserIds={typingUserIds}
        selectedId={selectedId}
        activeRoomId={activeRoomId}
        socketStatus={socketStatus}
        socketIssue={socketIssue}
        user={user}
        sidebarWeather={siteTheme.sidebarWeather}
        theme={theme}
        themeMenuOpen={themeMenuOpen}
        onToggleThemeMenu={() => setThemeMenuOpen(open => !open)}
        onSelectTheme={value => {
          setTheme(value);
          setThemeMenuOpen(false);
        }}
        onOpenRoom={room => void openRoom(room)}
        onDeleteRoom={room => void deleteRoom(room)}
        onOpenRoomCreate={() => setRoomCreateOpen(true)}
        onOpenProfile={userId => void openProfile(userId)}
        onOpenConversation={contact => void openConversation(contact)}
        onDeleteChat={contact => setDeleteChatTarget(contact)}
        onOpenLogoutConfirm={() => setLogoutConfirmOpen(true)}
      />

      <section className="relative min-w-0 flex-1 flex flex-col">
        {managedBotSession && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px]">
            <span className="min-w-0 truncate font-medium text-[var(--text-primary)]">
              Managing {user?.username}
            </span>
            <button
              type="button"
              onClick={exitManagedBotSession}
              aria-label="Return to admin"
              title="Return to admin"
              className="shrink-0 rounded-md border border-[var(--glass-border)] bg-[var(--surface-primary)] px-2 py-1 text-[10px] font-semibold text-[var(--text-primary)]"
            >
              Admin
            </button>
          </div>
        )}
        {liveInviteBanner && (
          <div className="mx-3 mt-2 flex items-center justify-between gap-2 rounded-2xl border border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] px-3.5 py-2 text-xs text-[var(--foreground)] shadow-lg sm:mx-5">
            <span>
              <strong className="text-[var(--gz-accent-3)]">{liveInviteBanner.fromUsername}</strong> invited you to a live{' '}
              <span className="font-semibold capitalize">{liveInviteBanner.mode}</span> room
            </span>
            <div className="flex items-center gap-1.5">
              <a
                href={`/live/${encodeURIComponent(liveInviteBanner.roomCode)}`}
                className="ios-send-btn rounded-lg px-2.5 py-1 text-[11px] font-semibold"
              >
                Join
              </a>
              <button
                type="button"
                onClick={() => setLiveInviteBanner(null)}
                className="rounded-lg border border-[var(--glass-border)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
        {!activeWorkspaceRoom && !selectedContact && renderNotificationBell(false)}

        {activeWorkspaceRoom ? (
          activeWorkspaceRoom.roomType === 'scribble' ? (
            <ScribbleWorkspace
              selectedRoom={activeWorkspaceRoom}
              hasOverlayChat={Boolean(selectedContact)}
              user={user}
              token={token || ''}
              incomingEvent={scribbleEvent}
              onOpenRoomSettings={openRoomSettings}
              notificationBell={!selectedContact ? renderNotificationBell(true) : null}
              hasNotifications={!selectedContact && totalNotificationCount > 0}
            />
          ) : (
            <RoomWorkspace
              selectedRoom={activeWorkspaceRoom}
              hasOverlayChat={Boolean(selectedContact)}
              user={user}
              contacts={contacts}
              messages={selectedRoom ? roomMessages[selectedRoom.id] || [] : []}
              upcomingBirthdays={upcomingBirthdays}
              historyLoading={!selectedRoom || historyLoading}
              activeTypers={activeTypers}
              messageError={messageError}
              selectedMessageId={selectedMessageId}
              replyTarget={replyTarget}
              deletingMessageId={deletingMessageId}
              activeAudioId={activeAudioId}
              messageListRef={selectedContact ? undefined : messageListRef}
              bottomRef={selectedContact ? undefined : bottomRef}
              onScroll={handleMessageListScroll}
              onOpenBirthdays={() => setBirthdayOpen(true)}
              onOpenSidebar={() => setSidebarOpen(true)}
              chatBackground={resolvedChatBg}
              onOpenRoomSettings={selectedRoom ? openRoomSettings : () => {}}
              onOpenConversation={contact => void openConversation(contact)}
              onSelectMessage={setSelectedMessageId}
              onReplyToMessage={handleReplyPick}
              onDeleteMessage={message => void deleteMessageItem(message)}
              onOpenProfile={userId => void openProfile(userId)}
              onTagUser={tagUserInComposer}
              onPreviewYouTube={video => playYoutube(video)}
              onExpandMedia={setViewedImage}
              onActivateAudio={setActiveAudioId}
              onGameMove={handleGameMove}
              onAutoDeleteGame={autoDeleteGameMessage}
              notificationBell={!selectedContact ? renderNotificationBell(true) : null}
              hasNotifications={!selectedContact && totalNotificationCount > 0}
              composer={composerElement}
            />
          )
        ) : !selectedContact ? (
          <div className="flex h-full flex-col items-center justify-center overflow-y-auto px-5 py-8 text-center">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--accent-text)]">
              <MessageCircle className="h-6 w-6" />
            </span>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Your conversations</h2>
            <p className="mt-1 max-w-xs text-sm text-[var(--text-secondary)]">Choose someone to open your conversation.</p>
            <div className="mt-4 md:hidden">
              <button
                onClick={() => setSidebarOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
              >
                <Menu className="h-4 w-4" />
                Open chats
              </button>
            </div>
            {unreadTotal > 0 && (
              <p className="mt-2 text-xs text-[var(--accent-text)]">
                {unreadTotal} unread message{unreadTotal === 1 ? '' : 's'} from past conversations
              </p>
            )}
          </div>
        ) : null}

        {selectedContact && (
          <DirectChatOverlay
            selectedContact={selectedContact}
            chatClosing={chatClosing}
            isOnline={onlineIds.has(selectedContact.id)}
            user={user}
            contacts={contacts}
            messages={activeMessages}
            historyLoading={historyLoading}
            activeTypers={activeTypers}
            messageError={messageError}
            selectedMessageId={selectedMessageId}
            replyTarget={replyTarget}
            deletingMessageId={deletingMessageId}
            activeAudioId={activeAudioId}
            messageListRef={messageListRef}
            bottomRef={bottomRef}
            onScroll={handleMessageListScroll}
            onMinimize={minimizeActiveChat}
            onOpenSidebar={() => setSidebarOpen(true)}
            chatBackground={resolvedChatBg}
            onOpenProfile={userId => void openProfile(userId)}
            onSelectMessage={setSelectedMessageId}
            onReplyToMessage={handleReplyPick}
            onDeleteMessage={message => void deleteMessageItem(message)}
            onTagUser={tagUserInComposer}
            onPreviewYouTube={video => playYoutube(video, { syncWithPeerId: selectedContact.id })}
            onExpandMedia={setViewedImage}
            onActivateAudio={setActiveAudioId}
            onPlayEffect={showScreenEffect}
            onGameMove={handleGameMove}
            onAutoDeleteGame={autoDeleteGameMessage}
            notificationBell={renderNotificationBell(true)}
            hasNotifications={totalNotificationCount > 0}
            dndBlocked={dndDmBlocked}
            composer={composerElement}
          />
        )}

        {activeEffect && <ScreenEffectOverlay effect={activeEffect} />}

        {adminBroadcast && (
          <div
            role="status"
            aria-live="polite"
            className="ios-glass-panel pointer-events-auto fixed bottom-20 right-4 z-50 w-[min(92vw,340px)] rounded-2xl p-3.5"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <span className="gz-accent-soft mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-xl border">
                  <Bell className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{adminBroadcast.title}</p>
                  <p className="mt-0.5 text-[11px] leading-4 text-[var(--text-secondary)]">{adminBroadcast.body}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdminBroadcast(null)}
                aria-label="Dismiss announcement"
                className="shrink-0 rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {roomCreateOpen && (
        <RoomCreateModal
          roomNameDraft={roomNameDraft}
          onRoomNameChange={setRoomNameDraft}
          roomTypeDraft={roomTypeDraft}
          onRoomTypeChange={setRoomTypeDraft}
          roomIconDraft={roomIconDraft}
          onRoomIconChange={setRoomIconDraft}
          roomPrivateDraft={roomPrivateDraft}
          onRoomPrivateChange={setRoomPrivateDraft}
          roomPasswordDraft={roomPasswordDraft}
          onRoomPasswordChange={setRoomPasswordDraft}
          roomBannerTextDraft={roomBannerTextDraft}
          onRoomBannerTextChange={setRoomBannerTextDraft}
          roomBannerImageDraft={roomBannerImageDraft}
          onRoomBannerImageChange={setRoomBannerImageDraft}
          roomNotificationsDraft={roomNotificationsDraft}
          onRoomNotificationsChange={setRoomNotificationsDraft}
          roomFilterDraft={roomFilterDraft}
          onRoomFilterChange={setRoomFilterDraft}
          roomCreateError={roomCreateError}
          onSubmit={createRoom}
          onClose={() => setRoomCreateOpen(false)}
        />
      )}

      {roomPassTarget && (
        <RoomPasswordModal
          roomPassDraft={roomPassDraft}
          onRoomPassChange={setRoomPassDraft}
          roomJoinError={roomJoinError}
          roomJoinLoading={roomJoinLoading}
          onSubmit={joinPrivateRoom}
          onClose={() => setRoomPassTarget(null)}
        />
      )}

      {roomSettingsOpen && selectedRoom && (
        <RoomSettingsModal
          selectedRoom={selectedRoom}
          contacts={contacts}
          roomSettingsIconDraft={roomSettingsIconDraft}
          onIconChange={setRoomSettingsIconDraft}
          roomSettingsBannerTextDraft={roomSettingsBannerTextDraft}
          onBannerTextChange={setRoomSettingsBannerTextDraft}
          roomSettingsBannerImageDraft={roomSettingsBannerImageDraft}
          onBannerImageChange={setRoomSettingsBannerImageDraft}
          roomSettingsNotificationsDraft={roomSettingsNotificationsDraft}
          onNotificationsChange={setRoomSettingsNotificationsDraft}
          roomSettingsFilterDraft={roomSettingsFilterDraft}
          onFilterChange={setRoomSettingsFilterDraft}
          roomSettingsPasswordDraft={roomSettingsPasswordDraft}
          onPasswordChange={setRoomSettingsPasswordDraft}
          roomSettingsMembersDraft={roomSettingsMembersDraft}
          onToggleMember={memberId =>
            setRoomSettingsMembersDraft(current => (current.includes(memberId) ? current.filter(id => id !== memberId) : [...current, memberId]))
          }
          roomSettingsMemberSearch={roomSettingsMemberSearch}
          onMemberSearchChange={setRoomSettingsMemberSearch}
          roomSettingsSaving={roomSettingsSaving}
          roomSettingsError={roomSettingsError}
          onSubmit={saveRoomSettings}
          onClose={() => setRoomSettingsOpen(false)}
        />
      )}

      {birthdayOpen && (
        <BirthdaysModal
          upcomingBirthdays={upcomingBirthdays}
          onSelectContact={contact => void openConversation(contact)}
          onClose={() => setBirthdayOpen(false)}
        />
      )}

      {gamesModalOpen && (
        <GamePickerModal
          mode={selectedContact ? 'dm' : 'room'}
          onStartGame={(kind, custom) => void startChatGame(kind, custom)}
          onUploadGameAudio={uploadGameAudio}
          onClose={() => setGamesModalOpen(false)}
        />
      )}

      {doodleModalOpen && selectedContact && (
        <QuickDoodleModal
          onSendDoodle={async (file, viewOnce) => {
            await uploadAndSendMediaFile(file, selectedContact, null, viewOnce);
          }}
          onClose={() => setDoodleModalOpen(false)}
        />
      )}

      {pendingImage && (
        <ImageSendModal
          previewUrl={pendingImage.previewUrl}
          fileName={pendingImage.file.name}
          viewOnce={pendingImage.viewOnce}
          uploading={uploadingMedia}
          error={pendingImageError}
          onToggleViewOnce={next => setPendingImage(current => (current ? { ...current, viewOnce: next } : current))}
          onCancel={cancelPendingImage}
          onConfirmSend={() => void confirmSendPendingImage()}
        />
      )}

      {viewedImage &&
        (viewedImage.viewOnce ? (
          <ViewOnceLightbox
            media={viewedImage}
            onConsume={consumeViewOnceMedia}
            onClose={() => setViewedImage(null)}
          />
        ) : (
          <ImageLightbox media={viewedImage} onClose={() => setViewedImage(null)} />
        ))}

      {youtubeModalOpen && (
        <YouTubeSearchModal
          youtubeSearchQuery={youtubeSearchQuery}
          onSearchQueryChange={setYoutubeSearchQuery}
          youtubeUrlDraft={youtubeUrlDraft}
          onUrlDraftChange={setYoutubeUrlDraft}
          canShareToChat={Boolean(selectedContact || selectedRoom)}
          onPreview={setYoutubePreview}
          onPlayMini={playYoutube}
          onShareLink={() => void shareYoutubeLink()}
          onClose={() => setYoutubeModalOpen(false)}
        />
      )}

      {giphyModalOpen && token && (
        <GiphyPickerModal
          token={token}
          onSelectGif={async gif => {
            await sendMessageText(gif.url);
            setGiphyModalOpen(false);
          }}
          onClose={() => setGiphyModalOpen(false)}
        />
      )}

      {youtubePreview && (
        <YouTubePreviewModal
          video={youtubePreview}
          onShare={video => void shareYoutubeVideo(video)}
          onPlayFloating={playYoutube}
          onClose={() => setYoutubePreview(null)}
        />
      )}

      {youtubePlayer && (
        <FloatingYouTubePlayer
          youtubePlayer={youtubePlayer}
          youtubePlayerMinimized={youtubePlayerMinimized}
          youtubePlaying={youtubePlaying}
          youtubePos={youtubePos}
          youtubeCardRef={youtubeCardRef}
          playerControlsRef={youtubeControlsRef}
          syncedPeerName={
            youtubeSyncPeerId && selectedId === youtubeSyncPeerId
              ? contacts.find(c => c.id === youtubeSyncPeerId)?.username || 'Friend'
              : null
          }
          onStartDrag={startYoutubeDrag}
          onPlayingChange={setYoutubePlaying}
          onTogglePlay={() => sendYoutubeCommand(youtubePlaying ? 'pauseVideo' : 'playVideo')}
          onSeek={sec => emitDmYoutubeSync(youtubeSyncPeerIdRef.current, { action: 'seek', time: sec })}
          onPrev={() => sendYoutubeCommand('previousVideo')}
          onNext={() => sendYoutubeCommand('nextVideo')}
          onMinimize={() => {
            setYoutubePlayerMinimized(true);
            if (youtubePlaying) {
              window.setTimeout(() => youtubeControlsRef.current?.play(), 90);
              window.setTimeout(() => youtubeControlsRef.current?.play(), 320);
            }
          }}
          onClose={() => {
            emitDmYoutubeSync(youtubeSyncPeerIdRef.current, { action: 'close' });
            setYoutubePlayer(null);
            setYoutubeSyncPeerId(null);
            setYoutubePos(null);
            setYoutubePlayerMinimized(false);
            setYoutubePlaying(true);
          }}
        />
      )}

      {logoutConfirmOpen && <LogoutConfirmModal onConfirm={logout} onCancel={() => setLogoutConfirmOpen(false)} />}
      {staffAccessModalOpen && <StaffAccessModal onClose={() => setStaffAccessModalOpen(false)} />}
      {deleteChatTarget && (
        <DeleteChatModal
          target={deleteChatTarget}
          deletingChat={deletingChat}
          onConfirm={() => void confirmDeleteConversation()}
          onCancel={() => setDeleteChatTarget(null)}
        />
      )}

      {profileTarget && (
        <ProfileModal
          profileTarget={profileTarget}
          user={user}
          profileDetails={profileDetails}
          profileLoading={profileLoading}
          profileError={profileError}
          usernameDraft={usernameDraft}
          onUsernameDraftChange={setUsernameDraft}
          profileImageDraft={profileImageDraft}
          onProfileImageDraftChange={setProfileImageDraft}
          genderDraft={genderDraft}
          onGenderDraftChange={setGenderDraft}
          statusDraft={statusDraft}
          onStatusDraftChange={setStatusDraft}
          birthDateDraft={birthDateDraft}
          onBirthDateDraftChange={setBirthDateDraft}
          notifPermission={notifPermission}
          notifPromptNote={notifPromptNote}
          onPushNotificationsClick={() => void handlePushNotificationsClick()}
          notifPrefs={notifPrefs}
          onUpdateNotifPref={updateNotifPref}
          profileSaving={profileSaving}
          profileSaved={profileSaved}
          badgeDraft={badgeDraft}
          onBadgeDraftChange={setBadgeDraft}
          onUpdateMemberBadge={(badge, grant) => void updateMemberBadge(badge, grant)}
          onImpersonateBot={liveBotId => void impersonateBotFromProfile(liveBotId)}
          impersonatingBot={impersonatingBot}
          onMessageUser={targetProfile => {
            closeProfileModal();
            const existing = contacts.find(contact => contact.id === targetProfile.id);
            const targetContact: Contact = existing || {
              id: targetProfile.id,
              username: targetProfile.username,
              unreadCount: 0,
              lastActive: targetProfile.lastActive ?? null,
              profileImage: targetProfile.profileImage,
              gender: targetProfile.gender,
              badges: targetProfile.badges,
              role: targetProfile.role,
              birthday: targetProfile.birthday ?? null,
            };
            if (!existing) {
              setContacts(current =>
                current.some(item => item.id === targetContact.id) ? current : sortUsersByRank([...current, targetContact])
              );
            }
            void openConversation(targetContact);
          }}
          onSaveProfile={saveProfile}
          onAutoReplyChange={enabled => void updateAutoReply(enabled)}
          onClose={closeProfileModal}
        />
      )}
    </main>
  );
}
