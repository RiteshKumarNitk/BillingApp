# CafeOS (billing-web) — UI/UX Audit

**Date:** 2026-12-23. Related: `BUG_REPORT.md` (IDs U1–U10), `QA_TEST_REPORT.md` → "UI checks".

## Scope and approach

The brief asked for a modern, consistent SaaS POS experience without a cosmetic-only redesign.
The existing look (white cards, gray-50 canvas, blue/indigo accents, Lucide icons, Tailwind
utility classes) is already coherent, so it was **kept**. The work went into what costs a cashier
or owner time or money: POS speed on tablets, accidental destructive actions, permission-blind
navigation, missing loading states, and error messages that said nothing.

**This was not a page-by-page visual redesign.** Pages not listed under "Changed" kept their
previous layout. That is deliberate: rebuilding screens that work would risk regressions for no
measurable gain, and the remaining inconsistencies are listed at the end.

## Problems found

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

## Changed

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

## Design decisions

1. **Breakpoints:** sidebar drawer below `lg` (1024 px). POS grids use container queries
   (`@container`, `@md:`/`@2xl:`/`@5xl:`) so the same component works in the full page, beside an
   open cart, and on a phone.
2. **Heights:** full-screen tools use `calc(100dvh - 4rem)` (top bar = 4 rem; `dvh` so mobile
   browser bars don't hide the bottom of the POS).
3. **Confirmations:** only for actions that destroy or are expensive to undo; tone `danger` for
   deletes, `default` otherwise. Never for routine saves.
4. **Errors:** server actions return `{ ok, error }`; screens show `error` in a toast. Messages say
   what to do ("Enter the customer's 10-digit mobile number…"), not what failed internally.
5. **Brand:** existing blue/indigo accent and gray scale kept; tenant storefronts keep their own
   theme colours (now validated as hex values, M14).

## Verified

Headless Chrome against the production build: cafe POS at 390, 820 and 1180 px; generic POS at
820 px; confirm dialog and sidebar highlight at 1280 px; no page errors. Sidebar permissions and
the owner-only billing page are checked by `regression.cjs` (UI, Exposure). Details:
`QA_TEST_REPORT.md`.

## Still to do

| Item | Notes |
|---|---|
| Consistent data tables | 14 files render their own `<table>`; there is no shared table component (`components/ui` holds only the dialog and toasts). A shared `<DataTable>` with sorting, empty state and skeleton would make lists consistent |
| Form validation | Messages come from the server after submit; inline field-level validation is missing on most forms |
| `next/image` | 26 `<img>` remain; thumbnails help, but there's no responsive `srcset` |
| Accessibility | Not audited (axe / Lighthouse). Only the new dialog was built with roles and focus handling in mind |
| Receipts and invoices | Print layouts not reviewed in this pass |
| Reports and analytics pages | Not redesigned in this pass |
| Real-device check | Only headless Chrome; a pass on a real iPad and Android phone is needed |
