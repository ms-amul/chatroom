'use client';

import type { FormEvent } from 'react';
import { LoaderCircle, LockKeyhole, X } from 'lucide-react';

interface RoomPasswordModalProps {
  roomPassDraft: string;
  onRoomPassChange: (value: string) => void;
  roomJoinError: string;
  roomJoinLoading: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export default function RoomPasswordModal({
  roomPassDraft,
  onRoomPassChange,
  roomJoinError,
  roomJoinLoading,
  onSubmit,
  onClose,
}: RoomPasswordModalProps) {
  return (
    <div
      className="profile-overlay fixed inset-0 z-50 grid place-items-center p-4"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-password-title"
        className="profile-panel ios-glass-panel w-full max-w-sm rounded-3xl p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LockKeyhole className="h-4 w-4 text-[var(--accent-text)]" />
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[var(--accent-text)]">Private room</p>
              <h2 id="room-password-title" className="text-sm font-semibold text-[var(--text-primary)]">
                Enter room password
              </h2>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--accent-soft)]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <input
            autoFocus
            required
            type="password"
            value={roomPassDraft}
            onChange={event => onRoomPassChange(event.target.value)}
            placeholder="Room password"
            autoComplete="current-password"
            className="gz-accent-ring h-11 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)] outline-none"
          />
          {roomJoinError && (
            <p role="alert" className="text-xs text-[var(--danger)]">
              {roomJoinError}
            </p>
          )}
          <button
            disabled={roomJoinLoading}
            className="ios-send-btn flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold disabled:opacity-50"
          >
            {roomJoinLoading && <LoaderCircle className="h-4 w-4 animate-spin" />}
            Enter room
          </button>
        </form>
      </section>
    </div>
  );
}
