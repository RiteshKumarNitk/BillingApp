// CafeOS promo video engine. Renders one frame of a timeline at time t (seconds) into the DOM, so a
// headless browser can screenshot every frame. Everything is a pure function of t: no CSS
// transitions, no timers. Loaded by stage.html?timeline=<url>.
(function () {
  "use strict";
  const ICONS = window.ICONS || {};
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const eo = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const back = (x) => { x = clamp(x); const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const lerp = (a, b, p) => a + (b - a) * p;
  const h = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
  const px = (n) => `${Math.round(n * 100) / 100}px`;
  const icon = (name, size, stroke = 2) => (ICONS[name] || ICONS.Sparkles || "").replace(/width="\d+"/, `width="${size}"`).replace(/height="\d+"/, `height="${size}"`).replace(/stroke-width="[\d.]+"/, `stroke-width="${stroke}"`);
  const CUP = `<svg viewBox="0 0 1024 1024" width="100%" height="100%"><g transform="translate(512 512) scale(0.9) translate(-492 -512)"><g fill="#FFFFFF"><path d="M328 440 H612 Q640 440 640 468 V600 C640 677 577 740 500 740 H440 C363 740 300 677 300 600 V468 Q300 440 328 440 Z"/><rect x="236" y="772" width="468" height="46" rx="23"/></g><circle cx="652" cy="540" r="74" fill="none" stroke="#FFFFFF" stroke-width="44"/><g fill="none" stroke="#FFFFFF" stroke-width="34" stroke-linecap="round" opacity="0.92"><path d="M390 396 c -30 -28 -30 -58 0 -86 c 30 -28 30 -58 0 -86"/><path d="M470 396 c -30 -28 -30 -58 0 -86 c 30 -28 30 -58 0 -86"/><path d="M550 396 c -30 -28 -30 -58 0 -86 c 30 -28 30 -58 0 -86"/></g></g></svg>`;

  let TL, W, H, P; // timeline, width, height, portrait?
  const scenes = [];
  const pending = [];

  function img(src, parent, cls) {
    const e = h("img", cls, parent);
    pending.push(new Promise((res) => { e.onload = res; e.onerror = () => { console.error("image failed", src); res(); }; }));
    e.src = src;
    return e;
  }
  function logo(parent, size) {
    const l = h("div", "logo", parent);
    const tile = h("div", "tile", l, CUP);
    tile.style.width = tile.style.height = px(size);
    tile.style.padding = px(size * 0.08);
    const word = h("div", "word", l, "Cafe<span>OS</span>");
    word.style.fontSize = px(size * 0.62);
    word.style.marginLeft = px(size * 0.28);
    return l;
  }
  // Fade/slide an element in at `delay` and out at the end of the scene.
  function io(el, lt, dur, delay = 0, dy = 36, d = 0.7) {
    const a = eo((lt - delay) / d), b = eio((lt - (dur - 0.45)) / 0.45);
    el.style.opacity = a * (1 - b);
    el.style.transform = `translateY(${px((1 - a) * dy - b * 18)})`;
  }
  // Index of the last line (with property `key`) that has started, or -1.
  function activeLine(scene, lt, key, lead = 0.12) {
    let idx = -1;
    scene.lines.forEach((l, i) => { if (l[key] != null && lt >= l.ls - lead) idx = i; });
    return idx;
  }

  // ---------------- background ----------------
  function background(stage) {
    const layer = h("div", "layer", stage);
    const cols = document.body.classList.contains("warm") ? ["#FFB38F", "#FFD3B0", "#FF8A5C"] : ["#FF6B4A", "#6366F1", "#2DD4BF"];
    const blobs = cols.map((c, i) => {
      const b = h("div", "blob", layer);
      const s = (P ? 900 : 760) + i * 120;
      b.style.width = b.style.height = px(s);
      // a radial gradient instead of a CSS blur filter: same soft look, a fraction of the render cost
      b.style.background = `radial-gradient(circle at 50% 50%, ${c} 0%, ${c}88 30%, ${c}00 68%)`;
      b.style.opacity = document.body.classList.contains("warm") ? 0.55 : 0.3;
      return { el: b, s, i };
    });
    return (t) => {
      for (const { el, s, i } of blobs) {
        const x = W * [0.15, 0.85, 0.5][i] + Math.sin(t * 0.13 + i * 2) * W * 0.12 - s / 2;
        const y = H * [0.2, 0.75, 1.05][i] + Math.cos(t * 0.11 + i) * H * 0.08 - s / 2;
        el.style.transform = `translate(${px(x)}, ${px(y)})`;
      }
    };
  }

  // ---------------- devices ----------------
  // A browser window or a phone that shows a sequence of screenshots, with crossfades, zooms and taps.
  // A phone of total height hh: bezel b, a status bar above the app screenshot (the captures have
  // none), and a screen exactly tall enough for a 390x844 app screenshot under that bar.
  const SB = 0.115;
  function phoneGeom(hh) { const b = hh * 0.016, sh = hh - 2 * b, sw = sh / (844 / 390 + SB); return { b, sw, sh, w: sw + 2 * b, sb: sw * SB }; }
  function statusBar(screen, g) {
    const bar = h("div", "status", screen);
    Object.assign(bar.style, { height: px(g.sb), fontSize: px(g.sb * 0.36), padding: `0 ${px(g.sw * 0.09)}` });
    h("span", "", bar, "9:41");
    const ic = h("span", "status-icons", bar);
    ic.innerHTML = `<svg viewBox="0 0 54 14" height="${Math.round(g.sb * 0.3)}"><g fill="currentColor"><rect x="0" y="9" width="3" height="5" rx="1"/><rect x="5" y="6" width="3" height="8" rx="1"/><rect x="10" y="3" width="3" height="11" rx="1"/><rect x="15" y="0" width="3" height="14" rx="1"/><path d="M27 3.5c2.6 0 5 1 6.8 2.7l1.3-1.4A11.6 11.6 0 0 0 27 1.5 11.6 11.6 0 0 0 18.9 4.8l1.3 1.4A9.6 9.6 0 0 1 27 3.5zm0 4c1.5 0 2.9.6 3.9 1.5l1.3-1.4A7.6 7.6 0 0 0 27 5.5a7.6 7.6 0 0 0-5.2 2.1l1.3 1.4c1-.9 2.4-1.5 3.9-1.5zm0 4 2.2-2.3a3.3 3.3 0 0 0-4.4 0z"/><rect x="38" y="2" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="40" y="4" width="9" height="6" rx="1.2"/><rect x="52.6" y="5" width="1.4" height="4" rx="0.7"/></g></svg>`;
    return bar;
  }
  function device(parent, kind, box, shots) {
    const root = h("div", "abs", parent);
    let screen, frame, top = 0, bar = null;
    if (kind === "phone") {
      const g = phoneGeom(box.h);
      box.w = g.w;
      frame = h("div", "phone", root);
      const b = g.b;
      Object.assign(frame.style, { left: px(box.x), top: px(box.y), width: px(box.w), height: px(box.h), borderRadius: px(box.w * 0.15) });
      screen = h("div", "screen", frame);
      Object.assign(screen.style, { left: px(b), top: px(b), width: px(g.sw), height: px(g.sh), borderRadius: px(g.sw * 0.13) });
      bar = statusBar(screen, g);
      top = g.sb;
      const isl = h("div", "island", frame);
      Object.assign(isl.style, { top: px(b + g.sb * 0.2), width: px(g.sw * 0.28), height: px(g.sb * 0.62) });
      for (const [side, top, len] of [["right", 0.24, 0.1], ["left", 0.2, 0.06], ["left", 0.29, 0.09]]) {
        const btn = h("div", "btn", frame);
        Object.assign(btn.style, { [side]: px(-4), top: px(box.h * top), width: px(5), height: px(box.h * len) });
      }
    } else {
      frame = h("div", "browser", root);
      Object.assign(frame.style, { left: px(box.x), top: px(box.y), width: px(box.w), height: px(box.h) });
      const bar = h("div", "bar", frame);
      for (const c of ["#FF5F57", "#FEBC2E", "#28C840"]) h("i", "", bar).style.background = c;
      const url = h("div", "url", bar, "");
      screen = h("div", "screen", frame);
      Object.assign(screen.style, { left: "0px", top: "44px", width: px(box.w), height: px(box.h - 44) });
      root._url = url;
    }
    const sw = parseFloat(screen.style.width), sh = parseFloat(screen.style.height);
    const imgs = shots.map((s) => { const e = img(s.src, screen); e.style.width = px(sw); e.style.opacity = 0; return e; });
    const tap = h("div", "tap", screen), dot = h("div", "tapdot", screen);
    tap.style.opacity = dot.style.opacity = 0;
    if (bar) screen.appendChild(bar); // above the screenshots
    return { root, frame, screen, sw, sh, top, vh: sh - top, bar, imgs, tap, dot, shots, url: root._url };
  }
  // zoom rect [x, y, w, h] in image fractions -> transform for the image inside the screen
  function zoomTransform(d, rect, p, imgH) {
    if (!rect) return { s: 1, x: 0, y: 0 };
    const [rx, ry, rw, rh] = rect;
    const sFull = 1;
    const sZoom = Math.min(1 / rw, (d.vh / imgH) / rh);
    const s = lerp(sFull, sZoom, p);
    const cx = (rx + rw / 2) * d.sw, cy = (ry + rh / 2) * imgH;
    let x = d.sw / 2 - cx * s, y = d.vh / 2 - cy * s;
    x = clamp(x, d.sw - d.sw * s, 0);
    y = clamp(y, Math.min(0, d.vh - imgH * s), 0);
    return { s, x: lerp(0, x, 1), y: lerp(0, y, 1) };
  }
  function renderDevice(d, scene, lt, opts = {}) {
    const key = opts.key || "shot";
    const li = activeLine(scene, lt, key);
    const cur = li >= 0 ? scene.lines[li][key] : 0;
    // previous shot (for the crossfade)
    let prev = null, switchAt = 0;
    if (li >= 0) {
      switchAt = scene.lines[li].ls - 0.12;
      for (let j = li - 1; j >= 0; j--) if (scene.lines[j][key] != null && scene.lines[j][key] !== cur) { prev = scene.lines[j][key]; break; }
      if (prev == null && cur !== 0) prev = 0;
    }
    const fade = prev == null ? 1 : eio((lt - switchAt) / 0.45);
    d.imgs.forEach((im, i) => {
      const shot = d.shots[i];
      const imgH = d.sw * (shot.h / shot.w);
      let op = 0;
      if (i === cur) op = fade; else if (i === prev) op = 1;
      // zoom: shot.zoom applies from the start of the line that selected it
      const line = li >= 0 ? scene.lines[li] : null;
      const zr = (line && i === cur && line.zoom) || shot.zoom || null;
      const zStart = i === cur ? (line ? line.ls + (line.zoomDelay || 0.5) : 0.6) : -99;
      const zp = zr ? eio((lt - zStart) / 1.3) : 0;
      const pan = shot.scroll ? eio((lt - (line ? line.ls : 0)) / (shot.scrollDur || 3)) * shot.scroll : 0;
      const z = zoomTransform(d, zr, zp, imgH);
      im.style.opacity = op;
      im.style.transform = `translate(${px(z.x)}, ${px(d.top + z.y - pan * d.sw * (shot.h / shot.w) * z.s)}) scale(${z.s})`;
      if (i === cur) d._z = { z, imgH, pan };
    });
    if (d.url && d.shots[cur]) d.url.textContent = d.shots[cur].url || "";
    if (d.bar && d.shots[cur]) {
      const c = d.shots[cur].top || "#ffffff";
      d.bar.style.background = c;
      const n = parseInt(c.slice(1), 16), lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
      d.bar.style.color = lum < 140 ? "#ffffff" : "#111111";
    }
    // tap ripple
    const tl = activeLine(scene, lt, "tap", 0);
    if (tl >= 0 && d._z) {
      const line = scene.lines[tl];
      const tt = lt - (line.ls + (line.tapDelay || 0.35));
      const [fx, fy] = line.tap;
      const { z, imgH, pan } = d._z;
      const x = z.x + fx * d.sw * z.s, y = d.top + z.y + (fy - pan) * imgH * z.s;
      const r = 26 + eo(tt / 0.6) * 46;
      const vis = tt > 0 && tt < 1.1 ? 1 - clamp((tt - 0.5) / 0.6) : 0;
      Object.assign(d.tap.style, { left: px(x - r), top: px(y - r), width: px(2 * r), height: px(2 * r), opacity: vis });
      const dr = 15 * (tt < 0.15 ? 1.15 : 1);
      Object.assign(d.dot.style, { left: px(x - dr), top: px(y - dr), width: px(2 * dr), height: px(2 * dr), opacity: tt > -0.25 && tt < 1.0 ? clamp(1 - (tt - 0.6) / 0.4) : 0 });
    } else { d.tap.style.opacity = d.dot.style.opacity = 0; }
  }

  // ---------------- text block ----------------
  function textBlock(parent, prm, box, sizes) {
    const wrap = h("div", "abs", parent);
    Object.assign(wrap.style, { left: px(box.x), top: px(box.y), width: px(box.w) });
    const parts = [];
    if (prm.kicker) { const k = h("div", "kicker", wrap, prm.kicker); k.style.fontSize = px(sizes.kicker); k.style.marginBottom = px(sizes.kicker * 0.9); parts.push(k); }
    if (prm.title) { const t = h("div", "title", wrap, prm.title); t.style.fontSize = px(sizes.title); parts.push(t); }
    if (prm.sub) { const s = h("div", "sub", wrap, prm.sub); s.style.fontSize = px(sizes.sub); s.style.marginTop = px(sizes.sub * 0.8); parts.push(s); }
    const items = [];
    if (prm.bullets && sizes.bullet) {
      const ul = h("ul", "bullets", wrap);
      ul.style.marginTop = px(sizes.bullet * 1.4);
      for (const b of prm.bullets) {
        const li = h("li", "", ul);
        li.style.fontSize = px(sizes.bullet);
        li.style.marginBottom = px(sizes.bullet * 0.75);
        const dot = h("span", "dot", li, icon("Check", sizes.bullet * 0.7, 3));
        dot.style.width = dot.style.height = px(sizes.bullet * 1.35);
        dot.style.marginRight = px(sizes.bullet * 0.6);
        h("span", "", li, b);
        items.push(li);
      }
    }
    return {
      render(lt, dur, scene) {
        parts.forEach((p, i) => io(p, lt, dur, 0.15 + i * 0.12));
        const revealAt = items.map((_, i) => {
          const l = scene.lines.find((x) => x.bullet === i);
          return l ? l.ls : 0.7 + i * 0.35;
        });
        items.forEach((li, i) => io(li, lt, dur, revealAt[i], 24, 0.55));
      },
    };
  }

  // ---------------- scene types ----------------
  const TYPES = {};

  TYPES.logo = (root, s) => {
    const p = s.params;
    const size = P ? 190 : 170;
    const l = logo(root, size);
    l.style.position = "absolute";
    const tag = h("div", "sub abs", root, p.tagline || "");
    tag.style.fontSize = px(P ? 52 : 44); tag.style.textAlign = "center"; tag.style.width = px(W * 0.86); tag.style.left = px(W * 0.07);
    tag.style.fontWeight = 600;
    const rings = [0, 1, 2].map(() => { const r = h("div", "abs", root); r.style.border = "2px solid var(--accent)"; r.style.borderRadius = "50%"; return r; });
    return (lt, dur) => {
      const a = back((lt - 0.1) / 0.9), out = eio((lt - (dur - 0.45)) / 0.45);
      const lw = l.offsetWidth, lh = l.offsetHeight;
      l.style.left = px(W / 2 - lw / 2); l.style.top = px(H * (P ? 0.4 : 0.38) - lh / 2);
      l.style.opacity = clamp(a) * (1 - out);
      l.style.transform = `scale(${lerp(0.8, 1, a) * (1 - out * 0.05)})`;
      tag.style.top = px(H * (P ? 0.4 : 0.38) + lh / 2 + (P ? 70 : 50));
      io(tag, lt, dur, 0.6);
      rings.forEach((r, i) => {
        const k = ((lt * 0.45 + i / 3) % 1);
        const d = size * (1.4 + k * 2.6);
        Object.assign(r.style, { width: px(d), height: px(d), left: px(W / 2 - d / 2), top: px(H * (P ? 0.4 : 0.38) - d / 2), opacity: (1 - k) * 0.35 * (1 - out) * clamp(lt / 0.6) });
      });
    };
  };

  TYPES.title = (root, s) => {
    const p = s.params;
    const l = logo(root, P ? 150 : 130);
    l.style.position = "absolute";
    const t = h("div", "title abs", root, p.title || "");
    t.style.fontSize = px(P ? 96 : 92); t.style.textAlign = "center"; t.style.width = px(W * 0.88); t.style.left = px(W * 0.06);
    const sub = h("div", "sub abs", root, p.sub || "");
    sub.style.fontSize = px(P ? 46 : 40); sub.style.textAlign = "center"; sub.style.width = px(W * 0.8); sub.style.left = px(W * 0.1);
    return (lt, dur) => {
      l.style.left = px(W / 2 - l.offsetWidth / 2); l.style.top = px(H * (P ? 0.3 : 0.24));
      t.style.top = px(H * (P ? 0.42 : 0.45)); sub.style.top = px(H * (P ? 0.42 : 0.45) + t.offsetHeight + 30);
      io(l, lt, dur, 0.1); io(t, lt, dur, 0.35); io(sub, lt, dur, 0.6);
    };
  };

  TYPES.statement = (root, s) => {
    const p = s.params;
    const wrap = h("div", "abs", root);
    Object.assign(wrap.style, { left: px(W * (P ? 0.08 : 0.12)), top: px(H * (P ? 0.2 : 0.2)), width: px(W * (P ? 0.84 : 0.76)) });
    const k = h("div", "kicker", wrap, p.kicker || ""); k.style.fontSize = px(P ? 34 : 28); k.style.marginBottom = px(34);
    const items = (p.statements || []).map((txt) => { const e = h("div", "title", wrap, txt); e.style.fontSize = px(P ? 68 : 58); e.style.marginBottom = px(P ? 44 : 30); e.style.fontWeight = 750; return e; });
    return (lt, dur) => {
      io(k, lt, dur, 0.1);
      items.forEach((e, i) => {
        const l = s.lines.find((x) => x.statement === i);
        const at = l ? l.ls : 0.4 + i * 1.2;
        io(e, lt, dur, at - 0.1, 30);
        const cur = s.lines.filter((x) => x.statement != null && lt >= x.ls - 0.1).map((x) => x.statement).pop();
        e.style.color = cur === i ? "var(--ink)" : "var(--sub)";
      });
    };
  };

  TYPES.pains = (root, s) => {
    const p = s.params;
    const title = h("div", "title abs", root, p.title || "");
    title.style.fontSize = px(P ? 80 : 72); title.style.textAlign = "center"; title.style.width = px(W * 0.9); title.style.left = px(W * 0.05);
    title.style.top = px(P ? 220 : 120);
    const cols = P ? 2 : 3, cw = P ? 450 : 500, ch = P ? 220 : 170, gap = P ? 36 : 40;
    const gx = (W - (cols * cw + (cols - 1) * gap)) / 2, gy = P ? 520 : 340;
    const cards = p.items.map((it, i) => {
      const c = h("div", "card", root);
      const col = i % cols, row = Math.floor(i / cols);
      Object.assign(c.style, { left: px(gx + col * (cw + gap)), top: px(gy + row * (ch + gap)), width: px(cw), height: px(ch), display: "flex", alignItems: "center", padding: px(30) });
      const b = h("div", "icon-badge", c, icon(it.icon, 38)); b.style.width = b.style.height = px(76); b.style.flex = "none";
      b.style.color = "#F87171"; b.style.background = "rgba(248,113,113,0.14)";
      const t = h("div", "", c, it.text); t.style.fontSize = px(P ? 36 : 32); t.style.fontWeight = 700; t.style.marginLeft = px(26); t.style.lineHeight = 1.2;
      return c;
    });
    return (lt, dur) => {
      io(title, lt, dur, 0.1);
      const span = Math.max(1.2, Math.min(dur * 0.55, 4));
      cards.forEach((c, i) => {
        const a = back((lt - (0.5 + (i * span) / cards.length)) / 0.6), out = eio((lt - (dur - 0.45)) / 0.45);
        c.style.opacity = clamp(a) * (1 - out);
        c.style.transform = `translateY(${px((1 - a) * 40)}) scale(${lerp(0.92, 1, a)})`;
      });
    };
  };

  TYPES.grid = (root, s) => {
    const p = s.params;
    const tb = textBlock(root, { kicker: p.kicker, title: p.title }, { x: W * 0.08, y: P ? 180 : 110, w: W * 0.84 }, { kicker: P ? 32 : 26, title: P ? 76 : 64 });
    // Portrait: three rows of cards end above the captions (75% height).
    const cols = P ? 2 : 3, cw = P ? 450 : 520, ch = P ? 252 : 230, gap = P ? 30 : 36;
    const gx = (W - (cols * cw + (cols - 1) * gap)) / 2, gy = P ? 520 : 380;
    const cards = p.items.map((it, i) => {
      const c = h("div", "card", root);
      const col = i % cols, row = Math.floor(i / cols);
      Object.assign(c.style, { left: px(gx + col * (cw + gap)), top: px(gy + row * (ch + gap)), width: px(cw), height: px(ch), padding: px(34) });
      const b = h("div", "icon-badge", c, icon(it.icon, 40)); b.style.width = b.style.height = px(80);
      const t = h("div", "", c, it.title); t.style.fontSize = px(P ? 38 : 34); t.style.fontWeight = 800; t.style.marginTop = px(24);
      const d = h("div", "sub", c, it.text); d.style.fontSize = px(P ? 28 : 25); d.style.marginTop = px(8);
      return c;
    });
    return (lt, dur) => {
      tb.render(lt, dur, s);
      cards.forEach((c, i) => {
        const l = s.lines.find((x) => x.item === i);
        const at = l ? l.ls : 0.5 + i * 0.22;
        const a = back((lt - at) / 0.6), out = eio((lt - (dur - 0.45)) / 0.45);
        c.style.opacity = clamp(a) * (1 - out);
        c.style.transform = `translateY(${px((1 - a) * 40)}) scale(${lerp(0.94, 1, a)})`;
      });
    };
  };

  TYPES.steps = (root, s) => {
    const p = s.params;
    const tb = textBlock(root, { kicker: p.kicker, title: p.title }, { x: W * 0.08, y: P ? 180 : 120, w: W * 0.84 }, { kicker: P ? 32 : 26, title: P ? 76 : 64 });
    const n = p.items.length;
    const line = h("div", "abs", root); line.style.background = "var(--card-line)";
    const prog = h("div", "abs", root); prog.style.background = "var(--accent)";
    const nodes = p.items.map((it, i) => {
      const e = h("div", "abs", root);
      const num = h("div", "", e, String(i + 1));
      Object.assign(num.style, { width: px(84), height: px(84), borderRadius: "50%", background: "var(--accent)", color: "#fff", fontWeight: 800, fontSize: px(38), display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 12px 30px rgba(232,85,58,0.35)" });
      const t = h("div", "", e, it); t.style.fontSize = px(P ? 40 : 30); t.style.fontWeight = 700; t.style.lineHeight = 1.25;
      if (P) { Object.assign(e.style, { left: px(140), top: px(560 + i * 190), display: "flex", alignItems: "center", width: px(820) }); t.style.marginLeft = px(40); }
      else { const sp = (W - 240) / n; Object.assign(e.style, { left: px(120 + i * sp), top: px(480), width: px(sp - 30), display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }); t.style.marginTop = px(30); num.style.margin = "0 auto"; }
      return e;
    });
    if (P) Object.assign(line.style, { left: px(140 + 40), top: px(600), width: px(4), height: px((n - 1) * 190) });
    else { const sp = (W - 240) / n; Object.assign(line.style, { left: px(120 + sp / 2 - 15), top: px(520), height: px(4), width: px(sp * (n - 1)) }); }
    return (lt, dur) => {
      tb.render(lt, dur, s);
      const at = nodes.map((_, i) => { const l = s.lines.find((x) => x.step === i); return l ? l.ls : 0.6 + i * ((dur - 1.5) / n); });
      nodes.forEach((e, i) => io(e, lt, dur, at[i], 30));
      const k = clamp(nodes.reduce((acc, _, i) => (lt >= at[i] ? i : acc), 0) / Math.max(1, n - 1));
      const out = 1 - eio((lt - (dur - 0.45)) / 0.45);
      line.style.opacity = prog.style.opacity = out * clamp(lt / 0.6);
      if (P) Object.assign(prog.style, { left: line.style.left, top: line.style.top, width: px(4), height: px(parseFloat(line.style.height) * k) });
      else Object.assign(prog.style, { left: line.style.left, top: line.style.top, height: px(4), width: px(parseFloat(line.style.width) * k) });
    };
  };

  TYPES.device = (root, s) => {
    const p = s.params;
    const shots = p.shots;
    const isPhone = p.device === "phone";
    let tb, dev, phone2;
    if (P) {
      tb = textBlock(root, { kicker: p.kicker, title: p.title }, { x: 80, y: 150, w: W - 160 }, { kicker: 30, title: 70 });
      // Portrait: the phone ends above the captions (which sit at 75% height, clear of the Reels/Shorts
      // overlay at the bottom of the screen).
      if (isPhone) { const hh = 1000, ww = phoneGeom(hh).w; dev = device(root, "phone", { x: (W - ww) / 2, y: 400, h: hh }, shots); }
      else { const ww = 1000, hh = 44 + ww * (shots[0].h / shots[0].w); dev = device(root, "browser", { x: 40, y: 560, w: ww, h: hh }, shots); }
    } else {
      const left = p.side !== "right";
      if (isPhone) {
        const hh = 880, ww = phoneGeom(hh).w;
        dev = device(root, "phone", { x: left ? W - ww - 250 : 250, y: 56, h: hh }, shots);
        tb = textBlock(root, p, { x: left ? 150 : W - 150 - 760, y: 250, w: 760 }, { kicker: 26, title: 72, sub: 30, bullet: 32 });
      } else {
        const ww = 1180, hh = 44 + ww * (shots[0].h / shots[0].w);
        dev = device(root, "browser", { x: left ? W - ww - 70 : 70, y: (H - hh) / 2 - 20, w: ww, h: hh }, shots);
        tb = textBlock(root, p, { x: left ? 90 : W - 90 - 560, y: 230, w: 560 }, { kicker: 24, title: 58, sub: 26, bullet: 27 });
      }
    }
    if (p.phoneShots) {
      const hh = P ? 700 : 600, ww = phoneGeom(hh).w;
      // Landscape: in front of the browser's outer corner, on the side away from the text.
      const pl = p.side === "right" ? 36 : W - ww - 36;
      phone2 = device(root, "phone", P ? { x: W - ww - 40, y: 1060, h: hh } : { x: pl, y: H - hh - 150, h: hh }, p.phoneShots);
    }
    return (lt, dur) => {
      tb.render(lt, dur, s);
      const a = eo((lt - 0.2) / 0.9), out = eio((lt - (dur - 0.45)) / 0.45);
      dev.root.style.opacity = a * (1 - out);
      dev.root.style.transform = `translateY(${px((1 - a) * 80 - out * 30)})`;
      renderDevice(dev, s, lt);
      if (phone2) {
        const li = s.lines.findIndex((x) => x.phone != null);
        const at = li >= 0 ? s.lines[li].ls - 0.2 : 1.2;
        const b = eo((lt - at) / 0.8);
        phone2.root.style.opacity = b * (1 - out);
        phone2.root.style.transform = `translateY(${px((1 - b) * 120)})`;
        renderDevice(phone2, s, lt, { key: "phone" });
      }
    };
  };

  TYPES.hub = (root, s) => {
    const p = s.params;
    const tb = textBlock(root, { kicker: p.kicker, title: p.title }, { x: W * 0.08, y: P ? 160 : 70, w: W * 0.84 }, { kicker: P ? 30 : 24, title: P ? 68 : 56 });
    // Landscape: the bottom node and its label end above the captions.
    const cx = W / 2, cy = P ? H * 0.56 : H * 0.555, rx = P ? 360 : 600, ry = P ? 520 : 250;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", W); svg.setAttribute("height", H); svg.style.position = "absolute"; svg.style.left = svg.style.top = "0";
    root.appendChild(svg);
    const n = p.nodes.length;
    const pts = p.nodes.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
    const lines = pts.map(([x, y]) => {
      const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
      l.setAttribute("x1", cx); l.setAttribute("y1", cy); l.setAttribute("x2", x); l.setAttribute("y2", y);
      l.setAttribute("stroke", "var(--accent)"); l.setAttribute("stroke-width", "3"); l.setAttribute("stroke-opacity", "0.45"); l.setAttribute("stroke-dasharray", "8 10");
      svg.appendChild(l); return l;
    });
    const pulses = pts.map(() => { const c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.setAttribute("r", "9"); c.setAttribute("fill", "var(--accent)"); svg.appendChild(c); return c; });
    const center = h("div", "abs", root);
    const cs = P ? 250 : 230;
    Object.assign(center.style, { width: px(cs), height: px(cs), left: px(cx - cs / 2), top: px(cy - cs / 2), borderRadius: "50%", background: "linear-gradient(135deg,#FF8A5C,#FF6B4A 55%,#E8553A)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 30px 80px rgba(232,85,58,0.45)", padding: px(cs * 0.2) });
    center.innerHTML = CUP;
    const nodes = p.nodes.map((nd, i) => {
      const e = h("div", "hub-node", root);
      const ring = h("div", "ring", e, icon(nd.icon, P ? 46 : 40)); ring.style.width = ring.style.height = px(P ? 116 : 100);
      const t = h("div", "", e, nd.label); t.style.fontSize = px(P ? 32 : 26); t.style.marginTop = px(12);
      Object.assign(e.style, { width: px(240), left: px(pts[i][0] - 120), top: px(pts[i][1] - (P ? 58 : 50)) });
      return e;
    });
    return (lt, dur) => {
      tb.render(lt, dur, s);
      const out = 1 - eio((lt - (dur - 0.45)) / 0.45);
      const a = back((lt - 0.3) / 0.8);
      center.style.opacity = clamp(a) * out; center.style.transform = `scale(${lerp(0.6, 1, a) * (1 + 0.02 * Math.sin(lt * 3))})`;
      const span = Math.min(dur * 0.5, 3.2);
      nodes.forEach((e, i) => {
        const at = 0.7 + (i * span) / n;
        const b = back((lt - at) / 0.6);
        e.style.opacity = clamp(b) * out; e.style.transform = `scale(${lerp(0.7, 1, b)})`;
        lines[i].setAttribute("stroke-dashoffset", String(-lt * 30));
        lines[i].style.opacity = clamp((lt - at) / 0.5) * out;
        const k = ((lt - at) * 0.5 + i * 0.13) % 1;
        const show = lt > at + 0.4 ? out : 0;
        const [x, y] = pts[i];
        const dirOut = Math.floor((lt - at) * 0.5 + i * 0.13) % 2 === 0;
        const f = dirOut ? k : 1 - k;
        pulses[i].setAttribute("cx", lerp(cx, x, f)); pulses[i].setAttribute("cy", lerp(cy, y, f));
        pulses[i].setAttribute("opacity", show * Math.sin(Math.PI * k));
      });
    };
  };

  TYPES.ambiance = (root, s) => {
    const p = s.params;
    const sceneEl = h("div", "layer", root);
    // warm window light
    const glow = h("div", "abs", sceneEl);
    Object.assign(glow.style, { left: px(-W * 0.2), top: px(-H * 0.4), width: px(W * 1.4), height: px(H * 1.2), background: "radial-gradient(ellipse at 70% 30%, rgba(255,214,170,0.9), rgba(255,214,170,0) 60%)" });
    // pendant lamps
    const lamps = (P ? [0.2, 0.8] : [0.71, 0.84, 0.95]).map((fx, i) => {
      const g = h("div", "abs", sceneEl);
      const cord = h("div", "abs", g); Object.assign(cord.style, { left: px(-1), top: "0px", width: "2px", height: px(H * (P ? 0.16 : 0.2) + i * 30), background: "#5B3B2A" });
      const shade = h("div", "abs", g);
      const sw = P ? 170 : 150;
      Object.assign(shade.style, { left: px(-sw / 2), top: px(H * (P ? 0.16 : 0.2) + i * 30), width: px(sw), height: px(sw * 0.55), background: "#2F3446", borderRadius: `${px(sw / 2)} ${px(sw / 2)} 8px 8px` });
      const bulb = h("div", "abs", g);
      Object.assign(bulb.style, { left: px(-sw * 0.9), top: px(H * (P ? 0.16 : 0.2) + i * 30 + sw * 0.35), width: px(sw * 1.8), height: px(sw * 1.4), background: "radial-gradient(ellipse at 50% 20%, rgba(255,226,170,0.95), rgba(255,200,120,0) 65%)" });
      g.style.left = px(W * fx);
      return { g, i };
    });
    // counter
    const counter = h("div", "abs", sceneEl);
    Object.assign(counter.style, { left: "0px", width: px(W), top: px(H * (P ? 0.72 : 0.74)), height: px(H * 0.3), background: "linear-gradient(180deg,#C98B5A,#9C6238)" });
    const edge = h("div", "abs", sceneEl);
    Object.assign(edge.style, { left: "0px", width: px(W), top: px(H * (P ? 0.72 : 0.74) - 14), height: "18px", background: "#E0A878" });
    // items
    const items = (p.items || []).map((name, i) => {
      const e = img(`../assets/illustrations/products-clear/${name}.png`, sceneEl, "abs");
      const size = P ? 420 : 380;
      e.style.width = e.style.height = px(size);
      return { e, i, size };
    });
    const bokeh = [...Array(14)].map((_, i) => { const b = h("div", "abs", sceneEl); const r = 20 + (i * 37) % 60; Object.assign(b.style, { width: px(r), height: px(r), borderRadius: "50%", background: "rgba(255,236,200,0.55)", filter: "blur(6px)" }); return { b, i, r }; });
    const tb = h("div", "abs", root);
    Object.assign(tb.style, { left: px(P ? 70 : 120), top: px(P ? 520 : 130), width: px(P ? W - 140 : 1000) });
    const t1 = h("div", "title", tb, p.headline || ""); t1.style.fontSize = px(P ? 96 : 84);
    const t2 = h("div", "title accent", tb, p.headline2 || ""); t2.style.fontSize = px(P ? 96 : 84); t2.style.marginTop = px(8);
    const sb = h("div", "sub", tb, p.sub || ""); sb.style.fontSize = px(P ? 40 : 34); sb.style.marginTop = px(30);
    return (lt, dur) => {
      const cam = 1 + 0.05 * clamp(lt / dur);
      sceneEl.style.transform = `scale(${cam})`; sceneEl.style.transformOrigin = "60% 70%";
      const out = 1 - eio((lt - (dur - 0.5)) / 0.5);
      sceneEl.style.opacity = clamp(lt / 0.5) * out;
      lamps.forEach(({ g, i }) => { g.style.transform = `rotate(${Math.sin(lt * 0.9 + i) * 1.5}deg)`; g.style.transformOrigin = "0 0"; });
      const n = items.length;
      items.forEach(({ e, i, size }) => {
        const slot = P ? [0.08, 0.5, 0.22, 0.62][i % 4] : 0.36 + (i * 0.62) / Math.max(1, n);
        const baseY = H * (P ? 0.72 : 0.74) - size * 0.86 + (P && i >= 2 ? -size * 0.5 : 0);
        const a = back((lt - (0.3 + i * 0.25)) / 0.8);
        e.style.left = px(W * slot - (P ? 0 : size / 2));
        e.style.top = px(baseY + (1 - a) * 120 + Math.sin(lt * 1.4 + i) * 6);
        e.style.opacity = clamp(a);
      });
      bokeh.forEach(({ b, i, r }) => {
        const x = ((i * 0.137 + lt * 0.012 * (1 + (i % 3))) % 1) * W;
        const y = H * (0.1 + ((i * 0.29) % 0.6)) + Math.sin(lt * 0.5 + i) * 20;
        Object.assign(b.style, { left: px(x), top: px(y), opacity: 0.35 + 0.35 * Math.sin(lt * 0.8 + i) });
      });
      io(t1, lt, dur, 0.5, 40); io(t2, lt, dur, 1.0, 40); io(sb, lt, dur, 1.5, 30);
    };
  };

  TYPES.cta = (root, s) => {
    const p = s.params;
    const wrap = h("div", "abs", root);
    Object.assign(wrap.style, { left: px(W * 0.08), width: px(W * 0.84), top: px(P ? 220 : 120), display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" });
    const l = logo(wrap, P ? 120 : 96);
    const hl = h("div", "title", wrap, p.headline || ""); hl.style.fontSize = px(P ? 84 : 76); hl.style.marginTop = px(P ? 70 : 46);
    const sub = h("div", "sub", wrap, p.sub || ""); sub.style.fontSize = px(P ? 40 : 34); sub.style.marginTop = px(24);
    const many = !P && [p.badge, p.qrSvg, (p.contact || []).length].filter(Boolean).length > 2;
    const row = h("div", "", wrap); Object.assign(row.style, { display: "flex", flexDirection: P ? "column" : "row", alignItems: "center", gap: px(P ? 40 : many ? 44 : 60), marginTop: px(P ? 70 : 54) });
    let badge, qrBox;
    if (p.badge) {
      badge = h("div", "", row); Object.assign(badge.style, { display: "flex", alignItems: "center", gap: px(18), padding: `${px(22)} ${px(34)}`, borderRadius: px(22), background: "#111", color: "#fff", fontWeight: 700, fontSize: px(P ? 36 : 30), flexShrink: 0, whiteSpace: "nowrap" });
      badge.innerHTML = `${icon("Smartphone", P ? 44 : 38)}<span>${p.badge}</span>`;
    }
    if (p.qrSvg) {
      qrBox = h("div", "", row); Object.assign(qrBox.style, { display: "flex", alignItems: "center", gap: px(26), flexShrink: 0 });
      const q = h("div", "qr", qrBox, p.qrSvg); q.style.width = q.style.height = px(P ? 300 : 230);
      const ql = h("div", "", qrBox, p.qrLabel || ""); Object.assign(ql.style, { fontWeight: 700, fontSize: px(P ? 34 : 28), textAlign: "left", maxWidth: px(many ? 240 : 320) });
    }
    const contact = h("div", "", row); Object.assign(contact.style, { display: "flex", flexDirection: "column", gap: px(16), alignItems: P ? "center" : "flex-start", flexShrink: 0, whiteSpace: "nowrap" });
    for (const [ic, txt] of p.contact || []) {
      const c = h("div", "", contact); Object.assign(c.style, { display: "flex", alignItems: "center", gap: px(16), fontSize: px(P ? 34 : 28), fontWeight: 650 });
      const b = h("span", "icon-badge", c, icon(ic, P ? 30 : 26)); b.style.width = b.style.height = px(P ? 58 : 50); b.style.borderRadius = px(14);
      h("span", "", c, txt);
    }
    const sp = h("div", "smallprint abs", root, p.smallprint || "");
    // Portrait: between the contact details and the captions.
    Object.assign(sp.style, { left: px(P ? 60 : 0), width: px(P ? W - 120 : W), textAlign: "center", top: px(P ? 1330 : H - 140), fontSize: px(P ? 26 : 20) });
    return (lt, dur) => {
      io(l, lt, dur, 0.1); io(hl, lt, dur, 0.35); io(sub, lt, dur, 0.6);
      [badge, qrBox, contact].filter(Boolean).forEach((e, i) => io(e, lt, dur, 0.9 + i * 0.25));
      sp.style.opacity = clamp((lt - 1.4) / 0.6) * (1 - eio((lt - (dur - 0.45)) / 0.45));
    };
  };

  // ---------------- captions ----------------
  let capWrap, capEl;
  function captions(t) {
    const c = TL.captions.find((x) => t >= x.start && t < x.end);
    if (!c) { capEl.style.opacity = 0; return; }
    if (capEl._text !== c.text) { capEl.textContent = c.text; capEl._text = c.text; }
    const a = clamp((t - c.start) / 0.12), b = clamp((c.end - t) / 0.12);
    capEl.style.opacity = Math.min(a, b);
  }

  // ---------------- boot ----------------
  async function boot() {
    const q = new URLSearchParams(location.search);
    TL = await (await fetch(q.get("timeline"))).json();
    window.__timeline = { scenes: TL.scenes.map((s) => ({ start: s.start, end: s.end })) };
    W = TL.width; H = TL.height; P = H > W;
    document.body.classList.add(TL.theme || "dark");
    const stage = document.getElementById("stage");
    Object.assign(stage.style, { width: px(W), height: px(H) });
    const bg = background(stage);
    for (const sc of TL.scenes) {
      const root = h("div", "scene", stage);
      sc.lines.forEach((l) => { l.ls = l.start - sc.start; l.le = l.end - sc.start; });
      const render = TYPES[sc.type](root, sc);
      scenes.push({ sc, root, render });
    }
    capWrap = h("div", "", stage); capWrap.id = "captions";
    capEl = h("div", "cap", capWrap);
    if (P) { capWrap.style.top = px(H * 0.75); capEl.style.fontSize = px(46); capEl.style.maxWidth = px(940); capEl.style.padding = `${px(18)} ${px(30)}`; }
    else { capWrap.style.bottom = px(46); capEl.style.fontSize = px(36); capEl.style.maxWidth = px(1500); capEl.style.padding = `${px(14)} ${px(28)}`; }
    if (TL.captionsOff) capWrap.style.display = "none";
    await document.fonts.ready;
    await Promise.all(pending);
    window.renderAt = (t) => {
      bg(t);
      for (const s of scenes) {
        const on = t >= s.sc.start && t < s.sc.end;
        s.root.style.display = on ? "block" : "none";
        if (on) s.render(t - s.sc.start, s.sc.end - s.sc.start);
      }
      captions(t);
      return true;
    };
    window.renderAt(0);
    window.__ready = true;
  }
  boot().catch((e) => { console.error(e); window.__error = String(e && e.stack || e); });
})();
