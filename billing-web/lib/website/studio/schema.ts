import { z } from 'zod';
import { STUDIO_THEME_IDS } from './types';
import { FONT_IDS } from './fonts';
import { describePath } from './checks';

// Server-side validation for every Website Studio write (save draft, publish). Strict: unknown keys
// are rejected, colors must be #RRGGBB, fonts come from the preset list, every link must be http(s)
// or a site-relative path — so no CSS, script or javascript: URL can reach a public page through
// the website config. Lengths are capped so one tenant can't store an unbounded document.

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex color like #7A4B2A');
const text = (max: number) => z.string().trim().max(max);

/** http(s) URL or a path on this site ("/themes/..."), or empty. Rejects javascript:, data:, etc. */
export const safeUrl = z.string().trim().max(2000).refine((v) => {
  if (v === '') return true;
  if (v.startsWith('/') && !v.startsWith('//')) return true;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}, 'Use a link that starts with https://');

const font = z.enum(FONT_IDS);
const background = z.enum(['default', 'alt', 'primary', 'dark']);
const spacing = z.enum(['compact', 'normal', 'spacious']);
const ctaTarget = z.enum(['menu', 'about', 'contact', 'call', 'whatsapp', 'directions']);

const colors = z.strictObject({
  primary: hex, secondary: hex, accent: hex, background: hex, surface: hex, text: hex, muted: hex, buttonBg: hex, buttonText: hex,
});

const appearance = z.strictObject({
  colors,
  headingFont: font,
  bodyFont: font,
  fontScale: z.enum(['sm', 'md', 'lg']),
  radius: z.enum(['none', 'sm', 'md', 'lg', 'xl']),
  buttonStyle: z.enum(['solid', 'outline', 'pill', 'sharp']),
  cardStyle: z.enum(['elevated', 'bordered', 'flat']),
});

const header = z.strictObject({
  layout: z.enum(['centered', 'classic', 'bar', 'airy', 'stacked', 'editorial']),
  showName: z.boolean(),
  showNav: z.boolean(),
  showContactButton: z.boolean(),
  showOrderButton: z.boolean(),
  orderButtonText: text(30),
  sticky: z.boolean(),
  background: z.enum(['solid', 'transparent', 'primary']),
  announcement: text(140),
});

const menu = z.strictObject({
  layout: z.enum(['grid', 'list', 'image', 'compact']),
  categoryNav: z.enum(['tabs', 'pills', 'sidebar']),
  showImages: z.boolean(),
  showPrices: z.boolean(),
  showDescriptions: z.boolean(),
  addButton: z.enum(['solid', 'outline', 'icon']),
  categoryOrder: z.array(text(120)).max(200),
});

const footer = z.strictObject({
  layout: z.enum(['columns', 'centered', 'bold', 'minimal', 'editorial']),
  background: z.enum(['dark', 'primary', 'surface']),
  showLogo: z.boolean(),
  showAddress: z.boolean(),
  showPhone: z.boolean(),
  showEmail: z.boolean(),
  showHours: z.boolean(),
  showSocial: z.boolean(),
  showMapLink: z.boolean(),
  copyright: text(200),
});

const time = z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time like 09:30');
const day = z.strictObject({ closed: z.boolean(), open: time, close: time });

const contact = z.strictObject({
  address: text(400),
  phone: text(40),
  email: z.union([z.literal(''), z.string().trim().max(200).pipe(z.email('Enter a valid email'))]),
  whatsapp: text(40),
  mapsLink: safeUrl,
  socialLinks: z.strictObject({ instagram: safeUrl, facebook: safeUrl, twitter: safeUrl, youtube: safeUrl }),
  hours: z.strictObject({
    monday: day.optional(), tuesday: day.optional(), wednesday: day.optional(), thursday: day.optional(),
    friday: day.optional(), saturday: day.optional(), sunday: day.optional(),
  }),
});

const sectionBase = {
  id: z.string().min(1).max(80).regex(/^[A-Za-z0-9_-]+$/),
  visible: z.boolean(),
  title: text(120),
  subtitle: text(240),
  background,
  spacing,
};

