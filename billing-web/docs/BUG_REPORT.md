# CafeOS (billing-web) — Bug Report

**Audit date:** 2026-12-23 · **Scope:** whole billing-web repository. Findings C1–U7 are from
Checkpoint 1 (audit only); their fix status and the findings added during Checkpoints 2–3 are in
**Fix status** below.
Architecture context: `ARCHITECTURE.md`. Earlier audits and their fixes: `../../REPORTS.md`.

## How this was verified — read this first

| Check | Result |
|---|---|
| `npm ci` (lockfile) | OK |
| `npx tsc --noEmit` | **Pass** — 0 errors |
| `npx eslint .` | 446 errors / 77 warnings — identical to the 2026-10-28 baseline (381 are `no-explicit-any`) |
| `next build` (placeholder env, `SKIP_ENV_VALIDATION=1`) | **Pass** — 100/100 pages; 1 warning: `middleware.ts` convention is deprecated (→ `proxy.ts`) |
| Database / runtime tests | **Not run.** No `.env`, no database credentials on this machine; Docker Desktop is installed but its daemon was not running. |

**Every finding below was confirmed by tracing the code path end to end, not by executing it.**
"Reproduced" is therefore *No* for all of them. Where a finding depends on behaviour outside the
code (e.g. the shape of a Razorpay payload) it is marked **Needs verification**. Nothing here is
a guess about code that wasn't read.

## Fix status — Checkpoints 2 and 3 (updated 2026-12-23)

Fixes were made in code and verified against a **throwaway local PostgreSQL 17 container** with
all 11 migrations applied, the production build served by `next start`, and the load-test dataset
seeded at reduced scale. No staging or production system was touched. "Verified" below means an
automated check now passes against that local stack; the scripts and their results are in
`QA_TEST_REPORT.md`. None of the original findings was reproduced *before* its fix — they were
code-confirmed in Checkpoint 1 — so the evidence is the post-fix test, not a before/after pair.

