import type {
  StudioThemeId, ThemeSkin, SiteAppearance, SiteHeaderConfig, SiteMenuConfig, SiteFooterConfig, HeroData, SiteSectionType, SiteColors,
} from './types';
import { STUDIO_THEME_IDS } from './types';

// The six Website Studio themes. A theme is data, not code: design tokens (colors, fonts, radius,
// button and card style), the default layout of the header, hero, menu and footer, the homepage
// section order, and a "skin" that the shared renderer (components/website/studio) uses for the
// parts that are a theme's character rather than a tenant setting — product card design, heading
// treatment and ornaments. Every theme renders the same tenant data through the same components,
// so all six support ordering, the cart and every section; they differ in structure, not just color.
//
// Versioning: `version` is stored with each published site (Website.themeVersion). A future change
// that alters a theme's structure ships as version 2 with the renderer keeping version-1 output for
// sites published on version 1, so a theme update never silently restyles a live site.

export type ThemeCategory = 'restaurant' | 'cafe' | 'fast-food' | 'fine-dining' | 'bakery' | 'modern' | 'healthy' | 'indian';

export const THEME_CATEGORY_LABELS: Record<ThemeCategory, string> = {
  restaurant: 'Restaurant',
  cafe: 'Cafe',
  'fast-food': 'Fast Food',
  'fine-dining': 'Fine Dining',
  bakery: 'Bakery',
  modern: 'Modern',
  healthy: 'Healthy',
  indian: 'Indian',
};

/** Filters shown in the theme gallery, in order. */
export const GALLERY_FILTERS: ('all' | ThemeCategory)[] = ['all', 'restaurant', 'cafe', 'fast-food', 'fine-dining', 'bakery', 'modern'];

export interface Palette { name: string; colors: Partial<SiteColors> }

export interface StudioTheme {
  id: StudioThemeId;
  name: string;
  tagline: string;
  description: string;
  bestFor: string;
  categories: ThemeCategory[];
  version: number;
  skin: ThemeSkin;
  appearance: SiteAppearance;
  header: SiteHeaderConfig;
  menu: SiteMenuConfig;
  footer: SiteFooterConfig;
  hero: Pick<HeroData, 'layout' | 'overlay' | 'align' | 'height' | 'imageUrl'>;
  aboutImageUrl: string;
  /** Homepage sections shown by default, in order. The rest are added hidden. */
  sectionOrder: SiteSectionType[];
  palettes: Palette[];
  /** Highlights listed on the theme card and showcase. */
  features: string[];
  screenshots: { desktop: string; mobile: string };
}

const media = (key: string) => `/themes/media/${key}.webp`;
const shots = (id: string) => ({ desktop: `/themes/shots/${id}-desktop.jpg`, mobile: `/themes/shots/${id}-mobile.jpg` });

