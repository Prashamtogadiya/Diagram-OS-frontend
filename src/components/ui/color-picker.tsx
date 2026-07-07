/**
 * Custom color picker — a self-contained HSV picker in a popover, used in
 * place of the browser-native <input type="color"> (which opens the OS
 * chrome and never matches the app theme). Renders a saturation/value
 * area, a hue slider and a hex field; emits `#rrggbb` on change.
 */
import { useCallback, useRef, useState } from 'react';
import { Pipette } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { cn } from '@/lib/utils';

/** Chromium's screen eyedropper — the one native-picker feature worth keeping. */
interface EyeDropperCtor {
  new (): { open: () => Promise<{ sRGBHex: string }> };
}
const eyeDropper = (): EyeDropperCtor | undefined =>
  (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper;

interface Hsv {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

const hexToHsv = (hex: string): Hsv => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return { h: 243, s: 0.6, v: 0.9 };
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
};

const hsvToHex = ({ h, s, v }: Hsv): string => {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = c; b = x; }
  else { r = c; b = x; }
  const to = (val: number): string => Math.round((val + m) * 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
};

interface Props {
  value: string;
  onChange: (color: string) => void;
  /** Rendered as the popover trigger. */
  children: React.ReactNode;
}

export function ColorPicker({ value, onChange, children }: Props) {
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const [hexText, setHexText] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);

  // Sync from an external value change (preset click, selecting another
  // element) — the render-time adjustment pattern, so a drag never fights
  // its own round-trip and no effect/cascade is needed.
  if (value !== prevValue) {
    setPrevValue(value);
    if (/^#[0-9a-f]{6}$/i.test(value) && value.toLowerCase() !== hsvToHex(hsv).toLowerCase()) {
      setHsv(hexToHsv(value));
      setHexText(value);
    }
  }

  const emit = useCallback(
    (next: Hsv): void => {
      setHsv(next);
      const hex = hsvToHex(next);
      setHexText(hex);
      onChange(hex);
    },
    [onChange],
  );

  // Pointer-drag handling shared by the SV area and the hue bar: capture
  // the pointer so a drag keeps tracking even outside the element bounds.
  const trackSv = useCallback(
    (e: React.PointerEvent): void => {
      const box = svRef.current;
      if (!box) return;
      box.setPointerCapture(e.pointerId);
      const rect = box.getBoundingClientRect();
      const s = clamp01((e.clientX - rect.left) / rect.width);
      const v = 1 - clamp01((e.clientY - rect.top) / rect.height);
      emit({ ...hsv, s, v });
    },
    [emit, hsv],
  );

  const trackHue = useCallback(
    (e: React.PointerEvent): void => {
      const bar = hueRef.current;
      if (!bar) return;
      bar.setPointerCapture(e.pointerId);
      const rect = bar.getBoundingClientRect();
      const h = clamp01((e.clientX - rect.left) / rect.width) * 360;
      emit({ ...hsv, h });
    },
    [emit, hsv],
  );

  const hueColor = hsvToHex({ h: hsv.h, s: 1, v: 1 });

  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-56 space-y-3" align="start">
        {/* Saturation / value */}
        <div
          ref={svRef}
          className="relative h-32 w-full cursor-crosshair rounded-md"
          style={{ background: hueColor }}
          onPointerDown={trackSv}
          onPointerMove={(e) => e.buttons === 1 && trackSv(e)}
        >
          <div className="absolute inset-0 rounded-md" style={{ background: 'linear-gradient(to right, #fff, transparent)' }} />
          <div className="absolute inset-0 rounded-md" style={{ background: 'linear-gradient(to top, #000, transparent)' }} />
          <div
            className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
            style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
          />
        </div>

        {/* Hue */}
        <div
          ref={hueRef}
          className="relative h-3 w-full cursor-pointer rounded-full"
          style={{ background: 'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)' }}
          onPointerDown={trackHue}
          onPointerMove={(e) => e.buttons === 1 && trackHue(e)}
        >
          <div
            className="pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
            style={{ left: `${(hsv.h / 360) * 100}%`, background: hueColor }}
          />
        </div>

        {/* Hex + preview + eyedropper */}
        <div className="flex items-center gap-2">
          <span className="size-7 shrink-0 rounded-md border" style={{ background: hsvToHex(hsv) }} />
          <input
            value={hexText}
            onChange={(e) => {
              const text = e.target.value;
              setHexText(text);
              if (/^#[0-9a-f]{6}$/i.test(text)) {
                setHsv(hexToHsv(text));
                onChange(text);
              }
            }}
            spellCheck={false}
            className={cn(
              'h-8 w-full rounded-md border bg-background px-2 font-mono text-xs uppercase',
              'outline-none focus-visible:ring-1 focus-visible:ring-ring',
            )}
          />
          {eyeDropper() && (
            <button
              type="button"
              aria-label="Pick colour from screen"
              title="Pick from screen"
              className="flex size-8 shrink-0 items-center justify-center rounded-md border text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => {
                const Ctor = eyeDropper();
                if (!Ctor) return;
                new Ctor()
                  .open()
                  .then((res) => emit(hexToHsv(res.sRGBHex)))
                  .catch(() => {}); // user cancelled — ignore
              }}
            >
              <Pipette className="size-4" />
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
