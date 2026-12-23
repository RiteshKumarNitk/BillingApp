// Builds one promo video from a spec in videos/<name>.cjs:
//   1. voice-over: every narration line -> Kokoro TTS (cached in out/vo-cache)
//   2. timeline: scene and line times from the real voice-over lengths -> out/<id>/timeline.json
//   3. subtitles: out/<id>/<id>.srt and .vtt (also burned into the picture)
//   4. audio: voice-over, procedural music ducked under it, sound effects, loudness to -16 LUFS
//   5. picture: engine/stage.html rendered frame by frame in headless Edge, piped to x264
//   6. mux -> out/<id>/<id>.mp4
//
// Usage: node pipeline/make-video.cjs <spec> [--workers 3] [--stills 2,15,40] [--to 12] [--no-video]
//   --stills  only save PNG frames at these times (layout check), no video
//   --to      render only the first N seconds (quick preview)
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn, spawnSync } = require("child_process");
const { launch, newPage, sleep } = require("./cdp.cjs");
const { buildIcons, qrSvg } = require("./build-assets.cjs");
const { SR, synthMusic, whoosh, pop, chime } = require("./music.cjs");

const ROOT = path.join(__dirname, "..");
const HOME = os.homedir();
const TOOLS = process.env.PROMO_TOOLS || path.join(HOME, ".faceless-shorts");
const FFMPEG = process.env.FFMPEG || path.join(TOOLS, "bin", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
const PYTHON = process.env.PYTHON || path.join(TOOLS, "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const KOKORO = { model: path.join(TOOLS, "kokoro/kokoro-v1.0.onnx"), voices: path.join(TOOLS, "kokoro/voices-v1.0.bin") };
const SERVE_PORT = 4547;

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : dflt; };
const flag = (name) => args.includes(`--${name}`);

// ---------- helpers ----------
function pngSize(file) {
  const b = Buffer.alloc(24);
  const fd = fs.openSync(file, "r"); fs.readSync(fd, b, 0, 24, 0); fs.closeSync(fd);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
// Colour of a screenshot's top edge (average of its first rows), so a phone status bar can match the
// app screen under it. Decodes only the first rows of the PNG (8-bit RGB/RGBA, non-interlaced).
function topColor(file, rows = 6) {
  const b = fs.readFileSync(file);
  let p = 8, w = 0, ct = 0, depth = 0;
  const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString("ascii", p + 4, p + 8), data = b.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") { w = data.readUInt32BE(0); depth = data[8]; ct = data[9]; }
    if (type === "IDAT") idat.push(data);
    if (type === "IEND") break;
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0;
  if (depth !== 8 || !bpp) return null;
  const raw = require("zlib").inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  let prev = Buffer.alloc(stride);
  const sum = [0, 0, 0];
  for (let y = 0; y < rows; y++) {
    const ft = raw[y * (stride + 1)], line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const left = i >= bpp ? line[i - bpp] : 0, up = prev[i], ul = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (ft === 1) v += left; else if (ft === 2) v += up; else if (ft === 3) v += (left + up) >> 1;
      else if (ft === 4) { const pp = left + up - ul, pa = Math.abs(pp - left), pb = Math.abs(pp - up), pc = Math.abs(pp - ul); v += pa <= pb && pa <= pc ? left : pb <= pc ? up : ul; }
      line[i] = v & 255;
    }
    for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) sum[c] += line[x * bpp + c];
    prev = line;
  }
  const n = w * rows;
  return "#" + sum.map((v) => Math.round(v / n).toString(16).padStart(2, "0")).join("");
}
// shot("o-pos-cart", { zoom: [...] }) -> what the engine needs to show a screenshot
function shot(name, extra = {}) {
  const file = path.join(ROOT, "assets/screens", `${name}.png`);
  if (!fs.existsSync(file)) throw new Error(`missing screenshot ${name}.png: run the capture scripts`);
  return { src: `../assets/screens/${name}.png`, ...pngSize(file), top: topColor(file), ...extra };
}