| ID | Status | How verified |
|---|---|---|
| C1 | Fixed — staff-app user routes need `MANAGE_USERS`, create `USER` (never `ADMIN`), tenant-checked role, seat limit, can't delete self/owner | regression.cjs (Staff app: create paths; delete guards by code review) |
| C2 | Fixed — paid plan changes go through Razorpay checkout; old plan ends only when the new one activates (webhook); free-plan switch is direct | regression.cjs (Billing, Plans) |
| C3 | Fixed — dunning only touches overdue invoices with an amount due, never TRIAL; 3 attempts, 3 days apart, then UNPAID | regression.cjs (Dunning) |
| H1 | Fixed — server computes GST and totals (`lib/billing/totals.ts`); bill discount limited to 0–100 %; loyalty over-redemption capped | unit tests (totals) + regression.cjs (POS) |
| H2 | Fixed — product type taken from the catalog, not the request | regression.cjs (POS) |
| H3 | Fixed — permission checks on every staff-app write route | regression.cjs (Staff app) |
| H4 | Fixed — staff bearer tokens re-validated (tenant status, subscription, revocation) | regression.cjs (Staff app) |
| H5 | Fixed — product actions and Bulk Inventory check `CREATE/EDIT/DELETE_PRODUCT` | regression.cjs (Products, Inventory) |
| H6 | Fixed — approving a signup gives it the entry plan with a trial (plan's trial days, default 90) | regression.cjs (Plans) |
| H7 | Fixed (rule change) — partial coupons are refused for online payment with a clear message; 100 % coupons activate at once | regression.cjs (Billing) |
| H8 | Fixed — renewal amount read from the payment entity; tenant taken from our record, not webhook notes | regression.cjs (Webhook) |
| H9 | Fixed — `OrderRequestItem.variantId` (migration `20261223100000`); completion deducts the chosen variant | regression.cjs (Orders) |
| H10 | Fixed — product save updates variants/batches/serials in place and writes stock only if the editor changed it | regression.cjs (Products) |
| M1 | Fixed — webhook processing serialized per subscription with a transaction-scoped advisory lock | regression.cjs (Webhook) |
| M2 | Fixed — invoice edit routes COMBO/SERVICE lines correctly | code review |
| M3 | Fixed (rule change) — GST charged on the discounted amount, same function on POS and server | unit tests (totals) |
| M4 | Fixed — `CHECK (stock >= 0)` re-added as `NOT VALID` (migration `20261223100100`); validate step documented | migration applied locally; constraints present |
| M5 | Fixed — customer web sessions re-validated against `tokenVersion` (30 s cache, cleared on logout/password change) | regression.cjs (Customers) |
| M6 | Fixed — only PENDING/ON_HOLD/REJECTED/CANCELLED orders without a sale can be deleted (409 otherwise) | regression.cjs (Orders) |
| M7 | Fixed — customer sessions are kept out of the staff app (`proxy.ts` + layout) | regression.cjs (Customers) |
| M8 | Fixed — layout sends only tenant name and business type | code review |
| M9 | Fixed in the working tree — credentials removed from README. **They remain in git history: rotate them.** | manual |
| M10 | Fixed — bulk inventory validates numbers; one transaction | regression.cjs (Inventory) |
| M11 | Fixed — order placement and completion load products in one query | paths exercised by features.cjs / concurrency.cjs |
| M12 | Fixed for product, subscription, plan-change, team, role, unit, table and branding actions (they return `ActionResult`) | regression.cjs (Errors, Billing, Validation) |
| L1 | Fixed — constant-time comparison for cron secret and webhook signature | unit tests (safeCompare) |
| L2 | Fixed — staff email lookup is case-insensitive (exact match first, unique fallback) | regression.cjs (Auth) |
| L3 | Fixed — retention days validated (minimum 30, fallback with warning) | code review |
| L4 | Fixed — coupon redemption counted atomically against the cap (superadmin tenant creation) | code review (the same pattern in checkout is covered by regression.cjs Billing) |
| L5 | Fixed — combo components must belong to the same tenant | code review |
| L6 | Fixed — guest phone normalized and validated like the POS | features.cjs |
| L7 | Fixed — retired plans can't be bought | regression.cjs (Billing) |
| L8 | Fixed — `middleware.ts` → `proxy.ts`; build has 0 warnings | `next build` |
| L9 | Partly fixed — render-time components in `NavbarShell` hoisted; lint 446 / 77 → 433 errors / 76 warnings; no rule increased (371 `no-explicit-any` remain) | eslint |
| U1 | Fixed — in-app `ConfirmDialog` replaces all 15 `confirm()` calls | headless-browser screenshot (Base Units → delete) |
| U2 | Fixed — tablet layouts for both POS screens; sidebar becomes a drawer below 1024 px | headless-browser screenshots (390, 820, 1180 px) |
| U3 | Fixed — page-shaped skeleton for every staff page; POS skeleton; menu skeleton | build only (not screenshotted) |
| U4 | Fixed — sidebar follows permissions | regression.cjs (UI) |
| U5 | Fixed — Inter mapped to `font-sans` for the whole admin app | screenshots |
| U6 | Partly fixed — Cloudinary images served resized/auto-format and lazy-loaded; still `<img>` (no `next/image`) | unit tests (imageUrl) |
| U7 | Fixed with M12 | — |

### New findings during Checkpoints 2–3 (all fixed)

| ID | Severity | Where | Problem → fix | Verified |
|---|---|---|---|---|
| H11 | High | `lib/actions/users.ts` `getTenantUsers` → `/users` page | `include` returned whole `User` rows, so the Team page sent every member's **bcrypt password hash** (and token fields) to the browser of anyone with `MANAGE_USERS` (e.g. a Manager could take the owner's hash offline). → explicit field list | regression.cjs (Exposure) |
| M13 | Medium | `app/(app)/settings/page.tsx`, `settings/branding/page.tsx`, `settings/billing/page.tsx` | Full tenant row (owner's **Aadhaar card URL**, billing state) serialized to any staff member who opened Settings. → select only the fields each form uses | regression.cjs (Exposure) |
| M14 | Medium | `lib/actions/tenants.ts` `updateBranding`, `updateTenantTheme` | Any signed-in staff member could restyle the public storefront; values went unvalidated into inline styles. → `MANAGE_USERS` (same as Settings) / owner-only; hex colour and font-stack validation | regression.cjs (Permissions, Validation) |
| M15 | Medium | `lib/subscription.ts` | Free-plan subscriptions lapsed after one interval, locking free tenants out. → active free plans don't expire | regression.cjs (Plans) |
| M16 | Medium | `lib/mail.ts` | Names and codes interpolated into HTML emails unescaped. → escaped | code review |
| L10 | Low | `prisma/seed.ts`, `prisma/seed.js` | Seed scripts would run against a production database. → refuse when `NODE_ENV=production` unless explicitly allowed | code review |
| L11 | Low | `lib/actions/roles.ts` `updateRole` | Owner-role check read the role without tenant scope. → scoped; "Role not found" | code review |
| L12 | Low | `lib/actions/users.ts` | Duplicate-email check used the raw email while storage is lower-case (→ unique-violation crash, generic error); tenant-user path had no password length check. → normalized check, 6-character minimum, readable errors | regression.cjs (Validation) |
| U8 | UI | Generic POS "Clear" | Emptied the whole bill in one tap. → confirmation | build only |
| U9 | UI | Cafe POS, Website Builder | Full-height screens were 4 rem short (empty strip under the POS). → `calc(100dvh - 4rem)` | screenshot |
| U10 | UI | Billing & Subscriptions | Staff saw a page of owner-only buttons that all failed. → owner-only page with an explanation; link hidden for staff | regression.cjs (Exposure) |
| H12 | High | `lib/actions/subscription.ts` `markInvoiceAsPaid` (superadmin → tenant → Invoices → Mark Paid) | Recording a bank-transfer payment flipped only UNPAID/PAST_DUE/PENDING to ACTIVE and never moved `endDate`. A tenant whose trial or period had ended — the case this button exists for — **stayed locked out after paying**. It also threw its errors (masked in production) and could be double-submitted. → `periodAfterManualPayment` (`lib/billing/periods.ts`): lapsed → one plan period from today; paid during a trial → period after the trial; CANCELLED/EXPIRED never revived; a newer live subscription is never displaced. Conditional update so a second click is refused; audit-log entry; returns `ActionResult` | unit tests (periods, 6) + regression.cjs (Billing: lapsed trial → owner login 403, mark paid, login 200; second click refused). Found from the shape of the live data (below) |

### Read-only check of the database in `.env` (2026-12-23)

The database in `billing-web/.env` (Neon `neondb`, `ap-southeast-1`, pooler) was inspected with a
session forced `READ ONLY`: counts and schema only, no row data read out, nothing written. Its
state matches what the runbook calls *the dev database* (baseline recorded 2026-10-28; ~300 000
load-test sales inserted and deleted that day; 5 tenants, 10 sales). **Whether this is the
production database is for the owner to confirm.** Script: kept out of the repo on purpose
(it reads `.env`); the queries are listed in `PRODUCTION_READINESS.md`.

| Check | Result |
|---|---|
| Migrations | baseline + 7 applied, checksums match; **3 pending**: `20261223100000/100/200` |
| Schema drift vs. a database built from the migrations | none, except (a) `SubscriptionPlan.allowedThemes` is `NOT NULL DEFAULT '{}'` here but nullable in the baseline (harmless, this DB is stricter) and (b) the stock CHECK constraints already exist here and are **validated** (from the pre-baseline history) — so `20261223100100` is a no-op on this DB |
| Negative stock (runbook §3.6 pre-check) | 0 / 0 / 0 |
| `Tenant.dbConnectionString` | column already dropped |
| C2 victims (PENDING subscriptions) | 0 |
| C3 exposure | 3 PENDING invoices with no due date, all on TRIAL subscriptions — exactly what the old dunning cron would have turned into PAST_DUE → UNPAID. With the fix: the one on a live trial is skipped (TRIAL), the two from July are outside the 60-day window. No scheduler was running, so no tenant was hit |
| H6 victims | 0 (the one tenant without a subscription is the platform/superadmin tenant) |
| H8 / Razorpay | 0 invoices with a Razorpay payment, 0 Razorpay subscriptions — Razorpay has never been used on this DB |
| Access | **3 of the 4 business tenants cannot log in**: one ACTIVE paid subscription ended 2026-08-21, two trials ended 2026-10-19/20. Before H12 the superadmin had no way to restore them; now "Mark Paid" does. See H13 |
| Index bloat | ~250 MB of the 274 MB database is empty index pages left by the load test (e.g. `TransactionItem` 18 rows, 60 MB of indexes). Heaps were vacuumed; B-tree indexes don't shrink. Fix: `REINDEX TABLE CONCURRENTLY` on the 8 tables — **a write to the database, not done; needs approval** |
| Stale data | 1 online order PENDING since 2026-07-21 |
| `pg_stat_statements` | not installed — no per-query statistics available (enabling it is a database change; recommended for production) |

### Open — found during this round

| ID | Severity | Problem | Why not fixed now |
|---|---|---|---|
| H13 | High | A tenant whose trial or paid period has ended cannot log in at all (`authorize` and the session check both require a live subscription), so **an owner can never renew by themselves** — only a superadmin can (Mark Paid, fixed in H12). Affects 3 of 4 tenants on the `.env` database today. | The fix changes authentication: let an owner of a lapsed tenant sign in to a billing-only mode (proxy + every action/API must refuse everything else). It can't be tested end to end without Razorpay test keys (checkout). Needs a decision and Razorpay test credentials. |
| D1 | Low (ops) | Index bloat on the `.env` database (above) | Writes to that database; needs approval |
| D2 | Low | Baseline says `SubscriptionPlan.allowedThemes` is nullable; real DB has `NOT NULL`. A fresh database is slightly looser than the existing one | A follow-up migration (`SET NOT NULL` after backfilling `'{}'`) — additive, low value; left for the next schema change |

### Found while recording the promo videos (2026-12-24, all fixed)

Recording every screen for the promo videos (`marketing/promo-videos`) on a local demo database
exercised the web app and the customer app (Flutter web build) end to end. These came up.

| ID | Severity | Where | Problem → fix | Verified |
|---|---|---|---|---|
| M17 | Medium | `lib/analytics.ts` (dashboard "Low stock" card and count), `lib/actions/products.ts` (Products → Low stock filter), `app/api/mobile/products/route.ts` (`lowStock=true`), product list and product page | Low stock compared `Product.stock` with the threshold for every product. Products with sizes keep their stock on the sizes, so they always showed 0 and were always "low"; ALWAYS_AVAILABLE and AUTO_REFILL items, services and combos were also flagged. The dashboard named the wrong items and the count was inflated. → one rule in `lib/products/availability.ts` (`lowStockLevel`/`isLowStock`): only INVENTORY_MANAGED products that aren't services or combos; a product with sizes is judged by its lowest size. The database side (`lib/products/lowStockQuery.ts`) applies the same rule in SQL so lists and counts stay paged. The product page shows "Always available" / "Not tracked" instead of a number, and the total across sizes | unit tests (lowStock, 5) + the dashboard recorded for the videos |
| M18 | Medium | customer app `checkout_state.dart` | The web build of the customer app crashed on the checkout page: `Random().nextInt(1 << 32)` is `nextInt(0)` on the web (32-bit shifts). → `nextInt(0x7fffffff)` | unit test (checkout_idempotency_key) + web build |
| M19 | Medium | `app/api/mobile/customer/store-menu/route.ts`, customer app `menu_item.dart` | ALWAYS_AVAILABLE items keep stock at 0 by design, so the customer app showed them as "Out of stock" and they couldn't be ordered. → the menu API returns `inventoryMode`; the app ignores stock for those items | unit test (menu_item_stock) |
| L13 | Low | customer app `profile_page.dart`, `auth_cubit.dart` | After restarting the app with a saved login, Profile said "browsing as a guest" until the next sign-in: the session was restored but the customer was never reloaded. → reload the customer on start; a spinner and "Try again" while it loads; an expired login signs out | unit tests (auth_restore, 3) |
| L14 | Low | customer app `price_tag.dart` | Indian rupee grouping was wrong: ₹1234 had no comma and ₹10,777 showed as ₹1,0777. → correct 3-then-2 grouping | unit test (format_rupees) |
| L15 | Low | customer app cart, checkout, order details | Cafes name tables "Table 5", so the app showed "Table Table 5". → `tableDisplayName` adds "Table" only to a bare number | unit test (table_label) |
| L16 | Low | customer app order confirmation | Said "Total Paid" although nothing is paid in the app (you pay at the cafe). → "Total" with "You pay at the cafe." | analyzer + web build |
| U11 | UI | public shop `app/site/[tenantId]/shop/ShopClient.tsx` | Category tabs on phones were pinned at a fixed offset and slid under the search bar; tapping a category scrolled the wrong container, so it didn't move, and the active tab never followed the page. On desktop the sidebar didn't line up with the search bar. → search bar and tabs are one sticky block; tapping scrolls the page to the heading; the active tab follows scrolling and scrolls into view | browser test on phone and desktop sizes |
| U12 | UI | `components/dashboard/TenantDashboard.tsx` | Large figures (e.g. ₹1,23,456) were cut off in the stat cards between tablet and laptop widths. → cards wrap at more breakpoints; the figure and its label wrap instead of clipping | dashboard recorded for the videos (1920 px) |

**Open (customer app, web build only):** opening a cafe link directly (`/cafes/<id>`) in the web
build crashes; going back to a picture that was shown before can render it black (a Flutter web
quirk). Neither affects the Android app, which is what ships; noted for when a web version is
planned.

### Found while re-recording the promo videos (2026-12-25, branch `feature/discover`)

| ID | Severity | Where | Problem | Reproduced | Status |
|---|---|---|---|---|---|
| L29 | Low | `lib/analytics.ts` daily charts (dashboard Sales trend and Profit trend, Reports customer growth and GST trend) | "Last N days" was "now minus N days", so the chart also caught a sliver of an (N+1)th day. The 7-day chart drew 8 bars, the first nearly empty, which looks like a sales crash, worst in the evening. | **Yes**, locally (dashboard recorded at 21:00 cafe time: 12/17 bar near zero, 12/18–12/24 full) | **Fixed:** these charts now start at the cafe's midnight N-1 days ago (`startOfLastNDaysInTz` in the new pure module `lib/zonedTime.ts`, re-exported by `lib/tenantTime.ts`), so 7 days is exactly 7 bars. A custom report range (`from`/`to`) keeps its window. Unit tests `tests/unit/chartWindow.test.ts` |

### Found while building cafe onboarding (2026-12-25)

| ID | Severity | Where | Problem | Reproduced | Status |
|---|---|---|---|---|---|
| L30 | Low | `app/api/register/route.ts` | `Tenant.phone` is unique, but sign-up didn't check it: a second cafe with a mobile number already on CafeOS got "Internal server error" (Prisma P2002). | **Yes**, locally (browser run, server log showed P2002 on `phone`) | **Fixed:** checked before creating, in every stored format (`phoneVariants`), with a clear message; a race still answers 400 instead of 500. The superadmin's Add page uses the same check |
| — | Note | `lib/auth/nextauth.ts` | A cafe waiting for approval answered "Invalid email or password", which sent new owners to reset a password that was fine. | Yes, locally | **Changed:** the password is checked first, then the cafe's state is explained (see `ONBOARDING.md`) |
| L31 | Low | `app/(app)/tenants/add` | The superadmin's **Add a cafe** page offered three plans written into the page (Starter ₹299, Professional ₹699, Enterprise ₹1,999). If the real plans are named differently, adding a cafe fails with "Invalid subscription plan selected", and the prices shown can differ from the real ones. Production's plans happen to use those names today. | **Yes**, locally (plans named differently) | **Fixed:** the page now lists the active plans from the database with their real price and trial (`page.tsx` loads them, `AddTenantForm.tsx` is the form); with no active plan it says so and links to Subscription plans |

### Found by the production end-to-end run (2026-12-24; M22, L26, L27 fixed the same day)

| ID | Severity | Where | Problem | Reproduced | Status |
|---|---|---|---|---|---|
| M22 | Medium | `lib/auth/nextauth.ts` (JWT sessions, 30-day `maxAge`) | Logging out only deletes the cookie in that browser. A session cookie copied before logout kept working afterwards (`/api/tenant/kitchen` → 200). A stolen cookie stays valid for up to 30 days unless the password is reset (which sets `sessionsValidAfter`). | **Yes**, on production | **Mitigated.** A staff web session now ends after 24 h without use (`lib/auth/sessionPolicy.ts`, checked in `proxy.ts` and the JWT callback); open tabs refresh it every 10 min (`components/SessionSync.tsx`). New **Log out of all devices** in the account menu sets `sessionsValidAfter` (`lib/actions/session.ts`, audit-logged). Remaining: a copied cookie that keeps being used works until "Log out of all devices" or a password reset; logging out in one browser still only clears that browser. Customer sessions unchanged (30 days, revoked by `tokenVersion`). Verified locally, F1–F6 |
| L26 | Low | `lib/actions/tenants.ts` `deleteTenant` | Deleting a cafe that has any bill fails: `TransactionItem` → `Transaction` and → `Product` are `RESTRICT`, so the cascade from `Tenant` stops. The superadmin sees "Failed to delete tenant. Please try again." | No (follows from the foreign keys; the test cleanup had to delete bill lines first) | **Fixed.** A cafe with bills can't be deleted; the superadmin sees e.g. "Saffron Sips Cafe has 1,232 bills. Sales records have to be kept for GST … Deactivate it instead." A cafe without sales deletes cleanly (combo lines removed first). Verified locally, F7–F8 |
| L27 | Low | cafe website cart button | Screen-reader label reads "Open cart, 1 items" | Yes, on production | **Fixed:** "Open cart, 1 item" / "… 2 items". Verified locally, F9 |
| L28 | Low | `app/(app)/billing/[id]` | A bill that isn't yours (or doesn't exist) shows the not-found screen but with HTTP 200, because `loading.tsx` streams the page before `notFound()` runs. No data is shown. | Yes, on production | Accepted, not fixing: no data is shown, and a status code change would need the streaming layout reworked |

