# UI/UX Redesign Report: Website Studio and tenant websites

For the CafeOS team. Covers the 2026-12-24 Website Studio pass: what was redesigned, the problems
found, the design decisions, and what is left. The earlier whole-app redesign is in
[UI_UX_AUDIT.md](UI_UX_AUDIT.md).

## Scope

This pass covers everything a cafe's customers see on its website, and everything the owner uses
to build it.

**Redesigned or new:**

| Area | Pages and components |
|---|---|
| Public cafe website (6 themes) | home, menu (category navigation, search, cards), About, Contact (cards, form, map), disabled-page message, header and mobile menu, announcement bar, footer |
| Ordering on the cafe website | cart drawer, sign-in and guest checkout dialog, order confirmation, floating cart button. They now take the full theme (colours, fonts, shapes), not just the primary colour |
| Order tracking | `/track/...` renders inside the cafe's theme for Studio sites |
| Website Studio (owner) | overview, themes, brand identity, pages and sections, website content, menu and categories, offers, settings, preview and publish; toolbar with status, page picker, device switch; phone layout with Edit / Preview |
| Guided setup | 7-step wizard with progress bar and resume |
| Theme gallery | cards with real desktop and phone screenshots, category filters, full-site preview dialog with device switch |
| Public showcase | `/website-themes` (gallery, comparison table, capabilities), demo restaurant sites, demo customizer |
| Superadmin | `/admin/themes` catalog (usage counts, plans per theme, on/off switch); plan editor split into Studio and classic theme groups |
| App navigation | "Website Studio" replaces "Website builder" in the owner sidebar; "Website themes" added for superadmin; the dashboard's visitors card links to the Studio |

**Not in this pass:** the light-touch app pages listed in UI_UX_AUDIT.md (team, expenses,
discounts, units, barcodes, tables & QR, settings, bulk inventory, product forms, superadmin
plans, coupons and audit logs) keep their earlier layouts. So do dark mode, the customer account
pages (`/customer/...`) and the Flutter apps.

## Problems found

### In the old website builder (before this work)

- Its 7 themes share one set of section components, so they looked alike.
- Every save went straight to the live site; there was no draft, publish step or undo.
- The theme picker showed only a name and a line of text, with no picture.
- Switching theme could replace the owner's sections with the theme's defaults.
- Order tracking used fixed CafeOS colours. Cart and checkout took only the primary colour.

### Found and fixed during visual QA of the new work

Each of these was found in screenshots or browser runs, fixed, and re-checked:

| Problem | Where | Cause | Fix |
|---|---|---|---|
| Second hero button nearly invisible (white text on cream, dark text on a dark photo) | 4 of 6 themes | the site's button style set the text colour and outranked the button's own colour class | ghost buttons no longer get the solid button colours |
| "Order now" in the header never hid on phones, so restaurant names were cut to "Brew & …", "Green …" | all themes on phones | unlayered `.s-btn { display }` beat Tailwind's `hidden` | button styles moved into Tailwind's components layer, so utility classes win as intended |
| Long names still cut off ("Saffron Courty…", "ATELIER BAKEH…"); "CART (0)" wrapped onto two lines | Royal, Heritage, Minimal on phones | name sizes and letter spacing tuned for desktop only | smaller name size and tighter spacing below 640 px; cart icon instead of text on phones |
| Page wider than the phone screen (2–19 px sideways scroll) | Royal, Heritage, Minimal at 375 px | long email and address text forced the contact cards wider than the column | single-column grid with `min-w-0`; long words wrap |
| Blurry Cozy Cafe hero (out-of-focus plant) and Cappuccino photo cropped to the blurry part | Cozy Cafe | stock photo choice and centre crop | new latte-art hero; Cappuccino re-cropped to the cup |
| Each Edit → Preview switch on a tablet or phone reloaded the whole preview and lost the page | Website Studio below 1024 px | the preview iframe unmounted while hidden | keep the iframe mounted once loaded |
| Screen readers heard "featured featured" | product picker hint | icon label repeated the visible word | icon hidden from screen readers |
| A theme's default announcement made a claim ("Hot combos every day") on real cafes' sites | Urban Fast Food | demo copy used as the theme default | neutral default; the claim stays on the demo only |

## Design decisions

1. **Themes differ in structure, not just colour.** Each theme has its own hero composition, header
   layout, card design, type pairing and ornaments. Every theme still renders the same data
   through the same components, so features never differ by theme.
2. **The editor shows the real site.** The preview is the actual website in an iframe at real
   device widths (1280 / 820 / 390 px), scaled to fit, so what the owner sees is what customers
   get.
3. **Structured, not free-form.** Owners reorder, hide and configure sections with presets
   (layout, background, spacing). No drag-anywhere canvas and no custom CSS, so every site stays
   responsive, accessible and safe.
4. **Drafts by default.** Nothing goes live without Publish. A checklist blocks publishing
   without the essentials. Restore previous version is one click.
5. **CafeOS branding stays separate.** The editor uses the CafeOS app's design system. The cafe's
   website uses only the cafe's theme, with no CafeOS logo or colours.
6. **Guardrails, not warnings.** Colour pairs with poor contrast trigger a warning and a checklist
   item. Fonts come from tested pairs, and URLs and colours are validated.
7. **Honest demos.** Demo restaurants use `.example` emails and `00000` phone numbers, the cart
   says it's a demo, and nothing claims features that don't exist.

## Accessibility

- All editor controls have labels. Switches use `role="switch"`, segmented choices use
  radiogroups, dialogs use `role="dialog"` / `alertdialog` and close with Escape.
- Keyboard: every control is reachable. Ctrl/Cmd+S saves.
- Public sites have a visible focus ring in the theme's accent colour, `aria-current` on the active
  page, a labelled cart button with its item count, and the menu category tabs as a `tablist`.
- Contrast is checked live in Brand identity (WCAG ratio), but owners can still choose a
  low-contrast pair after the warning.

Not done: a full screen-reader walkthrough and an automated accessibility audit.

## Responsive results

From the browser runs in [THEME_TEST_REPORT.md](THEME_TEST_REPORT.md):

- Six demo sites (home, menu, About, Contact) at 375, 768 and 1440 px: no sideways scrolling.
- A published cafe site (5 public pages) at 375, 768 and 1440 px: no sideways scrolling.
- Website Studio at 1440, 1024, 768 and 375 px: no sideways scrolling. Edit / Preview switching
  works on narrow screens.

Not checked: real phones and tablets (only browser emulation).

## Screenshots

- Theme previews (desktop 1200x750, phone 390x844): `public/themes/shots/`, also shown in the
  theme gallery.
- Website Studio and published-site screenshots: `docs/ui/website-studio/`.
