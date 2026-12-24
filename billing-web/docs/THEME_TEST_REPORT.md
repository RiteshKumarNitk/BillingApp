# Website Studio — Test Report

For the CafeOS team. What was tested on branch `feature/website-studio`, how, and the results.
Everything ran on 2026-12-24 against a production build (`npm run build && next start`) and a
**throwaway local PostgreSQL 17 database**. Nothing ran against staging or production.

## Summary

| Check | Result |
|---|---|
| Type check (`tsc --noEmit`) | pass |
| Production build | pass, no warnings |
| Unit tests (`npm test`) | **57 / 57** (44 existing + 13 new) |
| Website Studio browser tests | **45 / 45** (details below) |
| Existing regression suite (`scripts/qa/regression.cjs`) | **71 / 71** |
| Existing feature checks (`scripts/loadtest/features.cjs`) | **41 / 41** |
| Existing server-action checks (`scripts/loadtest/actions.cjs`) | **17 / 17** |
| Existing concurrency checks (`scripts/loadtest/concurrency.cjs`) | **13 / 13** |
| Migration from scratch (`prisma migrate deploy`) + drift check | pass, no drift |
| ESLint, new files | 0 errors; 16 warnings, all `<img>` (deliberate: owners can link images from any https host) |
| ESLint, the 18 existing files this branch changes | same counts as `main` in every file |

## Test data

- **Database:** a local Docker container with all migrations applied, the five demo cafes from the
  promo-video seed, a superadmin, and the load-test dataset at a reduced scale (needed by the
  existing suites).
- **Tenants:** two test cafes with different themes: Saffron Sips (published Royal Dining) and
  Brewtown (published Urban Fast Food / Fresh Organic across runs). A third, Green Bowl, has no
  website, for the guided setup.
- **Browser:** headless Chrome through the DevTools protocol.

## Browser tests

The script signs in as each role, drives the real UI, and checks the result in the page *and* in
the database.

**Run history (all on the final code):**

- **Full run, phases A–E:** 44/45. C3 failed on a test bug: it assumed the second cafe's live theme
  was Urban, but C2 had published Fresh Organic. The app behaved correctly (it locked the 3
  themes outside the plan). After fixing the test, phase C re-ran 3/3.
- **Phase B again** after clearing dead photo links from the test data: 24/24.

### A — Public showcase and demos (11)

| ID | Check | Result |
|---|---|---|
| A1 | Theme gallery lists 6 themes; the Fast Food filter leaves 1 | pass |
| A2 ×6 | Each demo site renders its own skin; home, menu, About and Contact have no sideways scroll at 375, 768 and 1440 px | pass (all 6) |
| A3 | Desktop and phone screenshots of every theme | pass (18 captures) |
| A4 | Demo cart: checkout shows the demo confirmation; **order count unchanged** in the database | pass |
| A5 | Demo customizer: colour change shows live; no Save or Publish; upload disabled | pass |
| A6 | `/studio-preview` and `/website-studio` redirect signed-out visitors to sign-in; theme photos load publicly | pass |

### B — Owner flow on a cafe with a classic site (24)

| ID | Check | Result |
|---|---|---|
| B1 | Studio opens with "Classic site live" status and notice | pass |
| B2 | Themes tab: 6 themes, filters, full preview dialog opens and closes | pass |
| B3 | Apply Royal Dining: preview switches instantly, "Unsaved changes" shows | pass |
| B4 | Device switch: phone frame 390 px, tablet 820 px | pass |
| B5 | Primary and secondary colour changes reach the preview | pass |
| B6 | Heading font change reaches the preview (computed font family) | pass |
| B7 | Logo set by link appears in the preview header | pass |
| B8 | Banner headline edit reaches the preview | pass |
| B9 | Hiding a section removes it from the preview (10 → 9) | pass |
| B10 | Move buttons reorder sections | pass |
| B11 | Menu layout change re-renders the menu page | pass |
| B12 | Save draft: draft stored in `WebsiteDraft`; **live site still classic** | pass |
| B13 | Draft persists after reload | pass |
| B14 | Owner's draft preview page shows the draft with the draft banner | pass |
| B15 | Publish: home, menu, About, Contact and order tracking all use the new theme | pass |
| B16 | Published pages: no sideways scroll at 375, 768, 1440 px | pass |
| B17 | Live cart: a guest order goes through on the Studio site (orders +1) | pass |
| B18 | Classic builder API refuses to overwrite the Studio site (409) | pass |
| B19 | `/website-builder` redirects to Website Studio | pass |
| B20 | Restore previous version → classic site back; again → Studio site back | pass |
| B21 | Reset theme design restores theme colours and keeps content | pass |
| B22 | Discard draft: draft deleted, editor back to the published site | pass |
| B23 | Studio at 1440, 1024, 768, 375 px: no sideways scroll; on narrow screens Edit ↔ Preview reuses the loaded preview | pass |
| B24 | Products, sales and website rows unchanged by all of the above (17 products, 1189 sales, 1 Website row) | pass |

