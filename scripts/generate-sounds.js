#!/usr/bin/env node
/**
 * Synthesises the game's sound effects as small 16-bit mono WAV files.
 *
 * Output:
 *   assets/sounds/*.wav                     (source of truth, used by nothing at runtime)
 *   android/app/src/main/res/raw/*.wav      (Android: react-native-sound resolves res/raw)
 *   ios/zigzagball/sounds/*.wav             (iOS: folder reference copied into the bundle)
 *
 * Run: npm run sounds
 */
const fs = require('fs');
const path = require('path');

const RATE = 22050;
const ROOT = path.join(__dirname, '..');

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;

/** Deterministic noise so builds are reproducible. */
function makeNoise(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

/**
 * @param {number} dur seconds
 * @param {(t: number, i: number) => number} fn sample generator in [-1, 1]
 */
function render(dur, fn) {
  const n = Math.floor(dur * RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = fn(i / RATE, i);
  }
  return out;
}

/** Short fade in/out to kill clicks at the edges of the buffer. */
function deClick(buf, ms = 3) {
  const w = Math.max(1, Math.floor((ms / 1000) * RATE));
  for (let i = 0; i < w && i < buf.length; i++) {
    const g = i / w;
    buf[i] *= g;
    buf[buf.length - 1 - i] *= g;
  }
  return buf;
}

function normalize(buf, peak = 0.9) {
  let max = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > max) max = a;
  }
  if (max < 1e-6) return buf;
  const g = peak / max;
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
  return buf;
}

function writeWav(file, buf) {
  const n = buf.length;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + n * 2, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // fmt chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(n * 2, 40);

  const data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    data.writeInt16LE(Math.round(clamp(buf[i], -1, 1) * 32767), i * 2);
  }
  fs.writeFileSync(file, Buffer.concat([header, data]));
  return 44 + n * 2;
}

// ---------------------------------------------------------------- voices

const decay = (t, k) => Math.exp(-t * k);
const sine = (t, f) => Math.sin(2 * Math.PI * f * t);
/** Slightly hollow, "plastic marble" tone. */
const blip = (t, f) => sine(t, f) * 0.75 + sine(t, f * 2) * 0.2 + sine(t, f * 3) * 0.05;

const SOUNDS = {
  // Direction change: tight, dry, low-latency click-tone.
  tap: () =>
    render(0.09, t => {
      const f = lerp(660, 990, clamp(t / 0.05, 0, 1));
      return blip(t, f) * decay(t, 46);
    }),

  // Gem pickup: bright two-note sparkle.
  gem: () =>
    render(0.26, t => {
      const a = blip(t, 1568) * decay(t, 15);
      const b = t > 0.06 ? blip(t - 0.06, 2349) * decay(t - 0.06, 13) : 0;
      const shimmer = sine(t, 3136) * decay(t, 30) * 0.18;
      return (a * 0.7 + b * 0.6 + shimmer) * 0.8;
    }),

  // Power-up: rising confident sweep.
  power: () =>
    render(0.34, t => {
      const f = lerp(392, 1245, Math.pow(clamp(t / 0.26, 0, 1), 0.7));
      const body = blip(t, f) * decay(t, 7);
      const fifth = sine(t, f * 1.5) * decay(t, 9) * 0.3;
      return (body + fifth) * 0.85;
    }),

  // Crash: noise burst + low thud.
  crash: () => {
    const rnd = makeNoise(7717);
    let lp = 0;
    return render(0.42, t => {
      const raw = rnd();
      lp = lp * 0.72 + raw * 0.28; // one-pole low-pass -> muffled impact
      const noise = lp * decay(t, 11) * 1.1;
      const thud = sine(t, lerp(150, 52, clamp(t / 0.3, 0, 1))) * decay(t, 8);
      return noise * 0.6 + thud * 0.75;
    });
  },

  // Ball / theme unlocked: 4-note major arpeggio.
  unlock: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const step = 0.085;
    return render(0.62, t => {
      let s = 0;
      for (let i = 0; i < notes.length; i++) {
        const lt = t - i * step;
        if (lt > 0) s += blip(lt, notes[i]) * decay(lt, 6.5);
      }
      return s * 0.32;
    });
  },

  // New high score: wider fanfare with an octave lift.
  record: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    const step = 0.075;
    return render(0.95, t => {
      let s = 0;
      for (let i = 0; i < notes.length; i++) {
        const lt = t - i * step;
        if (lt > 0) s += blip(lt, notes[i]) * decay(lt, 4.2);
      }
      const tail = t > 0.36 ? blip(t - 0.36, 2093) * decay(t - 0.36, 3.4) * 0.35 : 0;
      return (s * 0.3 + tail) * 0.95;
    });
  },

  // Game over: descending minor drop.
  over: () => {
    const notes = [440, 349.23, 293.66, 220];
    const step = 0.11;
    return render(0.8, t => {
      let s = 0;
      for (let i = 0; i < notes.length; i++) {
        const lt = t - i * step;
        if (lt > 0) s += blip(lt, notes[i]) * decay(lt, 5.5);
      }
      return s * 0.34;
    });
  },

  // UI press: very short soft click.
  click: () =>
    render(0.055, t => {
      const f = lerp(1200, 760, clamp(t / 0.03, 0, 1));
      return sine(t, f) * decay(t, 70) * 0.8;
    }),
};

// ---------------------------------------------------------------- write

const targets = [
  path.join(ROOT, 'assets', 'sounds'),
  path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'raw'),
  path.join(ROOT, 'ios', 'zigzagball', 'sounds'),
];
targets.forEach(dir => fs.mkdirSync(dir, { recursive: true }));

let total = 0;
Object.keys(SOUNDS).forEach(name => {
  const buf = normalize(deClick(SOUNDS[name]()), name === 'tap' ? 0.7 : 0.9);
  let bytes = 0;
  targets.forEach(dir => {
    bytes = writeWav(path.join(dir, `${name}.wav`), buf);
  });
  total += bytes;
  console.log(`  ${name}.wav  ${(bytes / 1024).toFixed(1)} KB`);
});

console.log(`\n${Object.keys(SOUNDS).length} sounds, ${(total / 1024).toFixed(1)} KB per target.`);