### Found during the Website Studio work (2026-12-24)

**Already on `main` (live):**

| ID | Severity | Where | Problem | Status |
|---|---|---|---|---|
| L25 | Low | `app/api/website/stats/route.ts` | Nothing calls this endpoint any more: neither the web app nor the Flutter apps. Its "today" count starts at the server's midnight (UTC on Vercel, 05:30 IST). | **Open.** Remove it, or move it to the cafe's time zone (`dayRangeInTz`) if a client needs it. Website Studio uses its own 7- and 30-day counts. |

**In the new Website Studio code, found by the browser tests and screenshots and fixed before
release (never live):**

| ID | Where | Problem → fix | Verified |
|---|---|---|---|
| WS1 | `app/globals.css` (`.s-btn`) | Ghost hero buttons had the solid button's text colour: white on cream, dark on Royal's dark photo. 4 of 6 themes. → only solid buttons get button colours | screenshots of all 6 themes |
| WS2 | `app/globals.css` | Site button styles were unlayered, so they beat Tailwind utilities: the header Order button never hid on phones (`hidden sm:inline-flex`). → button rules in `@layer components` | phone screenshots of all 6 themes |
| WS3 | `components/website/studio/Chrome.tsx` | Restaurant names cut off in phone headers; "CART (0)" wrapped onto two lines. → smaller name size and spacing below 640 px; cart icon on phones | phone screenshots |
| WS4 | `sections/Info.tsx`, `Pages.tsx` | 2–19 px sideways scroll at 375 px on Royal, Heritage and Minimal: long contact text widened the cards. → `grid-cols-1`, `min-w-0`, wrap anywhere | browser overflow check at 375/768/1440 |
| WS5 | `editor/DevicePreview.tsx` | Below 1024 px, every Edit → Preview switch reloaded the preview (the iframe unmounted while hidden). → keep it mounted | browser test checks the frame is reused |
| WS6 | `lib/website/studio/themes.ts` | Urban's default announcement "Hot combos every day" would appear on real cafes' sites. → neutral default; the claim stays on the demo | unit test + demo screenshot |
| WS7 | `api/website/route.ts` | The classic builder could overwrite a published Studio site from an old tab. → 409 | browser test |
| WS8 | `lib/website/studio/themes.ts`, `lib/subscription.ts` | Plans listing only classic themes would have unlocked all 6 Studio themes (Starter promises 2). → `studioThemesForPlan` maps by count | unit test + browser test with a 2-theme plan |
| WS9 | `Chrome.tsx` | Footer "Website by CafeOS" link opened the CafeOS site inside the preview frame and took customers away from the cafe's site. → new tab | lint + manual |
| WS10 | `Chrome.tsx`, `SiteContext.tsx`, `SectionsPanel.tsx` | No `aria-current` on the active page link; "featured featured" read by screen readers. → fixed | code review |

