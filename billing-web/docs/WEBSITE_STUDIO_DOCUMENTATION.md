# Website Studio

For the CafeOS team: what Website Studio is, how it works end to end, how it is secured, and how
to run it locally. For owners, see [TENANT_WEBSITE_SETUP.md](TENANT_WEBSITE_SETUP.md) and
[THEME_CUSTOMIZATION_GUIDE.md](THEME_CUSTOMIZATION_GUIDE.md). For theme internals, see
[THEME_ARCHITECTURE.md](THEME_ARCHITECTURE.md).

## What it is

Each cafe on CafeOS gets a public website at `/site/<slug>` with its menu, online ordering, About
and Contact pages. Website Studio is where the owner designs that website:

- **6 themes**, each a complete design with a full demo restaurant to preview.
- **A live editor:** settings on the left, the real website on the right, updating as you type, at
  computer, tablet or phone size.
- **Draft → preview → publish:** edits are private until published. Publishing is atomic, and the
  previous version can be restored.
- **Guided setup** for a cafe's first website (7 steps, resumable).
- **A public theme showcase** and a demo customizer for sales.
- **A superadmin theme catalog** to switch themes on or off for the platform.

It replaces the old "Website builder" menu entry. The classic builder still exists for cafes whose
live site was made with it (see [Classic sites](#classic-sites)).

## What was wrong before

Tracing the classic builder's flow (pick theme → edit → save → live site) found:

- **Themes looked alike.** Its 7 themes share one set of section components and differ mainly in
  colours and a few section variants. The code's own comments note that two of them add no
  component code at all.
- **Every save went straight to the live site** (`POST /api/website` upserts the `Website`
  row). It had a live preview inside the editor, but no draft, no separate publish step and no
  undo.
- **No picture of the result:** the theme picker showed a name and a one-line description.
- **Switching theme could replace the owner's sections** with the new theme's defaults.
- **Public pages ignored most of the theme:** order tracking used fixed CafeOS colours, and the
  cart and checkout took only the primary colour (no fonts, background or shapes).
- **Plan limits covered only classic theme ids,** so new themes needed their own rule.

Details: [UI_UX_REDESIGN_REPORT.md](UI_UX_REDESIGN_REPORT.md).

## Who can do what

| Action | Who | Checked where |
|---|---|---|
| Open `/website-studio`, save, publish, discard, restore | the store owner (role `ADMIN`; also `SUPERADMIN` for their own tenant) | page and every server action (`requireOwner`) |
| Open `/studio-preview` (the draft) | the store owner, signed in | page (redirects to sign-in; others get a message) |
| Switch a theme on or off | `SUPERADMIN` | `setThemeAvailability` |
| View `/site/<slug>`, `/website-themes/*` | anyone | public |

Every action takes the tenant id from the signed-in session, never from the request. An owner
can only ever read or write their own tenant's draft and website (tested with two tenants, see
[THEME_TEST_REPORT.md](THEME_TEST_REPORT.md)).

## Flow

```
Owner edits ─▶ config in the browser ─postMessage─▶ preview iframe (renders instantly)
     │
     ├─ Save draft ─▶ saveWebsiteDraft ─▶ validate ─▶ upsert WebsiteDraft
     │
     ├─ Preview ─▶ /studio-preview (renders WebsiteDraft for the signed-in owner)
     │
     └─ Publish ─▶ publishWebsite ─▶ validate + publish checks
                      └─▶ one transaction: write Website columns (+ previousPublished = what was live)
                                           delete WebsiteDraft
                      └─▶ revalidate /site/<id> and /site/<slug>, clear public caches
```

### Server actions (`lib/actions/websiteStudio.ts`)

All return `ActionResult` (`{ ok: true, data } | { ok: false, error }`), with user-readable
errors.

| Action | Does | Guards |
|---|---|---|
| `saveWebsiteDraft(config, baseUpdatedAt)` | upserts the draft | owner; schema; 300 KB limit; theme allowed on plan; **optimistic lock**: refuses if the draft changed since `baseUpdatedAt` ("changed in another tab") |
| `publishWebsite(config, baseUpdatedAt)` | makes the config live | as above, plus `publishProblems`: name, hero headline, phone or email, at least one available product |
| `discardWebsiteDraft()` | deletes the draft | owner |
| `rollbackWebsite()` | swaps the live site with `previousPublished` (Studio or classic) | owner; the stored version must still pass the schema |
| `setThemeAvailability(themeId, isActive)` | upserts `WebsiteThemeSetting` | superadmin; known theme id; at least one theme stays on |

There is no new REST endpoint. The classic builder's `POST /api/website` now returns **409** for a
cafe whose live site is a Studio site, so an old builder tab can't overwrite it.

## Storage

| Data | Where |
|---|---|
| Draft (unpublished) | `WebsiteDraft.config`, one row per tenant |
| Live site | the existing `Website` columns `theme`, `appearance`, `sections`, `businessInfo`, `seo`, `pages`. Studio-only settings go under `appearance.studio` (`schemaVersion` marks a Studio site) |
| Last published, version | `Website.publishedAt`, `Website.themeVersion` |
| Undo | `Website.previousPublished` |
| Theme on/off | `WebsiteThemeSetting` (no row = on) |
| Menu, prices, photos | the tenant's `Product` rows, read live; never copied |

Why the draft isn't on the `Website` row: a `Website` row lists the cafe in the customer app.
Migration details and rollback SQL: [DATABASE_CHANGELOG.md](DATABASE_CHANGELOG.md).

Publishing writes one row in one transaction, so a visitor sees either the old site or the new
one, never a mix. After publishing, the public pages are revalidated and the public menu cache is
cleared, so the new version shows on the next request.

## Preview security

- The draft is never served publicly. `/studio-preview` needs the owner's session and renders only
  that owner's draft. It is `noindex`.
- The editor talks to its preview iframe only on the same origin. Both sides check `event.origin`
  and `event.source`, and the frame normalizes every config it receives.
- In preview and demo mode the cart is sandboxed: no order, sign-in, table or contact-form calls.
- Tenants can't inject code. Colours are validated hex values applied as CSS variables. Fonts come
  from a fixed list. URLs must be `http(s)://` or site-relative (the editor asks for `https://`). Text is rendered as text. No field
  takes HTML, CSS or script.

## Plans and themes

A plan's `allowedThemes` list controls which Studio themes a cafe can pick:

- **empty:** all six;
- **lists Studio theme ids:** exactly those;
- **lists only classic theme ids** (plans written before Website Studio): the same number of
  Studio themes, mapped from the classic ones (see `studioThemesForPlan`). The Starter plan's 2
  classic themes become Cozy Cafe and Modern Minimal.

The plan editor in `/admin/plans` now has separate checkbox groups for Studio and classic themes.
The two groups are checked separately: a plan that ticks only Studio themes leaves every classic
theme open in the classic builder. That matters only for cafes still on a classic site. To limit
those too, tick their classic themes as well.
The theme a cafe already has live always stays usable, even after a downgrade or after the
superadmin switches it off.

## Classic sites

A cafe whose live site was made with the classic builder:

- keeps it live and unchanged;
- sees a notice in Website Studio and can build a Studio site as a draft beside it;
- on publish, the classic site is kept in `previousPublished`, and **Restore previous version**
  brings it back;
- can still open `/website-builder` until they publish a Studio site, after which it redirects to
  Website Studio.

## Theme-aware public pages

Every public page of a Studio site uses the cafe's theme: home, menu, About, Contact, the cart,
checkout, the order confirmation, and order tracking (`/track/...`). A disabled About or Contact
page shows a themed "Page not available" with links home and to the menu.

Customer account pages (`/customer/...`) are shared across cafes and stay in CafeOS branding.

## Running it locally

1. Use a throwaway local PostgreSQL database, never production.
2. `npx prisma migrate deploy` (includes `20261224100000_website_studio_drafts`).
3. `npm run build && npm start`, or `npm run dev`.
4. Sign in as a store owner and open **Website Studio**. Public pages: `/website-themes`,
   `/site/<slug>`.
5. Image upload needs the Cloudinary variables (`CLOUDINARY_*`). Without them, paste an image link
   instead.
6. Tests: `npm test` (unit). The browser end-to-end checks are described in
   [THEME_TEST_REPORT.md](THEME_TEST_REPORT.md).

## Known limitations

- **Offers are display-only.** An offer card doesn't change the price at checkout. Real
  discounts still go through Discounts.
- **Customer account pages** keep CafeOS branding, not the cafe's theme.
- **One-step undo:** only the version before the last publish is kept, not a full history.
- **Image upload not tested locally:** it was not exercised without Cloudinary keys; image
  links were tested.
- **Theme versioning:** all themes are version 1. The mechanism is in place (`themeVersion` is
  stored), but no version-2 renderer exists yet.
- **No collaborative editing:** two people editing at once get "changed in another tab" rather
  than a merge.
