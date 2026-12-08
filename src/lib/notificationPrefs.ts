export type NotificationCategory = 'dm' | 'rooms' | 'mentions';

export interface CategoryNotificationPref {
  enabled: boolean;
  sound: boolean;
}

export type NotificationPreferences = Record<NotificationCategory, CategoryNotificationPref>;

const STORAGE_KEY = 'goszip-notif-prefs-v1';

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  dm: { enabled: true, sound: true },
  rooms: { enabled: true, sound: true },
  mentions: { enabled: true, sound: true },
};

export function loadNotificationPrefs(): NotificationPreferences {
  if (typeof window === 'undefined') return DEFAULT_NOTIFICATION_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
    return {
      dm: {
        enabled: parsed.dm?.enabled !== false,
        sound: parsed.dm?.sound !== false,
      },
      rooms: {
        enabled: parsed.rooms?.enabled !== false,
        sound: parsed.rooms?.sound !== false,
      },
      mentions: {
        enabled: parsed.mentions?.enabled !== false,
        sound: parsed.mentions?.sound !== false,
      },
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export function saveNotificationPrefs(prefs: NotificationPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage restrictions.
  }
}
