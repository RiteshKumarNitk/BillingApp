# CafeOS (billing-web) — API Documentation

**Audience:** developers of the web app, the mobile apps and integrations. Last updated 2026-12-23.

The route inventory below was **generated from the route files** (`app/api/**/route.ts`: exported
methods, which auth helper each uses, rate limiter and idempotency usage) and then checked by hand
for permissions that are enforced deeper, in `lib/services/transactions.ts`. If you add a route,
add it here.

## Conventions

**Authentication — four schemes**

| Scheme | How it is sent | Used by | Revocation |
|---|---|---|---|
| Web session | NextAuth JWT cookie (`credentials` = staff, `customer-credentials` = customer) | Staff web app, customer web portal | Re-validated about every 30 s: deleted or deactivated user, inactive tenant, lapsed subscription, role change, password change (`tokenVersion` / `sessionsValidAfter`). Customers can't use staff routes (`proxy.ts` → 403) |
| Staff bearer JWT | `Authorization: Bearer <token>` from `POST /api/mobile/auth/login` | `/api/mobile/*` (staff app) | Same checks as the web session, on every request (`lib/auth/mobile.ts`) |
| Customer bearer JWT | `Authorization: Bearer <token>` from `POST /api/mobile/customer/auth/login` | `/api/mobile/customer/*` | `tokenVersion`: logout, password reset and profile password change end every session, web included |
| Machine | `Authorization: Bearer $CRON_SECRET` (cron) · `x-razorpay-signature` HMAC over the raw body (webhook) | `/api/cron/*`, `/api/webhooks/razorpay` | Rotate the secret |

**Permissions.** Staff permissions come from the tenant role: `CREATE_PRODUCT`, `EDIT_PRODUCT`,
`DELETE_PRODUCT`, `VIEW_REPORTS`, `CREATE_BILL`, `MANAGE_USERS`, `VIEW_PROFIT`, `OVERRIDE_PRICE`,
`EDIT_TRANSACTION`, `REOPEN_OLD_TRANSACTION`. Global roles: `SUPERADMIN` (platform), `ADMIN`
(business owner, needed for subscription billing, the website builder and tables), `USER`
(staff). Every query is scoped to the caller's `tenantId`; ids from another tenant return 404.

**Errors.** Route handlers answer `{ "error": "<message safe to show>" }` with:
400 invalid input · 401 not signed in / bad token / bad signature · 403 lacks permission or wrong
account type · 404 not found in your tenant · 409 state conflict (order already accepted, invoice
edited by someone else, insufficient stock, duplicate) · 413 upload too large · 429 rate limited · 500 unexpected (details are
logged, never returned) · 503 a required integration is not configured.

