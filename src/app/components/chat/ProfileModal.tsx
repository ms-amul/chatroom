'use client';

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import { Bell, BellOff, Check, Copy, LoaderCircle, MapPin, MessageCircle, Pencil, Volume2, VolumeX, X } from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import MemberBadges from '@/app/components/MemberBadges';
import UserAvatar from '@/app/components/UserAvatar';
import { BADGE_LABELS, MEMBER_BADGES, hasAdminAccess } from '@/lib/badges';
import type { NotificationCategory, NotificationPreferences } from '@/lib/notificationPrefs';
import { formatGenderLabel, type UserGender, type UserStatus } from '@/lib/profile';
import { GENDER_OPTIONS, type ProfileDetails } from './types';

const STATUS_OPTIONS: ReadonlyArray<{
  value: UserStatus;
  label: string;
  dotClass: string;
  bubbleClass: string;
  activeTextClass: string;
}> = [
  {
    value: 'free',
    label: 'Free',
    dotClass: 'bg-emerald-400',
    bubbleClass: 'border-emerald-400/50 bg-emerald-500/20 shadow-[0_0_14px_rgba(52,211,153,0.18)]',
    activeTextClass: 'text-emerald-200',
  },
  {
    value: 'offline',
    label: 'Offline',
    dotClass: 'bg-[#8b867f]',
    bubbleClass: 'border-zinc-400/40 bg-zinc-500/20 shadow-[0_0_12px_rgba(161,161,170,0.14)]',
    activeTextClass: 'text-zinc-200',
  },
  {
    value: 'dnd',
    label: 'DND',
    dotClass: 'bg-rose-500',
    bubbleClass: 'border-rose-400/50 bg-rose-500/20 shadow-[0_0_14px_rgba(244,63,94,0.2)]',
    activeTextClass: 'text-rose-200',
  },
];

const PROFILE_CONFETTI_NET_PIECES = [
  { left: '8%', top: '14%', w: 7, h: 3, color: '#f5b55e', dx: '12px', dy: '-14px', rot: '130deg', dur: '8.5s', delay: '-2.1s', op: 0.46, radius: '999px' },
  { left: '19%', top: '28%', w: 5, h: 5, color: '#fb7185', dx: '-10px', dy: '12px', rot: '-110deg', dur: '10.2s', delay: '-4.8s', op: 0.38, radius: '2px' },
  { left: '14%', top: '68%', w: 8, h: 3, color: '#38bdf8', dx: '14px', dy: '-10px', rot: '150deg', dur: '9.4s', delay: '-1.3s', op: 0.42, radius: '999px' },
  { left: '28%', top: '12%', w: 4, h: 4, color: '#a78bfa', dx: '-12px', dy: '14px', rot: '95deg', dur: '11.4s', delay: '-6.2s', op: 0.44, radius: '999px' },
  { left: '72%', top: '16%', w: 7, h: 3, color: '#fbbf24', dx: '-14px', dy: '12px', rot: '160deg', dur: '9.6s', delay: '-5.1s', op: 0.46, radius: '999px' },
  { left: '84%', top: '24%', w: 5, h: 5, color: '#38bdf8', dx: '11px', dy: '-15px', rot: '-125deg', dur: '10.8s', delay: '-2.7s', op: 0.4, radius: '2px' },
  { left: '89%', top: '58%', w: 8, h: 3, color: '#f472b6', dx: '-13px', dy: '-11px', rot: '145deg', dur: '8.9s', delay: '-7.4s', op: 0.42, radius: '999px' },
  { left: '78%', top: '76%', w: 4, h: 4, color: '#34d399', dx: '9px', dy: '13px', rot: '-95deg', dur: '11.1s', delay: '-4.1s', op: 0.38, radius: '999px' },
  { left: '42%', top: '8%', w: 5, h: 3, color: '#fb7185', dx: '10px', dy: '10px', rot: '115deg', dur: '10.4s', delay: '-5.6s', op: 0.34, radius: '999px' },
  { left: '63%', top: '82%', w: 7, h: 3, color: '#a78bfa', dx: '-11px', dy: '-13px', rot: '135deg', dur: '9.2s', delay: '-1.8s', op: 0.4, radius: '2px' },
] as const;

