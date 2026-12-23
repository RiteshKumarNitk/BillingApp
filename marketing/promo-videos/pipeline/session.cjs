// Shared helpers for capturing CafeOS screens from the local demo server.
const path = require("path");
const { launch, newPage, sleep } = require("./cdp.cjs");

const BASE = process.env.APP_BASE || "http://localhost:3217";
const APP = process.env.CUSTOMER_APP_BASE || "http://localhost:4546";
const TZ = process.env.DEMO_TZ || "Europe/London";
const PASSWORD = process.env.DEMO_PASSWORD || "Demo#2026";
const SHOTS = path.join(__dirname, "../assets/screens");

async function setValue(page, selector, value) {
  await page.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.focus(); el.select && el.select(); return true; })()`);
  await page.type(value);
}

async function ownerPage(browserPort, { width = 1440, height = 900, dpr = 1.5, email = "owner@saffron-sips.demo.example" } = {}) {
  const page = await newPage(browserPort);
  await page.viewport(width, height, dpr);
  await page.send("Emulation.setTimezoneOverride", { timezoneId: TZ });
  await page.goto(`${BASE}/auth/login`, { waitMs: 800 });
  const onLogin = await page.eval(`!!document.querySelector('#email')`);
  if (onLogin) {
    await setValue(page, "#email", email);
    await setValue(page, "#password", PASSWORD);
    await page.eval(`document.querySelector('form').requestSubmit()`);
    await page.waitFor(`!location.pathname.startsWith('/auth')`, { timeout: 30000 });
    await sleep(1500);
  }
  return page;
}

// Hide things that only exist because this is a local demo (dev banners, toasts, Next's dev badge).
const TIDY = `(() => {
  const s = document.createElement('style');
  s.textContent = 'nextjs-portal, [data-nextjs-toast], #__next-build-watcher { display: none !important; } * { caret-color: transparent !important; }';
  document.head.appendChild(s); return true; })()`;

module.exports = { BASE, APP, TZ, PASSWORD, SHOTS, ownerPage, setValue, TIDY, launch, newPage, sleep };
