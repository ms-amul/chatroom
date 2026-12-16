'use client';

import type { FormEvent } from 'react';
import { Search, X } from 'lucide-react';
import MemberBadges from '@/app/components/MemberBadges';
import UserAvatar from '@/app/components/UserAvatar';
import { hasAdminAccess } from '@/lib/badges';
import { RoomGlyph, roomIconLabels, roomIcons, type ChatRoomInfo, type Contact, type RoomIconKey } from './types';

interface RoomSettingsModalProps {
  selectedRoom: ChatRoomInfo;
  contacts: Contact[];
  roomSettingsIconDraft: RoomIconKey;
  onIconChange: (icon: RoomIconKey) => void;
  roomSettingsBannerTextDraft: string;
  onBannerTextChange: (value: string) => void;
  roomSettingsBannerImageDraft: string;
  onBannerImageChange: (value: string) => void;
  roomSettingsNotificationsDraft: boolean;
  onNotificationsChange: (checked: boolean) => void;
  roomSettingsFilterDraft: boolean;
  onFilterChange: (checked: boolean) => void;
  roomSettingsPasswordDraft: string;
  onPasswordChange: (value: string) => void;
  roomSettingsMembersDraft: string[];
  onToggleMember: (memberId: string) => void;
  roomSettingsMemberSearch: string;
  onMemberSearchChange: (value: string) => void;
  roomSettingsSaving: boolean;
  roomSettingsError: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export default function RoomSettingsModal({
  selectedRoom,
  contacts,
  roomSettingsIconDraft,
  onIconChange,
  roomSettingsBannerTextDraft,
  onBannerTextChange,
  roomSettingsBannerImageDraft,
  onBannerImageChange,
  roomSettingsNotificationsDraft,
  onNotificationsChange,
  roomSettingsFilterDraft,
  onFilterChange,
  roomSettingsPasswordDraft,
  onPasswordChange,
  roomSettingsMembersDraft,
  onToggleMember,
  roomSettingsMemberSearch,
  onMemberSearchChange,
  roomSettingsSaving,
  roomSettingsError,
  onSubmit,
  onClose,
}: RoomSettingsModalProps) {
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
        aria-labelledby="room-settings-title"
        className="profile-panel ios-glass-panel max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl sm:max-w-lg sm:rounded-3xl"
      >
        <header className="ios-glass-panel-header sticky top-0 z-10 flex items-center justify-between bg-[var(--surface-primary)] px-5 py-4">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[var(--accent-text)]">Owner tools</p>
            <h2 id="room-settings-title" className="text-sm font-semibold text-[var(--text-primary)]">
              #{selectedRoom.name} settings
            </h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </header>

        <form onSubmit={onSubmit} className="space-y-4 p-5">
          <fieldset>
            <legend className="mb-2 text-[11px] text-[var(--text-secondary)]">Room icon</legend>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {(Object.keys(roomIcons) as RoomIconKey[]).map(icon => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => onIconChange(icon)}
                  aria-label={roomIconLabels[icon]}
                  title={roomIconLabels[icon]}
                  aria-pressed={roomSettingsIconDraft === icon}
                  data-selected={roomSettingsIconDraft === icon}
                  className={`room-icon-btn grid h-10 place-items-center rounded-xl border transition-colors ${
                    roomSettingsIconDraft === icon
                      ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                      : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)]'
                  }`}
                >
                  <RoomGlyph icon={icon} />
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="mb-1.5 block text-[11px] text-[var(--text-secondary)]">Banner text</span>
            <input
              maxLength={180}
              value={roomSettingsBannerTextDraft}
              onChange={event => onBannerTextChange(event.target.value)}
              placeholder="Announcement for this room"
              className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)] outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] text-[var(--text-secondary)]">Banner image (HTTPS URL)</span>
            <input
              type="url"
              maxLength={500}
              value={roomSettingsBannerImageDraft}
              onChange={event => onBannerImageChange(event.target.value)}
              placeholder="https://…"
              className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)] outline-none"
            />
          </label>

          {selectedRoom.isStaff && (
            <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">Staff Room members</span>
                <span className="text-[10px] tabular-nums text-[var(--text-muted)]">{roomSettingsMembersDraft.length} selected</span>
              </div>
              <div className="relative mb-2.5">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  value={roomSettingsMemberSearch}
                  onChange={event => onMemberSearchChange(event.target.value)}
                  placeholder="Search users to add…"
                  aria-label="Search users for Staff Room"
                  className="gz-accent-ring h-9 w-full rounded-lg border border-[var(--glass-border-strong)] bg-[var(--surface-primary)] pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                {contacts
                  .filter(
                    contact =>
                      !roomSettingsMemberSearch.trim() ||
                      contact.username.toLowerCase().includes(roomSettingsMemberSearch.trim().toLowerCase())
                  )
                  .map(contact => {
                    const isPrivileged = hasAdminAccess(contact);
                    const checked = roomSettingsMembersDraft.includes(contact.id) || isPrivileged;
                    return (
                      <label
                        key={contact.id}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isPrivileged}
                            onChange={() => onToggleMember(contact.id)}
                            className="accent-[var(--gz-accent-1)]"
                          />
                          <UserAvatar username={contact.username} src={contact.profileImage} gender={contact.gender} size="xxs" />
                          <MemberBadges badges={contact.badges} role={contact.role} size="xs" />
                          <span className="truncate">{contact.username}</span>
                        </span>
                        {isPrivileged && (
                          <span className="shrink-0 text-[9px] uppercase tracking-wider text-[var(--gz-accent-3)]">
                            {contact.role === 'admin' ? 'Owner' : 'Queen'}
                          </span>
                        )}
                      </label>
                    );
                  })}
              </div>
            </div>
          )}

          {!selectedRoom.isDefault && (
            <>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-primary)]">
                <span>
                  <span className="block font-medium">Room chat notifications</span>
                  <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">
                    Ring bell and alert members when new messages arrive here
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={roomSettingsNotificationsDraft}
                  onChange={event => onNotificationsChange(event.target.checked)}
                  className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3 text-xs text-[var(--text-primary)]">
                <span>
                  <span className="block font-medium">Respectful language filter</span>
                  <span className="mt-0.5 block text-[10px] text-[var(--text-secondary)]">
                    Block adult words and abuses (EN / HI / TE) client-side before sending
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={roomSettingsFilterDraft}
                  onChange={event => onFilterChange(event.target.checked)}
                  className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                />
              </label>
            </>
          )}

          {!selectedRoom.isStaff && selectedRoom.visibility === 'private' && (
            <label className="block">
              <span className="mb-1.5 block text-[11px] text-[var(--text-secondary)]">New room password (optional)</span>
              <input
                type="password"
                minLength={4}
                maxLength={72}
                autoComplete="new-password"
                value={roomSettingsPasswordDraft}
                onChange={event => onPasswordChange(event.target.value)}
                placeholder="Leave blank to keep current password"
                className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)] outline-none"
              />
            </label>
          )}

          {roomSettingsError && (
            <p role="alert" className="text-xs text-[var(--danger)]">
              {roomSettingsError}
            </p>
          )}

          <button
            disabled={roomSettingsSaving}
            className="ios-send-btn h-10 w-full rounded-xl text-xs font-semibold disabled:opacity-50"
          >
            {roomSettingsSaving ? 'Saving…' : 'Save room settings'}
          </button>
        </form>
      </section>
    </div>
  );
}