export const STUDIO_THEMES: StudioTheme[] = [
  {
    id: 'royal-dining',
    name: 'Royal Dining',
    tagline: 'Black, gold and candlelight',
    description: 'A cinematic, full-screen hero, elegant serif headings and a refined list menu for an evening of fine dining.',
    bestFor: 'Fine dining, premium restaurants and hotel restaurants',
    categories: ['fine-dining', 'restaurant'],
    version: 1,
    skin: 'royal',
    appearance: {
      colors: {
        primary: '#C9A45C', secondary: '#1C1C21', accent: '#E8CF94', background: '#0E0E10', surface: '#18181C',
        text: '#F3EDE2', muted: '#A39D92', buttonBg: '#C9A45C', buttonText: '#141414',
      },
      headingFont: 'playfair', bodyFont: 'dm-sans', fontScale: 'md', radius: 'none', buttonStyle: 'sharp', cardStyle: 'flat',
    },
    header: { layout: 'centered', showName: true, showNav: true, showContactButton: true, showOrderButton: true, orderButtonText: 'Reserve & order', sticky: true, background: 'transparent', announcement: '' },
    menu: { layout: 'list', categoryNav: 'tabs', showImages: true, showPrices: true, showDescriptions: true, addButton: 'outline', categoryOrder: [] },
    footer: { layout: 'columns', background: 'dark', showLogo: true, showAddress: true, showPhone: true, showEmail: true, showHours: true, showSocial: true, showMapLink: true, copyright: '' },
    hero: { layout: 'cinematic', overlay: 55, align: 'center', height: 'full', imageUrl: media('royal-hero') },
    aboutImageUrl: media('royal-interior'),
    sectionOrder: ['hero', 'about', 'featured', 'menu', 'gallery', 'hours', 'contact', 'location'],
    palettes: [
      { name: 'Midnight gold', colors: { primary: '#C9A45C', accent: '#E8CF94', background: '#0E0E10', surface: '#18181C', text: '#F3EDE2', buttonBg: '#C9A45C', buttonText: '#141414' } },
      { name: 'Bordeaux', colors: { primary: '#B88A5A', accent: '#D9B48A', background: '#1A0D10', surface: '#24141A', text: '#F4E9E1', buttonBg: '#B88A5A', buttonText: '#1A0D10' } },
      { name: 'Emerald room', colors: { primary: '#C2A35E', accent: '#DCC48C', background: '#0C1612', surface: '#13211B', text: '#EEF0E8', buttonBg: '#C2A35E', buttonText: '#0C1612' } },
    ],
    features: ['Full-screen cinematic hero', 'Elegant list menu', 'Gold hairline details', 'Dark, high-contrast palette'],
    screenshots: shots('royal-dining'),
  },
  {
    id: 'cozy-cafe',
    name: 'Cozy Cafe',
    tagline: 'Warm cream, coffee brown',
    description: 'Rounded cards, a friendly serif and warm photography — made for coffee shops, cafes and bakeries.',
    bestFor: 'Coffee shops, cafes and bakeries',
    categories: ['cafe', 'bakery'],
    version: 1,
    skin: 'cozy',
    appearance: {
      colors: {
        primary: '#7A4B2A', secondary: '#EADCC6', accent: '#D99A4E', background: '#F7F0E6', surface: '#FFFDF9',
        text: '#3B2A20', muted: '#85705F', buttonBg: '#7A4B2A', buttonText: '#FFF8F0',
      },
      headingFont: 'fraunces', bodyFont: 'nunito', fontScale: 'md', radius: 'xl', buttonStyle: 'pill', cardStyle: 'elevated',
    },
    header: { layout: 'classic', showName: true, showNav: true, showContactButton: false, showOrderButton: true, orderButtonText: 'Order now', sticky: true, background: 'solid', announcement: '' },
    menu: { layout: 'grid', categoryNav: 'pills', showImages: true, showPrices: true, showDescriptions: true, addButton: 'solid', categoryOrder: [] },
    footer: { layout: 'centered', background: 'primary', showLogo: true, showAddress: true, showPhone: true, showEmail: true, showHours: true, showSocial: true, showMapLink: true, copyright: '' },
    hero: { layout: 'split', overlay: 0, align: 'left', height: 'large', imageUrl: media('cozy-latte') },
    aboutImageUrl: media('cozy-interior'),
    sectionOrder: ['hero', 'featured', 'categories', 'about', 'offers', 'gallery', 'hours', 'location'],
    palettes: [
      { name: 'Espresso & cream', colors: { primary: '#7A4B2A', accent: '#D99A4E', background: '#F7F0E6', surface: '#FFFDF9', text: '#3B2A20', buttonBg: '#7A4B2A', buttonText: '#FFF8F0' } },
      { name: 'Mocha', colors: { primary: '#5B3A29', accent: '#C58B55', background: '#F3EBE1', surface: '#FFFFFF', text: '#2E1F17', buttonBg: '#5B3A29', buttonText: '#FFFFFF' } },
      { name: 'Matcha latte', colors: { primary: '#5E6E45', accent: '#C9A86A', background: '#F4F1E7', surface: '#FFFFFF', text: '#2C2F22', buttonBg: '#5E6E45', buttonText: '#FFFFFF' } },
    ],
    features: ['Split hero with photo', 'Rounded product cards', 'Category tiles', 'Warm, friendly typography'],
    screenshots: shots('cozy-cafe'),
  },
  {
    id: 'urban-fast-food',
    name: 'Urban Fast Food',
    tagline: 'Bold, loud and hungry',
    description: 'Big type, bright color, combo banners and an Order button that never leaves the screen.',
    bestFor: 'Burger and pizza places, quick service and cloud kitchens',
    categories: ['fast-food', 'restaurant'],
    version: 1,
    skin: 'urban',
    appearance: {
      colors: {
        primary: '#E63B2E', secondary: '#FFC93C', accent: '#FF8A00', background: '#FFF8EE', surface: '#FFFFFF',
        text: '#1A1A1A', muted: '#6A625A', buttonBg: '#E63B2E', buttonText: '#FFFFFF',
      },
      headingFont: 'bebas', bodyFont: 'poppins', fontScale: 'md', radius: 'lg', buttonStyle: 'solid', cardStyle: 'elevated',
    },
    header: { layout: 'bar', showName: true, showNav: true, showContactButton: false, showOrderButton: true, orderButtonText: 'Order now', sticky: true, background: 'solid', announcement: 'Order online from our full menu' },
    menu: { layout: 'image', categoryNav: 'pills', showImages: true, showPrices: true, showDescriptions: true, addButton: 'solid', categoryOrder: [] },
    footer: { layout: 'bold', background: 'primary', showLogo: true, showAddress: true, showPhone: true, showEmail: false, showHours: true, showSocial: true, showMapLink: true, copyright: '' },
    hero: { layout: 'promo', overlay: 0, align: 'left', height: 'large', imageUrl: media('urban-hero') },
    aboutImageUrl: media('urban-street'),
    sectionOrder: ['hero', 'offers', 'popular', 'categories', 'menu', 'contact', 'location'],
    palettes: [
      { name: 'Ketchup & mustard', colors: { primary: '#E63B2E', secondary: '#FFC93C', accent: '#FF8A00', background: '#FFF8EE', buttonBg: '#E63B2E', buttonText: '#FFFFFF' } },
      { name: 'Midnight grill', colors: { primary: '#FFB800', secondary: '#FF5A1F', accent: '#FF5A1F', background: '#141414', surface: '#1F1F1F', text: '#FFFFFF', muted: '#B5B5B5', buttonBg: '#FFB800', buttonText: '#141414' } },
      { name: 'Chili', colors: { primary: '#C8102E', secondary: '#FFD23F', accent: '#2EC4B6', background: '#FFFFFF', buttonBg: '#C8102E', buttonText: '#FFFFFF' } },
    ],
    features: ['Promo hero with big type', 'Combo and offer banners', 'Image-first menu cards', 'Always-visible Order button'],
    screenshots: shots('urban-fast-food'),
  },
  {
    id: 'fresh-organic',
    name: 'Fresh Organic',
    tagline: 'Sage green and daylight',
    description: 'Clean natural type, airy spacing and minimal cards that let fresh food photography breathe.',
    bestFor: 'Healthy food, juice bars, salad and organic cafes',
    categories: ['cafe', 'restaurant', 'healthy'],
    version: 1,
    skin: 'fresh',
    appearance: {
      colors: {
        primary: '#4F7A5A', secondary: '#E5EDE3', accent: '#E3A23B', background: '#FAFBF7', surface: '#FFFFFF',
        text: '#1F2A22', muted: '#627066', buttonBg: '#4F7A5A', buttonText: '#FFFFFF',
      },
      headingFont: 'outfit', bodyFont: 'dm-sans', fontScale: 'md', radius: 'lg', buttonStyle: 'pill', cardStyle: 'bordered',
    },
    header: { layout: 'airy', showName: true, showNav: true, showContactButton: false, showOrderButton: true, orderButtonText: 'Order fresh', sticky: true, background: 'solid', announcement: '' },
    menu: { layout: 'grid', categoryNav: 'tabs', showImages: true, showPrices: true, showDescriptions: true, addButton: 'icon', categoryOrder: [] },
    footer: { layout: 'minimal', background: 'surface', showLogo: true, showAddress: true, showPhone: true, showEmail: true, showHours: true, showSocial: true, showMapLink: true, copyright: '' },
    hero: { layout: 'fresh', overlay: 0, align: 'left', height: 'large', imageUrl: media('fresh-hero') },
    aboutImageUrl: media('fresh-interior'),
    sectionOrder: ['hero', 'categories', 'featured', 'about', 'offers', 'menu', 'hours', 'location'],
    palettes: [
      { name: 'Sage', colors: { primary: '#4F7A5A', accent: '#E3A23B', background: '#FAFBF7', buttonBg: '#4F7A5A', buttonText: '#FFFFFF' } },
      { name: 'Citrus grove', colors: { primary: '#3E7C4F', accent: '#F28C28', background: '#FFFDF6', buttonBg: '#3E7C4F', buttonText: '#FFFFFF' } },
      { name: 'Beetroot', colors: { primary: '#8E2C48', accent: '#7BA05B', background: '#FBF8F6', buttonBg: '#8E2C48', buttonText: '#FFFFFF' } },
    ],
    features: ['Light split hero with highlights', 'Minimal bordered cards', 'Generous white space', 'Natural, modern typography'],
    screenshots: shots('fresh-organic'),
  },
  {
    id: 'indian-heritage',
    name: 'Indian Heritage',
    tagline: 'Maroon, saffron and warm cream',
    description: 'A rich framed banner, traditional ornament details and a menu that reads like a family recipe book.',
    bestFor: 'Indian restaurants, thali houses and family restaurants',
    categories: ['restaurant', 'indian'],
    version: 1,
    skin: 'heritage',
    appearance: {
      colors: {
        primary: '#7B1E1E', secondary: '#F2E2C4', accent: '#E08A1E', background: '#FBF4E8', surface: '#FFFAF1',
        text: '#3A1A14', muted: '#7E6255', buttonBg: '#7B1E1E', buttonText: '#FFF4E0',
      },
      headingFont: 'marcellus', bodyFont: 'lora', fontScale: 'md', radius: 'md', buttonStyle: 'solid', cardStyle: 'bordered',
    },
    header: { layout: 'stacked', showName: true, showNav: true, showContactButton: true, showOrderButton: true, orderButtonText: 'Order now', sticky: true, background: 'solid', announcement: '' },
    menu: { layout: 'list', categoryNav: 'pills', showImages: true, showPrices: true, showDescriptions: true, addButton: 'solid', categoryOrder: [] },
    footer: { layout: 'centered', background: 'primary', showLogo: true, showAddress: true, showPhone: true, showEmail: true, showHours: true, showSocial: true, showMapLink: true, copyright: '' },
    hero: { layout: 'banner', overlay: 45, align: 'center', height: 'large', imageUrl: media('heritage-hero') },
    aboutImageUrl: media('heritage-dining'),
    sectionOrder: ['hero', 'about', 'featured', 'menu', 'offers', 'gallery', 'hours', 'contact', 'location'],
    palettes: [
      { name: 'Maroon & saffron', colors: { primary: '#7B1E1E', accent: '#E08A1E', background: '#FBF4E8', buttonBg: '#7B1E1E', buttonText: '#FFF4E0' } },
      { name: 'Peacock', colors: { primary: '#0F5257', accent: '#D4A017', background: '#F8F3E6', buttonBg: '#0F5257', buttonText: '#FFFFFF' } },
      { name: 'Marigold', colors: { primary: '#8A3B12', accent: '#F2A900', background: '#FFF7E8', buttonBg: '#8A3B12', buttonText: '#FFF7E8' } },
    ],
    features: ['Framed hero banner', 'Ornamental dividers', 'Recipe-book list menu', 'Rich traditional palette'],
    screenshots: shots('indian-heritage'),
  },
  {
    id: 'modern-minimal',
    name: 'Modern Minimal',
    tagline: 'Monochrome and editorial',
    description: 'Editorial type, hairline borders and a clean grid. Nothing on the page but your food.',
    bestFor: 'Contemporary restaurants, bakeries and modern cafes',
    categories: ['modern', 'bakery', 'cafe'],
    version: 1,
    skin: 'minimal',
    appearance: {
      colors: {
        primary: '#111111', secondary: '#E7E5E4', accent: '#8C8C8C', background: '#FFFFFF', surface: '#F5F5F4',
        text: '#111111', muted: '#6B6B6B', buttonBg: '#111111', buttonText: '#FFFFFF',
      },
      headingFont: 'dm-serif', bodyFont: 'inter', fontScale: 'md', radius: 'none', buttonStyle: 'sharp', cardStyle: 'flat',
    },
    header: { layout: 'editorial', showName: true, showNav: true, showContactButton: false, showOrderButton: true, orderButtonText: 'Order', sticky: true, background: 'solid', announcement: '' },
    menu: { layout: 'grid', categoryNav: 'tabs', showImages: true, showPrices: true, showDescriptions: false, addButton: 'outline', categoryOrder: [] },
    footer: { layout: 'editorial', background: 'surface', showLogo: false, showAddress: true, showPhone: true, showEmail: true, showHours: true, showSocial: true, showMapLink: true, copyright: '' },
    hero: { layout: 'editorial', overlay: 0, align: 'left', height: 'large', imageUrl: media('minimal-hero') },
    aboutImageUrl: media('minimal-cafe'),
    sectionOrder: ['hero', 'featured', 'about', 'gallery', 'menu', 'hours', 'location', 'social'],
    palettes: [
      { name: 'Ink', colors: { primary: '#111111', accent: '#8C8C8C', background: '#FFFFFF', surface: '#F5F5F4', text: '#111111', buttonBg: '#111111', buttonText: '#FFFFFF' } },
      { name: 'Stone', colors: { primary: '#3F3A36', accent: '#A8A29E', background: '#FAF8F5', surface: '#F0ECE6', text: '#26221F', buttonBg: '#3F3A36', buttonText: '#FFFFFF' } },
      { name: 'Night', colors: { primary: '#F5F5F5', accent: '#9CA3AF', background: '#0F0F0F', surface: '#1A1A1A', text: '#F5F5F5', muted: '#A3A3A3', buttonBg: '#F5F5F5', buttonText: '#0F0F0F' } },
    ],
    features: ['Editorial headline and photo', 'Clean grid with hairlines', 'Monochrome palette', 'Large food images'],
    screenshots: shots('modern-minimal'),
  },
];

