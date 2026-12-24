# CafeOS design system

How the CafeOS web app looks and why. Read this before building or restyling a screen. The
redesign that introduced it is described in `UI_UX_AUDIT.md`; before-and-after screenshots are in
`docs/ui/`.

**Scope:** the marketing site, the staff app (dashboard, POS, orders, kitchen and the rest), the
superadmin panel and the customer web portal. Tenant websites (`app/site/**`,
`components/website/**`) are excluded: each cafe picks its own theme in the Website Builder.

## Principles

1. **Speed over decoration.** Cashiers use the POS hundreds of times a day. Every screen puts its
   main action and its key number first, and nothing animates in the way of a tap.
2. **One warm system.** Coral for actions, warm cream-to-espresso neutrals for everything else,
   status colours only for status.
3. **Say what is true.** No invented testimonials, statistics, delivery times or features. Copy
   names what the product actually does today (see "Content rules").
4. **Phones are first-class.** Every list has a phone layout (a tappable list), not a squeezed table.

## Tokens

All tokens live in `app/globals.css` (`@theme`), so they work as ordinary Tailwind utilities.

### Type

| Token | Font | Use |
|---|---|---|
| `font-sans` | Inter (self-hosted via `next/font`) | Everything in the app |
| `font-display` | Fraunces | Marketing headings and the occasional big number. Not used inside the staff app |

Numbers that line up (prices, totals, counts) use `tabular-nums`.

### Colour

| Scale | Values | Rules |
|---|---|---|
| `primary-*` | 50 `#fff5f2` … 500 `#ff6b4a` … 600 `#cf4520` … 950 `#3f120a` | **600 is the action colour** (white text on it is 4.6:1, WCAG AA). 500 is the brand coral from the app icon: logo and highlights only, never text or a button background. 700+ for coloured text |
| `gray-*` | 50 `#faf8f5` … 500 `#7a6e63` … 900 `#211b18` | Replaces Tailwind's gray, so every `gray-*` class is warm. Page canvas is `gray-50`; body text `gray-900`; secondary text `gray-500` (5.0:1 on white) |
| `espresso`, `cream`, `caramel`, `sage` | `#2a1d18`, `#f6f1e8`, `#c58b55`, `#64816c` | Hospitality accents for marketing sections and illustrations. Not for status |
| Status | Tailwind emerald / amber / red / sky | Only through `<Badge tone>` / `<StatusBadge>` (below) |

### Surfaces, radius, shadow

| Thing | Value |
|---|---|
| Card | `rounded-2xl border border-gray-200/80 bg-white shadow-card` (the `Card` component) |
| Inputs | `rounded-xl` (forms) or `rounded-lg` (dense toolbars), `border-gray-300`, focus `ring-primary-500/20` |
| Buttons | `rounded-lg` (sm, md), `rounded-xl` (lg) |
| Shadows | `shadow-card` (resting), `shadow-raised` (hover, popovers), `shadow-pop` (dialogs) |
| Focus | One global 2px `#cf4520` outline on `:focus-visible` for keyboard users |
| Motion | `prefers-reduced-motion` turns animations off. Skeletons use the `.skeleton` shimmer |

## Status colours

`lib/ui/status.ts` maps every stored status to a tone and a plain label, so "PAST_DUE" always
renders as an amber "Past due" badge everywhere:

| Tone | Means | Examples |
|---|---|---|
| `warning` (amber) | Needs someone's attention | Pending, New, Past due, Occupied |
| `info` (sky) | In progress, nothing to do yet | Accepted, Trial |
| `primary` (coral) | Being worked on now | Preparing |
| `success` (emerald) | Done or healthy | Ready, Completed, Paid, Active |
| `danger` (red) | Failed or refused | Rejected, Cancelled, Unpaid, Suspended |
| `neutral` (gray) | Inactive or archived | On hold, Expired, Refunded |

Colour is never the only signal: badges carry a label, and wait-time chips in the kitchen also
show minutes.

## Charts

