'use client';

import { useState } from 'react';
import SmartImage from '@/app/components/SmartImage';

const sizes = {
  xxs: 'h-[18px] w-[18px] text-[8px]',
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-16 w-16 text-xl',
  xl: 'h-20 w-20 text-2xl',
  profile: 'h-32 w-32 text-5xl sm:h-36 sm:w-36 sm:text-6xl',
  cover: 'h-full w-full text-8xl',
};

const SQUIRCLE_RADIUS: Record<keyof typeof sizes, string> = {
  xxs: 'rounded-[5px]',
  xs: 'rounded-[7px]',
  sm: 'rounded-[10px]',
  md: 'rounded-[12px]',
  lg: 'rounded-[16px]',
  xl: 'rounded-[18px]',
  profile: 'rounded-[24px]',
  cover: 'rounded-none',
};

const PIXEL_SIZES: Record<keyof typeof sizes, number> = {
  xxs: 18,
  xs: 24,
  sm: 32,
  md: 40,
  lg: 64,
  xl: 80,
  profile: 144,
  cover: 1280,
};

export default function UserAvatar({
  username,
  src,
  gender,
  size = 'md',
  shape = 'circle',
  thinRing,
  className = '',
}: {
  username: string;
  src?: string | null;
  gender?: string | null;
  size?: keyof typeof sizes;
  shape?: 'circle' | 'squircle';
  thinRing?: boolean;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(src && failedSrc === src);
  const ringClass =
    gender === 'male' ? 'avatar-ring-male' : gender === 'female' ? 'avatar-ring-female' : 'avatar-ring-neutral';
  const useThin = thinRing ?? size === 'xxs';
  const px = PIXEL_SIZES[size];
  const radiusClass = shape === 'squircle' ? SQUIRCLE_RADIUS[size] : 'rounded-full';
  return (
    <span
      className={
        `relative inline-flex aspect-square shrink-0 items-center justify-center overflow-hidden ${radiusClass} bg-[var(--surface-secondary)] font-semibold uppercase text-[var(--text-primary)] ` +
        ringClass +
        (useThin ? ' avatar-ring-thin ' : ' ') +
        sizes[size] +
        ' ' +
        className
      }
    >
      {src && !failed ? (
        <SmartImage
          src={src}
          alt={username + ' profile'}
          width={px}
          height={px}
          sizes={size === 'cover' ? '100vw' : `${px}px`}
          quality={65}
          loading="eager"
          onError={() => setFailedSrc(src ?? null)}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <span>{username.slice(0, 1)}</span>
      )}
    </span>
  );
}
