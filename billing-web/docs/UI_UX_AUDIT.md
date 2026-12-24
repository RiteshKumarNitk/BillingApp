# CafeOS (billing-web) — UI/UX Audit

Newest pass first. Related: `UI_DESIGN_SYSTEM.md` (the rules this pass set),
`docs/ui/*.jpg` (before and after screenshots), `BUG_REPORT.md` (IDs M20–M21, L17–L23,
U13–U15 came out of this pass).

## Premium redesign — 2026-12-24

### Why

The 2026-12-23 pass fixed workflow problems but kept the generic look: blue and indigo accents
on cold grays, a different header on every page, gradient stat cards, raw status codes
("PAST_DUE", "CREATE PRODUCT"), and a marketing site full of claims nobody could back up. CafeOS
needed to look like a product you can demo to a cafe owner or an investor, and it needed one
system so new screens stay consistent.

### What changed

| Area | Before | After |
|---|---|---|
| **Design system** | Tailwind defaults, colours chosen per page | Warm tokens in `app/globals.css`: CafeOS coral (`primary-600` for actions, AA contrast), cream-to-espresso neutrals replacing every gray, Inter + Fraunces, three shadow levels, one focus ring, reduced-motion support. Shared components in `components/ui` (Button, Card, PageHeader, StatCard, Badge/StatusBadge, EmptyState, Skeleton, Pagination, Logo). One status map (`lib/ui/status.ts`) and one chart palette (`lib/ui/chartTheme.ts`) |
| **App shell** | Fixed sidebar, flat link list, per-page titles | Grouped, permission-aware sidebar (Sell, Menu & stock, Online, Insights, Team, Account) that collapses to an icon rail and remembers it; top bar with breadcrumbs, a "New bill" shortcut and the user menu; drawer below 1024 px |
| **Marketing site** | Long page with invented testimonials and statistics, "Launch offer, limited time" strip, stock illustrations | "Powering cafes. Connecting people." Hero with real product screenshots, an 8-module platform grid, a product tour (POS, kitchen, insights, website), a customer section, the real onboarding steps, prices read live from the plan table, a corrected FAQ, and two calls to action: register a cafe, or order as a customer. All marketing pages share the new header, hero and footer |
| **Sign-in and sign-up** | Plain forms | Split layout with the product story beside the form (`components/auth/AuthShell.tsx`) |
| **Owner dashboard** | Gradient cards, server-time "today" | Greeting and figures in the cafe's time zone, five compact KPI cards (2-up on phones), sales trend, at-a-glance panel, recent bills, quick actions; "vs yesterday" only once there are bills today |
| **POS** | Working, but crowded | Larger tiles and touch targets, clear order type and table, a cart panel with subtotal, discount, GST and a large total, payment buttons, "Change to return" from the amount received. Display only: calculations and transaction behaviour are unchanged |
| **Orders** | Text list | Cards with status, wait time (amber after 10 minutes), items, notes and phone link; Accept is the big button; Reject asks for confirmation; tab counts |
| **Kitchen** | Three columns that didn't fit phones | New / Preparing / Ready with a segmented switch on phones, wait-time chips (amber at 10, red at 20 minutes), larger item text, "Collect payment to complete" for unpaid online orders |
| **Products** | Table with raw types | List with thumbnails, plain types (Fixed price, Sizes, Combo, Service), stock badges (Out of stock, Very low, Low stock, Always available, Refills daily), debounced search, low-stock filter; phone layout puts the price under the name |
| **Transactions** | Unfiltered table, server-time dates | Presets (Today, Yesterday, Last 7 days, This month), date range in the cafe's time zone, total for the filter, phone list + desktop table, pagination |
| **Customers** | Basic table | Search, avatars, loyalty points, total spent, last visit; customer page with stats (total spent, bills with average, points, last visit) and the bill history |
| **Reports** | Gradient tiles, raw labels | Profit and loss, GST tiles, GST trend, peak hours, payment mix (donut matching the table), top categories, new customers, top customers linking to their pages |
| **Roles & access** | Raw permission codes; the permission picker didn't work (M20) | Plain-language permissions grouped by area with descriptions, real checkboxes, "Select all", "6 of 10" per role, bottom-sheet dialog on phones |
| **Plan & billing** | "FREE" on a paid plan; full bars for unlimited limits (L19) | Plan from the active subscription; "Unlimited" without a bar; amber at 80%, red at 100% |
| **Superadmin** | Hardcoded "All systems operational" | "Needs attention" from live data, shared KPI cards, revenue and sign-up charts, recent sign-ups; tenants list with status badges |
| **Customer portal** | Yellow "BillingApp" theme, "Delivery in 10 minutes", "Failed to load." when signed out | CafeOS theme and header, honest copy, signed-out visitors go to the customer sign-in (U13), sign-in card sized for desktop |
| **Invoices** | Platform invoice issued by the cafe itself with a fake bank account (L21) | CafeOS as the issuer with real contact details; customer bill page shows the cafe's time zone and prints cleanly |
| **Icons** | Default favicon | CafeOS mark as `app/icon.svg` and `apple-icon.png` |

