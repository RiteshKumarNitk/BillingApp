# Changelog — billing-web (CafeOS)

Newest first. IDs refer to `BUG_REPORT.md`. Dates are when the change was made; "deployed" means
merged to `main`, which Vercel deploys to production automatically.

## 2026-12-25 — Cafe onboarding

No migration and no payments. Details: `ONBOARDING.md`.

### Added
- **Application review** on `/tenants/[id]` for a cafe waiting for approval: details, GSTIN check
  (format and check digit), possible duplicates, call and WhatsApp, **Approve** and **Reject** with a
  reason (`lib/actions/onboarding.ts`; audit `TENANT_APPROVED` / `TENANT_REJECTED`). New
  status `REJECTED`, with a filter on the cafe list.
- **Login messages:** after the password is checked, a pending cafe hears "being reviewed", a
  rejected one gets the reason, a paused one is told so (web and app login).
- **Set-password links** (no table: signed tokens, single use, 7 days for invites and 24 hours for
  resets): new owners added by the superadmin, staff invites on the Team page (now the default),
  a **Password link** button for staff and, for the superadmin, for cafe owners. New pages
  `/auth/set-password` and `/auth/forgot-password` ("Forgot password?" no longer opens an email).
- **Setup checklist** on the owner dashboard, and **Platform → New cafe setup** (`/admin/onboarding`)
  for following up with new cafes.
- **Menu import** (`/products/import`): CSV or Excel upload, a starter cafe menu, an editable
  checked preview; duplicates skipped.
- **Bill details** in Settings: UPI ID and bill footer (saved on the shop, as the app already did).
- **First-bill guide** on the cafe billing screen, and a **trial-ending bar** for owners (7 days).
- Emails `TenantApproved`, `TenantRejected`, `PasswordLink`, sent only when SMTP is set up;
  until then the screens show the link or a WhatsApp message.

### Changed
- **Cafe only:** sign-up, the superadmin's Add page and Settings no longer offer a business type;
  new businesses are `CAFE`, and approving a cafe with no type sets `CAFE`. Existing businesses
  keep their type.
- **Sign-up** needs a mobile number (Indian, stored as `+91XXXXXXXXXX`) and checks a GSTIN when
  one is given; the success screen explains the review.
- **Add a cafe** returns its result instead of throwing (the superadmin now sees the real message),
  and by default sends the owner a link instead of emailing a typed password.
- The status toggle is hidden for a cafe waiting for approval (Approve / Reject instead).

### Fixed
- **L31:** the superadmin's Add a cafe page lists the real plans from the database (it had three
  names and prices written in, so adding a cafe failed when the plans were named differently).
- **L30:** a second sign-up with an already-registered mobile number failed with "Internal server
  error"; it now says the number is registered. The superadmin's Add page checks every stored format.

## 2026-12-25 — Discover reports screen for the superadmin

No migration. Details: `DISCOVER.md`, "Moderation".

### Added
- **Platform → Discover reports** (`/admin/discover-reports`, superadmin only):
  - Waiting, Removed and History tabs, filters for posts and reviews.
  - Keep, Remove, Restore and Delete permanently, each with an optional note, recorded in the
    audit log (`DISCOVER_REPORT_KEPT`, `_REMOVED`, `_RESTORED`, `_DELETED`).
  - Reporters are never shown, only whether a report came from a customer or the cafe.
- **Superadmin dashboard:** "Needs attention" counts the reports waiting, and how many are hidden.

### Changed
- **Owner API** (`PATCH /api/mobile/discover/owner/posts/:id`): the error for showing a post
  removed by CafeOS now says so; a post still waiting says "CafeOS support will check it".
- **Owner app** (next app build): a removed post shows "Removed by CafeOS" instead of "Hidden after
  reports".

## 2026-12-25 — Legal pages cover Discover

Website text only; no code paths or data change. "Last updated" on the three pages is now
25 December 2026 (`LEGAL_DISCOVER_UPDATED` in `lib/legal/site.ts`; `LegalPage` takes an optional
`lastUpdated`). The other legal pages keep their date.

