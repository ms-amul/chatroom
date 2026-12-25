'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import {
  Bell,
  BellOff,
  Cake,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ChatroomUser } from '@/app/components/AuthPanel';
import MemberBadges from '@/app/components/MemberBadges';
import { usePwa } from '@/app/components/PwaProvider';
import SmartImage from '@/app/components/SmartImage';
import UserAvatar from '@/app/components/UserAvatar';
import { BADGE_LABELS, MEMBER_BADGES, canUseAutoReply, canViewIpInfo, hasAdminAccess, type MemberBadge } from '@/lib/badges';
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
    dotClass: 'bg-[var(--success)]',
    bubbleClass: 'border-[var(--success)]/45 bg-[var(--success)]/16 shadow-[0_0_12px_rgba(35,139,100,0.16)]',
    activeTextClass: 'text-[var(--success)] font-semibold',
  },
  {
    value: 'offline',
    label: 'Offline',
    dotClass: 'bg-[var(--text-muted)]',
    bubbleClass: 'border-[var(--glass-border-strong)] bg-[var(--surface-primary)] shadow-sm',
    activeTextClass: 'text-[var(--text-primary)] font-semibold',
  },
  {
    value: 'dnd',
    label: 'DND',
    dotClass: 'bg-[var(--danger)]',
    bubbleClass: 'border-[var(--danger)]/45 bg-[var(--danger)]/16 shadow-[0_0_12px_rgba(217,83,79,0.18)]',
    activeTextClass: 'text-[var(--danger)] font-semibold',
  },
];