### Found during the UI redesign (2026-12-24, all fixed)

Going through every screen for the redesign (`UI_UX_AUDIT.md`, screenshots in `docs/ui/`) on the
local demo database turned up these.

| ID | Severity | Where | Problem → fix | Verified |
|---|---|---|---|---|
| M20 | Medium | `app/(app)/roles/RolesClient.tsx` | **Role permissions couldn't be changed on the web.** The checkboxes in the role dialog were styled `<div>`s with no click handler (`togglePermission` was never called), so ticking a permission did nothing and saving kept the old list. → real checkboxes, grouped by area with plain-language names and descriptions (`PERMISSION_GROUPS` in `lib/permissions.client.ts`), "Select all" per group | browser test on the demo DB: ticking two permissions saved both to the database, unticking removed them; unit test that every permission is listed exactly once |
| M21 | Medium | dashboard, Transactions, bill page, Customers, customer page | Server-rendered dates used the server's time zone, and Vercel runs in UTC. The dashboard greeting and "today" (bills, visits) started at 05:30 IST, the Transactions date filter cut days at the wrong hour, and bill and customer times were 5½ hours off. → all of these use the cafe's time zone (`lib/tenantTime.ts`: `dayRangeInTz`, `tzFormatter`, `startOfDayInTz`) | screenshots with the demo cafe set to America/Chicago |
| L17 | Low | `app/(app)/products/page.tsx` | The dashboard's "Low stock" card links to `/products?lowStock=true`, but the list ignored the parameter and showed everything. → the page passes it to the list | screenshot |
| L18 | Low | `lib/customers.ts`, customer page | A customer's bill count was the length of the 50 most recent bills, so it stopped at 50. → a separate count | screenshot (38 bills) |
| L19 | Low | `app/(app)/settings/billing/BillingClient.tsx` | Plan & billing showed the plan name from a hand-editable copy on the tenant ("FREE" next to "₹999 / MONTHLY"), and unlimited limits drew a full bar that read as "at your limit". → the name comes from the active subscription; unlimited shows "Unlimited" with no bar; 80% turns amber, 100% red with a message | screenshot |
| L20 | Low | `app/(app)/products/ProductsListClient.tsx` | Product search queried the database on every keystroke. → waits for a 300 ms pause | manual |
| L21 | Low | `app/(app)/admin/invoices/[id]/print/page.tsx`, `lib/mail.ts` | The printed platform subscription invoice named the **cafe itself** as the issuer, with an invented address, email and phone and a fake bank account ("BillingApp Inc", account 123456789, IFSC SBIN0001234). Emails fell back to a "BillingApp" sender. → CafeOS is the issuer with the real contact details from `lib/legal/site.ts`; payment instructions point to Plan & billing or support | screenshot |
| L22 | Low | homepage, customer portal | Marketing content that wasn't true: invented testimonials, unverified statistics, a "Launch offer, limited time" banner, FAQ answers promising features that don't exist (e.g. backups), and "Delivery in 10 minutes" / "Your location" in the customer portal. → removed; every claim now matches the product (`UI_DESIGN_SYSTEM.md`, "Content rules") | review of every section |
| L23 | Low | `components/dashboard/SuperAdminDashboard.tsx` | The superadmin overview showed a hardcoded "All systems operational" panel and ran 13 queries one after another. → a "Needs attention" panel built from live data (cafes waiting for approval, past-due subscriptions, overdue invoices); queries run together | screenshot |
| L24 | Low | `lib/marketing/seo.ts` | `NEXT_PUBLIC_SITE_URL` isn't set on Vercel, so production pages declared `http://localhost:3000` as their canonical and Open Graph URL (bad for search indexing), and robots.txt, the sitemap and the approval and sign-up email links pointed to localhost (email is not configured in production yet, so none were sent). → `resolveSiteUrl()` falls back to `VERCEL_PROJECT_PRODUCTION_URL`, then `NEXTAUTH_URL` | unit tests (siteUrl, 3); production pages checked after deploy |
| U13 | UI | `app/customer/**` | Signed-out visitors (and staff) who opened the customer portal saw the shell with "Failed to load." → the customer pages check the session on the server and send them to the customer sign-in (`lib/customer/requireCustomerPage.ts`); a real load failure shows "Try again" | `curl` (redirect to `/customer/auth/login`) and screenshot |
| U14 | UI | product list | On phones the price column left about 140 px for the name ("Cappucci…"). → price under the name on phones, names wrap to two lines | screenshot at 375 px |
| U15 | UI | Reports, superadmin | The payment-method chart labelled slices with raw codes (CARD, CASH, UPI) in an order that didn't match the table; the "New cafes" chart stretched a single bar across the card. → donut sorted like the table with matching colour dots; bar width capped | screenshots |