### C — Second tenant and plans (3)

| ID | Check | Result |
|---|---|---|
| C1 | The second cafe's Studio shows only its own name, products and data | pass |
| C2 | The second cafe publishes a different theme; the first cafe's site is unchanged | pass |
| C3 | On a 2-theme plan (two classic ids → Cozy Cafe + Modern Minimal), the other themes show "Not on your plan" except the one already live. **The server refuses to save a draft forced onto a locked theme.** Plan restored afterwards | pass |

### D — Superadmin (4)

| ID | Check | Result |
|---|---|---|
| D1 | `/admin/themes` lists 6 themes with live and draft counts | pass |
| D2 | Switch a theme off (with confirmation) and on again; stored in `WebsiteThemeSetting` | pass |
| D3 | Plan editor shows the Website Studio theme group | pass |
| D4 | Superadmin opening Website Studio gets their platform tenant's Studio, not an error | pass |

### E — Guided setup on a cafe with no website (3)

| ID | Check | Result |
|---|---|---|
| E1 | Setup starts automatically at step 1 of 7 | pass |
| E2 | Progress saved (step and business type in the draft); after reload it resumes at step 3 | pass |
| E3 | Steps through to 7 and publishes; the public site is live with the chosen theme | pass |

## The brief's 28 test cases

| # | Case | Covered by | Status |
|---|---|---|---|
| 1 | Open theme gallery | A1, B2 | pass |
| 2 | Preview every theme | A2 (all 6), B2 | pass |
| 3 | Switch desktop / mobile preview | B4, B23 | pass |
| 4 | Apply a theme | B3 | pass |
| 5 | Change primary colour | A5, B5 | pass |
| 6 | Change secondary colour | B5 | pass |
| 7 | Change typography | B6 | pass |
| 8 | Upload a logo | B7 (by link) | **partly**: upload goes to Cloudinary, which has no keys locally; image links tested |
| 9 | Change hero banner | B8 (headline) | **partly**: headline tested in the browser; banner image by link uses the same field as B7 |
| 10 | Edit website content | B8, E2–E3 (wizard content step) | pass |
| 11 | Change menu layout | B11 | pass |
| 12 | Hide a section | B9 | pass |
| 13 | Reorder sections | B10 | pass |
| 14 | Save draft | B12 | pass |
| 15 | Refresh and verify persistence | B13, E2 | pass |
| 16 | Preview draft | B14 | pass |
| 17 | Publish website | B15, E3 | pass |
| 18 | Open public website | B15, B16 | pass |
| 19 | All pages inherit the theme | B15 (5 pages incl. order tracking) | pass |
| 20 | Switch to another theme | B3, C2 | pass |
| 21 | Existing tenant data intact | B24 | pass |
| 22 | Reset theme settings | B21 | pass |
| 23 | Tenant isolation | C1, C2; every action takes the tenant from the session | pass |
| 24 | Mobile responsiveness | A2, B16, B23 | pass (browser emulation) |
| 25 | Cart and checkout still work | B17 (live), A4 (demo) | pass |
| 26 | Existing POS functionality | regression 71/71, concurrency 13/13 | pass |
| 27 | Existing product management | regression (product checks), features 41/41 | pass |
| 28 | No duplicate data | B24 (one Website row), A4 (no demo orders) | pass |

## Unit tests added (`tests/unit/websiteStudio.test.ts`, 13)

- Every theme builds a valid config.
- Themes are structurally distinct.
- Demo sites are valid and use only demo data.
- Urban Crust Cafe has the requested items and prices.
- Script and `javascript:` injection is rejected.
- `normalizeSiteConfig` repairs a broken config.
- `applyTheme` keeps content.
- Section and theme resets.
- Storage round-trip (config → columns → config).
- Classic rows are not taken for Studio sites.
- Plan mapping.
- Publish checks.
- Contrast warnings.

## Bugs found by these tests

All were fixed and re-tested; see `BUG_REPORT.md` (WS1–WS10) and `UI_UX_REDESIGN_REPORT.md`.
Test-script bugs (wrong button text, case-sensitive checks, a hard-coded theme, waiting for a
hidden preview) were fixed in the script, never by weakening a check.

## Not tested

- **Image upload** (Cloudinary keys not available locally).
- **Real phones and tablets.** Only browser emulation was used.
- **Staging or production:** neither the migration nor the code has run there.
- **Screen readers:** no full walkthrough and no automated accessibility audit.
- **Load on the new pages:** the existing load test wasn't re-run. A publish writes one row. The
  public pages read the same tables as before (tenant, website, products) and add no new tables
  to the visitor path.
- **Two people editing the same site at once:** the optimistic lock is in place but has no
  browser test.