const pick = z.strictObject({ productIds: z.array(z.string().max(64)).max(24), limit: z.number().int().min(1).max(24) });

const section = z.discriminatedUnion('type', [
  z.strictObject({
    ...sectionBase, type: z.literal('hero'),
    data: z.strictObject({
      heading: text(120), subheading: text(300), ctaText: text(40), ctaTarget, secondaryText: text(40), secondaryTarget: ctaTarget,
      imageUrl: safeUrl, slides: z.array(safeUrl).max(4), overlay: z.number().int().min(0).max(90),
      align: z.enum(['left', 'center']), height: z.enum(['medium', 'large', 'full']),
      layout: z.enum(['cinematic', 'split', 'promo', 'fresh', 'banner', 'editorial']),
    }),
  }),
  z.strictObject({ ...sectionBase, type: z.literal('featured'), data: pick }),
  z.strictObject({ ...sectionBase, type: z.literal('popular'), data: pick }),
  z.strictObject({ ...sectionBase, type: z.literal('categories'), data: z.strictObject({ style: z.enum(['tiles', 'chips']) }) }),
  z.strictObject({
    ...sectionBase, type: z.literal('offers'),
    data: z.strictObject({
      items: z.array(z.strictObject({
        id: z.string().min(1).max(80), title: text(80), description: text(240), badge: text(24), imageUrl: safeUrl,
      })).max(6),
    }),
  }),
  z.strictObject({ ...sectionBase, type: z.literal('menu'), data: z.strictObject({ limitPerCategory: z.number().int().min(1).max(30) }) }),
  z.strictObject({
    ...sectionBase, type: z.literal('about'),
    data: z.strictObject({ body: text(3000), imageUrl: safeUrl, layout: z.enum(['image-left', 'image-right', 'centered']) }),
  }),
  z.strictObject({
    ...sectionBase, type: z.literal('gallery'),
    data: z.strictObject({
      images: z.array(z.strictObject({ url: safeUrl.refine((v) => v !== '', 'Image is required'), caption: text(120) })).max(12),
      layout: z.enum(['grid', 'masonry', 'strip']),
    }),
  }),
  z.strictObject({ ...sectionBase, type: z.literal('hours'), data: z.strictObject({}) }),
  z.strictObject({ ...sectionBase, type: z.literal('contact'), data: z.strictObject({ showForm: z.boolean() }) }),
  z.strictObject({ ...sectionBase, type: z.literal('location'), data: z.strictObject({}) }),
  z.strictObject({ ...sectionBase, type: z.literal('social'), data: z.strictObject({}) }),
]);

export const siteConfigSchema = z.strictObject({
  schemaVersion: z.literal(2),
  theme: z.enum(STUDIO_THEME_IDS),
  themeVersion: z.number().int().min(1).max(100),
  brand: z.strictObject({ siteName: text(80), tagline: text(160), logoUrl: safeUrl, faviconUrl: safeUrl }),
  appearance,
  header,
  menu,
  footer,
  contact,
  sections: z.array(section).min(1).max(30).refine((s) => s.filter((x) => x.type === 'hero').length === 1, 'The homepage needs exactly one hero section')
    .refine((s) => new Set(s.map((x) => x.id)).size === s.length, 'Section ids must be unique'),
  pages: z.strictObject({ about: z.boolean(), contact: z.boolean() }),
  seo: z.strictObject({ metaTitle: text(120), metaDescription: text(320), ogImageUrl: safeUrl, keywords: text(300) }),
  meta: z.strictObject({ setupStep: z.number().int().min(0).max(10).optional(), businessStyle: text(40).optional() }).optional(),
});

export type ValidSiteConfig = z.infer<typeof siteConfigSchema>;

/** Readable first error for the Studio UI, e.g. "appearance.colors.primary: Use a 6-digit hex…". */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Invalid website settings';
  return issue.path.length ? `${describePath(issue.path)}: ${issue.message}` : issue.message;
}

export { publishProblems } from './checks';
