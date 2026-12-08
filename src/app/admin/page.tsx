'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Activity, ArrowLeft, Bell, HardDrive, LoaderCircle, MessageSquareText, Search, Send, ShieldCheck, Trash2, UserRound, UsersRound, X } from 'lucide-react';
import MemberBadges from '@/app/components/MemberBadges';
import UserAvatar from '@/app/components/UserAvatar';
import { BADGE_LABELS, MEMBER_BADGES, hasAdminAccess, type MemberBadge } from '@/lib/badges';

interface AdminUser {
  id: string;
  username: string;
  role: 'user' | 'admin';
  createdAt: string;
  lastActive: string | null;
  profileImage?: string;
  gender?: string;
  badges: string[];
  dateOfBirth?: string | null;
}

interface AdminStats {
  users: number;
  activeUsers: number;
  messagesToday: number;
  newUsersToday: number;
  wallMessages?: number;
}
interface ActivityDay { date: string; newUsers: number; messages: number }
interface CountryCount { country: string; users: number }
interface AdminStorage {
  provider: 'uploadthing' | 'r2' | 'mongo';
  usedBytes: number;
  limitBytes: number;
  capBytes: number;
  filesCount: number;
  roomFilesCount: number;
  dmFilesCount: number;
  activeAssetsBytes: number;
  apps?: Array<{
    appId: string;
    label: string;
    usedBytes: number;
    limitBytes: number;
    filesUploaded: number;
  }>;
}

function formatStorageSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function ActivityChart({ activity }: { activity: ActivityDay[] }) {
  const width = 760, height = 190, padX = 14, padY = 16;
  const max = Math.max(1, ...activity.flatMap(day => [day.newUsers, day.messages]));
  const points = (key: 'newUsers' | 'messages') => activity.map((day, index) => {
    const x = padX + index * (width - padX * 2) / Math.max(1, activity.length - 1);
    const y = height - padY - day[key] / max * (height - padY * 2);
    return `${x},${y}`;
  }).join(' ');
  return <div className="w-full overflow-hidden">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily new accounts and chat messages over the last seven days" className="h-48 w-full overflow-visible">
      {[0, 1, 2, 3].map(index => <line key={index} x1={padX} x2={width - padX} y1={padY + index * (height - padY * 2) / 3} y2={padY + index * (height - padY * 2) / 3} stroke="rgba(255,255,255,.07)" strokeDasharray="3 6" />)}
      <polyline points={points('messages')} fill="none" stroke="#e7a957" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={points('newUsers')} fill="none" stroke="#84b8c4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {activity.map((day, index) => <g key={day.date}><title>{new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}: {day.messages} messages, {day.newUsers} new members</title><circle cx={padX + index * (width - padX * 2) / Math.max(1, activity.length - 1)} cy={height - padY - day.messages / max * (height - padY * 2)} r="2.5" fill="#e7a957" /><circle cx={padX + index * (width - padX * 2) / Math.max(1, activity.length - 1)} cy={height - padY - day.newUsers / max * (height - padY * 2)} r="2.5" fill="#84b8c4" /></g>)}
    </svg>
    <div className="mt-1 flex justify-between px-1 text-[9px] text-[#817c75]"><span>{activity[0]?.date && new Date(`${activity[0].date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}</span><span>Last seven days</span><span>{activity.at(-1)?.date && new Date(`${activity.at(-1)?.date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}</span></div>
  </div>;
}

function timeAgo(value: string | null) {
  if (!value) return 'Never';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function AdminPage() {
  const router = useRouter();
  const [adminId, setAdminId] = useState('');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [activity, setActivity] = useState<ActivityDay[]>([]);
  const [locations, setLocations] = useState<CountryCount[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearingWall, setClearingWall] = useState(false);
  const [wallNotice, setWallNotice] = useState('');
  const [storage, setStorage] = useState<AdminStorage | null>(null);
  const [purgeStorageOpen, setPurgeStorageOpen] = useState(false);
  const [purgingStorage, setPurgingStorage] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastNotice, setBroadcastNotice] = useState('');
  const [chatReturnHref, setChatReturnHref] = useState('/?tab=rooms');
  const [error, setError] = useState('');
  const token = typeof window !== 'undefined' ? localStorage.getItem('chatroom-token') : null;

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter(user => user.username.includes(query));
  }, [search, users]);

  const loadAdminData = async (authToken: string) => {
    const [usersResponse, overviewResponse, storageResponse] = await Promise.all([
      fetch('/api/admin/users', { headers: { Authorization: `Bearer ${authToken}` } }),
      fetch('/api/admin/overview', { headers: { Authorization: `Bearer ${authToken}` } }),
      fetch('/api/admin/storage', { headers: { Authorization: `Bearer ${authToken}` } }),
    ]);
    const [usersData, overviewData, storageData] = await Promise.all([
      usersResponse.json(),
      overviewResponse.json(),
      storageResponse.json(),
    ]);
    if (!usersResponse.ok || !overviewResponse.ok) throw new Error(usersData.error || overviewData.error || 'Unable to load admin panel.');
    setUsers(usersData.users);
    setStats(overviewData.stats);
    setActivity(overviewData.activity || []);
    setLocations(overviewData.locations || []);
    if (storageResponse.ok && storageData.success) setStorage(storageData.storage);
  };

  useEffect(() => {
    const resolveChatReturnHref = () => {
      try {
        const saved = sessionStorage.getItem('goszip-return-chat-url');
        if (saved && (saved.includes('tab=') || saved.includes('room=') || saved.includes('chat='))) {
          return saved;
        }
      } catch {
        // Ignore storage restrictions.
      }
      return '/?tab=rooms';
    };
    const nextHref = resolveChatReturnHref();

    const authToken = localStorage.getItem('chatroom-token');
    if (!authToken) {
      router.replace('/');
      return;
    }
    fetch('/api/auth/session', { headers: { Authorization: `Bearer ${authToken}` } })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || !hasAdminAccess(data.user)) throw new Error('Admin access required.');
        setAdminId(data.user.id);
        setChatReturnHref(nextHref);
        await loadAdminData(authToken);
      })
      .catch(() => router.replace('/'))
      .finally(() => setLoading(false));

    let cameFromChat = false;
    try {
      cameFromChat = sessionStorage.getItem('goszip-from-chat') === '1';
    } catch {
      cameFromChat = false;
    }
    if (!cameFromChat) {
      window.history.pushState({ goszipAdminGuard: true }, '', window.location.href);
    }
    const onPopState = () => {
      router.replace(nextHref);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [router]);

  const updateRole = async (person: AdminUser) => {
    const role = person.role === 'admin' ? 'user' : 'admin';
    setBusyId(person.id);
    setError('');
    try {
      const response = await fetch(`/api/admin/users/${person.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ role })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to update role.');
      setUsers(current => current.map(user => user.id === person.id ? { ...user, role } : user));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setBusyId(null);
    }
  };

  const saveBadges = async (person: AdminUser, badges: string[]) => {
    setBusyId(person.id);
    setError('');
    try {
      const response = await fetch(`/api/admin/users/${person.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ badges })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to update badges.');
      setUsers(current => current.map(user => user.id === person.id ? { ...user, badges: data.user.badges } : user));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setBusyId(null);
    }
  };

  const grantBadge = (person: AdminUser, value: string) => {
    if (!value || !MEMBER_BADGES.includes(value as MemberBadge) || person.badges[0] === value) return;
    void saveBadges(person, [value]);
  };

  const deleteUser = async (person: AdminUser) => {
    if (!window.confirm(`Permanently delete ${person.username} and all their messages?`)) return;
    setBusyId(person.id);
    setError('');
    try {
      const response = await fetch(`/api/admin/users/${person.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to delete user.');
      setUsers(current => current.filter(user => user.id !== person.id));
      await loadAdminData(token || '');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setBusyId(null);
    }
  };

  const clearAllWallChats = async () => {
    setClearingWall(true);
    setError('');
    setWallNotice('');
    try {
      const response = await fetch('/api/admin/wall-messages', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to clear wall messages.');
      setClearConfirmOpen(false);
      setWallNotice(`Cleared ${data.deletedCount ?? 0} wall message${data.deletedCount === 1 ? '' : 's'} across all rooms.`);
      await loadAdminData(token || '');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setClearingWall(false);
    }
  };

  const purgeAllStorageFiles = async (targetAppId?: string) => {
    setPurgingStorage(true);
    setError('');
    setStorageNotice('');
    try {
      const url = targetAppId ? `/api/admin/storage?appId=${encodeURIComponent(targetAppId)}` : '/api/admin/storage';
      const response = await fetch(url, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to purge stored media files.');
      setPurgeStorageOpen(false);
      if (data.storage) setStorage(data.storage);
      const removed = Number(data.deletedRemoteFiles ?? data.deletedAssets ?? 0);
      setStorageNotice(
        targetAppId
          ? `Cleaned up ${removed} file${removed === 1 ? '' : 's'} from App ${targetAppId}.`
          : `Deleted ${removed} stored media file${removed === 1 ? '' : 's'} from storage.`
      );
      await loadAdminData(token || '');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setPurgingStorage(false);
    }
  };

  const sendBroadcast = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!broadcastBody.trim() || broadcastSending) return;
    setBroadcastSending(true);
    setBroadcastNotice('');
    setError('');
    try {
      const response = await fetch('/api/admin/broadcast', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: broadcastTitle.trim() || undefined,
          body: broadcastBody.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to send broadcast.');
      setBroadcastTitle('');
      setBroadcastBody('');
      setBroadcastNotice('Broadcast push notification sent to active members.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setBroadcastSending(false);
    }
  };

  if (loading) return <main className="grid min-h-[100dvh] place-items-center bg-[#090b0e]"><LoaderCircle className="h-6 w-6 animate-spin text-[#efa64b]" /></main>;

  return (
    <main className="min-h-[100dvh] bg-[#090b0e] px-4 py-6 text-[#eee9e2] sm:px-7 sm:py-9">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href={chatReturnHref}
              onClick={() => {
                try {
                  sessionStorage.removeItem('goszip-from-chat');
                } catch {
                  // Ignore storage restrictions.
                }
              }}
              aria-label="Back to chat"
              title="Back to chat"
              className="rounded-lg border border-white/[0.08] p-2 text-[#aaa39a] transition-colors hover:bg-white/[0.04] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#efa64b]" /><p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-[#c8874e]">Goszip</p></div>
              <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">Owner console</h1>
            </div>
          </div>
          <p className="hidden text-xs text-[#8e8982] sm:block">Signed in as {users.find(user => user.id === adminId)?.username || 'owner'}</p>
        </header>

        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: 'Accounts', value: stats?.users, icon: UsersRound },
            { label: 'Online recently', value: stats?.activeUsers, icon: Activity },
            { label: 'Messages today', value: stats?.messagesToday, icon: MessageSquareText },
            { label: 'Joined today', value: stats?.newUsersToday, icon: UserRound }
          ].map(item => (
            <article key={item.label} className="rounded-xl border border-white/[0.08] bg-[#101317] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 text-xs text-[#96918a]"><span>{item.label}</span><item.icon className="h-4 w-4 text-[#db9953]" /></div>
              <p className="mt-3 text-2xl font-semibold tabular-nums text-[#f0e9df]">{item.value ?? '—'}</p>
            </article>
          ))}
        </section>

        <section className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,1.8fr)_minmax(240px,0.8fr)]">
          <article className="min-w-0 rounded-xl border border-white/[0.08] bg-[#101317] p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold">Community activity</h2><p className="mt-1 text-[10px] text-[#817c75]">Daily message volume and new members</p></div><div className="flex gap-3 text-[9px] text-[#aaa39a]"><span className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full bg-[#e7a957]" />Messages</span><span className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full bg-[#84b8c4]" />New members</span></div></div>
            {activity.length ? <ActivityChart activity={activity} /> : <p className="grid h-48 place-items-center text-xs text-[#817c75]">Activity will appear as members join and chat.</p>}
          </article>
          <article className="rounded-xl border border-white/[0.08] bg-[#101317] p-4 sm:p-5">
            <div className="mb-4"><h2 className="text-sm font-semibold">Member locations</h2><p className="mt-1 text-[10px] text-[#817c75]">Country from the latest sign-in IP</p></div>
            {locations.length ? <div className="space-y-3">{locations.map(location => <div key={location.country}><div className="mb-1 flex justify-between gap-3 text-[10px]"><span className="truncate text-[#c8c1b8]">{location.country}</span><span className="tabular-nums text-[#817c75]">{location.users}</span></div><div className="h-1 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-400" style={{ width: `${Math.max(3, location.users / Math.max(1, locations[0].users) * 100)}%` }} /></div></div>)}</div> : <p className="py-8 text-center text-xs text-[#817c75]">Location data appears after members sign in.</p>}
          </article>
        </section>

        <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#101317]">
          <div className="flex flex-col gap-3 border-b border-white/[0.07] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 className="text-sm font-semibold">Accounts</h2>
              <p className="mt-1 text-[11px] text-[#8e8982]">Manage access and remove accounts with their chat history.</p>
            </div>
            <label className="relative block w-full sm:max-w-[270px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77736d]" />
              <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search accounts" className="h-10 w-full rounded-lg border border-white/[0.07] bg-[#171b20] pl-9 pr-3 text-sm outline-none placeholder:text-[#77736d] focus:border-orange-400/45" />
            </label>
          </div>
          {error && <p role="alert" className="mx-4 mt-4 rounded-lg border border-rose-400/20 bg-rose-400/[0.08] px-3 py-2 text-xs text-rose-200">{error}</p>}
          <div className="grid gap-2.5 p-3 sm:grid-cols-2 sm:p-4">
            {filteredUsers.length === 0 ? <p className="col-span-full px-5 py-10 text-center text-sm text-[#8e8982]">No accounts found.</p> : filteredUsers.map(person => (
              <article key={person.id} className="min-w-0 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar username={person.username} src={person.profileImage} gender={person.gender} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <MemberBadges badges={person.badges} role={person.role} />
                      <p className="min-w-0 break-words text-sm font-semibold">{person.username}</p>
                      {!hasAdminAccess(person) && <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#9b958d]">Member</span>}
                    </div>
                    <p className="mt-1 text-[10px] text-[#817c75]">Joined {new Date(person.createdAt).toLocaleDateString()} <span className="px-1 text-[#625e58]">·</span> Active {timeAgo(person.lastActive)}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    {person.badges.slice(0, 1).map(badge => <button key={badge} type="button" disabled={busyId === person.id} onClick={() => void saveBadges(person, [])} title={`Remove ${BADGE_LABELS[badge as MemberBadge] || badge}`} className="group flex items-center gap-1 rounded-full transition-opacity hover:opacity-70 disabled:opacity-40"><MemberBadges badges={[badge]} variant="pill" /><X className="h-2.5 w-2.5 text-[#817c75]" /></button>)}
                    <select aria-label={`Grant a badge to ${person.username}`} value="" disabled={busyId === person.id} onChange={event => grantBadge(person, event.target.value)} className="h-7 rounded-lg border border-white/[0.08] bg-[#171b20] px-2 text-[10px] text-[#c5bfb7] outline-none focus:border-orange-400/40 disabled:opacity-40">
                      <option value="">Grant badge</option>
                      {MEMBER_BADGES.filter(badge => person.badges[0] !== badge).map(badge => <option key={badge} value={badge}>{BADGE_LABELS[badge]}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button disabled={busyId === person.id || person.id === adminId} onClick={() => updateRole(person)} className="rounded-lg border border-white/[0.09] px-2.5 py-1.5 text-[10px] font-medium text-[#c5bfb7] transition-colors hover:bg-white/[0.04] disabled:opacity-40">
                      {busyId === person.id ? 'Saving…' : person.role === 'admin' ? 'Remove owner' : 'Make owner'}
                    </button>
                    <button disabled={busyId === person.id || person.id === adminId} onClick={() => deleteUser(person)} aria-label={`Delete ${person.username}`} title="Delete account" className="rounded-lg border border-rose-400/15 p-1.5 text-rose-300 transition-colors hover:bg-rose-400/[0.08] disabled:opacity-40">
                      {busyId === person.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-xl border border-amber-300/20 bg-[#101317] p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#efa64b]" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#c8874e]">Announcements</p>
          </div>
          <h2 className="mt-1 text-sm font-semibold text-[#f0e9df]">Broadcast push notification</h2>
          <p className="mt-1 text-[11px] leading-5 text-[#8e8982]">
            Send an instant push notification and in-app banner to all connected members.
          </p>
          <form onSubmit={sendBroadcast} className="mt-4 space-y-3">
            <input
              value={broadcastTitle}
              onChange={event => setBroadcastTitle(event.target.value)}
              maxLength={80}
              placeholder="Title (optional, defaults to Goszip Announcement)"
              className="h-10 w-full rounded-lg border border-white/[0.08] bg-[#171b20] px-3 text-sm outline-none placeholder:text-[#77736d] focus:border-orange-400/45"
            />
            <textarea
              required
              rows={2}
              maxLength={240}
              value={broadcastBody}
              onChange={event => setBroadcastBody(event.target.value)}
              placeholder="Write your announcement message (up to 240 characters)…"
              className="w-full resize-none rounded-lg border border-white/[0.08] bg-[#171b20] p-3 text-sm outline-none placeholder:text-[#77736d] focus:border-orange-400/45"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              {broadcastNotice ? (
                <p role="status" className="text-xs font-medium text-emerald-300">{broadcastNotice}</p>
              ) : (
                <span className="text-[11px] text-[#77736d]">{broadcastBody.length}/240</span>
              )}
              <button
                type="submit"
                disabled={broadcastSending || !broadcastBody.trim()}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 px-4 text-xs font-semibold text-[#28180d] transition-all hover:brightness-110 disabled:opacity-45"
              >
                {broadcastSending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Send broadcast
              </button>
            </div>
          </form>
        </section>

        <section className="mt-6 rounded-xl border border-rose-400/20 bg-[#101317] p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-rose-300" />
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-300">Admin powers</p>
              </div>
              <h2 className="mt-1 text-sm font-semibold text-[#f0e9df]">Clear all wall chats</h2>
              <p className="mt-1 text-[11px] leading-5 text-[#8e8982]">
                Permanently delete every message across the Lounge and all chat rooms ({stats?.wallMessages ?? 0} active). Personal direct messages are untouched.
              </p>
              {wallNotice && <p role="status" className="mt-2 text-xs font-medium text-emerald-300">{wallNotice}</p>}
            </div>
            <button
              type="button"
              onClick={() => setClearConfirmOpen(true)}
              disabled={clearingWall}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-400/25 bg-rose-400/[0.1] px-4 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-400/[0.18] disabled:opacity-45"
            >
              {clearingWall ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Delete all wall chats
            </button>
          </div>
        </section>

        {storage && (
          <section className="mt-6 rounded-xl border border-white/[0.08] bg-[#101317] p-4 sm:p-5">
            {(() => {
              const limit = Math.max(1, storage.limitBytes);
              const rawPct = Math.min(100, Math.round((storage.usedBytes / limit) * 1000) / 10);
              const barPct = storage.usedBytes > 0 ? Math.max(1.5, rawPct) : 0;
              const providerLabel =
                storage.provider === 'uploadthing'
                  ? 'UploadThing · Free 2 GB tier'
                  : storage.provider === 'r2'
                    ? 'Cloudflare R2'
                    : 'MongoDB TTL fallback';
              const barTone =
                rawPct >= 85
                  ? 'from-rose-400 to-orange-500'
                  : rawPct >= 65
                    ? 'from-amber-400 to-orange-500'
                    : 'from-emerald-400 to-amber-300';

              return (
                <>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <HardDrive className="h-4 w-4 text-[#efa64b]" />
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#c8874e]">
                          Media storage · {providerLabel}
                        </p>
                      </div>
                      <h2 className="mt-1 text-sm font-semibold text-[#f0e9df]">
                        {formatStorageSize(storage.usedBytes)} used of {formatStorageSize(storage.limitBytes)} ({rawPct}%)
                      </h2>
                      <p className="mt-1 text-[11px] leading-5 text-[#8e8982]">
                        {storage.filesCount} file{storage.filesCount === 1 ? '' : 's'} stored ({storage.roomFilesCount} room ·{' '}
                        {storage.dmFilesCount} DM). Auto-deletes expired files and oldest media before reaching{' '}
                        {formatStorageSize(storage.capBytes)}.
                      </p>
                      {storageNotice && <p role="status" className="mt-2 text-xs font-medium text-emerald-300">{storageNotice}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPurgeStorageOpen(true)}
                      disabled={purgingStorage}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-400/25 bg-rose-400/[0.1] px-4 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-400/[0.18] disabled:opacity-45"
                    >
                      {purgingStorage ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      Delete all stored files
                    </button>
                  </div>

                  <div className="mt-4">
                    <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/[0.06] bg-[#171b20]">
                      <div
                        role="progressbar"
                        aria-label="Media storage used"
                        aria-valuenow={Math.round(rawPct)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-300 ${barTone}`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#817c75]">
                      <span>0 B</span>
                      <span>Auto-prune cap: {formatStorageSize(storage.capBytes)}</span>
                      <span>{formatStorageSize(storage.limitBytes)}</span>
                    </div>
                  </div>
                  {storage.apps && storage.apps.length > 0 && (
                    <div className="mt-4 grid gap-2.5 border-t border-white/[0.06] pt-4 sm:grid-cols-2">
                      {storage.apps.map(app => {
                        const appPct = Math.min(100, Math.round((app.usedBytes / Math.max(1, app.limitBytes)) * 1000) / 10);
                        return (
                          <div key={app.appId} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-[#f0e9df]">{app.label}</p>
                                <p className="mt-0.5 text-[10px] text-[#8e8982]">
                                  {formatStorageSize(app.usedBytes)} · {app.filesUploaded} file{app.filesUploaded === 1 ? '' : 's'}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={purgingStorage}
                                onClick={() => void purgeAllStorageFiles(app.appId)}
                                className="shrink-0 rounded-lg border border-rose-400/25 bg-rose-400/[0.08] px-2.5 py-1 text-[10px] font-medium text-rose-200 hover:bg-rose-400/[0.16] disabled:opacity-45"
                              >
                                Clean up
                              </button>
                            </div>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#171b20]">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300"
                                style={{ width: `${app.usedBytes > 0 ? Math.max(2, appPct) : 0}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </section>
        )}
      </div>

      {clearConfirmOpen && (
        <div
          className="profile-overlay fixed inset-0 z-50 grid place-items-center bg-black/75 p-4"
          role="presentation"
          onMouseDown={event => { if (event.target === event.currentTarget && !clearingWall) setClearConfirmOpen(false); }}
        >
          <section role="alertdialog" aria-modal="true" aria-labelledby="clear-wall-title" aria-describedby="clear-wall-description" className="profile-panel w-full max-w-sm rounded-2xl border border-white/[.1] bg-[#101317] p-5 shadow-2xl">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-rose-400/20 bg-rose-400/[0.08] text-rose-300">
              <Trash2 className="h-4 w-4" />
            </div>
            <h2 id="clear-wall-title" className="text-base font-semibold text-[#f0e9df]">Delete all wall chats?</h2>
            <p id="clear-wall-description" className="mt-2 text-xs leading-5 text-[#9a948b]">
              This will permanently clear all {stats?.wallMessages ?? 0} message{stats?.wallMessages === 1 ? '' : 's'} from the Lounge and every chat room. This cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={clearingWall}
                onClick={() => setClearConfirmOpen(false)}
                className="rounded-lg border border-white/[.1] px-3.5 py-2 text-xs font-medium text-[#c8c1b8] transition-colors hover:bg-white/[.05] disabled:opacity-45"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingWall}
                onClick={() => void clearAllWallChats()}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-400 px-3.5 py-2 text-xs font-semibold text-[#261311] transition-colors hover:bg-rose-300 disabled:opacity-60"
              >
                {clearingWall && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                {clearingWall ? 'Clearing…' : 'Delete all'}
              </button>
            </div>
          </section>
        </div>
      )}
      {purgeStorageOpen && (
        <div
          className="profile-overlay fixed inset-0 z-50 grid place-items-center bg-black/75 p-4"
          role="presentation"
          onMouseDown={event => { if (event.target === event.currentTarget && !purgingStorage) setPurgeStorageOpen(false); }}
        >
          <section role="alertdialog" aria-modal="true" aria-labelledby="purge-storage-title" aria-describedby="purge-storage-description" className="profile-panel w-full max-w-sm rounded-2xl border border-white/[.1] bg-[#101317] p-5 shadow-2xl">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-rose-400/20 bg-rose-400/[0.08] text-rose-300">
              <Trash2 className="h-4 w-4" />
            </div>
            <h2 id="purge-storage-title" className="text-base font-semibold text-[#f0e9df]">Delete all stored media files?</h2>
            <p id="purge-storage-description" className="mt-2 text-xs leading-5 text-[#9a948b]">
              This will permanently remove all {storage?.filesCount ?? 0} uploaded image and voice files ({formatStorageSize(storage?.usedBytes ?? 0)}) from storage and detach them from chats. This cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={purgingStorage}
                onClick={() => setPurgeStorageOpen(false)}
                className="rounded-lg border border-white/[.1] px-3.5 py-2 text-xs font-medium text-[#c8c1b8] transition-colors hover:bg-white/[.05] disabled:opacity-45"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={purgingStorage}
                onClick={() => void purgeAllStorageFiles()}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-400 px-3.5 py-2 text-xs font-semibold text-[#261311] transition-colors hover:bg-rose-300 disabled:opacity-60"
              >
                {purgingStorage && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                {purgingStorage ? 'Deleting…' : 'Delete all files'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
