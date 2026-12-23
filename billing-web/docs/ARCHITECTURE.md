# CafeOS (billing-web) — Architecture

How the system is put together, written from a full read of the repository on 2026-12-23.
For operations see `PRODUCTION_RUNBOOK.md`; for open defects see `BUG_REPORT.md`.

---

## 1. What it is

A multi-tenant SaaS for cafes and small retail/service businesses (cafe, laundry, salon, general
store). One deployment serves:

| Surface | Path | Users |
|---|---|---|
| Staff admin app (POS, catalog, orders, kitchen, reports, settings) | `app/(app)/*` | Tenant owners and staff |
| Superadmin console (tenants, plans, coupons, audit log) | `app/(app)/tenants`, `app/(app)/admin/*` | Platform operator |
| Public cafe storefront + online ordering | `app/site/[tenantId]/*`, `/s/[slug]` (QR short link), `/menu/*` (legacy redirect) | Anonymous shoppers |
| Guest order tracking | `/track/[tenantId]/[orderId]` | Guests (the random order id is the credential) |
| Customer web portal | `app/customer/*` | Registered customers |
| Marketing site | `/`, `/features`, `/pricing`, … | Prospects |
| JSON APIs | `app/api/*` (75 route files) | All of the above + the Flutter customer app (`../cafeos-app`) |

Stack: Next.js 16.2 (App Router), React 19.2, TypeScript 5, Tailwind v4, Prisma 7.8 with the
`@prisma/adapter-pg` driver adapter over `pg`, PostgreSQL 17 on Neon (`ap-southeast-1`),
NextAuth v4 (JWT strategy), Razorpay (SaaS subscriptions only), Cloudinary (images),
nodemailer (SMTP), Firebase Admin (push — server side only), recharts, framer-motion, zod
(partially used).

---

## 2. Code layout

```
app/(app)/        staff + superadmin pages (server components + *Client.tsx client components)
app/api/          route handlers, grouped by caller:
  transactions/   POS checkout, hold, resume, invoice edit         (staff cookie)
  tenant/         order queue, kitchen queue, expenses             (staff cookie)
  mobile/         staff-app API (products, users, roles, orders…)  (staff bearer JWT)
  mobile/customer customer-app API (orders, profile, loyalty…)     (customer bearer JWT)
  customer/       customer web portal API                          (customer cookie)
  cron/           dunning, auto-refill-stock, retention            (CRON_SECRET)
  webhooks/       razorpay                                         (HMAC signature)
  website/, export/, upload/, health/, register/, settings/, tenants/
lib/actions/      "use server" server actions (network-callable — every one must authorize itself)
lib/services/     transactions.ts — the POS money/stock engine
lib/orders/       createCustomerOrder.ts — shared by website + app checkout
lib/auth/         nextauth.ts, staffSession.ts, mobile.ts, customer-mobile.ts
lib/              prisma, env validation, logger, rate limiter, public cache, tenant time, mail…
components/       Sidebar/TopNav shell, dashboard charts, landing + website-theme engine
prisma/           schema.prisma, migrations/ (re-baselined), migrations_archive/ (old history)
scripts/loadtest/ seed / explain / concurrency / orphan-tx / load / features / actions / cleanup
```

---

## 3. Authentication — four token types

| Who | Mechanism | Revocation |
|---|---|---|
| Staff (web) | NextAuth `credentials` provider → JWT cookie, 30 days | `jwt` callback re-checks user, tenant `ACTIVE`, active subscription, `tokenVersion`, `sessionsValidAfter` — cached 30 s per instance (`lib/auth/nextauth.ts`). API routes use `getStaffSession()` / `getServerSession()` so the callback runs. |
| Customer (web) | NextAuth `customer-credentials` provider → JWT cookie, 30 days | **None** — the callback returns customer tokens without a DB check |
| Staff (app) | Bearer JWT signed with `JWT_SECRET`, 30 days (`/api/mobile/auth/login`) | `tokenVersion` + `sessionsValidAfter` checked per request; tenant status and subscription are checked **only at login** |
| Customer (app) | Bearer JWT, 30 days | `CustomerAccount.tokenVersion` (bumped on logout, password change/reset) |

