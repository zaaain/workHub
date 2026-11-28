import type { BrandingDto } from '@shared/types/contracts';

const HEX = /^#(?:[0-9a-f]{3}){1,2}$/i;

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.slice(1);
  if (h.length === 3) h = h.replace(/./g, '$&$&');
  const n = Number.parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** WCAG relative luminance. */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Pick black or white text for best contrast on the brand colour. */
export function readableForeground(hex: string): string {
  return luminance(hex) > 0.4 ? '#0f172a' : '#ffffff';
}

const PROPS = ['--primary', '--primary-foreground', '--ring'] as const;

/** Apply the company's brand colour to the design tokens (or reset to the default). */
export function applyBranding(
  branding: BrandingDto | null,
  root: HTMLElement = document.documentElement,
) {
  const color = branding?.primaryColor;
  if (!color || !HEX.test(color)) {
    PROPS.forEach((p) => {
      root.style.removeProperty(p);
    });
    return;
  }
  root.style.setProperty('--primary', color);
  root.style.setProperty('--primary-foreground', readableForeground(color));
  root.style.setProperty('--ring', color);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}
