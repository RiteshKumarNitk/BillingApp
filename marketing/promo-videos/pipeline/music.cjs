// Procedural background music and sound effects, rendered offline (no samples, no licences).
// Everything is deterministic: the same options give the same audio.
//   synthMusic({ seconds, bpm, key, mood }) -> { L, R } Float32Array at 48 kHz
//   whoosh(), pop(), chime()                -> mono Float32Array at 48 kHz
const SR = 48000;

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Band-limited single-cycle wavetables.
const TABLE = 4096;
function table(harmonics) {
  const t = new Float32Array(TABLE + 1);
  for (let i = 0; i <= TABLE; i++) {
    let v = 0;
    for (const [n, a] of harmonics) v += a * Math.sin((2 * Math.PI * n * i) / TABLE);
    t[i] = v;
  }
  let peak = 0; for (const v of t) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i <= TABLE; i++) t[i] /= peak;
  return t;
}
const SAW = table([...Array(14)].map((_, i) => [i + 1, 1 / (i + 1)]));
const SOFT = table([[1, 1], [2, 0.25], [3, 0.12], [4, 0.05]]);
const TRI = table([[1, 1], [3, -1 / 9], [5, 1 / 25], [7, -1 / 49]]);
function osc(tab, phase) { const p = (phase - Math.floor(phase)) * TABLE; const i = p | 0; const f = p - i; return tab[i] + (tab[i + 1] - tab[i]) * f; }

// Schroeder-style reverb (4 combs + 2 allpasses), one per channel.
function reverb(input, { room = 0.84, damp = 0.25, offset = 0 } = {}) {
  const combs = [1557, 1617, 1491, 1422].map((n) => ({ buf: new Float32Array(n + offset), i: 0, store: 0 }));
  const aps = [556, 441].map((n) => ({ buf: new Float32Array(n + offset), i: 0 }));
  const out = new Float32Array(input.length);
  for (let n = 0; n < input.length; n++) {
    const x = input[n] * 0.12;
    let y = 0;
    for (const c of combs) {
      const o = c.buf[c.i];
      c.store = o * (1 - damp) + c.store * damp;
      c.buf[c.i] = x + c.store * room;
      c.i = (c.i + 1) % c.buf.length;
      y += o;
    }
    for (const a of aps) {
      const o = a.buf[a.i];
      const v = -y + o;
      a.buf[a.i] = y + o * 0.5;
      a.i = (a.i + 1) % a.buf.length;
      y = v;
    }
    out[n] = y;
  }
  return out;
}

const MOODS = {
  // scale degrees as semitone offsets of chord roots from the key; chords are triads + 7th/9th colour
  bright: { prog: [[0, "maj"], [7, "maj"], [9, "min"], [5, "maj"]], barsPerChord: 1, drums: "four", arp: [0, 1, 2, 3, 2, 1, 2, 3] },
  steady: { prog: [[9, "min"], [5, "maj"], [0, "maj"], [7, "maj"]], barsPerChord: 1, drums: "half", arp: [0, 2, 1, 3, 0, 2, 1, 3] },
  calm: { prog: [[0, "maj"], [9, "min"], [5, "maj"], [7, "maj"]], barsPerChord: 2, drums: "soft", arp: [0, 1, 2, 3, 2, 3, 1, 2] },
};
const CHORD = { maj: [0, 4, 7, 11], min: [0, 3, 7, 10] };

