'use client';

import { Laptop, Moon, Sun } from 'lucide-react';
import { useThemePreference, type ThemePreference } from './ThemeProvider';

const ORDER: ThemePreference[] = ['system', 'light', 'dark'];
const LABELS: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

export default function ThemeToggleButton({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useThemePreference();
  const nextTheme = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
  const Icon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Laptop;

  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      aria-label={`${LABELS[theme]} · Switch to ${LABELS[nextTheme]}`}
      title={`${LABELS[theme]} (click for ${LABELS[nextTheme]})`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-background)] text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--glass-background-hover)] ${
        compact ? 'h-8 w-8' : 'h-9 px-3 text-xs font-medium'
      }`}
    >
      <Icon key={theme} className="theme-toggle-icon h-3.5 w-3.5 text-[var(--accent-text)]" />
      {!compact && <span className="hidden sm:inline capitalize">{theme}</span>}
    </button>
  );
}
