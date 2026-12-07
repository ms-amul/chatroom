'use client';

import { X } from 'lucide-react';
import type { LiveMedia } from './types';

export default function ImageLightbox({ media, onClose }: { media: LiveMedia; onClose: () => void }) {
  return (
    <div
      className="profile-overlay fixed inset-0 z-[60] grid place-items-center bg-black/85 p-4 backdrop-blur-md"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[88dvh] max-w-[92vw] overflow-hidden rounded-2xl border border-white/[.1] bg-[#101317] p-2 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-3 top-3 z-10 rounded-full bg-black/60 p-2 text-white"
          aria-label="Close image preview"
        >
          <X className="h-4 w-4" />
        </button>
        <img
          src={media.url || (media.payload ? `data:${media.mimeType};base64,${media.payload}` : '')}
          alt="Image shared in chat"
          className="max-h-[82dvh] max-w-[88vw] rounded-xl object-contain"
        />
      </div>
    </div>
  );
}