const ProfileImagePicker = dynamic(() => import('@/app/components/ProfileImagePicker'), {
  loading: () => <div className="h-24 animate-pulse rounded-xl border border-white/[0.06] bg-white/[0.02]" />,
});

interface ProfileModalProps {
  profileTarget: string;
  user: ChatroomUser;
  profileDetails: ProfileDetails | null;
  profileLoading: boolean;
  profileError: string;
  usernameDraft: string;
  onUsernameDraftChange: (value: string) => void;
  profileImageDraft: string;
  onProfileImageDraftChange: (value: string) => void;
  genderDraft: UserGender | '';
  onGenderDraftChange: (updater: (current: UserGender | '') => UserGender | '') => void;
  statusDraft: UserStatus;
  onStatusDraftChange: (value: UserStatus) => void;
  birthDateDraft: string;
  onBirthDateDraftChange: (value: string) => void;
  notifPermission: 'default' | 'granted' | 'denied' | 'unsupported';
  notifPromptNote: string;
  onPushNotificationsClick: () => void;
  notifPrefs: NotificationPreferences;
  onUpdateNotifPref: (category: NotificationCategory, field: 'enabled' | 'sound', value: boolean) => void;
  profileSaving: boolean;
  profileSaved: boolean;
  badgeDraft: string;
  onBadgeDraftChange: (value: string) => void;
  onUpdateMemberBadge: (badge: string, grant: boolean) => void;
  onMessageUser: (details: ProfileDetails) => void;
  onSaveProfile: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export default function ProfileModal({
  profileTarget,
  user,
  profileDetails,
  profileLoading,
  profileError,
  usernameDraft,
  onUsernameDraftChange,
  profileImageDraft,
  onProfileImageDraftChange,
  genderDraft,
  onGenderDraftChange,
  statusDraft,
  onStatusDraftChange,
  birthDateDraft,
  onBirthDateDraftChange,
  notifPermission,
  notifPromptNote,
  onPushNotificationsClick,
  notifPrefs,
  onUpdateNotifPref,
  profileSaving,
  profileSaved,
  badgeDraft,
  onBadgeDraftChange,
  onUpdateMemberBadge,
  onMessageUser,
  onSaveProfile,
  onClose,
}: ProfileModalProps) {
  const isOwn = profileTarget === user.id;
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyLocationField = async (fieldKey: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedField(fieldKey);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedField(null), 1500);
    } catch {
      // Ignore clipboard permission errors.
    }
  };

  return (
    <div
      className="profile-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !profileSaving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        className={`profile-panel max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl sm:max-w-lg sm:rounded-3xl ${
          isOwn ? 'border border-[var(--gz-border)] bg-[var(--gz-surface)] shadow-2xl' : 'ios-glass-panel'
        }`}
      >
        <header
          className={`sticky top-0 z-30 flex items-center justify-between px-5 py-4 sm:px-6 ${
            isOwn ? 'border-b border-[var(--gz-border)] bg-[var(--gz-surface)]' : 'ios-glass-panel-header'
          }`}
        >
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--gz-accent-3)]">Member profile</p>
            <h2 id="profile-title" className="mt-1 text-sm font-semibold text-[#eee9e2]">
              {isOwn ? 'Your profile' : 'About this member'}
            </h2>
          </div>
          <button
            onClick={onClose}
            disabled={profileSaving}
            className="rounded-xl border border-white/[0.08] p-2 text-[#aaa39a] transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-40"
            aria-label="Close profile"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {profileLoading ? (
          <div className="grid min-h-56 place-items-center">
            <LoaderCircle className="h-5 w-5 animate-spin text-[var(--gz-accent-3)]" />
          </div>
        ) : profileError && !profileDetails ? (
          <p role="alert" className="p-6 text-sm text-rose-300">
            {profileError}
          </p>
        ) : (
          profileDetails && (
            <div className="space-y-5 p-5 sm:p-6">
              <div className="profile-confetti-hero relative overflow-hidden rounded-2xl px-4 py-5">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  <div className="profile-confetti-glow" />
                  <div className="profile-confetti-net" />
                  {PROFILE_CONFETTI_NET_PIECES.map((piece, index) => (
                    <span
                      key={index}
                      className="profile-confetti-piece"
                      style={
                        {
                          left: piece.left,
                          top: piece.top,
                          width: `${piece.w}px`,
                          height: `${piece.h}px`,
                          borderRadius: piece.radius,
                          backgroundColor: piece.color,
                          '--pc-dx': piece.dx,
                          '--pc-dy': piece.dy,
                          '--pc-rot': piece.rot,
                          '--pc-dur': piece.dur,
                          '--pc-delay': piece.delay,
                          '--pc-op': piece.op,
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
                <div className="relative z-10 flex flex-col items-center gap-2.5 text-center">
                  <UserAvatar
                    username={isOwn ? usernameDraft || profileDetails.username : profileDetails.username}
                    src={isOwn ? profileImageDraft : profileDetails.profileImage}
                    gender={isOwn ? genderDraft : profileDetails.gender}
                    size="profile"
                    className="shadow-[0_12px_40px_rgba(0,0,0,.22)]"
                  />
                  <h3 className="max-w-full break-all text-xl font-semibold text-[#f0e9df]">{profileDetails.username}</h3>
                  {profileDetails.badges?.length || profileDetails.role === 'admin' ? (
                    <MemberBadges badges={profileDetails.badges} role={profileDetails.role} variant="pill" />
                  ) : null}
                  {!isOwn && (
                    <button
                      type="button"
                      onClick={() => onMessageUser(profileDetails)}
                      className="ios-glass-pill mt-0.5 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium text-[#eee9e2] hover:brightness-105 active:scale-[0.98]"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-[var(--gz-accent-3)]" />
                      <span>Message</span>
                    </button>
                  )}
                </div>
              </div>

              {isOwn ? (
                <form onSubmit={onSaveProfile} className="space-y-4 border-t border-white/[0.07] pt-5">
                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-medium text-[#c5bfb7]">Username</span>
                    <input
                      required
                      minLength={3}
                      maxLength={24}
                      pattern="[A-Za-z0-9_]+"
                      value={usernameDraft}
                      onChange={event => onUsernameDraftChange(event.target.value)}
                      className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#171b20] px-3 text-xs text-[#eee9e2] outline-none focus:border-blue-400/50"
                    />
                  </label>
                  <ProfileImagePicker
                    username={usernameDraft || profileDetails.username}
                    value={profileImageDraft}
                    onChange={onProfileImageDraftChange}
                    showPreview={false}
                  />
                  <div>
                    <span className="mb-1.5 block text-[11px] font-medium text-[#c5bfb7]">Gender</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {GENDER_OPTIONS.map(([value, label]) => {
                        const selected = genderDraft === value || (value === 'trans' && genderDraft === 'other');
                        return (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={selected}
                            data-selected={selected}
                            onClick={() => onGenderDraftChange(current => (current === value ? '' : value))}
                            className={`profile-gender-btn h-9 rounded-xl border text-xs font-medium transition-colors ${
                              selected
                                ? 'border-[var(--gz-accent-1)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                                : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)] hover:bg-[var(--gz-surface-hover)]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <span className="mb-1.5 block text-[11px] font-medium text-[#c5bfb7]">Availability status</span>
                    <div className="profile-status-track relative grid grid-cols-3 rounded-xl border border-white/[0.08] bg-[#171b20] p-1">
                      {(() => {
                        const activeIndex = Math.max(
                          0,
                          STATUS_OPTIONS.findIndex(opt => opt.value === statusDraft)
                        );
                        const activeOption = STATUS_OPTIONS[activeIndex] || STATUS_OPTIONS[0];
                        return (
                          <span
                            aria-hidden="true"
                            data-status={activeOption.value}
                            style={{ transform: `translateX(${activeIndex * 100}%)` }}
                            className={`profile-status-bubble pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg border transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${activeOption.bubbleClass}`}
                          />
                        );
                      })()}
                      {STATUS_OPTIONS.map(option => {
                        const selected = statusDraft === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={selected}
                            data-selected={selected}
                            data-status={option.value}
                            onClick={() => onStatusDraftChange(option.value)}
                            className={`profile-status-btn relative z-[1] flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
                              selected ? option.activeTextClass : 'text-[#9c958c] hover:text-[#d8d1c7]'
                            }`}
                          >
                            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${option.dotClass}`} />
                            <span>{option.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1.5 text-[10px] leading-4 text-[#77736d]">
                      {statusDraft === 'dnd'
                        ? 'DND blocks new direct messages until you message someone first.'
                        : statusDraft === 'offline'
                          ? 'Appear offline to other members in the sidebar.'
                          : 'Visible as online and open to direct messages.'}
                    </p>
                  </div>
                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-medium text-[#c5bfb7]">Date of birth</span>
                    <input
                      type="date"
                      value={birthDateDraft}
                      onChange={event => onBirthDateDraftChange(event.target.value)}
                      max={new Date().toISOString().slice(0, 10)}
                      className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#171b20] px-3 text-xs text-[#eee9e2] outline-none focus:border-blue-400/50"
                    />
                    <span className="mt-1.5 block text-[10px] leading-4 text-[#77736d]">
                      Only the month and day appear on the Lounge birthday wall. Your birth year stays private.
                    </span>
                  </label>
                  <div>
                    <button
                      type="button"
                      onClick={onPushNotificationsClick}
                      className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 text-xs font-medium transition-colors ${
                        notifPermission === 'granted'
                          ? 'push-notif-allowed border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                          : 'push-notif-default border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--foreground)] hover:border-[var(--gz-accent-border)] hover:bg-[var(--gz-accent-soft)]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {notifPermission === 'granted' ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        ) : (
                          <Bell className="h-3.5 w-3.5 shrink-0 text-[var(--gz-accent-3)]" />
                        )}
                        <span>
                          {notifPermission === 'granted'
                            ? 'Push notifications · Allowed'
                            : notifPermission === 'denied'
                              ? 'Push notifications · Blocked (tap to retry)'
                              : 'Enable push notifications'}
                        </span>
                      </span>
                      <span className={`push-notif-meta text-[10px] ${notifPermission === 'granted' ? 'text-emerald-300/80' : 'text-[#9b948b]'}`}>
                        {notifPermission === 'granted' ? 'Active' : 'Prompt'}
                      </span>
                    </button>
                    {notifPromptNote && (
                      <p role="status" className="mt-2 rounded-xl border border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft)] px-3 py-2 text-[10px] leading-4 text-[var(--gz-muted)]">
                        {notifPromptNote}
                      </p>
                    )}
                    <div className="notif-prefs-card mt-3 rounded-xl border border-white/[0.08] bg-[#14181e] p-3">
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8b867f]">
                        Notification categories
                      </p>
                      <div className="space-y-2">
                        {([
                          { key: 'dm', label: 'Direct messages' },
                          { key: 'rooms', label: 'Room chats' },
                          { key: 'mentions', label: '@Mentions' },
                        ] as const).map(item => {
                          const pref = notifPrefs[item.key];
                          return (
                            <div
                              key={item.key}
                              className="notif-prefs-row flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2"
                            >
                              <span className="min-w-0 truncate text-xs font-medium text-[#d3cdc4]">{item.label}</span>
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={pref.enabled && pref.sound}
                                  disabled={!pref.enabled}
                                  onClick={() => onUpdateNotifPref(item.key, 'sound', !pref.sound)}
                                  title={pref.sound ? `Mute ${item.label} sound` : `Unmute ${item.label} sound`}
                                  className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                    pref.enabled && pref.sound
                                      ? 'border-[var(--gz-accent-border)] bg-[var(--gz-accent-soft-2)] text-[var(--gz-accent-3)]'
                                      : 'border-[var(--gz-border)] bg-[var(--gz-surface-2)] text-[var(--gz-muted)]'
                                  }`}
                                >
                                  {pref.enabled && pref.sound ? (
                                    <Volume2 className="h-3 w-3" />
                                  ) : (
                                    <VolumeX className="h-3 w-3" />
                                  )}
                                  <span>Sound</span>
                                </button>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={pref.enabled}
                                  onClick={() => onUpdateNotifPref(item.key, 'enabled', !pref.enabled)}
                                  title={pref.enabled ? `Disable all ${item.label} notifications` : `Enable ${item.label} notifications`}
                                  className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-medium transition-colors ${
                                    pref.enabled
                                      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                                      : 'border-rose-400/30 bg-rose-500/10 text-rose-300'
                                  }`}
                                >
                                  {pref.enabled ? <Bell className="h-3 w-3" /> : <BellOff className="h-3 w-3" />}
                                  <span>{pref.enabled ? 'On' : 'Off'}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  {profileError && (
                    <p role="alert" className="text-xs text-rose-300">
                      {profileError}
                    </p>
                  )}
                  <button
                    disabled={profileSaving || profileSaved}
                    className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold shadow-sm transition-all duration-300 ${
                      profileSaved
                        ? 'scale-[1.01] bg-emerald-500 text-[#052314] shadow-[0_6px_22px_rgba(16,185,129,0.35)]'
                        : 'gz-accent-btn disabled:opacity-65'
                    }`}
                  >
                    {profileSaving ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : profileSaved ? (
                      <Check className="theme-toggle-icon h-4 w-4 stroke-[2.6]" />
                    ) : (
                      <Pencil className="h-3.5 w-3.5" />
                    )}
                    {profileSaving ? 'Saving profile…' : profileSaved ? 'Profile saved' : 'Save profile'}
                  </button>
                </form>
              ) : (
                <div className="space-y-4 border-t border-white/[0.07] pt-5">
                  {hasAdminAccess(user) && (
                    <section className="ios-glass-tile rounded-2xl p-3.5">
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#a69a89]">Member badge · one at a time</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(profileDetails.badges || []).slice(0, 1).map(badge => (
                          <button
                            key={badge}
                            onClick={() => onUpdateMemberBadge(badge, false)}
                            className="flex items-center gap-1 rounded-full hover:opacity-70"
                            title="Remove badge"
                          >
                            <MemberBadges badges={[badge]} variant="pill" />
                            <span className="text-[10px] text-[#8a8176]">×</span>
                          </button>
                        ))}
                        <select
                          aria-label="Set member badge"
                          value={badgeDraft}
                          onChange={event => {
                            const value = event.target.value;
                            onBadgeDraftChange(value);
                            if (value) onUpdateMemberBadge(value, true);
                          }}
                          className="h-6 rounded-full border border-white/[0.09] bg-[#171b20] px-2 text-[9px] text-[#c5bfb7]"
                        >
                          <option value="">Set badge…</option>
                          {MEMBER_BADGES.filter(value => (profileDetails.badges || [])[0] !== value).map(value => (
                            <option key={value} value={value}>
                              {BADGE_LABELS[value]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </section>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="ios-glass-tile rounded-2xl p-3.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--gz-accent-3)]">Identity</p>
                        <span
                          aria-hidden="true"
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                            profileDetails.gender === 'male'
                              ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.7)]'
                              : profileDetails.gender === 'female'
                                ? 'bg-pink-400 shadow-[0_0_8px_rgba(244,114,182,0.7)]'
                                : 'bg-[var(--gz-accent-1)]'
                          }`}
                        />
                      </div>
                      <p className="mt-2 text-sm font-semibold text-[#eef1fb]">
                        {formatGenderLabel(profileDetails.gender)}
                      </p>
                    </div>
                    <div className="ios-glass-tile rounded-2xl p-3.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--gz-accent-3)]">Level / Age</p>
                        <span className="gz-accent-soft rounded-md border px-1.5 py-0.5 text-[9px] font-bold">
                          LVL
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold tabular-nums text-[#eef1fb]">
                        {typeof profileDetails.age === 'number' ? `${profileDetails.age} yrs` : 'Hidden'}
                      </p>
                    </div>
                    <div className="ios-glass-tile rounded-2xl p-3.5">
                      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--gz-accent-3)]">Birthday</p>
                      <p className="mt-2 text-xs font-semibold text-[#eef1fb]">
                        {profileDetails.dateOfBirth
                          ? new Date(profileDetails.dateOfBirth).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
                          : profileDetails.birthday
                            ? new Date('2000-' + profileDetails.birthday + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
                            : 'Not shared'}
                      </p>
                    </div>
                    <div className="ios-glass-tile rounded-2xl p-3.5">
                      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--gz-accent-3)]">Joined</p>
                      <p className="mt-2 text-xs font-semibold text-[#eef1fb]">
                        {profileDetails.createdAt ? new Date(profileDetails.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '—'}
                      </p>
                    </div>
                  </div>
                  {profileDetails.ip !== undefined && (
                    <section className="ios-glass-tile rounded-2xl p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-[var(--gz-accent-3)]" />
                        <h3 className="text-xs font-semibold text-[#eef1fb]">Recent sign-in location</h3>
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-[11px]">
                        {[
                          {
                            key: 'ip',
                            label: 'IP address',
                            value: profileDetails.ip || '',
                            breakAll: true,
                          },
                          {
                            key: 'location',
                            label: 'Location',
                            value: [profileDetails.location?.city, profileDetails.location?.region, profileDetails.location?.country]
                              .filter(Boolean)
                              .join(', '),
                            breakAll: false,
                          },
                          {
                            key: 'organization',
                            label: 'Organization',
                            value: profileDetails.location?.organization || '',
                            breakAll: false,
                          },
                          {
                            key: 'coordinates',
                            label: 'Coordinates',
                            value:
                              profileDetails.location?.latitude && profileDetails.location?.longitude
                                ? profileDetails.location.latitude + ', ' + profileDetails.location.longitude
                                : '',
                            breakAll: false,
                          },
                        ].map(field => (
                          <div key={field.key} className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[9px] uppercase tracking-wider text-[#77736d]">{field.label}</p>
                              <p className={`mt-1 text-[#cfc7bd] ${field.breakAll ? 'break-all' : ''}`}>{field.value || 'Unavailable'}</p>
                            </div>
                            <button
                              type="button"
                              disabled={!field.value}
                              onClick={() => void copyLocationField(field.key, field.value)}
                              aria-label={`Copy ${field.label}`}
                              title={copiedField === field.key ? 'Copied' : `Copy ${field.label}`}
                              className="mt-0.5 shrink-0 rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5 text-[#9b958d] transition-colors hover:border-indigo-400/30 hover:text-sky-300 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              {copiedField === field.key ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        ))}
                      </div>
                      <p className="mt-3 text-[9px] leading-4 text-[#77736d]">
                        Approximate IP geolocation can be inaccurate, especially when using a VPN or mobile network.{' '}
                        {profileDetails.ipLocationConfigured ? '' : 'Set IPINFO_TOKEN to enable enriched city and organization details.'}
                      </p>
                    </section>
                  )}
                </div>
              )}
            </div>
          )
        )}
      </section>
    </div>
  );
}
