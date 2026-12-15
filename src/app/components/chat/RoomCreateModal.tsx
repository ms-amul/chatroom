'use client';

import type { FormEvent } from 'react';
import { Brush, Hash, X } from 'lucide-react';
import { RoomGlyph, roomIconLabels, roomIcons, type RoomIconKey } from './types';

export type CreatableRoomType = 'chat' | 'scribble';

interface RoomCreateModalProps {
  roomNameDraft: string;
  onRoomNameChange: (value: string) => void;
  roomTypeDraft: CreatableRoomType;
  onRoomTypeChange: (value: CreatableRoomType) => void;
  roomIconDraft: RoomIconKey;
  onRoomIconChange: (icon: RoomIconKey) => void;
  roomPrivateDraft: boolean;
  onRoomPrivateChange: (checked: boolean) => void;
  roomPasswordDraft: string;
  onRoomPasswordChange: (value: string) => void;
  roomBannerTextDraft: string;
  onRoomBannerTextChange: (value: string) => void;
  roomBannerImageDraft: string;
  onRoomBannerImageChange: (value: string) => void;
  roomNotificationsDraft: boolean;
  onRoomNotificationsChange: (checked: boolean) => void;
  roomFilterDraft: boolean;
  onRoomFilterChange: (checked: boolean) => void;
  roomCreateError: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export default function RoomCreateModal({
  roomNameDraft,
  onRoomNameChange,
  roomTypeDraft,
  onRoomTypeChange,
  roomIconDraft,
  onRoomIconChange,
  roomPrivateDraft,
  onRoomPrivateChange,
  roomPasswordDraft,
  onRoomPasswordChange,
  roomBannerTextDraft,
  onRoomBannerTextChange,
  roomBannerImageDraft,
  onRoomBannerImageChange,
  roomNotificationsDraft,
  onRoomNotificationsChange,
  roomFilterDraft,
  onRoomFilterChange,
  roomCreateError,
  onSubmit,
  onClose,
}: RoomCreateModalProps) {
  return (
    <div
      className="profile-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-5"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-create-title"
        className="profile-panel max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-white/[0.09] bg-[#101317] p-5 shadow-[0_28px_100px_rgba(0,0,0,.55)] sm:max-w-xl sm:rounded-3xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[var(--gz-accent-3)]">Workspace</p>
            <h2 id="room-create-title" className="mt-1 text-sm font-semibold">
              Create a room
            </h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Room name</span>
            <input
              required
              minLength={2}
              maxLength={48}
              value={roomNameDraft}
              onChange={event => onRoomNameChange(event.target.value)}
              placeholder="Design lounge"
              className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-sm outline-none focus:border-blue-400/50"
            />
          </label>
          <fieldset>
            <legend className="mb-2 text-[11px] text-[#c5bfb7]">Choose a room icon</legend>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {(Object.keys(roomIcons) as RoomIconKey[]).map(icon => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => onRoomIconChange(icon)}
                  aria-label={roomIconLabels[icon]}
                  title={roomIconLabels[icon]}
                  aria-pressed={roomIconDraft === icon}
                  data-selected={roomIconDraft === icon}
                  className={`room-icon-btn grid h-10 place-items-center rounded-xl border transition-colors ${
                    roomIconDraft === icon
                      ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                      : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)]'
                  }`}
                >
                  <RoomGlyph icon={icon} />
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-[11px] text-[#c5bfb7]">Room type</legend>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'chat', label: 'Chat room', icon: Hash },
                { id: 'scribble', label: 'Scribble game', icon: Brush },
              ] as const).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onRoomTypeChange(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors ${
                    roomTypeDraft === id
                      ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--foreground)]'
                      : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/[.07] bg-white/[.02] p-3 text-xs text-[#d4cdc4]">
            <input
              type="checkbox"
              checked={roomFilterDraft}
              onChange={event => onRoomFilterChange(event.target.checked)}
              className="accent-[var(--gz-accent-1)]"
            />
            Enable respectful language filter (blocks adult/abusive words)
          </label>
          <label className="flex items-center gap-2.5 rounded-xl border border-white/[.07] bg-white/[.02] p-3 text-xs text-[#d4cdc4]">
            <input
              type="checkbox"
              checked={roomPrivateDraft}
              onChange={event => onRoomPrivateChange(event.target.checked)}
              className="accent-[var(--gz-accent-1)]"
            />
            Private room with a password
          </label>
          {roomPrivateDraft && (
            <label className="block">
              <span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Room password</span>
              <input
                type="password"
                required
                minLength={4}
                maxLength={72}
                autoComplete="new-password"
                value={roomPasswordDraft}
                onChange={event => onRoomPasswordChange(event.target.value)}
                placeholder="At least 4 characters"
                className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-sm outline-none focus:border-blue-400/50"
              />
            </label>
          )}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/[.07] bg-white/[.02] p-3 text-xs text-[#d4cdc4]">
            <span>
              <span className="block font-medium">Room chat notifications</span>
              <span className="mt-0.5 block text-[10px] text-[#8b867f]">
                Ring bell and alert members when new messages arrive here
              </span>
            </span>
            <input
              type="checkbox"
              checked={roomNotificationsDraft}
              onChange={event => onRoomNotificationsChange(event.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--gz-accent-1)]"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Room banner text</span>
              <input
                maxLength={180}
                value={roomBannerTextDraft}
                onChange={event => onRoomBannerTextChange(event.target.value)}
                placeholder="Optional announcement"
                className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-blue-400/50"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] text-[#c5bfb7]">Banner image URL</span>
              <input
                type="url"
                maxLength={500}
                value={roomBannerImageDraft}
                onChange={event => onRoomBannerImageChange(event.target.value)}
                placeholder="https://…"
                className="h-10 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-xs outline-none focus:border-blue-400/50"
              />
            </label>
          </div>
          {roomCreateError && (
            <p role="alert" className="text-xs text-rose-300">
              {roomCreateError}
            </p>
          )}
          <button className="h-10 w-full rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 text-xs font-semibold text-[#28180d]">
            Create room
          </button>
        </form>
      </section>
    </div>
  );
}
