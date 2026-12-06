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
      if (value === 'admin') return <span key={value} title="Admin" aria-label="Admin" className="member-badge animate-badge-glow inline-flex h-[17px] items-center gap-0.5 rounded-full bg-gradient-to-r from-orange-300/20 to-amber-500/5 px-1 text-[8px] font-semibold leading-none text-amber-200 ring-1 ring-inset ring-amber-300/20"><Shield className="h-2.5 w-2.5 animate-rank-pulse" />ADM</span>;
      if (!Object.prototype.hasOwnProperty.call(BADGE_LABELS, value)) return null;
      const badge = value as MemberBadge;
      const Icon = badgeIcons[badge];
      const iconMotion = badge === 'king' || badge === 'queen' ? 'animate-crown-shine' : badge === 'commander' ? 'animate-rank-pulse' : badge === 'vip' ? 'animate-gem-float' : badge === 'verified' ? 'animate-verified-glint' : badge === 'supporter' ? 'animate-heartbeat' : 'animate-soft-spark';
      return <span key={badge} title={BADGE_LABELS[badge]} aria-label={BADGE_LABELS[badge]} className={'member-badge animate-badge-glow inline-flex h-[17px] items-center gap-0.5 rounded-full bg-gradient-to-r px-1 text-[8px] font-semibold leading-none ring-1 ring-inset ' + BADGE_STYLES[badge]}>{badge === 'queen' ? <Heart className="h-2 w-2 animate-heartbeat" /> : null}<Icon className={'h-2.5 w-2.5 ' + iconMotion} />{badge === 'verified' ? null : BADGE_LABELS[badge] === 'Top contributor' ? 'Top' : BADGE_LABELS[badge] === 'Early member' ? 'Early' : BADGE_LABELS[badge]}</span>;
    })}
    {badges.length > 3 && <span className="text-[9px] text-[#88827b]">+{badges.length - 3}</span>}
  </span>;
}
