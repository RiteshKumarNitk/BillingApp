// Minimal Chrome DevTools Protocol driver for headless Microsoft Edge / Chrome (no dependencies;
// uses Node's built-in WebSocket and fetch). Used to capture app screens and to render video frames.
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const BROWSERS = [
  process.env.BROWSER_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// gpu: use the machine's GPU instead of the SwiftShader software renderer. Set PROMO_GPU=1 to make
// it the default (Flutter web pictures render reliably only with a real GPU).
async function launch({ port = 9333, profile, extraArgs = [], gpu = process.env.PROMO_GPU === "1" } = {}) {
  const exe = BROWSERS.find((b) => fs.existsSync(b));
  if (!exe) throw new Error("No Edge/Chrome found; set BROWSER_PATH");
  const dir = profile || fs.mkdtempSync(path.join(os.tmpdir(), "cdp-profile-"));
  // A browser that is still shutting down holds the profile; a new one started on it would hand
  // over to the old process and exit, leaving nothing on the debugging port. Wait for the lock.
  for (let i = 0; i < 80 && fs.existsSync(path.join(dir, "lockfile")); i++) {
    try { fs.unlinkSync(path.join(dir, "lockfile")); } catch { await sleep(250); }
  }
  const proc = spawn(
    exe,
    [
      "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--no-first-run", "--no-default-browser-check",
      "--disable-extensions", "--hide-scrollbars", "--force-color-profile=srgb", "--disable-gpu-vsync",
      ...(gpu ? ["--enable-gpu", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]), "--autoplay-policy=no-user-gesture-required",
      "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--mute-audio", ...extraArgs, "about:blank",
    ],
    { stdio: "ignore" }
  );
  let up = false;
  for (let i = 0; i < 200 && !up; i++) {
    try { up = (await fetch(`http://127.0.0.1:${port}/json/version`)).ok; } catch {}
    if (!up) await sleep(150);
  }
  if (!up) { try { proc.kill(); } catch {} throw new Error(`browser did not start on port ${port}`); }
  // close(): ask the browser to shut down cleanly first, so the profile (logins, local storage) is
  // written to disk, then make sure the process is gone.
  const close = async () => {
    try {
      const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((res, rej) => { ws.addEventListener("open", res); ws.addEventListener("error", rej); });
      ws.send(JSON.stringify({ id: 1, method: "Browser.close" }));
      await new Promise((res) => { proc.once("exit", res); setTimeout(res, 5000); });
    } catch {}
    try { proc.kill(); } catch {}
  };
  return { proc, port, close };
}

class Page {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = [];
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? reject(new Error(`${msg.error.message} ${msg.error.data || ""}`)) : resolve(msg.result);
      } else if (msg.method) {
        for (const l of this.listeners) l(msg);
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  // Like send, but gives up after ms: with the GPU on, a frame that never arrives can leave a
  // screenshot or an input event unanswered, which would stall the whole capture.
  sendWithin(ms, method, params = {}) {
    let timer;
    const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${method}: no answer in ${ms} ms`)), ms); });
    return Promise.race([this.send(method, params), late]).finally(() => clearTimeout(timer));
  }
  on(method, fn) { this.listeners.push((m) => m.method === method && fn(m.params)); }
  async eval(expr, awaitPromise = true) {
    const r = await this.send("Runtime.evaluate", { expression: expr, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`eval failed: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
    return r.result.value;
  }
  async viewport(width, height, dpr = 1, mobile = false) {
    await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr, mobile });
    if (mobile) await this.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  }
  async goto(url, { waitMs = 600, timeout = 30000 } = {}) {
    const loaded = new Promise((resolve) => {
      const t = setTimeout(resolve, timeout);
      this.on("Page.loadEventFired", () => { clearTimeout(t); resolve(); });
    });
    await this.send("Page.navigate", { url });
    await loaded;
    await sleep(waitMs);
  }
  async waitFor(expr, { timeout = 20000, interval = 200 } = {}) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      try { if (await this.eval(`!!(${expr})`)) return true; } catch {}
      await sleep(interval);
    }
    throw new Error(`timed out waiting for: ${expr}`);
  }
  async click(x, y) {
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"])
      await this.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
  }
  async tap(x, y) {
    await this.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await sleep(60);
    await this.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  async type(text) { await this.send("Input.insertText", { text }); }
  async key(key, code = key, keyCode = 0) {
    await this.send("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: keyCode });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode });
  }
  async scroll(x, y, dy) { await this.send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: dy }); }
  async screenshot(file, { format = "png", quality = 90, clip } = {}) {
    const params = { format, quality: format === "jpeg" ? quality : undefined, captureBeyondViewport: false, clip };
    let r;
    for (let attempt = 1; !r; attempt++) {
      try { r = await this.sendWithin(20000, "Page.captureScreenshot", params); }
      catch (e) { if (attempt === 3) throw e; console.error(`${e.message}; trying again`); await sleep(1000); }
    }
    const buf = Buffer.from(r.data, "base64");
    if (file) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, buf); }
    return buf;
  }
  close() { try { this.ws.close(); } catch {} }
}

async function newPage(port = 9333) {
  const r = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
  const { webSocketDebuggerUrl } = await r.json();
  const ws = new WebSocket(webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener("open", res); ws.addEventListener("error", rej); });
  const page = new Page(ws);
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  return page;
}

module.exports = { launch, newPage, sleep };