const ProfileImagePicker = dynamic(() => import('@/app/components/ProfileImagePicker'), {
  loading: () => <div className="h-20 animate-pulse profile-detail-tile rounded-md border border-[var(--glass-border)] bg-[var(--surface-primary)]" />,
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
  onImpersonateBot: (liveBotId: string) => void;
  impersonatingBot: boolean;
  onSaveProfile: (event: FormEvent<HTMLFormElement>) => void;
  onAutoReplyChange: (enabled: boolean) => void;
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
  onImpersonateBot,
  impersonatingBot,
  onSaveProfile,
  onAutoReplyChange,
  onClose,
}: ProfileModalProps) {
  const isOwn = profileTarget === user.id;
  const { isInstalled, platform, installing, promptInstall, clearOfflineData } = usePwa();
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [uninstallGuideOpen, setUninstallGuideOpen] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [heroImageFailedSrc, setHeroImageFailedSrc] = useState<string | null>(null);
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

  const displayStatus = isOwn ? statusDraft : profileDetails?.status || 'free';
  const currentStatusMeta = STATUS_OPTIONS.find(opt => opt.value === displayStatus) || STATUS_OPTIONS[0];

  return (
    <div
      className="profile-overlay fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !profileSaving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        className="profile-panel ios-glass-panel relative flex max-h-[94dvh] w-full max-w-[100vw] min-w-0 flex-col overflow-hidden rounded-t-2xl sm:max-w-3xl sm:rounded-2xl"
      >
        <header className="profile-modal-header absolute inset-x-0 top-0 z-10 flex items-center justify-between px-3.5 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <UserAvatar
              username={isOwn ? usernameDraft || profileDetails?.username || user.username : profileDetails?.username || 'Member'}
              src={isOwn ? profileImageDraft : profileDetails?.profileImage}
              gender={isOwn ? genderDraft : profileDetails?.gender}
              size="sm"
              shape="squircle"
              className="rounded-md"
            />
            <div>
              <p className="text-[9px] font-semibold text-white/70">
                {isOwn ? 'Account & Preferences' : 'Member Profile'}
              </p>
              <h2 id="profile-title" className="text-sm font-semibold text-white">
                {isOwn ? 'Edit your profile' : profileDetails?.username || 'Member'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={profileSaving}
            className="rounded-md border border-white/25 bg-black/25 p-2 text-white transition-colors hover:bg-black/45 disabled:opacity-40"
            aria-label="Close profile"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 w-full min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
          {profileLoading ? (
            <div className="grid min-h-56 place-items-center">
              <LoaderCircle className="h-5 w-5 animate-spin text-[var(--accent-text)]" />
            </div>
          ) : profileError && !profileDetails ? (
            <p role="alert" className="p-4 text-sm text-[var(--danger)]">
              {profileError}
            </p>
          ) : (
            profileDetails && (
              <div className="relative w-full min-w-0 overflow-x-clip">
                {(() => {
                  const heroUsername = isOwn ? usernameDraft || profileDetails.username : profileDetails.username;
                  const heroSrc = isOwn ? profileImageDraft : profileDetails.profileImage;
                  const heroFailed = Boolean(heroSrc && heroImageFailedSrc === heroSrc);
                  return (
                    <div className="profile-hero-backdrop">
                      {heroSrc && !heroFailed ? (
                        <SmartImage
                          src={heroSrc}
                          alt={`${heroUsername} profile`}
                          width={1200}
                          height={1600}
                          sizes="(max-width: 768px) 100vw, 768px"
                          quality={75}
                          priority
                          onError={() => setHeroImageFailedSrc(heroSrc ?? null)}
                          referrerPolicy="no-referrer"
                          className="profile-hero-img block h-auto max-h-[50dvh] min-h-[260px] w-full object-cover object-center sm:max-h-[52dvh] sm:min-h-[300px]"
                        />
                      ) : (
                        <div className="profile-hero-fallback grid min-h-[260px] w-full place-items-center text-[clamp(4.5rem,16vw,8rem)] font-bold uppercase text-[var(--text-primary)] sm:min-h-[300px]">
                          <span>{heroUsername.slice(0, 1)}</span>
                        </div>
                      )}
                      <div className="profile-cover-shade" />
                    </div>
                  );
                })()}

                <div className="profile-immersive-sheet">
                  <div className="profile-cover-content">
                    <div className="min-w-0 flex-1">
                      <h3 className="max-w-full break-words text-xl font-semibold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)] sm:text-2xl">
                        {isOwn ? usernameDraft || profileDetails.username : profileDetails.username}
                      </h3>
                      <div className="profile-cover-meta mt-1.5 flex max-w-full flex-wrap items-center gap-1.5">
                        {profileDetails.badges?.length || profileDetails.role === 'admin' ? (
                          <MemberBadges badges={profileDetails.badges} role={profileDetails.role} size="xs" />
                        ) : null}
                        <span className="profile-cover-role">
                          {profileDetails.role === 'admin'
                            ? 'Owner'
                            : profileDetails.badges?.[0] &&
                                BADGE_LABELS[profileDetails.badges[0] as MemberBadge]
                              ? BADGE_LABELS[profileDetails.badges[0] as MemberBadge]
                              : 'Member'}
                        </span>
                        {typeof profileDetails.age === 'number' && (
                          <span className="profile-age-chip">
                            <Sparkles className="h-2.5 w-2.5" />
                            {profileDetails.age} years
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="profile-cover-actions">
                      {isOwn ? (
                        <span title={currentStatusMeta.label} className="profile-cover-status">
                          <span className={`h-1.5 w-1.5 rounded-full ${currentStatusMeta.dotClass}`} />
                          {currentStatusMeta.label}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onMessageUser(profileDetails)}
                          className="profile-cover-message ios-send-btn inline-flex min-h-8 items-center justify-center gap-1.5 whitespace-nowrap px-2.5 py-1 text-[10px] font-semibold shadow-sm"
                        >
                          <span title={currentStatusMeta.label} className="profile-cover-message-status">
                            <span className={`h-1.5 w-1.5 rounded-full ${currentStatusMeta.dotClass}`} />
                            {currentStatusMeta.label}
                          </span>
                          <span aria-hidden="true" className="profile-cover-message-divider" />
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Message</span>
                        </button>
                      )}
                      {!isOwn && hasAdminAccess(user) && profileDetails.isLiveBot && profileDetails.liveBotId && (
                        <button
                          type="button"
                          onClick={() => {
                            const liveBotId = profileDetails.liveBotId;
                            if (liveBotId) onImpersonateBot(liveBotId);
                          }}
                          disabled={impersonatingBot}
                          className="inline-flex min-h-8 items-center justify-center gap-1 rounded-md border border-white/25 bg-black/35 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md disabled:opacity-60"
                        >
                          {impersonatingBot ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ExternalLink className="h-3.5 w-3.5" />}
                          <span>{impersonatingBot ? 'Opening…' : 'Impersonate'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {profileError && !profileLoading && (
                    <p role="alert" className="mx-3.5 mb-2 rounded-md border border-white/20 bg-[rgb(120_20_34/88%)] px-3 py-1.5 text-[11px] text-white sm:mx-5">
                      {profileError}
                    </p>
                  )}

                  <div className="profile-detail-stack min-w-0 space-y-4 overflow-x-hidden px-3.5 pb-5 sm:px-5">
                {isOwn && canUseAutoReply(user) && (
                  <label className="flex items-center justify-between gap-4 profile-detail-card rounded-md border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3.5">
                    <span>
                      <span className="block text-xs font-semibold text-[var(--text-primary)]">Auto reply</span>
                      <span className="mt-0.5 block text-[10px] text-[var(--text-muted)]">Reply automatically to direct messages</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(profileDetails.autoReplyEnabled)}
                      onChange={event => {
                        const enabled = event.currentTarget.checked;
                        onAutoReplyChange(enabled);
                      }}
                      className="h-4 w-4 accent-[var(--accent)]"
                      aria-label="Enable automatic replies"
                    />
                  </label>
                )}

                {isOwn ? (
                  <form onSubmit={onSaveProfile} className="grid min-w-0 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
                    {/* Section 1: Identity & Presence */}
                    <section className="space-y-3.5 profile-detail-card rounded-md border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3.5 sm:row-span-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-text)]">
                          Identity &amp; Presence
                        </p>
                        <span className="text-[9px] text-[var(--text-muted)]">Visible to members</span>
                      </div>

                      <div>
                        <span className="mb-1.5 block text-[11px] font-medium text-[var(--text-secondary)]">Availability status</span>
                        <div className="profile-status-track relative grid grid-cols-3 rounded-md border border-[var(--glass-border-strong)] p-1">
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
                                className={`profile-status-bubble pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-md border transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${activeOption.bubbleClass}`}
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
                                className={`profile-status-btn relative z-[1] flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors ${
                                  selected ? option.activeTextClass : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${option.dotClass}`} />
                                <span>{option.label}</span>
                              </button>
                            );
                          })}
                        </div>
                        <p className="mt-1.5 text-[10px] leading-4 text-[var(--text-muted)]">
                          {statusDraft === 'dnd'
                            ? 'DND blocks new DM requests until you initiate first.'
                            : statusDraft === 'offline'
                              ? 'Appear offline to other members in the sidebar.'
                              : 'Visible as online and open to direct messages.'}
                        </p>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1.5 block text-[11px] font-medium text-[var(--text-secondary)]">Username</span>
                          <input
                            required
                            minLength={3}
                            maxLength={24}
                            pattern="[A-Za-z0-9_]+"
                            value={usernameDraft}
                            onChange={event => onUsernameDraftChange(event.target.value)}
                            className="gz-accent-ring h-9 w-full rounded-md border border-[var(--glass-border-strong)] bg-[var(--surface-primary)] px-3 text-base text-[var(--text-primary)] outline-none sm:text-xs"
                          />
                        </label>
                        <div>
                          <span className="mb-1.5 block text-[11px] font-medium text-[var(--text-secondary)]">Gender ring</span>
                          <div className="grid grid-cols-3 gap-1">
                            {GENDER_OPTIONS.map(([value, label]) => {
                              const selected = genderDraft === value || (value === 'trans' && genderDraft === 'other');
                              return (
                                <button
                                  key={value}
                                  type="button"
                                  aria-pressed={selected}
                                  data-selected={selected}
                                  onClick={() => onGenderDraftChange(current => (current === value ? '' : value))}
                                  className={`profile-gender-btn h-9 rounded-md border text-[11px] font-medium transition-colors ${
                                    selected
                                      ? 'border-[var(--accent)] bg-[var(--accent-soft-2)] text-[var(--accent-text)]'
                                      : 'border-[var(--glass-border)] bg-[var(--surface-primary)] text-[var(--text-secondary)] hover:border-[var(--accent-border)]'
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <ProfileImagePicker
                        username={usernameDraft || profileDetails.username}
                        value={profileImageDraft}
                        onChange={onProfileImageDraftChange}
                        showPreview={false}
                      />
                    </section>

                    {/* Section 2: Birthday & Lounge Wall */}
                    <section className="profile-detail-card rounded-md border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3.5">
                      <div className="mb-2 flex items-center gap-1.5">
                        <Cake className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-text)]">
                          Birthday &amp; Privacy
                        </p>
                      </div>
                      <label className="block">
                        <input
                          type="date"
                          value={birthDateDraft}
                          onChange={event => onBirthDateDraftChange(event.target.value)}
                          max={new Date().toISOString().slice(0, 10)}
                          className="gz-accent-ring h-9 w-full rounded-md border border-[var(--glass-border-strong)] bg-[var(--surface-primary)] px-3 text-base text-[var(--text-primary)] outline-none sm:text-xs"
                        />
                        <span className="mt-1.5 block text-[10px] leading-4 text-[var(--text-muted)]">
                          Only month and day show on the Lounge birthday wall. Your birth year stays private.
                        </span>
                      </label>
                    </section>

                    {/* Section 3: Push & Sound Alerts */}
                    <section className="space-y-2.5 profile-detail-card rounded-md border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-text)]">
                          Notifications &amp; Sounds
                        </p>
                        <span className="text-[10px] text-[var(--text-muted)]">Per category</span>
                      </div>

                      <button
                        type="button"
                        onClick={onPushNotificationsClick}
                        className={`flex h-9 w-full items-center justify-between gap-2 rounded-md border px-3 text-xs font-medium transition-colors ${
                          notifPermission === 'granted'
                            ? 'push-notif-allowed'
                            : 'push-notif-default border-[var(--glass-border)] bg-[var(--surface-primary)] text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {notifPermission === 'granted' ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                          ) : (
                            <Bell className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
                          )}
                          <span className="truncate">
                            {notifPermission === 'granted'
                              ? 'Device push · Allowed'
                              : notifPermission === 'denied'
                                ? 'Device push · Blocked (tap to retry)'
                                : 'Enable device push alerts'}
                          </span>
                        </span>
                        <span
                          className={`push-notif-meta shrink-0 text-[10px] font-semibold ${
                            notifPermission === 'granted' ? 'text-[var(--success)]' : 'text-[var(--accent-text)]'
                          }`}
                        >
                          {notifPermission === 'granted' ? 'Active' : 'Enable'}
                        </span>
                      </button>

                      {notifPromptNote && (
                        <p role="status" className="rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-[10px] leading-4 text-[var(--text-secondary)]">
                          {notifPromptNote}
                        </p>
                      )}

                      <div className="space-y-1.5">
                        {([
                          { key: 'dm', label: 'Direct messages' },
                          { key: 'rooms', label: 'Room chats' },
                          { key: 'mentions', label: '@Mentions' },
                        ] as const).map(item => {
                          const pref = notifPrefs[item.key];
                          return (
                            <div
                              key={item.key}
                              className="notif-prefs-row flex min-w-0 flex-wrap items-center justify-between gap-1.5 profile-detail-tile rounded-md border border-[var(--glass-border)] bg-[var(--surface-primary)] px-2.5 py-1.5"
                            >
                              <span className="min-w-0 truncate text-xs font-medium text-[var(--text-primary)]">{item.label}</span>
                              <div className="flex max-w-full shrink-0 flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={pref.enabled && pref.sound}
                                  disabled={!pref.enabled}
                                  onClick={() => onUpdateNotifPref(item.key, 'sound', !pref.sound)}
                                  title={pref.sound ? `Mute ${item.label} sound` : `Unmute ${item.label} sound`}
                                  className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[10px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                    pref.enabled && pref.sound
                                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft-2)] text-[var(--accent-text)]'
                                      : 'border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-muted)]'
                                  }`}
                                >
                                  {pref.enabled && pref.sound ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                                  <span>Sound</span>
                                </button>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={pref.enabled}
                                  onClick={() => onUpdateNotifPref(item.key, 'enabled', !pref.enabled)}
                                  title={pref.enabled ? `Disable all ${item.label} notifications` : `Enable ${item.label} notifications`}
                                  className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[10px] font-medium transition-colors ${
                                    pref.enabled
                                      ? 'border-[var(--success)]/40 bg-[var(--success)]/12 text-[var(--success)]'
                                      : 'border-[var(--danger)]/35 bg-[var(--danger)]/10 text-[var(--danger)]'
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
                    </section>

                    {profileError && (
                      <p role="alert" className="rounded-md border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)] sm:col-span-2">
                        {profileError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={profileSaving || profileSaved}
                      className={`flex h-10 w-full items-center justify-center gap-2 rounded-md text-xs font-semibold shadow-sm transition-all duration-300 sm:col-span-2 ${
                        profileSaved
                          ? 'scale-[1.01] bg-[var(--success)] text-white shadow-[0_6px_22px_rgba(35,139,100,0.35)]'
                          : 'ios-send-btn disabled:opacity-65'
                      }`}
                    >
                      {profileSaving ? (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                      ) : profileSaved ? (
                        <Check className="theme-toggle-icon h-4 w-4 stroke-[2.6]" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {profileSaving ? 'Saving changes…' : profileSaved ? 'Profile saved' : 'Save profile'}
                    </button>

                    {/* Install / Uninstall App */}
                    <section className="space-y-2.5 profile-detail-card rounded-md border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3 sm:col-span-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[var(--glass-border-strong)] bg-[var(--surface-primary)] text-[var(--accent-text)]">
                            <Smartphone className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-semibold leading-tight text-[var(--text-primary)]">
                              GosZip App
                            </p>
                            <p className="mt-0.5 truncate text-[11px] leading-tight text-[var(--text-muted)]">
                              {isInstalled ? 'Installed on this device' : 'Fast standalone desktop & mobile access'}
                            </p>
                          </div>
                        </div>

                        {isInstalled ? (
                          <button
                            type="button"
                            onClick={() => {
                              setInstallGuideOpen(false);
                              setUninstallGuideOpen(open => !open);
                            }}
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-2.5 text-[11px] font-semibold text-[var(--danger)] transition-colors hover:bg-[var(--danger)]/18"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Uninstall</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={installing}
                            onClick={async () => {
                              setUninstallGuideOpen(false);
                              const result = await promptInstall();
                              if (result === 'ios' || result === 'unavailable') {
                                setInstallGuideOpen(true);
                              } else {
                                setInstallGuideOpen(false);
                              }
                            }}
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-[var(--cta-bg)] px-3 text-[11px] font-semibold text-[var(--cta-text)] transition-opacity hover:opacity-90 disabled:opacity-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{installing ? 'Installing…' : 'Install'}</span>
                          </button>
                        )}
                      </div>

                      {!isInstalled && installGuideOpen && (
                        <div className="flex items-start justify-between gap-2 profile-detail-tile rounded-md border border-[var(--glass-border)] bg-[var(--surface-primary)] px-3 py-2 text-[11px] leading-4 text-[var(--text-secondary)]">
                          <p className="min-w-0">
                            {platform === 'ios'
                              ? 'In Safari, tap Share and choose "Add to Home Screen".'
                              : platform === 'android'
                                ? 'In Chrome, open ⋮ and select "Install app".'
                                : 'In Chrome or Edge, click the Install icon in the address bar.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => setInstallGuideOpen(false)}
                            className="shrink-0 text-[10px] font-semibold text-[var(--accent-text)] hover:underline"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}

                      {isInstalled && uninstallGuideOpen && (
                        <div className="space-y-2 rounded-md border border-[var(--danger)]/25 bg-[var(--surface-primary)] px-3 py-2 text-[11px] leading-4 text-[var(--text-secondary)]">
                          <p>
                            {platform === 'android'
                              ? 'Press and hold the GosZip app icon on your home screen → Uninstall.'
                              : platform === 'ios'
                                ? 'Press and hold GosZip on your Home Screen → Delete Bookmark.'
                                : 'Open ⋮ in the GosZip app title bar → "Uninstall GosZip…".'}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const cleared = await clearOfflineData();
                                if (cleared) setCacheCleared(true);
                              }}
                              className="inline-flex h-7 items-center gap-1 profile-detail-card rounded-md border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-[10px] font-semibold text-[var(--text-primary)] hover:border-[var(--danger)]/40 hover:text-[var(--danger)]"
                            >
                              {cacheCleared ? <Check className="h-3 w-3 text-[var(--success)]" /> : <Trash2 className="h-3 w-3" />}
                              <span>{cacheCleared ? 'Cache cleared' : 'Clear app cache'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setUninstallGuideOpen(false)}
                              className="text-[10px] font-semibold text-[var(--accent-text)] hover:underline"
                            >
                              Close
                            </button>
                          </div>
                        </div>
                      )}
                    </section>
                  </form>
                ) : (
                  <div className="space-y-3.5">
                    {hasAdminAccess(user) && (
                      <section className="profile-detail-card rounded-md border border-[var(--accent-border)] bg-[var(--surface-secondary)] p-3.5">
                        <div className="mb-2 flex items-center gap-1.5">
                          <Shield className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                            Member badge · one at a time
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(profileDetails.badges || []).slice(0, 1).map(badge => (
                            <button
                              key={badge}
                              type="button"
                              onClick={() => onUpdateMemberBadge(badge, false)}
                              className="flex items-center gap-1 rounded-md hover:opacity-70"
                              title="Remove badge"
                            >
                              <MemberBadges badges={[badge]} variant="pill" />
                              <span className="text-[10px] text-[var(--text-muted)]">×</span>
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
                            className="gz-accent-ring h-8 min-w-0 rounded-md border border-[var(--glass-border-strong)] bg-[var(--surface-primary)] px-2.5 text-[11px] text-[var(--text-primary)] outline-none"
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

                    <section className="space-y-2.5 profile-detail-card rounded-md border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <p className="profile-card-kicker">Member details</p>
                        <span className="text-[9px] font-medium text-[var(--text-muted)]">Profile record</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="profile-detail-tile rounded-md border border-[var(--glass-border)] bg-[var(--surface-primary)] p-3">
                          <div className="flex items-center justify-between">
                            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">Gender</p>
                            <span
                              aria-hidden="true"
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                profileDetails.gender === 'male'
                                  ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.7)]'
                                  : profileDetails.gender === 'female'
                                    ? 'bg-pink-400 shadow-[0_0_8px_rgba(244,114,182,0.7)]'
                                    : 'bg-[var(--accent)]'
                              }`}
                            />
                          </div>
                          <p className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                            {formatGenderLabel(profileDetails.gender)}
                          </p>
                        </div>

                        <div className="profile-detail-tile rounded-md border border-[var(--glass-border)] bg-[var(--surface-primary)] p-3">
                          <div className="flex items-center justify-between">
                            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">Age</p>
                            <span className="gz-accent-soft rounded-md border px-1.5 py-0.5 text-[9px] font-bold">AGE</span>
                          </div>
                          <p className="mt-1.5 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                            {typeof profileDetails.age === 'number' ? `${profileDetails.age} yrs` : 'Hidden'}
                          </p>
                        </div>

                        <div className="profile-detail-tile rounded-md border border-[var(--glass-border)] bg-[var(--surface-primary)] p-3">
                          <div className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
                            <Cake className="h-3 w-3" /> Birthday
                          </div>
                          <p className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                            {profileDetails.dateOfBirth
                              ? new Date(profileDetails.dateOfBirth).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                  timeZone: 'UTC',
                                })
                              : profileDetails.birthday
                                ? new Date('2000-' + profileDetails.birthday + 'T00:00:00Z').toLocaleDateString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    timeZone: 'UTC',
                                  })
                                : 'Not shared'}
                          </p>
                        </div>

                        <div className="profile-detail-tile rounded-md border border-[var(--glass-border)] bg-[var(--surface-primary)] p-3">
                          <div className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
                            <Calendar className="h-3 w-3" /> Member since
                          </div>
                          <p className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                            {profileDetails.createdAt
                              ? new Date(profileDetails.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
                              : '—'}
                          </p>
                        </div>
                      </div>
                    </section>

                    {profileDetails.ip !== undefined && (
                      <section className="profile-detail-card rounded-md border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3.5">
                        <div className="mb-3 flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-[var(--accent-text)]" />
                          <h3 className="text-xs font-semibold text-[var(--text-primary)]">Recent sign-in location</h3>
                        </div>
                        <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-3 text-[11px] sm:grid-cols-2">
                          {[
                            { key: 'ip', label: 'IP address', value: profileDetails.ip || '', breakAll: true },
                            {
                              key: 'location',
                              label: 'Location',
                              value: [profileDetails.location?.city, profileDetails.location?.region, profileDetails.location?.country]
                                .filter(Boolean)
                                .join(', '),
                              breakAll: false,
                            },
                            { key: 'organization', label: 'Organization', value: profileDetails.location?.organization || '', breakAll: false },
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
                            <div key={field.key} className="flex min-w-0 items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">{field.label}</p>
                                <p className={`mt-1 min-w-0 break-words text-[var(--text-primary)] [overflow-wrap:anywhere] ${field.breakAll ? 'break-all' : ''}`}>
                                  {field.value || 'Unavailable'}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={!field.value}
                                onClick={() => void copyLocationField(field.key, field.value)}
                                aria-label={`Copy ${field.label}`}
                                title={copiedField === field.key ? 'Copied' : `Copy ${field.label}`}
                                className="gz-accent-ring mt-0.5 shrink-0 profile-detail-tile rounded-md border border-[var(--glass-border)] bg-[var(--surface-primary)] p-1.5 text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-text)] disabled:cursor-not-allowed disabled:opacity-30"
                              >
                                {copiedField === field.key ? (
                                  <Check className="h-3 w-3 text-[var(--success)]" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                          ))}
                        </div>
                        <p className="mt-3 text-[9px] leading-4 text-[var(--text-muted)]">
                          Approximate IP geolocation can be inaccurate, especially when using a VPN or mobile network.{' '}
                          Location details come from the recorded sign-in network and may be approximate.
                        </p>
                        {canViewIpInfo(user) && profileDetails.ip && (
                          <a
                            href={`https://whatismyipaddress.com/ip/${encodeURIComponent(profileDetails.ip)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-md border border-[var(--glass-border-strong)] bg-[var(--surface-primary)] px-2.5 py-1.5 text-[10px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-text)]"
                          >
                            More IP details
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </section>
                    )}
                  </div>
                )}
                </div>
              </div>
              </div>
            )
          )}
        </div>
      </section>
    </div>
  );
}
