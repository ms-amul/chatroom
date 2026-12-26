'use client';

import dynamic from 'next/dynamic';
import { Fragment, useEffect, useRef, useState } from 'react';
import { CornerUpLeft, EyeOff, Flame, LoaderCircle, Play, Sparkles, Trash2, Zap } from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import MemberBadges from '@/app/components/MemberBadges';
import SmartImage from '@/app/components/SmartImage';
import UserAvatar from '@/app/components/UserAvatar';
import { hasAdminAccess } from '@/lib/badges';
import type { ReplyQuote } from '@/lib/reply';
const GameCard = dynamic(() => import('./GameCard'), { loading: () => null });
const VoiceMessagePlayer = dynamic(() => import('./VoiceMessagePlayer'), { loading: () => null });
import {
  formatChatDayLabel,
  getChatDayKey,
  giphyUrlFromText,
  parseYouTubeShare,
  type ChatMessage,
  type Contact,
  type LiveMedia,
  type SharedYouTube,
} from './types';

interface MessageThreadProps {
  items: ChatMessage[];
  user: ChatroomUser;
  contacts: Contact[];
  inRoom: boolean;
  interactive: boolean;
  selectedMessageId: string | null;
  replyTarget: ReplyQuote | null;
  deletingMessageId: string | null;
  activeAudioId: string | null;
  onSelectMessage: (updater: (current: string | null) => string | null) => void;
  onReplyToMessage: (reply: ReplyQuote) => void;
  onDeleteMessage: (message: ChatMessage) => void;
  onOpenProfile: (userId: string) => void;
  onTagUser: (username: string) => void;
  onPreviewYouTube: (video: SharedYouTube) => void;
  onExpandMedia: (media: LiveMedia) => void;
  onActivateAudio: (messageId: string) => void;
  onPlayEffect?: (emoji: string) => void;
  onGameMove?: (messageId: string, move: Record<string, unknown>) => Promise<void> | void;
  onAutoDeleteGame?: (messageId: string) => void;
}

export function TypingIndicator({ typers }: { typers: string[] }) {
  if (!typers.length) return null;
  const label =
    typers.length === 1
      ? `${typers[0]} is typing`
      : typers.length === 2
        ? `${typers[0]} & ${typers[1]} are typing`
        : `${typers[0]} & ${typers.length - 1} others are typing`;
  return (
    <div className="typing-bubble-in flex items-center pt-2" role="status" aria-live="polite">
      <div className="received-message-bubble inline-flex items-center gap-2 rounded-2xl rounded-bl-md border px-3 py-2 text-[11px] text-[var(--text-secondary)]">
        <span className="flex items-center gap-1" aria-hidden="true">
          <span className="typing-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span className="typing-dot typing-dot-2 h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span className="typing-dot typing-dot-3 h-1.5 w-1.5 rounded-full bg-emerald-400" />
        </span>
        <span className="max-w-[210px] truncate">{label}</span>
      </div>
    </div>
  );
}

