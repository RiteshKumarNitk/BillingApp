// Demo data for capturing CafeOS screens for the promo videos. LOCAL DATABASES ONLY: it refuses any
// DATABASE_URL that is not localhost/127.0.0.1, and it deletes and re-creates only its own demo
// rows (tenants whose domain ends in ".demo.invalid", customer accounts at "@demo.example").
//
// The cafes, people and phone numbers are fictional. Product and cafe images point at the local
// asset server (pipeline/serve.cjs, port 4545).
//
// Usage (from billing-web, so pg and bcryptjs resolve):
//   DATABASE_URL=postgresql://...@127.0.0.1:55433/cafeos_promo node ../marketing/promo-videos/pipeline/demo-seed.cjs
//
// "Today" for the demo cafe is DEMO_TZ (default Europe/London), so a capture taken late at night
// in India still shows a full day of sales. Capture with the browser in the same time zone.
const path = require("path");
const crypto = require("crypto");
const req = (m) => require(path.join(__dirname, "../../../billing-web/node_modules", m));
const pg = req("pg");
const { Client } = pg;
// The columns are "timestamp without time zone" holding UTC (Prisma convention); without this, pg
// writes Dates in the machine's local time and every row lands hours off.
pg.defaults.parseInputDatesAsUTC = true;
const bcrypt = req("bcryptjs");
// The app's own theme defaults (TypeScript), loaded through jiti from billing-web.
const { createJiti } = req("jiti");
const themeDefaults = createJiti(__filename)(path.join(__dirname, "../../../billing-web/lib/website/themeDefinitions.ts")).getThemeDefaultConfig;

const url = process.env.DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1):/.test(url)) {
  console.error("refusing: DATABASE_URL is not a local database");
  process.exit(1);
}
const TZ = process.env.DEMO_TZ || "Europe/London";
const ASSET = process.env.DEMO_ASSET_BASE || "http://localhost:4545/illustrations";
const PASSWORD = process.env.DEMO_PASSWORD || "Demo#2026";

// Deterministic randomness so every run produces the same screens.
let seed = 20261224;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const weighted = (pairs) => {
  const r = rnd() * pairs.reduce((s, [, w]) => s + w, 0);
  let acc = 0;
  for (const [v, w] of pairs) if ((acc += w) >= r) return v;
  return pairs[0][0];
};
const id = () => crypto.randomUUID();
const money = (n) => Math.round(n * 100) / 100;

// Offset of DEMO_TZ from UTC right now, in minutes (enough for a demo; ignores DST edges).
function tzOffsetMinutes(tz) {
  const now = new Date();
  const local = new Date(now.toLocaleString("en-US", { timeZone: tz }));
  const utc = new Date(now.toLocaleString("en-US", { timeZone: "UTC" }));
  return Math.round((local - utc) / 60000);
}
const OFF = tzOffsetMinutes(TZ);
// A Date for "daysAgo days before today, at hh:mm local DEMO_TZ time".
function at(daysAgo, hh, mm) {
  const nowLocal = new Date(Date.now() + OFF * 60000);
  const d = Date.UTC(nowLocal.getUTCFullYear(), nowLocal.getUTCMonth(), nowLocal.getUTCDate() - daysAgo, hh, mm);
  return new Date(d - OFF * 60000);
}
const minutesAgo = (m) => new Date(Date.now() - m * 60000);

const CAFES = [
  {
    key: "saffron", name: "Saffron Sips Cafe", slug: "saffron-sips", main: true,
    address: "12 MI Road, near Panch Batti", city: "Jaipur", postal: "302001", lat: 26.9157, lng: 75.8040,
    tagline: "Coffee, chai & comfort food", color: "#E8553A", phone: "9000000101",
    about: "A cosy corner on MI Road for slow coffee, quick bites and long conversations.",
  },
  { key: "brewtown", name: "Brewtown Coffee Co.", slug: "brewtown", address: "C-Scheme, Ashok Marg", city: "Jaipur", postal: "302001", lat: 26.9050, lng: 75.8010, tagline: "Small-batch roasts, brewed right", color: "#3E2C23", phone: "9000000102" },
  { key: "chai", name: "Chai Junction", slug: "chai-junction", address: "Raja Park, Gali No. 3", city: "Jaipur", postal: "302004", lat: 26.8960, lng: 75.8310, tagline: "Kulhad chai and hot snacks", color: "#B65A32", phone: "9000000103" },
  { key: "crumb", name: "Crumb & Co. Bakery", slug: "crumb-and-co", address: "Malviya Nagar, Sector 7", city: "Jaipur", postal: "302017", lat: 26.8530, lng: 75.8120, tagline: "Fresh bakes every morning", color: "#7C4DCC", phone: "9000000104" },
  { key: "green", name: "Green Bowl Kitchen", slug: "green-bowl", address: "Vaishali Nagar, Queens Road", city: "Jaipur", postal: "302021", lat: 26.9110, lng: 75.7430, tagline: "Smoothies, wraps & wholesome bowls", color: "#2F9E44", phone: "9000000105" },
];

