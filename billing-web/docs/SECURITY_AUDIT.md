# CafeOS (billing-web) — Security Audit

**Audience:** the engineering team and whoever signs off go-live. Date: 2026-12-23.
Method: code review of every route handler, server action, auth path and page that serializes
data to the browser, then automated checks against a local throwaway database. Later the same
day: a read-only check of the database in `.env` (counts and schema only), a scan of git history for
the secrets in `.env` (matches reported, values never printed), and one `GET /api/health` on
production. Finding IDs match [BUG_REPORT.md](BUG_REPORT.md).

## Risk summary

| Risk | Before | After this work | Residual |
|---|---|---|---|
| Privilege escalation through the staff mobile API | **Critical** (C1: any cashier could mint owner accounts) | Fixed, tested | Low |
| Authorization gaps (missing permission checks) | High (H3, H5, M6, M14) | Fixed, tested | Low — checks are per route; new routes must add their own |
| Sensitive data sent to the browser | High (H11 password hashes; M8/M13 Aadhaar URL, billing state) | Fixed, tested | Low |
| Session / token revocation | High (H4 staff tokens; M5 customer web sessions); Medium (M22 copied staff cookies) | Fixed, tested; M22 mitigated | Low — revocation takes effect within ~30 s (cache); a copied staff cookie that stays in use works until "Log out of all devices" |
| Money integrity (client-trusted amounts) | High (H1, H2) | Fixed, tested | Low |
| Payment webhook | Medium (H8, M1) | Fixed, tested | Low — event ordering limitation (see below) |
| Multi-tenant isolation | Medium (by convention only) | Spot-checked; cross-tenant ids refused in tests | **Medium** — no database row-level security |
| Secrets hygiene | **Critical** — the repository is **public** (confirmed 2026-12-23) and its history contains the Neon database password (owner role) and app login credentials (M9) | Removed from the tree; header-only cron auth | **Critical until rotated** — removing a file does not remove it from history. See S1 |
| Rate limiting | Medium | Unchanged | Medium — per-instance memory limiter |

## Findings and remediation