**Server actions** (`lib/actions/*`, called from the web app's client components) return
`{ ok: true, data } | { ok: false, error }` (`lib/actionResult.ts`), because production Next.js
replaces a thrown error's message with an opaque digest. Converted so far: products,
subscription/checkout, plan change, team, roles, units, tables, branding, discounts, expenses.
Clients unwrap with `lib/unwrapAction.ts`.

**Idempotency.** `POST /api/transactions`, `POST /api/mobile/transactions` and both customer
order endpoints accept an `Idempotency-Key` header (unique per tenant / per customer account): a
retried request returns the original sale or order instead of creating a second one. Generate one
key per checkout attempt and reuse it on retry.

**Pagination.** List endpoints that page take `?page=` (from 1) and `?limit=` (default 50,
capped at 100): `/api/mobile/products`, `/api/mobile/transactions`, `/api/mobile/customers`,
`/api/mobile/discounts`, `/api/mobile/employees`, `/api/mobile/customer/orders`,
`/api/mobile/customer/cafes`, `/api/tenant/orders`, `/api/tenants`.

**Rate limiting.** Public and abuse-prone endpoints (sign-up, login, password reset, customer
orders, uploads, website lead/visit, marketing contact, exports) use `lib/rateLimit.ts`: a
fixed-window, **in-memory, per-instance** limiter keyed by client IP (right-most
`X-Forwarded-For` entry). With several instances the effective limit multiplies; a shared store
(e.g. Redis) is the follow-up if abuse is seen.

**CORS.** Only `/api/mobile/*` sends CORS headers (`MOBILE_API_CORS_ORIGIN`, default `*`, no
credentials — those APIs use bearer tokens, not cookies). Cookie-authenticated routes are
same-origin only.

## Route inventory

### Staff web API

| Route | Methods | Auth | Permission / role | Rate limit | Idempotent | Notes |
|---|---|---|---|---|---|---|
| `/api/auth/[...nextauth]` | GET, POST | NextAuth |  |  |  | NextAuth sign-in/out, session, CSRF. Providers: `credentials` (staff), `customer-credentials` |
| `/api/export/[type]` | GET | web session | VIEW_REPORTS | yes |  | CSV export (sales…); needs VIEW_REPORTS |
| `/api/health` | GET | public |  |  |  | Liveness + DB check; 500 when env invalid |
| `/api/inventory/bulk` | PUT | web session | EDIT_PRODUCT |  |  | Bulk price/stock update, one transaction |
| `/api/settings` | PUT | web session | MANAGE_USERS |  |  | Update business profile; MANAGE_USERS |
| `/api/tenant/expenses` | GET, POST, DELETE | web session | VIEW_PROFIT |  |  |  |
| `/api/tenant/kitchen` | GET | web session |  |  |  | Kitchen tickets |
| `/api/tenant/kitchen/transaction/[id]` | PATCH | web session |  |  |  | Advance a kitchen ticket (compare-and-set) |
| `/api/tenant/orders/[id]` | PATCH, DELETE | web session |  |  |  | Order transitions (compare-and-set); DELETE only for PENDING/ON_HOLD/REJECTED/CANCELLED without a sale (409 otherwise) |
| `/api/tenant/orders` | GET | web session |  |  |  | Order queue for the staff web app |
| `/api/transactions/[id]/resume` | POST | web session | CREATE_BILL |  |  | Complete a held bill atomically |
| `/api/transactions/[id]` | PUT, DELETE | web session | PUT: EDIT_TRANSACTION (+ REOPEN_OLD_TRANSACTION for an earlier day); DELETE: CREATE_BILL |  |  | PUT edits an invoice (optimistic `editCount` claim → 409 on conflict, stock re-synced); DELETE removes a **held** bill |
| `/api/transactions/held` | GET | web session |  |  |  | List held bills |
| `/api/transactions/hold` | POST | web session | CREATE_BILL |  |  | Hold a bill |
| `/api/transactions` | POST | web session | CREATE_BILL |  | yes | POS checkout. Server recomputes prices, GST, discount (0–100 %), loyalty; Idempotency-Key |
| `/api/upload` | POST | web session |  | yes |  | Image upload to Cloudinary (magic bytes, 5 MB, rate-limited) |

### Staff mobile API

| Route | Methods | Auth | Permission / role | Rate limit | Idempotent | Notes |
|---|---|---|---|---|---|---|
| `/api/mobile/auth/login` | POST | staff bearer JWT |  | yes |  | Staff app login → bearer JWT (case-insensitive email). After a correct password, a cafe that isn't active gets 403 with the reason: waiting for approval, rejected (with the superadmin's reason) or paused |
| `/api/mobile/discounts/[id]` | PUT, DELETE | staff bearer JWT | EDIT_PRODUCT |  |  |  |
| `/api/mobile/discounts` | GET, POST | staff bearer JWT | EDIT_PRODUCT |  |  |  |
| `/api/mobile/employees/[id]` | PUT, DELETE | staff bearer JWT | MANAGE_USERS |  |  |  |
| `/api/mobile/employees` | GET, POST | staff bearer JWT | MANAGE_USERS |  |  |  |
| `/api/mobile/inventory/bulk` | PUT | staff bearer JWT | EDIT_PRODUCT |  |  |  |
| `/api/mobile/merchant/orders/[id]` | PATCH | staff bearer JWT | customers refused |  |  | Accept/reject/complete an order; stock deducted on approval |
| `/api/mobile/merchant/orders` | GET | staff bearer JWT | customers refused |  |  | Staff app order queue (customers refused) |
| `/api/mobile/products/[id]` | PUT, DELETE | staff bearer JWT | EDIT_PRODUCT (PUT), DELETE_PRODUCT (DELETE) |  |  |  |
| `/api/mobile/products` | GET, POST | staff bearer JWT | CREATE_PRODUCT (POST) |  |  |  |
| `/api/mobile/roles/[id]` | PUT, DELETE | staff bearer JWT | MANAGE_USERS |  |  |  |
| `/api/mobile/roles` | GET, POST | staff bearer JWT | MANAGE_USERS |  |  |  |
| `/api/mobile/shop` | GET, PUT | staff bearer JWT | MANAGE_USERS (PUT) |  |  |  |
| `/api/mobile/transactions` | GET, POST | staff bearer JWT | CREATE_BILL |  | yes | Staff app checkout (Idempotency-Key) and history; CREATE_BILL in the service |
| `/api/mobile/users/[id]` | DELETE | staff bearer JWT | MANAGE_USERS; owner account protected |  |  |  |
| `/api/mobile/users` | GET, POST | staff bearer JWT | MANAGE_USERS |  |  |  |

