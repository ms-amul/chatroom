'use client';

import { Cake, X } from 'lucide-react';
import MemberBadges from '@/app/components/MemberBadges';
import UserAvatar from '@/app/components/UserAvatar';
import type { Contact } from './types';

interface BirthdaysModalProps {
  upcomingBirthdays: Array<{ contact: Contact; next: Date; days: number }>;
  onSelectContact: (contact: Contact) => void;
  onClose: () => void;
}

export default function BirthdaysModal({ upcomingBirthdays, onSelectContact, onClose }: BirthdaysModalProps) {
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
        aria-labelledby="birthday-title"
        className="profile-panel ios-glass-panel max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl sm:max-w-md sm:rounded-3xl"
      >
        <header className="ios-glass-panel-header sticky top-0 z-10 flex items-center justify-between bg-[var(--surface-primary)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Cake className="h-4 w-4 text-[var(--accent-text)]" />
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-[var(--accent-text)]">Community</p>
              <h2 id="birthday-title" className="text-sm font-semibold text-[var(--text-primary)]">
                Member birthdays
              </h2>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--accent-soft)]" aria-label="Close birthdays">
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="divide-y divide-[var(--glass-border)] p-3">
          {upcomingBirthdays.length ? (
            upcomingBirthdays.map(({ contact, next, days }) => (
              <button
                key={contact.id}
                onClick={() => {
                  onClose();
                  onSelectContact(contact);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left hover:bg-[var(--accent-soft)]"
              >
                <UserAvatar username={contact.username} src={contact.profileImage} gender={contact.gender} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1">
                    <MemberBadges badges={contact.badges} role={contact.role} />
                    <span className="truncate text-xs font-medium text-[var(--text-primary)]">{contact.username}</span>
                  </span>
                  <span className="mt-1 block text-[10px] text-[var(--text-secondary)]">
                    {days === 0 ? 'Birthday today · Send a message' : days === 1 ? 'Birthday tomorrow' : `Birthday in ${days} days`}
                  </span>
                </span>
                <time className="text-[11px] font-medium text-[var(--accent-text)]">
                  {next.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </time>
              </button>
            ))
          ) : (
            <p className="p-6 text-center text-xs text-[var(--text-secondary)]">No members have shared a birthday yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
