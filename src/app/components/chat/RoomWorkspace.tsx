'use client';

import type { ReactNode, RefObject } from 'react';
import { Cake, Menu, MessageCircle } from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import SmartImage from '@/app/components/SmartImage';
import { hasAdminAccess } from '@/lib/badges';
import type { ReplyQuote } from '@/lib/reply';
import { MessageThreadSkeleton } from './ChatSkeletons';
import MessageThread, { TypingIndicator } from './MessageThread';
import { RoomGlyph, type ChatMessage, type ChatRoomInfo, type Contact, type LiveMedia, type SharedYouTube } from './types';

interface RoomWorkspaceProps {
  selectedRoom: ChatRoomInfo;
  hasOverlayChat: boolean;
  user: ChatroomUser;
  contacts: Contact[];
  messages: ChatMessage[];
  upcomingBirthdays: Array<{ contact: Contact; next: Date; days: number }>;
  historyLoading: boolean;
  activeTypers: string[];
  messageError: string;
  selectedMessageId: string | null;
  replyTarget: ReplyQuote | null;
  deletingMessageId: string | null;
  activeAudioId: string | null;
  messageListRef?: RefObject<HTMLDivElement | null>;
  bottomRef?: RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  onOpenBirthdays: () => void;
  onOpenSidebar?: () => void;
  chatBackground?: { url: string; isCustom: boolean };
  onOpenRoomSettings: (room: ChatRoomInfo) => void;
  onOpenConversation: (contact: Contact) => void;
  onSelectMessage: (updater: (current: string | null) => string | null) => void;
  onReplyToMessage: (reply: ReplyQuote) => void;
  onDeleteMessage: (message: ChatMessage) => void;
  onOpenProfile: (userId: string) => void;
  onTagUser: (username: string) => void;
  onPreviewYouTube: (video: SharedYouTube) => void;
  onExpandMedia: (media: LiveMedia) => void;
  onActivateAudio: (messageId: string) => void;
  onGameMove?: (messageId: string, move: Record<string, unknown>) => Promise<void> | void;
  onAutoDeleteGame?: (messageId: string) => void;
  notificationBell?: ReactNode;
  hasNotifications?: boolean;
  composer: ReactNode;
}

