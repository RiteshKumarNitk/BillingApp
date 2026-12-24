import { test } from "node:test";
import assert from "node:assert/strict";
import { STUDIO_THEME_IDS, type SiteConfig, type HeroSectionV2 } from "../../lib/website/studio/types.ts";
import { STUDIO_THEMES, getStudioTheme, studioThemesForPlan } from "../../lib/website/studio/themes.ts";
import { buildDefaultSiteConfig, applyTheme, normalizeSiteConfig, resetAppearance, resetSection } from "../../lib/website/studio/defaults.ts";
import { siteConfigSchema } from "../../lib/website/studio/schema.ts";
import { publishProblems } from "../../lib/website/studio/checks.ts";
import { siteConfigToColumns, columnsToSiteConfig, isStudioPublished } from "../../lib/website/studio/storage.ts";
import { getDemoSite } from "../../lib/website/studio/demo.ts";
import { contrastWarnings, contrastRatio } from "../../lib/website/studio/tokens.ts";

const tenant = { tenantId: "t1", slug: "chai-point", name: "Chai Point", phone: "+91 98765 43210", email: "hello@chai.example", address: "12 MG Road", city: "Jaipur", aboutText: "Since 1998.", tagline: null, products: [] };
const clone = <T,>(v: T): T => structuredClone(v);
const hero = (c: SiteConfig) => c.sections.find((s) => s.type === "hero") as HeroSectionV2;
const valid = (c: unknown) => siteConfigSchema.safeParse(c);

test("every theme's starting template is a valid config", () => {
  for (const id of STUDIO_THEME_IDS) {
    const r = valid(buildDefaultSiteConfig(id, tenant));
    assert.ok(r.success, `${id}: ${r.success ? "" : JSON.stringify(r.error.issues[0])}`);
  }
});

test("six themes really differ: header, hero, menu, footer and fonts are not all the same", () => {
  const sig = STUDIO_THEMES.map((t) => [t.header.layout, t.hero.layout, t.appearance.headingFont, t.footer.layout, t.skin].join("|"));
  assert.equal(new Set(sig).size, 6);
  assert.equal(new Set(STUDIO_THEMES.map((t) => t.hero.layout)).size, 6, "each theme has its own hero composition");
  assert.equal(new Set(STUDIO_THEMES.map((t) => t.header.layout)).size, 6, "each theme has its own header");
});

test("every demo site is valid, uses only demo product ids and fictional contacts", () => {
  for (const id of STUDIO_THEME_IDS) {
    const { data, config } = getDemoSite(id);
    const r = valid(config);
    assert.ok(r.success, `${id}: ${r.success ? "" : JSON.stringify(r.error.issues[0])}`);
    assert.ok(data.products.length >= 6, `${id} has a real-looking menu`);
    assert.ok(data.products.every((p) => p.id.startsWith("demo-")), `${id} product ids are demo-only`);
    assert.ok(data.tenantId.startsWith("demo-"));
    assert.match(config.contact.email, /\.example$/);
    assert.match(config.contact.phone, /00000/);
    assert.equal(config.theme, id);
  }
});

test("Urban Crust Cafe demo has the requested items and INR prices", () => {
  const { data } = getDemoSite("urban-fast-food");
  assert.equal(data.name, "Urban Crust Cafe");
  const price = (n: string) => data.products.find((p) => p.name === n)?.salePrice;
  assert.deepEqual(
    ["Classic Cheese Burger", "Peri Peri Chicken Burger", "Farmhouse Pizza", "Margherita Pizza", "Grilled Sandwich", "Cappuccino", "Cold Coffee", "Chocolate Brownie"].map(price),
    [199, 249, 349, 279, 179, 149, 179, 129],
  );
  for (const cat of ["Burgers", "Pizza", "Sandwiches", "Coffee", "Cold Beverages", "Desserts"]) {
    assert.ok(data.products.some((p) => p.category === cat), `category ${cat}`);
  }
});

