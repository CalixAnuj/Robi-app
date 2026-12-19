import { DEFAULT_ACCENT_HEX } from './constants';
import type { ThemeMode } from './types';

export function normalizeHex(input: string): string | null {
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toLowerCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const valid = normalizeHex(hex) ?? DEFAULT_ACCENT_HEX;
  const raw = valid.slice(1);
  return {
    r: parseInt(raw.slice(0, 2), 16),
    g: parseInt(raw.slice(2, 4), 16),
    b: parseInt(raw.slice(4, 6), 16),
  };
}

function channelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

export function getContrastRatio(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks opaque #ffffff or #090d16 so WCAG contrast against --accent-solid stays >= 4.5:1 where possible.
 */
export function getAccessibleForeground(r: number, g: number, b: number): '#ffffff' | '#090d16' {
  const bgLum = getRelativeLuminance(r, g, b);
  const whiteLum = 1.0;
  const darkLum = getRelativeLuminance(9, 13, 22);
  const whiteRatio = getContrastRatio(bgLum, whiteLum);
  const darkRatio = getContrastRatio(bgLum, darkLum);
  return darkRatio >= whiteRatio ? '#090d16' : '#ffffff';
}

export function applyThemeAndAccent(theme: ThemeMode, accentHex: string): void {
  const root = document.documentElement;
  root.classList.remove('dark', 'light', 'glass');
  if (theme === 'dark') {
    root.classList.add('dark');
  } else if (theme === 'glass') {
    root.classList.add('glass');
  } else {
    root.classList.add('light');
  }

  const valid = normalizeHex(accentHex) ?? DEFAULT_ACCENT_HEX;
  const { r, g, b } = hexToRgb(valid);
  const fg = getAccessibleForeground(r, g, b);

  root.style.setProperty('--accent-r', String(r));
  root.style.setProperty('--accent-g', String(g));
  root.style.setProperty('--accent-b', String(b));
  root.style.setProperty('--accent-hex', valid);
  root.style.setProperty('--accent-fg', fg);
  root.style.setProperty('--accent-solid', `rgb(${r}, ${g}, ${b})`);
  root.style.setProperty('--accent-tint', `rgba(${r}, ${g}, ${b}, ${theme === 'light' ? 0.14 : 0.18})`);
  root.style.setProperty('--accent-tint-strong', `rgba(${r}, ${g}, ${b}, ${theme === 'light' ? 0.20 : 0.24})`);
  root.style.setProperty('--accent-border', `rgba(${r}, ${g}, ${b}, ${theme === 'light' ? 0.36 : 0.44})`);
  root.style.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, ${theme === 'light' ? 0.32 : 0.48})`);
  root.style.setProperty('--accent-glass', `rgba(${r}, ${g}, ${b}, 0.72)`);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'light' ? '#f2f5fa' : '#07090f');
  }
}

export function nextThemeMode(current: ThemeMode): ThemeMode {
  if (current === 'dark') return 'light';
  if (current === 'light') return 'glass';
  return 'dark';
}
