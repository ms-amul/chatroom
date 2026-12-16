'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  Bell,
  Clock,
  Dices,
  ExternalLink,
  Gamepad2,
  HardDrive,
  Layers,
  LoaderCircle,
  MessageSquareLock,
  MessageSquareText,
  Palette,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import MemberBadges from '@/app/components/MemberBadges';
import ThemeToggleButton from '@/app/components/ThemeToggleButton';
import UserAvatar from '@/app/components/UserAvatar';
import type { AdminGameEntry, AdminGameSource, AdminGameStatus, AdminGamesSummary } from '@/lib/adminGames';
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
  directMessagesToday?: number;
  roomMessagesToday?: number;
  newUsersToday: number;
  wallMessages?: number;
  directMessages?: number;
  totalRooms?: number;
  staleChatRooms?: number;
  gamesSummary?: AdminGamesSummary;
}

interface ActivityDay {
  date: string;
  newUsers: number;
  messages: number;
}

interface CountryCount {
  country: string;
  users: number;
}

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

type AdminTab = 'overview' | 'games' | 'moderation' | 'accounts';

function formatStorageSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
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

function ActivityChart({ activity }: { activity: ActivityDay[] }) {
  const width = 760;
  const height = 185;
  const padX = 14;
  const padY = 16;
  const max = Math.max(1, ...activity.flatMap(day => [day.newUsers, day.messages]));
  const points = (key: 'newUsers' | 'messages') =>
    activity
      .map((day, index) => {
        const x = padX + (index * (width - padX * 2)) / Math.max(1, activity.length - 1);
        const y = height - padY - (day[key] / max) * (height - padY * 2);
        return `${x},${y}`;
      })
      .join(' ');

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Daily new accounts and chat messages over the last seven days"
        className="h-44 w-full overflow-visible"
      >
        {[0, 1, 2, 3].map(index => (
          <line
            key={index}
            x1={padX}
            x2={width - padX}
            y1={padY + (index * (height - padY * 2)) / 3}
            y2={padY + (index * (height - padY * 2)) / 3}
            stroke="rgba(255,255,255,.07)"
            strokeDasharray="3 6"
          />
        ))}
        <polyline points={points('messages')} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={points('newUsers')} fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {activity.map((day, index) => {
          const x = padX + (index * (width - padX * 2)) / Math.max(1, activity.length - 1);
          return (
            <g key={day.date}>
              <title>
                {new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}:{' '}
                {day.messages} messages, {day.newUsers} new members
              </title>
              <circle cx={x} cy={height - padY - (day.messages / max) * (height - padY * 2)} r="2.8" fill="#38bdf8" />
              <circle cx={x} cy={height - padY - (day.newUsers / max) * (height - padY * 2)} r="2.8" fill="#a78bfa" />
            </g>
          );
        })}
      </svg>
        <div className="mt-1 flex justify-between px-1 text-[10px] text-[var(--text-muted)]">
        <span>
          {activity[0]?.date &&
            new Date(`${activity[0].date}T00:00:00Z`).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC',
            })}
        </span>
        <span>Last 7 days</span>
        <span>
          {activity.at(-1)?.date &&
            new Date(`${activity.at(-1)?.date}T00:00:00Z`).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC',
            })}
        </span>
      </div>
    </div>
  );
}

function GameKindIcon({ source, kind }: { source: AdminGameSource; kind: string }) {
  if (source === 'scribble') return <Palette className="h-4 w-4 text-[var(--accent)]" />;
  if (kind === 'uno') return <Layers className="h-4 w-4 text-rose-400" />;
  if (kind === 'ludo' || kind === 'dice' || kind === 'snakes') return <Dices className="h-4 w-4 text-emerald-400" />;
  if (source === 'live') return <Sparkles className="h-4 w-4 text-sky-400" />;
  return <Gamepad2 className="h-4 w-4 text-[var(--gz-accent-3)]" />;
}

const SOURCE_LABELS: Record<AdminGameSource, string> = {
  live: 'Live Room',
  scribble: 'Scribble',
  dm: 'Personal DM',
  room_msg: 'Chat Room',
};

const STATUS_BADGES: Record<AdminGameStatus, { label: string; cls: string; dot: string }> = {
  running: {
    label: 'Running',
    cls: 'border-[var(--success)]/35 bg-[var(--success)]/12 text-[var(--success)]',
    dot: 'bg-[var(--success)] animate-pulse',
  },
  stale: {
    label: 'Stale',
    cls: 'border-[var(--warning)]/35 bg-[var(--warning)]/12 text-[var(--warning)]',
    dot: 'bg-[var(--warning)]',
  },
  done: {
    label: 'Done',
    cls: 'border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
    dot: 'bg-[var(--text-muted)]',
  },
};

