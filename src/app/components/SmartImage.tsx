'use client';

import Image, { type ImageLoaderProps } from 'next/image';

const passthroughLoader = ({ src }: ImageLoaderProps) => src;

function isNextOptimizableSrc(src: string): boolean {
  if (!src) return false;
  if (src.startsWith('/pfp/') || src.startsWith('/roles/')) {
    return !src.includes('?');
  }
  try {
    const parsed = new URL(src);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'utfs.io' ||
      host.endsWith('.ufs.sh') ||
      host === 'i.ytimg.com' ||
      host.endsWith('.giphy.com')
    );
  } catch {
    return false;
  }
}

function isAnimatedGifSrc(src: string): boolean {
  const clean = src.split('?')[0].toLowerCase();
  if (clean.endsWith('.gif')) return true;
  try {
    const host = new URL(src).hostname.toLowerCase();
    return host.endsWith('.giphy.com');
  } catch {
    return false;
  }
}

interface SmartImageProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes?: string;
  quality?: 65 | 75;
  className?: string;
  priority?: boolean;
  loading?: 'eager' | 'lazy';
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
  onError?: () => void;
  unoptimized?: boolean;
}

export default function SmartImage({
  src,
  alt,
  width,
  height,
  sizes,
  quality = 75,
  className = '',
  priority = false,
  loading,
  referrerPolicy,
  onError,
  unoptimized = false,
}: SmartImageProps) {
  const optimizable = isNextOptimizableSrc(src);
  const animated = isAnimatedGifSrc(src);
  const shouldBypassOptimizer = unoptimized || animated || !optimizable;

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      quality={quality}
      priority={priority}
      loading={priority ? undefined : loading ?? 'lazy'}
      decoding="async"
      unoptimized={shouldBypassOptimizer}
      loader={optimizable ? undefined : passthroughLoader}
      referrerPolicy={referrerPolicy}
      onError={onError}
      className={className}
    />
  );
}
