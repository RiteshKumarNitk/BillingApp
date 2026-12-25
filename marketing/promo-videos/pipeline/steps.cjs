// Step runner for screen captures. Each step is a short string:
//   go <path>            navigate (web: path on the app base; flutter: hash route)
//   click <text>         click the visible element whose text is exactly <text> (web pages)
//   clickc <text>        click the smallest visible element whose text contains <text>
//   sel <css>            click the first element matching a CSS selector
//   fill <css>|<value>   focus an input and type a value
//   tap <x> <y>          mouse click at CSS pixel coordinates (Flutter canvas)
//   dtap <x> <y>         double-tap at CSS pixel coordinates (two clicks 120 ms apart)
//   dtapshot <x> <y> <name>  double-tap a reel and shoot at once, retrying until its heart burst shows
//   waitlit <x> <y> <min> [ms]  Flutter: wait until the pixel at x,y is bright (luma >= min), e.g. a video has started
//   tapl <text>[@n]      Flutter: click the n-th semantics node whose label contains <text>
//   taplx <text>[@n]     Flutter: same, label must equal <text>
//   type <text>          type into the focused field
//   flutype <text>       Flutter: focus the app's text-editing input (not its accessibility twin) and type
//   key <name>           press Enter / Escape / Backspace / Tab / ArrowDown / ArrowUp
//   scroll <dy>          scroll the page (web) or the canvas centre (Flutter) by dy pixels
//   wait <ms>            pause
//   js <code>            run JavaScript in the page
//   shot <name>          save a screenshot to <dir>/<name>.png
// A leading "?" makes a step optional: if it fails, the runner logs it and carries on.
const fs = require("fs");
const path = require("path");
const { sleep } = require("./cdp.cjs");

// [r, g, b] of one pixel of a PNG screenshot (device pixels). sharp comes from billing-web.
async function pixelAt(png, x, y) {
  const sharp = require(path.join(__dirname, "../../../billing-web/node_modules", "sharp"));
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const i = (Math.round(y) * info.width + Math.round(x)) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}

const KEYS = { Enter: 13, Escape: 27, Backspace: 8, Tab: 9, ArrowDown: 40, ArrowUp: 38 };

const findText = (text, exact) => `(() => {
  const want = ${JSON.stringify(text)};
  const els = [...document.querySelectorAll('button, a, [role=button], label, div, span, p, td, li, h1, h2, h3, h4')]
    .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; })
    .filter(e => ${exact ? "e.textContent.trim() === want" : "e.textContent.includes(want)"});
  els.sort((a, b) => a.textContent.length - b.textContent.length);
  const el = els.find(e => e.closest('button, a, [role=button], label')) || els[0];
  if (!el) return false;
  const target = el.closest('button, a, [role=button], label') || el;
  target.scrollIntoView({ block: 'center' });
  target.click();
  return true;
})()`;

async function runSteps(page, steps, { base, dir, flutter = false, log = console.log } = {}) {
  for (const raw of steps) {
    const optional = raw.startsWith("?");
    const step = optional ? raw.slice(1) : raw;
    try { await runStep(page, step, { base, dir, flutter, log }); }
    catch (e) { if (!optional) throw e; log(`(skipped optional step "${step}": ${e.message})`); }
  }
}

