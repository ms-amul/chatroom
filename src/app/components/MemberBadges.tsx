import { BadgeCheck, Crown, Gem, Heart, Medal, Shield, Sparkles, Star } from 'lucide-react';
import { BADGE_LABELS, BADGE_STYLES, type MemberBadge } from '@/lib/badges';

const badgeIcons = {
  commander: Shield,
  king: Crown,
  queen: Crown,
  verified: BadgeCheck,
  vip: Gem,
  top_contributor: Medal,
  mentor: Sparkles,
  early_member: Star,
  supporter: Heart
} satisfies Record<MemberBadge, typeof BadgeCheck>;

export default function MemberBadges({ badges = [], role }: { badges?: string[]; role?: 'user' | 'admin' }) {
  const visible = [...new Set([...(role === 'admin' ? ['admin'] : []), ...badges])].slice(0, 3);
  return <span className="inline-flex flex-wrap items-center gap-1 align-middle">
    {visible.map(value => {
      if (value === 'admin') return <span key={value} className="member-badge animate-badge-glow inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-300/20 to-amber-500/5 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200 ring-1 ring-inset ring-amber-300/20"><Shield className="h-2.5 w-2.5" />Admin</span>;
      if (!Object.prototype.hasOwnProperty.call(BADGE_LABELS, value)) return null;
      const badge = value as MemberBadge;
      const Icon = badgeIcons[badge];
      return <span key={badge} title={BADGE_LABELS[badge]} className={'member-badge animate-badge-glow inline-flex items-center gap-1 rounded-full bg-gradient-to-r px-1.5 py-0.5 text-[9px] font-semibold ring-1 ring-inset ' + BADGE_STYLES[badge]}><Icon className="h-2.5 w-2.5" />{BADGE_LABELS[badge]}</span>;
    })}
    {badges.length > 3 && <span className="text-[9px] text-[#88827b]">+{badges.length - 3}</span>}
  </span>;
}
