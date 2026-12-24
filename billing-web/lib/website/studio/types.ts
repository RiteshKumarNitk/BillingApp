import type { FontId } from './fonts';

// Website Studio site configuration (schema version 2).
//
// One SiteConfig describes a tenant's whole public website: which theme, its brand tokens, the
// header/menu/footer setup, the homepage sections and their content. The editor's working copy is
// stored as-is in WebsiteDraft.config; on publish it is spread over the existing published columns
// of the Website row (theme, appearance, sections, businessInfo, seo, pages) that the public site,
// the mobile API and the customer app already read. lib/website/studio/storage.ts maps between the
// two. Everything here is validated server-side by lib/website/studio/schema.ts.

export const STUDIO_THEME_IDS = [
  'royal-dining', 'cozy-cafe', 'urban-fast-food', 'fresh-organic', 'indian-heritage', 'modern-minimal',
] as const;
export type StudioThemeId = (typeof STUDIO_THEME_IDS)[number];

export type HeaderLayout = 'centered' | 'classic' | 'bar' | 'airy' | 'stacked' | 'editorial';
export type HeroLayout = 'cinematic' | 'split' | 'promo' | 'fresh' | 'banner' | 'editorial';
export type MenuLayout = 'grid' | 'list' | 'image' | 'compact';
export type CategoryNav = 'tabs' | 'pills' | 'sidebar';
export type FooterLayout = 'columns' | 'centered' | 'bold' | 'minimal' | 'editorial';
/** Theme-owned look of product cards, headings and ornaments — not a tenant setting. */
export type ThemeSkin = 'royal' | 'cozy' | 'urban' | 'fresh' | 'heritage' | 'minimal';
export type Radius = 'none' | 'sm' | 'md' | 'lg' | 'xl';
export type ButtonStyle = 'solid' | 'outline' | 'pill' | 'sharp';
export type CardStyle = 'elevated' | 'bordered' | 'flat';
export type FontScale = 'sm' | 'md' | 'lg';
export type SectionBackground = 'default' | 'alt' | 'primary' | 'dark';
export type SectionSpacing = 'compact' | 'normal' | 'spacious';
export type CtaTarget = 'menu' | 'about' | 'contact' | 'call' | 'whatsapp' | 'directions';
export type AddButtonStyle = 'solid' | 'outline' | 'icon';

export interface SiteColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  buttonBg: string;
  buttonText: string;
}

export interface SiteBrand {
  siteName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
}

export interface SiteAppearance {
  colors: SiteColors;
  headingFont: FontId;
  bodyFont: FontId;
  fontScale: FontScale;
  radius: Radius;
  buttonStyle: ButtonStyle;
  cardStyle: CardStyle;
}

export interface SiteHeaderConfig {
  layout: HeaderLayout;
  showName: boolean;
  showNav: boolean;
  showContactButton: boolean;
  showOrderButton: boolean;
  orderButtonText: string;
  sticky: boolean;
  background: 'solid' | 'transparent' | 'primary';
  announcement: string;
}

export interface SiteMenuConfig {
  layout: MenuLayout;
  categoryNav: CategoryNav;
  showImages: boolean;
  showPrices: boolean;
  showDescriptions: boolean;
  addButton: AddButtonStyle;
  /** Category names in display order; categories not listed follow alphabetically. */
  categoryOrder: string[];
}

export interface SiteFooterConfig {
  layout: FooterLayout;
  background: 'dark' | 'primary' | 'surface';
  showLogo: boolean;
  showAddress: boolean;
  showPhone: boolean;
  showEmail: boolean;
  showHours: boolean;
  showSocial: boolean;
  showMapLink: boolean;
  copyright: string;
}

export type DayKey = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
export interface DayHours { closed: boolean; open: string; close: string }

/** Same shape as the legacy WebsiteConfig.businessInfo, so the mobile API keeps reading it. */
export interface SiteContact {
  address: string;
  phone: string;
  email: string;
  whatsapp: string;
  mapsLink: string;
  socialLinks: { instagram: string; facebook: string; twitter: string; youtube: string };
  hours: Partial<Record<DayKey, DayHours>>;
}

export interface SiteSeo {
  metaTitle: string;
  metaDescription: string;
  ogImageUrl: string;
  keywords: string;
}

