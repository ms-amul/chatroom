'use client';

import { useEffect, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { CirclePlay as Youtube, CornerUpLeft, ImagePlus, LoaderCircle, Menu, Mic, Send, Sparkles, X } from 'lucide-react';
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
  effectsMenuOpen: boolean;
  onToggleEffectsMenu: () => void;
  onTriggerEffect: (emoji: string) => void;
  onOpenYouTubeModal: () => void;
  onSendLiveMedia: (file: File | undefined) => void;
  recordingState: VoiceRecordingState;
  recordingSeconds: number;
  onStartRecording: () => void;
  onCancelRecording: () => void;
  onSendRecording: () => void;
  onOpenSidebar: () => void;
  youtubePlayer: SharedYouTube | null;
  youtubePlayerMinimized: boolean;
  onRestoreYouTube: () => void;
  minimizedContacts: Contact[];
  onRestoreChat: (contact: Contact) => void;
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
  effectsMenuOpen,
  onToggleEffectsMenu,
  onTriggerEffect,
  onOpenYouTubeModal,
  onSendLiveMedia,
  recordingState,
  recordingSeconds,
  onStartRecording,
  onCancelRecording,
  onSendRecording,
  onOpenSidebar,
  youtubePlayer,
  youtubePlayerMinimized,
  onRestoreYouTube,
  minimizedContacts,
  onRestoreChat,
}: ChatComposerProps) {
  useEffect(() => {
    const input = composerRef.current;
    if (!input) return;
    const minHeight = window.innerWidth < 640 ? 40 : 38;
    input.style.height = `${minHeight}px`;
    const scrollHeight = input.scrollHeight;
    const nextHeight = Math.min(Math.max(scrollHeight, minHeight), 128);
    input.style.height = `${nextHeight}px`;
    input.style.overflowY = scrollHeight > 128 ? 'auto' : 'hidden';
    if (scrollHeight > 128 && document.activeElement === input) {
      input.scrollTop = input.scrollHeight;
    }
  }, [draft, composerRef]);

  return (
    <div className="shrink-0 border-t border-white/[0.07] bg-[#0f1216] px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-6 sm:pb-3.5">
      <form onSubmit={onSend} className="mx-auto max-w-3xl">
        {replyTarget && (
          <div
            key={replyTarget.id}
            className="reply-banner reply-banner-in mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-300/25 bg-[#1b1f25]/95 px-3 py-1.5 text-xs shadow-[0_6px_18px_rgba(239,173,97,0.08)]"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2 border-l-2 border-amber-400 pl-2">
              <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-[#efa64b]" />
              <div className="min-w-0 flex-1">
                <p className="reply-banner-author truncate text-[10px] font-semibold text-[#e6bd8d]">Replying to @{replyTarget.senderUsername}</p>
                <p className="reply-banner-text truncate text-[11px] text-[#9b948b]">{replyTarget.text}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelReply}
              aria-label="Cancel reply"
              className="rounded-lg p-1 text-[#8b867f] transition-colors hover:bg-white/[.06] hover:text-white"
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

        <div className="chat-composer flex items-end gap-2 rounded-2xl border border-white/[0.09] bg-[#171b20] p-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.18)] transition-colors focus-within:border-orange-400/55 focus-within:ring-2 focus-within:ring-orange-400/10">
          {recordingState === 'idle' ? (
            <>
              <div className="relative mb-0.5" data-composer-menu>
                <button
                  type="button"
                  onClick={onToggleShareMenu}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[#a49a8d] transition-colors hover:bg-white/[.06] hover:text-amber-200"
                  aria-label="Share image, voice message, or YouTube video"
                  aria-expanded={shareMenuOpen}
                  title="Share media, voice, or YouTube"
                >
                  <ImagePlus className="h-4 w-4" />
                </button>
                {shareMenuOpen && (
                  <div
                    role="menu"
                    className="share-media-menu absolute bottom-11 left-0 z-30 w-56 space-y-1.5 rounded-2xl border border-white/[.1] bg-[#15181d]/95 p-1.5 shadow-2xl backdrop-blur-xl"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleShareMenu();
                        imageInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs text-[#d4cdc4] transition-colors hover:bg-white/[.06]"
                    >
                      <ImagePlus className="h-4 w-4 text-[#e8bd8d]" />
                      <span>
                        <span className="block font-medium">Image or GIF</span>
                        <span className="mt-0.5 block text-[9px] text-[#8b867f]">
                          {showEffects ? 'Stored 7 days · up to 1 MB' : 'Stored 3 hours · up to 1 MB'}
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
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs text-[#d4cdc4] transition-colors hover:bg-white/[.06]"
                    >
                      <Mic className="h-4 w-4 text-emerald-400" />
                      <span>
                        <span className="block font-medium">Voice message</span>
                        <span className="mt-0.5 block text-[9px] text-[#8b867f]">
                          {showEffects ? 'Record audio · 7d storage' : 'Record audio · 3h storage'}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleShareMenu();
                        onOpenYouTubeModal();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs text-[#d4cdc4] transition-colors hover:bg-white/[.06]"
                    >
                      <Youtube className="h-4 w-4 text-red-400" />
                      <span>
                        <span className="block font-medium">Find YouTube video</span>
                        <span className="mt-0.5 block text-[9px] text-[#8b867f]">Search and paste a video link</span>
                      </span>
                    </button>
                    {showEffects && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onToggleShareMenu();
                          onToggleEffectsMenu();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs text-[#d4cdc4] transition-colors hover:bg-white/[.06]"
                      >
                        <Sparkles className="h-4 w-4 text-pink-300" />
                        <span>
                          <span className="block font-medium">Screen effects</span>
                          <span className="mt-0.5 block text-[9px] text-[#8b867f]">Confetti, love, angry · 5m DM</span>
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {showEffects && (
                <div className="relative mb-0.5" data-composer-menu>
                  <button
                    type="button"
                    onClick={onToggleEffectsMenu}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[#a49a8d] transition-colors hover:bg-white/[.06] hover:text-amber-200"
                    aria-label="Send screen effect"
                    aria-expanded={effectsMenuOpen}
                    title="DM screen effects (5m)"
                  >
                    <Sparkles className="h-4 w-4" />
                  </button>
                  {effectsMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Special effects"
                      className="effects-popover absolute bottom-11 left-0 z-30 w-60 rounded-2xl border border-white/[.12] bg-[#15181d]/95 p-2 shadow-2xl backdrop-blur-xl"
                    >
                      <p className="mb-1.5 px-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#9b948b]">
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
                            className="grid h-10 place-items-center rounded-xl border border-white/[.06] bg-white/[.03] text-lg transition-transform hover:scale-110 hover:border-amber-300/35 hover:bg-amber-300/[.08] active:scale-95"
                          >
                            {fx.emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <textarea
                ref={composerRef}
                value={draft}
                enterKeyHint="send"
                onFocus={onFocusComposer}
                onBlur={onBlurComposer}
                onChange={event => {
                  onDraftChange(event.target.value.slice(0, 2000));
                }}
                onKeyDown={onComposerKeyDown}
                placeholder="Write a message…"
                rows={1}
                maxLength={2000}
                className="chat-composer-input min-h-[40px] max-h-32 flex-1 resize-none overflow-hidden bg-transparent px-3 py-2 text-base leading-6 text-[#eee9e2] outline-none placeholder:text-[#79736d] sm:min-h-[38px] sm:text-sm sm:leading-5"
                aria-label="Message"
              />

              <button
                type="submit"
                onPointerDown={event => event.preventDefault()}
                disabled={!draft.trim()}
                aria-label="Send message"
                className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#28180d] shadow-sm transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Send className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="flex min-h-[40px] flex-1 items-center gap-2.5 pl-2.5 pr-0.5 sm:min-h-[38px]" role="status" aria-live="polite">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  recordingState === 'recording' ? 'bg-rose-500 animate-pulse' : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span className="shrink-0 text-xs font-medium text-[#eee9e2]">
                {recordingState === 'requesting'
                  ? 'Starting mic…'
                  : recordingState === 'uploading'
                    ? 'Sending voice…'
                    : 'Recording'}
              </span>
              <span className="shrink-0 tabular-nums text-xs text-[#e8bd8d]">{formatRecordingSeconds(recordingSeconds)}</span>
              <div className="flex h-6 flex-1 items-center gap-1 overflow-hidden px-1" aria-hidden="true">
                {RECORDER_WAVE_HEIGHTS.map((height, index) => (
                  <span
                    key={index}
                    className={`w-1 rounded-full bg-gradient-to-t from-orange-400 to-amber-200 ${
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
                className="flex h-9 shrink-0 items-center gap-1 rounded-xl border border-white/[.1] bg-white/[.04] px-2.5 text-xs font-medium text-[#d4cdc4] transition-colors hover:border-rose-400/35 hover:bg-rose-500/15 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={onSendRecording}
                disabled={recordingState !== 'recording'}
                aria-label="Send voice recording"
                title="Send voice message"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#28180d] shadow-sm transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {recordingState === 'uploading' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-1 pt-1.5 text-[9px] text-[#8b867f]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="Open sidebar"
              title="Open chats and rooms"
              className="composer-menu-btn inline-flex h-7 w-9 items-center justify-center rounded-lg border border-amber-300/20 text-[#e8bd8d] transition-all hover:border-amber-300/40 active:scale-95 md:hidden"
            >
              <Menu className="h-3.5 w-3.5 stroke-[2.2]" />
            </button>
            {((youtubePlayer && youtubePlayerMinimized) || minimizedContacts.length > 0) && (
              <div className="flex items-center gap-1.5" aria-label="Minimized dock">
                {youtubePlayer && youtubePlayerMinimized && (
                  <button
                    type="button"
                    onClick={onRestoreYouTube}
                    aria-label="Open YouTube player controls"
                    title={`Playing: ${youtubePlayer.title} · Click to open controls`}
                    className="dock-item-in relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-400/35 bg-red-500/15 text-red-400 shadow-sm transition-transform hover:scale-105 active:scale-95"
                  >
                    <Youtube className="h-3.5 w-3.5" />
                    <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-red-400 animate-ping" />
                  </button>
                )}
                {minimizedContacts.map(chat => (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => onRestoreChat(chat)}
                    aria-label={`Restore chat with ${chat.username}`}
                    title={`${chat.username} · Click to restore chat`}
                    className="dock-item-in relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95"
                  >
                    <UserAvatar username={chat.username} src={chat.profileImage} gender={chat.gender} size="xs" />
                    {chat.unreadCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-amber-400 px-0.5 text-[8px] font-bold text-[#25170c]">
                        {chat.unreadCount}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <span className="hidden sm:inline">
              Enter to send <span className="text-[#625e58]">&middot;</span> Shift + Enter for a new line
            </span>
          </div>
          <span className="ml-auto tabular-nums">
            {draft.length}
            <span className="text-[#625e58]">/2000</span>
          </span>
        </div>
      </form>
    </div>
  );
}