**Still open:** see `PRODUCTION_READINESS.md` (operational gates) and the "Outstanding" list in
`QA_TEST_REPORT.md`.

## Summary (Checkpoint 1)

| Severity | Count | Theme |
|---|---|---|
| Critical | 3 | Privilege escalation (staff app API); subscription changes that lock paying tenants out |
| High | 10 | Server trusting client money inputs; missing permission checks; broken onboarding; Razorpay billing mismatches; stock correctness |
| Medium | 12 | Webhook robustness, tax rule, session revocation gaps, data exposure, DB constraint gap |
| Low | 9 | Hardening and hygiene |
| UI/UX | 7 | Inputs for Checkpoint 3 |

---

## Critical

### C1 — Any staff member can create owner-level accounts and delete users via the staff-app API
- **Where:** `app/api/mobile/users/route.ts:35-60` (POST), `app/api/mobile/users/[id]/route.ts:5-24` (DELETE)
- **Problem:** Any valid staff bearer token — a Cashier's included — can `POST /api/mobile/users`.
  The new user is created with global `role: 'ADMIN'` (the tenant-owner role, which passes every
  "owner only" check: billing, plan change, website, tables) and any `tenantRoleId` the caller
  sends. `DELETE` removes any user of the tenant, including the owner.
- **Root cause:** no `MANAGE_USERS` check; role hard-coded to `ADMIN` (web creates staff as
  `USER`); `tenantRoleId` not checked against the tenant; no seat limit (`checkFeatureLimit('users')`).
