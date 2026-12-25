# CafeOS (billing-web) — Database Documentation

**Audience:** developers and whoever runs migrations. Last updated 2026-12-23.
Source of truth: `prisma/schema.prisma` and `prisma/migrations/`. Operational steps (baseline,
deploy order, large-table index builds, backups) are in [PRODUCTION_RUNBOOK.md](PRODUCTION_RUNBOOK.md) §3 and §5.

## Engine and access

- PostgreSQL 17 on Neon, region `ap-southeast-1`. The app connects through the Neon **pooler**
  using Prisma 7 with the `pg` driver adapter (`lib/prisma.ts`): pool size `DB_POOL_MAX` (default 5
  per instance), connect/query/transaction timeouts from env (runbook §2, §3.4).
- Extension: `pg_trgm` (customer name/phone search).
- Money is stored as `Float` (rupees). All totals are rounded to paise in one place
  (`lib/billing/totals.ts`); moving to integer paise or `Decimal` is an open follow-up.

## Multi-tenancy

One database, shared tables. Every business-owned row carries `tenantId` (directly, or through
its parent for line-item tables). Isolation is enforced in application code: every query filters
by the caller's `tenantId` taken from the session/token, never from the request body. There is no
row-level security in the database, so a query that forgets the filter is a cross-tenant leak —
review new queries for it. `Tenant` deletion cascades to almost everything it owns.

Platform-level tables (no `tenantId`): `CustomerAccount` (a customer's login, shared across
businesses), `SubscriptionPlan`, `Coupon`, `MarketingLead`.

## Integrity rules worth knowing

| Rule | Where |
|---|---|
| Stock can't go negative | Atomic conditional decrements in code (`stock >= qty` in the `WHERE`) **and** `CHECK (stock >= 0)` on Product / ProductVariant / ProductBatch (migration `20261223100100`, added `NOT VALID`; validate per runbook §3.6) |
| A checkout is recorded once | `Transaction @@unique([tenantId, idempotencyKey])` |
| An order is placed once | `OrderRequest @@unique([tenantId, idempotencyKey])` and `([customerAccountId, idempotencyKey])` |
| Order and kitchen transitions | Compare-and-set `updateMany … where status = <expected>` (no lost updates) |
| Invoice edits | Optimistic claim on `Transaction.editCount` (a concurrent edit gets 409) |
| Webhook dedupe | Transaction-scoped `pg_advisory_xact_lock` per Razorpay subscription + invoice lookup |
| Sold products and sales history survive | `TransactionItem → Product` and `Transaction → User` are `RESTRICT`: a product or user with sales can't be deleted (the UI says so) |
| Discount codes unique per tenant | `Discount @@unique([tenantId, code])` |
| One subscription row per Razorpay subscription | `TenantSubscription.razorpaySubscriptionId` unique |

## Models

Foreign keys and their delete rules below were read from a database built from the migrations
(not inferred from the schema), so they are what PostgreSQL actually enforces.

