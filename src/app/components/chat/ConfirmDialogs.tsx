'use client';

import { LoaderCircle, LogOut, Shield, Trash2, X } from 'lucide-react';
import type { Contact } from './types';

export function LogoutConfirmModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div
      className="profile-overlay fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="logout-title"
        aria-describedby="logout-description"
        className="profile-panel w-full max-w-sm rounded-2xl border border-white/[.1] bg-[#101317] p-5 shadow-2xl"
      >
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-rose-300/15 bg-rose-300/[.07] text-rose-200">
          <LogOut className="h-4 w-4" />
        </div>
        <h2 id="logout-title" className="text-base font-semibold">
          Sign out of Goszip?
        </h2>
        <p id="logout-description" className="mt-2 text-xs leading-5 text-[#9a948b]">
          You can sign back in whenever you’re ready.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-white/[.1] px-3.5 py-2 text-xs font-medium text-[#c8c1b8] transition-colors hover:bg-white/[.05]"
          >
            Stay signed in
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-rose-400/90 px-3.5 py-2 text-xs font-semibold text-[#261311] transition-colors hover:bg-rose-300"
          >
            Sign out
          </button>
        </div>
      </section>
    </div>
  );
}

export function StaffAccessModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="profile-overlay fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="staff-access-title"
        className="profile-panel w-full max-w-sm rounded-3xl border border-white/[.09] bg-[#101317] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/20 bg-amber-300/[.08] text-[#efa64b]">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-[.16em] text-[#a58d72]">Restricted room</p>
              <h2 id="staff-access-title" className="text-sm font-semibold text-[#eee9e2]">
                Staff Room
              </h2>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-[#aaa39a] hover:bg-white/[.05]" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs leading-5 text-[#9a948b]">Contact an admin for access to join the Staff Room.</p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 px-4 py-2 text-xs font-semibold text-[#28180d]"
          >
            Got it
          </button>
        </div>
      </section>
    </div>
  );
}

export function DeleteChatModal({
  target,
  deletingChat,
  onConfirm,
  onCancel,
}: {
  target: Contact;
  deletingChat: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="profile-overlay fixed inset-0 z-[80] grid place-items-center bg-black/65 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !deletingChat) onCancel();
      }}
    >
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-chat-title"
        aria-describedby="delete-chat-description"
        className="profile-panel w-full max-w-sm rounded-2xl border border-white/[.1] bg-[#101317] p-5 shadow-2xl"
      >
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-rose-300/15 bg-rose-300/[.07] text-rose-200">
          <Trash2 className="h-4 w-4" />
        </div>
        <h2 id="delete-chat-title" className="text-base font-semibold">
          Delete chat with {target.username}?
        </h2>
        <p id="delete-chat-description" className="mt-2 text-xs leading-5 text-[#9a948b]">
          This will permanently delete every message in this conversation for both of you. This cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={deletingChat}
            onClick={onCancel}
            className="rounded-lg border border-white/[.1] px-3.5 py-2 text-xs font-medium text-[#c8c1b8] transition-colors hover:bg-white/[.05] disabled:opacity-45"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deletingChat}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-400/90 px-3.5 py-2 text-xs font-semibold text-[#261311] transition-colors hover:bg-rose-300 disabled:opacity-60"
          >
            {deletingChat && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
            {deletingChat ? 'Deleting…' : 'Delete chat'}
          </button>
        </div>
      </section>
    </div>
  );
}