- **Reachability:** any staff user can get a token from `POST /api/mobile/auth/login` with their
  normal password — the staff app was deleted but these routes are live.
- **Fix:** shared `requireMobileStaff(request, permission)` helper; require `MANAGE_USERS`;
  create as `USER`; verify the role belongs to the tenant; enforce the seat limit; refuse
  deleting yourself or the last owner; bump `sessionsValidAfter` on delete.
- **Reproduced:** No (code-confirmed).

### C2 — "Upgrade plan" logs the owner out, locks the account, and leaves the old Razorpay subscription charging
- **Where:** `lib/actions/proration.ts:93-150`, called from Settings → Billing
  (`app/(app)/settings/billing/BillingClient.tsx:129-160`) whenever the tenant already has a subscription.
- **Problem:** `changeSubscriptionPlan` cancels the `ACTIVE` subscription and creates the new one
  with status `'PENDING'` whenever the prorated amount is > 0. `getActiveSubscription` only
  accepts `ACTIVE | TRIAL | PAST_DUE`, so within ~30 s the `jwt` callback invalidates every
  session of the tenant and login is refused ("no active subscription"). There is no payment
  step — a `PENDING` invoice is created with no way to pay it — and the old Razorpay subscription
  is never cancelled, so the old plan keeps charging.
- **Fix (needs a business decision):** paid upgrades go through `createCheckoutSession`; the old
  subscription is ended only when the new one activates (webhook); cancel the old Razorpay
  subscription at that point. Zero-amount changes (downgrades) can stay immediate.
- **Reproduced:** No (code-confirmed; the UI path reaches it).

### C3 — Dunning cron moves trial tenants to PAST_DUE then UNPAID within ~6 days
- **Where:** `app/api/cron/dunning/route.ts:16-86`; invoices created by `lib/actions/tenants.ts:131-139, 192-205` and `lib/actions/proration.ts:139-148`.
- **Problem:** the cron treats every `PENDING` invoice as a failed payment. It ignores
  `dueDate` (never set by any creator) and never attempts a payment. A superadmin-created tenant
  on a paid plan with a trial gets status `TRIAL` **and** an immediate `PENDING` invoice: run 1
  → invoice FAILED, subscription overwritten to `PAST_DUE`, "Payment Failed" email; run 3 (day 6)
  → `UNPAID` → the tenant can no longer log in, mid-trial. Once the daily scheduler from runbook
  §4 is configured this happens to every such tenant.
- **Fix:** set `dueDate` on invoices (trial end / period start); dunning only acts on invoices
  past `dueDate`, never downgrades a `TRIAL` subscription, and is documented as "count overdue
  invoices", not "retry payments" (Razorpay retries Razorpay subscriptions itself).
- **Reproduced:** No (code-confirmed).

## High

### H1 — POS server trusts the browser's tax amount and an unbounded bill discount
- **Where:** `lib/services/transactions.ts:306-307, 345-346, 359-362`
- **Problem:** `taxAmount` is stored as sent — any value, including negative, which lowers
  `netAmount`. The bill discount % has no bounds (e.g. 100 = free) and no permission, while a
  per-item price change needs `OVERRIDE_PRICE`. Anyone with `CREATE_BILL` can under-charge with a
  crafted request.
- **Fix:** compute tax server-side from the catalog (`gstRate`/`gstInclusive`), exactly as invoice
  edit already does (`transactions.ts:1081`); clamp discount to 0–100 (decide whether a discount
  above a threshold needs a permission).
- **Reproduced:** No (code-confirmed).

### H2 — Client-supplied `productType` decides stock deduction and which price is checked
- **Where:** `lib/services/transactions.ts:188, 232, 553` (also hold `647` and edit `997`)
- **Problem:** the catalog `productType` is never read. Sending `"SERVICE"` or `"COMBO"` for an
  inventory-managed product skips the stock decrement; sending `"SIMPLE"` for a variant product
  prices it at the parent product's `salePrice` instead of the variant's — without `OVERRIDE_PRICE`.
- **Fix:** select `productType` from the catalog and ignore the client's value.
- **Reproduced:** No (code-confirmed).

### H3 — Staff-app API: missing permission checks on products, shop settings, employees, customers
- **Where:** `app/api/mobile/products/route.ts:61`, `products/[id]/route.ts:5,56`,
  `shop/route.ts:33`, `employees/route.ts:38`, `employees/[id]/route.ts:6,47`, `customers/[id]/route.ts:41`
- **Problem:** any staff token can create/re-price/delete products, change shop settings
  (including the **UPI id printed on receipts** — a payment-diversion risk), manage employees and
  delete customers. Roles/discounts/inventory-bulk routes in the same folder do check.
- **Fix:** the helper from C1, with `CREATE_PRODUCT` / `EDIT_PRODUCT` / `DELETE_PRODUCT` /
  `MANAGE_USERS` as appropriate; product create also needs `checkFeatureLimit('products')`.
- **Reproduced:** No (code-confirmed).

### H4 — Staff-app tokens keep working after the tenant is suspended or the subscription lapses
- **Where:** `lib/auth/mobile.ts:40-73`
- **Problem:** tenant `ACTIVE` and subscription are checked at login only. A suspended or lapsed
  tenant keeps full API access (billing, catalog) for the token's 30-day life. The web path
  re-checks both on every request.
- **Fix:** run the same cached `loadSessionState` check the web uses.
- **Reproduced:** No (code-confirmed).

### H5 — Web: product server actions and Bulk Inventory have no permission checks
- **Where:** `lib/actions/products.ts:161, 267, 370`; `app/api/inventory/bulk/route.ts:8-12`
- **Problem:** server actions are network-callable. Any logged-in staff member can create, edit
  (prices, stock) or delete products, and rewrite sale/purchase price and stock in bulk. The
  pages hide the buttons; the server doesn't enforce it.