### Customer web API

| Route | Methods | Auth | Permission / role | Rate limit | Idempotent | Notes |
|---|---|---|---|---|---|---|
| `/api/customer/auth/register` | POST | public |  | yes |  | Customer web sign-up |
| `/api/customer/auth/session` | GET | web session | customers refused |  |  |  |
| `/api/customer/dashboard` | GET | web session | customers refused |  |  |  |
| `/api/customer/notifications` | GET, PATCH | web session | customers refused |  |  |  |
| `/api/customer/orders` | POST, GET | web session | customers refused | yes | yes |  |
| `/api/customer/profile` | GET, PUT | web session | customers refused |  |  |  |
| `/api/customer/stores` | GET | web session | customers refused |  |  |  |

### Customer mobile API

| Route | Methods | Auth | Permission / role | Rate limit | Idempotent | Notes |
|---|---|---|---|---|---|---|
| `/api/mobile/customer/addresses/[id]` | PUT, DELETE | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/addresses` | GET, POST | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/auth/forgot-password` | POST | public |  | yes |  |  |
| `/api/mobile/customer/auth/login` | POST | public |  | yes |  |  |
| `/api/mobile/customer/auth/logout` | POST | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/auth/refresh` | POST | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/auth/register` | POST | public |  | yes |  |  |
| `/api/mobile/customer/auth/reset-password` | POST | public |  | yes |  |  |
| `/api/mobile/customer/cafes/[id]` | GET | public |  | yes |  |  |
| `/api/mobile/customer/cafes` | GET | public |  | yes |  |  |
| `/api/mobile/customer/dashboard` | GET | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/favorites` | GET, POST, DELETE | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/fcm-token` | POST, DELETE | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/loyalty` | GET | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/notifications` | GET, PATCH | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/orders/[id]` | GET, PATCH | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/orders` | GET, POST | customer bearer JWT |  | yes | yes |  |
| `/api/mobile/customer/profile` | GET, PUT | customer bearer JWT |  |  |  |  |
| `/api/mobile/customer/store-menu` | GET | public |  | yes |  |  |
| `/api/mobile/customer/stores` | GET | customer bearer JWT |  |  |  |  |
| `/api/mobile/customers/[id]` | PUT, DELETE | staff bearer JWT | any staff; MANAGE_USERS to change balances (PUT) and to DELETE |  |  |  |
| `/api/mobile/customers` | GET, POST | staff bearer JWT | any staff; MANAGE_USERS to set opening balances |  |  |  |

### Discover (customer app reels)

Request and response shapes, limits and moderation: [DISCOVER.md](DISCOVER.md). "public" routes
accept an optional customer token (adds `likedByMe`, `savedByMe`, `isMine`). Owner routes take the
staff token from `/api/mobile/auth/login` and need role ADMIN or SUPERADMIN on a CAFE tenant; the
cafe always comes from the token.

| Route | Methods | Auth | Permission / role | Rate limit | Idempotent | Notes |
|---|---|---|---|---|---|---|
| `/api/mobile/discover/feed` | GET | public |  | yes |  | cursor pages; `tenantId`, `exclude` |
| `/api/mobile/discover/music` | GET | public |  |  |  | the 6 built-in tracks |
| `/api/mobile/discover/saved` | GET | customer bearer JWT |  | yes |  |  |
| `/api/mobile/discover/posts/[id]/like` | POST, DELETE | customer bearer JWT |  | yes | yes |  |
| `/api/mobile/discover/posts/[id]/save` | POST, DELETE | customer bearer JWT |  | yes | yes |  |
| `/api/mobile/discover/posts/[id]/share` | POST | public |  | yes | yes | counted once per IP and post per 10 min |
| `/api/mobile/discover/posts/[id]/report` | POST | customer bearer JWT |  | yes | yes | 3 reporters hide the post |
| `/api/mobile/discover/cafes/[id]` | GET | public |  | yes |  | profile, rating, 5 reviews, posts |
| `/api/mobile/discover/cafes/[id]/reviews` | GET, PUT, DELETE | GET public; PUT, DELETE customer bearer JWT |  | yes | PUT yes | one review per customer and cafe |
| `/api/mobile/discover/reviews/[id]/report` | POST | customer bearer JWT |  | yes | yes |  |
| `/api/mobile/discover/owner/posts` | GET, POST | staff bearer JWT | ADMIN / SUPERADMIN, CAFE | yes |  | 20 posts per 24 h |
| `/api/mobile/discover/owner/posts/[id]` | PATCH, DELETE | staff bearer JWT | ADMIN / SUPERADMIN, CAFE |  |  | own cafe only, else 404 |
| `/api/mobile/discover/owner/upload` | POST | staff bearer JWT | ADMIN / SUPERADMIN, CAFE | yes |  | signed Cloudinary upload ticket; 503 without Cloudinary |
| `/api/mobile/discover/owner/products` | GET | staff bearer JWT | ADMIN / SUPERADMIN, CAFE |  |  | featured-item picker |
| `/api/mobile/discover/owner/reviews` | GET | staff bearer JWT | ADMIN / SUPERADMIN, CAFE |  |  | includes hidden reviews |
| `/api/mobile/discover/owner/reviews/[id]/report` | POST | staff bearer JWT | ADMIN / SUPERADMIN, CAFE | yes | yes |  |

