'use client';

import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';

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

  const metas = Array.from(document.querySelectorAll('meta[name="theme-color"]'));
  if (metas.length > 0) {
    const primary = metas[0];
    primary.removeAttribute('media');
    primary.setAttribute('content', color);
    for (let i = 1; i < metas.length; i += 1) {
      metas[i].remove();
    }
  } else {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = color;
    document.head.appendChild(meta);
  }

  let appleStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (!appleStatus) {
    appleStatus = document.createElement('meta');
    appleStatus.setAttribute('name', 'apple-mobile-web-app-status-bar-style');
    document.head.appendChild(appleStatus);
  }
  appleStatus.setAttribute('content', resolved === 'light' ? 'default' : 'black-translucent');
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
  const [theme, setTheme] = useState<ThemePreference>('system');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('dark');

  useEffect(() => {
    const savedTheme = localStorage.getItem('chatroom-theme');
    queueMicrotask(() => {
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
        setTheme(savedTheme);
      }
    });
  }, []);

  useEffect(() => {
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
    localStorage.setItem('chatroom-theme', theme);
    return () => {
      media.removeEventListener('change', apply);
      window.removeEventListener('pageshow', apply);
    };
  }, [theme]);

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme }), [resolvedTheme, theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemePreference() {
  return useContext(ThemeContext);
}