Machine callers: `/api/cron/*` (`CRON_SECRET`, `lib/cronAuth.ts`); `/api/webhooks/razorpay`
(HMAC-SHA256 of the raw body with `RAZORPAY_WEBHOOK_SECRET`).

Passwords: bcrypt (cost 10). Login throttling: in-memory fixed window, per IP and per email
(`lib/rateLimit.ts`, per-instance only).

## 4. Authorization

Two layers:

1. **Global role** on `User.role`: `SUPERADMIN` (platform), `ADMIN` (tenant owner — created by
   signup / superadmin), `USER` (staff created from the Users page). `CUSTOMER` exists only in
   customer tokens.
2. **Tenant role** (`Role.permissions`, a string array) for staff:
   `CREATE_PRODUCT, EDIT_PRODUCT, DELETE_PRODUCT, VIEW_REPORTS, CREATE_BILL, MANAGE_USERS,
   VIEW_PROFIT, OVERRIDE_PRICE, EDIT_TRANSACTION, REOPEN_OLD_TRANSACTION`
   (`lib/permissions.client.ts`).

"Owner only" features (billing/subscription, website builder, tables, menu content) check
`role === 'ADMIN'`; permission-gated features check the tenant role. `proxy.ts` (Next 16's
rename of `middleware.ts`) only redirects anonymous users, keeps superadmin out of tenant pages /
tenants out of `/tenants`, and keeps customer sessions out of the staff app (403 for `/api/*`,
redirect to `/customer` for pages). Every route handler and server action must authorize itself
(enforcement is per handler, not central — the main source of the gaps listed in `BUG_REPORT.md`).

Helpers: `requirePermission()` (`lib/permissions.ts`) for server actions, `getStaffSession()` for
web route handlers, `requireMobileStaff(request, permission?)` for the staff mobile API,
`getCustomerIdFromAuthHeader()` for the customer mobile API, `isAuthorizedCronRequest()` for cron.
The sidebar (`components/Sidebar.tsx`) hides links the person can't use, but that is navigation
only — never rely on it for access control.

**Server actions return `ActionResult`.** Production Next.js replaces a thrown error's message
with a digest, so actions wrap their body in `runAction()` (`lib/actionResult.ts`): a `UserError`
becomes `{ ok: false, error }` shown to the user, anything else is logged and becomes a generic
message. Client components call `unwrapAction(await action(...))` (`lib/unwrapAction.ts`).