Pages that only took the new tokens and components (no layout change): team members, expenses,
discounts, units, barcodes, tables & QR, settings, bulk inventory, product detail, add and edit,
website builder, superadmin plans, coupons and audit logs. They read as part of the same system
but weren't restructured.

### Design decisions

1. **Keep the brand coral, make it accessible.** The app icon's `#FF6B4A` stays as the brand mark;
   actions use the darker `#CF4520` so white text passes WCAG AA.
2. **Warm neutrals instead of a second brand colour.** Replacing Tailwind's gray scale made every
   existing screen warm at once, without editing each page.
3. **Fraunces only for marketing.** A serif display face gives the site hospitality character;
   inside the app, Inter alone keeps dense screens readable.
4. **Phone lists, not squeezed tables.** Every list has a tappable phone layout.
5. **Dates in the cafe's time zone, always.** The server runs in UTC.
6. **No claims without proof.** The site promotes only what works today; prices come from the
   database; the Android app is "coming soon" until it is live.

### Verified

- Every screen captured at 1440 px, plus 768 px and 375 px for the main screens, from a production
  build on the local demo database. No horizontal overflow on any screen.
- The role permission dialog tested end to end in a browser (permissions saved and removed in the
  database).
- Type check, unit tests, lint and production build: see `QA_TEST_REPORT.md`.

### Still to do

