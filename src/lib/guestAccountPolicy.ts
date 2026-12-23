export const GUEST_INACTIVITY_LIMIT_MS = 6 * 60 * 60 * 1000;
export const GUEST_TTL_FALLBACK_SECONDS = 24 * 60 * 60;

export function getInactiveGuestFilter(now = new Date()) {
  const cutoff = new Date(now.getTime() - GUEST_INACTIVITY_LIMIT_MS);
  return {
    isGuest: true,
    $or: [
      { lastActive: { $lte: cutoff } },
      { lastActive: null, createdAt: { $lte: cutoff } },
    ],
  };
}

export function isGuestInactive(
  lastActive: Date | string | null | undefined,
  createdAt: Date | string | null | undefined,
  now = new Date()
) {
  const activityTime = lastActive || createdAt;
  if (!activityTime) return true;
  const timestamp = new Date(activityTime).getTime();
  return !Number.isFinite(timestamp) || timestamp <= now.getTime() - GUEST_INACTIVITY_LIMIT_MS;
}
