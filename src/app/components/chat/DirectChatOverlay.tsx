'use client';

import type { ReactNode, RefObject } from 'react';
import { Ban, LoaderCircle, MessageCircle, Minimize2 } from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import MemberBadges from '@/app/components/MemberBadges';
import UserAvatar from '@/app/components/UserAvatar';
import type { ReplyQuote } from '@/lib/reply';
import MessageThread, { TypingIndicator } from './MessageThread';
import { lastSeenLabel, type ChatMessage, type Contact, type LiveMedia, type SharedYouTube } from './types';

interface DirectChatOverlayProps {
  selectedContact: Contact;
  chatClosing: boolean;
  isOnline: boolean;
  user: ChatroomUser;
  contacts: Contact[];
  messages: ChatMessage[];
  historyLoading: boolean;
  activeTypers: string[];
  messageError: string;
  selectedMessageId: string | null;
  replyTarget: ReplyQuote | null;
  deletingMessageId: string | null;
  activeAudioId: string | null;
  messageListRef: RefObject<HTMLDivElement | null>;
  bottomRef: RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  onMinimize: () => void;
  onOpenProfile: (userId: string) => void;
  onSelectMessage: (updater: (current: string | null) => string | null) => void;
  onReplyToMessage: (reply: ReplyQuote) => void;
  onDeleteMessage: (message: ChatMessage) => void;
  onTagUser: (username: string) => void;
  onPreviewYouTube: (video: SharedYouTube) => void;
  onExpandMedia: (media: LiveMedia) => void;
  onActivateAudio: (messageId: string) => void;
  onPlayEffect: (emoji: string) => void;
  onGameMove?: (messageId: string, move: Record<string, unknown>) => Promise<void> | void;
  onAutoDeleteGame?: (messageId: string) => void;
  notificationBell?: ReactNode;
  hasNotifications?: boolean;
  dndBlocked?: boolean;
  composer: ReactNode;
}

export default function DirectChatOverlay({
  selectedContact,
  chatClosing,
  isOnline,
  user,
  contacts,
  messages,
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
  onMinimize,
  onOpenProfile,
  onSelectMessage,
  onReplyToMessage,
  onDeleteMessage,
  onTagUser,
  onPreviewYouTube,
  onExpandMedia,
  onActivateAudio,
  onPlayEffect,
  onGameMove,
  onAutoDeleteGame,
  notificationBell,
  hasNotifications = false,
  dndBlocked = false,
  composer,
}: DirectChatOverlayProps) {
  const effectiveOnline = isOnline && selectedContact.status !== 'offline';
  const isDnd = effectiveOnline && selectedContact.status === 'dnd';
  return (
    <div
      key={selectedContact.id}
      className={`chat-overlay-surface absolute inset-0 z-20 flex flex-col bg-[var(--background)] ${
        chatClosing ? 'chat-genie-out' : 'chat-genie-in'
      }`}
    >
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2.5 px-3 pb-1.5 pt-2.5 sm:px-5 sm:pt-3">
        <button
          type="button"
          onClick={() => onOpenProfile(selectedContact.id)}
          aria-label={`View ${selectedContact.username}'s profile`}
          className="ios-glass-pill pointer-events-auto flex min-w-0 max-w-[calc(100%-5.75rem)] items-center gap-2.5 rounded-full py-1.5 pl-2 pr-4 text-left"
        >
          <span className="relative inline-flex shrink-0 items-center justify-center rounded-full">
            <UserAvatar username={selectedContact.username} src={selectedContact.profileImage} gender={selectedContact.gender} size="sm" />
            <span
              className={
                'absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface-primary)] ' +
                (isDnd ? 'bg-rose-500' : effectiveOnline ? 'bg-emerald-400' : 'bg-[var(--text-muted)]')
              }
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1.5">
              <MemberBadges badges={selectedContact.badges} role={selectedContact.role} />
              <span className="min-w-0 truncate text-sm font-semibold leading-tight text-[var(--text-primary)]">{selectedContact.username}</span>
            </span>
            <span
              className={
                'mt-0.5 block truncate text-[10px] leading-tight ' +
                (activeTypers.length > 0
                  ? 'font-medium text-[var(--success)]'
                  : isDnd
                    ? 'font-medium text-[var(--danger)]'
                    : effectiveOnline
                      ? 'text-[var(--success)]'
                      : 'text-[var(--text-secondary)]')
              }
            >
              {activeTypers.length > 0
                ? 'typing…'
                : isDnd
                  ? 'Do not disturb'
                  : effectiveOnline
                    ? 'Online now'
                    : lastSeenLabel(selectedContact.lastActive)}
            </span>
          </span>
        </button>

        <div className="ios-glass-pill pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-full p-1">
          <button
            type="button"
            onClick={onMinimize}
            className="grid h-8 w-8 place-items-center rounded-full text-[var(--gz-muted)] transition-colors hover:bg-[var(--gz-accent-soft)] hover:text-[var(--gz-accent-3)]"
            aria-label="Minimize chat"
            title="Minimize chat to dock"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
          {hasNotifications && <span aria-hidden="true" className="h-4 w-px bg-[var(--gz-border)]" />}
          {notificationBell}
        </div>
      </header>

      <div
        ref={messageListRef}
        onScroll={onScroll}
        className="relative z-0 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-[74px] sm:px-8 sm:pb-5 sm:pt-[78px]"
      >
        <div className="mx-auto flex min-h-full max-w-3xl flex-col">
          <div className="flex flex-1 flex-col justify-end">
            {historyLoading ? (
              <div className="my-auto flex justify-center">
                <LoaderCircle className="h-5 w-5 animate-spin text-[var(--gz-accent-3)]" />
              </div>
            ) : messages.length === 0 ? (
              <div className="my-auto text-center">
                <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-accent-3)]">
                  <MessageCircle className="h-6 w-6" />
                </span>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Your chat with {selectedContact.username}</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">Say hello to start a conversation.</p>
              </div>
            ) : (
              <>
                <MessageThread
                  items={messages}
                  user={user}
                  contacts={contacts}
                  inRoom={false}
                  interactive={true}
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
                  onPlayEffect={onPlayEffect}
                  onGameMove={onGameMove}
                  onAutoDeleteGame={onAutoDeleteGame}
                />
                <div ref={bottomRef} />
              </>
            )}
            {messageError && (
              <p role="alert" className="mt-4 text-center text-xs text-[var(--danger)]">
                {messageError}
              </p>
            )}
          </div>
        </div>
      </div>

      {activeTypers.length > 0 && (
        <div className="shrink-0 px-4 pb-1 sm:px-8">
          <div className="mx-auto max-w-3xl">
            <TypingIndicator typers={activeTypers} />
          </div>
        </div>
      )}

      {dndBlocked && (
        <div
          role="status"
          className="mx-3 mb-2 rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs text-[var(--text-primary)] sm:mx-6"
        >
          <div className="mx-auto flex max-w-3xl items-start gap-2.5">
            <Ban className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
            <div className="min-w-0">
              <p className="font-semibold text-[var(--danger)]">{selectedContact.username} is on DND</p>
              <p className="mt-0.5 text-[11px] leading-4 text-[var(--text-secondary)]">
                You cannot initiate a direct chat while they are on Do Not Disturb. Ask them in the Lounge — that is the only way to reach them until they message you here first.
              </p>
            </div>
          </div>
        </div>
      )}

      {composer}
    </div>
  );
}