export default function MessageThread({
  items,
  user,
  contacts,
  inRoom,
  interactive,
  selectedMessageId,
  replyTarget,
  deletingMessageId,
  activeAudioId,
  onSelectMessage,
  onReplyToMessage,
  onDeleteMessage,
  onOpenProfile,
  onTagUser,
  onPreviewYouTube,
  onExpandMedia,
  onActivateAudio,
  onPlayEffect,
  onGameMove,
  onAutoDeleteGame,
}: MessageThreadProps) {
  const threadRef = useRef<HTMLDivElement>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    },
    []
  );

  const jumpToMessage = (targetId: string) => {
    const container = threadRef.current;
    if (!container) return;
    const targetElement = Array.from(container.querySelectorAll<HTMLElement>('[data-message-id]')).find(
      element => element.dataset.messageId === targetId
    );
    if (!targetElement) return;
    targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMessageId(targetId);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedMessageId(current => (current === targetId ? null : current));
    }, 1600);
  };

  const renderMessageText = (text: string) => {
    const parts = text.split(/(https?:\/\/[^\s<>()]+|\/live\/[A-Za-z0-9_-]+|@[A-Za-z0-9_]{3,24}\b)/g);
    if (parts.length === 1) return text;
    return parts.map((part, index) => {
      if (part.startsWith('http://') || part.startsWith('https://') || part.startsWith('/live/')) {
        const isInternal = part.startsWith('/live/') || (typeof window !== 'undefined' && part.startsWith(window.location.origin));
        const href = isInternal && part.startsWith('http') ? part.slice(window.location.origin.length) || '/' : part;
        return (
          <a
            key={index}
            href={href}
            target={isInternal ? undefined : '_blank'}
            rel={isInternal ? undefined : 'noopener noreferrer'}
            onClick={event => event.stopPropagation()}
            className="break-all text-[var(--gz-accent-3)] underline decoration-[var(--gz-accent-border)] underline-offset-2 hover:brightness-110"
          >
            {part}
          </a>
        );
      }
      if (!part.startsWith('@')) return <span key={index}>{part}</span>;
      const handle = part.slice(1).toLowerCase();
      const isMe = user.username.toLowerCase() === handle;
      const matched = contacts.find(contact => contact.username.toLowerCase() === handle);
      if (!isMe && !matched) return <span key={index}>{part}</span>;
      return (
        <button
          key={index}
          type="button"
          onClick={event => {
            event.stopPropagation();
            if (matched) onOpenProfile(matched.id);
          }}
          className={`mention-tag ${isMe ? 'mention-tag-self' : ''} ${matched ? 'cursor-pointer hover:brightness-110' : 'cursor-default'}`}
        >
          {part}
        </button>
      );
    });
  };

  return (
    <div ref={threadRef} className="space-y-2.5">
      {items.map((message, itemIndex) => {
        const isRecentMessage = itemIndex >= items.length - 6;
        const dayKey = getChatDayKey(message.sentAt);
        const prevDayKey = itemIndex > 0 ? getChatDayKey(items[itemIndex - 1].sentAt) : '';
        const dayLabel = dayKey && dayKey !== prevDayKey ? formatChatDayLabel(message.sentAt) : '';
        const dayDivider = dayLabel ? (
          <div className="my-2.5 flex items-center justify-center" role="separator" aria-label={dayLabel}>
            <span className="ios-glass-chip rounded-full px-3 py-1 text-[10px] font-semibold tracking-wide text-[var(--text-secondary)]">
              {dayLabel}
            </span>
          </div>
        ) : null;
        const mine = message.senderId === user.id;
        const senderContact = inRoom && !mine ? contacts.find(contact => contact.id === message.senderId) : undefined;
        const canDelete = mine || hasAdminAccess(user);
        const isSelected = interactive && selectedMessageId === message.id;
        const isReplyingToThis = interactive && replyTarget?.id === message.id;
        const isJumpHighlighted = highlightedMessageId === message.id;
        const replyTargetExists = Boolean(message.replyTo && items.some(item => item.id === message.replyTo!.id));
        const replyPreview = message.effect
          ? `Screen effect ${message.effect}`
          : message.text.trim()
            ? giphyUrlFromText(message.text.trim())
              ? 'Shared GIF'
              : message.text.slice(0, 140)
            : message.media?.kind === 'audio'
              ? 'Voice message'
              : message.media?.kind === 'image'
                ? 'Shared image'
                : 'Attachment';
        const actionControls = isSelected ? (
          <div
            onClick={event => event.stopPropagation()}
            className={`reply-actions reply-actions-in absolute bottom-full z-50 mb-1.5 flex shrink-0 items-center gap-0.5 rounded-[7px] border border-[var(--accent)] bg-[var(--surface-elevated)] p-1 shadow-2xl ${
              mine ? 'right-0' : 'left-0'
            }`}
          >
            <button
              type="button"
              onClick={() =>
                onReplyToMessage({
                  id: message.id,
                  senderUsername: message.senderUsername,
                  text: replyPreview,
                })
              }
              aria-label="Reply to message"
              title="Reply"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]"
            >
              <CornerUpLeft className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            </button>
            {canDelete && (
              <>
                <span aria-hidden="true" className="h-3.5 w-px bg-[var(--glass-border-strong)]" />
                <button
                  type="button"
                  disabled={deletingMessageId === message.id}
                  onClick={() => onDeleteMessage(message)}
                  aria-label="Delete message"
                  title="Delete message"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] text-[var(--danger)] transition-colors hover:bg-[var(--danger)]/15 disabled:opacity-40"
                >
                  {deletingMessageId === message.id ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </>
            )}
          </div>
        ) : null;

        const ytParsed = message.text ? parseYouTubeShare(message.text.trim()) : { videoId: null, playlistId: null };
        const ytId = ytParsed.videoId;
        const ytPlaylistId = ytParsed.playlistId;
        const hasYt = Boolean(ytId || ytPlaylistId);
        const giphyUrl = !hasYt && message.text ? giphyUrlFromText(message.text.trim()) : null;
        const isAnonymous = Boolean(message.anonymous);
        const displaySenderName = isAnonymous
          ? message.anonymousAuthorUsername
            ? `Anonymous · ${message.anonymousAuthorUsername}`
            : 'Anonymous'
          : mine
            ? 'You'
            : message.senderUsername;

        if (message.game && onGameMove && !message.text && !message.media && !message.effect) {
          return (
            <Fragment key={message.id}>
              {dayDivider}
              <div
                data-message-id={message.id}
                className="scroll-mt-24 mx-auto my-2 flex w-full max-w-[min(100%,348px)] flex-col items-center px-1"
              >
              <div className="mb-1 flex items-center gap-2 text-[10px] text-[var(--gz-muted)]">
                <span className="font-semibold text-[var(--gz-accent-3)]">{displaySenderName}</span>
                <span>·</span>
                <span>{new Date(message.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => onDeleteMessage(message)}
                    aria-label="Delete game"
                    className="rounded-md p-0.5 text-[var(--danger)]/85 hover:bg-[var(--danger)]/15 hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
              <div className="w-full flex justify-center">
                <GameCard
                  messageId={message.id}
                  senderId={message.senderId}
                  inRoom={inRoom}
                  game={message.game}
                  currentUserId={user.id}
                  onMove={onGameMove}
                  onAutoDelete={onAutoDeleteGame}
                />
              </div>
              </div>
            </Fragment>
          );
        }

        return (
          <Fragment key={message.id}>
            {dayDivider}
            <div
              data-message-id={message.id}
              className={`relative scroll-mt-24 flex items-start gap-2 ${
                isSelected ? 'z-30' : 'msg-row-opt z-0'
              } ${mine ? 'justify-end' : 'justify-start'}`}
            >
            {inRoom && !mine && (
              isAnonymous ? (
                <div
                  className="gz-accent-soft grid h-10 w-10 shrink-0 place-items-center rounded-full border"
                  title="Anonymous confession"
                  aria-label="Anonymous sender"
                >
                  <Zap className="h-4 w-4 text-[var(--gz-accent-3)]" />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenProfile(message.senderId)}
                  className="inline-flex shrink-0 items-center justify-center rounded-full"
                  aria-label={`View ${message.senderUsername}'s profile`}
                >
                  <UserAvatar
                    username={message.senderUsername}
                    src={senderContact?.profileImage}
                    gender={senderContact?.gender}
                    size="md"
                    thinRing={inRoom}
                  />
                </button>
              )
            )}
            <div className={`flex min-w-0 max-w-[80%] flex-col sm:max-w-[66%] ${mine ? 'items-end' : 'items-start'}`}>
              {inRoom && (
                <div className={`mb-1 flex min-w-0 items-center gap-1.5 px-0.5 ${mine ? 'justify-end' : 'justify-start'}`}>
                  {!isAnonymous && (
                    <MemberBadges
                      badges={mine ? user.badges : senderContact?.badges}
                      role={mine ? user.role : senderContact?.role}
                      size="xs"
                    />
                  )}
                  {isAnonymous ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wide text-[var(--gz-accent-3)]">
                      <Zap className="h-2.5 w-2.5 text-[var(--gz-accent-1)]" />
                      {displaySenderName}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onTagUser(message.senderUsername)}
                      title={`Tag @${message.senderUsername}`}
                      className={`inline-flex min-w-0 max-w-[150px] items-center text-[10.5px] font-semibold leading-none sm:max-w-[220px] ${
                        mine ? 'sent-message-name hover:underline' : 'text-[var(--gz-accent-3)] hover:underline'
                      }`}
                    >
                      <span className="truncate">{displaySenderName}</span>
                    </button>
                  )}
                </div>
              )}
              <div className="relative w-fit max-w-full">
                {actionControls}
                <div
                  onClick={
                    interactive
                      ? event => {
                          if ((event.target as HTMLElement).closest('button, a, audio')) return;
                          onSelectMessage(current => (current === message.id ? null : message.id));
                        }
                      : undefined
                  }
                  className={`w-fit max-w-full cursor-pointer break-words rounded-2xl px-3.5 py-2 transition-shadow duration-200 ${
                    mine
                      ? 'sent-message-bubble rounded-br-sm'
                      : isAnonymous
                        ? 'received-message-bubble rounded-bl-sm border border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] text-[var(--foreground)]'
                        : 'received-message-bubble rounded-bl-sm border border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--foreground)]'
                  } ${
                    isJumpHighlighted
                      ? 'ring-2 ring-[var(--accent)]'
                      : isReplyingToThis
                        ? 'ring-1 ring-[var(--accent)]'
                        : isSelected
                          ? 'ring-1 ring-[var(--accent-border)]'
                          : ''
                  }`}
                >

              {message.replyTo &&
                (replyTargetExists ? (
                  <button
                    type="button"
                    onClick={event => {
                      event.stopPropagation();
                      jumpToMessage(message.replyTo!.id);
                    }}
                    title="Scroll to replied message"
                    className="mb-1.5 block w-full cursor-pointer rounded-r-lg border-l-2 border-[var(--accent)] bg-[var(--accent-soft)] px-2 py-1 text-left text-[11px] leading-4 transition-colors hover:bg-[var(--accent-soft-2)]"
                  >
                    <p className="truncate text-[10px] font-semibold text-[var(--accent-text)]">@{message.replyTo.senderUsername}</p>
                    <p className="truncate text-[var(--text-secondary)]">{message.replyTo.text}</p>
                  </button>
                ) : (
                  <div className="mb-1.5 rounded-r-lg border-l-2 border-[var(--accent-border)] bg-[var(--surface-secondary)] px-2 py-1 text-[11px] leading-4 opacity-80">
                    <p className="truncate text-[10px] font-semibold text-[var(--accent-text)]">@{message.replyTo.senderUsername}</p>
                    <p className="truncate text-[var(--text-secondary)]">{message.replyTo.text}</p>
                  </div>
                ))}

              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  {message.effect && (
                    <button
                      type="button"
                      onClick={event => {
                        event.stopPropagation();
                        onPlayEffect?.(message.effect!);
                      }}
                      className="mt-0.5 inline-flex items-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--accent-soft-2)]"
                      aria-label={`Replay ${message.effect} screen effect`}
                      title="Tap to replay · expires in 5 minutes"
                    >
                      <span className="text-xl leading-none">{message.effect}</span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--text-primary)]">
                          <Sparkles className="h-3 w-3 text-[var(--accent-text)]" />
                          Screen effect
                        </span>
                        <span className="block text-[9px] text-[var(--text-secondary)]">Auto-expires · tap to replay</span>
                      </span>
                    </button>
                  )}
                  {!message.effect &&
                    message.text &&
                    (hasYt ? (
                      <button
                        type="button"
                        onClick={event => {
                          event.stopPropagation();
                          onPreviewYouTube({
                            videoId: ytId || '',
                            ...(ytPlaylistId ? { playlistId: ytPlaylistId } : {}),
                            title: ytPlaylistId && !ytId ? 'YouTube playlist' : ytPlaylistId ? 'YouTube playlist video' : 'YouTube video',
                          });
                        }}
                        className="youtube-link-card group mt-1 flex w-full max-w-[232px] items-center gap-2 overflow-hidden rounded-[6px] border border-[var(--glass-border-strong)] bg-[var(--surface-primary)] p-1.5 text-left transition-colors hover:border-[var(--accent-border)]"
                        aria-label="Play YouTube video in floating player"
                      >
                        {ytId ? (
                          <span className="relative block aspect-video w-[72px] shrink-0 overflow-hidden rounded-[4px] bg-black">
                            <SmartImage
                              src={`https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`}
                              alt=""
                              width={80}
                              height={45}
                              sizes="72px"
                              quality={65}
                              loading={isRecentMessage ? 'eager' : 'lazy'}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute inset-0 grid place-items-center bg-black/25 transition-colors group-hover:bg-black/15">
                              <span className="grid h-6 w-6 place-items-center rounded-full bg-red-600 text-white shadow-sm">
                                <Play className="h-3 w-3 translate-x-[0.5px] fill-current" />
                              </span>
                            </span>
                          </span>
                        ) : (
                          <span className="grid aspect-video w-[72px] shrink-0 place-items-center rounded-[4px] bg-red-500/18 text-red-500">
                            <Play className="h-4 w-4 fill-current" />
                          </span>
                        )}
                        <span className="min-w-0 flex-1 pr-1">
                          <span className="flex items-center gap-1.5 text-[11px] font-semibold leading-tight text-[var(--text-primary)]">
                            <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                            <span className="truncate">
                              {ytPlaylistId && !ytId ? 'YT Playlist' : ytPlaylistId ? 'Playlist' : 'YouTube'}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-[10px] text-[var(--text-secondary)]">
                            Tap to play
                          </span>
                        </span>
                      </button>
                    ) : giphyUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          onExpandMedia({
                            id: `giphy-${message.id}`,
                            kind: 'image',
                            mimeType: 'image/gif',
                            name: 'GIPHY GIF',
                            url: giphyUrl,
                          })
                        }
                        className="group relative mt-1 block overflow-hidden rounded-xl border border-current/15 bg-black/[.12]"
                        aria-label="Expand GIF"
                      >
                        <SmartImage
                          src={giphyUrl}
                          alt="GIF shared in chat"
                          width={220}
                          height={165}
                          loading={isRecentMessage ? 'eager' : 'lazy'}
                          unoptimized
                          className="max-h-56 w-auto max-w-[min(64vw,240px)] rounded-xl object-cover"
                        />
                        <span className="pointer-events-none absolute bottom-1.5 right-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-white/90">
                          GIF
                        </span>
                      </button>
                    ) : (
                      <p className="whitespace-pre-wrap text-sm leading-5">{renderMessageText(message.text)}</p>
                    ))}
                  {message.game && onGameMove && (
                    <GameCard
                      messageId={message.id}
                      senderId={message.senderId}
                      inRoom={inRoom}
                      game={message.game}
                      currentUserId={user.id}
                      onMove={onGameMove}
                      onAutoDelete={onAutoDeleteGame}
                    />
                  )}
                  {(() => {
                    const media = message.media;
                    const mediaSrc = media ? media.url || (media.payload ? `data:${media.mimeType};base64,${media.payload}` : '') : '';
                    if (!media || (!mediaSrc && !(media.viewOnce && media.viewOnceConsumed))) return null;
                    if (media.kind === 'image') {
                      if (media.viewOnce) {
                        if (media.viewOnceConsumed) {
                          return (
                            <div className="mt-1 inline-flex items-center gap-2 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                              <EyeOff className="h-3.5 w-3.5 shrink-0" />
                              <span>View once photo · Opened</span>
                            </div>
                          );
                        }
                        if (mine) {
                          return (
                            <div className="mt-1 inline-flex items-center gap-2 rounded-xl border border-[var(--warning)]/35 bg-[var(--warning)]/10 px-3 py-2 text-xs text-[var(--text-primary)]">
                              <Flame className="h-3.5 w-3.5 shrink-0 text-[var(--warning)]" />
                              <span>View once photo · 10s</span>
                            </div>
                          );
                        }
                        return (
                          <button
                            type="button"
                            onClick={event => {
                              event.stopPropagation();
                              onExpandMedia(media);
                            }}
                            className="mt-1 inline-flex items-center gap-2.5 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2 text-left transition-colors hover:border-[var(--accent)]"
                            aria-label="Open view-once photo"
                          >
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--warning)]/20 text-[var(--warning)]">
                              <Flame className="h-4 w-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-xs font-semibold">View once photo</span>
                              <span className="block text-[9px] opacity-80">10s protected · Tap to open</span>
                            </span>
                          </button>
                        );
                      }
                      return (
                        <button
                          type="button"
                          onClick={() => onExpandMedia(media)}
                          className="mt-1 block overflow-hidden rounded-xl border border-current/15 bg-black/[.08]"
                          aria-label="Expand image"
                        >
                          <SmartImage
                            src={mediaSrc}
                            alt="Image shared in chat"
                            width={144}
                            height={144}
                            sizes="144px"
                            loading={isRecentMessage ? 'eager' : 'lazy'}
                            unoptimized={mediaSrc.startsWith('/api/chat/media/')}
                            className="h-36 w-36 object-cover"
                          />
                        </button>
                      );
                    }
                    return (
                      <VoiceMessagePlayer
                        src={mediaSrc}
                        isActive={activeAudioId === message.id}
                        onActivate={() => onActivateAudio(message.id)}
                      />
                    );
                  })()}
                </div>
                <div className={`mb-0.5 flex shrink-0 items-center gap-0.5 text-[9px] leading-none ${mine ? 'sent-message-time' : 'text-[var(--text-muted)]'}`}>
                  <time>{new Date(message.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                </div>
              </div>
              </div>
              </div>
            </div>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
