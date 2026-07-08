/**
 * Theme management: light / dark / black / system mode plus an accent
 * color, both persisted to localStorage.
 *
 * Before login every visitor gets the same fixed look — dark mode with a
 * "light black" (dark grey) background and the default accent — so the
 * guest canvas is consistent and readable regardless of any stored
 * preference. Personal theme + accent apply only once signed in.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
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
  /** Resolved light/dark state — `black` and `system`(+OS dark) both count as dark. */
  isDark: boolean;
  setTheme: (theme: Theme) => void;
  setAccent: (accent: Accent) => void;
  /** Flips light ⇄ dark from an origin point, animated as an expanding circle. */
  toggleTheme: (origin?: { x: number; y: number }) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'system',
  accent: 'indigo',
  isDark: false,
  setTheme: () => {},
  setAccent: () => {},
  toggleTheme: () => {},
});

const THEME_KEY = 'diagramos-theme';
const ACCENT_KEY = 'diagramos-accent';

const systemPrefersDark = (): boolean =>
  window.matchMedia('(prefers-color-scheme: dark)').matches;

/** `black` and `system`-while-OS-is-dark both resolve to the dark bucket. */
const resolveDark = (theme: Theme): boolean =>
  theme === 'dark' || theme === 'black' || (theme === 'system' && systemPrefersDark());

const applyTheme = (theme: Theme): void => {
  document.documentElement.classList.toggle('dark', resolveDark(theme));
  document.documentElement.classList.toggle('black', theme === 'black');
};

/**
 * Runs `apply` inside a View Transition, revealing the new theme through a
 * circle expanding from `(x, y)`. Falls back to an instant switch when the
 * API is unsupported or the user prefers reduced motion.
 */
const CIRCLE_DURATION_MS = 700;
const CIRCLE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';

const runCircleReveal = (x: number, y: number, apply: () => void): void => {
  const supportsViewTransition = typeof document.startViewTransition === 'function';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!supportsViewTransition || reducedMotion) {
    apply();
    return;
  }
  const transition = document.startViewTransition(() => flushSync(apply));
  void transition.ready.then(() => {
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`] },
      { duration: CIRCLE_DURATION_MS, easing: CIRCLE_EASING, pseudoElement: '::view-transition-new(root)' },
    );
  }).catch(() => {});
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

  // Layout effect (not passive) so the `.dark` class flips synchronously
  // inside `flushSync` — the circle-reveal transition snapshots the DOM
  // right after that commit, and a deferred passive effect would miss it.
  useLayoutEffect(() => {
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

  const isDark = guestLook || resolveDark(theme);

  // Binary swap driven by the toggle button: dark → light, everything else
  // (light/black/system) → dark. Animates as a circle expanding from the
  // click point, or the viewport center when triggered without one (e.g.
  // keyboard activation).
  const toggleTheme = (origin?: { x: number; y: number }): void => {
    const next: Theme = isDark ? 'light' : 'dark';
    const x = origin?.x ?? window.innerWidth / 2;
    const y = origin?.y ?? window.innerHeight / 2;
    runCircleReveal(x, y, () => setTheme(next));
  };

  return (
    <ThemeContext.Provider value={{ theme, accent, isDark, setTheme, setAccent, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = (): ThemeContextValue => useContext(ThemeContext);
