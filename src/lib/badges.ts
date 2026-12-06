export const MEMBER_BADGES = [
  'commander', 'king', 'queen', 'verified', 'vip',
  'top_contributor', 'mentor', 'early_member', 'supporter'
] as const;

export type MemberBadge = typeof MEMBER_BADGES[number];

export const BADGE_LABELS: Record<MemberBadge, string> = {
  commander: 'Commander',
  king: 'King',
  queen: 'Queen',
  verified: 'Verified',
  vip: 'VIP',
  top_contributor: 'Top contributor',
  mentor: 'Mentor',
  early_member: 'Early member',
  supporter: 'Supporter'
};

export const BADGE_STYLES: Record<MemberBadge, string> = {
  commander: 'from-slate-400/15 to-slate-200/5 text-slate-200 ring-slate-300/15',
  king: 'from-amber-300/20 to-yellow-500/5 text-amber-200 ring-amber-300/20',
  queen: 'from-fuchsia-300/15 to-rose-400/5 text-pink-200 ring-pink-300/20',
  verified: 'from-sky-300/20 to-cyan-400/5 text-sky-200 ring-sky-300/20',
  vip: 'from-orange-300/20 to-amber-500/5 text-orange-200 ring-orange-300/20',
  top_contributor: 'from-emerald-300/15 to-teal-400/5 text-emerald-200 ring-emerald-300/15',
  mentor: 'from-violet-300/15 to-indigo-400/5 text-violet-200 ring-violet-300/15',
  early_member: 'from-cyan-300/15 to-blue-400/5 text-cyan-200 ring-cyan-300/15',
  supporter: 'from-rose-300/15 to-orange-400/5 text-rose-200 ring-rose-300/15'
};