export interface HeroData {
  heading: string;
  subheading: string;
  ctaText: string;
  ctaTarget: CtaTarget;
  secondaryText: string;
  secondaryTarget: CtaTarget;
  imageUrl: string;
  /** Extra slides; with at least one, the hero cycles through imageUrl + slides. */
  slides: string[];
  overlay: number;
  align: 'left' | 'center';
  height: 'medium' | 'large' | 'full';
  layout: HeroLayout;
}
export interface ProductPickData { productIds: string[]; limit: number }
export interface CategoriesData { style: 'tiles' | 'chips' }
export interface OfferItem { id: string; title: string; description: string; badge: string; imageUrl: string }
export interface OffersData { items: OfferItem[] }
export interface MenuSectionData { limitPerCategory: number }
export interface AboutData { body: string; imageUrl: string; layout: 'image-left' | 'image-right' | 'centered' }
export interface GalleryImage { url: string; caption: string }
export interface GalleryData { images: GalleryImage[]; layout: 'grid' | 'masonry' | 'strip' }
export interface ContactSectionData { showForm: boolean }
export type EmptyData = Record<string, never>;

interface SectionBase<T extends string, D> {
  id: string;
  type: T;
  visible: boolean;
  title: string;
  subtitle: string;
  background: SectionBackground;
  spacing: SectionSpacing;
  data: D;
}

export type HeroSectionV2 = SectionBase<'hero', HeroData>;
export type FeaturedSectionV2 = SectionBase<'featured', ProductPickData>;
export type PopularSectionV2 = SectionBase<'popular', ProductPickData>;
export type CategoriesSectionV2 = SectionBase<'categories', CategoriesData>;
export type OffersSectionV2 = SectionBase<'offers', OffersData>;
export type MenuSectionV2 = SectionBase<'menu', MenuSectionData>;
export type AboutSectionV2 = SectionBase<'about', AboutData>;
export type GallerySectionV2 = SectionBase<'gallery', GalleryData>;
export type HoursSectionV2 = SectionBase<'hours', EmptyData>;
export type ContactSectionV2 = SectionBase<'contact', ContactSectionData>;
export type LocationSectionV2 = SectionBase<'location', EmptyData>;
export type SocialSectionV2 = SectionBase<'social', EmptyData>;

export type SiteSection =
  | HeroSectionV2 | FeaturedSectionV2 | PopularSectionV2 | CategoriesSectionV2 | OffersSectionV2 | MenuSectionV2
  | AboutSectionV2 | GallerySectionV2 | HoursSectionV2 | ContactSectionV2 | LocationSectionV2 | SocialSectionV2;
export type SiteSectionType = SiteSection['type'];

export const SECTION_TYPES: SiteSectionType[] = [
  'hero', 'featured', 'popular', 'categories', 'offers', 'menu', 'about', 'gallery', 'hours', 'contact', 'location', 'social',
];

export interface SiteMeta {
  /** Guided setup progress (draft only; never published). */
  setupStep?: number;
  businessStyle?: string;
}

export interface SiteConfig {
  schemaVersion: 2;
  theme: StudioThemeId;
  themeVersion: number;
  brand: SiteBrand;
  appearance: SiteAppearance;
  header: SiteHeaderConfig;
  menu: SiteMenuConfig;
  footer: SiteFooterConfig;
  contact: SiteContact;
  sections: SiteSection[];
  pages: { about: boolean; contact: boolean };
  seo: SiteSeo;
  meta?: SiteMeta;
}

/** Product rows as the storefront sees them (PUBLIC_PRODUCT_SELECT, lib/website/publicTenant.ts). */
export interface SiteProduct {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  category?: string | null;
  salePrice: number;
  mrp?: number | null;
  productType?: string | null;
  stock?: number | null;
  inventoryMode?: string | null;
  isFeatured?: boolean | null;
  isAvailable?: boolean | null;
  foodType?: string | null;
  variants?: { id: string; name: string; salePrice: number; mrp?: number | null; stock?: number | null }[];
  comboComponents?: { quantity: number; component?: { name: string } | null; componentVariant?: { name: string } | null }[];
}

/** Everything the site renderer needs about the business, live or demo. */
export interface SiteData {
  tenantId: string;
  slug: string;
  name: string;
  currency: string;
  logoUrl: string | null;
  coverImageUrl: string | null;
  shopFrontImageUrl: string | null;
  aboutText: string | null;
  tagline: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  latitude: number | null;
  longitude: number | null;
  products: SiteProduct[];
}

export type SitePage = 'home' | 'menu' | 'about' | 'contact';
export type SiteMode = 'live' | 'preview' | 'demo';