function synthMusic({ seconds, bpm = 104, key = 60, mood = "bright", seed = 7 }) {
  const N = Math.ceil(seconds * SR);
  const L = new Float32Array(N), R = new Float32Array(N);
  const send = new Float32Array(N);
  const M = MOODS[mood] || MOODS.bright;
  const beat = 60 / bpm, bar = beat * 4, chordLen = bar * M.barsPerChord;
  const rand = rng(seed);
  const chordAt = (t) => M.prog[Math.floor(t / chordLen) % M.prog.length];
  const totalBars = Math.ceil(seconds / bar);
  const drumsOn = (t) => { const b = Math.floor(t / bar); return b >= 2 && b < totalBars - 2; };

  // Pad: each chord as 4 voices x 2 detuned saws through a gentle one-pole low-pass.
  const nChords = Math.ceil(seconds / chordLen) + 1;
  for (let c = 0; c < nChords; c++) {
    const [root, q] = M.prog[c % M.prog.length];
    const t0 = c * chordLen, t1 = t0 + chordLen;
    const notes = CHORD[q].map((iv, i) => key - 12 + root + iv + (i >= 2 && root > 5 ? -12 : 0));
    const s0 = Math.max(0, Math.floor((t0 - 0.05) * SR)), s1 = Math.min(N, Math.floor((t1 + 1.2) * SR));
    for (const [vi, m] of notes.entries()) {
      const f = midiHz(m);
      let pa = rand(), pb = rand(), lp = 0;
      const pan = 0.5 + (vi - 1.5) * 0.18;
      for (let n = s0; n < s1; n++) {
        const t = n / SR;
        const a = Math.min(1, (t - t0 + 0.05) / 0.9) * (t > t1 ? Math.exp(-(t - t1) / 0.35) : 1);
        if (a <= 0) continue;
        pa += (f * 1.003) / SR; pb += (f * 0.997) / SR;
        const raw = (osc(SAW, pa) + osc(SAW, pb)) * 0.5;
        lp += (raw - lp) * 0.06;
        const v = lp * a * 0.05;
        L[n] += v * (1 - pan); R[n] += v * pan; send[n] += v * 0.8;
      }
    }
  }

  // Bass and arpeggio, note by note.
  const eighth = beat / 2;
  const nEighths = Math.ceil(seconds / eighth);
  for (let e = 0; e < nEighths; e++) {
    const t0 = e * eighth;
    const [root, q] = chordAt(t0);
    const inBar = e % 8;
    // bass on 1, the "and" of 2, and 3
    if (inBar === 0 || inBar === 3 || inBar === 4) {
      const f = midiHz(key - 24 + root);
      const len = inBar === 3 ? eighth * 0.9 : eighth * 1.8;
      const s0 = Math.floor(t0 * SR), s1 = Math.min(N, Math.floor((t0 + len + 0.08) * SR));
      let ph = 0;
      for (let n = s0; n < s1; n++) {
        const t = n / SR - t0;
        const env = Math.min(1, t / 0.01) * (t < len ? Math.exp(-t * 1.4) : Math.exp(-len * 1.4) * Math.exp(-(t - len) / 0.03));
        ph += f / SR;
        const v = Math.tanh(osc(SOFT, ph) * 1.4) * env * 0.11;
        L[n] += v; R[n] += v;
      }
    }
    // arpeggio pluck an octave up
    const tones = CHORD[q];
    const m = key + 12 + root + tones[M.arp[inBar] % tones.length] - (root > 5 ? 12 : 0);
    const f = midiHz(m);
    const s0 = Math.floor(t0 * SR), s1 = Math.min(N, Math.floor((t0 + 0.9) * SR));
    const pan = inBar % 2 ? 0.72 : 0.28;
    const vel = (inBar % 4 === 0 ? 1 : 0.7) * (mood === "calm" ? 0.7 : 1);
    let ph = rand();
    for (let n = s0; n < s1; n++) {
      const t = n / SR - t0;
      const env = Math.min(1, t / 0.004) * Math.exp(-t / 0.16);
      ph += f / SR;
      const v = osc(TRI, ph) * env * 0.055 * vel;
      L[n] += v * (1 - pan); R[n] += v * pan; send[n] += v * 1.2;
    }
  }

  // Drums
  const sixteenth = beat / 4;
  const nSix = Math.ceil(seconds / sixteenth);
  let noiseState = 0;
  for (let k = 0; k < nSix; k++) {
    const t0 = k * sixteenth;
    if (!drumsOn(t0)) continue;
    const pos = k % 16;
    const kick = M.drums === "four" ? pos % 4 === 0 : M.drums === "half" ? pos === 0 || pos === 10 : pos === 0;
    const clap = M.drums !== "soft" && (pos === 4 || pos === 12);
    const hat = M.drums === "soft" ? pos % 4 === 2 : pos % 2 === 0;
    const s0 = Math.floor(t0 * SR);
    if (kick) {
      let ph = 0;
      for (let n = s0; n < Math.min(N, s0 + 0.35 * SR); n++) {
        const t = n / SR - t0;
        const f = 48 + 90 * Math.exp(-t / 0.035);
        ph += f / SR;
        const v = Math.sin(2 * Math.PI * ph) * Math.exp(-t / 0.16) * (M.drums === "soft" ? 0.16 : 0.22);
        L[n] += v; R[n] += v;
      }
    }
    if (clap) {
      for (let n = s0; n < Math.min(N, s0 + 0.25 * SR); n++) {
        const t = n / SR - t0;
        const w = rand() * 2 - 1;
        noiseState += (w - noiseState) * 0.35;
        const v = (w - noiseState) * Math.exp(-t / 0.06) * 0.07;
        L[n] += v * 0.9; R[n] += v; send[n] += v * 0.6;
      }
    }
    if (hat) {
      let prev = 0;
      const amp = (pos % 4 === 2 ? 0.035 : 0.022) * (M.drums === "soft" ? 0.8 : 1);
      for (let n = s0; n < Math.min(N, s0 + 0.06 * SR); n++) {
        const t = n / SR - t0;
        const w = rand() * 2 - 1;
        const hp = w - prev; prev = w;
        const v = hp * Math.exp(-t / 0.018) * amp;
        L[n] += v * 0.7; R[n] += v * 1.0;
      }
    }
  }

  const rl = reverb(send), rr = reverb(send, { offset: 23 });
  for (let n = 0; n < N; n++) { L[n] += rl[n] * 0.9; R[n] += rr[n] * 0.9; }

  // Fade in/out and normalise to a -6 dBFS peak.
  const fadeIn = 1.2 * SR, fadeOut = 3 * SR;
  let peak = 0;
  for (let n = 0; n < N; n++) {
    const g = Math.min(1, n / fadeIn) * Math.min(1, (N - n) / fadeOut);
    L[n] *= g; R[n] *= g;
    peak = Math.max(peak, Math.abs(L[n]), Math.abs(R[n]));
  }
  const norm = peak > 0 ? 0.5 / peak : 1;
  for (let n = 0; n < N; n++) { L[n] *= norm; R[n] *= norm; }
  return { L, R };
}

