// Generates the Discover background-music library (public/discover/music/*.m4a) with the same
// procedural synthesizer as the promo videos (marketing/promo-videos/pipeline/music.cjs): no
// samples, no third-party recordings, so there is nothing to license. Deterministic: the same
// settings always give the same audio. Needs ffmpeg on PATH.
//
//   node scripts/discover/generate-music.cjs
//
// The track list must match lib/discover/music.ts (ids, titles, durations).
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { SR, synthMusic } = require("../../../marketing/promo-videos/pipeline/music.cjs");

const TRACKS = [
  { id: "morning-brew", mood: "bright", bpm: 100, key: 60, seed: 11 },
  { id: "slow-pour", mood: "calm", bpm: 78, key: 65, seed: 23 },
  { id: "corner-table", mood: "steady", bpm: 92, key: 57, seed: 5 },
  { id: "sunday-brunch", mood: "bright", bpm: 116, key: 55, seed: 31 },
  { id: "late-night-latte", mood: "calm", bpm: 70, key: 62, seed: 41 },
  { id: "street-food", mood: "steady", bpm: 124, key: 64, seed: 53 },
];
const SECONDS = 30;

function writeWav(file, L, R) {
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 4, 40);
  let peak = 1e-9;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const gain = 0.89 / peak; // normalize to about -1 dBFS
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * gain)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * gain)) * 32767), 46 + i * 4);
  }
  fs.writeFileSync(file, buf);
}

const outDir = path.join(__dirname, "..", "..", "public", "discover", "music");
fs.mkdirSync(outDir, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "discover-music-"));
for (const t of TRACKS) {
  const { L, R } = synthMusic({ seconds: SECONDS, bpm: t.bpm, key: t.key, mood: t.mood, seed: t.seed });
  const wav = path.join(tmp, `${t.id}.wav`);
  writeWav(wav, L, R);
  const out = path.join(outDir, `${t.id}.m4a`);
  // Short fades so the track loops without a click; AAC 128 kbps stereo (~0.5 MB for 30 s).
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-af", `afade=t=in:d=0.4,afade=t=out:st=${SECONDS - 1.2}:d=1.2`, "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out]);
  console.log(`${t.id}.m4a ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
}
fs.rmSync(tmp, { recursive: true, force: true });
