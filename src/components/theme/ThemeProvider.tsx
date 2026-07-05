/**
 * Theme management: light / dark / black / system mode plus an accent
 * color, both persisted to localStorage.
 *
 * Before login every visitor gets the same fixed look — dark mode with a
 * "light black" (dark grey) background and the default accent — so the
 * guest canvas is consistent and readable regardless of any stored
 * preference. Personal theme + accent apply only once signed in.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuthStore } from '@/store/authStore';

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

const DEFAULT_ACCENT: Accent = 'indigo';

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
  document.documentElement.classList.toggle('black', theme === 'black');
};

const applyAccent = (accent: Accent): void => {
  document.documentElement.dataset.accent = accent;
};

/** The fixed look shown to logged-out visitors. */
const applyGuestTheme = (): void => {
  document.documentElement.classList.add('dark');
  document.documentElement.classList.remove('black');
  document.documentElement.dataset.accent = DEFAULT_ACCENT;
};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping);
  // Guests (bootstrap finished, no user) get the fixed look; not during
  // bootstrap, so a returning user doesn't flash the wrong theme.
  const guestLook = !isBootstrapping && !user;

  const [theme, setThemeState] = useState<Theme>(
    () => (localStorage.getItem(THEME_KEY) as Theme | null) ?? 'system',
  );
  const [accent, setAccentState] = useState<Accent>(
    () => (localStorage.getItem(ACCENT_KEY) as Accent | null) ?? DEFAULT_ACCENT,
  );

  useEffect(() => {
    if (guestLook) {
      applyGuestTheme();
      return;
    }
    applyTheme(theme);
    if (theme !== 'system') return;

    // Follow OS changes while in system mode.
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme, guestLook]);

  useEffect(() => {
    if (guestLook) return; // guest accent is fixed above
    applyAccent(accent);
  }, [accent, guestLook]);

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
