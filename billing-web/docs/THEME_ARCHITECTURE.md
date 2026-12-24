# Website Studio — Theme Architecture

For developers working on tenant websites. How a theme is defined, stored, rendered and versioned,
and how to add a new one.

## One renderer, six themes

A theme is **data, not code**. All six themes render through the same React components, so
ordering, the cart, every section and every page work identically in each. The themes are different
designs, not recolours. Each theme sets:

| Layer | Where | What it decides |
|---|---|---|
| Design tokens | `StudioTheme.appearance` | 9 colours, heading and body font, text size, corner rounding, button style, card style |
| Layout defaults | `header`, `menu`, `footer`, `hero` | header layout (centered / classic / bar / airy / stacked / editorial), hero layout (cinematic / split / promo / fresh / banner / editorial), menu layout (grid / list / big photos / compact) and category navigation, footer layout |
| Section order | `sectionOrder` | which homepage sections show by default, and their order |
| Skin | `skin` | the theme's character that tenants can't change: product card design, heading treatment, ornaments (Royal gold hairlines, Heritage borders, Urban marquee and skewed panel, and so on) |
| Palettes | `palettes` | curated colour sets offered in Brand identity |

The theme definitions live in [lib/website/studio/themes.ts](../lib/website/studio/themes.ts).
The renderer reads the skin from `data-skin` on the site root, and the CSS for skins lives in
the `.studio-site` block of [app/globals.css](../app/globals.css).

| Theme | Skin | Hero | Header | Menu | Fonts (heading / body) | Shape |
|---|---|---|---|---|---|---|
| Royal Dining | royal | `cinematic`: full-screen photo | `centered`, transparent over the hero | list + tabs | Playfair Display / DM Sans | square corners, sharp buttons, flat cards |
| Cozy Cafe | cozy | `split`: text beside a rounded photo with a floating dish card | `classic` | grid + pills | Fraunces / Nunito | extra-round corners, pill buttons, raised cards |
| Urban Fast Food | urban | `promo`: skewed colour panel, price badge, category marquee | `bar` with announcement strip | big-photo grid + pills | Bebas Neue / Poppins | heavy type, offset-shadow buttons |
| Fresh Organic | fresh | `fresh`: round photo with soft colour blobs | `airy` | grid + tabs | Outfit / DM Sans | pill buttons, bordered cards |
| Indian Heritage | heritage | `banner`: framed card over a photo | `stacked`: contact strip, centred name, nav row | list + pills | Marcellus / Lora | bordered cards, ornamental dividers |
| Modern Minimal | minimal | `editorial`: large headline above a full-width photo | `editorial`: letter-spaced name, hairline | grid + tabs | DM Serif Display / Inter | square corners, sharp buttons, flat cards |

## Code map

```
lib/website/studio/
  types.ts      SiteConfig, SiteData and section types (the single config shape)
  themes.ts     the 6 theme definitions, plan mapping, recommendations
  fonts.ts      the font presets (next/font families; no arbitrary font URLs)
  defaults.ts   buildDefaultSiteConfig, applyTheme, normalizeSiteConfig (repairs bad input)
  schema.ts     zod schema: strict objects, safe URLs, hex colours, length limits
  checks.ts     publishProblems (what must be filled in before publishing)
  tokens.ts     config -> CSS variables (--site-*), contrast checks
  storage.ts    config <-> Website columns; isStudioPublished
  server.ts     loadStudioState, getSelectableThemes, theme availability
  demo.ts       six demo restaurants (Urban Crust Cafe and others)
  messages.ts   postMessage names for the editor <-> preview frame
lib/actions/websiteStudio.ts   saveWebsiteDraft, publishWebsite, discardWebsiteDraft,
                               rollbackWebsite, setThemeAvailability

components/website/studio/
  SiteRenderer.tsx   entry point: mode 'live' | 'preview' | 'demo'
  SiteContext.tsx    config, data, page navigation, links
  Chrome.tsx         SiteFrame (CSS variables + fonts), header, announcement, footer
  Pages.tsx          Home, Menu, About, Contact pages
  ProductCard.tsx    the menu card (grid / big photos / list / compact x skin)
  sections/          Hero, Products (featured, popular, categories, menu), Info (offers,
                     about, gallery, hours, contact, location, social), Shell (section wrapper)
  PreviewFrame.tsx   the page inside the editor's iframe; also /studio-preview and demo sites
  ThemeShowcase.tsx  the public theme gallery
  editor/            StudioClient (the editor), SetupWizard, ThemeGallery, DevicePreview,
                     controls, panels/ (one per Studio tab)
```

Pages that use it:

| Route | Who | Renders |
|---|---|---|
| `/site/[tenantId]`, `/shop`, `/about`, `/contact` | public | published config, `mode="live"` |
| `/track/[tenantId]/[orderId]` | public | order tracking wrapped in the cafe's theme |
| `/website-studio` | store owner | the editor |
| `/studio-preview` | store owner | the saved draft, `mode="preview"` |
| `/website-themes` | public | theme showcase |
| `/website-themes/[id]` | public | demo restaurant site, `mode="demo"` |
| `/website-themes/[id]/customize` | public | the editor in demo mode: nothing saves |
| `/admin/themes` | superadmin | theme catalog and availability |

