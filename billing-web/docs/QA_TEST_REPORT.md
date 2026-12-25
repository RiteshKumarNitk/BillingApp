# CafeOS (billing-web) — QA Test Report

**Date:** 2026-12-23 · **Build under test:** working tree of branch `audit/production-readiness-2026-12`
(production build, `next start`). Related: `BUG_REPORT.md` (what each test guards),
`PERFORMANCE_REPORT.md` (load and query numbers), `PRODUCTION_READINESS.md` (what is still open).

## 2026-12-25 — Cafe onboarding

Same local setup (production build on `localhost:3217`, disposable local database, no SMTP, so every
email path ran in its "not set up" form). The browser test drove headless Edge as a new owner, a
rejected owner, staff and the superadmin; it removed its test cafes (`@qa-onb.example`) at the end.

| Suite | Result |
|---|---|
| Unit tests (`npm test`, 17 new: GSTIN check digit, link signing and expiry, phone formats, trial notice, CSV parsing, menu row checks, checklist) | **98 / 98 pass** |
| TypeScript, production build | **Pass**, no warnings |
| Onboarding in the browser and API (31 checks, below) | **31 / 31 pass** |
| Regression (`scripts/qa/regression.cjs`) | **71 / 71 pass** |
| Discover API (`scripts/qa/discover.cjs`) | **23 / 23 pass** |

Browser and API checks:
- **Sign-up:** a request that says `SALON` still becomes a pending cafe; missing mobile and a wrong GSTIN check digit are refused with clear messages; the page has no business type and ends on "waiting for approval".
- **Duplicate mobile:** a second sign-up with a registered number gets a clear message (before the fix: 500, bug L30).
- **Signing in early:** right password → "being reviewed" (web and app); wrong password → the usual "Invalid email or password".
- **Review and decide:** details, GSTIN check, possible duplicate (same GSTIN), no status toggle; **Approve** → active with a trial and an audit row; **Reject** with a reason → the owner sees the reason when signing in, on web and app.
- **Checklist:** shown to the owner with the right steps done; "Hide for now" and "Show" work; UPI ID and menu tick off after Settings and import; staff don't see it.
- **Settings:** business type gone; UPI ID saved, a bad one refused.
- **Menu import:** starter menu with an edited price and a removed row (19 items); CSV with existing names skipped and bad rows held back; a real compressed `.xlsx` with shared strings.
- **Password links:** staff invite by link with WhatsApp; the link welcomes them, catches a mismatch, saves, then refuses a second use; tampered or junk links refused; an owner's reset link for staff leaves the old password working until used; the superadmin's link for an owner.
- **Add a cafe (superadmin):** real plans listed (bug L31), no business type, owner link shown, owner sets a password and signs in; the cafe appears on **New cafe setup** with its progress and WhatsApp.
- **First-bill guide** until the first bill; **trial bar** with 3 days left (none with 14); an owner can't open the superadmin pages.
- **Forgot password** without SMTP says who to ask; **phone width (375 px):** no sideways scrolling on sign-up, set-password, dashboard, import, settings and review.