export const DEFAULT_STUDIO_THEME: StudioThemeId = 'cozy-cafe';

export function isStudioTheme(id: unknown): id is StudioThemeId {
  return typeof id === 'string' && (STUDIO_THEME_IDS as readonly string[]).includes(id);
}

export function getStudioTheme(id: unknown): StudioTheme {
  return STUDIO_THEMES.find((t) => t.id === id) ?? STUDIO_THEMES.find((t) => t.id === DEFAULT_STUDIO_THEME)!;
}

/** Theme default images, used to tell "still the theme's stock photo" from "the tenant's own". */
export const THEME_STOCK_IMAGES = new Set(STUDIO_THEMES.flatMap((t) => [t.hero.imageUrl, t.aboutImageUrl]));

/** Studio counterpart of each classic-builder theme, for plans written before Website Studio. */
export const CLASSIC_TO_STUDIO: Record<string, StudioThemeId> = {
  'modern-restaurant': 'modern-minimal',
  'premium-food': 'royal-dining',
  'minimal-cafe': 'cozy-cafe',
  'modern-coffee': 'modern-minimal',
  'luxury-coffee': 'royal-dining',
  'sweet-bakery': 'cozy-cafe',
  'tea-lounge': 'fresh-organic',
};
const STUDIO_FILL_ORDER: StudioThemeId[] = ['cozy-cafe', 'modern-minimal', 'fresh-organic', 'urban-fast-food', 'indian-heritage', 'royal-dining'];

