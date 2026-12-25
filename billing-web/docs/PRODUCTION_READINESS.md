# CafeOS (billing-web) — Production Readiness

**Date:** 2026-12-23 · **Verdict: NOT production-ready.** The code defects found in the audit are
fixed and tested on a local stack, but several operational gates are open, two of them urgent.
Procedures referenced here are in `PRODUCTION_RUNBOOK.md`; test evidence in `QA_TEST_REPORT.md`.

## 0. Urgent — do these first

| # | Item | Why it's urgent | Action (owner) |
|---|---|---|---|
| 1 | **Rotate the Neon database password and every credential that was ever committed.** | The GitHub repository is **public** and its history contains a database connection string with the owner role's password (and, separately, app login credentials in old README versions). Deleting a file doesn't remove it from history; anyone can read it. | Neon console → Roles → reset the password of the role in use, on every branch/project that shares it; update `DATABASE_URL` in Vercel and locally. Change the app passwords that were in the README. Consider making the repository private. Prefer a least-privilege app role over the owner role. |
| 2 | ~~**Check that production's database has the 3 new migrations.**~~ **Done 2026-12-24:** they were pending on production and are now applied, together with the Website Studio migration (§3). No orders or bills were recorded between 19 Dec and the fix, so no sales were lost; any failed attempts would only show in Vercel's logs. | `main` auto-deploys to Vercel. The code deployed today (confirmed live: `/login` serves the new "CafeOS" title) expects `OrderRequestItem.variantId`. If production's database doesn't have migration `20261223100000`, placing an order fails (Prisma returns every column of the new row) and so does any screen that loads full order-item rows (kitchen display, order lists). The public tracking page selects named fields and would keep working. Production appears to use a different database from `.env` (see §3), so its state is unknown. | With production's `DATABASE_URL`: `npx prisma migrate status`. If the 3 are pending: take a Neon branch/snapshot, then `npx prisma migrate deploy` (all additive; runbook §3.2). |
| 3 | **Stop deploying by pushing to `main`.** | Vercel deploys whatever lands on `main`, so code reaches production before its migrations (exactly what happened today). | Work on branches; run migrations; then merge. The unmerged `ci-cron-and-release-basics` branch contains a CI workflow that checks migrations on every push. Merge it carefully (it conflicts with this release's dunning and server-action changes). |

## 1. What was verified, and how

| Item | Result | Evidence |
|---|---|---|
| Type check, build | Pass (0 errors, 0 warnings) | `tsc`, `npm run build` |
| Unit / regression / concurrency / feature / action suites | 30 + 64 + 13 + 41 + 17 checks, all pass | local Postgres 17 + production build (`QA_TEST_REPORT.md`) |
| Duplicate checkout, last-unit race, invoice-edit race, duplicate webhooks, orphaned rows under burst | No duplicates, no orphans | concurrency.cjs, orphan-tx.cjs |
| Tenant isolation on the tested routes | 403/404 across tenants | concurrency.cjs |
| Staff session revocation | Rejected within 30 s | concurrency.cjs |
| Production health endpoint | `200`, database OK | `GET https://billing-app-jade-beta.vercel.app/api/health` (2026-12-23) |
| `.env` database: migrations, drift, data integrity | Read-only check; 3 migrations pending, no unexpected drift | `BUG_REPORT.md` → "Read-only check" |
| **End-to-end on production** (2026-12-24) | 30/30: sign-up → approval → products → POS bill (GST, stock, double submit) → kitchen → Website Studio publish → website and app orders → accept / reject → completion → tracking → dashboard, reports, CSV → Cashier permissions → cross-cafe access → secrets → logout. Test cafe deleted; every table's row count back to the snapshot | `QA_TEST_REPORT.md` → "End-to-end run on production" |

## 2. Environment configuration

The app validates these at start-up (`lib/env.ts`, `instrumentation-node.ts`) and refuses to boot
in production when they're missing or look like placeholders.

| Variable | Required | `.env` on this machine | Production (Vercel) |
|---|---|---|---|
| `DATABASE_URL` | yes | set (Neon pooler, `ap-southeast-1`) | set (health: database OK) |
| `NEXTAUTH_URL` | yes | **missing** | not visible to me |
| `NEXTAUTH_SECRET` | yes, ≥ 32 chars, not a placeholder; also signs set-password links (changing it voids every unused link, see `ONBOARDING.md`) | **rejected: it is the public placeholder value** from the old `.env.example` | not visible; the instance boots, so it passed validation (unless `SKIP_ENV_VALIDATION=1` is set — check it isn't) |
| `JWT_SECRET` | yes, ≥ 32, ≠ `NEXTAUTH_SECRET` | **rejected: placeholder pattern** | not visible |
| `CRON_SECRET` | yes, ≥ 32 | **missing** | not visible |
| `RAZORPAY_KEY_ID` / `_KEY_SECRET` / `_WEBHOOK_SECRET` | for payments | missing | **not configured** — health reports `payments: simulation`. Online subscription checkout can't work |
| `SMTP_*` | for email | missing | **not configured** — health reports `email: false`. No payment or dunning emails are sent, and the customer app's password-reset codes (sent by email) never arrive. Cafe onboarding works without it (the approval, rejection and set-password screens show the link or a WhatsApp message to send), but owners and staff can't reset a forgotten password themselves: `/auth/forgot-password` tells them to ask their cafe owner or CafeOS |
| `CLOUDINARY_*` | for uploads | set | configured |
| `FIREBASE_*` | for push | missing | not configured |
| `NEXT_PUBLIC_SITE_URL`, `MOBILE_API_CORS_ORIGIN` | recommended | missing | not visible |
| `DB_POOL_MAX`, `DB_*_TIMEOUT_MS` | optional | defaults | keep `DB_TX_MAX_WAIT_MS` > `DB_CONNECT_TIMEOUT_MS` |
| `SIGNUP_TRIAL_DAYS`, `RETENTION_*` | optional | defaults (90; retention ≥ 30) | |

Generate secrets with `openssl rand -base64 48`; use different values for each. Full list with
comments: `.env.example`.

## 3. Database readiness

| Item | Status |
|---|---|
| Which database is production? | **Confirmed 2026-12-24: the `.env` database.** Its `Tenant` and `Website` scan counters stayed flat for 15 s, then rose (+12, +24) only when the live public cafe list (`/api/mobile/customer/cafes`) was called 4 times; all 3 cafes the live app lists exist there. The earlier guess ("very likely a different database", from a health-check test) was wrong. The same database also carries the October load-test history (baseline recorded 2026-10-28; 5 tenants, 10 sales; last activity 2026-12-19) |
| Baseline (runbook §3.1) | done (production is the `.env` database) |
| Pending migrations | **none for `main`** (the Discover branch adds one, below). On 2026-12-24 `prisma migrate deploy` applied `20261223100000_order_item_variant`, `…100100_stock_nonnegative_checks` (no-op: the constraints already existed, validated), `…100200_fk_lookup_indexes` and `20261224100000_website_studio_drafts`, before the code was merged. `prisma migrate diff` from the database to `schema.prisma` then printed an empty migration |
| Destructive migration `drop_tenant_db_connection_string` | already applied on the `.env` database (column gone) |
| Negative stock pre-check (§3.6) | production: 0 rows in all three tables (re-checked 2026-12-24) |
| Drift | `.env` database: none except `SubscriptionPlan.allowedThemes` being `NOT NULL` there (stricter than the baseline; harmless) |
| Index bloat | `.env` database: ~250 MB of empty index pages from the October load test. `REINDEX TABLE CONCURRENTLY` on 8 tables would reclaim it (a write; not done) |
| `pg_stat_statements` | not installed on the `.env` database; recommended on production for query monitoring |
| Discover migration `20261225100000_discover` | **Applied to production 2026-12-25.** Additive (5 new tables). After it, `GET /api/mobile/discover/feed` on production answers 200 and the music files are served. See `DATABASE_CHANGELOG.md` and `DISCOVER.md` |
| Website Studio migration `20261224100000_website_studio_drafts` | **applied to production 2026-12-24**, then the code was merged and deployed. Additive (3 nullable columns, 2 new tables). The owner asked to skip the Neon backup branch; Neon's built-in restore window still applies. See `DATABASE_CHANGELOG.md` |

**Reaching Neon from this machine:** on 2026-12-24 the PC's DNS resolved Neon and the migrations ran
from here (the first attempt timed out while the compute woke up). Earlier, the router's DNS refused
`*.neon.tech` lookups (public resolvers answered fine). Set the PC's DNS to 1.1.1.1 / 8.8.8.8, or run migrations from CI.

## 4. Scheduled jobs (runbook §4)

| Route | Purpose | Status |
|---|---|---|
| `/api/cron/dunning` | overdue manual invoices → reminders → UNPAID after 3 | safe to schedule now (C3 fixed); **not scheduled** |
| `/api/cron/auto-refill-stock` | reset AUTO_REFILL products each morning | **not scheduled** |
| `/api/cron/retention` | delete old visits / read notifications | **not scheduled** |

Requests must send `Authorization: Bearer $CRON_SECRET`. The `?secret=` query form was removed in
this release (it leaked the secret into logs). `main` has no `vercel.json`. The unmerged branch
`ci-cron-and-release-basics` has one, plus a single `/api/cron/daily` route that runs all three
jobs. It was deliberately **not** merged on 2026-12-23: production must already have `CRON_SECRET`
(start-up refuses to boot without it, and production is up), so merging it would start the jobs
in production on the next deploy, including dunning, while email is not configured (tenants would
be moved to UNPAID without being told). Order: configure SMTP, decide to start the jobs, then
bring over `vercel.json` and `app/api/cron/daily/route.ts` from that branch. Production already
runs in `sin1` (Singapore, next to Neon), so the branch's `regions` setting changes nothing.

## 5. Monitoring and logging (runbook §6)

| Item | Status |
|---|---|
| Health endpoint | live, reports DB, payments, email, storage, push |
| Structured JSON logs (`lib/logger.ts`, secrets redacted) | in code |
| Log drain, alerts (5xx rate, `billing.*` errors, cron failures, DB latency) | **not configured** |
| Uptime check on `/api/health` | **not configured** |

## 6. Backup and recovery (runbook §5)

**NOT VERIFIED.** I had no access to the Neon project settings (the Neon connector needs to be
authorized with `/mcp` in an interactive session). Before go-live: confirm the PITR window, who
can restore, run one restore drill to a branch, and set up an off-platform `pg_dump` (e.g. nightly
to object storage). Rollback procedure: runbook §7.

## 7. Runbook items still marked NOT VERIFIED

| Runbook § | Item |
|---|---|
| §1 | Capacity of the production topology (in-region load test on staging); Vercel function region should be `sin1` (Singapore) next to Neon `ap-southeast-1` — not visible to me |
| §4 | Scheduler for the 3 cron jobs |
| §5 | PITR window, restore drill, off-platform backups |
| §6 | Log drain and alerts |

## 8. Outstanding risks after this release

| Risk | Severity | Note |
|---|---|---|
| Leaked credentials (Urgent #1) | Critical | until rotated |
| H13: lapsed tenants can't log in to renew; Razorpay not configured in production | High | today only a superadmin can restore a tenant (Mark Paid — fixed in this release) |
| No email in production | High | tenants get no payment or dunning notices; customer-app password reset can't work |
| No backups verified, no alerts | High | |
| Money as `Float`, per-instance rate limits, no `statement_timeout` | Medium | `PERFORMANCE_REPORT.md` §6 |
| Flutter apps not rebuilt or tested against this release | Medium | the API contracts changed for staff user management (C1, H3) |
| 433 lint errors (mostly `no-explicit-any`) | Low | no rule increased |

## 9. Go-live checklist

- [ ] Urgent #1 and #3 done (#2 done 2026-12-24)
- [ ] All required env vars set in Vercel with real values; `SKIP_ENV_VALIDATION` not set
- [ ] Razorpay live keys + webhook secret; one real ₹1 test payment and one renewal webhook observed
- [ ] SMTP configured; one email of each kind received
- [x] `prisma migrate status` clean on production; drift check prints an empty migration (2026-12-24)
- [ ] Neon PITR confirmed; restore drill done; off-platform backup running
- [ ] Cron jobs scheduled with the Bearer secret; first runs logged as `cron.*.completed`
- [ ] Log drain + alerts + uptime check
- [ ] In-region staging load test at expected peak (runbook §8)
- [ ] Flutter apps tested against staging
- [x] Business contact details on the policy and contact pages (`lib/legal/site.ts`: name, email, phone, address, grievance officer)
- [ ] The name and address on the site match the Razorpay account's KYC (`lib/legal/site.ts`)
- [ ] Policy wording reviewed by someone qualified in Indian law (DPDP Act 2023, IT Rules 2011, Consumer Protection (E-Commerce) Rules 2020)
- [ ] Mobile app: upload key, Play Console App content and Data safety (`cafeos-app/docs/RELEASE.md`); launcher icon done
