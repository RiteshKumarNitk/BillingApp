# CafeOS (billing-web) — Project Overview

**Audience:** developers and operators joining the project. Last updated 2026-12-23.
Deeper detail: [ARCHITECTURE.md](ARCHITECTURE.md) · [API_DOCUMENTATION.md](API_DOCUMENTATION.md) ·
[DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md) · [PRODUCTION_RUNBOOK.md](PRODUCTION_RUNBOOK.md).

## What it is

CafeOS is a multi-tenant SaaS point-of-sale and back-office for cafés and small service businesses
(laundry, salon, retail). Each business ("tenant") gets:

- a **staff web app** — POS billing, orders, kitchen queue, products and inventory, customers,
  reports, expenses, team and roles, settings;
- a **public website** with online ordering and table QR ordering (`/site/[tenantId]`);
- **customer accounts** shared across businesses (web `/customer` and the mobile customer API);
- a **SaaS subscription** billed through Razorpay.

The platform operator works in a **superadmin console** (tenants, plans, coupons, audit logs).

## Features by area

| Area | What it does | Main code |
|---|---|---|
| POS billing | Cafe POS (menu grid, modifiers, combos, held orders) and generic POS (barcode/camera scan, split payments, coupons, loyalty). Server computes totals and GST; idempotent checkout | `app/(app)/billing`, `lib/services/transactions.ts`, `lib/billing/totals.ts` |
| Invoices | Receipt view/print, invoice edit with optimistic concurrency and stock re-sync, void | `app/(app)/billing/[id]`, `app/api/transactions/[id]` |
| Orders and kitchen | Online/QR orders → accept → complete (creates the sale, deducts stock); kitchen ticket status | `app/api/tenant/orders`, `app/api/tenant/kitchen`, `lib/orders/*` |
| Products and inventory | Simple, variant, batch, serial, combo, service products; add-ons; AUTO_REFILL daily stock; bulk inventory; units; barcodes | `lib/actions/products.ts`, `app/api/inventory/bulk`, `app/api/cron/auto-refill-stock` |
| Customers and loyalty | Per-tenant CRM, loyalty points, customer-of-the-month; customer accounts across tenants | `lib/actions/customers.ts`, `app/customer`, `app/api/mobile/customer/*` |
| Reports | Sales, profit (VIEW_PROFIT), expenses and P&L, CSV export | `app/(app)/reports`, `app/api/export/[type]` |
| Team and roles | Tenant roles with permissions; owner/staff separation | `lib/actions/users.ts`, `lib/actions/roles.ts`, `lib/permissions*.ts` |
| Website builder | Themes, sections, menu content, tables and QR codes | `app/(app)/website-builder`, `components/website/*` |
| SaaS billing | Plans, trials, Razorpay subscriptions, coupons, webhook, dunning | `lib/actions/subscription.ts`, `lib/billing/subscriptionLifecycle.ts`, `app/api/webhooks/razorpay`, `app/api/cron/dunning` |
| Mobile APIs | Staff app (`/api/mobile/*`, bearer JWT) and customer app (`/api/mobile/customer/*`) | `lib/auth/mobile.ts`, `lib/auth/customer-mobile.ts` |

## Technology

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack, `proxy.ts` instead of middleware), React 19 |
| Styling | Tailwind CSS v4, Inter (next/font), lucide-react icons |
| Data | PostgreSQL 17 on Neon (`ap-southeast-1`, pooler), Prisma 7 with `@prisma/adapter-pg` |
| Auth | NextAuth v4 (JWT sessions, revalidated every ~30 s); `jsonwebtoken` for mobile bearer tokens; bcrypt |
| Payments | Razorpay subscriptions + webhook (HMAC verified) |
| Files | Cloudinary (magic-byte checked uploads, size cap) |
| Email | Nodemailer (SMTP) |
| Validation | zod, react-hook-form |
| Charts | recharts |

No test framework dependency: unit tests use Node's built-in runner (`npm test`); integration
and load suites are plain Node scripts under `scripts/qa` and `scripts/loadtest`.

## Repository layout (billing-web)

```
app/(app)/          staff web app (sidebar shell, permission-aware)
app/api/            route handlers: staff, mobile, customer, cron, webhook, public website
app/site/, app/s/   tenant public websites
app/customer/       customer web portal
lib/actions/        server actions (return ActionResult — see ARCHITECTURE.md)
lib/services/       transaction service (checkout, hold, resume, edit)
lib/billing/        totals (pure), subscription lifecycle
lib/orders/         customer order creation, order stock deduction
lib/auth/           NextAuth config, staff/mobile/customer auth helpers
prisma/             schema, migrations, seeds (seeds refuse production)
scripts/qa/         regression suite (local/staging only)
scripts/loadtest/   seed, explain, concurrency, orphan-tx, load, cleanup (staging/dev only)
tests/unit/         unit tests (node --test)
docs/               this documentation set
```

## Running locally

```bash
npm ci
cp .env.example .env    # fill in; every variable is explained in PRODUCTION_RUNBOOK.md §2
npx prisma migrate deploy
npm run dev
```

Checks: `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`. The regression and load
suites need a disposable database — see [QA_TEST_REPORT.md](QA_TEST_REPORT.md).

## Status

Not production-ready yet: code defects found in the 2026-12-23 audit are fixed and verified
locally, but operational gates remain. See [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md).
