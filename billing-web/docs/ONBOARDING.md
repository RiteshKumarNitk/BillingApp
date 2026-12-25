# Cafe onboarding

How a new cafe gets onto CafeOS, from sign-up to its first bill, and what the superadmin does at
each step. CafeOS is for cafes only: every new business is a cafe (`businessType = CAFE`).

No payments are taken anywhere in onboarding. Approval starts the existing free trial or free plan
(`ensureStarterSubscription`); the plans page keeps its current test-mode checkout.

## The flow

| Step | Who | Where | What happens |
|---|---|---|---|
| 1. Sign up | Owner | `/auth/register` → `POST /api/register` | Cafe created as `PENDING`, type `CAFE`. Mobile number required (Indian mobile, stored as `+91XXXXXXXXXX`); GSTIN optional but checked (format and check digit). Superadmins are emailed. The page then explains what happens next. |
| 2. Tries to sign in early | Owner | `/auth/login`, app login | After the password is checked: "Your cafe is being reviewed…". Wrong password still says "Invalid email or password", so nothing is revealed to strangers. |
| 3. Review | Superadmin | `/tenants?status=PENDING` → `/tenants/[id]` | Application panel: owner and cafe details, GSTIN check, possible duplicates (same name, phone, GSTIN or email), call and WhatsApp buttons. |
| 4a. Approve | Superadmin | same page | `PENDING`/`REJECTED` → `ACTIVE`, starter plan started, audit `TENANT_APPROVED`, owner emailed (when SMTP is set up). The screen offers a WhatsApp message to the owner either way. |
| 4b. Reject | Superadmin | same page | Reason required (10–500 characters; ready-made reasons offered). `PENDING` → `REJECTED`, audit `TENANT_REJECTED` with the reason, owner emailed. The owner sees the reason when signing in. A rejected cafe can still be approved later. |
| 5. Setup checklist | Owner (and Manage Users) | Dashboard | Steps and progress; folds away for a week with "Hide for now"; disappears when the required steps are done. |
| 6. Follow-up | Superadmin | **Platform → New cafe setup** (`/admin/onboarding`) | Cafes from the last 90 days: setting up (least progress first), waiting for approval, set up. Progress, what's left, last bill, call and WhatsApp. |

A superadmin can also add a cafe directly: **Cafes & tenants → Add** (`/tenants/add`). It is active
at once on the plan picked there (the list is the active plans from **Subscription plans**, with
their real price and trial); the owner gets a set-password link (default) or a password the
superadmin types.

## Setup checklist

`lib/onboarding/setupProgress.ts` (pure, unit tested) and `lib/onboarding/setupFacts.ts` (queries).

| Step | Done when | Link |
|---|---|---|
| Cafe phone and address | both filled in | `/settings` |
| UPI ID for bills | `Shop.upiId` set | `/settings#bill-details` (new **Bill details** section: UPI ID and bill footer) |
| Menu, at least 5 items | 5 products | `/products/import` |
| Tables and QR codes | 1 table | `/tables` |
| Invite staff *(optional)* | 1 non-owner user | `/users` |
| Publish the website | Website Studio site published | `/website-studio` |
| First bill | 1 transaction | `/billing` |
| Discover post in the app *(optional)* | 1 Discover post | in the CafeOS app |

Progress counts the 6 required steps. Until the first bill, the cafe billing screen shows a
three-step guide (`components/onboarding/FirstBillGuide.tsx`).

## Menu import

`/products/import` (needs Create Product), button **Import menu** on the Products page.

- **Upload:** CSV (comma, semicolon or tab) or Excel `.xlsx`, first sheet. Read in the browser
  (`lib/onboarding/xlsxReader.ts` unpacks the file with `DecompressionStream`; no library added).
  Old `.xls` files are refused with a message to save as `.xlsx` or CSV.
- **Columns** (matched by common names, any order): Name and Price required; Category, GST %,
  Veg / Non-veg, Description, Price includes GST optional. **Download template** gives a CSV.
- **Starter cafe menu:** 20 common items (coffee, tea, snacks, sandwiches, desserts) at 5% GST, to
  edit before importing.
- **Preview:** every row is editable and checked (name, price ≥ 0, GST 0/5/12/18/28, veg mark).
  Rows with problems are held back; names already on the menu or repeated are skipped, never
  overwritten. At most 500 rows at a time.
- **Saving:** `importMenuItems` (`lib/actions/menuImport.ts`) checks every row again on the server,
  creates simple items that are **always available** (no stock counting), and writes an audit row
  `MENU_IMPORTED`.

## Password links

Used for: a new owner added by the superadmin, invited staff, and password resets made by the owner
(for staff) or the superadmin (for an owner). Also the public **Forgot password?** page.

- **Token** (`lib/auth/passwordLinkToken.ts`, pure): `payload.signature`, HMAC-SHA256 with a key
  derived from `NEXTAUTH_SECRET` (fallback `JWT_SECRET`). The payload holds the user id, purpose
  (`invite` 7 days, `reset` 24 hours), expiry and a fingerprint of the account's current password
  hash. No database table, no migration.
- **Single use:** setting a password changes the hash, so the fingerprint no longer matches and the
  link says "already used". The save is a compare-and-set on the old hash.
- **Effect:** the new password is bcrypt-hashed, and `tokenVersion` and `sessionsValidAfter` sign
  the account out everywhere. Audit `PASSWORD_SET_WITH_LINK`.
- **Who can make one:** the superadmin for any cafe account; an owner or a manager with Manage Users
  for their own staff, not for the owner or themselves (`createPasswordLinkForUser`, audit
  `PASSWORD_LINK_CREATED`, 20 per hour per person). Superadmin accounts never get links.
- **Rotating `NEXTAUTH_SECRET`** makes every open link stop working (and signs everyone out).
- **Showing the link:** until SMTP is set up nothing is emailed, so the screen shows the link with
  Copy, WhatsApp and "Email from my app" (`components/onboarding/ShareLinkPanel.tsx`). Once SMTP is
  configured the link is also emailed.
- **Forgot password** (`/auth/forgot-password`): always answers the same whether the email exists.
  Without SMTP it says email isn't set up and tells staff to ask their owner (owners: write to
  support). Limits: 5 per 15 minutes per address, 3 per hour per email.

## Trial ending

Owners see a bar at the top of every page when a free trial has 7 days or less left
(`trialEndingNotice` in `lib/onboarding/rules.ts`, `components/onboarding/TrialBanner.tsx`), with
**See plans** (`/settings/billing`) and **Talk to us**. Staff don't see it.

## Emails

New templates in `lib/mail.ts`: `TenantApproved`, `TenantRejected`, `PasswordLink`. They are only
sent when `SMTP_HOST`, `SMTP_USER` and `SMTP_PASS` are set (`isEmailConfigured()`); otherwise the
screens say so and offer WhatsApp. Production has no SMTP yet (see `PRODUCTION_READINESS.md`).

## Data

No migration. Statuses used on `Tenant.status`: `PENDING`, `ACTIVE`, `INACTIVE`, and the new
`REJECTED` (the column is a plain string). The rejection reason lives in the audit log.

## Testing locally

`npm test` covers the rules, links, checklist and import parsing (`tests/unit/onboarding.test.ts`,
`tests/unit/menuImport.test.ts`). The browser run is described in `QA_TEST_REPORT.md`.