function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, fmt, data;
  while (p < b.length) {
    const id = b.toString("ascii", p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === "fmt ") fmt = { channels: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === "data") data = b.subarray(p + 8, p + 8 + size);
    p += 8 + size + (size % 2);
  }
  if (!fmt || !data || fmt.bits !== 16) throw new Error(`unsupported wav ${file}`);
  const n = data.length / 2 / fmt.channels;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = data.readInt16LE(i * 2 * fmt.channels) / 32768;
  return { rate: fmt.rate, samples: out };
}
function writeWav(file, channels) {
  const n = channels[0].length, ch = channels.length;
  const b = Buffer.alloc(44 + n * 2 * ch);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2 * ch, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(ch, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2 * ch, 28);
  b.writeUInt16LE(2 * ch, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2 * ch, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, channels[c][i])) * 32767), 44 + (i * ch + c) * 2);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, b);
}
// 24 kHz mono -> 48 kHz, with leading/trailing silence trimmed (keeps 60 ms of air).
function prepVoice({ rate, samples }) {
  let a = 0, b = samples.length - 1;
  while (a < b && Math.abs(samples[a]) < 0.012) a++;
  while (b > a && Math.abs(samples[b]) < 0.012) b--;
  const pad = Math.floor(0.06 * rate);
  a = Math.max(0, a - pad); b = Math.min(samples.length - 1, b + pad);
  const ratio = SR / rate, n = Math.floor((b - a + 1) * ratio);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = a + i / ratio, j = Math.floor(x), f = x - j;
    out[i] = samples[j] * (1 - f) + (samples[Math.min(j + 1, b)] || 0) * f;
  }
  return out;
}
const fmtTime = (t, sep) => {
  const ms = Math.round(t * 1000);
  const hh = String(Math.floor(ms / 3600000)).padStart(2, "0"), mm = String(Math.floor(ms / 60000) % 60).padStart(2, "0");
  const ss = String(Math.floor(ms / 1000) % 60).padStart(2, "0"), mmm = String(ms % 1000).padStart(3, "0");
  return `${hh}:${mm}:${ss}${sep}${mmm}`;
};
function run(cmd, argv, { input } = {}) {
  const r = spawnSync(cmd, argv, { input, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${path.basename(cmd)} failed (${r.status}): ${(r.stderr || r.stdout || "").slice(-2000)}`);
  return r;
}

// ---------- 1. voice-over ----------
function voiceJobs(spec) {
  const jobs = [];
  const cache = path.join(ROOT, "out/vo-cache");
  for (const sc of spec.scenes) for (const line of sc.lines) {
    if (!line.text) continue;
    const say = line.say || line.text;
    const voice = line.voice || spec.voice || "af_heart", speed = line.speed || spec.speed || 1;
    const key = crypto.createHash("sha1").update(`${voice}|${speed}|${say}`).digest("hex").slice(0, 16);
    line._wav = path.join(cache, `${key}.wav`);
    jobs.push({ text: say, voice, speed, out: line._wav });
  }
  return jobs;
}
function synthVoice(jobs, outDir) {
  const todo = jobs.filter((j) => !fs.existsSync(j.out));
  if (!todo.length) return;
  const file = path.join(outDir, "tts-jobs.json");
  fs.writeFileSync(file, JSON.stringify({ ...KOKORO, jobs: todo }, null, 1));
  console.log(`voice-over: ${todo.length} new line(s)`);
  const r = spawnSync(PYTHON, [path.join(__dirname, "tts.py"), file], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("tts failed");
}

// ---------- 2. timeline + 3. subtitles ----------
function chunkCaption(text, max) {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > max && cur) { chunks.push(cur); cur = w; }
    else cur = next;
    // prefer to end a chunk at a sentence or clause break once it is reasonably long
    if (/[.!?;:,—]$/.test(cur) && cur.length > max * 0.55) { chunks.push(cur); cur = ""; }
  }
  if (cur) chunks.push(cur);
  return chunks;
}
function buildTimeline(spec) {
  let t = 0;
  const scenes = [];
  const captions = [];
  const voice = [];
  for (const sc of spec.scenes) {
    const start = t;
    t += sc.pre ?? 0.55;
    const lines = [];
    for (const line of sc.lines) {
      let dur, pcm = null;
      if (line.text) { pcm = prepVoice(readWav(line._wav)); dur = pcm.length / SR; }
      else dur = line.hold ?? 1.5;
      const l = { ...line, start: t, end: t + dur };
      delete l._wav; delete l.say;
      lines.push(l);
      if (pcm) {
        voice.push({ start: t, pcm });
        const chunks = chunkCaption(line.text, spec.captionChars || 56);
        const total = chunks.reduce((s, c) => s + c.length, 0);
        let ct = t;
        for (const c of chunks) {
          const d = (dur * c.length) / total;
          captions.push({ start: +ct.toFixed(3), end: +(ct + d).toFixed(3), text: c });
          ct += d;
        }
      }
      t += dur + (line.gap ?? 0.32);
    }
    t += (sc.post ?? 0.85) - (sc.lines.length ? (sc.lines[sc.lines.length - 1].gap ?? 0.32) : 0);
    if (sc.min) t = Math.max(t, start + sc.min);
    scenes.push({ type: sc.type, params: sc.params || {}, start: +start.toFixed(3), end: +t.toFixed(3), lines });
  }
  return { duration: +t.toFixed(3), scenes, captions, voice };
}
function writeSubtitles(captions, base) {
  fs.writeFileSync(`${base}.srt`, captions.map((c, i) => `${i + 1}\n${fmtTime(c.start, ",")} --> ${fmtTime(c.end, ",")}\n${c.text}\n`).join("\n"));
  fs.writeFileSync(`${base}.vtt`, "WEBVTT\n\n" + captions.map((c) => `${fmtTime(c.start, ".")} --> ${fmtTime(c.end, ".")}\n${c.text}\n`).join("\n"));
}

// ---------- 4. audio ----------
function mixAudio(spec, tl, outBase) {
  const N = Math.ceil((tl.duration + 0.2) * SR);
  const vo = new Float32Array(N);
  for (const { start, pcm } of tl.voice) { const s = Math.floor(start * SR); for (let i = 0; i < pcm.length && s + i < N; i++) vo[s + i] += pcm[i]; }
  // voice to a steady level: active-speech RMS of 0.11 (about -19 dBFS)
  let acc = 0, cnt = 0;
  for (let i = 0; i < N; i++) if (Math.abs(vo[i]) > 0.01) { acc += vo[i] * vo[i]; cnt++; }
  const vg = cnt ? 0.11 / Math.sqrt(acc / cnt) : 1;
  for (let i = 0; i < N; i++) vo[i] *= vg;

  const m = spec.music || {};
  const { L, R } = synthMusic({ seconds: N / SR, bpm: m.bpm || 104, key: m.key || 60, mood: m.mood || "bright", seed: m.seed || 7 });
  // duck the music under speech (by line times, with a little lead and tail)
  const active = new Uint8Array(N);
  for (const sc of tl.scenes) for (const l of sc.lines) if (l.text) {
    for (let i = Math.max(0, Math.floor((l.start - 0.18) * SR)); i < Math.min(N, Math.ceil((l.end + 0.12) * SR)); i++) active[i] = 1;
  }
  const base = m.level ?? 0.5, ducked = base * (m.duck ?? 0.32);
  let g = base;
  const up = 1 - Math.exp(-1 / (0.55 * SR)), down = 1 - Math.exp(-1 / (0.09 * SR));
  const bedL = new Float32Array(N), bedR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const target = active[i] ? ducked : base;
    g += (target - g) * (target < g ? down : up);
    bedL[i] = L[i] * g; bedR[i] = R[i] * g;
  }
  // sound effects
  const add = (buf, at, gain) => { const s = Math.floor(at * SR); for (let i = 0; i < buf.length && s + i < N; i++) { if (s + i < 0) continue; bedL[s + i] += buf[i] * gain; bedR[s + i] += buf[i] * gain; } };
  const sw = whoosh(), sp = pop(), sc = chime();
  tl.scenes.forEach((s, i) => {
    if (i > 0) add(sw, s.start - 0.3, 0.32);
    for (const l of s.lines) if (l.tap) add(sp, l.start + (l.tapDelay || 0.35), 0.45);
    if (s.type === "cta") add(sc, s.start + 0.35, 0.55);
  });
  const mixL = new Float32Array(N), mixR = new Float32Array(N);
  for (let i = 0; i < N; i++) { mixL[i] = Math.tanh((vo[i] + bedL[i]) * 1.05); mixR[i] = Math.tanh((vo[i] + bedR[i]) * 1.05); }
  writeWav(`${outBase}-voiceover.wav`, [vo]);
  writeWav(`${outBase}-music-and-effects.wav`, [bedL, bedR]);
  writeWav(`${outBase}-mix-raw.wav`, [mixL, mixR]);
  // loudness: two-pass EBU R128 normalisation to -16 LUFS, true peak -1.5 dBTP
  const pass1 = run(FFMPEG, ["-hide_banner", "-i", `${outBase}-mix-raw.wav`, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"]);
  const meas = JSON.parse(pass1.stderr.slice(pass1.stderr.lastIndexOf("{"), pass1.stderr.lastIndexOf("}") + 1));
  run(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error", "-i", `${outBase}-mix-raw.wav`, "-af",
    `loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${meas.input_i}:measured_TP=${meas.input_tp}:measured_LRA=${meas.input_lra}:measured_thresh=${meas.input_thresh}:offset=${meas.target_offset}:linear=true,aresample=48000`,
    "-ar", "48000", `${outBase}-mix.wav`]);
  fs.unlinkSync(`${outBase}-mix-raw.wav`);
}

// ---------- 5. picture ----------
function startServer() {
  const proc = spawn(process.execPath, [path.join(__dirname, "serve.cjs"), ROOT, String(SERVE_PORT)], { stdio: "ignore" });
  return proc;
}
async function openStage(port, spec, timelineUrl) {
  // The GPU renders frames about 3.5x faster than the software renderer; PROMO_GPU=0 turns it off.
  const browser = await launch({ port, profile: fs.mkdtempSync(path.join(os.tmpdir(), "promo-render-")), gpu: process.env.PROMO_GPU !== "0" });
  const page = await newPage(port);
  await page.viewport(spec.width, spec.height, 1);
  await page.goto(`http://localhost:${SERVE_PORT}/engine/stage.html?timeline=${encodeURIComponent(timelineUrl)}`, { waitMs: 300 });
  await page.waitFor("window.__ready || window.__error", { timeout: 120000 });
  const err = await page.eval("window.__error || null");
  if (err) throw new Error(`stage failed: ${err}`);
  // Warm-up: draw the middle of every scene once and throw the picture away. The first capture
  // from a fresh browser sometimes came back with its text not yet drawn; after this pass every
  // scene's text has been laid out and rasterised before a real frame is taken.
  const tl = await page.eval("JSON.stringify((window.__timeline || {}).scenes || [])");
  for (const sc of JSON.parse(tl || "[]")) {
    await page.eval(`window.renderAt(${((sc.start + sc.end) / 2).toFixed(3)})`);
    await page.screenshot(null, { format: "jpeg", quality: 30 });
  }
  await page.eval("window.renderAt(0)");
  await sleep(300);
  return { browser, page };
}
async function renderRange(spec, timelineUrl, port, from, to, file) {
  const { browser, page } = await openStage(port, spec, timelineUrl);
  const ff = spawn(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(spec.fps), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", String(spec.crf || 18), "-pix_fmt", "yuv420p", "-r", String(spec.fps), file], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => ff.on("exit", (c) => (c === 0 ? res() : rej(new Error(`x264 exited ${c}`)))));
  try {
    for (let f = from; f < to; f++) {
      await page.eval(`window.renderAt(${(f / spec.fps).toFixed(5)})`);
      const jpg = await page.screenshot(null, { format: "jpeg", quality: 93 });
      if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once("drain", r));
      if (port === 9350 && (f - from) % 150 === 0) console.log(`  frames ${f - from}/${to - from} (worker 1)`);
    }
  } finally {
    ff.stdin.end();
    browser.close();
  }
  await done;
}

// ---------- main ----------
(async () => {
  const name = args.find((a) => !a.startsWith("--") && !/^[\d.,]+$/.test(a));
  if (!name) throw new Error("usage: make-video.cjs <spec>");
  const brand = require(path.join(ROOT, "videos/brand.cjs"));
  const spec = require(path.join(ROOT, `videos/${name}.cjs`))({ brand, shot, qrSvg });
  spec.fps = spec.fps || 30;
  const outDir = path.join(ROOT, "out", spec.id);
  fs.mkdirSync(outDir, { recursive: true });
  const outBase = path.join(outDir, spec.id);

  console.log(`icons: ${buildIcons()}`);
  synthVoice(voiceJobs(spec), outDir);
  const tl = buildTimeline(spec);
  const timeline = { id: spec.id, width: spec.width, height: spec.height, fps: spec.fps, theme: spec.theme, duration: tl.duration, scenes: tl.scenes, captions: tl.captions };
  fs.writeFileSync(path.join(outDir, "timeline.json"), JSON.stringify(timeline, null, 1));
  writeSubtitles(tl.captions, outBase);
  console.log(`timeline: ${tl.scenes.length} scenes, ${tl.duration.toFixed(1)} s, ${tl.captions.length} captions`);
  if (flag("no-video")) return;

  const server = startServer();
  await sleep(500);
  const timelineUrl = `/out/${spec.id}/timeline.json`;
  try {
    const stills = opt("stills");
    if (stills) {
      const { browser, page } = await openStage(9350, spec, timelineUrl);
      try {
        for (const t of stills.split(",").map(Number)) {
          await page.eval(`window.renderAt(${t})`);
          await page.screenshot(path.join(outDir, "stills", `t${String(t).padStart(6, "0")}.png`));
        }
      } finally { browser.close(); }
      console.log(`stills: ${path.join(outDir, "stills")}`);
      return;
    }

    mixAudio(spec, tl, outBase);
    const total = Math.ceil(Math.min(tl.duration, Number(opt("to", tl.duration))) * spec.fps);
    const workers = Math.max(1, Math.min(Number(opt("workers", 3)), 8));
    const per = Math.ceil(total / workers);
    const t0 = Date.now();
    console.log(`rendering ${total} frames with ${workers} worker(s)`);
    const parts = [];
    await Promise.all([...Array(workers)].map((_, i) => {
      const from = i * per, to = Math.min(total, from + per);
      if (from >= to) return null;
      const file = path.join(outDir, `part-${i}.mp4`);
      parts.push(file);
      return renderRange(spec, timelineUrl, 9350 + i, from, to, file);
    }));
    const secs = (Date.now() - t0) / 1000;
    console.log(`rendered in ${secs.toFixed(0)} s (${(total / secs).toFixed(1)} frames/s)`);
    parts.sort();
    fs.writeFileSync(path.join(outDir, "parts.txt"), parts.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
    const final = opt("to") ? `${outBase}-preview.mp4` : `${outBase}.mp4`;
    run(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(outDir, "parts.txt"), "-i", `${outBase}-mix.wav`,
      "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
      "-metadata", `title=${spec.title || spec.id}`, final]);
    for (const p of parts) fs.unlinkSync(p);
    fs.unlinkSync(path.join(outDir, "parts.txt"));
    console.log(`done: ${final}`);
  } finally {
    server.kill();
  }
})().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
