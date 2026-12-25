// Capture the customer-app screens (Flutter web build) from the LOCAL demo into assets/screens/.
// Needs: demo-seed.cjs loaded; billing-web on :3217; the app's web build served on :4546
// (built with --dart-define=API_BASE_URL=http://localhost:3217/api/mobile); the asset server on
// :4545; DATABASE_URL pointing at the same local database.
//
// Every run uses a brand-new browser profile, so it starts at onboarding like a first install.
// Placing the demo order writes one order to the LOCAL demo database (refused for other hosts).
//
// Discover (the reels tab) needs posts: run billing-web's Discover demo posts first (see README,
// "Recapture the screens"). Their pictures live in a local Cloudinary stand-in, so set
// DEMO_MEDIA_REWRITE="https://res.cloudinary.com/<cloud>/=http://127.0.0.1:<port>/<cloud>/" and the
// browser fetches those URLs from the stand-in instead. Nothing is sent to the real Cloudinary.
// Usage: node capture-app.cjs [onlyGroup ...]   groups: app, discover, owner
const fs = require("fs");
const os = require("os");
const path = require("path");
const { launch, newPage, APP, TZ, PASSWORD, SHOTS } = require("./session.cjs");
const { runSteps } = require("./steps.cjs");
const req = (m) => require(path.join(__dirname, "../../../billing-web/node_modules", m));

// 2x, not 3x: with the software renderer used headless, 3x pictures sometimes come out as black boxes.
const W = 390, H = 844, DPR = 2;
const ASSETS = process.env.DEMO_ASSET_BASE || "http://localhost:4545/illustrations";

// Download every demo picture once so the app finds them in the browser cache: otherwise Flutter
// shows an empty box for any picture still downloading when a screenshot is taken.
function warmImages() {
  const root = path.join(__dirname, "../assets/illustrations");
  const urls = [];
  for (const dir of fs.readdirSync(root)) for (const file of fs.readdirSync(path.join(root, dir))) urls.push(`${ASSETS}/${dir}/${file}`);
  return `Promise.all(${JSON.stringify(urls)}.map(u => fetch(u).then(r => r.blob()).catch(() => null))).then(r => r.length)`;
}
const PORT = 9341;
// A picture the owner "picks" in the post editor (an Unsplash photo already in the repo, credited in
// billing-web/docs/DEMO_SHOWCASE_GUIDE.md).
const OWNER_PHOTO = path.join(__dirname, "../../../billing-web/public/themes/media/cozy-latte.webp");
const MEDIA_REWRITE = (process.env.DEMO_MEDIA_REWRITE || "").split("=");

async function ids() {
  const url = process.env.DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1):/.test(url)) throw new Error("DATABASE_URL must be the local demo database");
  const { Client } = req("pg");
  const db = new Client({ connectionString: url });
  await db.connect();
  // Ananya's order that the kitchen is preparing: the order-tracking screen.
  const order = (await db.query(
    `select o.id from "OrderRequest" o join "CustomerAccount" c on c.id = o."customerAccountId"
     where c.email = 'ananya@demo.example' and o.status = 'PREPARING' order by o."createdAt" desc limit 1`)).rows[0];
  await db.end();
  if (!order) throw new Error("no PREPARING order for the demo customer: re-run demo-seed.cjs");
  return { order: order.id };
}

// The capture runs as several short browser sessions sharing one profile (the login carries over;
// each session is closed cleanly so it is saved). Each session opens its screen directly: in the
// Flutter web build a picture whose widget was disposed comes back black when shown again (web
// only; the Android app is not affected), so a screen must not re-show pictures from a screen
// left earlier in the same session.
const RAW_TAPS_ON = "(() => { const s = document.createElement('style'); s.id = 'promo-raw-taps'; s.textContent = 'flt-semantics-host, flt-semantics { pointer-events: none !important; }'; document.head.appendChild(s); })()";
const RAW_TAPS_OFF = "document.getElementById('promo-raw-taps')?.remove()";

