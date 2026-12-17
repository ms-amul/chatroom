'use client';

import { useEffect, type ClipboardEvent, type FormEvent, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import {
  CirclePlay as Youtube,
  CornerUpLeft,
  Gamepad2,
  ImagePlus,
  LoaderCircle,
  Menu,
  Mic,
  Pause,
  Pencil,
  Play,
  Plus,
  Send,
  SkipBack,
  SkipForward,
  Sparkles,
  Sticker,
  Tv,
  X,
  Zap,
} from 'lucide-react';
import UserAvatar from '@/app/components/UserAvatar';
import type { ReplyQuote } from '@/lib/reply';
import { CHAT_EFFECTS, type Contact, type SharedYouTube } from './types';

export type VoiceRecordingState = 'idle' | 'requesting' | 'recording' | 'uploading';

const RECORDER_WAVE_HEIGHTS = [10, 18, 13, 22, 15, 20, 12, 19, 14, 17];

function formatRecordingSeconds(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

interface ChatComposerProps {
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: (event: FormEvent<HTMLFormElement>) => void;
  onComposerKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onFocusComposer: () => void;
  onBlurComposer: () => void;
  replyTarget: ReplyQuote | null;
  onCancelReply: () => void;
  composerRef: RefObject<HTMLTextAreaElement | null>;
  imageInputRef: RefObject<HTMLInputElement | null>;
  shareMenuOpen: boolean;
  onToggleShareMenu: () => void;
  showEffects: boolean;
  anonymousMode?: boolean;
  onToggleAnonymousMode?: () => void;
  effectsMenuOpen: boolean;
  onToggleEffectsMenu: () => void;
  onTriggerEffect: (emoji: string) => void;
  onOpenYouTubeModal: () => void;
  onOpenGiphyModal: () => void;
  onOpenGamesModal: () => void;
  onOpenDoodleModal?: () => void;
  onStartWatchTogether?: () => void;
  onSendLiveMedia: (file: File | undefined) => void;
  recordingState: VoiceRecordingState;
  recordingSeconds: number;
  onStartRecording: () => void;
  onCancelRecording: () => void;
  onSendRecording: () => void;
  onOpenSidebar: () => void;
  youtubePlayer: SharedYouTube | null;
  youtubePlayerMinimized: boolean;
  youtubePlaying: boolean;
  onToggleYouTubePlay: () => void;
  onPrevYouTube: () => void;
  onNextYouTube: () => void;
  onRestoreYouTube: () => void;
  minimizedContacts: Contact[];
  onRestoreChat: (contact: Contact) => void;
  topBanner?: ReactNode;
  disabled?: boolean;
  disabledPlaceholder?: string;
}

export default function ChatComposer({
  draft,
  onDraftChange,
  onSend,
  onComposerKeyDown,
  onFocusComposer,
  onBlurComposer,
  replyTarget,
  onCancelReply,
  composerRef,
  imageInputRef,
  shareMenuOpen,
  onToggleShareMenu,
  showEffects,
  anonymousMode = false,
  onToggleAnonymousMode,
  effectsMenuOpen,
  onToggleEffectsMenu,
  onTriggerEffect,
  onOpenYouTubeModal,
  onOpenGiphyModal,
  onOpenGamesModal,
  onOpenDoodleModal,
  onStartWatchTogether,
  onSendLiveMedia,
  recordingState,
  recordingSeconds,
  onStartRecording,
  onCancelRecording,
  onSendRecording,
  onOpenSidebar,
  youtubePlayer,
  youtubePlayerMinimized,
  youtubePlaying,
  onToggleYouTubePlay,
  onPrevYouTube,
  onNextYouTube,
  onRestoreYouTube,
  minimizedContacts,
  onRestoreChat,
  topBanner,
  disabled = false,
  disabledPlaceholder = 'Messaging is disabled',
}: ChatComposerProps) {
  useEffect(() => {
    const input = composerRef.current;
    if (!input) return;
    const minHeight = 32;
    input.style.height = `${minHeight}px`;
    const scrollHeight = input.scrollHeight;
    const nextHeight = Math.min(Math.max(scrollHeight, minHeight), 112);
    input.style.height = `${nextHeight}px`;
    input.style.overflowY = scrollHeight > 112 ? 'auto' : 'hidden';
    if (scrollHeight > 112 && document.activeElement === input) {
      input.scrollTop = input.scrollHeight;
    }
  }, [draft, composerRef]);

  const handlePaste = async (event: ClipboardEvent<HTMLTextAreaElement>) => {
    if (disabled) return;
    const clipboard = event.clipboardData;
    if (!clipboard) return;

    const imageItem = Array.from(clipboard.items || []).find(item => item.type.startsWith('image/'));
    const directFile =
      imageItem?.getAsFile() ||
      Array.from(clipboard.files || []).find(file => file.type.startsWith('image/')) ||
      null;

    if (directFile) {
      event.preventDefault();
      const ext = directFile.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
      const named = directFile.name && directFile.name !== 'image.png'
        ? directFile
        : new File([directFile], `pasted-image.${ext}`, { type: directFile.type || 'image/png' });
      onSendLiveMedia(named);
      return;
    }

    const html = clipboard.getData('text/html');
    const plain = clipboard.getData('text/plain').trim();
    if (html && (!plain || /^https?:\/\/\S+$/i.test(plain))) {
      const match = html.match(/<img[^>]+src=["'](https:\/\/[^"']+)["']/i);
      const src = match?.[1];
      if (src) {
        event.preventDefault();
        try {
          const response = await fetch(src);
          const blob = await response.blob();
          if (blob.type.startsWith('image/') && blob.size > 0 && blob.size <= 10 * 1024 * 1024) {
            const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
            onSendLiveMedia(new File([blob], `pasted-image.${ext}`, { type: blob.type }));
          }
        } catch {
          // Cross-origin image fetch blocked; fall back to normal paste if plain text exists.
        }
      }
    }
  };

  return (
    <div className="chat-footer-dock shrink-0 px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-5 sm:pb-2.5">
      <form onSubmit={onSend} className="mx-auto max-w-3xl">
        {topBanner}
        {replyTarget && (
          <div
            key={replyTarget.id}
            className="reply-banner reply-banner-in mb-2 flex items-center justify-between gap-2 rounded-xl border border-[var(--gz-accent-border)] bg-[var(--gz-surface-2)] px-3 py-1.5 text-xs"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2 border-l-2 border-[var(--gz-accent-1)] pl-2">
              <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-[var(--gz-accent-3)]" />
              <div className="min-w-0 flex-1">
                <p className="reply-banner-author truncate text-[10px] font-semibold text-[var(--gz-accent-3)]">Replying to @{replyTarget.senderUsername}</p>
                <p className="reply-banner-text truncate text-[11px] text-[var(--gz-muted)]">{replyTarget.text}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelReply}
              aria-label="Cancel reply"
              className="rounded-lg p-1 text-[var(--gz-muted)] transition-colors hover:bg-[var(--gz-surface-hover)] hover:text-[var(--foreground)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <input
          ref={imageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={event => {
            onSendLiveMedia(event.target.files?.[0]);
            event.currentTarget.value = '';
          }}
        />

        {!showEffects && anonymousMode && onToggleAnonymousMode && (
          <div className="gz-accent-soft mb-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[var(--gz-accent-3)]">
              <Zap className="h-3.5 w-3.5 text-[var(--gz-accent-1)]" />
              Anonymous confession mode active
            </span>
            <button
              type="button"
              onClick={onToggleAnonymousMode}
              className="rounded-lg bg-[var(--gz-surface-3)] px-2 py-0.5 text-[10px] font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--gz-accent-soft-2)]"
            >
              Exit
            </button>
          </div>
        )}

        <div
          className={`chat-composer ios-glass-composer flex min-w-0 items-end gap-1.5 rounded-lg p-1.5 transition-colors ${
            recordingState !== 'idle' ? 'recording-composer-active' : ''
          } ${!showEffects && anonymousMode ? 'composer-anonymous-lightning' : ''}`}
        >
          {recordingState === 'idle' ? (
            <>
              <div className="relative flex shrink-0 items-center" data-composer-menu>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={onToggleShareMenu}
                  className="ios-glass-menu-tile grid h-8 w-8 shrink-0 place-items-center rounded-md text-[var(--gz-muted)] hover:text-[var(--gz-accent-3)] disabled:cursor-not-allowed disabled:opacity-35"
                  aria-label="Share image, voice message, or YouTube video"
                  aria-expanded={shareMenuOpen}
                  title="Share media, voice, or YouTube"
                >
                  <Plus className={`h-4 w-4 transition-transform duration-200 ${shareMenuOpen ? 'rotate-45' : ''}`} />
                </button>
                {shareMenuOpen && (
                  <div
                    role="menu"
                    className="share-media-menu ios-glass-popover absolute bottom-11 left-0 z-30 w-56 space-y-1 rounded-[11px] p-1.5 shadow-2xl"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleShareMenu();
                        imageInputRef.current?.click();
                      }}
                      className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-xs text-[var(--text-primary)]"
                    >
                      <ImagePlus className="h-4 w-4 text-[var(--accent-text)]" />
                      <span>
                        <span className="block font-medium">Image or GIF</span>
                        <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">
                          {showEffects ? 'Stored 3 days · up to 1 MB' : 'Stored 3 hours · up to 1 MB'}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleShareMenu();
                        onStartRecording();
                      }}
                      className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-xs text-[var(--text-primary)]"
                    >
                      <Mic className="h-4 w-4 text-[var(--success)]" />
                      <span>
                        <span className="block font-medium">Voice message</span>
                        <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">
                          {showEffects ? 'Record audio · 3d storage' : 'Record audio · 3h storage'}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleShareMenu();
                        onOpenGiphyModal();
                      }}
                      className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-xs text-[var(--text-primary)]"
                    >
                      <Sticker className="h-4 w-4 text-sky-400" />
                      <span>
                        <span className="block font-medium">GIPHY GIFs</span>
                        <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">Search &amp; send trending GIFs</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleShareMenu();
                        onOpenYouTubeModal();
                      }}
                      className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-xs text-[var(--text-primary)]"
                    >
                      <Youtube className="h-4 w-4 text-red-400" />
                      <span>
                        <span className="block font-medium">Find YouTube video</span>
                        <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">Search and paste a video link</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleShareMenu();
                        onOpenGamesModal();
                      }}
                      className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-xs text-[var(--text-primary)]"
                    >
                      <Gamepad2 className="h-4 w-4 text-[var(--accent-text)]" />
                      <span>
                        <span className="block font-medium">Play games</span>
                        <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">
                          {showEffects ? 'Tic-Tac-Toe, RPS, Dice, Coin' : 'Word Scramble, Dice, Poll'}
                        </span>
                      </span>
                    </button>
                    {!showEffects && onToggleAnonymousMode && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onToggleShareMenu();
                          onToggleAnonymousMode();
                        }}
                        className={`ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-xs text-[var(--text-primary)] ${
                          anonymousMode ? 'border-[var(--accent)] bg-[var(--accent-soft-2)]' : ''
                        }`}
                      >
                        <Zap className="h-4 w-4 text-[var(--accent-text)]" />
                        <span>
                          <span className="block font-medium">
                            {anonymousMode ? 'Exit anonymous mode' : 'Anonymous confession'}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">
                            Hide your name in this room
                          </span>
                        </span>
                      </button>
                    )}
                    {showEffects && onOpenDoodleModal && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onToggleShareMenu();
                          onOpenDoodleModal();
                        }}
                        className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-xs text-[var(--text-primary)]"
                      >
                        <Pencil className="h-4 w-4 text-sky-400" />
                        <span>
                          <span className="block font-medium">Quick Doodle</span>
                          <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">Sketch &amp; send · View once</span>
                        </span>
                      </button>
                    )}
                    {showEffects && onStartWatchTogether && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onToggleShareMenu();
                          onStartWatchTogether();
                        }}
                        className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-xs text-[var(--text-primary)]"
                      >
                        <Tv className="h-4 w-4 text-[var(--success)]" />
                        <span>
                          <span className="block font-medium">Watch Together</span>
                          <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">2-person synced YouTube &amp; cam</span>
                        </span>
                      </button>
                    )}
                    {showEffects && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onToggleShareMenu();
                          onToggleEffectsMenu();
                        }}
                        className="ios-glass-menu-tile flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-xs text-[var(--text-primary)]"
                      >
                        <Sparkles className="h-4 w-4 text-pink-400" />
                        <span>
                          <span className="block font-medium">Screen effects</span>
                          <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">Confetti, love, angry · 5m DM</span>
                        </span>
                      </button>
                    )}
                  </div>
                )}
                {showEffects && effectsMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Special effects"
                    className="effects-popover ios-glass-popover absolute bottom-11 left-0 z-30 w-56 rounded-[11px] p-2 shadow-2xl"
                  >
                    <p className="mb-1.5 px-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
                      DM screen effects · 5m
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {CHAT_EFFECTS.map(fx => (
                        <button
                          key={fx.emoji}
                          type="button"
                          role="menuitem"
                          onClick={() => onTriggerEffect(fx.emoji)}
                          aria-label={fx.label}
                          title={fx.label}
                          className="ios-glass-menu-tile grid h-10 place-items-center rounded-[8px] text-lg active:scale-95"
                        >
                          {fx.emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <textarea
                ref={composerRef}
                value={draft}
                disabled={disabled}
                enterKeyHint="send"
                onFocus={onFocusComposer}
                onBlur={onBlurComposer}
                onChange={event => {
                  onDraftChange(event.target.value.slice(0, 2000));
                }}
                onPaste={event => void handlePaste(event)}
                onKeyDown={onComposerKeyDown}
                placeholder={
                  disabled
                    ? disabledPlaceholder
                    : !showEffects && anonymousMode
                      ? 'Write an anonymous confession…'
                      : 'Write a message…'
                }
                rows={1}
                maxLength={2000}
                className="chat-composer-input h-8 min-h-[32px] max-h-28 flex-1 resize-none overflow-hidden bg-transparent px-2 py-1.5 text-base leading-5 text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-[32px] sm:text-sm sm:leading-5"
                aria-label="Message"
              />

              <button
                type="submit"
                onPointerDown={event => event.preventDefault()}
                disabled={disabled || !draft.trim()}
                aria-label="Send message"
                className="ios-send-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-[filter,opacity,box-shadow] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <div className="flex min-h-[32px] min-w-0 flex-1 items-center gap-2 overflow-hidden pl-2" role="status" aria-live="polite">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  recordingState === 'recording' ? 'bg-rose-500 animate-pulse' : 'bg-[var(--accent)] animate-pulse'
                }`}
              />
              <span className="shrink-0 tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                {recordingState === 'requesting'
                  ? 'Starting…'
                  : recordingState === 'uploading'
                    ? 'Sending…'
                    : formatRecordingSeconds(recordingSeconds)}
              </span>
              <span className="hidden shrink-0 text-[11px] text-[var(--text-secondary)] sm:inline">
                {recordingState === 'recording' ? 'Recording' : ''}
              </span>
              <div className="flex h-6 min-w-0 flex-1 items-center justify-center gap-[3px] overflow-hidden px-1" aria-hidden="true">
                {RECORDER_WAVE_HEIGHTS.map((height, index) => (
                  <span
                    key={index}
                    className={`gz-accent-bg w-[3px] shrink-0 rounded-full ${
                      recordingState === 'recording' ? 'recorder-bar' : 'opacity-40'
                    }`}
                    style={{
                      height: `${height}px`,
                      animationDelay: `${index * 90}ms`,
                    }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={onCancelRecording}
                disabled={recordingState === 'uploading'}
                aria-label="Cancel voice recording"
                title="Cancel recording"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--danger)]/35 bg-[var(--danger)]/12 text-[var(--danger)] transition-colors hover:bg-[var(--danger)]/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <X className="h-3.5 w-3.5 stroke-[2.3]" />
              </button>
              <button
                type="button"
                onClick={onSendRecording}
                disabled={recordingState !== 'recording'}
                aria-label="Send voice recording"
                title="Send voice message"
                className="ios-send-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-[filter,opacity,box-shadow] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {recordingState === 'uploading' ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-0.5 pt-1 text-[10px] text-[var(--text-secondary)]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="Open sidebar"
              title="Open chats and rooms"
              className="composer-menu-btn inline-flex h-6 w-8 items-center justify-center rounded-[7px] border border-[var(--accent-border)] text-[var(--accent-text)] transition-colors hover:border-[var(--accent)] md:hidden"
            >
              <Menu className="h-3.5 w-3.5 stroke-[2.2]" />
            </button>
            {((youtubePlayer && youtubePlayerMinimized) || minimizedContacts.length > 0) && (
              <div className="flex items-center gap-1.5" aria-label="Minimized dock">
                {youtubePlayer && youtubePlayerMinimized && (
                  <div
                    className="dock-item-in ios-glass-chip inline-flex h-7 shrink-0 items-center gap-0.5 rounded-full px-1"
                    role="group"
                    aria-label="Minimized YouTube controls"
                  >
                    <button
                      type="button"
                      onClick={onRestoreYouTube}
                      aria-label="Open YouTube player"
                      title={`${youtubePlayer.title} · Expand player`}
                      className="relative inline-flex h-6 w-6 items-center justify-center rounded-full text-red-400 transition-colors hover:bg-[var(--accent-soft)]"
                    >
                      <Youtube className="h-3.5 w-3.5" />
                      {youtubePlaying && (
                        <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-red-400 animate-ping" />
                      )}
                    </button>
                    {youtubePlayer.playlistId && (
                      <button
                        type="button"
                        onClick={onPrevYouTube}
                        aria-label="Previous YouTube track"
                        title="Previous track"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
                      >
                        <SkipBack className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onToggleYouTubePlay}
                      aria-label={youtubePlaying ? 'Pause YouTube' : 'Play YouTube'}
                      title={youtubePlaying ? 'Pause' : 'Play'}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)]"
                    >
                      {youtubePlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    </button>
                    {youtubePlayer.playlistId && (
                      <button
                        type="button"
                        onClick={onNextYouTube}
                        aria-label="Next YouTube track"
                        title="Next track"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
                      >
                        <SkipForward className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
                {minimizedContacts.map(chat => (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => onRestoreChat(chat)}
                    aria-label={`Restore chat with ${chat.username}`}
                    title={`${chat.username} · Click to restore chat`}
                    className="dock-item-in relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                  >
                    <UserAvatar username={chat.username} src={chat.profileImage} gender={chat.gender} size="xs" />
                    {chat.unreadCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--accent)] px-0.5 text-[8px] font-bold text-[var(--cta-text)]">
                        {chat.unreadCount}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <span className="ios-glass-chip hidden rounded-full px-2.5 py-0.5 sm:inline">
              Enter to send <span className="text-[var(--text-muted)]">&middot;</span> Shift + Enter for a new line
            </span>
          </div>
          <span className="ios-glass-chip ml-auto rounded-full px-2 py-0.5 tabular-nums">
            {draft.length}
            <span className="text-[var(--text-muted)]">/2000</span>
          </span>
        </div>
      </form>
    </div>
  );
}
