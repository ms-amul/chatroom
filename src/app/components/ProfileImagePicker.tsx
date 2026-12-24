'use client';

import { useEffect, useId, useState } from 'react';
import { Check, ChevronDown, ChevronUp, ImagePlus, X } from 'lucide-react';
import SmartImage from '@/app/components/SmartImage';
import UserAvatar from '@/app/components/UserAvatar';

const COLLAPSED_AVATAR_COUNT = 6;

let cachedPfps: string[] | null = null;
let cachedPfpsAt = 0;
let pfpRequest: Promise<string[]> | null = null;
const PFP_LIST_CACHE_MS = 30_000;

function loadPfps(): Promise<string[]> {
  if (cachedPfps && Date.now() - cachedPfpsAt < PFP_LIST_CACHE_MS) return Promise.resolve(cachedPfps);
  if (!pfpRequest) {
    pfpRequest = fetch('/api/pfps', { cache: 'no-store' })
      .then(response => (response.ok ? response.json() : { pfps: [] }))
      .then(data => {
        const list = Array.isArray(data.pfps) ? data.pfps.filter((item: unknown): item is string => typeof item === 'string') : [];
        cachedPfps = list;
        cachedPfpsAt = Date.now();
        return list;
      })
      .catch(() => [])
      .finally(() => { pfpRequest = null; });
  }
  return pfpRequest;
}

interface ProfileImagePickerProps {
  username: string;
  value: string;
  onChange: (nextValue: string) => void;
  showPreview?: boolean;
}

export default function ProfileImagePicker({ username, value, onChange, showPreview = true }: ProfileImagePickerProps) {
  const inputId = useId();
  const [pfps, setPfps] = useState<string[]>(() => cachedPfps || []);
  const [expanded, setExpanded] = useState(false);
  const isPresetSelected = value.startsWith('/pfp/');
  const hasMore = pfps.length > COLLAPSED_AVATAR_COUNT;
  const visiblePfps = expanded || !hasMore
    ? pfps
    : (() => {
        const base = pfps.slice(0, COLLAPSED_AVATAR_COUNT);
        if (isPresetSelected && !base.includes(value) && pfps.includes(value)) {
          return [...base.slice(0, COLLAPSED_AVATAR_COUNT - 1), value];
        }
        return base;
      })();

  useEffect(() => {
    let active = true;
    void loadPfps().then(list => {
      if (active) setPfps(list);
    });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="block text-[11px] font-medium text-[var(--text-secondary)]">
          Profile avatar <span className="text-[var(--text-muted)]">(optional)</span>
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
            title="Clear selected avatar"
          >
            <X className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      {pfps.length > 0 && (
        <>
          <div role="group" aria-label="Choose a built-in profile avatar" className="grid grid-cols-6 gap-2">
            {visiblePfps.map((src, index) => {
              const selected = value === src;
              return (
                <button
                  key={src}
                  type="button"
                  onClick={() => onChange(selected ? '' : src)}
                  aria-pressed={selected}
                  aria-label={`Choose avatar ${index + 1}`}
                  title={`Avatar ${index + 1}`}
                  className={`group relative mx-auto flex h-11 w-11 items-center justify-center rounded-full p-0.5 transition-colors ${
                    selected
                      ? 'pfp-picker-selected ring-2 ring-[var(--gz-accent-1)] ring-offset-2 ring-offset-[var(--gz-surface)]'
                      : 'ring-1 ring-[var(--gz-border)] hover:ring-[var(--gz-accent-border)]'
                  }`}
                >
                  <SmartImage
                    src={src}
                    alt={`Avatar option ${index + 1}`}
                    width={44}
                    height={44}
                    sizes="44px"
                    quality={65}
                    className="h-full w-full rounded-full object-cover"
                  />
                  {selected && (
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent-deep)] text-white shadow-sm">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {hasMore && (
            <button
              type="button"
              onClick={() => setExpanded(current => !current)}
              aria-expanded={expanded}
              className="gz-accent-pill inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  Show fewer avatars
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Show all {pfps.length} avatars
                </>
              )}
            </button>
          )}

          <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            <span className="flex-1 border-t border-[var(--glass-border)]" />
            <span>or</span>
            <span className="flex-1 border-t border-[var(--glass-border)]" />
          </div>
        </>
      )}

      <div className="flex items-center gap-3">
        {showPreview && <UserAvatar username={username || 'you'} src={value} size="md" />}
        <div className="relative min-w-0 flex-1">
          <ImagePlus className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            id={inputId}
            value={isPresetSelected ? '' : value}
            onChange={event => onChange(event.target.value)}
            type="text"
            inputMode="url"
            maxLength={500}
            placeholder="https://…/photo.jpg"
            autoComplete="url"
            className="gz-accent-ring h-10 w-full rounded-xl border border-[var(--glass-border-strong)] bg-[var(--surface-secondary)] pl-10 pr-3 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
          />
        </div>
      </div>

      <p className="text-[10px] leading-4 text-[var(--text-muted)]">
        {pfps.length > 0
          ? 'Pick an avatar above or paste an image URL. Cropped neatly to 1:1.'
          : 'Images are cropped to a neat 1:1 avatar. You can edit it later.'}
      </p>
    </div>
  );
}