Not tested: real emails (no SMTP), a real phone, and the Flutter apps (no app changes; the app's login
shows the server's new messages as they are).

## 2026-12-25 — Discover reports screen (superadmin)

Same local setup as below (production build on `localhost:3217`, disposable local database,
Cloudinary stand-in). The browser test drove headless Edge as a cafe owner and as the superadmin,
reported demo posts and reviews through the real API with three extra test customers, and removed
all of them, their reports and the audit rows at the end.

| Suite | Result |
|---|---|
| Unit tests (`npm test`, incl. 7 new for the moderation rules) | **81 / 81 pass** |
| TypeScript, production build | **Pass**, no warnings |
| Reports screen in the browser (18 checks, below) | **18 / 18 pass** |
| Discover API (`scripts/qa/discover.cjs`) | **23 / 23 pass** |
| Regression (`scripts/qa/regression.cjs`) | **71 / 71 pass** |
| Owner app (`flutter analyze lib/features/discover`) | No issues |

Browser checks:
- **Access:** a cafe owner opening the screen lands on their dashboard, and their menu has no link to it.
- **Reporting:** 3 reports hide a post; the cafe's own report counts towards hiding a review.
- **Dashboard:** "Needs attention" shows "6 … waiting for a decision (2 hidden from customers)", linking to the screen.
- **Queue:** all 6 items listed, hidden ones first; no broken images.
- **Privacy:** the reasons, notes and "from the cafe" label are shown; no reporter names or emails appear anywhere in the page HTML.
- **Keep:** clears the reports and writes an audit row with the note. A kept review is back in the cafe's public reviews.
- **Remove:** asks for confirmation and keeps the post hidden. The owner API refuses to show it ("CafeOS removed this post…"), and it is not in the feed.
- **Two moderators:** a decision on an item someone else already decided is refused, with no audit row.
- **Delete permanently:** removes the review and its reports; for a post, the row and its file (the delete reached the storage stand-in).
- **Removed tab:** shows who removed the post and the note; Restore shows it again.
- **Reporting after Keep:** the same person can't report again. A new person's report puts the item back in the queue, with "1 earlier report, already checked".
- **History tab:** all 6 decisions, without internal markers.
- **Phone width (390 px):** no sideways scrolling.
- **Empty queue:** shows a clear empty state.

## 2026-12-25 — Final run before merging `feature/discover` (with the L29 chart fix)

Re-run on the final code of the branch, same local setup as below: production build on
`localhost:3217`, disposable local database with the load-test dataset, Cloudinary stand-in.

| Suite | Result |
|---|---|
| Unit tests (`npm test`, incl. 3 new for the chart window) | **74 / 74 pass** |
| TypeScript (`npx tsc --noEmit`) | **Pass**, 0 errors |
| Production build (`npm run build`) | **Pass**, no warnings |
| Regression (`scripts/qa/regression.cjs`) | **71 / 71 pass** |
| Features (`scripts/loadtest/features.cjs`) | **41 / 41 pass** |
| Server actions (`scripts/loadtest/actions.cjs`) | **17 / 17 pass** |
| Concurrency and isolation (`scripts/loadtest/concurrency.cjs`) | **13 / 13 pass** |
| Discover API (`scripts/qa/discover.cjs`) | **23 / 23 pass** |
| Dashboard, by eye | "7 days" shows 7 bars (12/18–12/24) where it showed 8 with a near-empty first one |

## 2026-12-25 — Discover in the customer app (branch `feature/discover`, deployed the same day)

Run on a disposable local PostgreSQL 17 database (Docker) with all 13 migrations applied, against
billing-web on `localhost:3217` and the app's web build (`flutter build web --release`). Uploads went
to a local Cloudinary stand-in: no test touched the real Cloudinary account or production.

| Suite | Command | Result |
|---|---|---|
| Discover API | `node scripts/qa/discover.cjs` | **23 / 23 pass** |
| Unit tests (incl. 10 Discover) | `npm test` | **71 / 71 pass** |
| TypeScript | `npx tsc --noEmit` | **Pass**, 0 errors |
| Regression | `node scripts/qa/regression.cjs` | **71 / 71 pass** |
| Concurrency and isolation | `node scripts/loadtest/concurrency.cjs` | **all pass** |
| Features (HTTP) | `node scripts/loadtest/features.cjs` | **41 / 41 pass** |
| Server actions | `node scripts/loadtest/actions.cjs` | **17 / 17 pass** |
| Drift check | `prisma migrate diff … --script` | empty migration |
| App analyzer | `flutter analyze` | **No issues** |
| App tests (incl. 26 Discover) | `flutter test` | **40 / 40 pass** |
| App in a browser | headless Edge driving the web build (one-off script) | **26 / 26 pass** |

The browser run covered:
- **Guest:** the first reel is the video and plays muted; tap pauses and plays; the next reel
  pauses the previous video; another tab stops playback; liking asks to sign in; the cafe
  profile shows the rating and reviews.
- **Customer:** unlike and double-tap like reach the server; save and the Saved list; editing a
  review; Order now opens the featured item; the cart badge; View menu.
- **Owner:** a cashier is refused; the dashboard; a new photo post uploads with music and a
  featured item and is first in the feed; hide; delete.
- **Small phone:** all six tabs fit at 360 px. No page errors in any session.

**Found and fixed during these runs:**
- **Web build:** a single tap on a video reel didn't pause it, because the HTML video element's
  own gesture handler won every tap. Fixed by excluding the video from hit testing; double-tap
  already worked. Phones draw video differently and weren't affected.
- **Screen readers:** post tiles were announced as "image" because the unlabelled thumbnail marked
  the tile as an image. Discover pictures are now decorative; tiles read their caption and status.
- **Wording:** a customer whose review was hidden after reports was told to edit it to repost it.
  The server keeps it hidden after edits, so the note now says to contact support.

**Not tested:**
- The real Cloudinary account: upload limits and video processing.
- A real Android or iOS phone: playback, music, the photo and video pickers.
- Production: the migration is not applied there.
- **Known web-build limitation:** in headless Chrome, a picture shown again after its widget was
  disposed, or drawn over a playing video, can come out black or as a placeholder. The Android
  app is not affected; the web build is only used for testing and demos.

## 2026-12-24 — Fixes for M22, L26 and L27 (on `main`)

Run on a disposable local database (Docker `postgres:17`) against a production build (`next start`).
Script: a one-off driver (headless Edge over the DevTools protocol, plus HTTP); idle cookies were
forged with the local test secret to stand in for "last used 25 h ago".

| # | Check | Result |
|---|---|---|
| F1 | Session check re-issues the cookie with a fresh issue time | pass |
| F2 | Staff cookie last refreshed 25 h ago → pages go to login, APIs 401, login page loads without a redirect loop | pass |
| F3 | Staff cookie refreshed 23 h ago still works | pass |
| F4 | Customer web session 10 days old still works (customers keep 30 days) | pass |
| F5 | An open app tab pings the session on load (keep-alive) | pass |
| F6 | Log out of all devices: this browser → login; staff-app token 401 at once; a second browser 401 within 14 s; audit entry written; logging in again works | pass |
| F7 | Delete a cafe with 1,232 bills → refused with a clear message; cafe and data kept | pass |
| F8 | Delete a cafe without sales → deleted, toast shown | pass |
| F9 | Cart button label "Open cart, 1 item" → "Open cart, 2 items" | pass |

Also run on the final code: type check clean; production build with no warnings; unit tests 61/61
(4 new for the idle rule); regression 71/71; features 41/41; server actions 17/17; concurrency and
isolation 13/13. Lint: no new errors in the changed files (the one remaining in `TopNav.tsx` predates this change).

Not tested: the 24-hour timeout on a real device over a real day (simulated with forged cookies, above).

## 2026-12-24 — End-to-end run on production with a temporary test cafe

Approved by the owner. One test cafe ("E2E Test Cafe", owner and customer e-mails on
`example.com`) was created on the live site, taken through every main flow, then deleted.
Script: a one-off driver (headless Edge over the DevTools protocol, plus plain HTTP for the app
APIs); every result was checked in the production database, read-only, except the steps below.

**Writes to production:** only through the app itself (sign-up, products, bills, orders, staff,
website), plus two database steps limited to the test cafe: the **approval** (there is no
superadmin login for production, so it mirrors `toggleTenantStatus` + `ensureStarterSubscription`:
status ACTIVE, version + 1, a Starter trial, an audit entry) and the **cleanup**.

| # | Flow | Result |
|---|---|---|
| R1–R4 | Sign-up through `/api/register` → PENDING cafe with 3 roles, shop and website rows; PENDING owner refused at login (401); approved → owner logs in | pass |
| W1–W2 | Owner logs in; adds 2 products through the product form (stock 20 and 10, GST 5 % exclusive) | pass |
| W3 | POS bill 2 × ₹120 + 1 × ₹150, cash, dine-in table 5 → **₹409.50** (₹390 + ₹19.50 GST), button total matched, stock 20→18 and 10→9 | pass |
| W4 | The exact checkout request replayed with the same `Idempotency-Key` → same bill returned, still 1 bill, stock unchanged | pass |
| W5–W6 | Receipt and transaction list show the bill; the bill's kitchen ticket arrives as Preparing → Ready → Served | pass |
| S1–S2 | Website Studio: picked the theme the Starter plan allows (Urban Fast Food), published; home, menu, About, Contact all themed, menu shows both products | pass |
| S3–S4 | Guest order from the cafe's website (1 × Sandwich); tracking page themed | pass |
| A1–A4 | Customer app API: sign-up, cafe appears in discovery, menu, order (retry with the same key → same order), merchant app login lists both orders | pass |
| T1–T2 | Owner creates a Cashier; Cashier can bill (stock 18→16, 8→7) but gets 403 on the sales export and staff list and "You don't have access to reports" | pass |
| O1 | Orders screen: website order accepted; app order rejected through the confirmation dialog | pass |
| O2 | Kitchen: website order Preparing → Ready → paid in cash → COMPLETED, sale recorded (bills 1→2), sandwich 9→8; the rejected order deducted nothing | pass |
| O3 | Tracking page 200; customer app shows the app order REJECTED; 1 notification | pass |
| O4 | Dashboard shows the day's ₹567 (₹409.50 + ₹157.50); reports load; sales CSV has both bills; GST CSV 200 | pass |
| O5 | Another cafe's receipt (`/billing/<their id>`) with this login → "not found", nothing shown (but HTTP 200, see L28) | pass |
| O6 | Razorpay webhook with a bad signature → 503 (payments not configured); cron without / with a wrong secret → 401 / 401 | pass |
| O7 | Logout sends the browser to login; **a session cookie copied before logout still worked afterwards (200)** — see M22 | recorded |
| C1–C3 | Cafe and customer account deleted; **all 38 tables have exactly the row counts from before the test**; the 5 existing cafes' stock unchanged; test site 404 and gone from the app's cafe list | pass |

**30/30 checks pass.** Four failures on the first attempts were bugs in the test script, fixed and
re-run: POS bills go straight to "Preparing" (the test expected "New"); the website cart button's
text ends with "View order"; the export is `/api/export/sales`; `/api/transactions/<id>` has no GET.

**Not covered:** real payments (Razorpay not configured), e-mail (SMTP not configured), image
upload, the Flutter apps themselves (their APIs were), the superadmin screens on production.

> **2026-12-24, branch `feature/website-studio`:** the same environment was used again, with the
> Website Studio migration applied (12 migration folders: baseline + 11). The suites below were re-run on the
> final build of that branch: regression 71/71, features 41/41, actions 17/17, concurrency 13/13,
> unit 57/57. Website Studio's own 45 browser tests and the brief's 28 test cases are in
> `THEME_TEST_REPORT.md`.

## Test environment — read this before trusting any number below

| Item | Value |
|---|---|
| Database | Throwaway **local** PostgreSQL 17 container (`postgres:17-alpine`), all 12 migration folders applied (baseline + 11) |
| App | `npm run build` then `next start` on `localhost:3217`, same machine |
| Data | `scripts/loadtest/seed.cjs` at reduced scale + per-suite fixtures tagged `QA-…`, removed after each run |
| Secrets | Random local values; Razorpay keys are fake (`rzp_test_localqa`), so **no call reached Razorpay** |
| Not used | Staging, production, the Neon database in `.env` (only read, see below), real Razorpay, real SMTP, real Cloudinary |

Everything that writes data ran against the local container only. Each script refuses to run when
`DATABASE_URL` looks like Neon or production.

## Re-run for the UI redesign (branch `ui/premium-redesign`, 2026-12-24)

Local setup: the demo PostgreSQL 17 container with the demo cafes plus `scripts/loadtest/seed.cjs`
at reduced scale; production build (`npm run build`, `next start` on `localhost:3217`) with local
secrets. No schema change in this branch. Every suite below ran on the final code of the branch.

| Suite | Checks | Result |
|---|---|---|
| TypeScript (app) | — | **Pass**, 0 errors |
| Production build | — | **Pass**, 0 warnings |
| ESLint, whole app | — | **399 errors / 68 warnings vs 415 / 76 on `main`**; no rule and no file got worse (each file compared with its `main` version). The rest are old `no-explicit-any` and React Compiler rules |
| Unit tests | 41 (3 new: `permissions.test.ts`) | **41 / 41 pass** |
| Regression (`scripts/qa/regression.cjs`) | 71 | **71 / 71 pass**, including footer links to every policy page after the footer redesign, and the sidebar permission checks |
| Tier-1 features (`scripts/loadtest/features.cjs`) | 41 | **41 / 41 pass** |
| Server actions (`scripts/loadtest/actions.cjs`) | 17 | **17 / 17 pass** |
| Concurrency and isolation (`scripts/loadtest/concurrency.cjs`) | 13 | **13 / 13 pass**: one sale per idempotency key, last-unit race, invoice edit race, kitchen complete ×6, accept vs reject, tenant isolation, session revocation |
| Role permission dialog (browser, real clicks) | 2 | **Pass**: ticking two permissions saved both to the database; unticking removed them (M20) |
| Customer portal signed out | 1 | **Pass**: `/customer` sends the visitor to `/customer/auth/login` (U13) |
| Responsive screenshots | 71 screenshots of 41 screens (main ones at 1440, 768 and 375 px) | **No horizontal overflow** on any screen; visual review of every screen; before and after pairs in `docs/ui/` |

**Not tested in this round:** real devices (headless Chrome only), Safari and Firefox, an
accessibility audit, the Flutter apps (not changed), Razorpay and email (no test credentials, and
not touched by this branch).

## Re-run for the Google Play / policy-pages change (on `main`, 2026-12-23)

Same local setup (fresh PostgreSQL 17 container, all migrations, seed, production build,
`next start`). Every suite below was executed on the final code of this change.

| Suite | Checks | Result |
|---|---|---|
| TypeScript (app) | — | **Pass**, 0 errors |
| Production build | 103 pages (3 new policy pages) | **Pass**, 0 warnings; policy pages are static |
| ESLint on every changed file | — | **0 problems** (2 old `no-explicit-any` in touched files fixed) |
| Unit tests | 32 (2 new: `legalSite.test.ts`) | **32 / 32 pass** |
| Regression | 71 (7 new) | **71 / 71 pass** |
| Tier-1 features / server actions / concurrency | 41 / 17 / 13 | **all pass** |
| Flutter `dart analyze lib test` | — | **No issues** (`flutter analyze` itself needs Windows Developer Mode on this PC) |
| Flutter tests | 1 (placeholder) | **Pass** |
| Screenshots (headless Edge) | /privacy at 1280 px and 390 px, /delete-account at 390 px, /contact at 1280 px | Layout correct. Found and fixed 6 missing spaces after bold text (see below) |

New regression checks: no token → 401 and wrong password → 400 with nothing deleted; app deletion
removes the account, addresses, favourites and notifications; the cafe keeps the order and its
customer record, unlinked; the deleted account's token stops working at once; website deletion ends
the session; every policy page opens without signing in; the footer links to every policy page.

Compiler note: in multi-line JSX text that also contains an HTML entity (`&apos;`, `&quot;`), a
space right after `</strong>` or `{value}` was dropped from the built HTML ("Forgot passwordon").
Those 6 places now use an explicit `{" "}`; the built HTML was re-checked.

Not tested: the new app screens on a real phone (no device or emulator here), and the policy pages with real business
details set (none are configured).

## Results

| Suite | Command | Checks | Result |
|---|---|---|---|
| TypeScript (app) | `npx tsc --noEmit` | — | **Pass**, 0 errors |
| TypeScript (tests) | `npx tsc --noEmit -p tests` | — | **Pass** |
| Production build | `npm run build` | 100 pages | **Pass**, 0 warnings |
| ESLint | `npx eslint .` | — | **433 errors / 76 warnings** (baseline 446 / 77). No rule increased; 371 of the errors are pre-existing `no-explicit-any` (was 381) |
| Unit tests | `npm test` | 30 | **30 / 30 pass** |
| Regression (Checkpoint 2–6 fixes) | `node scripts/qa/regression.cjs` | 64 | **64 / 64 pass** |
| Concurrency and isolation | `node scripts/loadtest/concurrency.cjs` | 13 | **13 / 13 pass** |
| Tier-1 features (HTTP) | `node scripts/loadtest/features.cjs` | 41 | **41 / 41 pass** |
| Server actions | `node scripts/loadtest/actions.cjs` | 17 | **17 / 17 pass** |
| Orphaned-write burst | `LT_BURST=40 node scripts/loadtest/orphan-tx.cjs` | 1 | **Pass**: 40/40 sales returned 201, 40 in the DB, 0 orphans, 0 idle-in-transaction after 3 s |
| Load (smoke) | `LT_STAGE_SECONDS=20 node scripts/loadtest/load.cjs` | — | 0.00 % errors; numbers in `PERFORMANCE_REPORT.md` |
| Query plans | `node scripts/loadtest/explain.cjs` | 31 queries | all ≤ 11.2 ms on the local dataset |
| Responsive UI | headless Chrome screenshots | 6 screens | see "UI checks" |

All of the above were executed on 2026-12-23 against the final code (the build was redone after
the last change, H12, and every suite re-run on it).

### Unit tests (30)

| File | Tests | Covers |
|---|---|---|
| `tests/unit/totals.test.ts` | 9 | Server-side bill totals: GST on the discounted value, discount clamped 0–100 %, loyalty after tax, paise rounding (H1, M3) |
| `tests/unit/periods.test.ts` | 6 | Subscription period after a manual payment: lapsed trial, lapsed paid period, early payment during trial, PAST_DUE/UNPAID, CANCELLED/EXPIRED never revived; month/year arithmetic (H12) |
| `tests/unit/imageUrl.test.ts` | 5 | Cloudinary thumbnail URLs (U6) |
| `tests/unit/env.test.ts` | 4 | Production env validation |
| `tests/unit/safeCompare.test.ts` | 3 | Constant-time secret comparison (L1) |
| `tests/unit/logger.test.ts` | 3 | Structured logger redaction |

### Regression suite (64) — by area

`scripts/qa/regression.cjs` calls the real HTTP API or server action exactly as the browser or the
staff app does, then checks the database.

| Area | Checks | Examples |
|---|---|---|
| Staff app | 7 | C1: a cashier token can't create users or an owner-level user; H3 permission per route; H4 token refused after tenant suspension |
| Billing | 9 | C2/H7 checkout and coupon rules; staff can't start checkout; **H12: lapsed trial → owner login 403 → Mark Paid → login 200; second click refused; owner can't call the action** |
| Orders | 6 | H9 variant stock on completion; M6 delete rules |
| Webhook | 6 | H8 amount from the payment entity; M1 duplicate deliveries processed once; signature required |
| Products | 6 | H5 permissions; H10 save keeps variants and concurrent stock changes |
| POS | 4 | H1 server-computed tax, discount clamp; H2 product type from catalog |
| Dunning | 4 | C3: trial never suspended; overdue invoice suspended once after 3 reminders, then stops |
| Customers | 3 | M5 revoked customer session; M7 customer session kept out of staff app |
| Inventory | 3 | M10 validation, single transaction |
| Exposure | 3 | H11 no password hashes on Team page; M13 Aadhaar URL not sent to staff; U10 billing page owner-only |
| Permissions | 3 | M14 branding; team management |
| Validation | 3 | Colour/font validation; password length; case-insensitive duplicate email |
| Plans | 2 | M15 free plan doesn't lapse; H6 approval gives a trial |
| Cron | 2 | L1 secret in URL refused; auto-refill in one statement, negative quantity skipped |
| Auth, Errors, UI | 1 each | L2 email case; M12 readable action errors; U4 sidebar follows permissions |

### Concurrency and isolation (13)

| Scenario | Result |
|---|---|
| 10 concurrent retries of one POS checkout (same idempotency key) | 1 sale, stock −1 |
| 10 concurrent sales of the last unit | 1 succeeds, 9 × 409 "Insufficient stock", final stock 0 |
| 2 concurrent edits of one invoice | 200 + 409, stock moved once |
| Guest submits one website order 8× | 1 order |
| Kitchen "Complete" clicked 6× | 1 invoice, 1 payment |
| Accept vs. Reject at the same time | one wins, other 409 |
| Cross-tenant reads/writes (stats, order accept/delete, customer page, tenant API, transaction edit) | 403 / 404 / 401 as appropriate, no data from tenant B |
| Revoked staff session | rejected within 29 s (30 s cache), fresh login works |

### UI checks (headless Chrome, real build)

| Screen | Viewport | What was confirmed |
|---|---|---|
| Cafe POS | 820 × 1180 (iPad portrait) | cart badges on cards, sticky "N items · ₹total" bar, sidebar filtered for a cashier |
| Cafe POS | 390 (phone) | drawer navigation, adding the same item merges quantity |
| Cafe POS | 1180 (laptop) | search across categories, full-height layout (U9) |
| Generic POS (service business) | 820 × 1180 | sidebar collapsed behind the menu button; products left, cart + summary right; "Create Bill" visible; no page errors |
| Base Units → delete | 1280 | in-app confirmation dialog (U1); only the most specific sidebar link highlighted |

Not checked visually: every other page at every size, dark mode (not supported), print layouts
(browser print preview), screen readers.

### Read-only checks of the database in `.env`

Run once on 2026-12-23 with a session forced `READ ONLY` (counts and schema only). Results are in
`BUG_REPORT.md` → "Read-only check of the database in `.env`". Nothing was written, and no test
suite ran against it.

## Pending — not tested, and why

| Item | Why | Needed to close it |
|---|---|---|
| Razorpay checkout, subscription webhooks, renewals (H8 against real payloads) | No Razorpay test keys | Razorpay **test-mode** keys + webhook secret on staging; one checkout, one renewal, one failed payment |
| Emails (dunning, invoices, password reset) | No SMTP configured | SMTP credentials on staging; send one of each |
| Cloudinary uploads | Not exercised end to end | Staging Cloudinary folder |
| Load at production topology | Local machine, pool max 5 | In-region staging run (runbook §1, §8) |
| `prisma migrate deploy` of the 3 new migrations on the `.env` database | Not approved | Approval; take a Neon branch first (runbook §3.2) |
| Flutter staff/customer apps | Not in this repo's build | Run the apps against staging after deploying |
| Browser matrix (Safari/iOS, Firefox) | Only headless Chrome available | Manual pass on a real iPad and Android phone |
| Accessibility audit | Not done beyond dialog roles and focus | axe/Lighthouse pass |

## How to re-run

```bash
# 1. Disposable database (never Neon / production)
docker run -d --name cafeos-qa-pg -e POSTGRES_PASSWORD=… -e POSTGRES_DB=cafeos_qa -p 127.0.0.1:55432:5432 postgres:17-alpine
# 2. Environment: copy .env.example to a QA file with DATABASE_URL pointing at that container,
#    random NEXTAUTH_SECRET / JWT_SECRET / CRON_SECRET / RAZORPAY_WEBHOOK_SECRET, NEXTAUTH_URL=http://localhost:3217
set -a; . ./qa.env; set +a
npx prisma migrate deploy && node scripts/loadtest/seed.cjs
npm run build && npx next start -p 3217 &
BASE_URL=http://localhost:3217 node scripts/qa/regression.cjs
BASE_URL=http://localhost:3217 node scripts/loadtest/concurrency.cjs
BASE_URL=http://localhost:3217 node scripts/loadtest/features.cjs
BASE_URL=http://localhost:3217 node scripts/loadtest/actions.cjs
npm test
```
