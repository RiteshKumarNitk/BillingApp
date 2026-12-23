// Capture the cafe-owner screens (web app) from the LOCAL demo server into assets/screens/.
// Needs: demo-seed.cjs loaded, the app running on APP_BASE (default http://localhost:3217), the
// asset server on :4545, DATABASE_URL pointing at the same local database.
// Usage: node capture-owner.cjs [onlyName ...]
const path = require("path");
const { launch, newPage, ownerPage, BASE, TZ, SHOTS, TIDY, sleep } = require("./session.cjs");
const { runSteps } = require("./steps.cjs");
const req = (m) => require(path.join(__dirname, "../../../billing-web/node_modules", m));

const W = 1600, Hh = 1000, DPR = 2;
const DISCOUNT = `(() => { const row = [...document.querySelectorAll('div')].find(d => /^Discount/.test(d.textContent.trim()) && d.querySelectorAll('input').length === 1 && d.textContent.length < 40); const i = row.querySelector('input'); i.focus(); i.select(); return true; })()`;
const TIDY_CART = `(() => { document.activeElement && document.activeElement.blur(); document.querySelectorAll('*').forEach(e => { if (e.scrollHeight > e.clientHeight + 10 && /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.closest('aside, [class*=cart], [class*=Cart]')) e.scrollTop = 0; }); return true; })()`;

async function ids() {
  const { Client } = req("pg");
  const url = process.env.DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1):/.test(url)) throw new Error("DATABASE_URL must be the local demo database");
  const db = new Client({ connectionString: url });
  await db.connect();
  const t = (await db.query(`select id from "Tenant" where domain = 'saffron-sips.demo.invalid'`)).rows[0].id;
  const table = (await db.query(`select "qrToken" from "Table" where "tenantId" = $1 and label = 'Table 4'`, [t])).rows[0].qrToken;
  await db.end();
  return { t, table };
}

(async () => {
  const only = process.argv.slice(2);
  const { t, table } = await ids();
  const want = (name) => !only.length || only.includes(name);
  const browser = await launch({ port: 9340, profile: path.join(require("os").tmpdir(), "cafeos-promo-owner") });
  const dir = SHOTS;
  try {
    const page = await ownerPage(9340, { width: W, height: Hh, dpr: DPR });
    await page.eval(TIDY);
    const flows = {
      dashboard: ["go /dashboard", "shot o-dashboard"],
      pos: [
        "go /billing", "shot o-pos-menu",
        "click Coffee", "shot o-pos-coffee", "click All",
        "click Cappuccino", "clickc Large", "clickc Extra shot", "shot o-pos-modal",
        "clickc Add 1 to Order", "click Veg Club Sandwich", "clickc Add 1 to Order", "click Butter Croissant", "wait 500",
        "fill input[placeholder='Table #']|6", "fill input[placeholder^='Customer mobile']|9000000201", "wait 1500",
        "click UPI", `js ${TIDY_CART}`, "shot o-pos-cart",
        `js ${DISCOUNT}`, "type 10", `js ${TIDY_CART}`, "wait 500", "shot o-pos-discount",
        "click Hold", "wait 1500", "clickc Held Orders", "wait 1500", "shot o-pos-held",
      ],
      transactions: ["go /transactions", "shot o-transactions", "clickc Invoice", "wait 2000", "shot o-invoice"],
      products: ["go /products", "shot o-products", "clickc Low Stock", "wait 1500", "shot o-lowstock"],
      product: ["go /products", "clickc View", "wait 2000", "shot o-product", "clickc Edit", "wait 2500", "shot o-product-edit", "scroll 700", "shot o-product-edit-2"],
      inventory: ["go /inventory", "shot o-inventory"],
      orders: ["go /orders", "shot o-orders", "click Accept", "wait 1800", "shot o-orders-accepted"],
      kitchen: ["go /kitchen", "shot o-kitchen", "click Start Preparing", "wait 1800", "shot o-kitchen-2"],
      customers: ["go /customers", "shot o-customers", "clickc Ananya Sharma", "wait 2200", "shot o-customer"],
      team: ["go /users", "shot o-users", "go /roles", "shot o-roles", "clickc Create Role", "wait 1200", "shot o-role-new"],
      reports: ["go /reports", "wait 1500", "shot o-reports", "scroll 900", "wait 800", "shot o-reports-2", "scroll 900", "wait 800", "shot o-reports-3"],
      expenses: ["go /expenses", "shot o-expenses"],
      discounts: ["go /discounts", "shot o-discounts"],
      website: ["go /website-builder", "wait 1500", "shot o-website-builder", "go /tables", "shot o-tables"],
      site: [`go /site/${t}`, "wait 4000", "shot o-site", "scroll 900", "wait 1500", "shot o-site-2", "scroll 900", "wait 1500", "shot o-site-3"],
    };
    for (const [name, steps] of Object.entries(flows)) {
      if (!want(name)) continue;
      try { await runSteps(page, steps, { base: BASE, dir }); }
      catch (e) { console.error(`flow ${name} failed: ${e.message}`); }
    }
    // Logged-out and phone-sized pages.
    if (want("public")) {
      const pub = await newPage(9340);
      await pub.send("Emulation.setTimezoneOverride", { timezoneId: TZ });
      await pub.send("Network.enable");
      await pub.send("Network.clearBrowserCookies");
      await pub.viewport(W, Hh, DPR);
      await runSteps(pub, ["go /", "wait 1500", "shot o-landing", "go /auth/register", "wait 1200", "shot o-register"], { base: BASE, dir });
      await pub.viewport(390, 844, 3, true);
      await runSteps(pub, [`go /site/${t}?t=${table}`, "wait 4500", "shot m-site", "scroll 700", "wait 1500", "shot m-site-2", `go /site/${t}/shop?t=${table}`, "wait 3000", "shot m-shop", "scroll 700", "wait 1200", "shot m-shop-2"], { base: BASE, dir });
    }
  } finally {
    browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
