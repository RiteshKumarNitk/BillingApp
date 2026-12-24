// Font presets for Website Studio themes. Tenants pick from this list only — never a free-text CSS
// font-family — so a website can't inject CSS through a font name, and every font it uses is one we
// actually load (components/website/studio/siteFonts.ts loads exactly these with next/font).
//
// `family` is the CSS family string written into the published appearance.typography (the Flutter
// customer app reads that field and resolves its first family through Google Fonts), and `cssVar`
// is the next/font variable the site renderer points --site-font-heading/--site-font-body at.

export const FONT_IDS = [
  'inter', 'dm-sans', 'nunito', 'poppins', 'lora', 'playfair', 'cormorant', 'fraunces', 'bebas', 'outfit', 'marcellus', 'dm-serif',
] as const;

export type FontId = (typeof FONT_IDS)[number];

export interface FontPreset {
  id: FontId;
  label: string;
  family: string;
  cssVar: string;
  kind: 'serif' | 'sans' | 'display';
  /** Body text is set in this font only if true (display faces are headings-only). */
  body: boolean;
}

export const FONT_PRESETS: Record<FontId, FontPreset> = {
  inter: { id: 'inter', label: 'Inter', family: "'Inter', system-ui, sans-serif", cssVar: '--font-inter', kind: 'sans', body: true },
  'dm-sans': { id: 'dm-sans', label: 'DM Sans', family: "'DM Sans', system-ui, sans-serif", cssVar: '--site-ff-dm-sans', kind: 'sans', body: true },
  nunito: { id: 'nunito', label: 'Nunito', family: "'Nunito', system-ui, sans-serif", cssVar: '--site-ff-nunito', kind: 'sans', body: true },
  poppins: { id: 'poppins', label: 'Poppins', family: "'Poppins', system-ui, sans-serif", cssVar: '--site-ff-poppins', kind: 'sans', body: true },
  lora: { id: 'lora', label: 'Lora', family: "'Lora', Georgia, serif", cssVar: '--site-ff-lora', kind: 'serif', body: true },
  playfair: { id: 'playfair', label: 'Playfair Display', family: "'Playfair Display', Georgia, serif", cssVar: '--site-ff-playfair', kind: 'serif', body: false },
  cormorant: { id: 'cormorant', label: 'Cormorant Garamond', family: "'Cormorant Garamond', Georgia, serif", cssVar: '--site-ff-cormorant', kind: 'serif', body: true },
  fraunces: { id: 'fraunces', label: 'Fraunces', family: "'Fraunces', Georgia, serif", cssVar: '--font-fraunces', kind: 'serif', body: false },
  bebas: { id: 'bebas', label: 'Bebas Neue', family: "'Bebas Neue', Impact, sans-serif", cssVar: '--site-ff-bebas', kind: 'display', body: false },
  outfit: { id: 'outfit', label: 'Outfit', family: "'Outfit', system-ui, sans-serif", cssVar: '--site-ff-outfit', kind: 'sans', body: true },
  marcellus: { id: 'marcellus', label: 'Marcellus', family: "'Marcellus', Georgia, serif", cssVar: '--site-ff-marcellus', kind: 'serif', body: false },
  'dm-serif': { id: 'dm-serif', label: 'DM Serif Display', family: "'DM Serif Display', Georgia, serif", cssVar: '--site-ff-dm-serif', kind: 'serif', body: false },
};

export const HEADING_FONTS: FontId[] = [...FONT_IDS];
export const BODY_FONTS: FontId[] = FONT_IDS.filter((id) => FONT_PRESETS[id].body);

export function isFontId(v: unknown): v is FontId {
  return typeof v === 'string' && (FONT_IDS as readonly string[]).includes(v);
}

export function fontVar(id: FontId): string {
  return `var(${FONT_PRESETS[id].cssVar}), ${FONT_PRESETS[id].family}`;
}
