import prisma from '@/lib/prisma';
import type { SiteConfig, SiteData, StudioThemeId } from './types';
import { STUDIO_THEME_IDS } from './types';
import { PUBLIC_PRODUCT_SELECT, PUBLIC_PRODUCT_WHERE } from '@/lib/website/publicTenant';
import { normalizeSiteConfig, buildDefaultSiteConfig } from './defaults';
import { columnsToSiteConfig, isStudioPublished, toSiteData } from './storage';
import { DEFAULT_STUDIO_THEME, isStudioTheme, studioThemesForPlan } from './themes';
import { getActiveSubscription, DEFAULT_STARTER_THEMES } from '@/lib/subscription';

// Server-side reads for Website Studio. Everything is keyed by the caller's own tenant id (taken
// from the session by the page or action, never from the client), which is what keeps one tenant
// from reading or writing another tenant's website.

export { PUBLISHED_WEBSITE_SELECT, toSiteData } from './storage';

const TENANT_FIELDS = {
  id: true, name: true, websiteSlug: true, currency: true, logoUrl: true, coverImageUrl: true, shopFrontImageUrl: true, aboutText: true, tagline: true,
  address: true, city: true, phone: true, email: true, latitude: true, longitude: true, businessType: true,
} as const;

export interface StudioState {
  data: SiteData;
  /** What the editor starts from: the saved draft, else the published site, else theme defaults. */
  draft: SiteConfig;
  /** The live site, if it is a Website Studio site. */
  published: SiteConfig | null;
  hasDraft: boolean;
  draftUpdatedAt: string | null;
  publishedAt: string | null;
  canRollback: boolean;
  /** Theme id of a classic-builder site, when the live site still uses one. */
  classicTheme: string | null;
  hasWebsiteRow: boolean;
  businessType: string | null;
}

export async function loadStudioState(tenantId: string): Promise<StudioState | null> {
  const [tenant, website, draftRow, products] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: TENANT_FIELDS }),
    prisma.website.findUnique({ where: { tenantId } }),
    prisma.websiteDraft.findUnique({ where: { tenantId } }),
    prisma.product.findMany({ where: { tenantId, ...PUBLIC_PRODUCT_WHERE }, select: PUBLIC_PRODUCT_SELECT, orderBy: { name: 'asc' } }),
  ]);
  if (!tenant) return null;
  const data = toSiteData(tenant, products);
  const published = website ? columnsToSiteConfig(website, data) : null;
  const classicTheme = website && !isStudioPublished(website) ? website.theme : null;
  let draft: SiteConfig;
  if (draftRow) draft = normalizeSiteConfig(draftRow.config, data);
  else if (published) draft = published;
  else draft = buildDefaultSiteConfig(DEFAULT_STUDIO_THEME, data);
  return {
    data,
    draft,
    published,
    hasDraft: !!draftRow,
    draftUpdatedAt: draftRow?.updatedAt.toISOString() ?? null,
    publishedAt: website?.publishedAt?.toISOString() ?? null,
    canRollback: !!website?.previousPublished,
    classicTheme,
    hasWebsiteRow: !!website,
    businessType: tenant.businessType,
  };
}

/** themeId → active? (no row = active). */
export async function getThemeAvailability(): Promise<Record<StudioThemeId, boolean>> {
  const rows = await prisma.websiteThemeSetting.findMany({ where: { themeId: { in: [...STUDIO_THEME_IDS] } } });
  const out = Object.fromEntries(STUDIO_THEME_IDS.map((id) => [id, true])) as Record<StudioThemeId, boolean>;
  for (const r of rows) if (isStudioTheme(r.themeId)) out[r.themeId] = r.isActive;
  return out;
}

/**
 * Studio themes this tenant may choose: active themes their plan allows (studioThemesForPlan; no
 * subscription = the classic starter allowance), plus the theme they already use, which always
 * stays editable even after a downgrade or a theme being switched off.
 */
export async function getSelectableThemes(tenantId: string, currentTheme?: string): Promise<StudioThemeId[]> {
  const [availability, sub] = await Promise.all([getThemeAvailability(), getActiveSubscription(tenantId)]);
  const plan = studioThemesForPlan(sub ? sub.allowedThemes : DEFAULT_STARTER_THEMES);
  const active = STUDIO_THEME_IDS.filter((id) => availability[id]);
  let list: StudioThemeId[] = active.filter((id) => !plan || plan.includes(id));
  // A plan naming only switched-off themes still gets one theme to build with.
  if (list.length === 0 && active.length) list = [active[0]];
  return STUDIO_THEME_IDS.filter((id) => list.includes(id) || id === currentTheme);
}
