"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth/nextauth";
import prisma from "@/lib/prisma";
import { Prisma } from "@/generated/prisma";
import { runAction, UserError, type ActionResult } from "@/lib/actionResult";
import { invalidatePublicCache } from "@/lib/publicCache";
import { siteConfigSchema, firstIssue, publishProblems } from "@/lib/website/studio/schema";
import { siteConfigToColumns, columnsToSiteConfig, isStudioPublished } from "@/lib/website/studio/storage";
import { getSelectableThemes, PUBLISHED_WEBSITE_SELECT } from "@/lib/website/studio/server";
import { isStudioTheme, getStudioTheme } from "@/lib/website/studio/themes";
import { STUDIO_THEME_IDS, type SiteConfig } from "@/lib/website/studio/types";
import { log } from "@/lib/logger";

// Website Studio writes. Every action takes the tenant from the signed-in owner's session — never
// from the request — validates the whole config server-side (lib/website/studio/schema.ts), and
// returns user-facing errors (lib/actionResult.ts). Publishing writes all published columns in one
// UPDATE so visitors never see a half-applied site.

const MAX_CONFIG_BYTES = 300_000;

async function requireOwner() {
  const session = await getServerSession(authOptions);
  const tenantId = session?.user?.tenantId;
  if (!session || !tenantId) throw new UserError("Please sign in again.");
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPERADMIN") {
    throw new UserError("Only the store owner can edit the website.");
  }
  return { tenantId, userId: session.user.id as string | undefined };
}

async function validate(tenantId: string, raw: unknown, currentTheme?: string | null): Promise<SiteConfig> {
  const size = JSON.stringify(raw ?? null).length;
  if (size > MAX_CONFIG_BYTES) throw new UserError("Your website settings are too large to save. Remove some images or text and try again.");
  const parsed = siteConfigSchema.safeParse(raw);
  if (!parsed.success) throw new UserError(firstIssue(parsed.error));
  const config = parsed.data as SiteConfig;
  const selectable = await getSelectableThemes(tenantId, currentTheme ?? undefined);
  if (!selectable.includes(config.theme)) throw new UserError(`The ${getStudioTheme(config.theme).name} theme isn't available on your plan.`);
  return config;
}

function sameInstant(a: Date | null | undefined, b: string | null | undefined) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.getTime() === new Date(b).getTime();
}

function refresh(slug: string | null | undefined, tenantId: string) {
  invalidatePublicCache();
  for (const key of new Set([tenantId, slug].filter(Boolean) as string[])) {
    revalidatePath(`/site/${key}`, "layout");
  }
  revalidatePath("/website-studio");
}

/** Save the editor's config as the draft. `baseUpdatedAt` is the draft version the editor loaded. */
export async function saveWebsiteDraft(config: unknown, baseUpdatedAt: string | null): Promise<ActionResult<{ updatedAt: string }>> {
  return runAction("websiteStudio.saveDraft", async () => {
    const { tenantId, userId } = await requireOwner();
    const [existing, website] = await Promise.all([
      prisma.websiteDraft.findUnique({ where: { tenantId }, select: { updatedAt: true } }),
      prisma.website.findUnique({ where: { tenantId }, select: { theme: true } }),
    ]);
    if (!sameInstant(existing?.updatedAt, baseUpdatedAt)) {
      throw new UserError("This website was changed in another tab or by someone else. Reload the page to get the latest version before saving.");
    }
    const valid = await validate(tenantId, config, website?.theme);
    const json = valid as unknown as Prisma.InputJsonValue;
    const row = await prisma.websiteDraft.upsert({
      where: { tenantId },
      create: { tenantId, config: json, updatedBy: userId ?? null },
      update: { config: json, updatedBy: userId ?? null },
      select: { updatedAt: true },
    });
    revalidatePath("/website-studio");
    return { updatedAt: row.updatedAt.toISOString() };
  });
}

/** Publish `config` (the editor's current state) as the live site and clear the draft. */
export async function publishWebsite(config: unknown, baseUpdatedAt: string | null): Promise<ActionResult<{ publishedAt: string }>> {
  return runAction("websiteStudio.publish", async () => {
    const { tenantId, userId } = await requireOwner();
    const [existingDraft, website, tenant, productCount] = await Promise.all([
      prisma.websiteDraft.findUnique({ where: { tenantId }, select: { updatedAt: true } }),
      prisma.website.findUnique({ where: { tenantId }, select: { ...PUBLISHED_WEBSITE_SELECT, themeVersion: true } }),
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { websiteSlug: true } }),
      prisma.product.count({ where: { tenantId, isAvailable: true } }),
    ]);
    if (!sameInstant(existingDraft?.updatedAt, baseUpdatedAt)) {
      throw new UserError("This website was changed in another tab or by someone else. Reload the page to get the latest version before publishing.");
    }
    const valid = await validate(tenantId, config, website?.theme);
    const problems = publishProblems(valid, productCount);
    if (problems.length) throw new UserError(problems[0]);

    // What is live now becomes the one-step undo (a classic-builder site can be restored too).
    const previous = !website ? null
      : isStudioPublished(website)
        ? { kind: "studio", config: columnsToSiteConfig(website), themeVersion: website.themeVersion ?? 1 }
        : { kind: "classic", columns: { theme: website.theme, appearance: website.appearance, seo: website.seo, businessInfo: website.businessInfo, sections: website.sections, pages: website.pages } };
    const cols = siteConfigToColumns(valid);
    const now = new Date();
    const data = {
      theme: cols.theme,
      appearance: cols.appearance as Prisma.InputJsonValue,
      sections: cols.sections as Prisma.InputJsonValue,
      businessInfo: cols.businessInfo as Prisma.InputJsonValue,
      seo: cols.seo as Prisma.InputJsonValue,
      pages: cols.pages as Prisma.InputJsonValue,
      publishedAt: now,
      themeVersion: valid.themeVersion,
      previousPublished: previous ? (previous as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
    };
    await prisma.$transaction([
      prisma.website.upsert({ where: { tenantId }, create: { tenantId, ...data }, update: data, select: { id: true } }),
      prisma.websiteDraft.deleteMany({ where: { tenantId } }),
    ]);
    log.info("website.published", { tenantId, theme: valid.theme, by: userId });
    refresh(tenant?.websiteSlug, tenantId);
    return { publishedAt: now.toISOString() };
  });
}