- **Fix:** `requirePermission('CREATE_PRODUCT' | 'EDIT_PRODUCT' | 'DELETE_PRODUCT')`; `EDIT_PRODUCT`
  on inventory bulk (the mobile twin already requires it).
- **Reproduced:** No (code-confirmed).

### H6 — Self-serve signups can never log in
- **Where:** `app/api/register/route.ts` (creates tenant `PENDING`, no subscription);
  `lib/actions/tenants.ts:317-341` (approval only flips status); `lib/auth/nextauth.ts:183`.
- **Problem:** after the superadmin approves, the owner's login fails with "Your trial has
  ended…" because no `TenantSubscription` exists — and subscribing requires being logged in. No
  superadmin UI creates a subscription for an existing tenant.
- **Fix (needs a decision):** create the entry plan's trial subscription at approval (or at
  signup), mirroring `createTenant`.
- **Reproduced:** No (code-confirmed).

### H7 — Subscription coupon discounts are shown but never charged as discounted
- **Where:** `lib/actions/subscription.ts:48-69` (discount computed), `110-121` (Razorpay
  subscription created on the full-price plan; coupon only in `notes`).
- **Problem:** the tenant is told the discounted price and Razorpay charges the full plan price;
  the webhook then records an invoice with the coupon discount, so our books disagree with what
  was actually charged.
- **Fix (needs a decision):** map coupons to Razorpay Offers (dashboard + `offer_id`) or stop
  accepting coupons on Razorpay checkout until that exists.
- **Reproduced:** No (code-confirmed).

### H8 — Renewal invoices read the amount from the wrong Razorpay object
- **Where:** `app/api/webhooks/razorpay/route.ts:93-94`
- **Problem:** amount and order id come from `subscription.entity.amount` / `.order_id`. As far
  as I know, Razorpay's subscription entity has neither (the charge lives in
  `payment.entity.amount` / `.order_id`), which would make every live renewal invoice `NaN` and
  weaken dedupe.
- **Fix:** use the payment entity, falling back to the plan amount.
- **Reproduced:** No. **Needs verification** with a Razorpay test-mode webhook (Razorpay has
  never been exercised with real keys — REPORTS.md 10-28).

### H9 — Online orders for variant products deduct the wrong stock on completion
- **Where:** `lib/orders/createCustomerOrder.ts:131-146` (variant validated, `variantId` not
  stored); `app/api/tenant/orders/[id]/route.ts:171-193` and
  `app/api/mobile/merchant/orders/[id]/route.ts:151-157` (decrement the parent product).
- **Problem:** `OrderRequestItem` has no `variantId`. Completing an order decrements the parent
  product's stock. For an inventory-managed variant product (parent stock usually 0) the order
  can never be completed (409 "Insufficient stock"); otherwise the wrong row is drained and the
  variant's stock never moves.
- **Fix:** additive nullable column `OrderRequestItem.variantId` (migration — needs approval) and
  variant-aware decrement in both completion paths (one shared function).
- **Reproduced:** No (code-confirmed).

### H10 — Saving a product recreates its variants/batches/serials and overwrites stock
- **Where:** `lib/actions/products.ts:289, 307-339`
- **Problem:** every save deletes and re-creates variants, batches and serials (new ids) and sets
  `stock` to the value the form loaded. Effects: held bills and same-day invoice edits that
  reference the old variant id fail with "Variant not found"; edit credits to a deleted variant
  silently vanish; sales made while the form was open are wiped from stock.
- **Fix:** upsert child rows by id; don't write stock from the edit form (or guard it with
  optimistic concurrency).
- **Reproduced:** No (code-confirmed).

## Medium

