const DEFAULT_SITE_URL = 'https://goszip.vercel.app';

export const SITE_NAME = 'GosZip';
export const SITE_TITLE = 'GosZip — Live Community Chat Rooms & Direct Messaging';
export const SITE_DESCRIPTION =
  'Join live community chat rooms and instant direct messages on GosZip. Enjoy real-time presence, ephemeral audio and image sharing, and YouTube watch-along rooms.';

function normalizeOrigin(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_SITE_URL;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function getSiteUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    DEFAULT_SITE_URL;

  try {
    return new URL(normalizeOrigin(configured)).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}