**Never serialize whole rows to client components.** Props passed to a `"use client"` component
are sent to the browser. Select only the fields the component renders (the full `Tenant` row
carries the owner's Aadhaar URL; the full `User` row carries the password hash).

## 5. Multi-tenancy

Shared database, shared schema: every tenant-owned table carries `tenantId` (FK, `ON DELETE
CASCADE` from `Tenant`). The tenant is always taken from the session/token, never from the
request body; id-addressed reads/writes use `where: { id, tenantId }` or a compare-and-set
`updateMany` with `tenantId`. Public pages resolve the tenant from `websiteSlug | website |
domain` (`lib/website/utils.ts`) and pass only whitelisted projections to client components
(`lib/website/publicTenant.ts`). Uniques are tenant-scoped where they should be
(`Product(tenantId, barcode)`, `Customer(tenantId, phone)`, `Discount(tenantId, code)`,
`Transaction(tenantId, idempotencyKey)`, `OrderRequest(tenantId, idempotencyKey)`).

## 6. Core business flows

### POS checkout — `lib/services/transactions.ts`
1. `createTransaction`: idempotency-key lookup → `buildTransactionPlan` (permission check,
   customer find-or-create by phone, catalog price check vs `OVERRIDE_PRICE`, add-on/combo
   resolution, coupon, bill discount %, loyalty, payments) → one interactive DB transaction:
   insert sale + lines + payments, atomic conditional stock decrements (`stock >= qty`),
   atomic loyalty update, then claim the idempotency key (unique index decides concurrent
   duplicates).
2. Held bills (`status: HELD`) skip stock; `resumeBill` re-runs the full plan and deletes the
   held row in the same DB transaction.
3. Invoice edit: optimistic concurrency on `editCount`, full pre-edit snapshot in
   `TransactionEditHistory`, stock deltas reconciled per line.
4. Tax: the Cafe POS computes exclusive GST in the browser and sends `taxAmount`; the server
   stores it. The generic POS sends no tax. Invoice edits recompute tax server-side.

### Online orders — `lib/orders/createCustomerOrder.ts` + `app/api/tenant/orders/[id]`
Website/app cart → server re-prices from the catalog, checks availability/stock, applies the
best automatic discount, per-product GST → `OrderRequest(PENDING)`. Staff move it
`PENDING → ACCEPTED|ON_HOLD|REJECTED → PREPARING → READY → COMPLETED` with compare-and-set
updates; **COMPLETE** creates the `Transaction`, decrements stock, credits loyalty. No stock is
reserved at order time (by design). Kitchen Queue (`/api/tenant/kitchen`) merges online
tickets and POS sales with `kitchenStatus`.

### Subscriptions — `lib/actions/subscription.ts`, `proration.ts`, `tenants.ts`, webhook, dunning
Superadmin-created tenants get a `TenantSubscription` (TRIAL/ACTIVE/UNPAID) and possibly an
invoice. Tenant owners subscribe via `createCheckoutSession` → Razorpay subscription →
`subscription.*` webhooks update status and mint PAID invoices (deduped by payment/order id).
`/api/cron/dunning` counts failures on PENDING/FAILED invoices and sets `UNPAID` after 3.
Access requires a subscription in `ACTIVE | TRIAL | PAST_DUE` with `endDate >= now`.

### Scheduled jobs
`dunning` (daily), `auto-refill-stock` (daily — resets `AUTO_REFILL` products to
`autoRefillQuantity`, one global time), `retention` (deletes old website visits and read
notifications in 5k batches). No scheduler is configured in the repo.

## 7. Data layer

- `lib/prisma.ts`: one `pg.Pool` (`DB_POOL_MAX`, default 5) + Prisma client with
  interactive-transaction `maxWait` > pool connect timeout (see runbook §3.4 for why).
- Money and quantities are `Float` (known debt).
- 33 models; key indexes and the re-baselined migration history are covered in
  `PRODUCTION_RUNBOOK.md` §3.

## 8. Cross-cutting

- Logging: JSON lines with redaction (`lib/logger.ts`); `instrumentation.ts` hooks
  `onRequestError` and process crash events.
- Production env validation refuses placeholder secrets (`lib/env.ts`).
- `/api/health`: DB probe with 3 s budget, 200/503.
- Security headers in `next.config.ts`; CORS only on `/api/mobile/*`.
- Public cache: in-process, short TTL, stampede-protected (`lib/publicCache.ts`).
- Rate limiter and caches are per instance (no shared store).

## 9. Known structural weaknesses

1. Authorization is hand-written in every handler — there is no shared "require staff with
   permission X" helper for the mobile API, and several handlers have none (see `BUG_REPORT.md`
   C1, H3, H5).
2. The browser is trusted for some money inputs (tax amount, product type) that the server
   should derive from the catalog (H1, H2).
3. Subscription state is changed from four places (createTenant, checkout, proration, webhook,
   dunning) with no shared state machine; the paths disagree about statuses (C2, C3, H6).
4. Several business rules are duplicated across web and mobile handlers (order completion vs
   merchant approval, inventory bulk web vs mobile).
