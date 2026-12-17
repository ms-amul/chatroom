'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  ChevronLeft,
  Download,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Monitor,
  Moon,
  Pencil,
  Radio,
  Search,
  Shield,
  Sun,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import MemberBadges from '@/app/components/MemberBadges';
import { usePwa } from '@/app/components/PwaProvider';
import UserAvatar from '@/app/components/UserAvatar';
import { BADGE_LABELS, hasAdminAccess, type MemberBadge } from '@/lib/badges';
import { lastSeenLabel, RoomGlyph, type ChatMessage, type ChatRoomInfo, type Contact } from './types';

interface ChatSidebarProps {
  sidebarOpen: boolean;
  onCloseSidebar: () => void;
  search: string;
  onSearchChange: (value: string) => void;
  peopleTab: 'conversations' | 'rooms' | 'all';
  onTabChange: (tab: 'conversations' | 'rooms' | 'all') => void;
  rooms: ChatRoomInfo[];
  contacts: Contact[];
  messages: Record<string, ChatMessage[]>;
  visibleContacts: Contact[];
  contactsLoading: boolean;
  onlineIds: Set<string>;
  typingUserIds?: Set<string>;
  selectedId: string | null;
  activeRoomId: string | null;
  socketStatus: 'connecting' | 'connected' | 'disconnected' | 'unconfigured';
  socketIssue: string;
  user: ChatroomUser;
  theme: 'light' | 'dark' | 'system';
  themeMenuOpen?: boolean;
  onToggleThemeMenu?: () => void;
  onSelectTheme: (value: 'light' | 'dark' | 'system') => void;
  onOpenRoom: (room: ChatRoomInfo) => void;
  onDeleteRoom: (room: ChatRoomInfo) => void;
  onOpenRoomCreate: () => void;
  onOpenProfile: (userId: string) => void;
  onOpenConversation: (contact: Contact) => void;
  onDeleteChat: (contact: Contact) => void;
  onOpenLogoutConfirm: () => void;
}