function whoosh(seconds = 0.7, seed = 3) {
  const rand = rng(seed);
  const N = Math.floor(seconds * SR), out = new Float32Array(N);
  let lp = 0, bp = 0;
  for (let n = 0; n < N; n++) {
    const p = n / N;
    const cutoff = 0.02 + 0.25 * Math.sin(Math.PI * p);
    const w = rand() * 2 - 1;
    lp += (w - lp) * cutoff;
    bp += (lp - bp) * 0.5;
    out[n] = (lp - bp * 0.6) * Math.pow(Math.sin(Math.PI * p), 1.6) * 0.5;
  }
  return out;
}

function pop() {
  const N = Math.floor(0.12 * SR), out = new Float32Array(N);
  let ph = 0;
  for (let n = 0; n < N; n++) {
    const t = n / SR;
    ph += (1100 - 500 * Math.min(1, t / 0.05)) / SR;
    out[n] = Math.sin(2 * Math.PI * ph) * Math.exp(-t / 0.03) * Math.min(1, t / 0.002) * 0.4;
  }
  return out;
}

function chime() {
  const N = Math.floor(2.2 * SR), out = new Float32Array(N);
  const notes = [[88, 0], [95, 0.09], [100, 0.18]]; // E6, B6, E7
  for (const [m, d] of notes) {
    const f = midiHz(m);
    for (let n = Math.floor(d * SR); n < N; n++) {
      const t = n / SR - d;
      out[n] += (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t / 0.2)) * Math.exp(-t / 0.7) * Math.min(1, t / 0.003) * 0.16;
    }
  }
  return out;
}

module.exports = { SR, synthMusic, whoosh, pop, chime };
