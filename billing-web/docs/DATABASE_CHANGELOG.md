# Database Changelog

Newest first. One entry per migration that changes the schema, with what it does, whether it is
safe on a live database, and how it was tested. Full model reference:
[DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md). Deploy steps:
[PRODUCTION_RUNBOOK.md](PRODUCTION_RUNBOOK.md).

Applied migrations are never edited. A change always ships as a new migration.

---

## 20261224100000_website_studio_drafts — Website Studio

**Status:** **applied to production on 2026-12-24** with `prisma migrate deploy`, before the code
was merged to `main`; the drift check against `schema.prisma` printed an empty migration. Tested
first on a throwaway local PostgreSQL 17 database. The owner asked to skip the Neon backup branch.

**Why:** Website Studio needs a draft that visitors can't see, a "last published" time, one-step
undo, and a way for the superadmin to switch themes on and off.

**What it does (additive only):**

| Change | Type | Purpose |
|---|---|---|
| `Website.publishedAt` | `TIMESTAMP(3)` NULL | when the site was last published from Website Studio |
| `Website.previousPublished` | `JSONB` NULL | the version that was live before the last publish, for "Restore previous version". Shape `{ kind: 'studio', config, themeVersion }` or `{ kind: 'classic', columns }` |
| `Website.themeVersion` | `INTEGER` NULL | theme version the live site was built with (see [THEME_ARCHITECTURE.md](THEME_ARCHITECTURE.md#versioning)) |
| new table `WebsiteDraft` | PK `tenantId` → `Tenant.id` ON DELETE CASCADE | one unpublished draft per tenant: `config` JSONB, `updatedBy`, `updatedAt` |
| new table `WebsiteThemeSetting` | PK `themeId` | superadmin on/off switch per Studio theme: `isActive` (default true), `updatedBy`, `updatedAt` |

**Why the draft has its own table:** a `Website` row means "this cafe has a website", and the
customer app lists every cafe that has one. Storing a draft on a new `Website` row would list a
cafe in the app before it published anything. `WebsiteDraft` keeps drafts out of every existing
query.

**How the published site is stored:** no new column. Publishing writes the existing `Website`
columns (`theme`, `appearance`, `sections`, `businessInfo`, `seo`, `pages`) in the same shapes as
before, plus `appearance.studio` for the Studio-only settings. The customer app and the classic
builder read these columns unchanged.

**Safety on a live database:**

- Adding nullable columns without a default is a catalog-only change in PostgreSQL. It doesn't
  rewrite the table and holds the lock only briefly.
- No existing data is rewritten or backfilled, and nothing is dropped or renamed.
- The public storefront selects only the original published columns (`PUBLISHED_WEBSITE_SELECT`),
  so code from before this branch keeps working after the migration.
- The new tables are empty until an owner saves a draft or the superadmin switches a theme.
  An empty `WebsiteThemeSetting` means every theme is on.

**Order of deployment:** run the migration **before** deploying the code. The code on this branch
reads `WebsiteDraft`, `publishedAt` and `themeVersion` on the Website Studio pages, so without the
migration those pages fail. Public sites keep working either way.

**Rollback:** the migration can stay in place if the code is rolled back, because nothing older
reads the new columns or tables. To remove it entirely (only if no tenant has used Website
Studio):

```sql
DROP TABLE "WebsiteThemeSetting";
DROP TABLE "WebsiteDraft";
ALTER TABLE "Website" DROP COLUMN "themeVersion", DROP COLUMN "previousPublished", DROP COLUMN "publishedAt";
```

This is destructive: it deletes unpublished drafts and the undo copy. Take a Neon branch first.

**Tested (local throwaway database only):**

- `prisma migrate deploy` applied all migrations from scratch.
- `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code`
  reported no drift (exit 0).
- The end-to-end runs (see [THEME_TEST_REPORT.md](THEME_TEST_REPORT.md)) used the migrated
  schema: save draft, publish, rollback, discard, theme availability, two tenants.

**Not done:** not run on staging or production. Before production, run it on a Neon branch of
production and repeat the drift check there.

---

## Earlier migrations

The migrations up to `20261223100200_fk_lookup_indexes` are described in
[DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md#migration-history) and the
[PRODUCTION_RUNBOOK.md](PRODUCTION_RUNBOOK.md).
