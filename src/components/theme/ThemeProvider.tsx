/**
 * Theme management: light / dark / system mode plus an accent color,
 * both persisted to localStorage. Mode toggles the `.dark` class on
 * <html>; accent sets `data-accent`, which drives the CSS variables
 * (--accent-h / --accent-c / --accent-l) every theme color derives from.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Theme = 'light' | 'dark' | 'black' | 'system';
export type Accent = 'indigo' | 'blue' | 'sky' | 'teal' | 'green' | 'orange' | 'pink' | 'purple';

/** Picker metadata — `color` is only the preview swatch, not the token. */
export const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'indigo', label: 'Indigo', color: '#6366f1' },
  { id: 'blue', label: 'Blue', color: '#3b82f6' },
  { id: 'sky', label: 'Sky', color: '#0ea5e9' },
  { id: 'teal', label: 'Teal', color: '#14b8a6' },
  { id: 'green', label: 'Green', color: '#22c55e' },
  { id: 'orange', label: 'Orange', color: '#f97316' },
  { id: 'pink', label: 'Pink', color: '#ec4899' },
  { id: 'purple', label: 'Purple', color: '#a855f7' },
];

interface ThemeContextValue {
  theme: Theme;
  accent: Accent;
  setTheme: (theme: Theme) => void;
  setAccent: (accent: Accent) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'system',
  accent: 'indigo',
  setTheme: () => {},
  setAccent: () => {},
});

const THEME_KEY = 'diagramos-theme';
const ACCENT_KEY = 'diagramos-accent';

const systemPrefersDark = (): boolean =>
  window.matchMedia('(prefers-color-scheme: dark)').matches;

const applyTheme = (theme: Theme): void => {
  const dark = theme === 'dark' || theme === 'black' || (theme === 'system' && systemPrefersDark());
  document.documentElement.classList.toggle('dark', dark);
  // 'black' layers true-black tokens on top of the dark theme.
  document.documentElement.classList.toggle('black', theme === 'black');
};

const applyAccent = (accent: Accent): void => {
  document.documentElement.dataset.accent = accent;
};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(
    () => (localStorage.getItem(THEME_KEY) as Theme | null) ?? 'system',
  );
  const [accent, setAccentState] = useState<Accent>(
    () => (localStorage.getItem(ACCENT_KEY) as Accent | null) ?? 'indigo',
  );

  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;

    // Follow OS changes while in system mode.
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme]);

  useEffect(() => {
    applyAccent(accent);
  }, [accent]);

  const setTheme = (next: Theme): void => {
    localStorage.setItem(THEME_KEY, next);
    setThemeState(next);
  };

  const setAccent = (next: Accent): void => {
    localStorage.setItem(ACCENT_KEY, next);
    setAccentState(next);
  };

  return (
    <ThemeContext.Provider value={{ theme, accent, setTheme, setAccent }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = (): ThemeContextValue => useContext(ThemeContext);