## The config

Everything a tenant can change is one `SiteConfig` object (see `types.ts`): `theme`,
`themeVersion`, `brand`, `appearance`, `header`, `sections[]`, `menu`, `footer`, `contact`,
`pages`, `seo`, `meta`. Products and categories are **not** in it. The renderer reads them live
from the tenant's own `Product` table, so the website never has a second copy of the menu.

Rules every config passes through:

1. **`siteConfigSchema` (zod) on the server**, on every save and publish. Objects are strict
   (unknown keys rejected). Colours must be `#RRGGBB`. Image and link URLs must be `http(s)://`
   or site-relative, so `javascript:` and `data:` are rejected. The editor's link fields ask for
   `https://`. The server also accepts `http://` so that older photo links on a cafe's profile
   don't block saving. Fonts come from a fixed preset list,
   and text has length limits. There is no field that takes CSS, HTML or script.
2. **Size limit:** 300 KB per config.
3. **Plan check:** the theme must be one the tenant's plan allows, and switched on by the
   superadmin. The theme already live is always allowed.
4. **`normalizeSiteConfig`** runs before rendering anything that came from storage or from the
   editor's postMessage. Missing or invalid parts fall back to theme defaults, so an old or broken
   config still renders.

Colours reach the page only as CSS custom properties (`--site-primary` and so on) set by
`siteCssVars()`. Components use `var(--site-*)` classes, never tenant strings in `className` or
`style`.

## Storage

See [WEBSITE_STUDIO_DOCUMENTATION.md](WEBSITE_STUDIO_DOCUMENTATION.md#storage) and
[DATABASE_CHANGELOG.md](DATABASE_CHANGELOG.md). In short:

- **Draft:** `WebsiteDraft.config`, one row per tenant.
- **Published:** spread over the existing `Website` columns (`theme`, `appearance`, `sections`,
  `businessInfo`, `seo`, `pages`), so the customer app and every older reader keep working. The
  Studio-only parts sit under `appearance.studio`, and `appearance.studio.schemaVersion` marks a
  Studio site (`isStudioPublished`).
- **Undo:** `Website.previousPublished` holds the version that was live before the last publish.

## Preview

The editor shows the site in a same-origin `<iframe>` (`/studio-preview?embed=1` for real
tenants, `/website-themes/<id>?embed=1` in demo mode). Edits travel by `postMessage`:

- **Editor to frame:** `{ source: 'cafeos-studio', type: 'config' | 'page' | 'scrollTo', ... }`
- **Frame to editor:** `{ source: 'cafeos-studio-preview', type: 'ready' | 'page' }`

Both sides check `event.origin` and `event.source`. The frame runs the incoming config through
`normalizeSiteConfig` before rendering. Because nothing reloads, a colour or font change shows
immediately.

In `preview` and `demo` mode, `SiteRenderer` wraps the site in a `CartProvider` with `demo` set.
That cart never calls the order, sign-in or table APIs. Checkout shows a demo confirmation and
creates nothing.

## Versioning

Each theme has a `version`, stored on publish as `Website.themeVersion`. All themes are version 1
today. If a future change would alter how existing sites look (not just fix a bug), bump the
version and keep the old output for sites published on the old version. A theme update must never
silently restyle a live site.

Switching a theme off in `/admin/themes` hides it from the gallery for new choices only. Sites
already using it keep rendering and can still be edited and republished on it.

## Adding a theme

1. Add the id to `STUDIO_THEME_IDS` in `types.ts`, and a skin name to `ThemeSkin` if it needs one.
2. Add its definition to `STUDIO_THEMES` in `themes.ts`: tokens, header, menu, footer, hero
   layout, section order, 2–3 palettes, features and categories. Fonts must come from `fonts.ts`.
   To add a font, add it to `fonts.ts` and `siteFonts.ts`.
3. If it needs a new hero layout or card design, add the variant to the hero `layout` enum in
   `types.ts` and `schema.ts`, and implement it in `sections/Hero.tsx` or `ProductCard.tsx`. Put skin
   ornaments in the `.studio-site[data-skin="…"]` CSS.
4. Add a demo restaurant to `demo.ts` (realistic INR prices, `.example` email, `00000` phone).
5. Add photos to `public/themes/media/` as `.webp` (1600px wide for heroes, 640x480 for dishes)
   and credit them in [DEMO_SHOWCASE_GUIDE.md](DEMO_SHOWCASE_GUIDE.md).
6. Capture `public/themes/shots/<id>-desktop.jpg` (1200x750) and `-mobile.jpg` (390x844).
7. Map it in `recommendThemes`, and in `CLASSIC_TO_STUDIO` / `STUDIO_FILL_ORDER` if relevant.
8. Run `npm test`. The unit tests check that every theme builds a valid config, that the demo is
   valid and isolated, and that themes stay distinct from each other.

No database change is needed. Availability defaults to "on" until the superadmin switches it off.
