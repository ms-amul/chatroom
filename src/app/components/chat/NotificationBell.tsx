'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { Bell, X } from 'lucide-react';
import MemberBadges from '@/app/components/MemberBadges';
import UserAvatar from '@/app/components/UserAvatar';
import { RoomGlyph, type ChatRoomInfo, type Contact, type RoomNotificationSummary } from './types';

interface NotificationBellProps {
  unreadTotal: number;
  unreadContacts: Contact[];
  unreadRooms: Array<{ room: ChatRoomInfo; summary: RoomNotificationSummary }>;
  contacts: Contact[];
  embedded?: boolean;
  hasHeader?: boolean;
  notifOpen: boolean;
  notifContainerRef: RefObject<HTMLDivElement | null>;
  onlineIds: Set<string>;
  onToggleNotif: () => void;
  onCloseNotif: () => void;
  onOpenConversation: (contact: Contact) => void;
  onOpenRoom: (room: ChatRoomInfo) => void;
  onClearAll: () => void;
}

export default function NotificationBell({
  unreadTotal,
  unreadContacts,
  unreadRooms,
  contacts,
  embedded = false,
  hasHeader = false,
  notifOpen,
  notifContainerRef,
  onlineIds,
  onToggleNotif,
  onCloseNotif,
  onOpenConversation,
  onOpenRoom,
  onClearAll,
}: NotificationBellProps) {
  const roomUnreadTotal = unreadRooms.reduce((sum, item) => sum + item.summary.unreadCount, 0);
  const totalCount = unreadTotal + roomUnreadTotal;
  const [wobbling, setWobbling] = useState(false);
  const prevCountRef = useRef(0);

  useEffect(() => {
    if (totalCount > prevCountRef.current) {
      setWobbling(true);
      const timer = window.setTimeout(() => setWobbling(false), 720);
      prevCountRef.current = totalCount;
      return () => window.clearTimeout(timer);
    }
    prevCountRef.current = totalCount;
  }, [totalCount]);

  if (totalCount <= 0) return null;

  const contactById = new Map(contacts.map(contact => [contact.id, contact]));

  return (
    <div
      ref={notifContainerRef}
      className={embedded ? 'relative' : `absolute right-3 z-30 sm:right-5 ${hasHeader ? 'top-[68px]' : 'top-4'}`}
    >
      <button
        type="button"
        onClick={onToggleNotif}
        aria-expanded={notifOpen}
        aria-label={`${totalCount} unread notification${totalCount === 1 ? '' : 's'}`}
        title="Unread notifications"
        className={
          embedded
            ? 'flex h-8 items-center gap-1.5 rounded-full px-2 text-xs text-[var(--gz-muted)] transition-colors hover:bg-[var(--gz-accent-soft)] hover:text-[var(--gz-accent-3)]'
            : 'notification-pill flex items-center gap-2 rounded-full border border-[var(--gz-accent-border)] py-1.5 pl-2.5 pr-1.5 text-xs shadow-[0_8px_20px_rgba(0,0,0,0.32)] transition-colors'
        }
      >
        <span className={`relative flex items-center justify-center text-[var(--gz-accent-3)] ${wobbling ? 'notif-jelly-wobble' : ''}`}>
          <Bell className="h-3.5 w-3.5" />
          <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
        </span>
        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold tabular-nums text-white shadow-sm">
          {totalCount}
        </span>
      </button>

      {notifOpen && (
        <div
          role="dialog"
          aria-label="Unread notifications"
          className={`notification-popover ios-glass-popover absolute right-0 z-40 w-[min(88vw,320px)] overflow-hidden rounded-2xl p-1.5 ${
            embedded ? 'top-11' : 'mt-2'
          }`}
        >
          <div className="flex items-center justify-between px-2.5 py-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--gz-accent-3)]">
              Notifications · {totalCount}
            </span>
            <button
              type="button"
              onClick={onCloseNotif}
              aria-label="Close notifications"
              className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="max-h-80 space-y-1.5 overflow-y-auto px-0.5">
            {unreadRooms.length > 0 && (
              <div className="space-y-1">
                {unreadContacts.length > 0 && (
                  <p className="px-2 pt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">Rooms</p>
                )}
                {unreadRooms.map(({ room, summary }) => {
                  const shownSenders = summary.senders.slice(0, 4);
                  const extraSenders = Math.max(0, summary.senders.length - shownSenders.length);
                  return (
                    <button
                      key={`room:${room.id}`}
                      type="button"
                      onClick={() => {
                        onCloseNotif();
                        onOpenRoom(room);
                      }}
                      className="flex w-full flex-col gap-1.5 rounded-xl border border-[var(--gz-border)] bg-[var(--gz-surface-2)] px-2.5 py-2 text-left transition-colors hover:border-[var(--gz-accent-border)] hover:bg-[var(--gz-accent-soft)]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="gz-accent-soft grid h-7 w-7 shrink-0 place-items-center rounded-lg border">
                          <RoomGlyph icon={room.icon} className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold text-[var(--text-primary)]">#{room.name}</span>
                          <span className="block truncate text-[10px] text-[var(--text-secondary)]">
                            {room.visibility === 'private' ? 'Private room' : 'Public room'} · {summary.senders.length}{' '}
                            {summary.senders.length === 1 ? 'member' : 'members'}
                          </span>
                        </span>
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold tabular-nums text-white">
                          {summary.unreadCount}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 pl-0.5">
                        <div className="flex shrink-0 items-center -space-x-1.5">
                          {shownSenders.map(sender => {
                            const contact = contactById.get(sender.userId);
                            return (
                              <span key={sender.userId} className="rounded-full ring-2 ring-[var(--surface-primary)]">
                                <UserAvatar
                                  username={sender.username}
                                  src={contact?.profileImage}
                                  gender={contact?.gender}
                                  size="xxs"
                                />
                              </span>
                            );
                          })}
                          {extraSenders > 0 && (
                            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--surface-elevated)] px-1 text-[8px] font-semibold text-[var(--text-primary)] ring-2 ring-[var(--surface-primary)]">
                              +{extraSenders}
                            </span>
                          )}
                        </div>
                        <p className="min-w-0 flex-1 truncate text-[10px] text-[var(--text-secondary)]">
                          <span className="font-semibold text-[var(--gz-accent-3)]">{summary.latestSenderUsername}:</span>{' '}
                          {summary.latestText}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {unreadContacts.length > 0 && (
              <div className="space-y-1">
                {unreadRooms.length > 0 && (
                  <p className="px-2 pt-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Personal messages
                  </p>
                )}
                {unreadContacts.map(sender => (
                  <button
                    key={sender.id}
                    type="button"
                    onClick={() => {
                      onCloseNotif();
                      onOpenConversation(sender);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--gz-accent-soft)]"
                  >
                    <span className="relative inline-flex shrink-0">
                      <UserAvatar username={sender.username} src={sender.profileImage} gender={sender.gender} size="sm" />
                      <span
                        className={
                          'absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface-primary)] ' +
                          (onlineIds.has(sender.id) ? 'bg-emerald-400' : 'bg-[var(--text-muted)]')
                        }
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1">
                        <MemberBadges badges={sender.badges} role={sender.role} />
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">{sender.username}</span>
                      </span>
                      {sender.lastMessage && <span className="mt-0.5 block truncate text-[10px] text-[var(--text-secondary)]">{sender.lastMessage}</span>}
                    </span>
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold tabular-nums text-white">
                      {sender.unreadCount}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="mt-1.5 border-t border-[var(--gz-border)] pt-1.5">
            <button
              type="button"
              onClick={onClearAll}
              className="notification-clear-btn flex h-8 w-full items-center justify-center rounded-xl border border-[var(--gz-border)] text-[11px] font-semibold text-[var(--gz-accent-3)] transition-colors"
            >
              Clear all
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