export default function RoomWorkspace({
  selectedRoom,
  hasOverlayChat,
  user,
  contacts,
  messages,
  upcomingBirthdays,
  historyLoading,
  activeTypers,
  messageError,
  selectedMessageId,
  replyTarget,
  deletingMessageId,
  activeAudioId,
  messageListRef,
  bottomRef,
  onScroll,
  onOpenBirthdays,
  onOpenSidebar,
  chatBackground,
  onOpenRoomSettings,
  onOpenConversation,
  onSelectMessage,
  onReplyToMessage,
  onDeleteMessage,
  onOpenProfile,
  onTagUser,
  onPreviewYouTube,
  onExpandMedia,
  onActivateAudio,
  onGameMove,
  onAutoDeleteGame,
  notificationBell,
  hasNotifications = false,
  composer,
}: RoomWorkspaceProps) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col" aria-hidden={hasOverlayChat}>
      {chatBackground && (
        <div
          aria-hidden="true"
          className={`chat-theme-bg-layer pointer-events-none absolute inset-0 z-0 ${
            chatBackground.isCustom ? 'chat-theme-bg-custom' : 'chat-theme-bg-pattern'
          }`}
          style={{ backgroundImage: `url("${chatBackground.url}")` }}
        />
      )}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2.5 px-3 pb-1.5 pt-2.5 sm:px-5 sm:pt-3">
        <div className="ios-glass-pill pointer-events-auto flex min-h-[46px] min-w-0 max-w-[calc(100%-5.75rem)] items-center gap-2 rounded-full py-1.5 pl-2 pr-4 sm:pl-2.5 sm:pr-4.5">
          {onOpenSidebar && (
            <>
              <button
                type="button"
                onClick={onOpenSidebar}
                aria-label="Open sidebar"
                title="Open chats and rooms"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-soft)] md:hidden"
              >
                <Menu className="h-4 w-4 stroke-[2.2]" />
              </button>
              <span aria-hidden="true" className="h-5 w-px shrink-0 bg-[var(--glass-border)] md:hidden" />
            </>
          )}
          {hasAdminAccess(user) ? (
            <button
              type="button"
              onClick={() => onOpenRoomSettings(selectedRoom)}
              aria-label={`${selectedRoom.name} settings`}
              title="Room banner, icon, and settings"
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition-opacity hover:opacity-85"
            >
              <span className="gz-accent-soft grid h-8 w-8 shrink-0 place-items-center rounded-full border">
                <RoomGlyph icon={selectedRoom.icon} className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold leading-tight text-[var(--text-primary)]">{selectedRoom.name}</span>
                <span
                  className={
                    'mt-0.5 block truncate text-[10px] leading-tight ' +
                    (!hasOverlayChat && activeTypers.length > 0 ? 'font-medium text-[var(--success)]' : 'text-[var(--text-secondary)]')
                  }
                >
                  {!hasOverlayChat && activeTypers.length > 0
                    ? activeTypers.length === 1
                      ? `${activeTypers[0]} is typing…`
                      : activeTypers.length === 2
                        ? `${activeTypers[0]} & ${activeTypers[1]} are typing…`
                        : `${activeTypers[0]} & ${activeTypers.length - 1} others are typing…`
                    : `${selectedRoom.onlineCount} online${selectedRoom.visibility === 'private' ? ' · Private room' : ''}`}
                </span>
              </span>
            </button>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="gz-accent-soft grid h-8 w-8 shrink-0 place-items-center rounded-full border">
                <RoomGlyph icon={selectedRoom.icon} className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold leading-tight text-[var(--text-primary)]">{selectedRoom.name}</h2>
                <p
                  className={
                    'mt-0.5 truncate text-[10px] leading-tight ' +
                    (!hasOverlayChat && activeTypers.length > 0 ? 'font-medium text-[var(--success)]' : 'text-[var(--text-secondary)]')
                  }
                >
                  {!hasOverlayChat && activeTypers.length > 0
                    ? activeTypers.length === 1
                      ? `${activeTypers[0]} is typing…`
                      : activeTypers.length === 2
                        ? `${activeTypers[0]} & ${activeTypers[1]} are typing…`
                        : `${activeTypers[0]} & ${activeTypers.length - 1} others are typing…`
                    : `${selectedRoom.onlineCount} online${selectedRoom.visibility === 'private' ? ' · Private room' : ''}`}
                </p>
              </div>
            </div>
          )}
        </div>
        {(selectedRoom.isDefault || hasNotifications) && (
          <div className="ios-glass-pill pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-full p-1">
            {selectedRoom.isDefault && (
              <button
                type="button"
                onClick={onOpenBirthdays}
                className="grid h-8 w-8 place-items-center rounded-full text-[var(--gz-muted)] transition-colors hover:bg-[var(--gz-accent-soft)] hover:text-[var(--gz-accent-3)]"
                aria-label="Member birthdays"
                title="Member birthdays"
              >
                <Cake className="h-3.5 w-3.5" />
              </button>
            )}
            {hasNotifications && selectedRoom.isDefault && <span aria-hidden="true" className="h-4 w-px bg-[var(--gz-border)]" />}
            {notificationBell}
          </div>
        )}
      </header>

      <div
        ref={hasOverlayChat ? undefined : messageListRef}
        onScroll={hasOverlayChat ? undefined : onScroll}
        className="chat-thread-scroll-fade relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-[76px] sm:px-8 sm:pb-5 sm:pt-[82px]"
      >
        <div className="mx-auto flex min-h-full max-w-3xl flex-col">
          {(selectedRoom.bannerText || selectedRoom.bannerImageUrl) && (
            <section className="room-sticky-banner ios-glass-tile mb-4 shrink-0 overflow-hidden rounded-2xl text-left">
              {selectedRoom.bannerImageUrl && (
                <SmartImage
                  src={selectedRoom.bannerImageUrl}
                  alt="Room banner"
                  width={768}
                  height={160}
                  sizes="(max-width: 768px) 96vw, 768px"
                  loading="eager"
                  className="max-h-24 w-full object-cover sm:max-h-28"
                />
              )}
              {selectedRoom.bannerText && <p className="px-4 py-2.5 text-xs leading-5 text-[var(--text-primary)]">{selectedRoom.bannerText}</p>}
            </section>
          )}

          <div className="flex flex-1 flex-col justify-end">
            {selectedRoom.isDefault && (
              <section className="ios-glass-tile mb-5 rounded-2xl border-[var(--accent-border)] p-3.5 text-left">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="gz-accent-soft grid h-8 w-8 shrink-0 place-items-center rounded-xl border">
                      <Cake className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[var(--foreground)]">Birthday wall</p>
                      <p className="mt-0.5 truncate text-[10px] text-[var(--gz-muted)]">
                        {upcomingBirthdays.some(item => item.days === 0)
                          ? upcomingBirthdays
                              .filter(item => item.days === 0)
                              .map(item => item.contact.username)
                              .join(', ') + ' today'
                          : upcomingBirthdays.length
                            ? `${upcomingBirthdays.length} upcoming member birthday${upcomingBirthdays.length === 1 ? '' : 's'}`
                            : 'Celebrate members who choose to share'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={onOpenBirthdays}
                    className="gz-accent-pill shrink-0 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition-colors"
                  >
                    View
                  </button>
                </div>
                {upcomingBirthdays.filter(item => item.days === 0).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {upcomingBirthdays
                      .filter(item => item.days === 0)
                      .map(item => (
                        <button
                          key={item.contact.id}
                          onClick={() => onOpenConversation(item.contact)}
                          className="gz-accent-pill rounded-full px-2.5 py-1 text-[9px] font-medium"
                        >
                          {item.contact.username} · Say happy birthday
                        </button>
                      ))}
                  </div>
                )}
              </section>
            )}

            {!hasOverlayChat && historyLoading ? (
              <MessageThreadSkeleton />
            ) : messages.length === 0 ? (
              <div className="my-auto text-center">
                <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-accent-3)]">
                  <MessageCircle className="h-6 w-6" />
                </span>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Welcome to {selectedRoom.name}</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {selectedRoom.description || 'Start the conversation with everyone in this room.'}
                </p>
              </div>
            ) : (
              <>
                <MessageThread
                  items={messages}
                  user={user}
                  contacts={contacts}
                  inRoom={true}
                  interactive={!hasOverlayChat}
                  selectedMessageId={selectedMessageId}
                  replyTarget={replyTarget}
                  deletingMessageId={deletingMessageId}
                  activeAudioId={activeAudioId}
                  onSelectMessage={onSelectMessage}
                  onReplyToMessage={onReplyToMessage}
                  onDeleteMessage={onDeleteMessage}
                  onOpenProfile={onOpenProfile}
                  onTagUser={onTagUser}
                  onPreviewYouTube={onPreviewYouTube}
                  onExpandMedia={onExpandMedia}
                  onActivateAudio={onActivateAudio}
                  onGameMove={onGameMove}
                  onAutoDeleteGame={onAutoDeleteGame}
                />
                {!hasOverlayChat && <div ref={bottomRef} />}
              </>
            )}

            {!hasOverlayChat && messageError && (
              <p role="alert" className="mt-4 text-center text-xs text-[var(--danger)]">
                {messageError}
              </p>
            )}
          </div>
        </div>
      </div>

      {!hasOverlayChat && activeTypers.length > 0 && (
        <div className="shrink-0 px-4 pb-1 sm:px-8">
          <div className="mx-auto max-w-3xl">
            <TypingIndicator typers={activeTypers} />
          </div>
        </div>
      )}

      {!hasOverlayChat && composer}
    </div>
  );
}
