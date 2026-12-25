'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';

const THEME_SURFACE_COLORS: Record<'light' | 'dark', string> = {
  light: '#F4F2EE',
  dark: '#0B0D12',
};

function syncStatusBarTheme(resolved: 'light' | 'dark') {
  const root = document.documentElement;
  const color = THEME_SURFACE_COLORS[resolved];
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  root.style.backgroundColor = color;

  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (metas.length > 0) {
    metas.forEach(meta => {
      meta.removeAttribute('media');
      meta.setAttribute('content', color);
    });
  } else {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = color;
    document.head.appendChild(meta);
  }

  const appleStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (appleStatus) {
    appleStatus.setAttribute('content', resolved === 'light' ? 'default' : 'black-translucent');
  }
}

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'system',
  resolvedTheme: 'dark',
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>('system');
  const [hydrated, setHydrated] = useState(false);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('dark');

  useEffect(() => {
    const savedTheme = localStorage.getItem('chatroom-theme');
    queueMicrotask(() => {
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
        setThemeState(savedTheme);
      }
      setHydrated(true);
    });
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    try {
      localStorage.setItem('chatroom-theme', next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const nextResolved: 'light' | 'dark' = theme === 'system' ? (media.matches ? 'light' : 'dark') : theme;
      root.dataset.themePreference = theme;
      setResolvedTheme(nextResolved);
      syncStatusBarTheme(nextResolved);
    };
    apply();
    media.addEventListener('change', apply);
    window.addEventListener('pageshow', apply);
    return () => {
      media.removeEventListener('change', apply);
      window.removeEventListener('pageshow', apply);
    };
  }, [hydrated, theme]);

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme }), [resolvedTheme, setTheme, theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemePreference() {
  return useContext(ThemeContext);
}
