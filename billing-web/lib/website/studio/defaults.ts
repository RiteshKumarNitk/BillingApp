import type {
  SiteConfig, SiteSection, SiteSectionType, StudioThemeId, SiteContact, DayKey, SiteData, SectionBackground,
} from './types';
import { SECTION_TYPES } from './types';
import { getStudioTheme, isStudioTheme, DEFAULT_STUDIO_THEME, THEME_STOCK_IMAGES, type StudioTheme } from './themes';
import type { ThemeSkin } from './types';
import { isFontId, FONT_PRESETS } from './fonts';

// Default content and the config transformations the Studio needs: building a fresh config for a
// tenant, switching theme without losing the tenant's content, resetting appearance or a single
// section, and normalizing any stored config (old, partial or hand-edited) into a complete one.

export const DAYS: DayKey[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

/** The voice each theme uses for its default section titles. */
const TITLES: Record<ThemeSkin, Partial<Record<SiteSectionType, [string, string]>>> = {
  royal: {
    featured: ["Chef's signatures", 'Dishes our kitchen is proudest of'],
    popular: ['Guest favourites', 'Most ordered this season'],
    categories: ['The menu', 'Explore by course'],
    offers: ['Seasonal experiences', 'Set menus and evenings worth planning'],
    menu: ['A la carte', 'Our full menu'],
    about: ['Our story', ''],
    gallery: ['The room', 'Moments from our dining room'],
    hours: ['Opening hours', ''],
    contact: ['Reservations & enquiries', 'We would be delighted to host you'],
    location: ['Find us', ''],
    social: ['Follow along', ''],
  },
  cozy: {
    featured: ["Today's favourites", 'Freshly made, every morning'],
    popular: ['Most loved', 'What our regulars order'],
    categories: ['Browse the menu', 'Something for every craving'],
    offers: ['Little treats', 'Offers worth stopping by for'],
    menu: ['Our menu', 'Coffee, bakes and everything in between'],
    about: ['Hello, neighbour', ''],
    gallery: ['Inside the cafe', ''],
    hours: ['When we are open', ''],
    contact: ['Say hello', 'Questions, bulk orders or just a chat'],
    location: ['Come visit', ''],
    social: ['Follow us', ''],
  },
  urban: {
    featured: ['Fan favourites', 'The ones everyone orders'],
    popular: ['Bestsellers', 'Hot right now'],
    categories: ['What are you craving?', ''],
    offers: ['Combo deals', 'More food, better price'],
    menu: ['Full menu', 'Pick it, order it, pick it up'],
    about: ['About us', ''],
    gallery: ['Food pics', ''],
    hours: ['Hours', ''],
    contact: ['Get in touch', 'Bulk orders and parties welcome'],
    location: ['Find us', ''],
    social: ['Follow us', ''],
  },
  fresh: {
    featured: ['Fresh picks', 'Seasonal and made to order'],
    popular: ['Most ordered', ''],
    categories: ['Eat well', 'Choose what you feel like'],
    offers: ['Good-for-you deals', ''],
    menu: ['The menu', 'Simple ingredients, prepared fresh'],
    about: ['Food that feels good', ''],
    gallery: ['From our kitchen', ''],
    hours: ['Open hours', ''],
    contact: ['Contact', ''],
    location: ['Visit us', ''],
    social: ['Stay in touch', ''],
  },
  heritage: {
    featured: ['House specialities', 'Recipes handed down through generations'],
    popular: ['Family favourites', ''],
    categories: ['Our kitchen', 'From the tandoor to the dessert counter'],
    offers: ['Festive offers', 'Thalis and celebrations'],
    menu: ['The menu', 'Authentic flavours, slow cooked'],
    about: ['Our heritage', ''],
    gallery: ['Our table', ''],
    hours: ['Timings', ''],
    contact: ['Get in touch', 'Celebrations and group bookings welcome'],
    location: ['How to reach us', ''],
    social: ['Follow us', ''],
  },
  minimal: {
    featured: ['Selected', ''],
    popular: ['Most ordered', ''],
    categories: ['Index', ''],
    offers: ['Now', ''],
    menu: ['Menu', ''],
    about: ['About', ''],
    gallery: ['Studio', ''],
    hours: ['Hours', ''],
    contact: ['Contact', ''],
    location: ['Location', ''],
    social: ['Elsewhere', ''],
  },
};

const BACKGROUNDS: Record<ThemeSkin, Partial<Record<SiteSectionType, SectionBackground>>> = {
  royal: { about: 'alt', gallery: 'default', hours: 'alt', contact: 'default' },
  cozy: { categories: 'alt', offers: 'primary', hours: 'alt' },
  urban: { offers: 'dark', categories: 'alt', contact: 'alt' },
  fresh: { featured: 'alt', offers: 'alt', hours: 'alt' },
  heritage: { about: 'alt', offers: 'primary', hours: 'alt' },
  minimal: { about: 'alt', hours: 'alt' },
};

let seq = 0;
export function newSectionId(type: string): string {
  seq = (seq + 1) % 1e6;
  return `${type}-${Date.now().toString(36)}${seq.toString(36)}`;
}

type Ctx = { name?: string; tagline?: string | null; aboutText?: string | null; coverImageUrl?: string | null; shopFrontImageUrl?: string | null };

export function defaultSection(type: SiteSectionType, theme: StudioTheme, ctx: Ctx = {}, id?: string): SiteSection {
  const [title, subtitle] = TITLES[theme.skin][type] ?? ['', ''];
  const base = {
    id: id ?? newSectionId(type),
    visible: theme.sectionOrder.includes(type),
    title,
    subtitle,
    background: BACKGROUNDS[theme.skin][type] ?? 'default',
    spacing: 'normal' as const,
  };
  const name = ctx.name || 'Our restaurant';
  switch (type) {
    case 'hero':
      return {
        ...base, type, title: '', subtitle: '', background: 'default',
        data: {
          heading: ctx.tagline || `Welcome to ${name}`,
          subheading: theme.skin === 'royal' ? 'An evening of seasonal tasting menus, crafted with care.'
            : theme.skin === 'urban' ? 'Smashed, stacked and served hot. Order online and skip the queue.'
              : theme.skin === 'heritage' ? 'Slow-cooked recipes and warm hospitality, the way it has always been.'
                : theme.skin === 'fresh' ? 'Bowls, salads and pressed juices made fresh, every single day.'
                  : theme.skin === 'minimal' ? 'Baked every morning. Served simply.'
                    : 'Great coffee, fresh bakes and a seat that is always yours.',
          ctaText: theme.skin === 'royal' ? 'View the menu' : 'Order now',
          ctaTarget: 'menu',
          secondaryText: theme.skin === 'urban' ? '' : 'Find us',
          secondaryTarget: theme.skin === 'royal' ? 'contact' : 'directions',
          imageUrl: ctx.coverImageUrl || theme.hero.imageUrl,
          slides: [],
          overlay: theme.hero.overlay,
          align: theme.hero.align,
          height: theme.hero.height,
          layout: theme.hero.layout,
        },
      };
    case 'featured':
    case 'popular':
      return { ...base, type, data: { productIds: [], limit: theme.skin === 'urban' ? 8 : 6 } };
    case 'categories':
      return { ...base, type, data: { style: theme.skin === 'urban' || theme.skin === 'fresh' ? 'chips' : 'tiles' } };
    case 'offers':
      return {
        ...base, type,
        data: {
          items: theme.skin === 'urban' ? [
            { id: newSectionId('offer'), title: 'Burger + fries + drink', description: 'Any classic burger with fries and a cold drink.', badge: 'Combo', imageUrl: '' },
            { id: newSectionId('offer'), title: 'Two pizzas, one price', description: 'Pick any two regular pizzas.', badge: 'Weekend', imageUrl: '' },
          ] : [
            { id: newSectionId('offer'), title: 'Breakfast for two', description: 'Two hot drinks and two bakes.', badge: 'Mornings', imageUrl: '' },
          ],
        },
      };
    case 'menu':
      return { ...base, type, data: { limitPerCategory: theme.skin === 'royal' || theme.skin === 'heritage' ? 5 : 4 } };
    case 'about':
      return {
        ...base, type,
        data: {
          body: ctx.aboutText || `${name} is a neighbourhood favourite. We cook with fresh ingredients, serve with a smile and keep the menu honest. Drop by, or order online and pick up when it is ready.`,
          imageUrl: ctx.shopFrontImageUrl || theme.aboutImageUrl,
          layout: theme.skin === 'minimal' || theme.skin === 'fresh' ? 'image-right' : theme.skin === 'heritage' ? 'centered' : 'image-left',
        },
      };
    case 'gallery':
      return { ...base, type, data: { images: [], layout: theme.skin === 'minimal' ? 'strip' : theme.skin === 'royal' ? 'masonry' : 'grid' } };
    case 'contact':
      return { ...base, type, data: { showForm: true } };
    case 'hours':
    case 'location':
    case 'social':
      return { ...base, type, data: {} } as SiteSection;
  }
}

export function defaultContact(tenant?: Partial<SiteData> | null): SiteContact {
  return {
    address: [tenant?.address, tenant?.city].filter(Boolean).join(', '),
    phone: tenant?.phone || '',
    email: tenant?.email || '',
    whatsapp: '',
    mapsLink: '',
    socialLinks: { instagram: '', facebook: '', twitter: '', youtube: '' },
    hours: {},
  };
}

export function buildDefaultSiteConfig(themeId: StudioThemeId, tenant?: Partial<SiteData> | null): SiteConfig {
  const theme = getStudioTheme(themeId);
  const ctx: Ctx = {
    name: tenant?.name, tagline: tenant?.tagline, aboutText: tenant?.aboutText,
    coverImageUrl: tenant?.coverImageUrl, shopFrontImageUrl: tenant?.shopFrontImageUrl,
  };
  const ordered: SiteSectionType[] = [...theme.sectionOrder, ...SECTION_TYPES.filter((t) => !theme.sectionOrder.includes(t))];
  return {
    schemaVersion: 2,
    theme: theme.id,
    themeVersion: theme.version,
    brand: { siteName: tenant?.name || '', tagline: tenant?.tagline || '', logoUrl: tenant?.logoUrl || '', faviconUrl: '' },
    appearance: structuredClone(theme.appearance),
    header: { ...theme.header },
    menu: { ...theme.menu, categoryOrder: [] },
    footer: { ...theme.footer },
    contact: defaultContact(tenant),
    sections: ordered.map((type) => defaultSection(type, theme, ctx)),
    pages: { about: true, contact: true },
    seo: { metaTitle: '', metaDescription: '', ogImageUrl: '', keywords: '' },
    meta: {},
  };
}

/**
 * Switch a config to another theme. The tenant's brand, contact details, SEO, menu choices and every
 * section's content are kept; the new theme brings its design tokens, header/hero/footer layouts and
 * section order. Images still set to the old theme's stock photo move to the new theme's photo, so
 * a tenant who never uploaded their own doesn't end up with the previous theme's picture.
 */
export function applyTheme(config: SiteConfig, themeId: StudioThemeId): SiteConfig {
  const theme = getStudioTheme(themeId);
  const byType = new Map<SiteSectionType, SiteSection>();
  for (const s of config.sections) if (!byType.has(s.type)) byType.set(s.type, s);
  const ordered: SiteSectionType[] = [...theme.sectionOrder, ...SECTION_TYPES.filter((t) => !theme.sectionOrder.includes(t))];
  const sections = ordered.map((type) => {
    const fresh = defaultSection(type, theme);
    const old = byType.get(type);
    if (!old) return fresh;
    // Shown if the new theme shows it or the tenant had it on (their gallery/offers stay visible).
    const merged = { ...old, visible: old.visible || fresh.visible, background: fresh.background } as SiteSection;
    if (merged.type === 'hero' && fresh.type === 'hero') {
      const img = THEME_STOCK_IMAGES.has(merged.data.imageUrl) || !merged.data.imageUrl ? fresh.data.imageUrl : merged.data.imageUrl;
      merged.data = { ...merged.data, imageUrl: img, layout: fresh.data.layout, overlay: fresh.data.overlay, align: fresh.data.align, height: fresh.data.height };
      merged.visible = true;
    }
    if (merged.type === 'about' && fresh.type === 'about') {
      const img = THEME_STOCK_IMAGES.has(merged.data.imageUrl) || !merged.data.imageUrl ? fresh.data.imageUrl : merged.data.imageUrl;
      merged.data = { ...merged.data, imageUrl: img, layout: fresh.data.layout };
    }
    // Keep a title the tenant wrote; replace one that is still the old theme's default wording.
    const oldTheme = getStudioTheme(config.theme);
    const oldDefault = TITLES[oldTheme.skin][type];
    if (oldDefault && merged.title === oldDefault[0]) { merged.title = fresh.title; merged.subtitle = fresh.subtitle; }
    return merged;
  });
  return {
    ...config,
    theme: theme.id,
    themeVersion: theme.version,
    appearance: structuredClone(theme.appearance),
    header: { ...theme.header, announcement: config.header.announcement || theme.header.announcement, orderButtonText: theme.header.orderButtonText },
    menu: { ...theme.menu, categoryOrder: config.menu.categoryOrder },
    footer: { ...theme.footer, copyright: config.footer.copyright },
    sections,
  };
}

/** Design tokens and header/menu/footer layout back to the theme's defaults; content untouched. */
export function resetAppearance(config: SiteConfig): SiteConfig {
  const theme = getStudioTheme(config.theme);
  return {
    ...config,
    appearance: structuredClone(theme.appearance),
    header: { ...theme.header, announcement: config.header.announcement },
    menu: { ...theme.menu, categoryOrder: config.menu.categoryOrder },
    footer: { ...theme.footer, copyright: config.footer.copyright },
  };
}

export function resetSection(config: SiteConfig, sectionId: string, tenant?: Partial<SiteData> | null): SiteConfig {
  const theme = getStudioTheme(config.theme);
  return {
    ...config,
    sections: config.sections.map((s) => s.id === sectionId
      ? { ...defaultSection(s.type, theme, { name: tenant?.name, tagline: tenant?.tagline, aboutText: tenant?.aboutText }, s.id), visible: s.visible }
      : s),
  };
}

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/** Fill gaps from `fallback`, keeping only keys `fallback` knows, with matching primitive types. */
function mergeShape<T>(fallback: T, value: unknown): T {
  if (!isObj(fallback) || !isObj(value)) {
    if (Array.isArray(fallback)) return (Array.isArray(value) ? value : fallback) as T;
    return (typeof value === typeof fallback && value !== null ? value : fallback) as T;
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(fallback)) out[key] = mergeShape((fallback as Record<string, unknown>)[key], value[key]);
  return out as T;
}

/**
 * Turn any stored config into a complete, current-shape SiteConfig: unknown keys and section types
 * are dropped, missing keys come from the theme defaults. Never throws. Shape only — the values are
 * validated separately (schema.ts) before anything is written.
 */
export function normalizeSiteConfig(raw: unknown, tenant?: Partial<SiteData> | null): SiteConfig {
  const r = isObj(raw) ? raw : {};
  const themeId = isStudioTheme(r.theme) ? r.theme : DEFAULT_STUDIO_THEME;
  const theme = getStudioTheme(themeId);
  const base = buildDefaultSiteConfig(themeId, tenant);
  const sectionsRaw = Array.isArray(r.sections) ? r.sections : null;
  const sections: SiteSection[] = [];
  if (sectionsRaw) {
    const seen = new Set<string>();
    for (const s of sectionsRaw) {
      if (!isObj(s) || !SECTION_TYPES.includes(s.type as SiteSectionType)) continue;
      const fresh = defaultSection(s.type as SiteSectionType, theme, {}, typeof s.id === 'string' && s.id ? s.id : undefined);
      if (seen.has(fresh.id)) fresh.id = newSectionId(fresh.type);
      seen.add(fresh.id);
      const merged = mergeShape(fresh, s) as SiteSection;
      // Arrays of objects (offers, gallery) are taken as stored; give each item the full shape.
      if (merged.type === 'offers') merged.data.items = (merged.data.items || []).filter(isObj).map((it) => mergeShape({ id: newSectionId('offer'), title: '', description: '', badge: '', imageUrl: '' }, it));
      if (merged.type === 'gallery') merged.data.images = (merged.data.images || []).filter(isObj).map((it) => mergeShape({ url: '', caption: '' }, it)).filter((it) => it.url);
      if (merged.type === 'featured' || merged.type === 'popular') merged.data.productIds = (merged.data.productIds || []).filter((x) => typeof x === 'string');
      if (merged.type === 'hero') merged.data.slides = (merged.data.slides || []).filter((x) => typeof x === 'string' && x);
      sections.push(merged);
    }
    // A hero is always present (it can be edited but not removed).
    if (!sections.some((s) => s.type === 'hero')) sections.unshift(base.sections.find((s) => s.type === 'hero')!);
  }
  const out = mergeShape(base, { ...r, sections: undefined }) as SiteConfig;
  out.schemaVersion = 2;
  out.theme = themeId;
  out.themeVersion = typeof r.themeVersion === 'number' ? r.themeVersion : theme.version;
  out.sections = sectionsRaw ? sections : base.sections;
  out.menu.categoryOrder = (out.menu.categoryOrder || []).filter((x) => typeof x === 'string');
  out.meta = isObj(r.meta) ? mergeShape({ setupStep: 0, businessStyle: '' }, r.meta) : {};
  // Colors: anything that isn't #RRGGBB (e.g. a #RGB or a CSS name from an older editor) falls
  // back to the theme's color instead of failing validation later.
  for (const key of Object.keys(out.appearance.colors) as (keyof typeof out.appearance.colors)[]) {
    out.appearance.colors[key] = toHex6(out.appearance.colors[key]) ?? theme.appearance.colors[key];
  }
  if (!isFontId(out.appearance.headingFont)) out.appearance.headingFont = theme.appearance.headingFont;
  if (!isFontId(out.appearance.bodyFont) || !FONT_PRESETS[out.appearance.bodyFont].body) out.appearance.bodyFont = theme.appearance.bodyFont;
  // Hours: an object keyed by day (the fallback has no keys, so mergeShape alone would drop them).
  const rawHours = isObj(r.contact) && isObj(r.contact.hours) ? r.contact.hours : {};
  out.contact.hours = {};
  for (const d of DAYS) {
    const h = rawHours[d];
    if (!isObj(h)) continue;
    const t = (v: unknown) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '');
    out.contact.hours[d] = { closed: h.closed === true, open: t(h.open), close: t(h.close) };
  }
  return out;
}

export function toHex6(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  const m = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/.exec(s);
  return m ? `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}`.toUpperCase() : null;
}

/** The categories a menu shows, in the tenant's chosen order (unlisted ones alphabetically after). */
export function orderedCategories(products: { category?: string | null }[], order: string[]): string[] {
  const all = Array.from(new Set(products.map((p) => p.category || 'Other')));
  const listed = order.filter((c) => all.includes(c));
  const rest = all.filter((c) => !listed.includes(c)).sort((a, b) => a.localeCompare(b));
  return [...listed, ...rest];
}