test("schema rejects CSS, script and unknown-key injection", () => {
  const base = buildDefaultSiteConfig("cozy-cafe", tenant);
  const bad: [string, (c: SiteConfig & Record<string, unknown>) => void][] = [
    ["colour with CSS", (c) => { c.appearance.colors.primary = "red; background:url(https://x)"; }],
    ["named colour", (c) => { c.appearance.colors.text = "red"; }],
    ["free-text font", (c) => { (c.appearance as unknown as Record<string, string>).headingFont = "Arial;}</style><script>"; }],
    ["javascript: logo", (c) => { c.brand.logoUrl = "javascript:alert(1)"; }],
    ["data: hero image", (c) => { hero(c).data.imageUrl = "data:image/svg+xml,<svg onload=alert(1)>"; }],
    ["protocol-relative link", (c) => { c.contact.mapsLink = "//evil.example/x"; }],
    ["extra customCss key", (c) => { (c as Record<string, unknown>).customCss = "body{display:none}"; }],
    ["extra key in section", (c) => { (hero(c) as unknown as Record<string, unknown>).html = "<b>x</b>"; }],
    ["two heroes", (c) => { c.sections.push({ ...clone(hero(c)), id: "hero-2" }); }],
    ["bad time", (c) => { c.contact.hours.monday = { closed: false, open: "9am", close: "22:00" }; }],
    ["unknown theme", (c) => { (c as Record<string, unknown>).theme = "hacker-theme"; }],
  ];
  for (const [name, mutate] of bad) {
    const c = clone(base) as SiteConfig & Record<string, unknown>;
    mutate(c);
    assert.equal(valid(c).success, false, `should reject: ${name}`);
  }
  const ok = clone(base);
  ok.brand.logoUrl = "https://res.cloudinary.com/demo/image/upload/logo.png";
  hero(ok).data.imageUrl = "/themes/media/cozy-latte.webp";
  assert.ok(valid(ok).success, "https and site-relative images are allowed");
});

