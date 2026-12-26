'use client';

import { useState } from 'react';
import Image, { type ImageLoaderProps } from 'next/image';

const passthroughLoader = ({ src }: ImageLoaderProps) => src;

function isNextOptimizableSrc(src: string): boolean {
  if (!src) return false;
  if (src.startsWith('/pfp/') || src.startsWith('/roles/')) {
    return !src.includes('?');
  }
  try {
    const parsed = new URL(src);
    return parsed.protocol === 'https:';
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
  const [fallbackSrc, setFallbackSrc] = useState<string | null>(null);
  const optimizable = isNextOptimizableSrc(src);
  const animated = isAnimatedGifSrc(src);
  const usingFallback = fallbackSrc === src;
  const shouldBypassOptimizer = unoptimized || animated || !optimizable || usingFallback;

  const handleError = () => {
    if (!shouldBypassOptimizer && optimizable && !usingFallback) {
      setFallbackSrc(src);
      return;
    }
    onError?.();
  };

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
      loader={shouldBypassOptimizer ? passthroughLoader : undefined}
      referrerPolicy={referrerPolicy}
      onError={handleError}
      className={className}
    />
  );
}
