'use client';

import type { ReactNode, RefObject } from 'react';
import { LoaderCircle, MessageCircle, Minimize2, MoreHorizontal } from 'lucide-react';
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
  composer,
}: DirectChatOverlayProps) {
  return (
    <div
      key={selectedContact.id}
      className={`chat-overlay-surface absolute inset-0 z-20 flex flex-col bg-[#090b0e] ${
        chatClosing ? 'chat-genie-out' : 'chat-genie-in'
      }`}
    >
      <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-white/[0.07] bg-[#0f1216] px-4 py-2 sm:px-5">
        <button
          type="button"
          onClick={() => onOpenProfile(selectedContact.id)}
          className="relative inline-flex shrink-0 items-center justify-center rounded-full"
          aria-label={`View ${selectedContact.username}'s profile`}
        >
          <UserAvatar username={selectedContact.username} src={selectedContact.profileImage} gender={selectedContact.gender} size="sm" />
          <span
            className={
              'absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0f1216] ' +
              (isOnline ? 'bg-emerald-400' : 'bg-[#77736d]')
            }
          />
        </button>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => onOpenProfile(selectedContact.id)} className="block min-w-0 max-w-full text-left">
            <span className="flex min-w-0 items-center gap-1.5">
              <MemberBadges badges={selectedContact.badges} role={selectedContact.role} />
              <h2 className="min-w-0 truncate text-sm font-semibold leading-tight">{selectedContact.username}</h2>
            </span>
            <p className={'mt-0.5 truncate text-[9px] leading-tight ' + (isOnline ? 'text-emerald-400' : 'text-[#8b867f]')}>
              {isOnline ? 'Online now' : lastSeenLabel(selectedContact.lastActive)}
            </p>
          </button>
        </div>
        <button
          type="button"
          onClick={() => onOpenProfile(selectedContact.id)}
          className="rounded-lg border border-white/[0.07] p-1.5 text-[#aaa39a] transition-colors hover:border-amber-300/20 hover:bg-white/[0.05] hover:text-amber-200"
          aria-label="View profile and account details"
          title="Profile and details"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onMinimize}
          className="rounded-lg border border-white/[0.07] p-1.5 text-[#aaa39a] transition-colors hover:border-amber-300/20 hover:bg-white/[0.05] hover:text-amber-200"
          aria-label="Minimize chat"
          title="Minimize chat to dock"
        >
          <Minimize2 className="h-3.5 w-3.5" />
        </button>
      </header>

      <div
        ref={messageListRef}
        onScroll={onScroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-5 sm:px-8"
      >
        <div className="mx-auto flex min-h-full max-w-3xl flex-col">
          <div className="flex flex-1 flex-col justify-end">
            {historyLoading ? (
              <div className="my-auto flex justify-center">
                <LoaderCircle className="h-5 w-5 animate-spin text-[#d38a42]" />
              </div>
            ) : messages.length === 0 ? (
              <div className="my-auto text-center">
                <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.025] text-[#efa64b]">
                  <MessageCircle className="h-6 w-6" />
                </span>
                <h3 className="text-sm font-semibold text-[#e7e1d9]">Your chat with {selectedContact.username}</h3>
                <p className="mt-1 text-xs text-[#8b867f]">Say hello to start a conversation.</p>
                {activeTypers.length > 0 && (
                  <div className="mt-3 flex justify-center">
                    <TypingIndicator typers={activeTypers} />
                  </div>
                )}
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
                />
                <TypingIndicator typers={activeTypers} />
                <div ref={bottomRef} />
              </>
            )}
            {messageError && (
              <p role="alert" className="mt-4 text-center text-xs text-rose-300">
                {messageError}
              </p>
            )}
          </div>
        </div>
      </div>

      {composer}
    </div>
  );
}