| ID | Where | Problem → fix | Reproduced |
|---|---|---|---|
| M1 | `app/api/webhooks/razorpay/route.ts:232`, invoice dedupe | Events applied in arrival order with no staleness guard (a late `subscription.charged` can re-activate a cancelled subscription); invoice dedupe is check-then-insert with no unique index, so two concurrent redeliveries can both insert. → compare event `created_at`; partial unique index on `Invoice(razorpayPaymentId)` (migration) | No |
| M2 | `lib/services/transactions.ts:1219-1272` | Invoice edit sends COMBO/SERVICE lines to the base-product stock branch (sale never touched it): raising quantity fails 409, lowering adds phantom stock; edits also drop the `comboComponents` snapshot. → reuse the sale's routing; carry the snapshot | No |
| M3 | `app/(app)/billing/CafeBillingClient.tsx:161-175`, `transactions.ts:1081` | Cafe POS charges GST on the pre-discount line total when a bill discount applies; online orders tax the discounted value. Same basket, two tax amounts. → tax the discounted value everywhere (part of H1; changes totals — confirm the rule) | No |
| M4 | `prisma/migrations/0_baseline_current_schema` vs `migrations_archive/20260708190000_add_stock_check_constraints` | `CHECK (stock >= 0)` on Product/ProductVariant/ProductBatch is missing from the re-baselined history. Existing DBs keep it; any DB built from migrations (staging, new prod, CI) has no constraint, and Prisma's drift check can't see CHECKs. → idempotent migration (`NOT VALID` + `VALIDATE`) — needs approval | No |
| M5 | `lib/auth/nextauth.ts:237` | Customer web sessions are never re-validated: password reset, "log out all devices" and account changes don't end them for 30 days. → check `CustomerAccount.tokenVersion` (cached) | No |
| M6 | `app/api/tenant/orders/[id]/route.ts:300-320` | Any staff member can delete any order, including COMPLETED ones (the invoice survives, the order history doesn't). → allow delete only for PENDING/REJECTED/CANCELLED; owner/permission gate | No |
| M7 | `middleware.ts:64-96`, `app/(app)/layout.tsx:16-20` | A logged-in *customer* passes the staff middleware and sees the staff app shell (data is empty because `tenantId` is ""). → redirect `CUSTOMER` to `/customer` in middleware and layout | No |
| M8 | `app/(app)/layout.tsx:25` | The full tenant row (Aadhaar document URL, GSTIN, subscription fields) is serialized to every staff member's browser via Sidebar/SessionSync. → select only display fields | No |
| M9 | `billing-web/README.md:16,156,226-241` | Plaintext login credentials committed (open since 2026-10-26). → remove; rotate any that are real | No |
| M10 | `app/api/inventory/bulk/route.ts:43-48` | `parseFloat` of a blank field writes `NaN` into price/stock. → validate, reject non-finite. (Whether Prisma rejects NaN first is unverified) | No — **Needs verification** |
| M11 | `lib/orders/createCustomerOrder.ts:116`, `app/api/tenant/orders/[id]/route.ts:172` | One query per cart line (up to 200 sequential round trips, ~72 ms each cross-region) on public checkout and on completion. → one `findMany` per request | No |
| M12 | `lib/actions/*` (older actions) | Actions that `throw` have their message replaced by a digest in production, so users see a generic error (open since 2026-10-28). → migrate to `ActionResult` | No |

## Low

| ID | Where | Problem |
|---|---|---|
| L1 | `lib/cronAuth.ts:15`, `lib/razorpay.ts:135` | Secret and signature compared with `===` (not constant-time); `?secret=` puts the cron secret into access logs |
| L2 | `lib/auth/nextauth.ts` staff `authorize`, `app/api/mobile/auth/login/route.ts` | Staff email lookup is case-sensitive; superadmin-created owners keep the typed case |
| L3 | `app/api/cron/retention/route.ts` | `RETENTION_*_DAYS=0` deletes every visit / read notification; a non-number → NaN cutoff error |
| L4 | `lib/actions/tenants.ts:150-210` | Coupon cap checked then incremented separately (race can exceed `maxRedemptions`) |
| L5 | `lib/actions/products.ts:350-359` | Combo `componentId` not checked to be the same tenant's product |
| L6 | `lib/orders/createCustomerOrder.ts` | Guest phone not normalized like the POS → duplicate CRM customers |
| L7 | `lib/actions/subscription.ts:39-45` | Inactive plans can still be checked out |
| L8 | `middleware.ts` | Next 16 deprecates `middleware` → `proxy` (build warning) |
| L9 | lint | 446 errors; real-impact subset: components declared during render in `components/website/engine/NavbarShell.tsx:110-124` (remount every render), 14× setState-in-effect, 26× `<img>` |

## Still open from earlier reports (not re-counted)
Money as `Float`; per-instance rate limiter and public cache; no server-side `statement_timeout`
through the pooler; tenant-wide aggregates scale with history; Flutter app changes uncompiled.

## UI/UX findings (input for Checkpoint 3)

| ID | Finding |
|---|---|
| U1 | 15 screens use the browser's native `confirm()` instead of an in-app dialog |
| U2 | Both POS screens have no `md:` breakpoints — tablet (the most common POS device) falls between the phone and desktop layouts |
| U3 | Only 3 `loading.tsx` boundaries; skeletons in 10 files; most lists have no skeleton |
| U4 | Sidebar shows Bulk Inventory, Base Units and Barcodes regardless of permission |
| U5 | No type system — `body` is Arial; headings/sizes vary per page |
| U6 | 26 raw `<img>` (no `next/image`); storefront shop page measured 642 KB for 300 items |
| U7 | Production users see generic errors from older server actions (M12) |

## What was checked and held up

Idempotent POS checkout and order placement; compare-and-set order transitions and kitchen
ticket advance; invoice-edit optimistic concurrency; held-bill resume atomicity; loyalty
redemption race guard; webhook signature verification (HMAC on raw body, missing secret
rejected, simulation refused in production); upload validation (magic bytes, size, staff-only,
rate limit); CSV export (permission-gated, formula-injection safe); customer API ownership
scoping; superadmin gating on tenant/plan/coupon APIs; production env validation; health
endpoint; security headers; tenant timezone handling.

---

## Production readiness — items the runbook marks NOT VERIFIED (see PRODUCTION_READINESS.md)

| Runbook § | Item | Status |
|---|---|---|
| §1 | Capacity of the production topology (in-region load test on staging) | Not done |
| §3.1 | Baseline step on the production database | Done on the `.env` database (dev, 2026-10-28; re-checked read-only 2026-12-23). Unknown for any other production database |
| §4 | Scheduler for the 3 cron jobs (no `vercel.json` in repo) | Not configured. C3 is fixed, so dunning is now safe to schedule; `CRON_SECRET` is not in `.env` |
| §5 | Neon PITR window, who can restore, restore drill, off-platform `pg_dump` | Not done |
| §6 | Log drain + alerts | Not configured |
| — | CI pipeline (none in repo), `.gitattributes` / line-ending policy (runbook §3.5) | Not done |

**Verdict (updated after Checkpoints 2–6): still not production-ready.** The Critical and High
code defects are fixed and verified locally (H13 is open by design decision), but the
operational gates (staging load test, backups/PITR drill, cron scheduler, monitoring,
credential rotation, missing production env vars) are unmet. Details and owners:
`PRODUCTION_READINESS.md`.

---

## Prioritized plan

**Checkpoint 2 — Group A: code-only, no schema change, no business-rule change** (can start on approval)
C1, H3, H4 (one shared staff-app auth helper) · H5, M6, M7, M8 · H2 · M2 · M5 · M10 · L1, L2, L5, L7.

**Group B: needs your decision on the business rule first**
- C2 — paid upgrades through Razorpay checkout; end the old plan on activation.
- C3 — dunning acts only on overdue invoices; never touches TRIAL.
- H6 — what new self-serve tenants get on approval (entry-plan trial? length?).
- H7 — Razorpay Offers vs. disabling coupons on Razorpay checkout.
- H1 + M3 — server-computed GST on the discounted value (changes some bill totals); discount cap / permission.
- H10 — upsert variants; stop writing stock from the product form.

**Group C: additive migrations — need approval, then staging first**
H9 (`OrderRequestItem.variantId`), M4 (stock CHECK constraints), M1 (partial unique index on
`Invoice.razorpayPaymentId`).

**Group D: needs access I don't have**
H8 (Razorpay test-mode webhook), every runbook NOT VERIFIED item, production baseline.

Then Checkpoint 3 (UI/UX), 4 (performance: M11, image optimization, dashboard queries),
5 (QA: unit tests for `transactions.ts`, concurrency suite on a test DB), 6 (docs + readiness).
