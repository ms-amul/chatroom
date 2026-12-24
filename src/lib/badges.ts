export const MEMBER_BADGES = [
  'commander', 'queen', 'verified', 'vip',
  'top_contributor', 'mentor', 'early_member', 'assistant', 'moderator'
] as const;

export type MemberBadge = typeof MEMBER_BADGES[number];

export const BADGE_LABELS: Record<MemberBadge, string> = {
  commander: 'Commander',
  queen: 'Queen',
  verified: 'Verified',
  vip: 'VIP',
  top_contributor: 'Top contributor',
  mentor: 'Mentor',
  early_member: 'Early member',
  assistant: 'Assistant',
  moderator: 'Moderator'
};

export const OWNER_ASSET = '/roles/owner.gif';

export const BADGE_ASSETS: Record<MemberBadge, string> = {
  commander: '/roles/commander.gif',
  queen: '/roles/queen.gif',
  verified: '/roles/verified.gif',
  vip: '/roles/vip.gif',
  top_contributor: '/roles/top_contributor.gif',
  mentor: '/roles/mentor.gif',
  early_member: '/roles/early_member.gif',
  assistant: '/roles/assistant.gif',
  moderator: '/roles/moderator.gif'
};

export const BADGE_STYLES: Record<MemberBadge, string> = {
  commander: 'from-slate-400/15 to-slate-200/5 text-slate-200 ring-slate-300/15',
  queen: 'from-fuchsia-300/15 to-rose-400/5 text-pink-200 ring-pink-300/20',
  verified: 'from-sky-300/20 to-cyan-400/5 text-sky-200 ring-sky-300/20',
  vip: 'from-orange-300/20 to-amber-500/5 text-orange-200 ring-orange-300/20',
  top_contributor: 'from-emerald-300/15 to-teal-400/5 text-emerald-200 ring-emerald-300/15',
  mentor: 'from-violet-300/15 to-indigo-400/5 text-violet-200 ring-violet-300/15',
  early_member: 'from-cyan-300/15 to-blue-400/5 text-cyan-200 ring-cyan-300/15',
  assistant: 'from-blue-300/15 to-indigo-400/5 text-blue-200 ring-blue-300/15',
  moderator: 'from-rose-300/15 to-red-400/5 text-rose-200 ring-rose-300/15'
};

const RANK_PRIORITY_ORDER: MemberBadge[] = [
  'queen',
  'commander',
  'verified',
  'vip',
  'top_contributor',
  'mentor',
  'early_member'
];

export function canViewIpInfo(account?: { role?: string | null; badges?: string[] | null } | null): boolean {
  return hasAdminAccess(account) || Boolean(account?.badges?.some(badge => badge === 'assistant' || badge === 'moderator'));
}

export function canUseAutoReply(account?: { role?: string | null; badges?: string[] | null } | null): boolean {
  return canViewIpInfo(account);
}

export function hasAdminAccess(account?: { role?: string | null; badges?: string[] | null } | null): boolean {
  if (!account) return false;
  return account.role === 'admin' || Boolean(account.badges?.includes('queen'));
}

export function getUserRankPriority(user: { role?: string; badges?: string[] }): number {
  if (user.role === 'admin') return 0;
  const activeBadge = (user.badges || []).find(badge => Object.prototype.hasOwnProperty.call(BADGE_LABELS, badge));
  if (!activeBadge) return 999;
  const idx = RANK_PRIORITY_ORDER.indexOf(activeBadge as MemberBadge);
  return idx === -1 ? 998 : idx + 1;
}

export function sortUsersByRank<T extends { role?: string; badges?: string[]; username: string }>(users: T[]): T[] {
  return [...users].sort((left, right) =>
    getUserRankPriority(left) - getUserRankPriority(right) || left.username.localeCompare(right.username)
  );
}