| Model | Tenant-scoped | Foreign keys (on delete) | Unique constraints and indexes |
|---|---|---|---|
| Tenant | no (platform) | — | `domain` unique; `email` unique; `phone` unique; `websiteSlug` unique; `@@index([website])`. `status` is a plain string: `PENDING` (signed up, waiting), `ACTIVE`, `INACTIVE` (paused), and since 2026-12-25 `REJECTED` (reason in the `TENANT_REJECTED` audit row). New cafes get `businessType = CAFE` |
| Role | yes | tenantId → Tenant (Cascade) | `@@unique([tenantId, name])` |
| Unit | yes | tenantId → Tenant (Cascade) | `@@unique([tenantId, name])`; `@@index([tenantId])` |
| User | yes | tenantId → Tenant (Cascade); tenantRoleId → Role (SetNull) | `email` unique |
| Product | yes | tenantId → Tenant (Cascade) | `@@unique([tenantId, barcode])` |
| ProductVariant | via parent | productId → Product (Cascade) | `@@index([productId])` |
| ProductAddOn | via parent | productId → Product (Cascade) | `@@index([productId])` |
| ComboItem | via parent | comboId → Product (Cascade); componentId → Product (Restrict); componentVariantId → ProductVariant (SetNull) | `@@index([comboId])`; `@@index([componentVariantId])` |
| ProductBatch | via parent | productId → Product (Cascade) | `@@index([productId])` |
| ProductSerial | via parent | productId → Product (Cascade) | `@@unique([productId, serialNumber])` |
| CustomerAccount | no (platform) | — | `email` unique |
| CustomerAddress | no (platform) | customerAccountId → CustomerAccount (Cascade) | `@@index([customerAccountId])` |
| CustomerFavorite | yes | customerAccountId → CustomerAccount (Cascade); tenantId → Tenant (Cascade) | `@@unique([customerAccountId, tenantId])`; `@@index([tenantId])` |
| Customer | yes | customerAccountId → CustomerAccount (SetNull); tenantId → Tenant (Cascade) | `@@unique([tenantId, phone])`; `@@index([tenantId])`; `@@index([customerAccountId])`; `@@index([tenantId, totalSpent])`; `@@index([name])` (GIN trigram); `@@index([phone])` (GIN trigram) |
| Table | yes | tenantId → Tenant (Cascade) | `qrToken` unique; `@@unique([tenantId, label])`; `@@index([tenantId])` |
| OrderRequest | yes | customerAccountId → CustomerAccount (SetNull); customerId → Customer (SetNull); tableId → Table (SetNull); tenantId → Tenant (Cascade) | `@@index([tenantId, status])`; `@@index([customerAccountId])`; `@@index([tableId])`; `@@unique([customerAccountId, idempotencyKey])`; `@@unique([tenantId, idempotencyKey])` |
| OrderRequestItem | via parent | orderRequestId → OrderRequest (Cascade) | `@@index([orderRequestId])` |
| Notification | yes | customerAccountId → CustomerAccount (Cascade); customerId → Customer (SetNull); tenantId → Tenant (Cascade) | `@@index([customerAccountId, isRead])`; `@@index([tenantId, createdAt])` |
| Expense | yes | tenantId → Tenant (Cascade) | `@@index([tenantId, date])` |
| Discount | yes | tenantId → Tenant (Cascade) | `@@unique([tenantId, code])`; `@@index([tenantId])` |
| Employee | yes | tenantId → Tenant (Cascade) | `@@index([tenantId])` |
| Shop | yes | tenantId → Tenant (Cascade) | `tenantId` unique |
| Transaction | yes | customerId → Customer (SetNull); editedByUserId → User (SetNull); tenantId → Tenant (Cascade); userId → User (Restrict) | `@@unique([tenantId, idempotencyKey])`; `@@index([customerId])`; `@@index([tenantId, createdAt])`; `@@index([tenantId, kitchenStatus])` |
| TransactionEditHistory | via parent | editedByUserId → User (Restrict); transactionId → Transaction (Cascade) | `@@index([transactionId])` |
| TransactionPayment | via parent | transactionId → Transaction (Cascade) | `@@index([transactionId])` |
| TransactionItem | via parent | productId → Product (Restrict); transactionId → Transaction (Restrict) | `@@index([transactionId])`; `@@index([productId])` |
| SubscriptionPlan | no (platform) | — | — |
| TenantSubscription | yes | planId → SubscriptionPlan (Restrict); tenantId → Tenant (Cascade) | `razorpaySubscriptionId` unique; `@@index([tenantId])` |
| Coupon | no (platform) | — | `code` unique |
| Invoice | yes | couponId → Coupon (SetNull); subscriptionId → TenantSubscription (SetNull); tenantId → Tenant (Cascade) | `invoiceNumber` unique; `@@index([tenantId])` |
| AuditLog | yes | tenantId → Tenant (Cascade); userId → User (SetNull) | `@@index([tenantId, createdAt])` |
| Website | yes | tenantId → Tenant (Cascade) | `tenantId` unique |
| WebsiteVisit | yes | tenantId → Tenant (Cascade); websiteId → Website (Cascade) | `@@index([tenantId, createdAt])`; `@@index([websiteId, createdAt])` |
| WebsiteDraft | yes | tenantId → Tenant (Cascade) | PK `tenantId` (one unpublished Website Studio draft per tenant) |
| WebsiteThemeSetting | no (platform) | — | PK `themeId` (superadmin on/off per Studio theme; no row = on) |
| ContactLead | yes | tenantId → Tenant (Cascade) | `@@index([tenantId, createdAt])` |
| MarketingLead | no (platform) | — | `@@index([createdAt])` |
| DiscoverPost | yes | tenantId → Tenant (Cascade); productId → Product (SetNull) | `@@index([status, createdAt])`; `@@index([tenantId, createdAt])`; `@@index([productId])`; CHECKs on kind, status, hiddenReason, caption length, counts |
| DiscoverLike | via parent | postId → DiscoverPost (Cascade); customerId → CustomerAccount (Cascade) | PK `(postId, customerId)`; `@@index([customerId])` |
| DiscoverSave | via parent | postId → DiscoverPost (Cascade); customerId → CustomerAccount (Cascade) | PK `(postId, customerId)`; `@@index([customerId, createdAt])` |
| DiscoverReview | yes | tenantId → Tenant (Cascade); customerId → CustomerAccount (Cascade) | `@@unique([tenantId, customerId])`; `@@index([tenantId, status, createdAt])`; `@@index([customerId])`; CHECKs on rating 1–5, status, comment length |
| DiscoverReport | via target | postId → DiscoverPost (Cascade); reviewId → DiscoverReview (Cascade); reporterCustomerId → CustomerAccount (Cascade); `reporterUserId` has no foreign key | `@@unique([postId, reporterCustomerId])`; `@@unique([reviewId, reporterCustomerId])`; `@@unique([reviewId, reporterUserId])`; CHECKs: one target, one reporter, reason |

### Core relationships

