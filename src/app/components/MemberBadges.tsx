import SmartImage from '@/app/components/SmartImage';
import { BADGE_ASSETS, BADGE_LABELS, BADGE_STYLES, OWNER_ASSET, type MemberBadge } from '@/lib/badges';

interface MemberBadgesProps {
  badges?: string[];
  role?: 'user' | 'admin';
  variant?: 'icon' | 'pill';
  size?: 'xs' | 'sm';
}

export default function MemberBadges({
  badges = [],
  role,
  variant = 'icon',
  size = 'sm'
}: MemberBadgesProps) {
  const visible = role === 'admin'
    ? ['admin']
    : [...new Set(badges)].filter(value => Object.prototype.hasOwnProperty.call(BADGE_LABELS, value)).slice(0, 1);

  if (visible.length === 0) return null;

  const iconSize = size === 'xs' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const iconPx = size === 'xs' ? 14 : 16;

  return (
    <span className="inline-flex shrink-0 items-center gap-1 align-middle">
      {visible.map(value => {
        const isAdmin = value === 'admin';
        const badge = value as MemberBadge;
        const label = isAdmin ? 'Owner' : BADGE_LABELS[badge];
        const asset = isAdmin ? OWNER_ASSET : BADGE_ASSETS[badge];

        if (variant === 'icon') {
          return (
            <span
              key={value}
              title={label}
              aria-label={label}
              className="inline-flex shrink-0 items-center justify-center"
            >
              <SmartImage
                src={asset}
                alt={label}
                width={iconPx}
                height={iconPx}
                className={`${iconSize} shrink-0 select-none object-contain`}
              />
            </span>
          );
        }

        if (isAdmin) {
          return (
            <span
              key={value}
              title={label}
              aria-label={label}
              className="member-badge badge-admin inline-flex h-6 items-center gap-1.5 rounded-full bg-gradient-to-r from-orange-300/20 to-amber-500/5 px-2.5 text-[11px] font-bold leading-none text-amber-100 ring-1 ring-inset ring-amber-300/25"
            >
              <SmartImage src={asset} alt="" width={14} height={14} className="h-3.5 w-3.5 shrink-0 object-contain" />
              {label}
            </span>
          );
        }

        return (
          <span
            key={badge}
            title={label}
            aria-label={label}
            className={`member-badge badge-${badge} animate-badge-glow inline-flex h-6 items-center gap-1.5 rounded-full bg-gradient-to-r px-2.5 text-[11px] font-semibold leading-none ring-1 ring-inset ${BADGE_STYLES[badge]}`}
          >
            <SmartImage src={asset} alt="" width={14} height={14} className="h-3.5 w-3.5 shrink-0 object-contain" />
            {label}
          </span>
        );
      })}
    </span>
  );
}
