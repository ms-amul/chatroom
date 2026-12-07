'use client';

import { useEffect, useState } from 'react';

const sizes = { xxs: 'h-[18px] w-[18px] text-[8px]', xs: 'h-6 w-6 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-16 w-16 text-xl', xl: 'h-20 w-20 text-2xl', profile: 'h-32 w-32 text-5xl sm:h-36 sm:w-36 sm:text-6xl' };

export default function UserAvatar({ username, src, size = 'md', className = '' }: {
  username: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return <span className={'relative inline-flex aspect-square shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#24211e] font-semibold uppercase text-[#e2bd91] ring-1 ring-inset ring-white/[0.08] ' + sizes[size] + ' ' + className}>
    {src && !failed
      ? <img src={src} alt={username + ' profile'} onError={() => setFailed(true)} referrerPolicy="no-referrer" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      : <span>{username.slice(0, 1)}</span>}
  </span>;
}
