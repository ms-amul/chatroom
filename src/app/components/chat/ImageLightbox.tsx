'use client';

import { X } from 'lucide-react';
import SmartImage from '@/app/components/SmartImage';
import type { LiveMedia } from './types';

export default function ImageLightbox({ media, onClose }: { media: LiveMedia; onClose: () => void }) {
  const src = media.url || (media.payload ? `data:${media.mimeType};base64,${media.payload}` : '');
  return (
    <div
      className="profile-overlay fixed inset-0 z-[60] grid place-items-center bg-black/80 p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="ios-glass-panel relative max-h-[88dvh] max-w-[92vw] overflow-hidden rounded-2xl p-2">
        <button
          onClick={onClose}
          className="absolute right-3 top-3 z-10 rounded-full bg-black/60 p-2 text-white"
          aria-label="Close image preview"
        >
          <X className="h-4 w-4" />
        </button>
        <SmartImage
          src={src}
          alt="Image shared in chat"
          width={1200}
          height={900}
          sizes="(max-width: 768px) 92vw, 88vw"
          loading="eager"
          unoptimized={src.startsWith('/api/chat/media/')}
          className="max-h-[82dvh] max-w-[88vw] w-auto rounded-xl object-contain"
        />
      </div>
    </div>
  );
}
