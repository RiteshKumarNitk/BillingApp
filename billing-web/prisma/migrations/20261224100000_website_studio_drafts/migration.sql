-- Website Studio: draft / publish / rollback for tenant websites, and platform theme availability.
--
-- Additive only: three nullable columns on "Website" and two new tables. No existing data is
-- rewritten, no defaults are backfilled, nothing is dropped. On PostgreSQL, adding a nullable
-- column without a default is a catalog-only change (no table rewrite), so this is safe on a live
-- database. Public storefront reads never select the new columns, so the deployed code works both
-- before and after this migration runs; only Website Studio itself needs it.

ALTER TABLE "Website" ADD COLUMN "publishedAt" TIMESTAMP(3);
ALTER TABLE "Website" ADD COLUMN "previousPublished" JSONB;
ALTER TABLE "Website" ADD COLUMN "themeVersion" INTEGER;

CREATE TABLE "WebsiteDraft" (
    "tenantId" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WebsiteDraft_pkey" PRIMARY KEY ("tenantId")
);

ALTER TABLE "WebsiteDraft" ADD CONSTRAINT "WebsiteDraft_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "WebsiteThemeSetting" (
    "themeId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WebsiteThemeSetting_pkey" PRIMARY KEY ("themeId")
);