// name, image, category, price, cost, stock, food type, prep minutes, extras
const MENU = [
  ["Cappuccino", "cappuccino", "Coffee", 160, 48, 0, "VEG", 5, { variants: [["Regular", 160], ["Large", 200]], addOns: [["Extra shot", 40], ["Oat milk", 50]], mode: "ALWAYS_AVAILABLE", featured: true, desc: "Double espresso, steamed milk and a thick cap of foam." }],
  ["Cafe Latte", "cafe-latte", "Coffee", 180, 52, 0, "VEG", 5, { variants: [["Regular", 180], ["Large", 220]], addOns: [["Extra shot", 40], ["Hazelnut syrup", 30]], mode: "ALWAYS_AVAILABLE", featured: true, desc: "Smooth espresso with silky steamed milk." }],
  ["Espresso", "espresso", "Coffee", 110, 30, 0, "VEG", 3, { mode: "ALWAYS_AVAILABLE", desc: "A short, strong shot of our house blend." }],
  ["Masala Chai", "masala-chai", "Tea", 60, 14, 0, "VEG", 6, { variants: [["Cutting", 40], ["Kulhad", 60]], mode: "ALWAYS_AVAILABLE", featured: true, desc: "Ginger, cardamom and fresh milk, served in a kulhad." }],
  ["Lemon Iced Tea", "lemon-iced-tea", "Cold Drinks", 140, 30, 0, "VEG", 4, { mode: "ALWAYS_AVAILABLE", desc: "Brewed black tea, lemon and plenty of ice." }],
  ["Cold Coffee", "cold-coffee", "Cold Drinks", 190, 55, 0, "VEG", 5, { addOns: [["Whipped cream", 30], ["Extra shot", 40]], mode: "ALWAYS_AVAILABLE", featured: true, desc: "Blended iced coffee topped with cream." }],
  ["Oreo Shake", "oreo-shake", "Cold Drinks", 210, 62, 40, "VEG", 6, { addOns: [["Whipped cream", 30]], desc: "Thick shake with crushed cookies." }],
  ["Mango Smoothie", "mango-smoothie", "Cold Drinks", 200, 60, 35, "VEG", 5, { desc: "Alphonso mango, yoghurt and a hint of mint." }],
  ["Veg Club Sandwich", "veg-club-sandwich", "Snacks", 220, 70, 28, "VEG", 10, { addOns: [["Extra cheese", 30]], featured: true, desc: "Triple-decker with veggies, cheese and mint mayo." }],
  ["Paneer Tikka Wrap", "paneer-tikka-wrap", "Snacks", 240, 78, 24, "VEG", 10, { desc: "Smoky paneer tikka, onions and mint chutney." }],
  ["Peri Peri Fries", "peri-peri-fries", "Snacks", 150, 35, 50, "VEG", 8, { addOns: [["Cheese dip", 40]], desc: "Crispy fries tossed in peri peri spice." }],
  ["Margherita Pizza", "margherita-pizza", "Snacks", 320, 110, 18, "VEG", 15, { addOns: [["Extra cheese", 50]], desc: "Hand-stretched base, tomato and mozzarella." }],
  ["Butter Croissant", "butter-croissant", "Bakery", 120, 38, 22, "VEG", 2, { mode: "AUTO_REFILL", refill: 30, desc: "Flaky, buttery and baked every morning." }],
  ["Chocolate Croissant", "chocolate-croissant", "Bakery", 150, 45, 16, "VEG", 2, { mode: "AUTO_REFILL", refill: 24, desc: "Our croissant with a dark chocolate drizzle." }],
  ["Choco Chip Muffin", "choco-chip-muffin", "Bakery", 110, 32, 20, "VEG", 2, { mode: "AUTO_REFILL", refill: 24, desc: "Soft muffin loaded with chocolate chips." }],
  ["Walnut Brownie", "walnut-brownie", "Desserts", 140, 40, 7, "VEG", 2, { featured: true, desc: "Fudgy brownie with toasted walnuts." }],
  ["Blueberry Cheesecake", "blueberry-cheesecake", "Desserts", 260, 90, 3, "VEG", 2, { desc: "Baked cheesecake with blueberry compote." }],
];
// Smaller menus for the other cafes, so they have something to show in the app.
const OTHER_MENUS = {
  brewtown: ["Espresso", "Cafe Latte", "Cappuccino", "Chocolate Croissant", "Choco Chip Muffin", "Cold Coffee"],
  chai: ["Masala Chai", "Veg Club Sandwich", "Peri Peri Fries", "Paneer Tikka Wrap", "Lemon Iced Tea"],
  crumb: ["Butter Croissant", "Chocolate Croissant", "Blueberry Cheesecake", "Walnut Brownie", "Choco Chip Muffin", "Cafe Latte"],
  green: ["Mango Smoothie", "Paneer Tikka Wrap", "Lemon Iced Tea", "Margherita Pizza", "Veg Club Sandwich"],
};