`lib/ui/chartTheme.ts` holds the colours for every Recharts chart. Use `CHART.primary` for the
main measure (sales), `CHART.secondary` for a second, unrelated one (category totals), `SERIES` in
order for categorical data (never cycled), and `TOOLTIP_STYLE` for tooltips. Axis ticks use
`rupeesCompact` (₹45K, ₹1.2L). The categorical order was checked with a colour-blindness palette
validator. Caramel (slot 3) is below 3:1 on white, so it only appears where a legend or table
also names the series. Legends and labels use text colours, never the series colour.

## Components (`components/ui`)

| Component | Use it for |
|---|---|
| `Button`, `ButtonLink`, `buttonClass()` | Every button and button-styled link. Variants: `primary`, `secondary`, `outline`, `ghost`, `danger`, `dangerSoft`; sizes `sm` / `md` / `lg`; `loading` shows a spinner and blocks double submits |
| `Card`, `CardHeader`, `CardBody` | Every panel |
| `PageHeader` | The title row of every staff page: title, one-line description, optional actions and breadcrumbs |
| `StatCard` | KPI tiles: label, value, optional delta, hint, icon and link |
| `Badge`, `StatusBadge` | Labels and statuses (`StatusBadge status="PAST_DUE"`) |
| `EmptyState` | No data yet, no results, no access. Always say what to do next |
| `Skeleton`, `PageSkeleton` | Loading placeholders shaped like the content |
| `Pagination` | Server-rendered lists: "Showing 1–20 of 1,204" with Previous / Next links |
| `Logo`, `LogoMark` | The CafeOS mark (unique gradient id per instance) |
| `ConfirmDialog` (`useConfirm()`) | Any destructive or hard-to-undo action. Danger confirmations focus Cancel |
| `Toast` (`useToast()`) | Success and error feedback after an action |

Helpers:

- `lib/ui/format.ts`: `rupees` (₹1,23,456), `rupees2` (₹1,23,456.50), `rupeesCompact`, `count`.
- `lib/ui/cn.ts`: class joining.
- `lib/ui/navigation.ts`: the permission-aware sidebar.
- `lib/permissions.client.ts`: `PERMISSION_GROUPS` and `permissionLabel()`, the plain-language
  names for permissions.
- `lib/tenantTime.ts`: dates in the cafe's time zone (`tzFormatter`, `dayRangeInTz`,
  `startOfDayInTz`). **Never format a date on the server without the tenant time zone**: Vercel
  runs in UTC, so "today" would start at 05:30 IST.

## Layout conventions

- **App shell:** collapsible sidebar (icon rail on desktop, remembered per browser; a drawer below
  1024 px), a top bar with breadcrumbs, a "New bill" shortcut and the user menu. Page padding
  `p-4 sm:p-6 lg:p-8`.
- **Breakpoints:** phone below 640 px, tablet 768 px, sidebar drawer below 1024 px, desktop 1280 px+.
- **Lists:** below `md`, a `<ul>` of tappable rows (main text left, amount right); from `md` up, a
  table. The two share the data and the empty state.
- **Filters:** one card above the list holding search, selects and presets ("Today", "Last 7 days").
  Filters live in the URL so a filtered view can be bookmarked and shared.
- **Destructive actions:** an icon button with an `aria-label`, then `useConfirm({ tone: 'danger' })`.
- **Dialogs:** `role="dialog"`, a labelled title, Escape and backdrop click close it (not while saving),
  a bottom sheet on phones (`items-end`, `rounded-t-2xl`).

## Content rules

- Only describe features that exist and work. Check the code before writing a claim.
- No testimonials, ratings, customer counts or uptime figures until there are real ones to quote.
- Prices on the website come from the live `SubscriptionPlan` table (`lib/marketing/plans.ts`),
  never from copy.
- The Android app is "coming soon" until the Play Store listing is live. Don't link a store page
  before then.
- Use the cafe's words: "bill", not "transaction"; "menu item", not "product" (except in
  retail-type businesses, where `lib/productForm/businessTypeConfig.ts` picks the noun).
- Contact and legal details come from `lib/legal/site.ts`.
