# Changelog — billing-web (CafeOS)

Newest first. IDs refer to `BUG_REPORT.md`. Dates are when the change was made; "deployed" means
merged to `main`, which Vercel deploys to production automatically.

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