/**
 * Studio themes a plan's allowedThemes list permits; null means all of them.
 *  - empty list: every theme (as for the classic builder);
 *  - names Studio themes: exactly those;
 *  - names only classic themes (plans made before Website Studio): the same number of Studio
 *    themes, starting with each classic theme's counterpart, so "2 website themes" stays 2.
 */
export function studioThemesForPlan(allowed: string[]): StudioThemeId[] | null {
  if (allowed.length === 0) return null;
  const named = allowed.filter(isStudioTheme);
  if (named.length) return [...new Set(named)];
  const out: StudioThemeId[] = [];
  for (const id of allowed) { const s = CLASSIC_TO_STUDIO[id]; if (s && !out.includes(s)) out.push(s); }
  for (const id of STUDIO_FILL_ORDER) { if (out.length >= allowed.length) break; if (!out.includes(id)) out.push(id); }
  return out;
}

/** Suggested themes for a website style picked during guided setup. */
export function recommendThemes(style: string | undefined): StudioThemeId[] {
  switch (style) {
    case 'fine-dining': return ['royal-dining', 'modern-minimal', 'indian-heritage'];
    case 'fast-food': return ['urban-fast-food', 'fresh-organic', 'cozy-cafe'];
    case 'healthy': return ['fresh-organic', 'modern-minimal', 'cozy-cafe'];
    case 'indian': return ['indian-heritage', 'royal-dining', 'urban-fast-food'];
    case 'bakery': return ['cozy-cafe', 'modern-minimal', 'fresh-organic'];
    case 'restaurant': return ['royal-dining', 'indian-heritage', 'modern-minimal'];
    case 'cafe':
    default: return ['cozy-cafe', 'modern-minimal', 'fresh-organic'];
  }
}
