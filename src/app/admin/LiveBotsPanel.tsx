'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Clock, ExternalLink, KeyRound, LoaderCircle, MessageSquareText, RefreshCw, Save, Trash2, UserRoundPlus, X } from 'lucide-react';
import UserAvatar from '@/app/components/UserAvatar';

interface LiveBotAdminItem {
  id: string;
  userId: string;
  username: string;
  profileImage: string;
  gender: string;
  dateOfBirth: string;
  availability: 'always' | 'duration' | 'daily';
  durationHours: 6 | 12;
  onlineUntil: string | null;
  dailyStart: string;
  dailyEnd: string;
  timezone: string;
  autoReplyEnabled: boolean;
  online: boolean;
}

interface LiveBotMessage {
  id: string;
  peerId: string;
  peerUsername: string;
  fromBot: boolean;
  text: string;
  sentAt: string;
}

function normalizeLiveBot(bot: Omit<LiveBotAdminItem, 'dateOfBirth'> & { dateOfBirth?: string | null }): LiveBotAdminItem {
  return {
    ...bot,
    dateOfBirth: bot.dateOfBirth ? new Date(bot.dateOfBirth).toISOString().slice(0, 10) : '',
  };
}

export default function LiveBotsPanel({ token }: { token: string }) {
  const router = useRouter();
  const [liveBots, setLiveBots] = useState<LiveBotAdminItem[]>([]);
  const [liveBotDrafts, setLiveBotDrafts] = useState<Record<string, LiveBotAdminItem>>({});
  const [botUsername, setBotUsername] = useState('');
  const [botProfileImage, setBotProfileImage] = useState('');
  const [botGender, setBotGender] = useState('');
  const [botDateOfBirth, setBotDateOfBirth] = useState('');
  const [botAvailability, setBotAvailability] = useState<LiveBotAdminItem['availability']>('always');
  const [botDurationHours, setBotDurationHours] = useState<6 | 12>(6);
  const [botDailyStart, setBotDailyStart] = useState('09:00');
  const [botDailyEnd, setBotDailyEnd] = useState('21:00');
  const [botTimezone, setBotTimezone] = useState('UTC');
  const [botAutoReplyEnabled, setBotAutoReplyEnabled] = useState(true);
  const [botBusyId, setBotBusyId] = useState<string | null>(null);
  const [loadingBots, setLoadingBots] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [messagesOpenBotId, setMessagesOpenBotId] = useState<string | null>(null);
  const [botMessages, setBotMessages] = useState<Record<string, LiveBotMessage[]>>({});
  const [messageLoading, setMessageLoading] = useState<Record<string, boolean>>({});
  const [messageErrors, setMessageErrors] = useState<Record<string, string>>({});
  const [passwordTarget, setPasswordTarget] = useState<LiveBotAdminItem | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const fetchLiveBots = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch('/api/admin/livebots', {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.error || 'Unable to load live profiles.');
    return (data.bots || []).map(normalizeLiveBot) as LiveBotAdminItem[];
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();
    fetchLiveBots(controller.signal)
      .then(bots => {
        if (controller.signal.aborted) return;
        setLiveBots(bots);
        setLiveBotDrafts(Object.fromEntries(bots.map(bot => [bot.id, bot])));
      })
      .catch(requestError => {
        if (!controller.signal.aborted) {
          setError(requestError instanceof Error ? requestError.message : 'Unable to load live profiles.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingBots(false);
      });
    return () => controller.abort();
  }, [fetchLiveBots]);

  const retryLoadLiveBots = async () => {
    setLoadingBots(true);
    setError('');
    try {
      const bots = await fetchLiveBots();
      setLiveBots(bots);
      setLiveBotDrafts(Object.fromEntries(bots.map(bot => [bot.id, bot])));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load live profiles.');
    } finally {
      setLoadingBots(false);
    }
  };

  const createLiveBot = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || botBusyId) return;
    setBotBusyId('new');
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/livebots', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: botUsername.trim(),
          profileImage: botProfileImage.trim(),
          gender: botGender,
          dateOfBirth: botDateOfBirth || null,
          availability: botAvailability,
          durationHours: botDurationHours,
          dailyStart: botDailyStart,
          dailyEnd: botDailyEnd,
          timezone: botTimezone,
          autoReplyEnabled: botAutoReplyEnabled,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to create live profile.');
      const bot = normalizeLiveBot(data.bot);
      setLiveBots(current => [bot, ...current]);
      setLiveBotDrafts(current => ({ ...current, [bot.id]: bot }));
      setBotUsername('');
      setBotProfileImage('');
      setBotGender('');
      setBotDateOfBirth('');
      setNotice(`${bot.username} is ready.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setBotBusyId(null);
    }
  };

  const updateLiveBotDraft = (botId: string, patch: Partial<LiveBotAdminItem>) => {
    setLiveBotDrafts(current => ({
      ...current,
      [botId]: { ...current[botId], ...patch },
    }));
  };

  const saveLiveBot = async (bot: LiveBotAdminItem, restartDuration = false) => {
    if (!token || botBusyId) return;
    setBotBusyId(bot.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/admin/livebots/${bot.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: bot.username.trim(),
          profileImage: bot.profileImage.trim(),
          gender: bot.gender,
          dateOfBirth: bot.dateOfBirth || null,
          availability: bot.availability,
          durationHours: bot.durationHours,
          dailyStart: bot.dailyStart,
          dailyEnd: bot.dailyEnd,
          timezone: bot.timezone,
          autoReplyEnabled: bot.autoReplyEnabled,
          ...(restartDuration ? { restartDuration: true } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to save live profile.');
      const savedBot = normalizeLiveBot(data.bot);
      setLiveBots(current => current.map(item => item.id === savedBot.id ? savedBot : item));
      setLiveBotDrafts(current => ({ ...current, [savedBot.id]: savedBot }));
      setNotice(`${savedBot.username} settings saved.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setBotBusyId(null);
    }
  };

  const resetBotPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !passwordTarget || passwordBusy) return;
    if (newPassword.length < 8 || newPassword.length > 72) {
      setPasswordError('Use a password between 8 and 72 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setPasswordBusy(true);
    setPasswordError('');
    try {
      const response = await fetch(`/api/admin/livebots/${passwordTarget.id}/password`, {
        method: 'POST',
        headers: { Authorization: ['Bearer', token].join(' '), 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: newPassword }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to reset bot password.');
      setNotice(`Password updated for ${passwordTarget.username}. They can now sign in with this username and password.`);
      setPasswordTarget(null);
      setNewPassword('');
      setConfirmPassword('');
    } catch (requestError) {
      setPasswordError(requestError instanceof Error ? requestError.message : 'Unable to reset bot password.');
    } finally {
      setPasswordBusy(false);
    }
  };

  const openPasswordModal = (bot: LiveBotAdminItem) => {
    setPasswordTarget(bot);
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
  };

  const goAsLiveBot = async (bot: LiveBotAdminItem) => {
    if (!token || botBusyId) return;
    setBotBusyId(bot.id);
    setError('');
    try {
      const response = await fetch(`/api/admin/livebots/${bot.id}/session`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await response.json();
      if (!response.ok || !data.success || typeof data.token !== 'string') {
        throw new Error(data.error || 'Unable to open bot chat.');
      }
      sessionStorage.setItem('goszip-managed-bot-token', data.token);
      router.push(`/chat?managedBot=${encodeURIComponent(bot.userId)}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to open bot chat.');
      setBotBusyId(null);
    }
  };

  const deleteLiveBot = async (bot: LiveBotAdminItem) => {
    if (!token || botBusyId || !window.confirm(`Permanently delete ${bot.username} and all its messages, media, and conversation data?`)) return;
    setBotBusyId(bot.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/admin/livebots/${bot.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to delete live profile.');
      setLiveBots(current => current.filter(item => item.id !== bot.id));
      setLiveBotDrafts(current => {
        const next = { ...current };
        delete next[bot.id];
        return next;
      });
      setNotice(`${bot.username} and its account data were deleted.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setBotBusyId(null);
    }
  };

  const toggleBotMessages = async (bot: LiveBotAdminItem, refresh = false) => {
    if (messagesOpenBotId === bot.id && !refresh) {
      setMessagesOpenBotId(null);
      return;
    }
    setMessagesOpenBotId(bot.id);
    setMessageErrors(current => ({ ...current, [bot.id]: '' }));
    if (botMessages[bot.id] && !refresh) return;

    setMessageLoading(current => ({ ...current, [bot.id]: true }));
    try {
      const response = await fetch(`/api/admin/livebots/${bot.id}/messages`, {
        cache: 'no-store',
        headers: { Authorization: ['Bearer', token].join(' ') },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to load bot messages.');
      setBotMessages(current => ({ ...current, [bot.id]: data.messages || [] }));
    } catch (requestError) {
      setMessageErrors(current => ({
        ...current,
        [bot.id]: requestError instanceof Error ? requestError.message : 'Unable to load bot messages.',
      }));
    } finally {
      setMessageLoading(current => ({ ...current, [bot.id]: false }));
    }
  };

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-[8px] border border-[var(--danger)]/25 bg-[var(--danger)]/8 px-3 py-2 text-xs text-[var(--danger)]">{error}</p>}
      <section className="rounded-[12px] border border-[var(--glass-border)] bg-[var(--surface-primary)] p-4 sm:p-5">
        <div className="mb-3 flex items-start gap-2.5">
          <Bot className="mt-0.5 h-4 w-4 text-[var(--accent-text)]" />
          <div>
            <h2 className="text-sm font-semibold">Create a live profile</h2>
            <p className="mt-0.5 text-[11px] leading-5 text-[var(--text-secondary)]">
              Profiles appear in All users and follow their saved availability schedule. Greeting replies are limited to familiar greetings; other messages stay in the inbox for you.
            </p>
          </div>
        </div>
        <form onSubmit={createLiveBot} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
            Username
            <input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" value={botUsername} onChange={event => setBotUsername(event.target.value)} placeholder="Username" className="mt-1 h-9 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-border)]" />
          </label>
          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
            Profile image URL
            <input maxLength={500} value={botProfileImage} onChange={event => setBotProfileImage(event.target.value)} placeholder="https://… or /pfp/…" className="mt-1 h-9 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-border)]" />
          </label>
          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
            Gender
            <select value={botGender} onChange={event => setBotGender(event.target.value)} className="mt-1 h-9 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-xs text-[var(--text-primary)]">
              <option value="">Not shared</option><option value="male">Male</option><option value="female">Female</option><option value="trans">Trans</option><option value="other">Other</option>
            </select>
          </label>
          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
            Birthday
            <input type="date" value={botDateOfBirth} onChange={event => setBotDateOfBirth(event.target.value)} className="mt-1 h-9 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-xs text-[var(--text-primary)]" />
          </label>
          <label className="text-[11px] font-medium text-[var(--text-secondary)]">
            Availability
            <select value={botAvailability} onChange={event => setBotAvailability(event.target.value as LiveBotAdminItem['availability'])} className="mt-1 h-9 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-xs text-[var(--text-primary)]">
              <option value="always">Online all the time</option><option value="duration">Online for a duration</option><option value="daily">Daily time window</option>
            </select>
          </label>
          {botAvailability === 'duration' && (
            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
              Duration
              <select value={botDurationHours} onChange={event => setBotDurationHours(Number(event.target.value) as 6 | 12)} className="mt-1 h-9 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-xs text-[var(--text-primary)]">
                <option value={6}>6 hours</option><option value={12}>12 hours</option>
              </select>
            </label>
          )}
          {botAvailability === 'daily' && (
            <>
              <label className="text-[11px] font-medium text-[var(--text-secondary)]">Start time<input type="time" value={botDailyStart} onChange={event => setBotDailyStart(event.target.value)} className="mt-1 h-9 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-xs text-[var(--text-primary)]" /></label>
              <label className="text-[11px] font-medium text-[var(--text-secondary)]">End time<input type="time" value={botDailyEnd} onChange={event => setBotDailyEnd(event.target.value)} className="mt-1 h-9 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-xs text-[var(--text-primary)]" /></label>
              <label className="text-[11px] font-medium text-[var(--text-secondary)]">Timezone (IANA)<input required value={botTimezone} onChange={event => setBotTimezone(event.target.value)} placeholder="Asia/Kolkata" className="mt-1 h-9 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-xs text-[var(--text-primary)]" /></label>
            </>
          )}
          <label className="flex items-center gap-2 self-end pb-2 text-[11px] font-medium text-[var(--text-secondary)]">
            <input type="checkbox" checked={botAutoReplyEnabled} onChange={event => setBotAutoReplyEnabled(event.target.checked)} className="accent-[var(--accent)]" />
            Reply to recognized greetings
          </label>
          <button type="submit" disabled={botBusyId === 'new' || !botUsername.trim()} className="inline-flex h-9 items-center justify-center gap-2 self-end rounded-[8px] bg-[var(--cta-bg)] px-3 text-xs font-semibold text-[var(--cta-text)] disabled:opacity-50">
            {botBusyId === 'new' ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <UserRoundPlus className="h-3.5 w-3.5" />}
            Create profile
          </button>
        </form>
      </section>

      {notice && <p role="status" className="text-xs font-medium text-[var(--success)]">{notice}</p>}

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Manage live profiles</h2>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">Use Go to open the full chat workspace with a time-limited admin-managed session.</p>
          {error && !loadingBots && liveBots.length === 0 && (
            <button type="button" onClick={() => void retryLoadLiveBots()} className="mt-2 text-[11px] font-semibold text-[var(--accent-text)]">Try loading profiles again</button>
          )}
        </div>
        {loadingBots ? (
          <div role="status" className="flex items-center justify-center gap-2 rounded-[12px] border border-[var(--glass-border)] py-10 text-xs text-[var(--text-muted)]">
            <LoaderCircle className="h-4 w-4 animate-spin" /> Loading live profiles…
          </div>
        ) : liveBots.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-[var(--glass-border)] px-4 py-10 text-center text-xs text-[var(--text-muted)]">No live profiles yet.</div>
        ) : liveBots.map(item => {
          const bot = liveBotDrafts[item.id] || item;
          const botBusy = botBusyId === item.id;
          return (
            <article key={item.id} className="rounded-[12px] border border-[var(--glass-border)] bg-[var(--surface-primary)] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <UserAvatar username={bot.username || item.username} src={bot.profileImage} gender={bot.gender} size="sm" />
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">{bot.username || item.username}</p>
                    <p className={`mt-0.5 text-[10px] font-medium ${item.online ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'}`}>
                      <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${item.online ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]'}`} />
                      {item.online ? 'Online by schedule' : item.availability === 'duration' ? 'Duration ended' : 'Offline by schedule'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openPasswordModal(item)}
                    disabled={Boolean(botBusyId) || passwordBusy}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] disabled:opacity-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Set / reset password
                  </button>
                  <button type="button" onClick={() => void goAsLiveBot(item)} disabled={Boolean(botBusyId)} className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-[var(--cta-bg)] px-3 text-xs font-semibold text-[var(--cta-text)] disabled:opacity-50">
                    {botBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ExternalLink className="h-3.5 w-3.5" />} Go
                  </button>
                  <button type="button" onClick={() => void deleteLiveBot(item)} disabled={Boolean(botBusyId)} aria-label={`Delete ${item.username}`} className="grid h-8 w-8 place-items-center rounded-[8px] border border-[var(--danger)]/30 text-[var(--danger)] disabled:opacity-50">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="mb-3">
                <button
                  type="button"
                  aria-expanded={messagesOpenBotId === item.id}
                  onClick={() => void toggleBotMessages(item)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-[11px] font-medium text-[var(--text-primary)]"
                >
                  <MessageSquareText className="h-3.5 w-3.5" />
                  {messagesOpenBotId === item.id ? 'Hide recent messages' : 'View recent messages'}
                </button>
                {messagesOpenBotId === item.id && (
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-semibold text-[var(--text-secondary)]">Recent direct messages</p>
                      <button type="button" onClick={() => void toggleBotMessages(item, true)} disabled={messageLoading[item.id]} className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--accent-text)] disabled:opacity-50">
                        <RefreshCw className={`h-3 w-3 ${messageLoading[item.id] ? 'animate-spin' : ''}`} /> Refresh
                      </button>
                    </div>
                    {messageLoading[item.id] ? (
                      <p role="status" className="py-3 text-center text-[11px] text-[var(--text-muted)]">Loading messages…</p>
                    ) : messageErrors[item.id] ? (
                      <p role="alert" className="py-2 text-[11px] text-[var(--danger)]">{messageErrors[item.id]}</p>
                    ) : (botMessages[item.id] || []).length === 0 ? (
                      <p className="py-3 text-center text-[11px] text-[var(--text-muted)]">No recent messages. Unrecognized messages will appear here for review.</p>
                    ) : (
                      botMessages[item.id].map(message => (
                        <article key={message.id} className="rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-primary)] px-2.5 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-[10px] font-semibold text-[var(--text-primary)]">
                              {message.fromBot ? `${bot.username || item.username} → ${message.peerUsername}` : `${message.peerUsername} → ${bot.username || item.username}`}
                            </p>
                            <time className="shrink-0 text-[9px] text-[var(--text-muted)]" dateTime={message.sentAt}>
                              {new Date(message.sentAt).toLocaleString()}
                            </time>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap break-words text-[11px] leading-4 text-[var(--text-secondary)]">{message.text || '[Empty message]'}</p>
                        </article>
                      ))
                    )}
                  </div>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-[10px] font-medium text-[var(--text-secondary)]">Username<input value={bot.username} onChange={event => updateLiveBotDraft(item.id, { username: event.target.value })} className="mt-1 h-8 w-full rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]" /></label>
                <label className="text-[10px] font-medium text-[var(--text-secondary)]">Profile image<input value={bot.profileImage} onChange={event => updateLiveBotDraft(item.id, { profileImage: event.target.value })} className="mt-1 h-8 w-full rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]" /></label>
                <label className="text-[10px] font-medium text-[var(--text-secondary)]">Gender<select value={bot.gender} onChange={event => updateLiveBotDraft(item.id, { gender: event.target.value })} className="mt-1 h-8 w-full rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]"><option value="">Not shared</option><option value="male">Male</option><option value="female">Female</option><option value="trans">Trans</option><option value="other">Other</option></select></label>
                <label className="text-[10px] font-medium text-[var(--text-secondary)]">Birthday<input type="date" value={bot.dateOfBirth} onChange={event => updateLiveBotDraft(item.id, { dateOfBirth: event.target.value })} className="mt-1 h-8 w-full rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]" /></label>
                <label className="text-[10px] font-medium text-[var(--text-secondary)]">Availability<select value={bot.availability} onChange={event => updateLiveBotDraft(item.id, { availability: event.target.value as LiveBotAdminItem['availability'] })} className="mt-1 h-8 w-full rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]"><option value="always">Always online</option><option value="duration">6 / 12 hour window</option><option value="daily">Daily schedule</option></select></label>
                {bot.availability === 'duration' && <label className="text-[10px] font-medium text-[var(--text-secondary)]">Duration<select value={bot.durationHours} onChange={event => updateLiveBotDraft(item.id, { durationHours: Number(event.target.value) as 6 | 12 })} className="mt-1 h-8 w-full rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]"><option value={6}>6 hours</option><option value={12}>12 hours</option></select></label>}
                {bot.availability === 'daily' && (
                  <>
                    <label className="text-[10px] font-medium text-[var(--text-secondary)]">Daily start<input type="time" value={bot.dailyStart} onChange={event => updateLiveBotDraft(item.id, { dailyStart: event.target.value })} className="mt-1 h-8 w-full rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]" /></label>
                    <label className="text-[10px] font-medium text-[var(--text-secondary)]">Daily end<input type="time" value={bot.dailyEnd} onChange={event => updateLiveBotDraft(item.id, { dailyEnd: event.target.value })} className="mt-1 h-8 w-full rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]" /></label>
                    <label className="text-[10px] font-medium text-[var(--text-secondary)]">Timezone<input value={bot.timezone} onChange={event => updateLiveBotDraft(item.id, { timezone: event.target.value })} className="mt-1 h-8 w-full rounded-[7px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]" /></label>
                  </>
                )}
                <label className="flex items-center gap-2 self-end pb-2 text-[10px] font-medium text-[var(--text-secondary)]"><input type="checkbox" checked={bot.autoReplyEnabled} onChange={event => updateLiveBotDraft(item.id, { autoReplyEnabled: event.target.checked })} className="accent-[var(--accent)]" />Greeting replies enabled</label>
              </div>
              <div className="mt-3 flex justify-end gap-2">
                {bot.availability === 'duration' && (
                  <button type="button" onClick={() => void saveLiveBot(bot, true)} disabled={Boolean(botBusyId)} className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50">
                    <Clock className="h-3.5 w-3.5" /> Restart {bot.durationHours}h
                  </button>
                )}
                <button type="button" onClick={() => void saveLiveBot(bot)} disabled={Boolean(botBusyId)} className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50">
                  {botBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save changes
                </button>
              </div>
            </article>
          );
        })}
      </section>
      {passwordTarget && (
        <div
          className="profile-overlay fixed inset-0 z-[90] grid place-items-center p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !passwordBusy) setPasswordTarget(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-bot-password-title"
            aria-describedby="live-bot-password-description"
            className="profile-panel ios-glass-panel w-full max-w-sm rounded-2xl p-5"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="live-bot-password-title" className="text-sm font-semibold text-[var(--text-primary)]">
                  Set / reset password for {passwordTarget.username}
                </h2>
                <p id="live-bot-password-description" className="mt-1 text-[11px] leading-4 text-[var(--text-secondary)]">
                  Anyone with these credentials can sign in as this profile.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                disabled={passwordBusy}
                aria-label="Close password dialog"
                className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={event => void resetBotPassword(event)} className="space-y-3">
              <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                New password
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  autoFocus
                  value={newPassword}
                  onChange={event => setNewPassword(event.target.value)}
                  className="mt-1 h-10 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-border)]"
                />
              </label>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                Confirm password
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={event => setConfirmPassword(event.target.value)}
                  className="mt-1 h-10 w-full rounded-[8px] border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-border)]"
                />
              </label>
              <p role={passwordError ? 'alert' : undefined} className={`min-h-4 text-[11px] ${passwordError ? 'text-[var(--danger)]' : 'text-[var(--text-muted)]'}`}>
                {passwordError || 'Use at least 8 characters. Passwords are stored securely as a hash.'}
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={passwordBusy}
                  onClick={() => setPasswordTarget(null)}
                  className="h-9 rounded-[8px] border border-[var(--glass-border)] px-3 text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={passwordBusy || !newPassword || !confirmPassword}
                  className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[var(--cta-bg)] px-3 text-xs font-semibold text-[var(--cta-text)] disabled:opacity-50"
                >
                  {passwordBusy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                  {passwordBusy ? 'Saving…' : 'Save password'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
