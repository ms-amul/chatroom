'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Activity, ArrowLeft, LoaderCircle, MessageSquareText, Search, ShieldCheck, Trash2, UserRound, UsersRound, X } from 'lucide-react';
import MemberBadges from '@/app/components/MemberBadges';
import UserAvatar from '@/app/components/UserAvatar';
import { BADGE_LABELS, MEMBER_BADGES, type MemberBadge } from '@/lib/badges';

interface AdminUser {
  id: string;
  username: string;
  role: 'user' | 'admin';
  createdAt: string;
  lastActive: string | null;
  profileImage?: string;
  badges: string[];
  dateOfBirth?: string | null;
  birthdayVisible?: boolean;
}

interface AdminStats {
  users: number;
  activeUsers: number;
  messagesToday: number;
  newUsersToday: number;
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
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const token = typeof window !== 'undefined' ? localStorage.getItem('chatroom-token') : null;

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter(user => user.username.includes(query));
  }, [search, users]);

  const loadAdminData = async (authToken: string) => {
    const [usersResponse, overviewResponse] = await Promise.all([
      fetch('/api/admin/users', { headers: { Authorization: `Bearer ${authToken}` } }),
      fetch('/api/admin/overview', { headers: { Authorization: `Bearer ${authToken}` } })
    ]);
    const [usersData, overviewData] = await Promise.all([usersResponse.json(), overviewResponse.json()]);
    if (!usersResponse.ok || !overviewResponse.ok) throw new Error(usersData.error || overviewData.error || 'Unable to load admin panel.');
    setUsers(usersData.users);
    setStats(overviewData.stats);
  };

  useEffect(() => {
    const authToken = localStorage.getItem('chatroom-token');
    if (!authToken) {
      router.replace('/');
      return;
    }
    fetch('/api/auth/session', { headers: { Authorization: `Bearer ${authToken}` } })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.user?.role !== 'admin') throw new Error('Admin access required.');
        setAdminId(data.user.id);
        await loadAdminData(authToken);
      })
      .catch(() => router.replace('/'))
      .finally(() => setLoading(false));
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
    if (!value || !MEMBER_BADGES.includes(value as MemberBadge) || person.badges.includes(value)) return;
    void saveBadges(person, [...person.badges, value]);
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

  if (loading) return <main className="grid min-h-[100dvh] place-items-center bg-[#090b0e]"><LoaderCircle className="h-6 w-6 animate-spin text-[#efa64b]" /></main>;

  return (
    <main className="min-h-[100dvh] bg-[#090b0e] px-4 py-6 text-[#eee9e2] sm:px-7 sm:py-9">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="Back to Chatroom" className="rounded-lg border border-white/[0.08] p-2 text-[#aaa39a] transition-colors hover:bg-white/[0.04] hover:text-white"><ArrowLeft className="h-4 w-4" /></Link>
            <div>
              <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#efa64b]" /><p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-[#c8874e]">Chatroom</p></div>
              <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">Admin</h1>
            </div>
          </div>
          <p className="hidden text-xs text-[#8e8982] sm:block">Signed in as {users.find(user => user.id === adminId)?.username || 'administrator'}</p>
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
          <div className="divide-y divide-white/[0.06]">
            {filteredUsers.length === 0 ? <p className="px-5 py-10 text-center text-sm text-[#8e8982]">No accounts found.</p> : filteredUsers.map(person => (
              <article key={person.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <UserAvatar username={person.username} src={person.profileImage} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <MemberBadges badges={person.badges} role={person.role} />
                      <p className="truncate text-sm font-medium">{person.username}</p>
                      <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${person.role === 'admin' ? 'bg-orange-400/10 text-[#efad61]' : 'bg-white/[0.06] text-[#9b958d]'}`}>{person.role}</span>
                    </div>
                    <p className="mt-1 text-[10px] text-[#817c75]">Joined {new Date(person.createdAt).toLocaleDateString()} · Active {timeAgo(person.lastActive)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {person.badges.map(badge => <button key={badge} type="button" disabled={busyId === person.id} onClick={() => void saveBadges(person, person.badges.filter(item => item !== badge))} title={`Remove ${BADGE_LABELS[badge as MemberBadge] || badge}`} className="group flex items-center gap-1 rounded-full transition-opacity hover:opacity-70 disabled:opacity-40"><MemberBadges badges={[badge]} /><X className="h-2.5 w-2.5 text-[#817c75]" /></button>)}
                      <select aria-label={`Grant a badge to ${person.username}`} value="" disabled={busyId === person.id} onChange={event => grantBadge(person, event.target.value)} className="h-6 rounded-full border border-white/[0.08] bg-[#171b20] px-2 text-[9px] text-[#c5bfb7] outline-none focus:border-orange-400/40 disabled:opacity-40">
                        <option value="">+ Grant badge</option>
                        {MEMBER_BADGES.filter(badge => !person.badges.includes(badge)).map(badge => <option key={badge} value={badge}>{BADGE_LABELS[badge]}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 pl-12 sm:pl-0">
                  <button disabled={busyId === person.id || person.id === adminId} onClick={() => updateRole(person)} className="rounded-lg border border-white/[0.09] px-3 py-2 text-[11px] font-medium text-[#c5bfb7] transition-colors hover:bg-white/[0.04] disabled:opacity-40">
                    {busyId === person.id ? 'Saving…' : person.role === 'admin' ? 'Remove admin' : 'Make admin'}
                  </button>
                  <button disabled={busyId === person.id || person.id === adminId} onClick={() => deleteUser(person)} aria-label={`Delete ${person.username}`} className="rounded-lg border border-rose-400/15 p-2 text-rose-300 transition-colors hover:bg-rose-400/[0.08] disabled:opacity-40">
                    {busyId === person.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