| Item | Notes |
|---|---|
| Dark mode | Not built. The tokens are ready for an espresso dark palette; it needs its own pass and contrast checks |
| Remaining light-touch pages | Listed above; they use the system but kept their old layouts |
| Flutter customer and staff apps | Not part of this pass; they keep their own theme |
| Tenant websites | Excluded on purpose (each cafe's own theme) |
| Accessibility audit | Focus rings, labels and dialog roles were added; no axe or screen-reader audit yet |
| Real devices | Headless Chrome only; check on a real tablet and an Android phone before a big demo |
| Pricing on the demo database | The demo database has one test plan, so the local pricing page shows "Custom"; production shows the real plans |

---

## Earlier pass — 2026-12-23

**Date:** 2026-12-23. Related: `BUG_REPORT.md` (IDs U1–U10).

### Scope and approach

The brief asked for a modern, consistent SaaS POS experience without a cosmetic-only redesign.
The existing look (white cards, gray-50 canvas, blue/indigo accents, Lucide icons, Tailwind
utility classes) is already coherent, so it was **kept**. The work went into what costs a cashier
or owner time or money: POS speed on tablets, accidental destructive actions, permission-blind
navigation, missing loading states, and error messages that said nothing.

**This was not a page-by-page visual redesign.** Pages not listed under "Changed" kept their
previous layout. That is deliberate: rebuilding screens that work would risk regressions for no
measurable gain, and the remaining inconsistencies are listed at the end.

### Problems found

| ID | Problem | Who it hurts |
|---|---|---|
| U1 | 15 screens used the browser's native `confirm()` — unstyled, can't explain consequences, and on some tablets easy to dismiss by accident | everyone deleting or changing data |
| U2 | Neither POS screen had a tablet layout: below 1024 px the sidebar took 256 px, and the generic POS cut its item list off at 820 px | cashiers — tablets are the most common POS device |
| U3 | Only 3 `loading.tsx` boundaries; most staff pages showed a blank area while loading | everyone on a slow connection |
| U4 | Sidebar showed Bulk Inventory, Base Units, Barcodes and Billing to staff who lacked the permission, leading to pages full of failing buttons | cashiers, managers |
| U5 | No type system: `body` was Arial, headings varied per page | everyone |
| U6 | 26 raw `<img>` tags loading full-size originals (storefront shop page 642 KB of payload for 300 items, plus images) | customers on mobile data |
| U7 / M12 | Many server actions threw errors, which production Next.js replaces with a generic message | everyone — "Something went wrong" for a duplicate email or a short password |
| U8 | Generic POS "Clear" emptied the whole bill in one tap | cashiers |
| U9 | Cafe POS and Website Builder were 4 rem short of full height (empty strip under the POS) | cashiers |
| U10 | Staff could open Billing & Subscriptions and see owner-only buttons that all failed | staff |

### Changed

| Area | Change |
|---|---|
| Confirmations (U1, U8) | New `components/ui/ConfirmDialog.tsx`: `useConfirm()` returns a promise; `role="alertdialog"`, Escape cancels, **danger actions focus Cancel** so Enter can't delete. All 15 `confirm()` calls replaced, each with a title that names the thing and a message that says what happens (e.g. "Use theme sections" / "Keep my sections" in the Website Builder instead of OK/Cancel). Clearing a non-empty POS bill now asks first |
| Cafe POS (U2, U9) | Search covers the whole menu, not only the selected category. Each product card shows how many are already in the cart. Grid uses container queries (2 → 3 → 4 → 5 columns by the space actually available, not the window). Below 1024 px a sticky bottom bar shows "N items · ₹total" and opens the cart. Cards are disabled while a held bill is resuming (no double-adds). Skeleton grid while the menu loads. Hint under the phone field explains why "Place order" is disabled. Thumbnails instead of full images |
| Generic POS (U2) | Tablet layout: items on the left at full height, cart and order summary stacked on the right, "Create Bill" always visible; correct "1 item / 2 items" |
| Navigation (U2, U4) | Sidebar collapses into a drawer below 1024 px (was 768 px), giving tablets the full width. Entries follow permissions (Billing needs `CREATE_BILL`; Base Units and Bulk Inventory need `EDIT_PRODUCT`; Billing & Subscriptions is owner-only). Only the most specific link is highlighted (Products vs. Products → Base Units) |
| Loading (U3) | Page-shaped skeleton for every staff page (`app/(app)/loading.tsx`), a POS-shaped one for billing |
| Typography (U5) | Inter (via `next/font`, self-hosted) as `font-sans` for the whole app; Arial removed |
| Images (U6) | Cloudinary thumbnails (`f_auto,q_auto,w_N`) and lazy loading in the storefront, shop, customer app and cafe POS |
| Error messages (U7) | Product, subscription, plan-change, team, role, unit, table, branding and invoice actions return their real message ("A unit with this name already exists", "Password must be at least 6 characters", "Invoice is already paid") |
| Billing & Subscriptions (U10) | Staff see a short explanation ("Billing is managed by the business owner") instead of the owner's controls; the link is hidden for them |
| Mark Paid (superadmin) | Shows what happened: "Invoice marked paid. Subscription active until …" |

### Design decisions

1. **Breakpoints:** sidebar drawer below `lg` (1024 px). POS grids use container queries
   (`@container`, `@md:`/`@2xl:`/`@5xl:`) so the same component works in the full page, beside an
   open cart, and on a phone.
2. **Heights:** full-screen tools use `calc(100dvh - 4rem)` (top bar = 4 rem; `dvh` so mobile
   browser bars don't hide the bottom of the POS).
3. **Confirmations:** only for actions that destroy or are expensive to undo; tone `danger` for
   deletes, `default` otherwise. Never for routine saves.
4. **Errors:** server actions return `{ ok, error }`; screens show `error` in a toast. Messages say
   what to do ("Enter the customer's 10-digit mobile number…"), not what failed internally.
5. **Brand:** (superseded by the 2026-12-24 redesign) existing blue/indigo accent and gray scale kept; tenant storefronts keep their own
   theme colours (now validated as hex values, M14).

### Verified

Headless Chrome against the production build: cafe POS at 390, 820 and 1180 px; generic POS at
820 px; confirm dialog and sidebar highlight at 1280 px; no page errors. Sidebar permissions and
the owner-only billing page are checked by `regression.cjs` (UI, Exposure). Details:
`QA_TEST_REPORT.md`.

### Still to do

| Item | Notes |
|---|---|
| Consistent data tables | 14 files render their own `<table>`; there is no shared table component (`components/ui` holds only the dialog and toasts). A shared `<DataTable>` with sorting, empty state and skeleton would make lists consistent |
| Form validation | Messages come from the server after submit; inline field-level validation is missing on most forms |
| `next/image` | 26 `<img>` remain; thumbnails help, but there's no responsive `srcset` |
| Accessibility | Not audited (axe / Lighthouse). Only the new dialog was built with roles and focus handling in mind |
| Receipts and invoices | Print layouts not reviewed in this pass |
| Reports and analytics pages | Not redesigned in this pass |
| Real-device check | Only headless Chrome; a pass on a real iPad and Android phone is needed |