| ID | Area | Finding | Status |
|---|---|---|---|
| C1 | AuthZ | `/api/mobile/users` let any staff token create `ADMIN` users with any role and delete users | Fixed: `MANAGE_USERS`, creates `USER`, tenant-checked role, seat limit, owner and self protected |
| H3 | AuthZ | Staff-app product, shop, employee and customer writes had no permission checks | Fixed: shared `requireMobileStaff(request, permission)` |
| H4 | Sessions | Staff bearer tokens ignored tenant suspension, lapsed subscription and revocation | Fixed: same checks as the web session on every call |
| H5 | AuthZ | Web product actions and Bulk Inventory had no permission checks | Fixed |
| H11 | Exposure | Team page serialized full `User` rows, including **bcrypt password hashes**, to anyone with `MANAGE_USERS` | Fixed: explicit field list; regression test asserts no hash in the HTML |
| M5 | Sessions | Customer web sessions survived password change / logout-all | Fixed: `tokenVersion` revalidation |
| M6 | AuthZ | Any staff member could delete completed orders | Fixed: only unaccepted/cancelled orders without a sale |
| M22 | Sessions | Logging out cleared only that browser; a copied staff cookie stayed valid for up to 30 days | Mitigated: staff web sessions end after 24 h idle (kept alive every 10 min while a tab is open); "Log out of all devices" in the account menu revokes every session and staff-app token |
| M7 | AuthZ | Customer sessions reached the staff shell | Fixed in `proxy.ts` (403 for APIs, redirect for pages) and in the layout |
| M8, M13 | Exposure | Layout and Settings/Branding/Billing pages serialized the full tenant row (owner's **Aadhaar card URL**, billing ids) to every staff member | Fixed: per-page field selection |
| M14 | AuthZ / injection | Any staff member could change storefront branding; values went unvalidated into inline styles | Fixed: `MANAGE_USERS`, hex-colour and font validation |
| M16 | XSS (email) | Names and codes interpolated into HTML emails unescaped | Fixed: escaped |
| M9 | Secrets | Plaintext credentials (including a personal email/password) committed in README | Removed from the working tree. **Still in git history — rotate those passwords.** |
| L1 | Crypto / secrets | Non-constant-time compares; cron secret accepted in the URL (lands in logs) | Fixed: `timingSafeEqual`; header-only cron auth |
| L2 | Auth | Case-sensitive staff email lookup | Fixed (exact match first, then a unique case-insensitive match) |
| L10 | Ops | Seed scripts could run against production | Fixed: refuse when `NODE_ENV=production` unless explicitly allowed |
| S1 | Secrets | Public repository; an old commit hard-coded a full database connection string (owner role, password) in source. It remains in history | **Open — rotate the password now** (Neon → Roles → reset), on every branch/project that shares the role; prefer a least-privilege role for the app |
| S2 | Secrets | Local `.env`: `NEXTAUTH_SECRET` is the public placeholder from the old `.env.example`; `JWT_SECRET` matches the placeholder pattern; `CRON_SECRET` missing. The app refuses to boot in production with these, so this matters only if `SKIP_ENV_VALIDATION=1` is set somewhere | Open — generate real values per environment; confirm Vercel doesn't set `SKIP_ENV_VALIDATION` |
| H12 | AuthZ / billing | `markInvoiceAsPaid` (superadmin) | Superadmin-only in the action and closed to others by `proxy.ts` (`/tenants`); now idempotent and audit-logged |
| H1, H2 | Integrity | Server trusted client tax, product type and unbounded discount | Fixed: server recomputes from the catalog |
| H8, M1 | Payments | Webhook read the amount from the wrong object; duplicate deliveries raced | Fixed: payment entity amount; advisory lock per subscription; our record's tenant is authoritative |

## Controls reviewed and found adequate

- **Password storage:** bcrypt (cost 10) for staff and customers.
- **Session management:** NextAuth JWT cookies (httpOnly, secure in production) revalidated about
  every 30 s; staff web sessions end after 24 h without use; `tokenVersion` and `sessionsValidAfter` revoke old tokens (the account menu's "Log out of all devices" sets the latter); mobile JWTs are checked
  against the same state.
- **Login abuse:** per-IP and per-email rate limits on web login; rate limits on mobile login,
  sign-up, password reset.
- **SQL injection:** Prisma parameterizes queries; the few raw queries use tagged templates
  (`$queryRaw` / `$executeRaw`), never string concatenation.
- **XSS:** React escapes output; no `dangerouslySetInnerHTML` with user input was found on staff
  or storefront pages; email templates escape user values.
- **CSRF:** NextAuth uses a CSRF token for credential sign-in; server actions are POST with
  Next.js origin checks; cookie APIs are same-origin (no CORS headers outside `/api/mobile/*`).
- **SSRF:** the server fetches no user-supplied URLs. Uploads go server → Cloudinary SDK.
- **Open redirects:** sign-in callback URLs are limited to the app's own origin by NextAuth.
- **Uploads:** staff-only, 5 MB cap checked before parsing, type from magic bytes, rate-limited.
- **Webhook:** HMAC-SHA256 over the raw body, constant-time compare; missing secret = reject;
  simulation refused in production.
- **Secrets:** server-only env vars; only `NEXT_PUBLIC_SITE_URL` is exposed to the browser.
  Production refuses to start with missing or placeholder secrets (`lib/env.ts`).
- **Logs:** structured logger redacts secret-like keys (`lib/logger.ts`, unit-tested); route
  errors return generic messages, with details only in logs.
- **Headers:** `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`,
  `Permissions-Policy`, HSTS (`next.config.ts`).
- **Mobile CORS:** `/api/mobile/*` only, configurable origin, no credentials.

## Residual risks and recommendations (in priority order)

1. **Rotate the database password and every credential that was ever committed** (S1, M9). The
   repository is public, so assume they are known. Then consider making the repository private;
   rewriting history doesn't un-leak anything already cloned. *Needs an owner.*
2. **Tenant isolation has no database backstop.** Every query must filter by `tenantId`. Options:
   PostgreSQL row-level security with a per-request tenant setting, or a lint rule / review
   checklist for Prisma calls. Recommended before onboarding many tenants.
3. **Rate limiter is per instance and in memory.** With N instances the effective limit is N×.
   Move to a shared store (e.g. Redis/Upstash) if credential stuffing or order spam appears.
4. **Content-Security-Policy is not set.** Add a CSP (start in report-only mode) — the app loads
   scripts only from itself; images from Cloudinary and Unsplash.
5. **Webhook event ordering.** A very late `subscription.pending` can move an ACTIVE subscription
   to PAST_DUE until the next charge. Compare event timestamps if this shows up in practice.
6. **Revocation latency.** Up to ~30 s (session-state cache) for a removed user or suspended
   tenant to lose access. Acceptable for this product; lower the TTL if needed.
7. **Server-action coverage of `ActionResult`.** Older actions in `customers.ts` and the
   superadmin tenant actions still throw; their messages are masked in production (usability,
   not security).

Not verified (no access): production secret values and their rotation history, Neon role
permissions, Vercel/hosting access control, Razorpay dashboard webhook configuration. Production
reports payments in simulation mode and email not configured (`/api/health`, 2026-12-23).