```
Tenant ─┬─ User ── Role                      (staff, permissions)
        ├─ Product ─┬─ ProductVariant / ProductAddOn / ProductBatch / ProductSerial
        │           └─ ComboItem (combo → component products)
        ├─ Transaction ─┬─ TransactionItem ── Product
        │               ├─ TransactionPayment (split payments)
        │               └─ TransactionEditHistory
        ├─ Customer ── CustomerAccount (optional link to a platform-wide customer login)
        ├─ OrderRequest ── OrderRequestItem (online / QR orders → become a Transaction)
        ├─ TenantSubscription ── SubscriptionPlan;  Invoice ── TenantSubscription / Coupon
        ├─ Website (+ WebsiteDraft), WebsiteVisit, ContactLead, Table (QR), Shop, Employee, Expense, Discount, Unit
        ├─ DiscoverPost ─┬─ DiscoverLike / DiscoverSave ── CustomerAccount
        │                └─ DiscoverReport;  DiscoverReview ── CustomerAccount (+ DiscoverReport)
        └─ AuditLog, Notification
```

## Migration history

The history was re-baselined on 2026-10-28; `0_baseline_current_schema` is the full schema at
that point (older history is in `prisma/migrations_archive`, not applied). **Never edit an applied
migration** — checksums are compared on deploy (and see runbook §3.5 on line endings).

| Migration | What it does | Kind |
|---|---|---|
| `0_baseline_current_schema` | Entire schema as of 2026-10-28 | baseline (resolve as applied on existing DBs, runbook §3.1) |
| `20261026120000_discount_code_per_tenant` | Discount code unique per tenant instead of globally | index swap |
| `20261026120100_transaction_item_indexes` | `TransactionItem(transactionId)`, `(productId)` | indexes (no `IF NOT EXISTS`; see runbook §3.3) |
| `20261026130000_drop_tenant_db_connection_string` | Drops the unused `Tenant.dbConnectionString` column | **destructive** (held only placeholders) |
| `20261028100000_transaction_idempotency_key` | `Transaction.idempotencyKey` + unique per tenant | column + unique index |
| `20261028100100_order_request_tenant_idempotency` | Order idempotency unique per tenant | unique index |
| `20261028100200_user_sessions_valid_after` | `User.sessionsValidAfter` (revokes older tokens) | nullable column |
| `20261028110000_query_plan_indexes` | `pg_trgm`; customer search, kitchen, audit-log, website indexes | indexes, `IF NOT EXISTS` |
| `20261223100000_order_item_variant` | `OrderRequestItem.variantId` — online orders remember the size ordered (H9) | nullable column |
| `20261223100100_stock_nonnegative_checks` | `CHECK (stock >= 0)` on Product, ProductVariant, ProductBatch, `NOT VALID` (M4) | constraint; pre-check and validate per runbook §3.6 |
| `20261223100200_fk_lookup_indexes` | Indexes on `OrderRequestItem(orderRequestId)`, `ProductVariant(productId)`, `ProductBatch(productId)` | indexes, `IF NOT EXISTS` |
| `20261224100000_website_studio_drafts` | Website Studio: `Website.publishedAt`, `previousPublished`, `themeVersion`; tables `WebsiteDraft`, `WebsiteThemeSetting` (see `DATABASE_CHANGELOG.md`). **Applied to production 2026-12-24** | nullable columns + new tables |
| `20261225100000_discover` | Discover (customer app reels): tables `DiscoverPost`, `DiscoverLike`, `DiscoverSave`, `DiscoverReview`, `DiscoverReport` with CHECK constraints (see `DISCOVER.md`). **Not yet applied to production** | new tables only |

After every deploy, `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`
must print `-- This is an empty migration.` (verified on the local test database on 2026-12-23
after applying all 11 migrations).

## Known gaps

- Money as `Float` (see above).
- No row-level security; tenant isolation depends on every query's `tenantId` filter.
- `OrderRequestItem.variantId` has no foreign key (a deleted variant must not break order
  history); integrity is checked in code when the order is completed.
- Tenant-wide aggregates (reports, dashboard) scan the tenant's whole history inside the date
  range; very large tenants will eventually need rollup tables.

## Existing databases vs. a fresh one (checked 2026-12-23)

A database built from the migration folders and the dev database (re-baselined in October) differ in
two harmless ways, found by comparing their catalogs (read-only):

| Object | Fresh from migrations | Dev database |
|---|---|---|
| `SubscriptionPlan.allowedThemes` | `text[]` nullable, default `ARRAY[]::text[]` | `text[] NOT NULL DEFAULT '{}'` |
| `*_stock_nonnegative` CHECKs | added `NOT VALID` by `20261223100100` (validate per runbook §3.6) | already present and validated (old history); the migration is a no-op |

Everything else (columns, indexes, constraints, FK rules) matched, apart from the three
`20261223…` migrations not yet applied there. **Update 2026-12-24:** this "dev database" is
production (see `PRODUCTION_READINESS.md` §3). All migrations are now applied there, and
`prisma migrate diff` against `schema.prisma` prints an empty migration.