export default function ChatSidebar({
  sidebarOpen,
  onCloseSidebar,
  search,
  onSearchChange,
  peopleTab,
  onTabChange,
  rooms,
  contacts,
  messages,
  visibleContacts,
  contactsLoading,
  onlineIds,
  typingUserIds,
  selectedId,
  activeRoomId,
  socketStatus,
  socketIssue,
  user,
  theme,
  onSelectTheme,
  onOpenRoom,
  onDeleteRoom,
  onOpenRoomCreate,
  onOpenProfile,
  onOpenConversation,
  onDeleteChat,
  onOpenLogoutConfirm,
}: ChatSidebarProps) {
  const { canInstall, installing, iosHintOpen, setIosHintOpen, promptInstall } = usePwa();
  const isEffectiveOnline = (contact: Contact) => onlineIds.has(contact.id) && contact.status !== 'offline';
  const onlineVisibleContacts = peopleTab === 'all' ? visibleContacts.filter(isEffectiveOnline) : [];
  const offlineVisibleContacts = peopleTab === 'all' ? visibleContacts.filter(contact => !isEffectiveOnline(contact)) : [];

  const activeBadge = (user.badges || []).find(badge => Object.prototype.hasOwnProperty.call(BADGE_LABELS, badge)) as
    | MemberBadge
    | undefined;
  const userRoleLabel =
    user.role === 'admin'
      ? 'Owner'
      : activeBadge
        ? BADGE_LABELS[activeBadge]
        : user.status === 'dnd'
          ? 'Do not disturb'
          : user.status === 'offline'
            ? 'Offline'
            : 'Member';

  const tabs = [
    {
      id: 'conversations' as const,
      label: 'Chats',
      count: contacts.filter(contact => Boolean(contact.lastMessage || messages[contact.id]?.length)).length,
      title: 'Conversations',
    },
    { id: 'rooms' as const, label: 'Rooms', count: rooms.length, title: 'Chat rooms' },
    { id: 'all' as const, label: 'All users', count: contacts.length, title: 'All users' },
  ];
  const activeTabIndex = Math.max(
    0,
    tabs.findIndex(tab => tab.id === peopleTab)
  );

  const themeOptions = [
    { value: 'light' as const, label: 'Light', Icon: Sun },
    { value: 'dark' as const, label: 'Dark', Icon: Moon },
    { value: 'system' as const, label: 'System', Icon: Monitor },
  ];
  const activeThemeIndex = Math.max(
    0,
    themeOptions.findIndex(option => option.value === theme)
  );

  const renderContactRow = (contact: Contact, isOnline: boolean, showOfflineLastSeen = false) => {
    const active = selectedId === contact.id;
    const isTyping = Boolean(typingUserIds?.has(contact.id));
    const isDnd = isOnline && contact.status === 'dnd';
    return (
      <div
        key={contact.id}
        data-active={active}
        className={`user-list-card group mb-1 flex min-h-[40px] items-center gap-2.5 rounded-lg px-2 py-1.5 transition-[colors,opacity] ${
          !isOnline && !active ? 'opacity-65 hover:opacity-95' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => onOpenProfile(contact.id)}
          className="relative inline-flex shrink-0 items-center justify-center rounded-full"
          aria-label={`View ${contact.username}'s profile`}
        >
          <UserAvatar username={contact.username} src={contact.profileImage} gender={contact.gender} size="sm" />
          <span
            title={isDnd ? 'Do not disturb' : isOnline ? 'Free' : 'Offline'}
            className={
              'absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface-primary)] ' +
              (isDnd ? 'bg-rose-500' : isOnline ? 'bg-emerald-400' : 'bg-[var(--text-muted)]')
            }
          />
        </button>
        <button onClick={() => onOpenConversation(contact)} className="flex min-w-0 flex-1 items-center justify-between gap-1.5 text-left">
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1 overflow-hidden">
              <MemberBadges badges={contact.badges} role={contact.role} size="xs" />
              <span className="min-w-0 truncate text-xs font-semibold leading-tight text-[var(--text-primary)]">{contact.username}</span>
            </span>
            {isTyping ? (
              <span className="mt-0.5 block truncate text-[10px] font-medium text-[var(--success)]">typing…</span>
            ) : isDnd ? (
              <span className="mt-0.5 block truncate text-[10px] font-medium text-[var(--danger)]">DND</span>
            ) : (
              showOfflineLastSeen &&
              !isOnline &&
              contact.lastActive && (
                <span className="mt-0.5 block truncate text-[10px] text-[var(--text-muted)]">{lastSeenLabel(contact.lastActive)}</span>
              )
            )}
          </span>
          {contact.unreadCount > 0 && (
            <span
              className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-md bg-rose-600 px-1 text-[9px] font-bold text-white shadow-sm"
              aria-label={contact.unreadCount + ' unread messages'}
            >
              {contact.unreadCount}
            </span>
          )}
        </button>
        {peopleTab === 'conversations' && (
          <button
            type="button"
            onClick={event => {
              event.stopPropagation();
              onDeleteChat(contact);
            }}
            aria-label={`Delete chat with ${contact.username}`}
            title={`Delete chat with ${contact.username}`}
            className="shrink-0 rounded-md p-1.5 text-[var(--text-muted)] opacity-75 transition-colors hover:bg-rose-500/15 hover:text-[var(--danger)] hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      {sidebarOpen && (
        <button
          className="profile-overlay fixed inset-0 z-30 cursor-default md:hidden"
          aria-label="Close sidebar"
          onClick={onCloseSidebar}
        />
      )}
      <aside
        className={`chat-sidebar fixed inset-y-0 left-0 z-40 flex w-[min(82vw,292px)] shrink-0 flex-col border-r transition-transform duration-300 md:relative md:translate-x-0 md:shadow-none ${
          sidebarOpen ? 'translate-x-0 shadow-[18px_0_48px_rgba(0,0,0,0.22)]' : '-translate-x-full shadow-none'
        }`}
      >
        {sidebarOpen && (
          <button
            type="button"
            onClick={onCloseSidebar}
            aria-label="Close sidebar"
            title="Close sidebar"
            className="absolute -right-4 bottom-[66px] z-50 grid h-8 w-8 place-items-center rounded-lg border border-[var(--glass-border-strong)] bg-[var(--surface-primary)] text-[var(--text-primary)] shadow-[0_6px_18px_rgba(0,0,0,0.24)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--surface-secondary)] md:hidden"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {/* Top User Profile Header + Centered Actions + Red Inward Logout Semicircle */}
        <header className="relative flex shrink-0 items-center justify-between gap-2 border-b border-[var(--glass-border)] py-3 pl-3 pr-12">
          <button
            type="button"
            onClick={() => onOpenProfile(user.id)}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-0.5 text-left transition-opacity hover:opacity-85"
            aria-label="View your profile"
          >
            <span className="relative inline-flex shrink-0 items-center justify-center">
              <UserAvatar username={user.username} src={user.profileImage} gender={user.gender} size="md" />
              <span
                className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface-primary)] ${
                  user.status === 'dnd'
                    ? 'bg-[var(--danger)]'
                    : user.status === 'offline'
                      ? 'bg-[var(--text-muted)]'
                      : 'bg-[var(--success)]'
                }`}
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1 overflow-hidden">
                <MemberBadges badges={user.badges} role={user.role} size="xs" />
                <span className="min-w-0 truncate text-[13px] font-semibold leading-tight text-[var(--text-primary)]">
                  {user.username}
                </span>
              </span>
              <span className="mt-0.5 block truncate text-[11px] font-medium leading-tight text-[var(--text-secondary)]">
                {userRoleLabel}
              </span>
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            {canInstall && (
              <button
                type="button"
                disabled={installing}
                onClick={() => void promptInstall()}
                aria-label="Install GosZip app"
                title="Install app"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-soft-2)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenProfile(user.id)}
              aria-label="Edit profile"
              title="Edit profile"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-text)]"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>

            {hasAdminAccess(user) && (
              <Link
                href="/admin"
                onClick={() => {
                  try {
                    sessionStorage.setItem('goszip-from-chat', '1');
                    sessionStorage.setItem('goszip-return-chat-url', `${window.location.pathname}${window.location.search}`);
                  } catch {
                    // Ignore storage restrictions.
                  }
                }}
                title="Owner Console"
                aria-label="Owner Console"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-soft-2)]"
              >
                <Shield className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenLogoutConfirm}
            aria-label="Log out"
            title="Log out"
            className="absolute right-0 top-1/2 inline-flex h-9 w-10 -translate-y-1/2 items-center justify-center rounded-l-full rounded-r-none bg-[var(--danger)] pl-1 text-white shadow-sm transition-[filter,opacity] hover:brightness-110 active:opacity-90"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        {iosHintOpen && (
          <div className="mx-3 mt-2 flex items-center justify-between gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-[10px] leading-4 text-[var(--text-primary)]">
            <span>Tap Safari Share → Add to Home Screen to install.</span>
            <button
              type="button"
              onClick={() => setIosHintOpen(false)}
              aria-label="Dismiss install hint"
              className="shrink-0 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Segmented Slider Tabs */}
        <nav
          aria-label="Chat sections"
          className="relative mx-3 mb-2 mt-2.5 grid grid-cols-3 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-1"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg bg-[var(--cta-bg)] shadow-sm transition-transform duration-200 ease-out"
            style={{ transform: `translateX(${activeTabIndex * 100}%)` }}
          />
          {tabs.map(tab => {
            const isActive = peopleTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                aria-pressed={isActive}
                title={tab.title}
                className={`relative z-10 flex min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10.5px] font-semibold transition-colors ${
                  isActive ? 'text-[var(--cta-text)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span className={`shrink-0 text-[9px] tabular-nums ${isActive ? 'text-[var(--cta-text)]/85' : 'text-[var(--text-muted)]'}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Search Input (shown on Chats & All users tabs below tabs) */}
        {peopleTab !== 'rooms' && (
          <div className="shrink-0 px-3 pb-2">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                value={search}
                onChange={event => onSearchChange(event.target.value)}
                placeholder="Search people"
                className="gz-accent-ring h-8 w-full rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] pl-8 pr-3 text-base text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-muted)] sm:text-xs"
              />
            </label>
          </div>
        )}

        {peopleTab === 'rooms' ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2.5 pb-2">
              {rooms.map(room => {
                const isActive = activeRoomId === room.id;
                return (
                  <div
                    key={room.id}
                    className={`room-list-card flex items-center rounded-lg border transition-colors ${
                      isActive
                        ? 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft-2)]'
                        : 'border-transparent hover:bg-[var(--gz-surface-hover)]'
                    }`}
                    data-active={isActive}
                  >
                    <button onClick={() => onOpenRoom(room)} className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left">
                      <span
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-md border ${
                          isActive
                            ? 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]'
                            : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-accent-3)]'
                        }`}
                      >
                        <RoomGlyph icon={room.icon} className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">{room.name}</span>
                          {room.roomType === 'scribble' &&
                            (room.scribbleStatus === 'playing' ? (
                              <span className="scribble-playing-badge shrink-0 rounded-[4px] border px-1 py-0.5 text-[8.5px] font-semibold uppercase tracking-wider">
                                Playing
                              </span>
                            ) : (
                              <span className="scribble-room-badge gz-accent-soft shrink-0 rounded-[4px] border px-1 py-0.5 text-[8.5px] font-semibold uppercase tracking-wider">
                                Scribble
                              </span>
                            ))}
                          {room.roomType === 'watch' && (
                            <span className="gz-accent-soft shrink-0 rounded-[4px] border px-1 py-0.5 text-[8.5px] font-semibold uppercase tracking-wider">
                              Watch
                            </span>
                          )}
                          {room.roomType === 'video' && (
                            <span className="gz-accent-soft shrink-0 rounded-[4px] border px-1 py-0.5 text-[8.5px] font-semibold uppercase tracking-wider">
                              Video
                            </span>
                          )}
                          {room.roomType === 'voice' && (
                            <span className="gz-accent-soft shrink-0 rounded-[4px] border px-1 py-0.5 text-[8.5px] font-semibold uppercase tracking-wider">
                              Voice
                            </span>
                          )}
                          {(room.visibility === 'private' || room.requiresPassword) && (
                            <LockKeyhole className="h-3 w-3 shrink-0 text-[var(--gz-accent-3)]" />
                          )}
                        </span>
                        {!room.isDefault && room.description && (
                          <span className="mt-0.5 block truncate text-[10px] leading-tight text-[var(--text-muted)]">
                            {room.description}
                          </span>
                        )}
                      </span>
                      <span
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-[var(--text-secondary)]"
                        title={`${room.onlineCount} online in ${room.name}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            room.onlineCount > 0 ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]/60'
                          }`}
                          aria-hidden="true"
                        />
                        {room.onlineCount}
                      </span>
                    </button>
                    {hasAdminAccess(user) && !room.isDefault && !room.isStaff && !room.isAdult && (
                      <button
                        type="button"
                        onClick={() => onDeleteRoom(room)}
                        className="mr-1 rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-rose-500/15 hover:text-[var(--danger)]"
                        title={`Delete ${room.name}`}
                        aria-label={`Delete ${room.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
              {hasAdminAccess(user) && (
                <button
                  onClick={onOpenRoomCreate}
                  className="mt-1.5 w-full rounded-lg border border-dashed border-[var(--gz-accent-border)] py-1.5 text-[11px] font-medium text-[var(--gz-accent-3)] transition-colors hover:border-[var(--gz-accent-1)] hover:bg-[var(--gz-accent-soft)]"
                >
                  + Create a room
                </button>
              )}
            </div>

            <div className="shrink-0 px-2.5 pb-1 pt-2">
              <Link
                href="/live"
                className="live-rooms-glow-tile flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--gz-accent-border)] px-2.5 py-2 text-left transition-colors hover:bg-[var(--gz-accent-soft)]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]">
                    <Radio className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="goszip-live-dot shrink-0" aria-hidden="true" />
                      <span className="truncate text-xs font-semibold text-[var(--foreground)]">Live Rooms</span>
                    </div>
                    <p className="truncate text-[10px] text-[var(--gz-muted)]">
                      Watch party, video, voice &amp; whiteboard
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--gz-accent-3)]" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
            {contactsLoading ? (
              <div className="flex justify-center py-10">
                <LoaderCircle className="h-5 w-5 animate-spin text-[var(--text-muted)]" />
              </div>
            ) : visibleContacts.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                  <UserRound className="h-5 w-5" />
                </div>
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  {socketStatus === 'unconfigured'
                    ? 'Realtime is not configured'
                    : socketStatus === 'disconnected'
                      ? 'Realtime service is offline'
                      : peopleTab === 'conversations'
                        ? 'No conversations yet. Choose All users to start a chat.'
                        : 'No other users are registered yet.'}
                </p>
                <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
                  {socketStatus === 'unconfigured'
                    ? 'Enable Fluid Compute and confirm MONGODB_URI and JWT_SECRET are set in Vercel.'
                    : socketStatus === 'disconnected'
                      ? socketIssue || 'Check that Fluid Compute and the realtime route are enabled.'
                      : peopleTab === 'all'
                        ? 'Registered users will appear here.'
                        : 'Your list will update when you start or receive a conversation.'}
                </p>
              </div>
            ) : peopleTab === 'all' ? (
              <div className="space-y-3">
                <section aria-label="Online users">
                  <div className="flex items-center justify-between px-2.5 pb-1.5 pt-0.5">
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--success)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" aria-hidden="true" />
                      Online
                    </span>
                    <span className="text-[10px] tabular-nums text-[var(--text-muted)]">{onlineVisibleContacts.length}</span>
                  </div>
                  {onlineVisibleContacts.length > 0 ? (
                    onlineVisibleContacts.map(contact => renderContactRow(contact, true))
                  ) : (
                    <p className="px-2.5 py-2 text-[11px] text-[var(--text-muted)]">No other users online right now.</p>
                  )}
                </section>
                {offlineVisibleContacts.length > 0 && (
                  <section aria-label="Offline users">
                    <div className="flex items-center justify-between px-2.5 pb-1.5 pt-1">
                      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]" aria-hidden="true" />
                        Offline
                      </span>
                      <span className="text-[10px] tabular-nums text-[var(--text-muted)]">{offlineVisibleContacts.length}</span>
                    </div>
                    {offlineVisibleContacts.map(contact => renderContactRow(contact, false, true))}
                  </section>
                )}
              </div>
            ) : (
              visibleContacts.map(contact => renderContactRow(contact, isEffectiveOnline(contact)))
            )}
          </div>
        )}

        <footer className="shrink-0 bg-[var(--surface-primary)] px-3 pb-3 pt-1.5">
          <div
            role="radiogroup"
            aria-label="Theme"
            className="relative grid grid-cols-3 rounded-full border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-1"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-[var(--surface-primary)] shadow-sm ring-1 ring-[var(--glass-border-strong)] transition-transform duration-200 ease-out"
              style={{ transform: `translateX(${activeThemeIndex * 100}%)` }}
            />
            {themeOptions.map(({ value, label, Icon }) => {
              const active = theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectTheme(value)}
                  className={`relative z-10 flex items-center justify-center gap-1 rounded-full py-1.5 text-[11px] font-medium transition-colors ${
                    active ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[var(--accent-text)]' : ''}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </footer>
      </aside>
    </>
  );
}