const CUSTOMERS = [
  ["Ananya Sharma", "9000000201"], ["Kabir Singh", "9000000202"], ["Meera Joshi", "9000000203"], ["Rohan Gupta", "9000000204"],
  ["Ishita Verma", "9000000205"], ["Arjun Rathore", "9000000206"], ["Sneha Agarwal", "9000000207"], ["Vikram Shekhawat", "9000000208"],
  ["Pooja Khandelwal", "9000000209"], ["Aditya Jain", "9000000210"], ["Neha Saxena", "9000000211"], ["Karan Malhotra", "9000000212"],
  ["Tanvi Bhatt", "9000000213"], ["Yash Choudhary", "9000000214"],
];

const ALL_PERMS = ["CREATE_PRODUCT", "EDIT_PRODUCT", "DELETE_PRODUCT", "VIEW_REPORTS", "CREATE_BILL", "MANAGE_USERS", "VIEW_PROFIT", "OVERRIDE_PRICE", "EDIT_TRANSACTION", "REOPEN_OLD_TRANSACTION"];

async function main() {
  const db = new Client({ connectionString: url });
  await db.connect();
  const q = (sql, params) => db.query(sql, params);
  const ins = (table, row) => {
    const cols = Object.keys(row);
    return q(`insert into "${table}"(${cols.map((c) => `"${c}"`).join(",")}) values (${cols.map((_, i) => `$${i + 1}`).join(",")})`, cols.map((c) => row[c]));
  };

  await q("begin");
  // ---- remove previous demo rows
  const old = (await q(`select id from "Tenant" where domain like '%.demo.invalid'`)).rows.map((r) => r.id);
  const oldAcc = (await q(`select id from "CustomerAccount" where email like '%@demo.example'`)).rows.map((r) => r.id);
  await q(`delete from "Notification" where "tenantId" = any($1) or "customerAccountId" = any($2)`, [old, oldAcc]);
  await q(`delete from "OrderRequest" where "tenantId" = any($1)`, [old]);
  await q(`delete from "TransactionItem" where "transactionId" in (select id from "Transaction" where "tenantId" = any($1))`, [old]);
  await q(`delete from "Transaction" where "tenantId" = any($1)`, [old]);
  await q(`delete from "Customer" where "tenantId" = any($1) or "customerAccountId" = any($2)`, [old, oldAcc]);
  await q(`delete from "User" where "tenantId" = any($1)`, [old]);
  await q(`delete from "TenantSubscription" where "tenantId" = any($1)`, [old]);
  await q(`delete from "Tenant" where id = any($1)`, [old]);
  await q(`delete from "CustomerAccount" where id = any($1)`, [oldAcc]);
  await q(`delete from "SubscriptionPlan" where name = 'Growth (demo)'`);

  const planId = id();
  await ins("SubscriptionPlan", { id: planId, name: "Growth (demo)", description: "Demo plan for screen captures", amount: 999, interval: "MONTHLY", trialDays: 90, isActive: true, updatedAt: new Date() });

  const hash = await bcrypt.hash(PASSWORD, 10);
  const tenantIds = {};
  const productsBy = {}; // cafeKey -> [{id,name,price,cost,variants:[{id,name,price}],category}]

  for (const c of CAFES) {
    const T = id();
    tenantIds[c.key] = T;
    await ins("Tenant", {
      id: T, name: c.name, domain: `${c.slug}.demo.invalid`, status: "ACTIVE", businessType: "CAFE", updatedAt: new Date(),
      address: c.address, city: c.city, state: "Rajasthan", country: "India", postalCode: c.postal,
      contactPerson: c.main ? "Aarav Mehta" : null, email: `hello@${c.slug}.demo.example`, phone: c.phone,
      gstin: c.main ? "08AAAAA0000A1Z5" : null, timezone: TZ, currency: "INR",
      logoUrl: `${ASSET}/logos/${c.slug}.png`, coverImageUrl: `${ASSET}/covers/${c.slug}.jpg`, shopFrontImageUrl: `${ASSET}/covers/${c.slug}.jpg`,
      latitude: c.lat, longitude: c.lng, tagline: c.tagline, aboutText: c.about || null, businessHours: "8:00 AM – 11:00 PM",
      primaryColor: c.color, websiteSlug: c.slug,
    });
    // Same default config new cafes get at onboarding (lib/tenantOnboarding.ts), so the public site
    // renders; the demo adds gallery pictures and hides the (empty) testimonials block.
    const site = themeDefaults(c.main ? "modern-coffee" : "modern-restaurant", { name: c.name, aboutText: c.about || null });
    const sections = site.sections.map((sec) =>
      sec.type === "gallery" ? { ...sec, data: { ...sec.data, images: ["cappuccino", "veg-club-sandwich", "blueberry-cheesecake", "mango-smoothie"].map((p) => ({ url: `${ASSET}/products/${p}.png`, caption: "" })) } }
      : sec.type === "testimonials" ? { ...sec, isVisible: false }
      : sec.type === "hero" ? { ...sec, data: { ...sec.data, backgroundImageUrl: `${ASSET}/covers/${c.slug}.jpg` } } : sec);
    await ins("Website", { id: id(), tenantId: T, theme: site.theme, appearance: JSON.stringify(site.appearance), sections: JSON.stringify(sections), updatedAt: new Date() });
    await ins("Shop", { id: id(), tenantId: T, name: c.name, addressLine1: c.address, addressLine2: `${c.city} ${c.postal}`, phoneNumber: c.phone, footerText: "Thank you! Visit again.", defaultTaxRate: 5 });
    await ins("TenantSubscription", {
      id: id(), tenantId: T, planId, status: "TRIAL", startDate: at(12, 9, 0), endDate: at(-78, 9, 0),
      trialStartDate: at(12, 9, 0), trialEndDate: at(-78, 9, 0), updatedAt: new Date(),
    });

    const names = c.main ? MENU.map((m) => m[0]) : OTHER_MENUS[c.key];
    productsBy[c.key] = [];
    for (const name of names) {
      const [pname, img, category, price, cost, stock, food, prep, x] = MENU.find((m) => m[0] === name);
      const P = id();
      const mode = x.mode || "INVENTORY_MANAGED";
      await ins("Product", {
        id: P, tenantId: T, name: pname, category, salePrice: price, mrp: price, purchasePrice: cost,
        stock: mode === "ALWAYS_AVAILABLE" ? 0 : c.main ? stock : 30, minStockThreshold: 5, unit: "PIECE",
        productType: x.variants ? "VARIANT" : "SIMPLE", description: x.desc || null, imageUrl: `${ASSET}/products/${img}.png`,
        durationMinutes: prep, gstRate: 5, gstInclusive: false, foodType: food, isAvailable: true, isFeatured: !!x.featured,
        inventoryMode: mode, autoRefillQuantity: x.refill || null, updatedAt: new Date(),
      });
      const variants = [];
      for (const [vn, vp] of x.variants || []) {
        const V = id();
        await ins("ProductVariant", { id: V, productId: P, name: vn, purchasePrice: Math.round(cost * (vp / price)), mrp: vp, salePrice: vp, stock: 0 });
        variants.push({ id: V, name: vn, price: vp });
      }
      for (const [an, ap] of x.addOns || []) await ins("ProductAddOn", { id: id(), productId: P, name: an, price: ap });
      productsBy[c.key].push({ id: P, name: pname, price, cost, variants, category, prep });
    }
  }

  const T1 = tenantIds.saffron;
  const menu = productsBy.saffron;
  const prod = (name) => menu.find((p) => p.name === name);

  // ---- roles and staff (main cafe)
  const roles = {
    Owner: ALL_PERMS,
    Manager: ["CREATE_PRODUCT", "EDIT_PRODUCT", "VIEW_REPORTS", "CREATE_BILL", "OVERRIDE_PRICE", "EDIT_TRANSACTION"],
    Cashier: ["CREATE_BILL"],
    Kitchen: [],
  };
  const roleIds = {};
  for (const [name, perms] of Object.entries(roles)) {
    roleIds[name] = id();
    await ins("Role", { id: roleIds[name], tenantId: T1, name, permissions: perms, updatedAt: new Date() });
  }
  for (const c of CAFES.filter((x) => !x.main)) {
    const R = id();
    await ins("Role", { id: R, tenantId: tenantIds[c.key], name: "Owner", permissions: ALL_PERMS, updatedAt: new Date() });
    await ins("User", { id: id(), name: `${c.name} Owner`, email: `owner@${c.slug}.demo.example`, password: hash, role: "ADMIN", tenantId: tenantIds[c.key], tenantRoleId: R, updatedAt: new Date() });
  }
  const staff = [
    ["Aarav Mehta", "owner@saffron-sips.demo.example", "ADMIN", "Owner", "Owner", "9000000301"],
    ["Priya Nair", "priya@saffron-sips.demo.example", "USER", "Manager", "Cafe Manager", "9000000302"],
    ["Rohit Sharma", "rohit@saffron-sips.demo.example", "USER", "Cashier", "Cashier", "9000000303"],
    ["Simran Kaur", "simran@saffron-sips.demo.example", "USER", "Cashier", "Cashier", "9000000304"],
    ["Imran Khan", "imran@saffron-sips.demo.example", "USER", "Kitchen", "Head Chef", "9000000305"],
  ];
  const userIds = {};
  for (const [name, email, role, roleName, job, phone] of staff) {
    userIds[name] = id();
    await ins("User", { id: userIds[name], name, email, password: hash, role, tenantId: T1, tenantRoleId: roleIds[roleName], jobTitle: job, phone, updatedAt: new Date() });
  }

  // ---- tables, discounts, expenses
  const tableIds = {};
  for (let i = 1; i <= 10; i++) {
    tableIds[i] = id();
    await ins("Table", { id: tableIds[i], tenantId: T1, label: `Table ${i}`, qrToken: id(), isActive: true, updatedAt: new Date() });
  }
  await ins("Discount", { id: id(), tenantId: T1, name: "Happy Hours", description: "10% off all coffee, 3–6 PM", discountPercentage: 10, applicableCategory: "Coffee", minimumQuantity: 1, isActive: true, startDate: at(20, 0, 0), endDate: at(-40, 0, 0) });
  await ins("Discount", { id: id(), tenantId: T1, name: "Sweet Pair", description: "15% off when you buy 2 desserts", discountPercentage: 15, applicableCategory: "Desserts", minimumQuantity: 2, isActive: true, startDate: at(20, 0, 0), endDate: at(-40, 0, 0) });
  await ins("Discount", { id: id(), tenantId: T1, name: "Welcome offer", description: "10% off your first order", code: "WELCOME10", discountPercentage: 10, minimumQuantity: 1, isActive: true, startDate: at(20, 0, 0), endDate: at(-40, 0, 0) });
  await ins("Discount", { id: id(), tenantId: tenantIds.brewtown, name: "Morning Brew", description: "10% off coffee before 11 AM", discountPercentage: 10, applicableCategory: "Coffee", minimumQuantity: 1, isActive: true, startDate: at(20, 0, 0), endDate: at(-40, 0, 0) });

  const expenses = [];
  for (let d = 29; d >= 0; d--) {
    if (d % 2 === 0) expenses.push(["Milk & dairy", "SUPPLIES", 2800 + Math.round(rnd() * 900), d]);
    if (d % 7 === 3) expenses.push(["Coffee beans (12 kg)", "SUPPLIES", 11800, d]);
    if (d % 5 === 1) expenses.push(["Bakery supplies", "SUPPLIES", 3400 + Math.round(rnd() * 600), d]);
  }
  expenses.push(["Shop rent", "RENT", 45000, 22], ["Staff salaries", "SALARIES", 72000, 22], ["Electricity bill", "UTILITIES", 8400, 15], ["Internet & phone", "UTILITIES", 1199, 15], ["Coffee machine service", "MAINTENANCE", 2500, 9], ["Instagram ads", "MARKETING", 5000, 6]);
  for (const [name, cat, amount, d] of expenses)
    await ins("Expense", { id: id(), tenantId: T1, name, category: cat, amount, date: at(d, 11, 0), updatedAt: new Date() });

  // ---- customer app accounts
  const ananya = id(), kabir = id();
  await ins("CustomerAccount", { id: ananya, email: "ananya@demo.example", password: hash, name: "Ananya Sharma", phone: "9000000201", updatedAt: new Date() });
  await ins("CustomerAccount", { id: kabir, email: "kabir@demo.example", password: hash, name: "Kabir Singh", phone: "9000000202", updatedAt: new Date() });
  await ins("CustomerAddress", { id: id(), customerAccountId: ananya, label: "Home", fullAddress: "Flat 4B, Shanti Apartments, C-Scheme", city: "Jaipur", state: "Rajasthan", postalCode: "302001", latitude: 26.9070, longitude: 75.8030, isDefault: true, updatedAt: new Date() });
  await ins("CustomerAddress", { id: id(), customerAccountId: ananya, label: "Work", fullAddress: "4th floor, Tonk Road business park", city: "Jaipur", state: "Rajasthan", postalCode: "302015", isDefault: false, updatedAt: new Date() });
  for (const k of ["saffron", "chai", "crumb"]) await ins("CustomerFavorite", { id: id(), customerAccountId: ananya, tenantId: tenantIds[k] });

  // ---- customers at the main cafe
  const custIds = [];
  for (const [i, [name, phone]] of CUSTOMERS.entries()) {
    const C = id();
    custIds.push({ id: C, name, phone });
    await ins("Customer", { id: C, tenantId: T1, name, phone, email: null, customerAccountId: i === 0 ? ananya : i === 1 ? kabir : null, createdDate: at(28 - i, 10, 0) });
  }
  // Ananya is also a customer at two other cafes (loyalty across cafes in the app).
  for (const [k, pts, spent] of [["brewtown", 60, 1240], ["crumb", 35, 720]])
    await ins("Customer", { id: id(), tenantId: tenantIds[k], name: "Ananya Sharma", phone: "9000000201", customerAccountId: ananya, loyaltyPoints: pts, totalSpent: spent, lastPurchaseDate: at(3, 17, 0) });

  // ---- 30 days of sales at the main cafe
  const nowLocal = new Date(Date.now() + OFF * 60000);
  const nowMinutes = nowLocal.getUTCHours() * 60 + nowLocal.getUTCMinutes();
  const custStats = new Map(custIds.map((c) => [c.id, { spent: 0, last: null, count: 0 }]));
  const cashiers = [userIds["Rohit Sharma"], userIds["Simran Kaur"], userIds["Priya Nair"], userIds["Aarav Mehta"]];
  const popular = [["Cappuccino", 9], ["Cafe Latte", 7], ["Masala Chai", 9], ["Cold Coffee", 7], ["Veg Club Sandwich", 5], ["Peri Peri Fries", 5], ["Butter Croissant", 4], ["Paneer Tikka Wrap", 4], ["Walnut Brownie", 3], ["Oreo Shake", 3], ["Mango Smoothie", 3], ["Margherita Pizza", 2], ["Espresso", 2], ["Lemon Iced Tea", 3], ["Chocolate Croissant", 3], ["Choco Chip Muffin", 2], ["Blueberry Cheesecake", 2]];
  let txCount = 0;
  for (let d = 29; d >= 0; d--) {
    const weekday = at(d, 12, 0).getUTCDay();
    const base = weekday === 0 || weekday === 6 ? 46 : 34;
    const n = Math.round(base * (0.85 + rnd() * 0.3) * (1 + (29 - d) * 0.006));
    for (let k = 0; k < n; k++) {
      // busier at breakfast, lunch and evening
      const hour = weighted([[8, 4], [9, 7], [10, 6], [11, 6], [12, 7], [13, 8], [14, 5], [15, 5], [16, 7], [17, 9], [18, 10], [19, 9], [20, 8], [21, 6], [22, 3]]);
      const minute = Math.floor(rnd() * 60);
      if (d === 0 && hour * 60 + minute > nowMinutes - 3) continue; // nothing in the future
      const lines = [];
      const count = weighted([[1, 3], [2, 5], [3, 3], [4, 1]]);
      for (let j = 0; j < count; j++) {
        const p = prod(weighted(popular));
        const v = p.variants.length ? weighted(p.variants.map((x, i) => [x, i === p.variants.length - 1 ? 2 : 5])) : null;
        const price = v ? v.price : p.price;
        const qty = weighted([[1, 8], [2, 3]]);
        lines.push({ p, v, price, qty });
      }
      const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
      const discPct = rnd() < 0.12 ? 10 : 0;
      const discount = money((subtotal * discPct) / 100);
      const tax = money((subtotal - discount) * 0.05);
      const net = money(subtotal - discount + tax);
      const method = weighted([["UPI", 55], ["CASH", 35], ["CARD", 10]]);
      const dine = rnd() < 0.62;
      const cust = rnd() < 0.35 ? pick(custIds) : null;
      const created = at(d, hour, minute);
      const T = id();
      await ins("Transaction", {
        id: T, tenantId: T1, userId: pick(cashiers), status: "COMPLETED", totalAmount: subtotal, discount: discPct, discountType: "PERCENTAGE",
        netAmount: net, taxAmount: tax, paymentMethod: method, amountReceived: method === "CASH" ? Math.ceil(net / 50) * 50 : net,
        changeAmount: method === "CASH" ? money(Math.ceil(net / 50) * 50 - net) : 0, customerId: cust?.id || null,
        customerName: cust?.name || null, customerPhone: cust?.phone || null, orderType: dine ? "DINE_IN" : "TAKE_AWAY",
        tableNumber: dine ? String(1 + Math.floor(rnd() * 10)) : null, loyaltyPointsEarned: cust ? Math.floor(net / 100) : 0,
        createdAt: created, updatedAt: created,
      });
      for (const l of lines)
        await ins("TransactionItem", {
          id: id(), transactionId: T, productId: l.p.id, name: l.v ? `${l.p.name} (${l.v.name})` : l.p.name, barcode: "",
          purchasePrice: l.v ? Math.round(l.p.cost * (l.v.price / l.p.price)) : l.p.cost, mrp: l.price, salePrice: l.price,
          quantity: l.qty, itemTotal: l.price * l.qty, productType: l.v ? "VARIANT" : "SIMPLE", variantId: l.v ? l.v.id : null,
        });
      await ins("TransactionPayment", { id: id(), transactionId: T, method, amount: net, createdAt: created });
      if (cust) {
        const s = custStats.get(cust.id);
        s.spent += net; s.count++; s.last = created;
      }
      txCount++;
    }
  }
  for (const c of custIds) {
    const s = custStats.get(c.id);
    await q(`update "Customer" set "totalSpent"=$2, "lastPurchaseDate"=$3, "loyaltyPoints"=$4 where id=$1`, [c.id, money(s.spent), s.last, Math.floor(s.spent / 100)]);
  }
  // Ananya: make her the regular the videos show.
  await q(`update "Customer" set "loyaltyPoints"=240, "totalSpent"=greatest("totalSpent", 4860) where id=$1`, [custIds[0].id]);

  // ---- live orders (order queue, kitchen queue, the app's order tracking)
  const orders = [
    { status: "PENDING", ago: 1, table: 4, guest: ["Rahul", "9000000401"], items: [["Cappuccino", 2, "Regular"], ["Veg Club Sandwich", 1]] },
    { status: "PENDING", ago: 2, acc: kabir, cust: custIds[1].id, type: "TAKE_AWAY", items: [["Cold Coffee", 1], ["Peri Peri Fries", 1]], notes: "Less ice please" },
    { status: "PENDING", ago: 4, table: 9, guest: ["Nisha", "9000000402"], items: [["Masala Chai", 2, "Kulhad"], ["Butter Croissant", 2]] },
    { status: "ACCEPTED", ago: 6, table: 7, guest: ["Dev", "9000000403"], items: [["Mango Smoothie", 1], ["Paneer Tikka Wrap", 1]] },
    { status: "PREPARING", ago: 8, acc: ananya, cust: custIds[0].id, table: 2, items: [["Cafe Latte", 1, "Large"], ["Blueberry Cheesecake", 1]] },
    { status: "PREPARING", ago: 11, table: 5, guest: ["Farhan", "9000000404"], items: [["Margherita Pizza", 1], ["Lemon Iced Tea", 2]] },
    { status: "READY", ago: 14, table: 1, guest: ["Ritu", "9000000405"], items: [["Oreo Shake", 1], ["Walnut Brownie", 1]] },
    { status: "COMPLETED", ago: 60 * 26, acc: ananya, cust: custIds[0].id, type: "TAKE_AWAY", items: [["Cappuccino", 1, "Regular"], ["Chocolate Croissant", 1]] },
    { status: "COMPLETED", ago: 60 * 24 * 4, acc: ananya, cust: custIds[0].id, table: 3, items: [["Cold Coffee", 2], ["Veg Club Sandwich", 1]] },
  ];
  const ananyaOrders = [];
  for (const o of orders) {
    const O = id();
    const items = o.items.map(([name, qty, variant]) => {
      const p = prod(name);
      const v = variant ? p.variants.find((x) => x.name === variant) : null;
      const price = v ? v.price : p.price;
      return { p, v, qty, price };
    });
    const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    const tax = money(subtotal * 0.05);
    const created = minutesAgo(o.ago);
    await ins("OrderRequest", {
      id: O, tenantId: T1, status: o.status, notes: o.notes || null, totalAmount: subtotal, taxAmount: tax, netAmount: money(subtotal + tax),
      customerAccountId: o.acc || null, customerId: o.cust || null, tableId: o.table ? tableIds[o.table] : null,
      orderType: o.type || (o.table ? "DINE_IN" : "TAKE_AWAY"), guestName: o.guest ? o.guest[0] : null, guestPhone: o.guest ? o.guest[1] : null,
      createdAt: created, updatedAt: o.status === "PENDING" ? created : minutesAgo(Math.max(0, o.ago - 3)),
    });
    for (const i of items)
      await ins("OrderRequestItem", { id: id(), orderRequestId: O, productId: i.p.id, variantId: i.v ? i.v.id : null, name: i.v ? `${i.p.name} (${i.v.name})` : i.p.name, salePrice: i.price, quantity: i.qty, itemTotal: i.price * i.qty });
    if (o.acc === ananya) ananyaOrders.push({ id: O, status: o.status, ago: o.ago });
  }
  // Notifications Ananya sees in the app for her live order and her last one.
  const live = ananyaOrders.find((o) => o.status === "PREPARING");
  const past = ananyaOrders.find((o) => o.status === "COMPLETED");
  const notes = [
    [live.id, "Order accepted", "Saffron Sips Cafe accepted your order.", 7],
    [live.id, "Being prepared", "Your order is being prepared.", 5],
    [past.id, "Order ready", "Your order is ready for pickup.", 60 * 26 - 12],
    [past.id, "Order completed", "Thanks for visiting Saffron Sips Cafe!", 60 * 26 - 20],
  ];
  for (const [orderId, title, message, ago] of notes)
    await ins("Notification", { id: id(), type: "ORDER_STATUS", title, message, isRead: ago > 60, orderId, tenantId: T1, customerAccountId: ananya, customerId: custIds[0].id, createdAt: minutesAgo(ago), updatedAt: minutesAgo(ago) });

  await q("commit");
  await db.end();
  console.log(`demo data ready: ${CAFES.length} cafes, ${menu.length} menu items, ${txCount} sales, ${orders.length} orders (time zone ${TZ}, offset ${OFF} min)`);
  console.log(`staff login: owner@saffron-sips.demo.example / app login: ananya@demo.example (password from DEMO_PASSWORD, default shown in this file)`);
}

main().catch(async (e) => {
  console.error(e.message);
  process.exit(1);
});