function sessions(order) {
  return [
    { group: "app", path: "/", steps: [ // first launch, sign in, home, the cafe list (a tab: home stays alive)
      "shot a-onboarding",
      "taplx Next", "wait 600", "shot a-onboarding-2",
      "taplx Next", "wait 600", "shot a-onboarding-3",
      "taplx Skip", "wait 1200", "shot a-welcome",
      "taplx Log In", "wait 1200",
      "tapl Email", "type ananya@demo.example", "tapl Password", `type ${PASSWORD}`, "shot a-login",
      "taplx Log In", "wait 7000", "shot a-home",
      "scroll 560", "wait 1500", "shot a-home-2",
      "scroll 560", "wait 1500", "shot a-home-3",
      // The map screen is not captured: its OpenStreetMap tiles download but don't draw in the
      // headless web build, so the shot would show a grey map. The cafe list shows distances.
      "go /cafes", "wait 3500", "shot a-cafes",
    ] },
    { group: "app", path: "/#/search", steps: ["wait 3000", "tapl Search cafe", "wait 1500", "flutype coffee", "wait 4000", "shot a-search"] },
    { group: "app", path: "/#/cafes", steps: [ // a cafe, its menu, two coffees, the cart, checkout, order placed
      "wait 2000", "tapl Saffron Sips", "wait 3500", "shot a-cafe",
      "scroll 520", "wait 1500", "shot a-cafe-2", "scroll -520", "wait 800",
      "tapl Order Now", "wait 3500", "shot a-menu",
      "taplx Coffee", "wait 2000", "shot a-menu-coffee",
      "tapl Cappuccino", "wait 2200", "tapl Large", "tapl Extra shot", "shot a-item",
      "tapl Add to Cart", "wait 1500",
      "tapl Cafe Latte", "wait 2200", "tapl Add to Cart", "wait 2500", "shot a-menu-cart",
      "tapl View Cart", "wait 3000", "shot a-cart",
      "tapl Proceed to Checkout", "wait 2500", "shot a-checkout",
      "tapl Place Order", "wait 5000", "shot a-success",
    ] },
    { group: "app", path: "/#/orders", steps: [
      "wait 3000", "shot a-orders",
      `go /orders/${order}`, "wait 3500", "shot a-order",
      "go /notifications", "wait 3000", "shot a-notifications",
    ] },
    { group: "app", path: "/#/favorites", steps: ["wait 3000", "shot a-favorites"] },
    // starts at home: the profile tab only knows who is signed in after the app's normal start-up
    { group: "app", path: "/", steps: ["go /loyalty", "wait 3000", "shot a-loyalty", "go /profile", "wait 3000", "shot a-profile"] },
    // Discover. The accessibility layer takes clicks as screen-reader taps, so it is made
    // click-through for the double-tap, which then reaches the reel. The heart burst lasts 750 ms,
    // so the shot is taken at once and retried until the heart shows. Run with PROMO_GPU=1: with the
    // software renderer frames come too slowly to catch it. "waitlit" waits until the video has
    // drawn over its dark placeholder (how long it takes to start varies).
    { group: "discover", path: "/#/discover", steps: [
      "wait 3000", "waitlit 195 420 100 30000", "wait 400", "shot a-discover",
      `js ${RAW_TAPS_ON}`, "dtapshot 195 300 a-discover-like", `js ${RAW_TAPS_OFF}`, "wait 1500",
      "key ArrowDown", "wait 3500", "shot a-discover-photos",
      "tapl Open Saffron Sips", "wait 3500", "shot a-discover-profile",
    ] },
    // Order now from the photo post (croissants): in the headless web build a picture drawn over a
    // playing video can come out black, so the item sheet is opened over a photo instead.
    { group: "discover", path: "/#/discover", steps: ["wait 7000", "key ArrowDown", "wait 3500", "tapl Order now", "wait 3500", "shot a-discover-order"] },
    // The owner's side, in the same app: their posts, and a new post being written (not published,
    // so the feed above stays the same on the next run).
    { group: "owner", path: "/#/discover/owner", steps: [
      "wait 2500", "tapl Email", "type owner@saffron-sips.demo.example", "tapl Password", `type ${PASSWORD}`,
      "taplx Sign in", "wait 6000", "shot a-owner-posts",
      "tapl New post", "wait 2500", "tapl Photos", "wait 4000",
      "tapl Caption", "type Fresh latte art, made to order. Come in before 11 for a free cookie!", "wait 600",
      "tapl Music", "wait 2500", "tapl Slow Pour", "wait 1500",
      "tapl Featured item", "wait 3000", "tapl Cappuccino", "wait 1500",
      "shot a-owner-editor",
    ] },
  ];
}

(async () => {
  const { order } = await ids();
  const only = process.argv.slice(2);
  const profile = path.join(os.tmpdir(), `cafeos-promo-app-${Date.now()}`);
  for (const [i, { group, path: start, steps }] of sessions(order).entries()) {
    // The first session signs in; the others reuse its login, so it always runs.
    if (only.length && i > 0 && !only.includes(group)) continue;
    const browser = await launch({ port: PORT, profile });
    try {
      const page = await newPage(PORT);
      await page.viewport(W, H, DPR, true);
      await page.send("Emulation.setTimezoneOverride", { timezoneId: TZ });
      // The demo cafes are in Jaipur; the app's "nearby" list and map use this position.
      await page.send("Emulation.setGeolocationOverride", { latitude: 26.9124, longitude: 75.7873, accuracy: 30 });
      await page.send("Browser.grantPermissions", { permissions: ["geolocation"], origin: APP }).catch(() => {});
      if (MEDIA_REWRITE.length === 2) {
        const [from, to] = MEDIA_REWRITE;
        await page.send("Fetch.enable", { patterns: [{ urlPattern: `${from}*` }] });
        page.on("Fetch.requestPaused", (p) => page.send("Fetch.continueRequest", { requestId: p.requestId, url: p.request.url.replace(from, to) }).catch(() => {}));
      }
      // The post editor's photo picker: answer the file chooser with OWNER_PHOTO.
      await page.send("Page.setInterceptFileChooserDialog", { enabled: true });
      page.on("Page.fileChooserOpened", (p) => page.send("DOM.setFileInputFiles", { files: [OWNER_PHOTO], backendNodeId: p.backendNodeId }).catch((e) => console.error("file chooser:", e.message)));
      await page.goto(`${APP}${start}`, { waitMs: 8000 });
      if (i === 0) console.log(`warmed ${await page.eval(warmImages())} pictures`);
      await runSteps(page, steps, { flutter: true, dir: SHOTS });
    } finally {
      await browser.close();
    }
  }
})().catch((e) => { console.error(e); process.exit(1); });
