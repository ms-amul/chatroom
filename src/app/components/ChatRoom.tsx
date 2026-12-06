'use client';

import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Cake, ChevronDown, LoaderCircle, Menu,
  LogOut, MapPin, MessageCircle, MoreHorizontal, Pencil, Search, Send, Shield,
  UserRound, Wifi, WifiOff, X
} from 'lucide-react';
import AuthPanel, { ChatroomUser } from '@/app/components/AuthPanel';
import MemberBadges from '@/app/components/MemberBadges';
import UserAvatar from '@/app/components/UserAvatar';
import { BADGE_LABELS, MEMBER_BADGES, type MemberBadge } from '@/lib/badges';

interface Contact {
  id: string;
  username: string;
  unreadCount: number;
  lastMessage?: string;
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
  birthdayVisible?: boolean;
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
  sentAt: string;
  roomId?: string;
}

interface ChatRoomInfo { id: string; name: string; description: string; visibility: 'public' | 'private'; memberCount: number; joined: boolean; isDefault: boolean; canManage: boolean }

interface ConversationSummary {
  userId: string;
  unreadCount: number;
  lastMessage?: { text: string };
}

export default function ChatRoom() {
  const [user, setUser] = useState<ChatroomUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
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
  const [birthdayOpen, setBirthdayOpen] = useState(false);
  const [roomCreateOpen, setRoomCreateOpen] = useState(false);
  const [roomNameDraft, setRoomNameDraft] = useState('');
  const [roomPrivateDraft, setRoomPrivateDraft] = useState(false);
  const [privateMemberDraft, setPrivateMemberDraft] = useState<string[]>([]);
  const [badgeDraft, setBadgeDraft] = useState('');
  const [profileTarget, setProfileTarget] = useState<string | null>(null);
  const [profileDetails, setProfileDetails] = useState<ProfileDetails | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileImageDraft, setProfileImageDraft] = useState('');
  const [birthDateDraft, setBirthDateDraft] = useState('');
  const [birthdayVisibleDraft, setBirthdayVisibleDraft] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [draft, setDraft] = useState('');
  const [socketStatus, setSocketStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'unconfigured'>('connecting');
  const [socketIssue, setSocketIssue] = useState('');
  const [contactsLoading, setContactsLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [messageError, setMessageError] = useState('');
  const socketRef = useRef<WebSocket | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const selectedContact = contacts.find(contact => contact.id === selectedId) || null;
  const selectedRoom = rooms.find(room => room.id === activeRoomId) || null;
  const unreadTotal = contacts.reduce((total, contact) => total + contact.unreadCount, 0);
  const visibleContacts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return contacts
      .filter(contact => {
        if (peopleTab === 'conversations' && !contact.lastMessage && !messages[contact.id]?.length) return false;
        return contact.username.toLowerCase().includes(query);
      })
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
      .catch(() => localStorage.removeItem('chatroom-token'))
      .finally(() => setSessionLoading(false));
  }, []);

  useEffect(() => {
    if (!user || !token) return;
    let cancelled = false;
    let disposeRealtime: () => void = () => {};
    const handlePresence = (userIds: string[]) => {
      setOnlineIds(new Set(userIds.filter(id => id !== user.id)));
    };
    const handleIncomingMessage = (message: ChatMessage) => {
      const peerId = message.senderId === user.id ? message.recipientId : message.senderId;
      setMessages(current => {
        const existing = current[peerId] || [];
        return existing.some(item => item.id === message.id) ? current : { ...current, [peerId]: [...existing, message] };
      });
      setContacts(current => current.map(contact => {
        if (contact.id !== peerId) return contact;
        const isCurrentThread = selectedIdRef.current === peerId;
        return {
          ...contact,
          lastMessage: message.text,
          unreadCount: message.senderId === user.id || isCurrentThread ? 0 : contact.unreadCount + 1
        };
      }));
      if (message.senderId !== user.id && selectedIdRef.current === peerId) {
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
    const syncActiveConversation = async () => {
      const peerId = selectedIdRef.current;
      if (!peerId) return;
      try {
        const response = await fetch('/api/chat/conversations/' + peerId, { headers: { Authorization: 'Bearer ' + token } });
        const data = await response.json();
        if (data.success) setMessages(current => ({ ...current, [peerId]: data.messages }));
        await fetch('/api/chat/conversations/' + peerId, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token } });
        setContacts(current => current.map(contact => contact.id === peerId ? { ...contact, unreadCount: 0 } : contact));
      } catch {
        // The next conversation refresh will recover messages missed during reconnect.
      }
    };

      let reconnectDelay = 1000;
      let reconnectTimer: number | undefined;
      let heartbeatTimer: number | undefined;
      const endpoint = new URL('/api/chat/realtime', window.location.origin);
      endpoint.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

      const connect = () => {
        if (cancelled) return;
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
              void syncActiveConversation();
              heartbeatTimer = window.setInterval(() => {
                if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'heartbeat' }));
              }, 15000);
            } else if (message.type === 'presence:list') {
              handlePresence(message.userIds || []);
            } else if (message.type === 'presence:update') {
              setOnlineIds(current => {
                const next = new Set(current);
                if (message.online && message.userId !== user.id) next.add(message.userId);
                else next.delete(message.userId);
                return next;
              });
            } else if (message.type === 'chat:message') {
              handleIncomingMessage(message.message);
            } else if (message.type === 'room:message') {
              handleRoomMessage(message.roomId, message.message);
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
          if (heartbeatTimer) window.clearInterval(heartbeatTimer);
          setSocketStatus('disconnected');
          setOnlineIds(new Set());
          if (event.code === 4401) {
            setSocketIssue('Your session is invalid or expired. Sign out and sign in again.');
            return;
          }
          if (!cancelled) {
            const delay = reconnectDelay + Math.random() * 500;
            reconnectDelay = Math.min(reconnectDelay * 2, 30000);
            reconnectTimer = window.setTimeout(connect, delay);
          }
        };
      };

      connect();
      disposeRealtime = () => {
        cancelled = true;
        if (reconnectTimer) window.clearTimeout(reconnectTimer);
        if (heartbeatTimer) window.clearInterval(heartbeatTimer);
        const realtime = socketRef.current;
        if (realtime instanceof WebSocket) realtime.close();
      };
    Promise.all([
      fetch('/api/chat/users', { headers: { Authorization: `Bearer ${token}` } }).then(response => response.json()),
      fetch('/api/chat/conversations', { headers: { Authorization: `Bearer ${token}` } }).then(response => response.json()),
      fetch('/api/chat/rooms', { headers: { Authorization: `Bearer ${token}` } }).then(response => response.json())
    ])
      .then(([usersData, conversationsData, roomsData]: [
        { success: boolean; users: Array<Omit<Contact, 'unreadCount' | 'lastMessage'>> },
        { success: boolean; conversations: ConversationSummary[] },
        { success: boolean; rooms: ChatRoomInfo[] }
      ]) => {
        if (cancelled || !usersData.success) return;
        const summaries = new Map(conversationsData.conversations.map(conversation => [conversation.userId, conversation]));
        setContacts(usersData.users.map((contact: Omit<Contact, 'unreadCount' | 'lastMessage'>) => {
          const summary = summaries.get(contact.id);
          return { ...contact, unreadCount: summary?.unreadCount || 0, lastMessage: summary?.lastMessage?.text };
        }));
        if (roomsData.success) setRooms(roomsData.rooms);
        const lounge = roomsData.rooms?.find(room => room.isDefault);
        if (lounge && !selectedIdRef.current) {
          setActiveRoomId(lounge.id);
          fetch(`/api/chat/rooms/${lounge.id}/messages`, { headers: { Authorization: `Bearer ${token}` } }).then(response => response.json()).then(data => { if (data.success) setRoomMessages(current => ({ ...current, [lounge.id]: data.messages })); }).catch(() => undefined);
        }
      })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setContactsLoading(false); });

    return () => {
      cancelled = true;
      disposeRealtime();
      socketRef.current = null;
    };
  }, [token, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, roomMessages, selectedId, activeRoomId]);

  const onAuthenticated = (nextToken: string, nextUser: ChatroomUser) => {
    localStorage.setItem('chatroom-token', nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setContactsLoading(true);
  };

  const logout = () => {
    const realtime = socketRef.current;
    if (realtime instanceof WebSocket) realtime.close();
    socketRef.current = null;
    localStorage.removeItem('chatroom-token');
    setToken(null);
    setUser(null);
    setContacts([]);
    setMessages({});
    setSelectedId(null);
    selectedIdRef.current = null;
  };

  const openRoom = async (room: ChatRoomInfo) => {
    let joined = room.joined;
    if (!joined) {
      const join = await fetch(`/api/chat/rooms/${room.id}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      const result = await join.json();
      if (!join.ok) { setMessageError(result.error || 'Unable to join this room.'); return; }
      joined = true;
      setRooms(current => current.map(item => item.id === room.id ? { ...item, joined: true, memberCount: item.memberCount + 1 } : item));
    }
    setSelectedId(null); selectedIdRef.current = null; setActiveRoomId(room.id); setSidebarOpen(false); setMessageError('');
    try {
      const response = await fetch(`/api/chat/rooms/${room.id}/messages`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load room history.');
      setRoomMessages(current => ({ ...current, [room.id]: data.messages }));
    } catch (error) { setMessageError(error instanceof Error ? error.message : 'Unable to load room history.'); }
  };

  const createRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const response = await fetch('/api/chat/rooms', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: roomNameDraft, visibility: roomPrivateDraft ? 'private' : 'public', memberIds: privateMemberDraft }) });
    const data = await response.json();
    if (!response.ok) { setMessageError(data.error || 'Unable to create room.'); return; }
    setRooms(current => [...current, data.room]); setRoomCreateOpen(false); setRoomNameDraft(''); setRoomPrivateDraft(false); setPrivateMemberDraft([]); void openRoom(data.room);
  };

  const openProfile = async (userId: string) => {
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
      setBirthDateDraft(details.dateOfBirth || '');
      setBirthdayVisibleDraft(Boolean(details.birthdayVisible));
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to load profile.');
    } finally {
      setProfileLoading(false);
    }
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileSaving(true);
    setProfileError('');
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileImage: profileImageDraft.trim(), dateOfBirth: birthDateDraft || null, birthdayVisible: birthdayVisibleDraft })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to save profile.');
      setProfileDetails(data.profile);
      setUser(current => current ? { ...current, ...data.profile } : current);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Unable to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const updateMemberBadge = async (badge: string, grant: boolean) => {
    if (!profileDetails || !profileTarget || profileTarget === user?.id || !MEMBER_BADGES.includes(badge as MemberBadge)) return;
    const badges = grant ? [...new Set([...(profileDetails.badges || []), badge])] : (profileDetails.badges || []).filter(value => value !== badge);
    const response = await fetch('/api/admin/users/' + profileTarget, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ badges }) });
    const data = await response.json();
    if (!response.ok) { setProfileError(data.error || 'Unable to update member badges.'); return; }
    setProfileDetails(current => current ? { ...current, badges: data.user.badges } : current);
    setContacts(current => current.map(contact => contact.id === profileTarget ? { ...contact, badges: data.user.badges } : contact));
    setBadgeDraft('');
  };

  const openConversation = async (contact: Contact) => {
    selectedIdRef.current = contact.id;
    setSelectedId(contact.id);
    setActiveRoomId(null);
    setSidebarOpen(false);
    setDraft('');
    setMessageError('');
    setHistoryLoading(true);
    setContacts(current => current.map(item => item.id === contact.id ? { ...item, unreadCount: 0 } : item));
    markConversationRead(contact.id);

    try {
      const response = await fetch(`/api/chat/conversations/${contact.id}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to load messages.');
      setMessages(current => ({ ...current, [contact.id]: data.messages }));
      await fetch(`/api/chat/conversations/${contact.id}`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to load messages.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || (!selectedContact && !selectedRoom)) return;
    setMessageError('');
    try {
      const endpoint = selectedRoom ? `/api/chat/rooms/${selectedRoom.id}/messages` : '/api/chat/conversations/' + selectedContact!.id;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Message could not be sent.');
      const savedMessage = data.message as ChatMessage;
      if (selectedRoom) setRoomMessages(current => ({ ...current, [selectedRoom.id]: [...(current[selectedRoom.id] || []), { ...savedMessage, roomId: selectedRoom.id }] }));
      else {
        setMessages(current => {
          const existing = current[selectedContact!.id] || [];
          return existing.some(message => message.id === savedMessage.id) ? current : { ...current, [selectedContact!.id]: [...existing, savedMessage] };
        });
        setContacts(current => current.map(contact => contact.id === selectedContact!.id ? { ...contact, lastMessage: savedMessage.text } : contact));
      }
      setDraft('');
      if (composerRef.current) composerRef.current.style.height = '42px';
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Message could not be sent.');
    }
  };

  const handleComposerKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  if (sessionLoading) {
    return <main className="grid min-h-[100dvh] place-items-center bg-[#090b0e]"><LoaderCircle className="h-6 w-6 animate-spin text-[#efa64b]" /></main>;
  }
  if (!user || !token) return <AuthPanel onAuthenticated={onAuthenticated} />;

  return (
    <main className="relative flex h-[100dvh] overflow-hidden bg-[#090b0e] text-[#eee9e2]">
      {sidebarOpen && <button className="fixed inset-0 z-30 cursor-default bg-black/60 backdrop-blur-[2px]" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[min(88vw,360px)] shrink-0 flex-col border-r border-white/[0.08] bg-[#0f1216] shadow-[24px_0_80px_rgba(0,0,0,.45)] transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-white/[0.07] px-4 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#29170d]"><MessageCircle className="h-4 w-4" /></div>
            <div>
              <h1 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
                <button onClick={() => setSidebarOpen(false)} className="rounded-md">Chatroom</button>
                {unreadTotal > 0 && <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#25170c]">{unreadTotal}</span>}
              </h1>
              <p className="mt-0.5 text-[10px] text-[#89857f]">Live conversations · 7-day history</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 text-[10px] font-medium text-[#a5a09a]">
            {socketStatus === 'connected' ? <Wifi className="h-3 w-3 text-emerald-400" /> : <WifiOff className="h-3 w-3 text-[#817b74]" />}
            {socketStatus === 'connected' ? 'Connected' : socketStatus === 'connecting' ? 'Connecting' : socketStatus === 'unconfigured' ? 'Setup required' : 'Offline'}
          </div>
        </header>

        <div className="p-4 pb-3">
          <label className="relative block">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77736d]" />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search people" className="h-11 w-full rounded-xl border border-white/[0.06] bg-[#171b20] pl-10 pr-4 text-sm outline-none transition-colors placeholder:text-[#77736d] focus:border-orange-400/50" />
          </label>
        </div>

        <nav aria-label="Chat sections" className="mx-3 mb-3 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-[#111519] p-1">
          {([
            { id: 'conversations', label: 'Chats', count: contacts.filter(contact => Boolean(contact.lastMessage || messages[contact.id]?.length)).length, title: 'Conversations' },
            { id: 'rooms', label: 'Rooms', count: rooms.length, title: 'Chat rooms' },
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
          {rooms.map(room => <button key={room.id} onClick={() => void openRoom(room)} className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors ${activeRoomId === room.id ? 'bg-[#2a2119]' : 'hover:bg-white/[0.035]'}`}><span className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-[#e7ae6b]">#</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{room.name}{room.visibility === 'private' && <span className="ml-1 text-[9px] text-[#827c74]">Private</span>}</span><span className="mt-0.5 block truncate text-[10px] text-[#817c75]">{room.memberCount} members · {room.description || 'Room chat'}</span></span></button>)}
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
            const preview = messages[contact.id]?.at(-1)?.text || contact.lastMessage || (onlineIds.has(contact.id) ? 'Online now' : 'Offline');
            return (
              <div key={contact.id} className={`mb-1 flex items-center rounded-xl transition-colors ${active ? 'bg-[#2a2119]' : 'hover:bg-white/[0.035]'}`}>
                <button onClick={() => openConversation(contact)} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left">
                  <span className="relative">
                    <UserAvatar username={contact.username} src={contact.profileImage} size="md" />
                    <span className={"absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#0f1216] " + (onlineIds.has(contact.id) ? "bg-emerald-400" : "bg-[#77736d]")} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <MemberBadges badges={contact.badges} role={contact.role} />
                      <span className="max-w-full truncate text-sm font-medium text-[#e7e1d9]">{contact.username}</span>
                      {contact.unreadCount > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-[#25170c]" aria-label={contact.unreadCount + ' unread messages'}>{contact.unreadCount}</span>}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-[#8b867f]">{preview}</span>
                  </span>
                </button>
              </div>
            );
          })}
        </div></>}

        <footer className="flex shrink-0 items-center justify-between border-t border-white/[0.07] px-4 py-3">
          <button type="button" onClick={() => void openProfile(user.id)} className="flex min-w-0 items-center gap-2.5 rounded-xl text-left transition-opacity hover:opacity-80" aria-label="Edit your profile">
            <UserAvatar username={user.username} src={user.profileImage} size="sm" />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-1"><span className="truncate text-xs font-medium text-[#d3cdc4]">{user.username}</span><MemberBadges badges={user.badges} role={user.role} /></span>
              <span className="mt-0.5 block text-[10px] text-[#77736d]">{unreadTotal ? `${unreadTotal} unread` : 'Edit profile'}</span>
            </span>
          </button>
          <div className="flex items-center gap-1">
            {user.role === 'admin' && <Link href="/admin" title="Admin panel" className="rounded-lg p-2 text-[#8b867f] transition-colors hover:bg-white/[0.05] hover:text-[#f1ae62]"><Shield className="h-4 w-4" /></Link>}
            <button onClick={logout} aria-label="Log out" title="Log out" className="rounded-lg p-2 text-[#8b867f] transition-colors hover:bg-white/[0.05] hover:text-rose-300"><LogOut className="h-4 w-4" /></button>
          </div>
        </footer>
      </aside>

      <section className="min-w-0 flex-1 flex flex-col">
        {selectedContact || selectedRoom ? (
          <>
            <header className="flex h-[72px] shrink-0 items-center gap-3 border-b border-white/[0.07] bg-[#0f1216] px-3 sm:px-6">
              <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 text-[#99928a] hover:bg-white/[0.05]" aria-label="Open sidebar"><Menu className="h-5 w-5" /></button>
              {selectedContact ? <span className="relative">
                <UserAvatar username={selectedContact.username} src={selectedContact.profileImage} size="md" />
                <span className={"absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#0f1216] " + (onlineIds.has(selectedContact.id) ? "bg-emerald-400" : "bg-[#77736d]")} />
              </span> : <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-lg text-[#e7ae6b]">#</span>}
              <div className="min-w-0 flex-1">
                {selectedContact ? <><div className="flex flex-wrap items-center gap-1.5"><MemberBadges badges={selectedContact.badges} role={selectedContact.role} /><h2 className="truncate text-sm font-semibold">{selectedContact.username}</h2></div><p className={"text-[11px] " + (onlineIds.has(selectedContact.id) ? "text-emerald-400" : "text-[#8b867f]")}>{onlineIds.has(selectedContact.id) ? "Online now" : "Offline"}</p></> : <><h2 className="truncate text-sm font-semibold">{selectedRoom!.name}</h2><p className="text-[11px] text-[#8b867f]">{selectedRoom!.memberCount} members · {selectedRoom!.visibility === 'private' ? 'Private room' : 'Everyone can join'}</p></>}
              </div>
              <button onClick={() => setBirthdayOpen(true)} className="rounded-lg border border-white/[0.07] p-2 text-[#aaa39a] transition-colors hover:border-amber-300/20 hover:bg-white/[0.05] hover:text-amber-200" aria-label="Member birthdays" title="Member birthdays"><Cake className="h-4 w-4" /></button>
              {selectedContact && <button onClick={() => void openProfile(selectedContact.id)} className="rounded-lg border border-white/[0.07] p-2 text-[#aaa39a] transition-colors hover:border-amber-300/20 hover:bg-white/[0.05] hover:text-amber-200" aria-label="View profile and account details" title="Profile and details"><MoreHorizontal className="h-5 w-5" /></button>}
              <button onClick={() => { setSelectedId(null); selectedIdRef.current = null; setActiveRoomId(null); }} className="rounded-lg p-2 text-[#99928a] hover:bg-white/[0.05]" aria-label="Minimize chat" title="Minimize chat"><ChevronDown className="h-5 w-5" /></button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-8">
              <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end">
                {historyLoading ? (
                  <div className="my-auto flex justify-center"><LoaderCircle className="h-5 w-5 animate-spin text-[#d38a42]" /></div>
                ) : activeMessages.length === 0 ? (
                  <div className="my-auto text-center">
                    <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.025] text-[#efa64b]"><MessageCircle className="h-6 w-6" /></span>
                    <h3 className="text-sm font-semibold text-[#e7e1d9]">{selectedRoom ? `Welcome to ${selectedRoom.name}` : `Your chat with ${selectedContact?.username}`}</h3>
                    <p className="mt-1 text-xs text-[#8b867f]">{selectedRoom ? selectedRoom.description || 'Start the conversation with everyone in this room.' : 'Say hello to start a conversation.'}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeMessages.map(message => {
                      const mine = message.senderId === user.id;
                      return (
                        <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[86%] break-words rounded-2xl px-3.5 py-2 sm:max-w-[70%] ${mine ? 'rounded-br-md bg-gradient-to-br from-amber-300 via-orange-400 to-orange-500 text-[#28180d]' : 'rounded-bl-md border border-white/[0.06] bg-[#171b20] text-[#e8e1d9]'}`}>
                            {selectedRoom && <div className={`mb-1 flex items-center gap-1 text-[9px] font-semibold ${mine ? 'text-[#573720]' : 'text-[#bd9d78]'}`}><MemberBadges badges={mine ? user.badges : contacts.find(contact => contact.id === message.senderId)?.badges} role={mine ? user.role : contacts.find(contact => contact.id === message.senderId)?.role} /><span>{mine ? 'You' : message.senderUsername}</span></div>}
                            <div className="flex items-end gap-2">
                            <p className="whitespace-pre-wrap text-sm leading-5">{message.text}</p>
                              <div className={`mb-0.5 flex shrink-0 items-center gap-0.5 text-[9px] leading-none ${mine ? 'text-[#51321b]/75' : 'text-[#88827b]'}`}>
                                <time>{new Date(message.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={bottomRef} />
                  </div>
                )}
                {messageError && <p role="alert" className="mt-4 text-center text-xs text-rose-300">{messageError}</p>}
              </div>
            </div>

            <div className="shrink-0 border-t border-white/[0.07] bg-[#0f1216] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-4">
              <form onSubmit={sendMessage} className="mx-auto max-w-3xl">
                  <div className="flex items-end gap-2 rounded-2xl border border-white/[0.09] bg-[#171b20] p-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.18)] transition-colors focus-within:border-orange-400/55 focus-within:ring-2 focus-within:ring-orange-400/10">
                    <textarea ref={composerRef} value={draft} onChange={event => {
                      setDraft(event.target.value.slice(0, 2000));
                      event.target.style.height = '38px';
                      event.target.style.height = `${Math.min(event.target.scrollHeight, 128)}px`;
                    }} onKeyDown={handleComposerKey} placeholder="Write a message…" rows={1} maxLength={2000} className="max-h-32 min-h-[38px] flex-1 resize-none bg-transparent px-3 py-2 text-sm leading-5 text-[#eee9e2] outline-none placeholder:text-[#79736d]" aria-label="Message" />
                    <button type="submit" disabled={!draft.trim()} aria-label="Send message" className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#28180d] shadow-sm transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35">
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                                    <div className="flex items-center justify-between px-2 pt-1 text-[9px] text-[#8b867f]">
                    <span className="hidden sm:inline">Enter to send <span className="text-[#625e58]">&middot;</span> Shift + Enter for a new line</span>
                    <span className="tabular-nums sm:ml-auto">{draft.length}<span className="text-[#625e58]">/2000</span></span>
                  </div>
              </form>
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center overflow-y-auto px-5 py-8 text-center">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.025] text-[#efa64b]"><MessageCircle className="h-6 w-6" /></span>
            <h2 className="text-base font-semibold text-[#e7e1d9]">Your conversations</h2>
            <p className="mt-1 max-w-xs text-sm text-[#8b867f]">Choose someone to open your conversation.</p>
            <div className="mt-4 flex items-center gap-2"><button onClick={() => setSidebarOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-xs text-[#d5cec5] hover:bg-white/[0.06]"><Menu className="h-4 w-4" />Open chats</button><button onClick={() => setBirthdayOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-amber-300/15 bg-amber-300/[0.05] px-3 py-2 text-xs text-[#e8bd8d] hover:bg-amber-300/[0.1]"><Cake className="h-4 w-4" />Birthdays</button></div>
            {unreadTotal > 0 && <p className="mt-2 text-xs text-[#efa64b]">{unreadTotal} unread message{unreadTotal === 1 ? '' : 's'} from past conversations</p>}

            <section className="mt-8 w-full max-w-lg rounded-2xl border border-white/[0.07] bg-[#101317] p-4 text-left shadow-[0_18px_60px_rgba(0,0,0,0.2)] sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2"><Cake className="h-4 w-4 text-[#efad61]" /><h3 className="text-xs font-semibold tracking-wide text-[#e5ded5]">Upcoming birthdays</h3></div>
                <span className="text-[9px] uppercase tracking-[0.12em] text-[#77736d]">Shared by members</span>
              </div>
              {upcomingBirthdays.length ? <div className="divide-y divide-white/[0.05]">
                {upcomingBirthdays.map(({ contact, next, days }) => (
                  <button key={contact.id} onClick={() => { setBirthdayOpen(false); void openConversation(contact); }} className="flex w-full items-center gap-3 py-2.5 text-left first:pt-1 last:pb-0 hover:bg-white/[0.025]">
                    <UserAvatar username={contact.username} src={contact.profileImage} size="sm" />
                    <div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-[#d8d1c8]">{contact.username}</p><MemberBadges badges={contact.badges} role={contact.role} /></div>
                    <div className="text-right"><time className="block text-[11px] font-medium text-[#e6bd8d]">{next.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time><span className="text-[9px] text-[#77736d]">{days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`}</span></div>
                  </button>
                ))}
              </div> : <p className="rounded-xl bg-white/[0.025] px-3 py-3 text-[11px] leading-5 text-[#858079]">No upcoming birthdays are shared yet. You can add yours from your profile.</p>}
            </section>
          </div>
        )}
      </section>
      {roomCreateOpen && <div className="profile-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) setRoomCreateOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="room-create-title" className="profile-panel max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl border border-white/[0.09] bg-[#101317] p-5 shadow-[0_28px_100px_rgba(0,0,0,.55)] sm:max-w-md sm:rounded-3xl"><div className="mb-5 flex items-center justify-between"><div><p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[#c8874e]">Workspace</p><h2 id="room-create-title" className="mt-1 text-sm font-semibold">Create a room</h2></div><button onClick={() => setRoomCreateOpen(false)} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close"><X className="h-4 w-4" /></button></div><form onSubmit={createRoom} className="space-y-4"><label className="block"><span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Room name</span><input required minLength={2} maxLength={48} value={roomNameDraft} onChange={event => setRoomNameDraft(event.target.value)} placeholder="Design lounge" className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-sm outline-none focus:border-orange-400/50" /></label><label className="flex items-center gap-2.5 rounded-xl border border-white/[.07] bg-white/[.02] p-3 text-xs text-[#d4cdc4]"><input type="checkbox" checked={roomPrivateDraft} onChange={event => setRoomPrivateDraft(event.target.checked)} className="accent-orange-400" />Private, invite-only room</label>{roomPrivateDraft && <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-white/[.06] p-2"><p className="px-1 pb-1 text-[10px] text-[#8f887f]">Invite members</p>{contacts.map(contact => <label key={contact.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#cfc8bf] hover:bg-white/[.03]"><input type="checkbox" checked={privateMemberDraft.includes(contact.id)} onChange={event => setPrivateMemberDraft(current => event.target.checked ? [...current, contact.id] : current.filter(id => id !== contact.id))} className="accent-orange-400" />{contact.username}</label>)}</div>}<button className="h-10 w-full rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 text-xs font-semibold text-[#28180d]">Create room</button></form></section></div>}
      {birthdayOpen && <div className="profile-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) setBirthdayOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="birthday-title" className="profile-panel max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border border-white/[.09] bg-[#101317] shadow-[0_28px_100px_rgba(0,0,0,.55)] sm:max-w-md sm:rounded-3xl"><header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[.07] bg-[#101317]/95 px-5 py-4 backdrop-blur-xl"><div className="flex items-center gap-2"><Cake className="h-4 w-4 text-[#efad61]" /><div><p className="text-[9px] uppercase tracking-[.16em] text-[#a58d72]">Community</p><h2 id="birthday-title" className="text-sm font-semibold">Member birthdays</h2></div></div><button onClick={() => setBirthdayOpen(false)} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close birthdays"><X className="h-4 w-4" /></button></header><div className="divide-y divide-white/[.05] p-3">{upcomingBirthdays.length ? upcomingBirthdays.map(({ contact, next, days }) => <button key={contact.id} onClick={() => { setBirthdayOpen(false); void openConversation(contact); }} className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left hover:bg-white/[.035]"><UserAvatar username={contact.username} src={contact.profileImage} size="sm" /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-1"><MemberBadges badges={contact.badges} role={contact.role} /><span className="truncate text-xs font-medium">{contact.username}</span></span><span className="mt-1 block text-[10px] text-[#858079]">{days === 0 ? 'Birthday today · Send a message' : days === 1 ? 'Birthday tomorrow' : `Birthday in ${days} days`}</span></span><time className="text-[11px] text-[#e6bd8d]">{next.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></button>) : <p className="p-6 text-center text-xs text-[#8b867f]">No members have shared a birthday yet.</p>}</div></section></div>}
      {profileTarget && (
        <div className="profile-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setProfileTarget(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="profile-title" className="profile-panel max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-white/[0.09] bg-[#101317] shadow-[0_28px_100px_rgba(0,0,0,0.55)] sm:max-w-lg sm:rounded-3xl">
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.07] bg-[#101317]/95 px-5 py-4 backdrop-blur-xl sm:px-6">
              <div><p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[#c8874e]">Member profile</p><h2 id="profile-title" className="mt-1 text-sm font-semibold text-[#eee9e2]">{profileTarget === user.id ? 'Your profile' : 'About this member'}</h2></div>
              <button onClick={() => setProfileTarget(null)} className="rounded-xl border border-white/[0.08] p-2 text-[#aaa39a] transition-colors hover:bg-white/[0.05] hover:text-white" aria-label="Close profile"><X className="h-4 w-4" /></button>
            </header>
            {profileLoading ? <div className="grid min-h-56 place-items-center"><LoaderCircle className="h-5 w-5 animate-spin text-[#efa64b]" /></div> : profileError && !profileDetails ? <p role="alert" className="p-6 text-sm text-rose-300">{profileError}</p> : profileDetails && (
              <div className="space-y-5 p-5 sm:p-6">
                <div className="flex items-center gap-4">
                  <UserAvatar username={profileDetails.username} src={profileDetails.profileImage} size="xl" />
                  <div className="min-w-0"><h3 className="truncate text-lg font-semibold text-[#f0e9df]">{profileDetails.username}</h3><div className="mt-1.5"><MemberBadges badges={profileDetails.badges} role={profileDetails.role} /></div></div>
                </div>

                {profileTarget === user.id ? (
                  <form onSubmit={saveProfile} className="space-y-4 border-t border-white/[0.07] pt-5">
                    <label className="block"><span className="mb-1.5 block text-[11px] font-medium text-[#c5bfb7]">Profile image URL</span><input type="url" maxLength={500} value={profileImageDraft} onChange={event => setProfileImageDraft(event.target.value)} placeholder="https://…/photo.jpg" className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#171b20] px-3 text-xs text-[#eee9e2] outline-none placeholder:text-[#77736d] focus:border-orange-400/50" /></label>
                    <label className="block"><span className="mb-1.5 block text-[11px] font-medium text-[#c5bfb7]">Date of birth</span><input type="date" value={birthDateDraft} onChange={event => setBirthDateDraft(event.target.value)} max={new Date().toISOString().slice(0, 10)} className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#171b20] px-3 text-xs text-[#eee9e2] outline-none focus:border-orange-400/50" /></label>
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><input type="checkbox" checked={birthdayVisibleDraft} onChange={event => setBirthdayVisibleDraft(event.target.checked)} className="mt-0.5 accent-orange-400" /><span><span className="block text-[11px] font-medium text-[#d4cdc4]">Share my birthday</span><span className="mt-0.5 block text-[10px] leading-4 text-[#817c75]">Only the month and day appear in the birthday list. Your birth year stays private.</span></span></label>
                    {profileError && <p role="alert" className="text-xs text-rose-300">{profileError}</p>}
                    <button disabled={profileSaving} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 text-xs font-semibold text-[#28180d] shadow-sm transition-[filter] hover:brightness-110 disabled:opacity-50">{profileSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Pencil className="h-3.5 w-3.5" />}{profileSaving ? 'Saving profile…' : 'Save profile'}</button>
                  </form>
                ) : (
                  <div className="space-y-4 border-t border-white/[0.07] pt-5">
                    {user.role === 'admin' && <section className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#a69a89]">Member badges</p><div className="flex flex-wrap items-center gap-1.5">{(profileDetails.badges || []).map(badge => <button key={badge} onClick={() => void updateMemberBadge(badge, false)} className="rounded-full hover:opacity-70" title="Remove badge"><MemberBadges badges={[badge]} /><span className="ml-0.5 text-[9px] text-[#8a8176]">×</span></button>)}<select aria-label="Grant member badge" value={badgeDraft} onChange={event => { const value = event.target.value; setBadgeDraft(value); if (value) void updateMemberBadge(value, true); }} className="h-6 rounded-full border border-white/[0.09] bg-[#171b20] px-2 text-[9px] text-[#c5bfb7]"><option value="">+ Grant badge</option>{MEMBER_BADGES.filter(value => !(profileDetails.badges || []).includes(value)).map(value => <option key={value} value={value}>{BADGE_LABELS[value]}</option>)}</select></div></section>}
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