- **Privacy policy:** what Discover collects (cafes' posts; customers' likes, saves, reviews and
  reports), a new section "Discover: what others can see" (reviews show first name and last
  initial, never email or phone; saves are private; reporters are never shown; the feed is not
  personalised), the photo-and-video picker for cafe owners, and how long Discover data is kept.
- **Terms:** new section 7 "Discover: posts and reviews" (rules for cafe posts and customer reviews,
  the built-in music and post limits, reports and removal), plus "no fake reviews, likes or reports"
  under Acceptable use.
- **Delete your account:** deleting a customer account also deletes their Discover likes, saves,
  reviews and reports (this already happened through the database; the page now says so). Hidden
  cafes are kept only on the phone. Closing a cafe deletes its Discover posts.

## 2026-12-25 — Discover: cafe reels in the customer app (deployed 2026-12-25)

Details: `DISCOVER.md`. One additive migration (`20261225100000_discover`), applied to
production on 2026-12-25 after the code was merged (the live Discover feed answered before and
after as expected; nothing else uses the new tables). No change to billing, POS, orders, menu management, Website Studio, permissions or
existing APIs: Discover has its own routes under `/api/mobile/discover` and its own tables. The one
exception is a separate bug fix found while recording the videos (L29, daily charts), in its own
commit.

### Added
- **Customer app, new Discover tab:**
  - Full-screen reels of cafes' photos and videos, with background music.
  - Like (or double-tap), save, share, report, and hide a cafe's posts.
  - Cafe profile with ratings and reviews (one per customer, editable).
  - View menu, and Order now through the existing cart and checkout.
- **Cafe owners, in the same app** (Discover → shop icon, owner login):
  - Post up to 10 photos or a 90-second video, with a caption, one of six built-in tracks and a
    featured menu item.
  - Edit, hide and delete posts; see reviews and report one.
- **Backend:** 16 routes. Uploads go straight from the phone to Cloudinary on a signed ticket, and
  the server checks every file before saving. Three reports hide a post or review. Rate limits
  and a cap of 20 posts per cafe per day.
- **Website side:** none. The music files are served from `/discover/music/`, now a public path.
- **Testing tools:** `scripts/qa/cloudinary-standin.cjs`, a local stand-in for Cloudinary, so the
  Discover tests and the promo-video demo posts never upload to the real account.

### Fixed
- **L29, dashboard and report charts:** "7 days" showed 8 bars, the first a nearly empty partial
  day that looked like a sales crash. Daily charts now cover exactly N days in the cafe's time zone.
  The pure date helpers moved to `lib/zonedTime.ts` (still exported by `lib/tenantTime.ts`, so no
  import changed) so they can be unit-tested.

### Changed
- **Owner Discover screen:** the Likes card now says "in total"; "on posts below" was cut off on
  phones.
- **Promo videos** (`marketing/promo-videos`): re-captured on the redesigned web app, with Website
  Studio in place of the old website builder and new Discover scenes. Don't post them before
  Discover is live.

## 2026-12-24 — Session timeout, log out everywhere, safer cafe delete (deployed 2026-12-24)

Fixes for findings from the production end-to-end run. No database migration.

### Security
- **M22:** a staff web session now ends after **24 hours without use**. Open tabs keep it alive
  (a session check every 10 minutes and when the tab comes back into view), so someone working
  all day is not signed out. Customer sessions are unchanged (30 days).
  After this deploy, staff who haven't used the app for over a day sign in once more.
- **M22:** new **Log out of all devices** in the account menu (with a confirmation). It signs the
  user out on every browser and the staff app within about 30 seconds, and writes an audit-log
  entry.

