'use client';

import Link from 'next/link';
import {
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mic,
  Monitor,
  Moon,
  Pencil,
  PenTool,
  Search,
  Shield,
  Sun,
  Trash2,
  Tv,
  UserRound,
  Video,
} from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import MemberBadges from '@/app/components/MemberBadges';
import UserAvatar from '@/app/components/UserAvatar';
import { hasAdminAccess } from '@/lib/badges';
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
  themeMenuOpen: boolean;
  onToggleThemeMenu: () => void;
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
  themeMenuOpen,
  onToggleThemeMenu,
  onSelectTheme,
  onOpenRoom,
  onDeleteRoom,
  onOpenRoomCreate,
  onOpenProfile,
  onOpenConversation,
  onDeleteChat,
  onOpenLogoutConfirm,
}: ChatSidebarProps) {
  const isEffectiveOnline = (contact: Contact) => onlineIds.has(contact.id) && contact.status !== 'offline';
  const onlineVisibleContacts = peopleTab === 'all' ? visibleContacts.filter(isEffectiveOnline) : [];
  const offlineVisibleContacts = peopleTab === 'all' ? visibleContacts.filter(contact => !isEffectiveOnline(contact)) : [];

  const renderContactRow = (contact: Contact, isOnline: boolean, showOfflineLastSeen = false) => {
    const active = selectedId === contact.id;
    const isTyping = Boolean(typingUserIds?.has(contact.id));
    const isDnd = isOnline && contact.status === 'dnd';
    return (
      <div
        key={contact.id}
        data-active={active}
        className={`user-list-card group mb-1 flex min-h-[44px] items-center gap-2.5 rounded-xl px-2.5 py-1.5 transition-[colors,opacity] ${
          !isOnline && !active ? 'opacity-60 hover:opacity-90' : ''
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
              'absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0f1216] ' +
              (isDnd ? 'bg-rose-500' : isOnline ? 'bg-emerald-400' : 'bg-[#77736d]')
            }
          />
        </button>
        <button onClick={() => onOpenConversation(contact)} className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1.5 overflow-hidden">
              <MemberBadges badges={contact.badges} role={contact.role} size="xs" />
              <span className="min-w-0 truncate text-[13px] font-medium leading-tight text-[#e7e1d9]">{contact.username}</span>
            </span>
            {isTyping ? (
              <span className="mt-0.5 block truncate text-[10px] font-medium text-emerald-400">typing…</span>
            ) : isDnd ? (
              <span className="mt-0.5 block truncate text-[10px] font-medium text-rose-400/90">DND</span>
            ) : (
              showOfflineLastSeen &&
              !isOnline &&
              contact.lastActive && (
                <span className="mt-0.5 block truncate text-[10px] text-[#77736d]">{lastSeenLabel(contact.lastActive)}</span>
              )
            )}
          </span>
          {contact.unreadCount > 0 && (
            <span
              className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white shadow-sm"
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
            className="shrink-0 rounded-lg p-1.5 text-[#7c766e] opacity-75 transition-colors hover:bg-rose-400/[.1] hover:text-rose-300 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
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
          className="fixed inset-0 z-30 cursor-default bg-black/70 md:hidden"
          aria-label="Close sidebar"
          onClick={onCloseSidebar}
        />
      )}
      <aside
        className={`chat-sidebar fixed inset-y-0 left-0 z-40 flex w-[min(88vw,360px)] shrink-0 flex-col border-r border-[var(--gz-border)] bg-[var(--gz-surface)] shadow-[24px_0_80px_rgba(0,0,0,.45)] transition-transform duration-300 md:relative md:translate-x-0 md:shadow-none ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarOpen && (
          <button
            type="button"
            onClick={onCloseSidebar}
            aria-label="Close sidebar"
            title="Close sidebar"
            className="absolute -right-4 bottom-[58px] z-50 grid h-9 w-9 place-items-center rounded-xl border border-white/[0.12] bg-[#20252b] text-[#c8c1b8] shadow-lg transition-colors hover:bg-[#30363e] hover:text-white md:hidden"
          >
            <span aria-hidden="true" className="-mt-0.5 text-2xl font-light leading-none">‹</span>
          </button>
        )}

        <div className="shrink-0 px-4 pb-3 pt-5">
          <label className="relative block">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77736d]" />
            <input
              value={search}
              onChange={event => onSearchChange(event.target.value)}
              placeholder="Search people"
              className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] pl-10 pr-4 text-base outline-none transition-colors placeholder:text-[var(--gz-muted)] sm:text-sm"
            />
          </label>
        </div>

        <nav aria-label="Chat sections" className="chat-section-tabs mx-3 mb-3 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-[#111519] p-1">
          {([
            {
              id: 'conversations',
              label: 'Chats',
              count: contacts.filter(contact => Boolean(contact.lastMessage || messages[contact.id]?.length)).length,
              title: 'Conversations',
            },
            { id: 'rooms', label: 'Rooms', count: rooms.length, title: 'Chat rooms' },
            { id: 'all', label: 'All users', count: contacts.length, title: 'All users' },
          ] as const).map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-pressed={peopleTab === tab.id}
              title={tab.title}
              className={
                'flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-[10px] font-semibold transition-colors sm:text-[11px] ' +
                (peopleTab === tab.id
                  ? 'border border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)] shadow-sm'
                  : 'border border-transparent text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)] hover:text-[var(--foreground)]')
              }
            >
              <span className="truncate">{tab.label}</span>
              <span className={'shrink-0 text-[9px] tabular-nums ' + (peopleTab === tab.id ? 'text-[var(--gz-accent-3)]' : 'text-[var(--gz-muted-2)]')}>
                {tab.count}
              </span>
            </button>
          ))}
        </nav>

        {peopleTab === 'rooms' ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {rooms.map(room => (
              <div
                key={room.id}
                className={`room-list-card mb-1 flex items-center rounded-xl border transition-colors ${
                  activeRoomId === room.id
                    ? 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft-2)]'
                    : 'border-transparent hover:bg-[var(--gz-surface-hover)]'
                }`}
                data-active={activeRoomId === room.id}
              >
                <button onClick={() => onOpenRoom(room)} className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2.5 text-left">
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
                      activeRoomId === room.id
                        ? 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] text-[var(--gz-accent-3)]'
                        : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-accent-3)]'
                    }`}
                  >
                    <RoomGlyph icon={room.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 truncate text-sm font-medium">
                      {room.name}
                      {room.roomType === 'scribble' &&
                        (room.scribbleStatus === 'playing' ? (
                          <span className="scribble-playing-badge rounded-md border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-emerald-300">
                            Playing
                          </span>
                        ) : (
                          <span className="scribble-room-badge gz-accent-soft rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider">
                            Scribble
                          </span>
                        ))}
                      {room.roomType === 'watch' && (
                        <span className="gz-accent-soft rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider">
                          Watch
                        </span>
                      )}
                      {room.roomType === 'video' && (
                        <span className="gz-accent-soft rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider">
                          Video
                        </span>
                      )}
                      {room.roomType === 'voice' && (
                        <span className="gz-accent-soft rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider">
                          Voice
                        </span>
                      )}
                      {(room.visibility === 'private' || room.requiresPassword) && <LockKeyhole className="h-3 w-3 shrink-0 text-[var(--gz-accent-3)]" />}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-[#817c75]">
                      {room.onlineCount} online{!room.isDefault && room.description ? ` · ${room.description}` : ''}
                    </span>
                  </span>
                </button>
                {hasAdminAccess(user) && !room.isDefault && !room.isStaff && !room.isAdult && (
                  <button
                    type="button"
                    onClick={() => onDeleteRoom(room)}
                    className="mr-1 rounded-lg p-2 text-[#716b65] transition-colors hover:bg-rose-400/[.08] hover:text-rose-300"
                    title={`Delete ${room.name}`}
                    aria-label={`Delete ${room.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
            {hasAdminAccess(user) && (
              <button
                onClick={onOpenRoomCreate}
                className="mx-2 mt-2 w-[calc(100%-1rem)] rounded-xl border border-dashed border-[var(--gz-accent-border)] py-2.5 text-xs font-medium text-[var(--gz-accent-3)] transition-colors hover:border-[var(--gz-accent-1)] hover:bg-[var(--gz-accent-soft)]"
              >
                + Create a room
              </button>
            )}
            <div className="mx-2 mt-4 border-t border-[var(--gz-border)] pt-3">
              <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--gz-muted)]">
                Live Spaces · Zero trace
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  { href: '/live?mode=watch', label: 'Watch Party', icon: Tv },
                  { href: '/live?mode=video', label: 'Video Room', icon: Video },
                  { href: '/live?mode=voice', label: 'Voice Room', icon: Mic },
                  { href: '/live?mode=whiteboard', label: 'Whiteboard', icon: PenTool },
                ] as const).map(item => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center gap-2 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--foreground)] transition-colors hover:border-[var(--gz-accent-border)] hover:bg-[var(--gz-accent-soft)]"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--gz-accent-3)]" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
            {contactsLoading ? (
              <div className="flex justify-center py-10">
                <LoaderCircle className="h-5 w-5 animate-spin text-[#8b8177]" />
              </div>
            ) : visibleContacts.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-[#827d76]">
                  <UserRound className="h-5 w-5" />
                </div>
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
            ) : peopleTab === 'all' ? (
              <div className="space-y-3">
                <section aria-label="Online users">
                  <div className="flex items-center justify-between px-2.5 pb-1.5 pt-0.5">
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                      Online
                    </span>
                    <span className="text-[10px] tabular-nums text-[#79756f]">{onlineVisibleContacts.length}</span>
                  </div>
                  {onlineVisibleContacts.length > 0 ? (
                    onlineVisibleContacts.map(contact => renderContactRow(contact, true))
                  ) : (
                    <p className="px-2.5 py-2 text-[11px] text-[#77736d]">No other users online right now.</p>
                  )}
                </section>
                {offlineVisibleContacts.length > 0 && (
                  <section aria-label="Offline users">
                    <div className="flex items-center justify-between px-2.5 pb-1.5 pt-1">
                      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#79756f]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#77736d]" aria-hidden="true" />
                        Offline
                      </span>
                      <span className="text-[10px] tabular-nums text-[#79756f]">{offlineVisibleContacts.length}</span>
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

        <footer className="relative flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.07] px-3 py-2">
          <button
            type="button"
            onClick={() => onOpenProfile(user.id)}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-0.5 text-left transition-opacity hover:opacity-80"
            aria-label="View your profile"
          >
            <UserAvatar username={user.username} src={user.profileImage} gender={user.gender} size="sm" />
            <span className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
              <MemberBadges badges={user.badges} role={user.role} size="xs" />
              <span className="min-w-0 truncate text-[13px] font-semibold leading-tight text-[#d3cdc4]">{user.username}</span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => onOpenProfile(user.id)}
              aria-label="Edit profile"
              title="Edit profile"
              className="rounded-lg p-1.5 text-[var(--gz-muted)] transition-colors hover:bg-[var(--gz-accent-soft)] hover:text-[var(--gz-accent-3)]"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={onToggleThemeMenu}
                aria-label="Choose theme"
                aria-expanded={themeMenuOpen}
                title="Choose theme"
                className="theme-toggle rounded-lg p-1.5 text-[var(--gz-muted)] transition-colors hover:bg-[var(--gz-accent-soft)] hover:text-[var(--gz-accent-3)]"
              >
                {theme === 'system' ? (
                  <Monitor className="theme-toggle-icon h-3.5 w-3.5" />
                ) : theme === 'light' ? (
                  <Sun className="theme-toggle-icon h-3.5 w-3.5" />
                ) : (
                  <Moon className="theme-toggle-icon h-3.5 w-3.5" />
                )}
              </button>
              {themeMenuOpen && (
                <div
                  role="menu"
                  aria-label="Theme"
                  className="theme-menu absolute bottom-12 right-0 z-40 w-44 space-y-1.5 rounded-2xl border border-[var(--gz-border-strong)] bg-[var(--gz-surface)] p-2.5 shadow-2xl"
                >
                  {([
                    ['light', Sun, 'Light'],
                    ['dark', Moon, 'Dark'],
                    ['system', Monitor, 'System'],
                  ] as const).map(([value, Icon, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={theme === value}
                      onClick={() => onSelectTheme(value)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                        theme === value ? 'bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]' : 'text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                      {theme === value && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[var(--gz-accent-1)]" />}
                    </button>
                  ))}
                  <div className="my-1 border-t border-[var(--gz-border)] pt-1.5 hidden" />
                </div>
              )}
            </div>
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
                title="Admin panel"
                className="rounded-lg p-1.5 text-[var(--gz-muted)] transition-colors hover:bg-[var(--gz-accent-soft)] hover:text-[var(--gz-accent-3)]"
              >
                <Shield className="h-3.5 w-3.5" />
              </Link>
            )}
            <button
              onClick={onOpenLogoutConfirm}
              aria-label="Log out"
              title="Log out"
              className="rounded-lg p-1.5 text-[#8b867f] transition-colors hover:bg-white/[0.05] hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </footer>
      </aside>
    </>
  );
}
