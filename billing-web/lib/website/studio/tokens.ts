import type { CSSProperties } from 'react';
import type { SiteConfig } from './types';
import { fontVar } from './fonts';

// Design tokens → CSS custom properties on the site's root element. Every themed component reads
// colors, fonts and radii only through these variables, which is what makes the Studio preview
// update instantly (a new config just re-renders the root's style attribute) and keeps tenant
// values out of class names and stylesheets.

function rgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
}

/** WCAG relative luminance. */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const isDark = (hex: string) => luminance(hex) < 0.2;

/** Black or white, whichever reads better on `hex`. */
export function inkOn(hex: string): string {
  return contrastRatio(hex, '#111111') >= contrastRatio(hex, '#FFFFFF') ? '#111111' : '#FFFFFF';
}

const RADIUS = { none: ['0px', '0px', '0px'], sm: ['4px', '4px', '6px'], md: ['8px', '8px', '10px'], lg: ['12px', '12px', '16px'], xl: ['18px', '999px', '24px'] } as const;
const SCALE = { sm: '0.94', md: '1', lg: '1.08' } as const;

export function siteCssVars(config: SiteConfig): CSSProperties {
  const c = config.appearance.colors;
  const [r, btnR, cardR] = RADIUS[config.appearance.radius];
  const buttonRadius = config.appearance.buttonStyle === 'pill' ? '999px' : config.appearance.buttonStyle === 'sharp' ? '0px' : btnR;
  const darkBg = isDark(c.background);
  // "Dark" sections: the theme's own dark tone on light themes, a lifted surface on dark themes.
  const dark = darkBg ? c.surface : c.text;
  const vars: Record<string, string> = {
    '--site-primary': c.primary,
    '--site-on-primary': inkOn(c.primary),
    '--site-secondary': c.secondary,
    '--site-on-secondary': inkOn(c.secondary),
    '--site-accent': c.accent,
    '--site-on-accent': inkOn(c.accent),
    '--site-bg': c.background,
    '--site-surface': c.surface,
    '--site-text': c.text,
    '--site-muted': c.muted,
    '--site-btn-bg': c.buttonBg,
    '--site-btn-text': c.buttonText,
    '--site-line': `color-mix(in srgb, ${c.text} ${darkBg ? 16 : 12}%, transparent)`,
    '--site-alt': `color-mix(in srgb, ${c.secondary} ${darkBg ? 30 : 55}%, ${c.background})`,
    '--site-dark': dark,
    '--site-on-dark': inkOn(dark),
    '--site-font-heading': fontVar(config.appearance.headingFont),
    '--site-font-body': fontVar(config.appearance.bodyFont),
    '--site-radius': r,
    '--site-radius-btn': buttonRadius,
    '--site-radius-card': cardR,
    '--site-scale': SCALE[config.appearance.fontScale],
  };
  return vars as CSSProperties;
}

/** Contrast warnings shown next to the color controls (the Studio never blocks on these). */
export function contrastWarnings(config: SiteConfig): string[] {
  const c = config.appearance.colors;
  const out: string[] = [];
  if (contrastRatio(c.text, c.background) < 4.5) out.push('Body text is hard to read on the background color.');
  if (contrastRatio(c.buttonText, c.buttonBg) < 4.5) out.push('Button text is hard to read on the button color.');
  if (contrastRatio(c.text, c.surface) < 4.5) out.push('Text is hard to read on cards (surface color).');
  return out;
}