### Fixed
- **L26:** deleting a cafe that has sales is refused with a clear reason ("… has 1,232 bills.
  Sales records have to be kept for GST … Deactivate it instead.") instead of "Please try again".
  Cafes without sales now delete cleanly.
- **L27:** the cafe website's cart button reads "Open cart, 1 item" (was "1 items") for screen readers.

## 2026-12-24 — Website Studio: themes, live editor, draft and publish (deployed 2026-12-24)

Details: `WEBSITE_STUDIO_DOCUMENTATION.md`, `THEME_ARCHITECTURE.md`,
`UI_UX_REDESIGN_REPORT.md`, `THEME_TEST_REPORT.md`, `DATABASE_CHANGELOG.md`. One additive
migration (`20261224100000_website_studio_drafts`), applied to production before the merge. No change to
POS calculations, transactions, orders, payments, authentication or permissions.

### Added
- **Website Studio** (`/website-studio`, owner only), replacing "Website builder" in the sidebar.
  - 9 tabs: overview, themes, brand, pages & sections, content, menu, offers, settings, preview &
    publish.
  - Live preview at desktop, tablet and phone widths.
  - Save draft (Ctrl+S), private draft preview, publish with checks and confirmation, discard,
    one-step "Restore previous version".
  - Optimistic locking: refuses a save if the draft changed in another tab.
- **Six themes**, each with its own hero, header, menu cards, type and ornaments: Royal Dining,
  Cozy Cafe, Urban Fast Food, Fresh Organic, Indian Heritage, Modern Minimal. All share one
  renderer (`components/website/studio`) and one validated config (`lib/website/studio`).
- **Guided setup:** 7 resumable steps for a cafe's first website.
- **Public theme showcase** (`/website-themes`), six demo restaurant sites
  (`/website-themes/<id>`, including Urban Crust Cafe) and a demo customizer
  (`/website-themes/<id>/customize`). Demo cart, forms and editor never write anything.
- **Superadmin theme catalog** (`/admin/themes`): usage counts, plans per theme, switch a theme on
  or off. The plan editor has separate Studio and classic theme groups.
- **Database:** `WebsiteDraft` and `WebsiteThemeSetting` tables; `Website.publishedAt`,
  `previousPublished` and `themeVersion` columns.
- **Assets:** 80 theme photos (`public/themes/media`, Unsplash) and 12 theme screenshots
  (`public/themes/shots`).
- **Tests:** 13 unit tests (`tests/unit/websiteStudio.test.ts`) and a `.ts` import resolver for
  the test runner (`tests/ts-resolve.mjs`).

### Changed
- Public cafe pages (home, menu, About, Contact) render the Studio site when one is published.
  Cart, checkout, order confirmation and order tracking take the cafe's full theme. Classic sites
  render as before.
- `/website-builder` redirects to Website Studio once a cafe has published a Studio site, and is
  retitled "Classic website builder" otherwise.
- `POST /api/website` (classic builder save) returns 409 for a cafe whose live site is a Studio
  site.
- Plan theme limits: `studioThemesForPlan` maps plans that list only classic themes to the same
  number of Studio themes; `classicThemeAllowlist` keeps the classic check to classic ids.
- `npm test` loads `tests/ts-resolve.mjs` so tests can import app modules without extensions.

### Fixed (found while testing this branch; never live)
- Ghost hero buttons unreadable in 4 themes; header Order button not hiding on phones; restaurant
  names cut off in phone headers; 2–19 px sideways scroll at 375 px on three themes (contact
  cards); tablet/phone preview reloading on every Edit → Preview switch; blurry Cozy Cafe photos;
  a theme default announcement that made a promotional claim on real sites; footer credit link
  opening inside the preview; duplicate "featured" read by screen readers; missing
  `aria-current` on the active page link.

## 2026-12-24 — Premium UI redesign and design system (on `main`)

Details: `UI_UX_AUDIT.md` (what changed per screen), `UI_DESIGN_SYSTEM.md` (the rules),
`docs/ui/` (before and after screenshots). No database schema change; no change to POS
calculations, transactions, authentication, permissions or subscription logic.

### Added
- Design tokens in `app/globals.css`: CafeOS coral (`primary-*`, AA-contrast action colour), warm
  neutrals replacing Tailwind's gray, Inter + Fraunces, shadow levels, focus ring, reduced motion.
- Shared components in `components/ui`: Button, Card, PageHeader, StatCard, Badge/StatusBadge,
  EmptyState, Skeleton, Pagination, Logo. Helpers in `lib/ui` (format, status, chart theme,
  navigation, cn).
- Plain-language permission names and groups (`PERMISSION_GROUPS`, `permissionLabel` in
  `lib/permissions.client.ts`) with a unit test.
- `lib/customer/requireCustomerPage.ts`: server-side sign-in check for the customer portal pages.
- `lib/tenantTime.ts`: `dayKeyInTz`, `dayRangeInTz`, `tzFormatter`.
- `lib/marketing/plans.ts`: website prices read from the live plan table (home page and pricing).
- CafeOS app icon (`app/icon.svg`, `app/apple-icon.png`) and product screenshots in `public/showcase/`.

### Changed
- App shell: grouped, permission-aware sidebar with a remembered icon-rail mode; top bar with
  breadcrumbs, "New bill" and the user menu.
- Redesigned: marketing site (home, features, pricing, about, contact, FAQ), sign-in and sign-up,
  owner dashboard, POS (display only), orders, kitchen, products, transactions, customers and the
  customer page, reports, roles & access, plan & billing usage, superadmin overview and tenants,
  bill page, customer portal theme and header.
- Platform subscription invoices name CafeOS as the issuer with the real contact details; emails
  default to a "CafeOS Support" sender.

### Removed
- Invented testimonials, unverified statistics, the "Launch offer, limited time" strip, wrong FAQ
  claims, and "Delivery in 10 minutes" / "Your location" in the customer portal (L22).
- Unused landing components (WhyChoose, FeatureFlow, DashboardShowcase, Industries, Benefits,
  Testimonials) and the old `favicon.ico`.

### Fixed
- Role permissions couldn't be changed on the web: the picker's checkboxes did nothing (M20).
- Dates on the dashboard, transactions, bill page and customer pages used the server's UTC time
  instead of the cafe's time zone (M21).
- Dashboard "Low stock" link ignored by the product list (L17); customer bill count capped at 50
  (L18); plan name and unlimited limits on Plan & billing (L19); a database query per keystroke in
  product search (L20); fake issuer and bank details on platform invoices (L21); hardcoded
  "All systems operational" on the superadmin overview (L23).
- Customer portal showed "Failed to load." to signed-out visitors (U13); product names cut off on
  phones (U14); raw payment codes and a stretched bar in charts (U15).
- Production pages declared `http://localhost:3000` as their canonical and Open Graph URL, and the
  sitemap, robots.txt and approval-email links used it too, because `NEXT_PUBLIC_SITE_URL` isn't set
  on Vercel. `SITE_URL` now falls back to Vercel's production domain, then `NEXTAUTH_URL` (L24).

## 2026-12-24 — Promo videos; fixes found while recording them (on `main`)

### Added
- `marketing/promo-videos/`: the pipeline, specs, screens and docs that produce the five CafeOS
  promo videos (customer and owner, 16:9 and 9:16, and a full platform introduction). See its
  README. Rendered videos are not in git (`out/` is ignored).

### Fixed
- Low stock is judged the same way everywhere: only stock-tracked products, products with sizes by
  their lowest size; always-available, auto-refill, services and combos are never "low" (M17).
- Customer app: checkout no longer crashes in the web build (M18); always-available items are no
  longer "Out of stock" (M19); Profile loads after an app restart (L13); rupee amounts use Indian
  grouping (L14); no more "Table Table 5" (L15); the confirmation says "Total" and "You pay at the
  cafe." (L16).
- Public shop: category tabs stay under the search bar on phones, tapping a category scrolls to it,
  the active tab follows the page (U11).
- Dashboard: large figures no longer clip in the stat cards (U12).

## 2026-12-23 — Office contact details and address (on `main`)

### Changed
- Published contact details switched to the office the owner chose (InnovateX Technology, Jaipur):
  info@innovatex-technology.com, +91 96643 61738, address 18-19-A Pawan General Store, Kartarpura Rd,
  Jaipur, Rajasthan 302006. sales@innovatex-technology.com is shown on the contact page only. The
  personal email and phone were removed from the site and the app. The operator and Grievance
  Officer stay Ritesh Kumar, to match the Google Play developer account.
- Terms: disputes go to the courts at Jaipur (was "the competent courts in India").
- With the address set, `missingLegalDetails()` is empty and the `startup.legal_details_missing`
  warning no longer fires.

## 2026-12-23 — Contact details and app icon (on `main`)

### Changed
- Business contact details are now constants in `lib/legal/site.ts` instead of env settings (the
  owner's choice): Ritesh Kumar, riteshkumar.nitk21@gmail.com, +91 89468 87702, also Grievance
  Officer. The address is still empty. The footer shows email and phone; it can now read the same
  constants as the server pages without a server/browser mismatch. The env lines were removed from
  `.env.example`.

### Added
- App icon for the CafeOS app: white coffee cup on the coral gradient (same mark as the splash
  screen). Android legacy icons, Android 8+ adaptive icon with a themed (monochrome) layer, all iOS
  sizes (opaque), web icons, and a 512 px Play Store icon. Generated by
  `cafeos-app/branding/generate-icons.cjs` from one vector design. Checked with `aapt2` compile + link.
- App: Settings → Help & Support (email and call); Android `<queries>` for https, mailto and tel links.
- Web build manifest colours match the app (was Flutter blue).

## 2026-12-23 — Google Play and Razorpay readiness (on `main`)

### Added
- **Customer account deletion** (Google Play requires it for apps with sign-up): `DELETE
  /api/mobile/customer/profile` (app) and `DELETE /api/customer/profile` (website), both through
  `lib/customerAccountDeletion.ts`. The password is checked again (wrong password = 400, so the
  app doesn't sign out; 5 tries per 15 minutes). Deletes the account, saved addresses, favourite
  cafes and notifications; orders and each cafe's own customer record stay with the cafe, unlinked.
  Open web sessions end at once. Website: "Delete account" on My Profile. App: Settings → Delete
  account.
- **Policy pages:** new `/refund-policy`, `/shipping-policy` and `/delete-account`; `/privacy`,
  `/terms` and `/cookie-policy` rewritten to match what the code does (app permissions, third-party
  providers, retention periods, Indian law: DPDP Act, grievance officer). Shared layout
  `components/legal/LegalPage.tsx` with a fixed "Last updated" date (it used to show today's date
  on every visit).
- **Business details from env** (`lib/legal/site.ts`): `LEGAL_ENTITY_NAME`, `SUPPORT_EMAIL`,
  `SUPPORT_PHONE`, `BUSINESS_ADDRESS`, `GRIEVANCE_OFFICER_NAME`, `LEGAL_JURISDICTION_CITY`. Shown on
  the policy and contact pages; nothing is shown for an unset value. Production start-up logs
  `startup.legal_details_missing` until they are set.
- Contact page shows the contact details next to the form; both sign-up pages say that signing up
  means accepting the terms and privacy policy, with links.
- App: Privacy Policy and Terms of Service links in Settings and on the sign-up screen.
- App: release signing from `android/key.properties`, app name "CafeOS" on Android and iOS, and
  `cafeos-app/docs/RELEASE.md` with the Play Console answers (Data safety, permissions, URLs).
  Taken from branch `ci-cron-and-release-basics`.
- Regression checks: account deletion (5) and public policy pages (2).

### Removed
- Footer social icons that linked to `#`.

## 2026-12-23 — Audit round 2 (branch `audit/production-readiness-2026-12`, merged to `main`)

### Fixed
- **H12 — "Mark Paid" now restores access.** Recording a payment received outside Razorpay
  reactivates the subscription for one plan period (from today if it had lapsed, after the trial
  if paid during one). It never revives a CANCELLED/EXPIRED subscription or displaces a newer live
  one. A second click is refused, the change is audit-logged, and the superadmin sees the new end
  date. `markInvoiceAsPaid` now returns `ActionResult` (callers use `unwrapAction`); its unused
  `paymentMethod` parameter was removed.
- Plan-change dialog: unescaped apostrophe (lint).

### Added
- `lib/billing/periods.ts`: pure subscription date rules (`addPlanInterval`, `addDays`,
  `periodAfterManualPayment`), re-exported from `subscriptionLifecycle.ts`.
- Unit tests `tests/unit/periods.test.ts` (6); regression checks for H12 (3).

### Docs
- New: `QA_TEST_REPORT.md`, `PERFORMANCE_REPORT.md`, `UI_UX_AUDIT.md`, `PRODUCTION_READINESS.md`,
  this changelog.
- `BUG_REPORT.md`: H12, open items H13/D1/D2, results of a read-only check of the `.env` database.

## 2026-12-23 — Audit Checkpoints 2–3 (deployed: commits `93af065`, `0436a20`)

### ⚠ Breaking / behaviour changes — read before deploying
- **Migrations must run before this code.** `20261223100000_order_item_variant` adds
  `OrderRequestItem.variantId`; without it, placing online orders fails. Also
  `20261223100100_stock_nonnegative_checks` and `20261223100200_fk_lookup_indexes` (runbook §3.2,
  §3.6).
- **Cron authentication is header-only.** `?secret=` in the URL is no longer accepted; send
  `Authorization: Bearer $CRON_SECRET` (L1).
- **Staff app `POST /api/mobile/users`** creates staff (`USER`) only, needs `MANAGE_USERS`, checks
  the role belongs to the tenant and the plan's seat limit (C1, H3).
- **GST is charged on the discounted amount**, computed on the server; bill discount limited to
  0–100 % (H1, M3). Some bill totals change.
- **Partial coupons are refused for Razorpay checkout** with an explanation; 100 % coupons
  activate the plan at once (H7).
- **Paid plan changes go through Razorpay checkout**; the old plan ends when the new one
  activates (C2).
- `middleware.ts` renamed to `proxy.ts` (Next.js 16 convention).
- New optional env `SIGNUP_TRIAL_DAYS` (default 90). Retention days below 30 are ignored.

### Security
- Staff-app tokens re-validated against tenant status, subscription and revocation (H4).
- Permission checks on product actions, Bulk Inventory, staff-app routes, branding, team,
  roles, units, tables (H3, H5, M14).
- Team page no longer sends password hashes to the browser (H11); Settings no longer sends the
  owner's Aadhaar URL to staff (M13); layout sends only tenant name and type (M8).
- Customer web sessions honour revocation; customer sessions kept out of the staff app (M5, M7).
- Constant-time comparison for cron secret and webhook signature (L1); HTML-escaped email
  templates (M16); seeds refuse production (L10); credentials removed from README (M9 — **still
  in git history; rotate**).

### Fixed
- C3 dunning only acts on overdue invoices and never on trials; stops after the final attempt.
- H2 product type taken from the catalog; H6 approved signups get a trial; H8 renewal amount from
  the payment entity; H9 online variant orders deduct the variant's stock; H10 product save keeps
  variants/batches/serials and concurrent stock changes; M1 webhook processing serialized per
  subscription; M2 invoice edit for COMBO/SERVICE lines; M4 stock CHECK constraints; M6 order
  delete rules; M10 bulk inventory validation in one transaction; M11 one product query per order;
  M12 readable errors from server actions; M15 free plans don't lapse; L2–L7, L11, L12.
- Auto-refill cron is a single `UPDATE`; negative refill quantities are skipped.

### UI/UX
- In-app confirmation dialog replaces all 15 `confirm()` calls (U1, U8).
- Tablet layouts for both POS screens; sidebar becomes a drawer below 1024 px; sticky cart bar on
  the cafe POS; menu-wide search; cart-quantity badges (U2, U9).
- Sidebar follows permissions; owner-only Billing page (U4, U10).
- Page and POS skeletons (U3); Inter as the app font (U5); Cloudinary thumbnails + lazy loading (U6).

### Database
- Migrations `20261223100000`, `20261223100100`, `20261223100200` (all additive).

### Tests and tooling
- `scripts/qa/regression.cjs` (end-to-end regression suite); unit tests for totals, image URLs,
  safe compare; `.env.example` with every variable.
- Docs: `PROJECT_OVERVIEW.md`, `ARCHITECTURE.md`, `API_DOCUMENTATION.md`,
  `DATABASE_DOCUMENTATION.md`, `SECURITY_AUDIT.md`, `BUG_REPORT.md`, runbook updates.

## Earlier
See `../../REPORTS.md` (2026-10-26 to 2026-10-28: production-readiness phase, Tier 1 features,
re-baselined migrations).