### Public website and sign-up

| Route | Methods | Auth | Permission / role | Rate limit | Idempotent | Notes |
|---|---|---|---|---|---|---|
| `/api/marketing/contact` | POST | public |  | yes |  | Marketing-site contact form |
| `/api/register` | POST | public |  | yes |  | Self-serve cafe sign-up: tenant created PENDING as `CAFE` (any business type sent is ignored); trial on approval. Needs name, email, password, cafe name and a 10-digit Indian mobile (stored `+91XXXXXXXXXX`); a GSTIN, if given, must pass the format and check-digit test. 400 with a readable `error` for a missing field, bad mobile, bad GSTIN (`GSTIN: …`), or an email or mobile already registered |
| `/api/website/lead` | POST | public |  | yes |  | Public website contact lead |
| `/api/website` | POST | web session | ADMIN, SUPERADMIN |  |  | Save a classic-builder website config (owner). **409** if the cafe's live site is a Website Studio site (see below) |
| `/api/website/stats` | GET | web session |  |  |  | Website analytics. No caller left; see BUG_REPORT L25 |
| `/api/website/table` | GET | public |  | yes |  | Resolve a table QR token |
| `/api/website/theme-defaults` | GET | public |  |  |  | Default sections for a theme |
| `/api/website/visit` | POST | public |  | yes |  | Record a website visit |

### Website Studio (server actions, not REST)

Website Studio uses Next.js server actions in `lib/actions/websiteStudio.ts`, called from the
editor. Each returns `{ ok: true, data } | { ok: false, error }` with a user-readable error. The
tenant always comes from the session. Details: `WEBSITE_STUDIO_DOCUMENTATION.md`.

| Action | Who | Does | Errors |
|---|---|---|---|
| `saveWebsiteDraft(config, baseUpdatedAt)` | ADMIN, SUPERADMIN (own tenant) | upsert the tenant's draft | invalid config (names the area), over 300 KB, theme not on plan, draft changed in another tab |
| `publishWebsite(config, baseUpdatedAt)` | same | write the live `Website` columns and delete the draft, in one transaction | as above, plus missing name, headline, phone or email, or no available product |
| `discardWebsiteDraft()` | same | delete the draft | — |
| `rollbackWebsite()` | same | swap the live site with the previous version | no earlier version; stored version no longer valid |
| `setThemeAvailability(themeId, isActive)` | SUPERADMIN | switch a Studio theme on or off for the platform | unknown theme; last active theme |

Related pages: `/website-studio` (editor), `/studio-preview` (owner-only draft preview),
`/website-themes`, `/website-themes/<id>` and `/website-themes/<id>/customize` (public demos),
`/admin/themes` (superadmin).

### Cafe onboarding (server actions, not REST)

In `lib/actions/onboarding.ts` and `lib/actions/menuImport.ts`; same `{ ok, data | error }` result as
above. Details: `ONBOARDING.md`.