async function runStep(page, step, { base, dir, flutter, log }) {
  {
    const sp = step.indexOf(" ");
    const op = sp < 0 ? step : step.slice(0, sp);
    const arg = sp < 0 ? "" : step.slice(sp + 1);
    if (op === "go") {
      if (flutter) { await page.eval(`location.hash = ${JSON.stringify("#" + arg)}; true`); await sleep(2800); }
      else await page.goto(base + arg, { waitMs: 2200 });
    } else if (op === "click" || op === "clickc") {
      const ok = await page.eval(findText(arg, op === "click"));
      if (!ok) throw new Error(`no element with text: ${arg}`);
      await sleep(900);
    } else if (op === "sel") {
      const ok = await page.eval(`(() => { const e = document.querySelector(${JSON.stringify(arg)}); if (!e) return false; e.scrollIntoView({block:'center'}); e.click(); return true; })()`);
      if (!ok) throw new Error(`no element: ${arg}`);
      await sleep(900);
    } else if (op === "fill") {
      const [css, value] = arg.split("|");
      const ok = await page.eval(`(() => { const e = document.querySelector(${JSON.stringify(css)}); if (!e) return false; e.focus(); e.select && e.select(); return true; })()`);
      if (!ok) throw new Error(`no input: ${css}`);
      await page.type(value);
      await sleep(400);
    } else if (op === "tapl" || op === "taplx") {
      // Flutter: tap the semantics node whose label contains (tapl) or equals (taplx) the text.
      // Optional "@n" suffix picks the n-th match (0-based), e.g. "tapl Add@1".
      const m = arg.match(/^(.*?)(?:@(\d+))?$/);
      const text = m[1], nth = Number(m[2] || 0);
      await page.eval("(() => { const p = document.querySelector(\"flt-semantics-placeholder\"); if (p) p.click(); return true; })()");
      await sleep(500);
      let pos = null;
      for (let tries = 0; tries < 16 && !pos; tries++) {
        if (tries) { await sleep(500); await page.eval("(() => { const p = document.querySelector(\"flt-semantics-placeholder\"); if (p) p.click(); return true; })()"); }
        pos = await page.eval(`(() => {
        const want = ${JSON.stringify(text)};
        const nodes = [...document.querySelectorAll("flt-semantics, input, textarea")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0; });
        const label = e => (e.getAttribute("aria-label") || "") + " " + (e.textContent || "");
        const hits = nodes.filter(e => ${op === "taplx" ? "(e.getAttribute(\"aria-label\") || e.textContent || \"\").trim() === want" : "label(e).includes(want)"});
        hits.sort((a, b) => label(a).length - label(b).length);
        const el = hits[${nth}];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
      })()`);
      }
      if (!pos) throw new Error(`no flutter node: ${arg}`);
      await page.click(pos[0], pos[1]);
      await sleep(1400);
    } else if (op === "tap") {
      const [x, y] = arg.split(" ").map(Number);
      await page.click(x, y);
      await sleep(1300);
    } else if (op === "dtap") {
      // Flutter takes a second tap 40-300 ms after the first as a double-tap.
      const [x, y] = arg.split(" ").map(Number);
      for (let n = 0; n < 2; n++) {
        await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
        await sleep(40);
        await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
        if (n === 0) await sleep(120);
      }
    } else if (op === "waitlit") {
      // Wait until the canvas is bright at <x> <y> (luma >= <min>), e.g. until a video has drawn its
      // first frame over the dark placeholder. Gives up after <ms> (default 20000).
      const [x, y, min, ms = 20000] = arg.split(" ").map(Number);
      const dpr = await page.eval("devicePixelRatio");
      const end = Date.now() + ms;
      let lit = false;
      while (!lit && Date.now() < end) {
        const [r, g, b] = await pixelAt(await page.screenshot(), x * dpr, y * dpr);
        lit = 0.299 * r + 0.587 * g + 0.114 * b >= min;
        if (!lit) await sleep(1000);
      }
      if (!lit) throw new Error(`still dark at ${x},${y} after ${ms} ms`);
    } else if (op === "dtapshot") {
      // Double-tap, then a full-size shot at once. If the white heart burst isn't at the tap point
      // in the shot (a frame can come too late), double-tap again: on a liked post it only replays
      // the burst. Checked at three points across the heart, so a white milk pour can't pass for it.
      const [xs, ys, name] = arg.split(" ");
      const [x, y] = [Number(xs), Number(ys)];
      const dpr = await page.eval("devicePixelRatio");
      const heartAt = async (buf) => {
        for (const [dx, dy] of [[-30, 0], [0, 10], [30, 0]]) {
          const px = await pixelAt(buf, (x + dx) * dpr, (y + dy) * dpr);
          if (px.some((c) => c < 248)) return false;
        }
        return true;
      };
      let buf, ok = false, attempt = 0;
      while (!ok && attempt < 5) {
        attempt++;
        for (let n = 0; n < 2; n++) {
          await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
          await sleep(40);
          await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
          if (n === 0) await sleep(120);
        }
        buf = await page.screenshot();
        ok = await heartAt(buf);
        if (!ok) await sleep(1500);
      }
      fs.writeFileSync(path.join(dir, `${name}.png`), buf);
      log(`shot ${name}${ok ? ` (heart caught, try ${attempt})` : " (heart NOT caught after 5 tries)"}`);
    } else if (op === "type") { await page.type(arg); await sleep(500); }
    else if (op === "flutype") {
      const ok = await page.eval(`(() => { const i = [...document.querySelectorAll("input, textarea")].find(e => !e.getAttribute("aria-label") && e.getBoundingClientRect().width > 0); if (!i) return false; i.focus(); return true; })()`);
      if (!ok) throw new Error("no Flutter text field is being edited");
      await page.type(arg); await sleep(500);
    }
    else if (op === "key") { await page.key(arg, arg, KEYS[arg] || 0); await sleep(1200); }
    else if (op === "scroll") {
      const vp = await page.eval("[innerWidth, innerHeight]");
      if (flutter) await page.scroll(vp[0] / 2, vp[1] / 2, Number(arg));
      else await page.eval(`(() => { const m = document.querySelector('main') ; const sc = [...document.querySelectorAll('main, main *')].find(e => e.scrollHeight > e.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)); (sc || document.scrollingElement).scrollBy(0, ${Number(arg)}); return true; })()`);
      await sleep(900);
    } else if (op === "wait") await sleep(Number(arg));
    else if (op === "js") await page.eval(arg);
    else if (op === "shot") {
      // Park the pointer in a corner so a hover tooltip (Flutter nav bar) doesn't show in the shot.
      if (flutter) await page.sendWithin(5000, "Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 }).catch((e) => console.error(e.message));
      // Web pages: wait (up to 15 s) until no loading skeleton is visible, so a slow query doesn't
      // leave grey placeholder bars in the shot.
      if (!flutter) {
        const settled = await page.waitFor(`![...document.querySelectorAll('.animate-pulse')].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; })`, { timeout: 15000 }).catch(() => false);
        if (!settled) log(`(still loading when shot: ${arg})`);
        else await sleep(400);
      }
      await sleep(300);
      await page.screenshot(path.join(dir, `${arg}.png`));
      log(`shot ${arg}`);
    } else throw new Error(`unknown step: ${step}`);
  }
}

module.exports = { runSteps };