export default function AdminPage() {
  const router = useRouter();
  const [adminId, setAdminId] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [activity, setActivity] = useState<ActivityDay[]>([]);
  const [locations, setLocations] = useState<CountryCount[]>([]);
  const [games, setGames] = useState<AdminGameEntry[]>([]);
  const [gamesSummary, setGamesSummary] = useState<AdminGamesSummary | null>(null);
  const [gameStatusFilter, setGameStatusFilter] = useState<'all' | AdminGameStatus>('all');
  const [gameSourceFilter, setGameSourceFilter] = useState<'all' | 'live' | 'scribble' | 'chat'>('all');
  const [gameSearch, setGameSearch] = useState('');
  const [gameBusyKey, setGameBusyKey] = useState<string | null>(null);
  const [bulkGamesConfirm, setBulkGamesConfirm] = useState<'stale' | 'done' | 'all' | null>(null);
  const [gamesNotice, setGamesNotice] = useState('');

  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearingWall, setClearingWall] = useState(false);
  const [wallNotice, setWallNotice] = useState('');
  const [clearDmConfirmOpen, setClearDmConfirmOpen] = useState(false);
  const [clearingDm, setClearingDm] = useState(false);
  const [dmNotice, setDmNotice] = useState('');
  const [storage, setStorage] = useState<AdminStorage | null>(null);
  const [purgeStorageOpen, setPurgeStorageOpen] = useState(false);
  const [purgingStorage, setPurgingStorage] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastNotice, setBroadcastNotice] = useState('');
  const [chatReturnHref, setChatReturnHref] = useState('/chat?tab=rooms');
  const [error, setError] = useState('');
  const token = typeof window !== 'undefined' ? localStorage.getItem('chatroom-token') : null;

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter(user => user.username.toLowerCase().includes(query));
  }, [search, users]);

  const filteredGames = useMemo(() => {
    const query = gameSearch.trim().toLowerCase();
    return games.filter(item => {
      if (gameStatusFilter !== 'all' && item.status !== gameStatusFilter) return false;
      if (gameSourceFilter === 'live' && item.source !== 'live') return false;
      if (gameSourceFilter === 'scribble' && item.source !== 'scribble') return false;
      if (gameSourceFilter === 'chat' && item.source !== 'dm' && item.source !== 'room_msg') return false;
      if (query) {
        const hay = `${item.title} ${item.subtitle} ${item.players.join(' ')} ${item.winnerName || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [gameSearch, gameSourceFilter, gameStatusFilter, games]);

  const loadAdminData = useCallback(async (authToken: string) => {
    const [usersResponse, overviewResponse, storageResponse, gamesResponse] = await Promise.all([
      fetch('/api/admin/users', { headers: { Authorization: `Bearer ${authToken}` } }),
      fetch('/api/admin/overview', { headers: { Authorization: `Bearer ${authToken}` } }),
      fetch('/api/admin/storage', { headers: { Authorization: `Bearer ${authToken}` } }),
      fetch('/api/admin/games', { headers: { Authorization: `Bearer ${authToken}` } }),
    ]);
    const [usersData, overviewData, storageData, gamesData] = await Promise.all([
      usersResponse.json(),
      overviewResponse.json(),
      storageResponse.json(),
      gamesResponse.json(),
    ]);
    if (!usersResponse.ok || !overviewResponse.ok) {
      throw new Error(usersData.error || overviewData.error || 'Unable to load admin panel.');
    }
    setUsers(usersData.users);
    setStats(overviewData.stats);
    setActivity(overviewData.activity || []);
    setLocations(overviewData.locations || []);
    if (storageResponse.ok && storageData.success) setStorage(storageData.storage);
    if (gamesResponse.ok && gamesData.success) {
      setGames(gamesData.games || []);
      setGamesSummary(gamesData.summary || null);
    }
  }, []);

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
      return '/chat?tab=rooms';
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
  }, [loadAdminData, router]);

  const handleRefresh = async () => {
    if (!token || refreshing) return;
    setRefreshing(true);
    setError('');
    try {
      await loadAdminData(token);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to refresh.');
    } finally {
      setRefreshing(false);
    }
  };

  const updateRole = async (person: AdminUser) => {
    const role = person.role === 'admin' ? 'user' : 'admin';
    setBusyId(person.id);
    setError('');
    try {
      const response = await fetch(`/api/admin/users/${person.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to update role.');
      setUsers(current => current.map(user => (user.id === person.id ? { ...user, role } : user)));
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
        body: JSON.stringify({ badges }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to update badges.');
      setUsers(current => current.map(user => (user.id === person.id ? { ...user, badges: data.user.badges } : user)));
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
        headers: { Authorization: `Bearer ${token}` },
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

  const deleteGameItem = async (item: AdminGameEntry) => {
    const key = `${item.source}:${item.id}`;
    setGameBusyKey(key);
    setError('');
    setGamesNotice('');
    try {
      const response = await fetch(
        `/api/admin/games?source=${encodeURIComponent(item.source)}&id=${encodeURIComponent(item.id)}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to delete game.');
      setGames(data.games || []);
      setGamesSummary(data.summary || null);
      setStats(cur => (cur ? { ...cur, gamesSummary: data.summary } : cur));
      setGamesNotice(`Removed ${item.title}.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setGameBusyKey(null);
    }
  };

  const bulkDeleteGames = async (scope: 'stale' | 'done' | 'all') => {
    setGameBusyKey(`scope:${scope}`);
    setError('');
    setGamesNotice('');
    try {
      const response = await fetch(`/api/admin/games?scope=${encodeURIComponent(scope)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to clean up games.');
      setBulkGamesConfirm(null);
      setGames(data.games || []);
      setGamesSummary(data.summary || null);
      setStats(cur => (cur ? { ...cur, gamesSummary: data.summary } : cur));
      setGamesNotice(`Cleaned up ${data.deletedCount ?? 0} ${scope === 'all' ? '' : `${scope} `}game item(s).`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setGameBusyKey(null);
    }
  };

  const clearAllWallChats = async () => {
    setClearingWall(true);
    setError('');
    setWallNotice('');
    try {
      const response = await fetch('/api/admin/wall-messages', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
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

  const clearAllDirectChats = async () => {
    setClearingDm(true);
    setError('');
    setDmNotice('');
    try {
      const response = await fetch('/api/admin/direct-messages', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to clear personal chats.');
      setClearDmConfirmOpen(false);
      setDmNotice(`Cleared ${data.deletedCount ?? 0} personal direct message${data.deletedCount === 1 ? '' : 's'}.`);
      await loadAdminData(token || '');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Network error.');
    } finally {
      setClearingDm(false);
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

  if (loading) {
    return (
      <main className="grid min-h-[100dvh] place-items-center bg-[var(--background)]">
        <LoaderCircle className="h-6 w-6 animate-spin text-[var(--accent)]" />
      </main>
    );
  }

  const summary = gamesSummary ?? stats?.gamesSummary;
  const storagePct = storage ? Math.min(100, Math.round((storage.usedBytes / Math.max(1, storage.limitBytes)) * 1000) / 10) : 0;

  return (
    <main className="min-h-[100dvh] bg-[var(--background)] px-3.5 py-5 text-[var(--text-primary)] sm:px-7 sm:py-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--accent)]">Goszip Control</p>
              </div>
              <h1 className="text-lg font-bold tracking-tight sm:text-xl">Owner Tracker Console</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggleButton compact />
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className="gz-accent-pill inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Syncing…' : 'Refresh'}</span>
            </button>
            <span className="hidden rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-secondary)] sm:inline-block">
              {users.find(user => user.id === adminId)?.username || 'Owner'}
            </span>
          </div>
        </header>

        {error && (
          <p role="alert" className="mb-4 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs text-[var(--danger)]">
            {error}
          </p>
        )}

        {/* Unified KPI Tracker Strip */}
        <section className="mb-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <article className="ios-glass-panel rounded-2xl p-3.5 sm:p-4">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Members</span>
              <UsersRound className="h-4 w-4 text-[var(--accent)]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums">{stats?.users ?? '—'}</p>
            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--success)]">{stats?.activeUsers ?? 0} online</span> · +{stats?.newUsersToday ?? 0} today
            </p>
          </article>

          <article className="ios-glass-panel rounded-2xl p-3.5 sm:p-4">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Messages</span>
              <MessageSquareText className="h-4 w-4 text-sky-500" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums">{stats?.messagesToday ?? '—'}</p>
            <p className="mt-1 truncate text-[11px] text-[var(--text-secondary)]">
              {stats?.wallMessages ?? 0} wall · {stats?.directMessages ?? 0} active DMs
            </p>
          </article>

          <article
            onClick={() => setActiveTab('games')}
            className="ios-glass-panel cursor-pointer rounded-2xl border-[var(--gz-accent-border)] p-3.5 transition-colors hover:border-[var(--accent)] sm:p-4"
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Games Created</span>
              <Gamepad2 className="h-4 w-4 text-[var(--accent)]" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums">{summary?.total ?? 0}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
              <span className="rounded-md bg-[var(--success)]/15 px-1.5 py-0.5 text-[var(--success)]">{summary?.running ?? 0} live</span>
              <span className="rounded-md bg-[var(--warning)]/15 px-1.5 py-0.5 text-[var(--warning)]">{summary?.stale ?? 0} stale</span>
              <span className="rounded-md bg-[var(--surface-secondary)] px-1.5 py-0.5 text-[var(--text-secondary)]">{summary?.done ?? 0} done</span>
            </div>
          </article>

          <article className="ios-glass-panel rounded-2xl p-3.5 sm:p-4">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Rooms & Storage</span>
              <HardDrive className="h-4 w-4 text-indigo-400" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums">{stats?.totalRooms ?? '—'}</p>
            <p className="mt-1 truncate text-[11px] text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--warning)]">{stats?.staleChatRooms ?? 0} stale rooms</span> · {storagePct}% media
            </p>
          </article>
        </section>

        {/* Console View Tabs */}
        <nav aria-label="Admin sections" className="ios-glass-panel mb-5 flex flex-wrap gap-1.5 rounded-2xl p-1.5">
          {[
            { id: 'overview' as const, label: 'Overview', icon: Activity },
            { id: 'games' as const, label: `Games Tracker (${summary?.total ?? games.length})`, icon: Gamepad2 },
            { id: 'moderation' as const, label: 'Cleanup & Storage', icon: ShieldCheck },
            { id: 'accounts' as const, label: `Accounts (${users.length})`, icon: UserRound },
          ].map(tab => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:flex-none ${
                  active
                    ? 'ios-send-btn shadow'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--glass-bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <tab.icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <section className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(240px,0.9fr)]">
              <article className="ios-glass-panel min-w-0 rounded-2xl p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold">Community Activity</h2>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">7-day daily messages and signups</p>
                  </div>
                  <div className="flex gap-3 text-[10px] text-[var(--text-secondary)]">
                    <span className="flex items-center gap-1.5">
                      <i className="h-2 w-2 rounded-full bg-[#38bdf8]" /> Messages
                    </span>
                    <span className="flex items-center gap-1.5">
                      <i className="h-2 w-2 rounded-full bg-[var(--accent)]" /> New members
                    </span>
                  </div>
                </div>
                {activity.length ? (
                  <ActivityChart activity={activity} />
                ) : (
                  <p className="grid h-44 place-items-center text-xs text-[var(--text-muted)]">Activity appears as members chat.</p>
                )}
              </article>

              <article className="ios-glass-panel rounded-2xl p-4 sm:p-5">
                <div className="mb-3.5">
                  <h2 className="text-sm font-semibold">Member Locations</h2>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">Latest sign-in country breakdown</p>
                </div>
                {locations.length ? (
                  <div className="space-y-2.5">
                    {locations.map(location => (
                      <div key={location.country}>
                        <div className="mb-1 flex justify-between gap-3 text-[11px]">
                          <span className="truncate text-[var(--text-primary)]">{location.country}</span>
                          <span className="tabular-nums text-[var(--text-muted)]">{location.users}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[var(--gz-accent-1)] to-[var(--gz-accent-2)]"
                            style={{ width: `${Math.max(4, (location.users / Math.max(1, locations[0].users)) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-8 text-center text-xs text-[var(--text-muted)]">Location data appears after members sign in.</p>
                )}
              </article>
            </section>

            {/* Quick System Health Breakdown */}
            <section className="grid gap-3 sm:grid-cols-3">
              <article className="ios-glass-panel rounded-2xl p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--success)]">Running & Live</p>
                <p className="mt-1.5 text-xl font-bold">{summary?.running ?? 0} active games</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {summary?.livePeers ?? 0} connected player(s) across {summary?.liveCount ?? 0} live rooms & {summary?.scribbleCount ?? 0} scribble rooms.
                </p>
              </article>
              <article className="ios-glass-panel rounded-2xl p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--warning)]">Stale & Idle</p>
                <p className="mt-1.5 text-xl font-bold">
                  {(summary?.stale ?? 0) + (stats?.staleChatRooms ?? 0)} stale items
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {summary?.stale ?? 0} idle/orphaned games · {stats?.staleChatRooms ?? 0} custom chat rooms inactive &gt;24h.
                </p>
              </article>
              <article className="ios-glass-panel rounded-2xl p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">Completed & Chat Games</p>
                <p className="mt-1.5 text-xl font-bold">{summary?.done ?? 0} finished</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {summary?.chatCount ?? 0} DM/Room embedded games · {stats?.directMessagesToday ?? 0} DMs sent today.
                </p>
              </article>
            </section>
          </div>
        )}

        {/* TAB 2: GAMES & LIVE ROOMS TRACKER */}
        {activeTab === 'games' && (
          <section className="space-y-4">
            <div className="ios-glass-panel rounded-2xl p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                {/* Status Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all' as const, label: `All (${summary?.total ?? games.length})` },
                    { id: 'running' as const, label: `Running (${summary?.running ?? 0})` },
                    { id: 'stale' as const, label: `Stale (${summary?.stale ?? 0})` },
                    { id: 'done' as const, label: `Done (${summary?.done ?? 0})` },
                  ].map(pill => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setGameStatusFilter(pill.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        gameStatusFilter === pill.id
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--glass-border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {/* Bulk Cleanup Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(gameBusyKey) || (summary?.stale ?? 0) === 0}
                    onClick={() => setBulkGamesConfirm('stale')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--warning)]/35 bg-[var(--warning)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--warning)] transition-colors hover:bg-[var(--warning)]/20 disabled:opacity-40"
                  >
                    <Clock className="h-3.5 w-3.5" /> Purge Stale ({summary?.stale ?? 0})
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(gameBusyKey) || (summary?.done ?? 0) === 0}
                    onClick={() => setBulkGamesConfirm('done')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-hover)] disabled:opacity-40"
                  >
                    <Trophy className="h-3.5 w-3.5" /> Clear Done ({summary?.done ?? 0})
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(gameBusyKey) || games.length === 0}
                    onClick={() => setBulkGamesConfirm('all')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--danger)] transition-colors hover:bg-[var(--danger)]/20 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete All
                  </button>
                </div>
              </div>

              {/* Source Filter + Search */}
              <div className="mt-3 flex flex-col gap-2.5 border-t border-[var(--glass-border)] pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: 'All sources' },
                    { id: 'live' as const, label: `Live Rooms (${summary?.liveCount ?? 0})` },
                    { id: 'scribble' as const, label: `Scribble (${summary?.scribbleCount ?? 0})` },
                    { id: 'chat' as const, label: `Chat Games (${summary?.chatCount ?? 0})` },
                  ].map(src => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => setGameSourceFilter(src.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        gameSourceFilter === src.id
                          ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--glass-bg-hover)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {src.label}
                    </button>
                  ))}
                </div>

                <label className="relative block w-full sm:max-w-[260px]">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    value={gameSearch}
                    onChange={e => setGameSearch(e.target.value)}
                    placeholder="Filter by game, player, winner…"
                    className="h-9 w-full rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                  />
                </label>
              </div>

              {gamesNotice && (
                <p role="status" className="mt-3 text-xs font-medium text-[var(--success)]">
                  {gamesNotice}
                </p>
              )}
            </div>

            {filteredGames.length === 0 ? (
              <div className="ios-glass-panel rounded-2xl px-5 py-12 text-center">
                <Gamepad2 className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
                <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)]">No matching games or live rooms right now.</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">Active Live games, Scribble rooms, and DM/Room games appear here automatically.</p>
              </div>
            ) : (
              <div className="grid gap-2.5 md:grid-cols-2">
                {filteredGames.map(item => {
                  const key = `${item.source}:${item.id}`;
                  const badge = STATUS_BADGES[item.status];
                  const isBusy = gameBusyKey === key;
                  return (
                    <article
                      key={key}
                      className="ios-glass-panel flex flex-col justify-between gap-3 rounded-2xl p-3.5 transition-colors hover:border-[var(--accent)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)]">
                            <GameKindIcon source={item.source} kind={item.kind} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">{item.title}</h3>
                              <span className="rounded-md border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                                {SOURCE_LABELS[item.source]}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">{item.subtitle}</p>
                          </div>
                        </div>

                        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                          {badge.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--glass-border)] pt-2.5 text-[11px]">
                        <div className="min-w-0 flex-1 text-[var(--text-secondary)]">
                          <span className="block truncate">
                            {item.players.length > 0 ? item.players.join(', ') : `${item.playerCount} player(s)`}
                            {item.winnerName && <span className="ml-2 font-semibold text-[var(--success)]">· 🏆 {item.winnerName}</span>}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">Updated {timeAgo(item.updatedAt)}</span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {item.href && (
                            <Link
                              href={item.href}
                              title="Open game room"
                              aria-label={`Open ${item.title}`}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Open
                            </Link>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void deleteGameItem(item)}
                            title={`Delete ${item.title}`}
                            aria-label={`Delete ${item.title}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-2.5 text-[11px] font-semibold text-[var(--danger)] transition-colors hover:bg-[var(--danger)]/20 disabled:opacity-45"
                          >
                            {isBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                            Delete
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: MODERATION, BROADCAST, CLEAR CHATS & STORAGE */}
        {activeTab === 'moderation' && (
          <div className="space-y-4">
            {/* Broadcast Announcement */}
            <section className="ios-glass-panel rounded-2xl border-[var(--gz-accent-border)] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--accent)]" />
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">Announcements</p>
              </div>
              <h2 className="mt-1 text-sm font-semibold">Broadcast push notification</h2>
              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">Send an instant push alert and banner to all active members.</p>
              <form onSubmit={sendBroadcast} className="mt-3.5 space-y-2.5">
                <input
                  value={broadcastTitle}
                  onChange={event => setBroadcastTitle(event.target.value)}
                  maxLength={80}
                  placeholder="Title (optional, defaults to Goszip Announcement)"
                  className="h-10 w-full rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-3 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                />
                <textarea
                  required
                  rows={2}
                  maxLength={240}
                  value={broadcastBody}
                  onChange={event => setBroadcastBody(event.target.value)}
                  placeholder="Write announcement (up to 240 characters)…"
                  className="w-full resize-none rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] p-3 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {broadcastNotice ? (
                    <p role="status" className="text-xs font-medium text-[var(--success)]">
                      {broadcastNotice}
                    </p>
                  ) : (
                    <span className="text-[11px] text-[var(--text-muted)]">{broadcastBody.length}/240</span>
                  )}
                  <button
                    type="submit"
                    disabled={broadcastSending || !broadcastBody.trim()}
                    className="ios-send-btn inline-flex h-9 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold disabled:opacity-45"
                  >
                    {broadcastSending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    Send broadcast
                  </button>
                </div>
              </form>
            </section>

            {/* Chat Cleanup Controls (Wall Chats + Personal DMs) */}
            <section className="grid gap-4 md:grid-cols-2">
              <article className="ios-glass-panel flex flex-col justify-between gap-4 rounded-2xl border-[var(--danger)]/25 p-4 sm:p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <MessageSquareText className="h-4 w-4 text-[var(--danger)]" />
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--danger)]">Room Moderation</p>
                  </div>
                  <h2 className="mt-1 text-sm font-semibold">Clear all wall chats</h2>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-secondary)]">
                    Delete every message across Lounge and all chat rooms ({stats?.wallMessages ?? 0} active) along with room media.
                  </p>
                  {wallNotice && (
                    <p role="status" className="mt-2 text-xs font-medium text-[var(--success)]">
                      {wallNotice}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setClearConfirmOpen(true)}
                  disabled={clearingWall}
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-4 text-xs font-semibold text-[var(--danger)] transition-colors hover:bg-[var(--danger)]/20 disabled:opacity-45"
                >
                  {clearingWall ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  Delete all wall chats
                </button>
              </article>

              <article className="ios-glass-panel flex flex-col justify-between gap-4 rounded-2xl border-[var(--danger)]/25 p-4 sm:p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <MessageSquareLock className="h-4 w-4 text-[var(--danger)]" />
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--danger)]">Personal DM Cleanup</p>
                  </div>
                  <h2 className="mt-1 text-sm font-semibold">Clear all personal chats</h2>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--text-secondary)]">
                    Permanently purge all 1-to-1 direct messages and DM media across every user ({stats?.directMessages ?? 0} active).
                  </p>
                  {dmNotice && (
                    <p role="status" className="mt-2 text-xs font-medium text-[var(--success)]">
                      {dmNotice}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setClearDmConfirmOpen(true)}
                  disabled={clearingDm}
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-4 text-xs font-semibold text-[var(--danger)] transition-colors hover:bg-[var(--danger)]/20 disabled:opacity-45"
                >
                  {clearingDm ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  Clear all personal chats
                </button>
              </article>
            </section>

            {/* Media Storage */}
            {storage && (
              <section className="ios-glass-panel rounded-2xl p-4 sm:p-5">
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
                      ? 'from-rose-500 to-orange-500'
                      : rawPct >= 65
                        ? 'from-violet-500 to-blue-500'
                        : 'from-[var(--gz-accent-1)] to-emerald-500';

                  return (
                    <>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <HardDrive className="h-4 w-4 text-[var(--accent)]" />
                            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                              Media storage · {providerLabel}
                            </p>
                          </div>
                          <h2 className="mt-1 text-sm font-semibold">
                            {formatStorageSize(storage.usedBytes)} used of {formatStorageSize(storage.limitBytes)} ({rawPct}%)
                          </h2>
                          <p className="mt-1 text-[11px] leading-5 text-[var(--text-secondary)]">
                            {storage.filesCount} file{storage.filesCount === 1 ? '' : 's'} ({storage.roomFilesCount} room ·{' '}
                            {storage.dmFilesCount} DM). Auto-prunes before {formatStorageSize(storage.capBytes)}.
                          </p>
                          {storageNotice && (
                            <p role="status" className="mt-2 text-xs font-medium text-[var(--success)]">
                              {storageNotice}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setPurgeStorageOpen(true)}
                          disabled={purgingStorage}
                          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3.5 text-xs font-semibold text-[var(--danger)] transition-colors hover:bg-[var(--danger)]/20 disabled:opacity-45"
                        >
                          {purgingStorage ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          Delete all stored files
                        </button>
                      </div>

                      <div className="mt-3.5">
                        <div className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--glass-border)] bg-[var(--surface-secondary)]">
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
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                          <span>0 B</span>
                          <span>Auto-prune cap: {formatStorageSize(storage.capBytes)}</span>
                          <span>{formatStorageSize(storage.limitBytes)}</span>
                        </div>
                      </div>

                      {storage.apps && storage.apps.length > 0 && (
                        <div className="mt-4 grid gap-2.5 border-t border-[var(--glass-border)] pt-4 sm:grid-cols-2">
                          {storage.apps.map(app => {
                            const appPct = Math.min(100, Math.round((app.usedBytes / Math.max(1, app.limitBytes)) * 1000) / 10);
                            return (
                              <div key={app.appId} className="ios-glass-tile rounded-xl p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold">{app.label}</p>
                                    <p className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                                      {formatStorageSize(app.usedBytes)} · {app.filesUploaded} file{app.filesUploaded === 1 ? '' : 's'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={purgingStorage}
                                    onClick={() => void purgeAllStorageFiles(app.appId)}
                                    className="shrink-0 rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-2.5 py-1 text-[10px] font-medium text-[var(--danger)] hover:bg-[var(--danger)]/20 disabled:opacity-45"
                                  >
                                    Clean up
                                  </button>
                                </div>
                                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[var(--gz-accent-1)] to-[var(--gz-accent-2)]"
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
        )}

        {/* TAB 4: ACCOUNTS */}
        {activeTab === 'accounts' && (
          <section className="ios-glass-panel overflow-hidden rounded-2xl">
            <div className="flex flex-col gap-3 border-b border-[var(--glass-border)] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <h2 className="text-sm font-semibold">Accounts</h2>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">Manage badges, owner access, and remove accounts with history.</p>
              </div>
              <label className="relative block w-full sm:max-w-[270px]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Search accounts"
                  className="h-9 w-full rounded-xl border border-[var(--glass-border)] bg-[var(--surface-secondary)] pl-9 pr-3 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                />
              </label>
            </div>
            <div className="grid gap-2.5 p-3 sm:grid-cols-2 sm:p-4">
              {filteredUsers.length === 0 ? (
                <p className="col-span-full px-5 py-10 text-center text-sm text-[var(--text-secondary)]">No accounts found.</p>
              ) : (
                filteredUsers.map(person => (
                  <article key={person.id} className="ios-glass-tile min-w-0 rounded-2xl p-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar username={person.username} src={person.profileImage} gender={person.gender} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                          <MemberBadges badges={person.badges} role={person.role} />
                          <p className="min-w-0 break-words text-sm font-semibold">{person.username}</p>
                          {!hasAdminAccess(person) && (
                            <span className="rounded-md bg-[var(--surface-secondary)] px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[var(--text-secondary)]">Member</span>
                          )}
                        </div>
                        <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                          Joined {new Date(person.createdAt).toLocaleDateString()} <span className="px-1 opacity-60">·</span> Active{' '}
                          {timeAgo(person.lastActive)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--glass-border)] pt-3">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        {person.badges.slice(0, 1).map(badge => (
                          <button
                            key={badge}
                            type="button"
                            disabled={busyId === person.id}
                            onClick={() => void saveBadges(person, [])}
                            title={`Remove ${BADGE_LABELS[badge as MemberBadge] || badge}`}
                            className="group flex items-center gap-1 rounded-full transition-opacity hover:opacity-70 disabled:opacity-40"
                          >
                            <MemberBadges badges={[badge]} variant="pill" />
                            <X className="h-2.5 w-2.5 text-[var(--text-muted)]" />
                          </button>
                        ))}
                        <select
                          aria-label={`Grant a badge to ${person.username}`}
                          value=""
                          disabled={busyId === person.id}
                          onChange={event => grantBadge(person, event.target.value)}
                          className="h-7 rounded-lg border border-[var(--glass-border)] bg-[var(--surface-secondary)] px-2 text-[10px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)] disabled:opacity-40"
                        >
                          <option value="">Grant badge</option>
                          {MEMBER_BADGES.filter(badge => person.badges[0] !== badge).map(badge => (
                            <option key={badge} value={badge}>
                              {BADGE_LABELS[badge]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          disabled={busyId === person.id || person.id === adminId}
                          onClick={() => updateRole(person)}
                          className="rounded-lg border border-[var(--glass-border)] px-2.5 py-1.5 text-[10px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-hover)] disabled:opacity-40"
                        >
                          {busyId === person.id ? 'Saving…' : person.role === 'admin' ? 'Remove owner' : 'Make owner'}
                        </button>
                        <button
                          disabled={busyId === person.id || person.id === adminId}
                          onClick={() => deleteUser(person)}
                          aria-label={`Delete ${person.username}`}
                          title="Delete account"
                          className="rounded-lg border border-[var(--danger)]/30 p-1.5 text-[var(--danger)] transition-colors hover:bg-[var(--danger)]/15 disabled:opacity-40"
                        >
                          {busyId === person.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        )}
      </div>

      {/* Confirm Clear Wall Chats */}
      {clearConfirmOpen && (
        <div
          className="profile-overlay fixed inset-0 z-50 grid place-items-center p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !clearingWall) setClearConfirmOpen(false);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="clear-wall-title"
            aria-describedby="clear-wall-description"
            className="ios-glass-panel w-full max-w-sm rounded-2xl p-5 shadow-2xl"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/12 text-[var(--danger)]">
              <Trash2 className="h-4 w-4" />
            </div>
            <h2 id="clear-wall-title" className="text-base font-semibold">Delete all wall chats?</h2>
            <p id="clear-wall-description" className="mt-1.5 text-xs leading-5 text-[var(--text-secondary)]">
              This will permanently clear all {stats?.wallMessages ?? 0} wall message{stats?.wallMessages === 1 ? '' : 's'} from Lounge and all chat rooms.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={clearingWall}
                onClick={() => setClearConfirmOpen(false)}
                className="rounded-xl border border-[var(--glass-border)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] disabled:opacity-45"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingWall}
                onClick={() => void clearAllWallChats()}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--danger)] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
              >
                {clearingWall && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                {clearingWall ? 'Clearing…' : 'Delete all'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Confirm Clear Personal DMs */}
      {clearDmConfirmOpen && (
        <div
          className="profile-overlay fixed inset-0 z-50 grid place-items-center p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !clearingDm) setClearDmConfirmOpen(false);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="clear-dm-title"
            aria-describedby="clear-dm-description"
            className="ios-glass-panel w-full max-w-sm rounded-2xl p-5 shadow-2xl"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/12 text-[var(--danger)]">
              <MessageSquareLock className="h-4 w-4" />
            </div>
            <h2 id="clear-dm-title" className="text-base font-semibold">Clear all personal chats?</h2>
            <p id="clear-dm-description" className="mt-1.5 text-xs leading-5 text-[var(--text-secondary)]">
              This will permanently delete all {stats?.directMessages ?? 0} direct message{stats?.directMessages === 1 ? '' : 's'} and DM attachments across all users.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={clearingDm}
                onClick={() => setClearDmConfirmOpen(false)}
                className="rounded-xl border border-[var(--glass-border)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] disabled:opacity-45"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingDm}
                onClick={() => void clearAllDirectChats()}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--danger)] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
              >
                {clearingDm && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                {clearingDm ? 'Clearing…' : 'Clear all DMs'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Confirm Bulk Game Cleanup */}
      {bulkGamesConfirm && (
        <div
          className="profile-overlay fixed inset-0 z-50 grid place-items-center p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !gameBusyKey) setBulkGamesConfirm(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="purge-games-title"
            aria-describedby="purge-games-description"
            className="ios-glass-panel w-full max-w-sm rounded-2xl p-5 shadow-2xl"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/12 text-[var(--danger)]">
              <Gamepad2 className="h-4 w-4" />
            </div>
            <h2 id="purge-games-title" className="text-base font-semibold">
              {bulkGamesConfirm === 'stale'
                ? 'Purge stale games & rooms?'
                : bulkGamesConfirm === 'done'
                  ? 'Clear completed games?'
                  : 'Delete all created games?'}
            </h2>
            <p id="purge-games-description" className="mt-1.5 text-xs leading-5 text-[var(--text-secondary)]">
              {bulkGamesConfirm === 'stale'
                ? `Removes ${summary?.stale ?? 0} stale/idle games across Live rooms, Scribble lobbies, and chats.`
                : bulkGamesConfirm === 'done'
                  ? `Removes ${summary?.done ?? 0} finished games and ended Scribble rooms.`
                  : `Permanently deletes all ${summary?.total ?? 0} tracked Live games, Scribble rooms, and chat game messages.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(gameBusyKey)}
                onClick={() => setBulkGamesConfirm(null)}
                className="rounded-xl border border-[var(--glass-border)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] disabled:opacity-45"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(gameBusyKey)}
                onClick={() => void bulkDeleteGames(bulkGamesConfirm)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--danger)] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
              >
                {gameBusyKey && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                Confirm
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Confirm Purge Storage */}
      {purgeStorageOpen && (
        <div
          className="profile-overlay fixed inset-0 z-50 grid place-items-center p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !purgingStorage) setPurgeStorageOpen(false);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="purge-storage-title"
            aria-describedby="purge-storage-description"
            className="ios-glass-panel w-full max-w-sm rounded-2xl p-5 shadow-2xl"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/12 text-[var(--danger)]">
              <Trash2 className="h-4 w-4" />
            </div>
            <h2 id="purge-storage-title" className="text-base font-semibold">Delete all stored media files?</h2>
            <p id="purge-storage-description" className="mt-1.5 text-xs leading-5 text-[var(--text-secondary)]">
              This will permanently remove all {storage?.filesCount ?? 0} uploaded files ({formatStorageSize(storage?.usedBytes ?? 0)}) from storage.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={purgingStorage}
                onClick={() => setPurgeStorageOpen(false)}
                className="rounded-xl border border-[var(--glass-border)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)] disabled:opacity-45"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={purgingStorage}
                onClick={() => void purgeAllStorageFiles()}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--danger)] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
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
