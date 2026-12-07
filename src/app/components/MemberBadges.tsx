import { BadgeCheck, Crown, Gem, HandHeart, Heart, Medal, Shield, Sparkles, Star } from 'lucide-react';
import { BADGE_LABELS, BADGE_STYLES, type MemberBadge } from '@/lib/badges';

const badgeIcons = {
  commander: Shield,
  king: Crown,
  queen: Heart,
  verified: BadgeCheck,
  vip: Gem,
  top_contributor: Medal,
  mentor: Sparkles,
  early_member: Star,
  supporter: HandHeart
} satisfies Record<MemberBadge, typeof BadgeCheck>;

export default function MemberBadges({ badges = [], role }: { badges?: string[]; role?: 'user' | 'admin' }) {
  const visible = role === 'admin'
    ? ['admin']
    : [...new Set(badges)].filter(value => Object.prototype.hasOwnProperty.call(BADGE_LABELS, value)).slice(0, 1);

  if (visible.length === 0) return null;

  return <span className="inline-flex flex-wrap items-center gap-1 align-middle">
    {visible.map(value => {
      if (value === 'admin') return <span key={value} title="Owner" aria-label="Owner" className="member-badge badge-admin inline-flex h-[18px] items-center gap-1 rounded-full bg-gradient-to-r from-orange-300/20 to-amber-500/5 px-1.5 text-[8px] font-bold leading-none text-amber-100 ring-1 ring-inset ring-amber-300/25"><Shield className="h-2.5 w-2.5 animate-rank-pulse" />Owner</span>;
      const badge = value as MemberBadge;
      const Icon = badgeIcons[badge];
      const iconMotion = badge === 'king' ? 'animate-crown-shine' : badge === 'queen' ? 'animate-heartbeat' : badge === 'commander' || badge === 'supporter' ? 'animate-rank-pulse' : badge === 'vip' ? 'animate-gem-float' : badge === 'verified' ? 'animate-verified-glint' : 'animate-soft-spark';
      return <span key={badge} title={BADGE_LABELS[badge]} aria-label={BADGE_LABELS[badge]} className={'member-badge badge-' + badge + ' animate-badge-glow inline-flex h-[18px] items-center gap-1 rounded-full bg-gradient-to-r px-1.5 text-[8px] font-semibold leading-none ring-1 ring-inset ' + BADGE_STYLES[badge]}><Icon className={'h-2.5 w-2.5 ' + iconMotion} />{badge === 'verified' ? 'Verified' : BADGE_LABELS[badge] === 'Top contributor' ? 'Top' : BADGE_LABELS[badge] === 'Early member' ? 'Early' : BADGE_LABELS[badge]}</span>;
    })}
  </span>;
}