| Action | Who | Does | Errors |
|---|---|---|---|
| `approveTenant(tenantId)` | SUPERADMIN | PENDING or REJECTED → ACTIVE, starts the entry-plan trial (or free plan), audit `TENANT_APPROVED`, email if SMTP is set. Returns the sign-in link and a WhatsApp text | already decided by someone else; not waiting for approval |
| `rejectTenant(tenantId, reason)` | SUPERADMIN | PENDING → REJECTED with a 10–500 character reason, audit `TENANT_REJECTED`, email if SMTP is set | reason too short or long; already decided |
| `createPasswordLinkForUser(userId)` | SUPERADMIN (any non-superadmin account); a user with `MANAGE_USERS` (staff of their own cafe, not owners, not themselves) | signed single-use set-password link (24 h), audit `PASSWORD_LINK_CREATED`, email if SMTP is set | not allowed for that account; 20 links an hour |
| `checkPasswordLink(token)`, `setPasswordWithLink(token, password)` | public (the link is the proof) | check a link; save the password (8–128 characters), end every other session, audit `PASSWORD_SET_WITH_LINK` | link invalid, expired or already used; 10 tries per 15 minutes per IP |
| `requestPasswordReset(email)` | public | emails a reset link if the account exists and SMTP is set; same answer either way | 5 per 15 minutes per IP, 3 an hour per email |
| `importMenuItems(rows)` | `CREATE_PRODUCT` (cafe staff) | add up to 500 menu items as simple, always-available products; skips names already on the menu; audit `MENU_IMPORTED` | invalid rows (row number and reason); plan's product limit |

`createTenant` (superadmin **Add a cafe**) now returns its result too, and by default gives the owner a
set-password link instead of a typed password; `createUser` (Team page) does the same for staff.

### Superadmin

| Route | Methods | Auth | Permission / role | Rate limit | Idempotent | Notes |
|---|---|---|---|---|---|---|
| `/api/tenants/[id]` | GET, PUT, PATCH, DELETE | web session | SUPERADMIN |  |  | Tenant CRUD/status (superadmin); activation grants the entry-plan trial |
| `/api/tenants` | GET | web session | SUPERADMIN |  |  | List tenants (superadmin) |

### Scheduled jobs

| Route | Methods | Auth | Permission / role | Rate limit | Idempotent | Notes |
|---|---|---|---|---|---|---|
| `/api/cron/auto-refill-stock` | GET | CRON_SECRET |  |  |  | Reset AUTO_REFILL stock (one UPDATE). 200 `{success, refilled}` |
| `/api/cron/dunning` | GET | CRON_SECRET |  |  |  | Retry overdue SaaS invoices; PAST_DUE / UNPAID transitions |
| `/api/cron/retention` | GET | CRON_SECRET |  |  |  | Delete old website visits and read notifications in batches |

### Webhooks

| Route | Methods | Auth | Permission / role | Rate limit | Idempotent | Notes |
|---|---|---|---|---|---|---|
| `/api/webhooks/razorpay` | POST | Razorpay HMAC |  |  | yes | Subscription events; HMAC on raw body; per-subscription advisory lock |

## Webhook: `POST /api/webhooks/razorpay`

Verifies `x-razorpay-signature` (HMAC-SHA256 of the raw body with `RAZORPAY_WEBHOOK_SECRET`,
constant-time compare); a missing secret refuses all calls. Events are processed under a
transaction-scoped advisory lock per subscription, so duplicate deliveries create one invoice.
The tenant is taken from our own subscription record, never from the payload's notes.

| Event | Effect |
|---|---|
| `subscription.authenticated` | TRIAL when the start date is in the future |
| `subscription.activated` / `subscription.charged` | ACTIVE; other subscriptions of the tenant superseded (and cancelled at Razorpay); `charged` records a PAID invoice for the **payment's** amount |
| `subscription.pending` | PAST_DUE (only from ACTIVE/PAST_DUE) |
| `subscription.halted` | UNPAID (from ACTIVE/PAST_DUE/TRIAL) |
| any event on a CANCELLED/EXPIRED subscription | ignored; a charge on an ended subscription is logged and re-cancelled |

Known limitation: events are applied in arrival order with no event-timestamp comparison, so a
very late `pending` after a newer `charged` could move an ACTIVE subscription to PAST_DUE until
the next charge.

## Scheduled jobs

| Route | Behaviour |
|---|---|
| `/api/cron/dunning` | Overdue invoices with an amount due (never TRIAL): up to 3 reminders, 3 days apart; ACTIVE → PAST_DUE on the first, → UNPAID after the third |
| `/api/cron/auto-refill-stock` | One `UPDATE` resetting AUTO_REFILL products to `autoRefillQuantity` (negative quantities skipped) |
| `/api/cron/retention` | Deletes website visits older than `RETENTION_VISIT_DAYS` and read notifications older than `RETENTION_READ_NOTIFICATION_DAYS` (minimum 30), in batches |

All answer 401 without the right `Authorization: Bearer` header. Schedule: see the runbook §4.
