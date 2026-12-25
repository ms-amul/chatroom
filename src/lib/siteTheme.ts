export type SidebarWeatherPreset =
  | 'none'
  | 'sunshine'
  | 'snowfall'
  | 'rainfall'
  | 'thunderstorm'
  | 'cloudy';

export interface SiteThemeConfig {
  chatBgLight: string;
  chatBgDark: string;
  sidebarWeather: SidebarWeatherPreset;
  version: number;
  updatedAt: string;
}

export const SIDEBAR_WEATHER_PRESETS: Array<{
  id: SidebarWeatherPreset;
  label: string;
  description: string;
}> = [
  { id: 'none', label: 'Default', description: 'Clean frosted surface with no weather overlay' },
  { id: 'sunshine', label: 'Sunshine', description: 'Warm golden-hour sunbeams and soft atmospheric glow' },
  { id: 'snowfall', label: 'Snowfall', description: 'Soft depth-of-field bokeh snow drifting gently' },
  { id: 'rainfall', label: 'Rainfall', description: 'Fine cinematic rain streaks with subtle mist' },
  { id: 'thunderstorm', label: 'Thunderstorm', description: 'Moody storm sky with subtle forked lightning' },
  { id: 'cloudy', label: 'Cloudy', description: 'Layered organic mist clouds drifting softly' },
];

export const DEFAULT_CHAT_BG_LIGHT = '/bg/whatsapp-light.svg';
export const DEFAULT_CHAT_BG_DARK = '/bg/whatsapp-dark.svg';

export const DEFAULT_SITE_THEME: SiteThemeConfig = {
  chatBgLight: '',
  chatBgDark: '',
  sidebarWeather: 'none',
  version: 1,
  updatedAt: '',
};

const STORAGE_KEY = 'goszip-site-theme-v1';

export function isValidSidebarWeatherPreset(value: unknown): value is SidebarWeatherPreset {
  return (
    value === 'none' ||
    value === 'sunshine' ||
    value === 'snowfall' ||
    value === 'rainfall' ||
    value === 'thunderstorm' ||
    value === 'cloudy'
  );
}

/**
 * Validates and normalizes an occasion-based background image URL.
 * Empty string clears the override (reverts to default WhatsApp pattern).
 * Only HTTPS URLs (or local `/bg/...` paths) are permitted.
 */
export function sanitizeThemeImageUrl(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: true, value: '' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: '' };
  }
  if (trimmed.length > 600) {
    return { ok: false, error: 'Background URL is too long (max 600 characters).' };
  }
  if (trimmed.startsWith('/bg/')) {
    return { ok: true, value: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { ok: false, error: 'Background URL must use https://.' };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: 'Invalid background image URL.' };
  }
}

export function readCachedSiteTheme(): SiteThemeConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SiteThemeConfig> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      chatBgLight: typeof parsed.chatBgLight === 'string' ? parsed.chatBgLight : '',
      chatBgDark: typeof parsed.chatBgDark === 'string' ? parsed.chatBgDark : '',
      sidebarWeather: isValidSidebarWeatherPreset(parsed.sidebarWeather)
        ? parsed.sidebarWeather
        : 'none',
      version: typeof parsed.version === 'number' && parsed.version >= 1 ? parsed.version : 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

export function writeCachedSiteTheme(theme: SiteThemeConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
  } catch {
    // Ignore storage quota errors
  }
}

export function resolveChatBackgroundUrl(
  theme: SiteThemeConfig,
  resolvedTheme: 'light' | 'dark'
): { url: string; isCustom: boolean } {
  const custom = resolvedTheme === 'light' ? theme.chatBgLight.trim() : theme.chatBgDark.trim();
  if (custom) {
    return { url: custom, isCustom: true };
  }
  return {
    url: resolvedTheme === 'light' ? DEFAULT_CHAT_BG_LIGHT : DEFAULT_CHAT_BG_DARK,
    isCustom: false,
  };
}
