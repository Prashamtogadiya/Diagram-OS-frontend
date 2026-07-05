/**
 * Reads a CSS custom property from <html> as a concrete color string —
 * canvas 2D contexts can't resolve `var()`, so Konva needs the computed
 * value. Re-reads when the theme class or accent attribute changes.
 */
import { useEffect, useState } from 'react';

export function useCssVar(name: string, fallback: string): string {
  const [value, setValue] = useState(fallback);

  useEffect(() => {
    const read = (): void => {
      const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      setValue(v || fallback);
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-accent'],
    });
    return () => observer.disconnect();
  }, [name, fallback]);

  return value;
}