test("normalize repairs stored junk instead of rendering it", () => {
  const raw = clone(buildDefaultSiteConfig("royal-dining", tenant)) as unknown as Record<string, unknown>;
  (raw.appearance as Record<string, unknown>).colors = { primary: "expression(alert(1))", text: "#ABC" };
  (raw.appearance as Record<string, unknown>).headingFont = "Comic Sans";
  const n = normalizeSiteConfig(raw, tenant);
  const theme = getStudioTheme("royal-dining");
  assert.equal(n.appearance.colors.primary, theme.appearance.colors.primary);
  assert.match(n.appearance.colors.text, /^#[0-9A-Fa-f]{6}$/);
  assert.equal(n.appearance.headingFont, theme.appearance.headingFont);
  assert.ok(valid(n).success);
  assert.ok(valid(normalizeSiteConfig(null, tenant)).success, "garbage in → valid default out");
});

test("switching theme keeps the tenant's content and swaps the design", () => {
  const c = buildDefaultSiteConfig("cozy-cafe", tenant);
  c.brand.siteName = "Chai Point";
  c.brand.logoUrl = "https://res.cloudinary.com/demo/logo.png";
  c.contact.socialLinks.instagram = "https://instagram.com/chaipoint";
  hero(c).data.heading = "Best chai in Jaipur";
  const ownPhoto = "https://res.cloudinary.com/demo/hero.jpg";
  hero(c).data.imageUrl = ownPhoto;
  const before = JSON.stringify({ brand: c.brand, contact: c.contact, seo: c.seo });

  const r = applyTheme(c, "royal-dining");
  const royal = getStudioTheme("royal-dining");
  assert.equal(r.theme, "royal-dining");
  assert.deepEqual(r.appearance, royal.appearance);
  assert.equal(r.header.layout, royal.header.layout);
  assert.equal(JSON.stringify({ brand: r.brand, contact: r.contact, seo: r.seo }), before, "brand, contact and SEO untouched");
  assert.equal(hero(r).data.heading, "Best chai in Jaipur");
  assert.equal(hero(r).data.imageUrl, ownPhoto, "an uploaded hero photo is kept");
  assert.equal(hero(r).data.layout, royal.hero.layout);
  assert.ok(valid(r).success);

  // A stock theme photo is replaced by the new theme's, so the old style doesn't leak through.
  const stock = buildDefaultSiteConfig("cozy-cafe", tenant);
  assert.equal(hero(applyTheme(stock, "urban-fast-food")).data.imageUrl, getStudioTheme("urban-fast-food").hero.imageUrl);
});

test("resets: appearance back to theme defaults, one section back to its template", () => {
  const c = buildDefaultSiteConfig("fresh-organic", tenant);
  c.appearance.colors.primary = "#123456";
  c.appearance.radius = "none";
  hero(c).data.heading = "Changed";
  const a = resetAppearance(c);
  assert.deepEqual(a.appearance, getStudioTheme("fresh-organic").appearance);
  assert.equal(hero(a).data.heading, "Changed", "content untouched by an appearance reset");
  const s = resetSection(c, hero(c).id, tenant);
  assert.notEqual(hero(s).data.heading, "Changed");
  assert.equal(hero(s).id, hero(c).id);
});

test("publish → storage columns → back is lossless (except draft-only meta)", () => {
  const { config } = getDemoSite("indian-heritage");
  config.meta = { setupStep: 3, businessStyle: "indian" };
  const cols = siteConfigToColumns(config);
  assert.ok(!("meta" in cols));
  const row = { theme: cols.theme, appearance: cols.appearance, sections: cols.sections, businessInfo: cols.businessInfo, seo: cols.seo, pages: cols.pages };
  assert.ok(isStudioPublished(row));
  const back = columnsToSiteConfig(row)!;
  const { meta: _meta, ...rest } = config;
  void _meta;
  assert.deepEqual({ ...back, meta: undefined }, { ...rest, meta: undefined });
  // The mobile API / customer app keep reading the legacy fields.
  assert.match(String((cols.appearance as { colors: { primary: string } }).colors.primary), /^#/);
  assert.equal(typeof (cols.appearance as { typography: { headingFont: string } }).typography.headingFont, "string");
});

test("classic-builder rows are not mistaken for Studio sites", () => {
  assert.equal(isStudioPublished({ theme: "modern-restaurant", appearance: { colors: {} } }), false);
  assert.equal(isStudioPublished({ theme: "cozy-cafe", appearance: { colors: {} } }), false, "a Studio id without Studio data is not a Studio site");
  assert.equal(columnsToSiteConfig({ theme: "modern-restaurant", appearance: {} }), null);
  assert.equal(columnsToSiteConfig(null), null);
});

test("plan theme limits: classic-only plans keep their theme count in the Studio", () => {
  assert.equal(studioThemesForPlan([]), null, "empty list = every theme");
  assert.deepEqual(studioThemesForPlan(["royal-dining", "cozy-cafe"]), ["royal-dining", "cozy-cafe"]);
  assert.deepEqual(studioThemesForPlan(["modern-restaurant", "minimal-cafe"]), ["modern-minimal", "cozy-cafe"], "Starter: 2 classic → 2 studio");
  assert.equal(studioThemesForPlan(["modern-coffee", "modern-restaurant", "tea-lounge"])!.length, 3, "duplicates are topped up to the same count");
  assert.deepEqual(studioThemesForPlan(["minimal-cafe", "royal-dining"]), ["royal-dining"], "naming a Studio theme limits Studio to exactly those");
});

test("publish checks: name, headline, a way to contact, and a menu", () => {
  const c = buildDefaultSiteConfig("cozy-cafe", tenant);
  assert.deepEqual(publishProblems(c, 5), []);
  const empty = clone(c);
  empty.brand.siteName = " ";
  hero(empty).data.heading = "";
  empty.contact.phone = "";
  empty.contact.email = "";
  assert.equal(publishProblems(empty, 0).length, 4);
});

test("contrast warnings flag unreadable colour pairs", () => {
  const c = buildDefaultSiteConfig("modern-minimal", tenant);
  assert.deepEqual(contrastWarnings(c), []);
  c.appearance.colors.buttonText = c.appearance.colors.buttonBg;
  assert.equal(contrastWarnings(c).length, 1);
  assert.ok(Math.abs(contrastRatio("#000000", "#FFFFFF") - 21) < 0.01);
});
