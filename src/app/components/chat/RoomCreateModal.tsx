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
      className="profile-overlay fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-5"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-create-title"
        className="profile-panel ios-glass-panel max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl sm:max-w-xl sm:rounded-3xl"
      >
        <div className="ios-glass-panel-header sticky top-0 z-10 flex items-center justify-between bg-[var(--surface-primary)] px-5 py-4">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[.18em] text-[var(--accent-text)]">Workspace</p>
            <h2 id="room-create-title" className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
              Create a room
            </h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 p-5">
          <label className="block">
            <span className="mb-1.5 block text-[11px] text-[var(--text-secondary)]">Room name</span>
            <input
              required
              minLength={2}
              maxLength={48}
              value={roomNameDraft}
              onChange={event => onRoomNameChange(event.target.value)}
              placeholder="Design lounge"
              className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
            />
          </label>
          <fieldset>
            <legend className="mb-2 text-[11px] text-[var(--text-secondary)]">Choose a room icon</legend>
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
            <legend className="mb-2 text-[11px] text-[var(--text-secondary)]">Room type</legend>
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
                      ? 'border-[var(--accent)] bg-[var(--accent-soft-2)] text-[var(--text-primary)]'
                      : 'border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={roomFilterDraft}
              onChange={event => onRoomFilterChange(event.target.checked)}
              className="accent-[var(--accent)]"
            />
            Enable respectful language filter (blocks adult/abusive words)
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={roomPrivateDraft}
              onChange={event => onRoomPrivateChange(event.target.checked)}
              className="accent-[var(--accent)]"
            />
            Private room with a password
          </label>
          {roomPrivateDraft && (
            <label className="block">
              <span className="mb-1.5 block text-[11px] text-[var(--text-secondary)]">Room password</span>
              <input
                type="password"
                required
                minLength={4}
                maxLength={72}
                autoComplete="new-password"
                value={roomPasswordDraft}
                onChange={event => onRoomPasswordChange(event.target.value)}
                placeholder="At least 4 characters"
                className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)] outline-none"
              />
            </label>
          )}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-primary)]">
            <span>
              <span className="block font-medium">Room chat notifications</span>
              <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">
                Ring bell and alert members when new messages arrive here
              </span>
            </span>
            <input
              type="checkbox"
              checked={roomNotificationsDraft}
              onChange={event => onRoomNotificationsChange(event.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--accent)]"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[11px] text-[var(--text-secondary)]">Room banner text</span>
              <input
                maxLength={180}
                value={roomBannerTextDraft}
                onChange={event => onRoomBannerTextChange(event.target.value)}
                placeholder="Optional announcement"
                className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)] outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] text-[var(--text-secondary)]">Banner image URL</span>
              <input
                type="url"
                maxLength={500}
                value={roomBannerImageDraft}
                onChange={event => onRoomBannerImageChange(event.target.value)}
                placeholder="https://…"
                className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)] outline-none"
              />
            </label>
          </div>
          {roomCreateError && (
            <p role="alert" className="text-xs text-[var(--danger)]">
              {roomCreateError}
            </p>
          )}
          <button className="ios-send-btn h-10 w-full rounded-xl text-xs font-semibold">
            Create room
          </button>
        </form>
      </section>
    </div>
  );
}
