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
      className="profile-overlay fixed inset-0 z-50 grid place-items-center bg-black/75 p-4"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-password-title"
        className="profile-panel w-full max-w-sm rounded-3xl border border-white/[.09] bg-[#101317] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LockKeyhole className="h-4 w-4 text-[var(--gz-accent-3)]" />
            <div>
              <p className="text-[9px] uppercase tracking-[.16em] text-[var(--gz-accent-3)]">Private room</p>
              <h2 id="room-password-title" className="text-sm font-semibold">
                Enter room password
              </h2>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close">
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
            className="h-11 w-full rounded-xl border border-white/[.08] bg-[#171b20] px-3 text-sm outline-none focus:border-blue-400/50"
          />
          {roomJoinError && (
            <p role="alert" className="text-xs text-rose-300">
              {roomJoinError}
            </p>
          )}
          <button
            disabled={roomJoinLoading}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 text-xs font-semibold text-[#28180d] disabled:opacity-50"
          >
            {roomJoinLoading && <LoaderCircle className="h-4 w-4 animate-spin" />}
            Enter room
          </button>
        </form>
      </section>
    </div>
  );
}
