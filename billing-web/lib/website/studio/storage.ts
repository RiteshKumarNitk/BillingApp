import type { SiteConfig, SiteData } from './types';
import { normalizeSiteConfig } from './defaults';
import { isStudioTheme } from './themes';
import { FONT_PRESETS } from './fonts';

// How a SiteConfig is stored on the Website row.
//
// Draft: the whole config in WebsiteDraft.config (its own table, because a Website row means the
// cafe is listed in the customer app). Published: spread over the columns that existed before
// Website Studio, so every existing reader keeps working unchanged —
//   theme        → config.theme
//   appearance   → { colors, typography: { headingFont, bodyFont } as CSS family strings, studio: {...} }
//                  (the customer app reads colors and typography; `studio` holds the rest)
//   sections     → config.sections (gallery keeps data.images[{url,caption}], which the mobile API reads)
//   businessInfo → config.contact (same shape as the legacy businessInfo, incl. hours)
//   seo          → config.seo + faviconUrl
//   pages        → { about, contact, shop: true }
// Publishing writes all of these in one UPDATE, so a visitor never sees half of a publish.

export interface PublishedColumns {
  theme: string;
  appearance: Record<string, unknown>;
  sections: unknown[];
  businessInfo: Record<string, unknown>;
  seo: Record<string, unknown>;
  pages: Record<string, unknown>;
}

export function siteConfigToColumns(config: SiteConfig): PublishedColumns {
  const { appearance } = config;
  return {
    theme: config.theme,
    appearance: {
      colors: { ...appearance.colors },
      typography: { headingFont: FONT_PRESETS[appearance.headingFont].family, bodyFont: FONT_PRESETS[appearance.bodyFont].family },
      studio: {
        schemaVersion: 2,
        themeVersion: config.themeVersion,
        brand: config.brand,
        headingFont: appearance.headingFont,
        bodyFont: appearance.bodyFont,
        fontScale: appearance.fontScale,
        radius: appearance.radius,
        buttonStyle: appearance.buttonStyle,
        cardStyle: appearance.cardStyle,
        header: config.header,
        menu: config.menu,
        footer: config.footer,
      },
    },
    sections: config.sections,
    businessInfo: { ...config.contact },
    seo: { ...config.seo, faviconUrl: config.brand.faviconUrl },
    pages: { ...config.pages, shop: true },
  };
}

/** The published columns only. Public storefront reads use this, never the Studio-only columns. */
export const PUBLISHED_WEBSITE_SELECT = {
  id: true, tenantId: true, theme: true, appearance: true, seo: true, businessInfo: true, sections: true, pages: true, createdAt: true, updatedAt: true,
} as const;

type TenantLike = {
  id: string; name: string; websiteSlug?: string | null; currency?: string | null; logoUrl?: string | null; coverImageUrl?: string | null;
  shopFrontImageUrl?: string | null; aboutText?: string | null; tagline?: string | null; address?: string | null; city?: string | null;
  phone?: string | null; email?: string | null; latitude?: unknown; longitude?: unknown; products?: unknown[];
};

/** The renderer's view of a tenant (works for Prisma rows and the public projection alike). */
export function toSiteData(t: TenantLike, products?: unknown[]): SiteData {
  const num = (v: unknown) => (v == null || v === '' ? null : Number(v));
  return {
    tenantId: t.id,
    slug: t.websiteSlug || t.id,
    name: t.name,
    currency: t.currency || 'INR',
    logoUrl: t.logoUrl ?? null, coverImageUrl: t.coverImageUrl ?? null, shopFrontImageUrl: t.shopFrontImageUrl ?? null,
    aboutText: t.aboutText ?? null, tagline: t.tagline ?? null, address: t.address ?? null, city: t.city ?? null,
    phone: t.phone ?? null, email: t.email ?? null, latitude: num(t.latitude), longitude: num(t.longitude),
    products: (products ?? t.products ?? []) as SiteData['products'],
  };
}

type Row = { theme?: unknown; appearance?: unknown; sections?: unknown; businessInfo?: unknown; seo?: unknown; pages?: unknown } | null | undefined;

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** True when the published columns hold a Website Studio site (vs. a classic-builder site). */
export function isStudioPublished(row: Row): boolean {
  return !!row && isStudioTheme(row.theme) && !!obj(obj(row.appearance).studio).schemaVersion;
}

/** Rebuild the published SiteConfig from the row's columns (null for classic-builder sites). */
export function columnsToSiteConfig(row: Row, tenant?: Partial<SiteData> | null): SiteConfig | null {
  if (!row || !isStudioPublished(row)) return null;
  const appearance = obj(row.appearance);
  const studio = obj(appearance.studio);
  const seo = obj(row.seo);
  const raw = {
    schemaVersion: 2,
    theme: row.theme,
    themeVersion: studio.themeVersion,
    brand: { ...obj(studio.brand), faviconUrl: (seo.faviconUrl as string) ?? obj(studio.brand).faviconUrl },
    appearance: {
      colors: appearance.colors,
      headingFont: studio.headingFont,
      bodyFont: studio.bodyFont,
      fontScale: studio.fontScale,
      radius: studio.radius,
      buttonStyle: studio.buttonStyle,
      cardStyle: studio.cardStyle,
    },
    header: studio.header,
    menu: studio.menu,
    footer: studio.footer,
    contact: row.businessInfo,
    sections: row.sections,
    pages: row.pages,
    seo: { metaTitle: seo.metaTitle, metaDescription: seo.metaDescription, ogImageUrl: seo.ogImageUrl, keywords: seo.keywords },
  };
  return normalizeSiteConfig(raw, tenant);
}