/** Throw away the draft; the editor goes back to the live site. */
export async function discardWebsiteDraft(): Promise<ActionResult> {
  return runAction("websiteStudio.discard", async () => {
    const { tenantId } = await requireOwner();
    await prisma.websiteDraft.deleteMany({ where: { tenantId } });
    revalidatePath("/website-studio");
  });
}

type Previous =
  | { kind: "studio"; config: unknown; themeVersion?: number }
  | { kind: "classic"; columns: { theme: string; appearance: unknown; seo: unknown; businessInfo: unknown; sections: unknown; pages: unknown } };

/** Restore what was live before the last publish. Running it again swaps back. */
export async function rollbackWebsite(): Promise<ActionResult> {
  return runAction("websiteStudio.rollback", async () => {
    const { tenantId, userId } = await requireOwner();
    const [website, tenant] = await Promise.all([
      prisma.website.findUnique({ where: { tenantId }, select: { ...PUBLISHED_WEBSITE_SELECT, themeVersion: true, previousPublished: true } }),
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { websiteSlug: true } }),
    ]);
    const prev = website?.previousPublished as Previous | null | undefined;
    if (!website || !prev || (prev.kind !== "studio" && prev.kind !== "classic")) throw new UserError("There is no earlier version to restore.");

    const current = isStudioPublished(website)
      ? { kind: "studio", config: columnsToSiteConfig(website), themeVersion: website.themeVersion ?? 1 }
      : { kind: "classic", columns: { theme: website.theme, appearance: website.appearance, seo: website.seo, businessInfo: website.businessInfo, sections: website.sections, pages: website.pages } };

    let data: Prisma.WebsiteUpdateInput;
    if (prev.kind === "studio") {
      const parsed = siteConfigSchema.safeParse(prev.config);
      if (!parsed.success) throw new UserError("The earlier version can't be restored because it is no longer valid.");
      const cols = siteConfigToColumns(parsed.data as SiteConfig);
      data = {
        theme: cols.theme, appearance: cols.appearance as Prisma.InputJsonValue, sections: cols.sections as Prisma.InputJsonValue,
        businessInfo: cols.businessInfo as Prisma.InputJsonValue, seo: cols.seo as Prisma.InputJsonValue, pages: cols.pages as Prisma.InputJsonValue,
        themeVersion: parsed.data.themeVersion,
      };
    } else {
      const c = prev.columns;
      const j = (v: unknown) => (v == null ? Prisma.DbNull : (v as Prisma.InputJsonValue));
      data = { theme: c.theme, appearance: j(c.appearance), sections: j(c.sections), businessInfo: j(c.businessInfo), seo: j(c.seo), pages: j(c.pages), themeVersion: null };
    }
    await prisma.website.update({
      where: { tenantId },
      data: { ...data, publishedAt: new Date(), previousPublished: current as unknown as Prisma.InputJsonValue },
      select: { id: true },
    });
    log.info("website.rolledBack", { tenantId, to: prev.kind, by: userId });
    refresh(tenant?.websiteSlug, tenantId);
  });
}

/** Superadmin: offer or withdraw a Studio theme platform-wide. Sites already using it keep it. */
export async function setThemeAvailability(themeId: string, isActive: boolean): Promise<ActionResult> {
  return runAction("websiteStudio.themeAvailability", async () => {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "SUPERADMIN") throw new UserError("Superadmin access required.");
    if (!isStudioTheme(themeId)) throw new UserError("Unknown theme.");
    if (!isActive) {
      const others = await prisma.websiteThemeSetting.count({ where: { isActive: false, themeId: { not: themeId } } });
      if (others >= STUDIO_THEME_IDS.length - 1) throw new UserError("At least one theme must stay available.");
    }
    await prisma.websiteThemeSetting.upsert({
      where: { themeId },
      create: { themeId, isActive, updatedBy: session.user.id ?? null },
      update: { isActive, updatedBy: session.user.id ?? null },
    });
    log.info("website.themeAvailability", { themeId, isActive, by: session.user.id });
    revalidatePath("/admin/themes");
  });
}
