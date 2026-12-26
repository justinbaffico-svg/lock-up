// LOCK UP: every sound in the game, made with Web Audio. No files, no network.
// Short sounds are computed once into buffers. Beds (rain, fridge, dread, breath, birds) are a few live nodes.
// Everything goes through a compressor and a curve that cannot pass -3 dBFS, so nothing is ever painfully loud.
const TAU = Math.PI * 2;
const CEILING = 0.69;
const LOOP_RATE = 24000; // long loops do not need the full rate

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : lo));
const lerp = (a, b, t) => a + (b - a) * t;

function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ Offline DSP kit

// State-variable filter. kind: 'lp' | 'bp' | 'hp'. bp has unity gain at the centre.
function filter(sr, kind, f, q = 0.7) {
  let s1 = 0, s2 = 0, g, k, a1;
  const set = (freq) => {
    g = Math.tan(Math.PI * Math.min(freq, sr * 0.45) / sr);
    k = 1 / q;
    a1 = 1 / (1 + g * (g + k));
  };
  set(f);
  const run = (x) => {
    const v1 = a1 * (s1 + g * (x - s2));
    const v2 = s2 + g * v1;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    return kind === 'lp' ? v2 : kind === 'bp' ? v1 * k : x - k * v1 - v2;
  };
  run.set = set;
  return run;
}

// Decaying partials: modes = [[hz, amp, t60], ...]
function strike(out, sr, at, modes, gain = 1) {
  const start = Math.max(0, Math.round(at * sr));
  for (const [f, amp, t60] of modes) {
    if (f > sr * 0.45) continue;
    const r = Math.exp(-6.91 / (t60 * sr));
    const w = TAU * f / sr;
    const c = 2 * r * Math.cos(w), d = r * r;
    let y2 = 0, y1 = gain * amp * r * Math.sin(w);
    const end = Math.min(out.length, start + Math.round(t60 * 1.4 * sr));
    for (let i = start + 1; i < end; i++) {
      out[i] += y1;
      const y = c * y1 - d * y2;
      y2 = y1;
      y1 = y;
    }
  }
}

// Add a layer so that its loudest point is exactly `gain`, whatever the filters did to it.
function mixIn(out, start, layer, gain) {
  let max = 1e-9;
  for (const x of layer) max = Math.max(max, Math.abs(x));
  for (let i = 0; i < layer.length; i++) out[start + i] += layer[i] * gain / max;
}

// Filtered noise with a shape: env(0..1) over dur seconds; f may be a number or a function of 0..1
function hiss(out, sr, rnd, at, dur, kind, f, q, gain, env) {
  const start = Math.max(0, Math.round(at * sr));
  const n = Math.min(out.length - start, Math.round(dur * sr));
  const moving = typeof f === 'function';
  const flt = filter(sr, kind, moving ? f(0) : f, q);
  const layer = new Float32Array(Math.max(0, n));
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if (moving && (i & 63) === 0) flt.set(f(u));
    layer[i] = flt(rnd() * 2 - 1) * env(u);
  }
  mixIn(out, start, layer, gain);
}
const hit = (u) => Math.min(1, u * 60) * Math.exp(-6 * u) * (1 - u);
const swell = (u) => Math.sin(Math.PI * u) ** 2;

// Stick-slip: a run of tiny slips through resonances. Creaks, hinges, squeaks.
function scrape(out, sr, rnd, at, dur, rate, modes, q, gain, env, rough = 0.35) {
  const start = Math.round(at * sr);
  const n = Math.min(out.length - start, Math.round(dur * sr));
  const flts = modes.map(([f]) => filter(sr, 'bp', f, q));
  const layer = new Float32Array(Math.max(0, n));
  let phase = 0, jitter = 1;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    phase += rate(u) * jitter / sr;
    let x = (rnd() - 0.5) * 0.04;
    if (phase >= 1) {
      phase -= 1;
      jitter = 1 + (rnd() - 0.5) * rough * 2;
      x += 0.6 + rnd() * 0.8;
    }
    let y = 0;
    for (let m = 0; m < flts.length; m++) y += flts[m](x) * modes[m][1];
    layer[i] = y * env(u);
  }
  mixIn(out, start, layer, gain);
}

// Steady partial with a slowly moving level. Whole cycles per loop make it seamless.
function tone(out, sr, f, amp, phase = 0) {
  const w = TAU * f / sr, cw = Math.cos(w), sw = Math.sin(w);
  let s = Math.sin(phase), c = Math.cos(phase);
  let a = amp(0), step = 0;
  for (let i = 0; i < out.length; i++) {
    if (i % 64 === 0) step = (amp(Math.min(1, (i + 64) / out.length)) - a) / 64;
    out[i] += s * a;
    a += step;
    const ns = s * cw + c * sw;
    c = c * cw - s * sw;
    s = ns;
  }
}

// Take out rumble below 28 Hz, set the peak, and close both ends.
function finish(chans, sr, { peak = 1, fadeIn = 0.001, fadeOut = 0.03, loop = false } = {}) {
  let max = 1e-9;
  for (const ch of chans) {
    if (!loop) {
      const hp = filter(sr, 'hp', 28, 0.7);
      for (let i = 0; i < ch.length; i++) ch[i] = hp(ch[i]);
      const a = Math.max(1, Math.round(fadeIn * sr)), b = Math.round(fadeOut * sr);
      for (let i = 0; i < a; i++) ch[i] *= i / a;
      for (let i = 0; i < b; i++) ch[ch.length - 1 - i] *= i / b;
    }
    for (let i = 0; i < ch.length; i++) max = Math.max(max, Math.abs(ch[i]));
  }
  for (const ch of chans) for (let i = 0; i < ch.length; i++) ch[i] *= peak / max;
  return { chans, sr };
}

const mono = (sr, sec, seed, draw, opts) => { const out = new Float32Array(Math.round(sr * sec)); draw(out, seeded(seed)); return finish([out], sr, opts); };
const brass = (k, len = 1) => [[1420 * k, .5, .07 * len], [2310 * k, .4, .06 * len], [3480 * k, .2, .04 * len], [640 * k, .5, .06 * len]];
const iron = (k, len = 1) => [[212 * k, .5, .4 * len], [387 * k, .6, .4 * len], [731 * k, .5, .32 * len], [1187 * k, .34, .24 * len], [1913 * k, .2, .16 * len]];
const wood = (k, len = 1) => [[92 * k, 1, .16 * len], [171 * k, .8, .13 * len], [298 * k, .55, .1 * len], [463 * k, .32, .07 * len], [820 * k, .14, .04 * len]];

const BAKE = {
  step: (sr, kind, v) => mono(sr, .42, 10 + v + kind.length * 7, (o, r) => {
    if (kind === 'carpet') { strike(o, sr, .01, [[62 + v * 6, 1, .1], [118, .4, .06]], .8); hiss(o, sr, r, 0, .16, 'lp', 620, .7, .5, u => Math.min(1, u * 9) * (1 - u) ** 3); hiss(o, sr, r, .12, .14, 'bp', 900, 1, .12, swell); }
    else if (kind === 'lino') { strike(o, sr, .01, [[104 + v * 7, .9, .07], [236, .5, .05], [610, .2, .03]], .8); hiss(o, sr, r, .008, .05, 'bp', 1700, .8, .5, hit); hiss(o, sr, r, .12, .06, 'bp', 2400, 1.2, .2, swell); if (v === 2) scrape(o, sr, r, .13, .09, () => 420, [[1500, 1], [2600, .5]], 8, .12, swell); }
    else if (kind === 'wood') { strike(o, sr, .01, wood(.9 + v * .06, 1.4), 1); hiss(o, sr, r, .01, .05, 'lp', 900, .7, .5, hit); scrape(o, sr, r, .08, .22, u => 40 + 30 * u + v * 9, [[340 + v * 40, 1], [820, .5]], 10, .22, swell); }
    else { hiss(o, sr, r, 0, .22, 'bp', 2600, .6, .8, u => Math.min(1, u * 6) * (1 - u) ** 2); hiss(o, sr, r, .06, .2, 'bp', 700, .8, .5, swell); }
  }),
  // The start of a turn: metal taking the strain.
  lockStart: (sr, s) => mono(sr, .3, 30 + s.length, (o, r) => { const k = { key: 1, latch: 1.25, bolt: .55, alarm: 1.6 }[s] || 1; strike(o, sr, 0, brass(k, .7), .7); strike(o, sr, .035, brass(k * .92, .5), .35); hiss(o, sr, r, 0, .02, 'bp', 2400 * k, .8, .3, hit); }),
  // One small tooth. Played again and again as the lock goes round.
  tick: (sr, s) => mono(sr, .12, 40 + s.length, (o, r) => { const k = { key: 1.1, latch: 1.4, bolt: .5, alarm: 1.8 }[s] || 1; strike(o, sr, 0, brass(k, .35), .8); hiss(o, sr, r, 0, .012, 'bp', 1900 * k, 1, .5, hit); }),
  lockDone: (sr, s) => mono(sr, 1.3, 50 + s.length, (o, r) => {
    if (s === 'alarm') { for (const t of [0, .16]) strike(o, sr, t, [[1760, 1, .12], [3520, .2, .06]], .5); return; }
    const big = s === 'bolt', k = big ? .62 : s === 'latch' ? 1.3 : 1;
    if (big) { hiss(o, sr, r, 0, .22, 'bp', u => 500 + 600 * u, 1.8, .5, u => u ** .5 * (1 - u) ** .3); scrape(o, sr, r, 0, .22, u => 60 + 70 * u, [[610, 1], [1320, .5]], 8, .5, swell); }
    const t = big ? .22 : .02; strike(o, sr, t, [[58 * k + 14, 1, .3], [97 * k + 10, .9, .24], [171 * k, .5, .16]], 1); strike(o, sr, t, iron(k * 1.25, big ? 1 : .4), .55); strike(o, sr, t, wood(.9), .6); hiss(o, sr, r, t, .07, 'lp', 1300, .7, .8, hit); strike(o, sr, t + .07, brass(k, .8), .28); strike(o, sr, t + .15, wood(1.6, .7), .12);
  }),
  spring: (sr, s) => mono(sr, .6, 60 + s.length, (o, r) => { const k = s === 'bolt' ? .6 : 1; hiss(o, sr, r, 0, .1, 'bp', u => (2600 - 1500 * u) * k, 2, .3, swell); for (let i = 0; i < 5; i++) strike(o, sr, i * .022 + .01, brass(k * (1.1 - i * .03), .3), .3); strike(o, sr, .13, iron(1.5 * k, .3), .5); strike(o, sr, .13, wood(1.3, .6), .5); }),
  jam: sr => mono(sr, .5, 70, (o, r) => { strike(o, sr, 0, iron(1.1, .2), .7); strike(o, sr, 0, wood(1.1), .8); hiss(o, sr, r, 0, .04, 'lp', 1100, .7, .7, hit); strike(o, sr, .1, iron(1.2, .15), .3); }),
  knock: sr => mono(sr, .7, 80, (o, r) => { strike(o, sr, 0, wood(1.15, 1.7)); strike(o, sr, 0, [[238, .6, .2], [407, .4, .14]], .8); hiss(o, sr, r, 0, .03, 'bp', 800, .8, .6, hit); }),
  creak: (sr, v) => mono(sr, 2, 90 + v, (o, r) => { const k = [1, .78, 1.24][v], d = [1.7, 1.2, .7][v]; scrape(o, sr, r, .02, d, u => (v === 1 ? 46 - 26 * u : 16 + 44 * u * u) * k, [[236 * k, 1], [512 * k, .8], [894 * k, .4], [1480 * k, .12]], 11, 1, u => Math.min(1, u * 6) * (1 - u) ** .8, .5); }),
  // Something with weight being set down, very gently, by somebody who does not want to be heard.
  shift: sr => mono(sr, 1.4, 100, (o, r) => { hiss(o, sr, r, 0, .5, 'bp', u => 900 - 350 * u, 1, .28, swell); scrape(o, sr, r, .28, .5, u => 24 + 18 * u, [[210, 1], [468, .6], [930, .2]], 10, .5, swell); strike(o, sr, .74, wood(.8, 1.3), .7); strike(o, sr, .86, wood(.86, 1), .3); }),
  settle: sr => mono(sr, 2.6, 110, (o, r) => { strike(o, sr, 0, wood(1.1, 1), .3); for (const [f, a] of [[196, .5], [293.7, .35], [392, .22], [587.3, .1]]) tone(o, sr, f, u => a * Math.min(1, u * 5) * (1 - u) ** 2.2, r() * 6); hiss(o, sr, r, 0, 1.3, 'bp', u => 760 - 380 * u, 1.4, .3, u => Math.min(1, u * 5) * (1 - u) ** 2); }, { fadeIn: .02, fadeOut: .2 }),
  buzz: sr => mono(sr, .62, 120, (o, r) => { for (const t of [0, .28]) { const n = Math.round(.19 * sr), at = Math.round(t * sr); for (let i = 0; i < n; i++) { const u = i / n, e = Math.min(1, u * 14, (1 - u) * 9), w = Math.sin(TAU * 158 * i / sr); o[at + i] += (Math.tanh(w * 2.4) * .5 + Math.sin(TAU * 316 * i / sr) * .2 + (r() - .5) * .08) * e; } } }),
  click: (sr, v) => mono(sr, .3, 130 + v, (o, r) => { strike(o, sr, 0, [[1900 - v * 700, .8, .03], [3400 - v * 900, .4, .02], [420, .5, .05]], .9); hiss(o, sr, r, 0, .01, 'hp', 2400, .7, .5, hit); strike(o, sr, .03, [[2500 - v * 800, .4, .03]], .4); }),
  cut: sr => mono(sr, 2.4, 140, (o, r) => { strike(o, sr, 0, iron(.8, .5), .7); strike(o, sr, 0, wood(.7, 1.6), 1); hiss(o, sr, r, 0, .05, 'lp', 1500, .7, .7, hit); const n = Math.round(2.1 * sr); let p = 0; for (let i = 0; i < n; i++) { const u = i / n; p += (100 * (1 - u) ** 1.3 + 22) / sr; o[i] += (Math.sin(TAU * p) + .4 * Math.sin(TAU * p * 2) + .2 * Math.sin(TAU * p * 5)) * .3 * (1 - u) ** 2; } }),
  lampOut: sr => mono(sr, .5, 150, (o, r) => { strike(o, sr, 0, [[2700, .6, .04], [4100, .3, .03]], .5); for (let i = 0; i < 3; i++) hiss(o, sr, r, i * .05, .03, 'bp', 3000, 1.5, .4, hit); }),
  lampOn: sr => mono(sr, 1.5, 151, (o, r) => { for (let i = 0; i < 4; i++) hiss(o, sr, r, i * .06 * (1 + r()), .03, 'bp', 2600, 1.5, .4, hit); tone(o, sr, 100, u => .5 * Math.min(1, u * 6) * (1 - u) ** 1.5); tone(o, sr, 200, u => .3 * Math.min(1, u * 6) * (1 - u) ** 1.5); tone(o, sr, 400, u => .12 * Math.min(1, u * 6) * (1 - u) ** 2); }),
  palm: sr => mono(sr, 1.3, 160, (o, r) => { strike(o, sr, .02, [[84, 1, .24], [143, .8, .2], [266, .4, .16]], .9); hiss(o, sr, r, 0, .12, 'lp', 800, .7, .8, u => Math.min(1, u * 8) * (1 - u) ** 2); strike(o, sr, .03, [[1240, .14, .5], [2060, .08, .4]], .6); scrape(o, sr, r, .4, .6, u => 210 + 130 * u, [[640, 1], [1290, .6]], 6, .15, swell, .1); }, { fadeIn: .004 }),
  hand: sr => mono(sr, 2.6, 170, (o, r) => { hiss(o, sr, r, 0, .5, 'bp', u => 500 + 500 * u, .9, .7, swell); strike(o, sr, .34, wood(.7, 1.4), .8); hiss(o, sr, r, .36, .3, 'lp', 700, .7, .8, u => Math.min(1, u * 8) * (1 - u) ** 2); hiss(o, sr, r, .9, 1.5, 'bp', u => 640 - 260 * u, 1.6, .8, u => Math.min(1, u * 5) * (1 - u) ** 1.6); tone(o, sr, 46, u => .5 * Math.sin(Math.PI * u) ** 2); }, { fadeIn: .02, fadeOut: .2 }),
  cloth: sr => mono(sr, 1, 180, (o, r) => { for (let i = 0; i < 5; i++) hiss(o, sr, r, i * .12 + r() * .05, .3, 'bp', 1200 + r() * 1400, .8, .4 + r() * .4, swell); }, { fadeIn: .02 }),
  door: sr => mono(sr, 3.2, 190, (o, r) => { strike(o, sr, 0, iron(1.1, .5), .6); strike(o, sr, 0, wood(.8, 1.4), .8); scrape(o, sr, r, .25, 2.3, u => 60 + 50 * Math.sin(u * 2.6), [[318, 1], [587, .7], [1043, .35]], 13, .4, u => Math.min(1, u * 6) * (1 - u) ** .6); hiss(o, sr, r, .2, 2.8, 'lp', 700, .6, .4, swell); }),
  sting: (_sr, kind) => {
    const sr = LOOP_RATE, [sec, top, parts] = { man: [5.5, .42, [[55, .8], [55.6, .7], [110.3, .5], [155.6, .36], [164.8, .36], [311, .1]]], near: [4.5, .4, [[49, .9], [49.6, .7], [98, .5], [146.8, .34], [155.6, .3], [293.6, .1]]], seen: [2.8, .12, [[61.7, .9], [62.4, .8], [123.5, .5], [174.6, .45], [185, .42], [370, .2], [392, .16]]], close: [3.2, .06, [[43.6, 1], [44.4, .9], [92.5, .7], [98, .6], [233, .4], [246.9, .38], [466, .2], [493, .18]]], glass: [5, .3, [[51.9, .9], [52.5, .7], [103.8, .5], [146.8, .4], [220, .3], [233, .28], [440, .1]]] }[kind];
    const chans = [0, 1].map(side => { const o = new Float32Array(sr * sec), r = seeded(230 + side + kind.length), env = u => (u < top ? Math.sin(Math.PI / 2 * u / top) ** 2 : Math.cos(Math.PI / 2 * (u - top) / (1 - top)) ** 2); for (const [f, a] of parts) { const p = r() * TAU, c = 1 + r() * 3; tone(o, sr, f * (1 + (side - .5) * .004), u => a * env(u) * (.7 + .3 * Math.sin(u * TAU * c + p)), p); } hiss(o, sr, r, 0, sec, 'bp', u => 300 + 300 * env(u), 1.4, .4, u => env(u) ** 1.5); return o; });
    return finish(chans, sr, { fadeIn: .02, fadeOut: .3 });
  },
  breath: (sr, v) => mono(sr, 4, 200 + v, (o, r) => { const z = [1, .9, 1.08][v]; hiss(o, sr, r, 0, 1.4, 'bp', u => (640 + 260 * u) * z, 2.2, .8, u => u ** 1.3 * (1 - u) ** .5 * 2); hiss(o, sr, r, 0, 1.4, 'bp', 1500 * z, 3, .35, u => u ** 1.3 * (1 - u) ** .5 * 2); hiss(o, sr, r, 1.75, 2.1, 'bp', u => (590 - 190 * u) * z, 1.8, 1.1, u => Math.min(1, u * 7) * (1 - u) ** 1.6); hiss(o, sr, r, 1.75, 2.1, 'bp', 1120 * z, 3, .4, u => Math.min(1, u * 7) * (1 - u) ** 1.7); }, { fadeIn: .05, fadeOut: .1 }),
  bird: (sr, v) => mono(sr, .9, 220 + v, (o, r) => { const n = 2 + v % 3; let t = .01; for (let k = 0; k < n; k++) { const d = .07 + r() * .12, f0 = 2300 + r() * 2200, f1 = f0 * (.75 + r() * .6), N = Math.round(d * sr), a = Math.round(t * sr); let p = 0; for (let i = 0; i < N; i++) { const u = i / N; p += (f0 + (f1 - f0) * u + 180 * Math.sin(u * 30 * (v % 2))) / sr; o[a + i] += Math.sin(TAU * p) * Math.sin(Math.PI * u) ** 1.5; } t += d + .03 + r() * .06; } }),
  drop: (sr, v) => mono(sr, .12, 240 + v, (o, r) => { strike(o, sr, 0, [[1500 + r() * 2600, 1, .02], [700 + r() * 500, .5, .02]], .8); hiss(o, sr, r, 0, .02, 'hp', 2500, .7, .5, hit); }),
  noise: () => { const sr = LOOP_RATE, r = seeded(250); return { sr, chans: [0, 1].map(() => Float32Array.from({ length: sr * 6 }, () => r() * 2 - 1)) }; },
  dread: () => { const sr = LOOP_RATE, len = 12.8, q = f => Math.round(f * len) / len; return finish([0, 1].map(side => { const o = new Float32Array(sr * len), r = seeded(260 + side); tone(o, sr, q(41.2), () => .5); tone(o, sr, q(41.825), () => .42); tone(o, sr, q(82.4), () => .2); for (const [f, a] of [[138.6, 1], [146.1, .8], [207.6, .8], [219.3, .6], [311.8, .6], [329.9, .45], [467, .3], [698.9, .13]]) { const c = 1 + Math.floor(r() * 4), p = r() * TAU; tone(o, sr, q(f * (1 + (side - .5) * .004)), u => .12 * a * (.5 + .5 * Math.sin(u * TAU * c + p)) ** 2, r() * TAU); } return o; }), sr, { loop: true }); },
  piano: sr => mono(sr, 4, 270, (o, r) => { strike(o, sr, 0, [[220, 1, 3.4], [220.7, .6, 3], [440.6, .42, 2.2], [661.6, .2, 1.4], [883.4, .1, .9], [1326, .04, .5]]); hiss(o, sr, r, 0, .03, 'lp', 900, .7, .16, hit); }, { fadeIn: .004, fadeOut: .4 }),
  // The jumps: one hard blow each, sharp at the front and gone in a second.
  blow: (sr, kind) => mono(sr, 1.8, 280 + kind.length, (o, r) => {
    const k = { palm: 1, face: .7, slam: .62, torch: .85, false: 1.2 }[kind] || 1; strike(o, sr, 0, [[47 * k + 8, 1, .5], [83 * k + 6, .9, .4], [139 * k, .7, .3], [251 * k, .4, .2]], 1); hiss(o, sr, r, 0, .16, 'lp', 2600, .7, 1, hit);
    if (kind === 'palm') { strike(o, sr, 0, [[1240, .3, .6], [2060, .2, .5], [3170, .1, .3]], .5); hiss(o, sr, r, 0, .05, 'bp', 1500, .8, .8, hit); } if (kind === 'slam') { strike(o, sr, .004, iron(.8, 1.3), .7); strike(o, sr, .05, wood(.8, 1.5), .9); for (const t of [.09, .15, .24]) strike(o, sr, t, iron(1.3, .4), .3); }
    if (kind === 'face' || kind === 'torch') { for (const f of [233, 247, 466, 494, 698, 740]) { const n = Math.round(.55 * sr); let p = r() * TAU; for (let i = 0; i < n; i++) { const u = i / n; p += TAU * f * (1 + .02 * Math.sin(u * 60)) / sr; o[i] += Math.sin(p) * .13 * Math.min(1, u * 60) * (1 - u) ** 2; } } hiss(o, sr, r, 0, .4, 'bp', u => 2400 - 1500 * u, .8, .5, u => Math.min(1, u * 40) * (1 - u) ** 2); }
  }),
  shut: (sr, v) => mono(sr, .7, 290 + v, (o, r) => { strike(o, sr, 0, wood(.72 + v * .05, 2)); strike(o, sr, 0, [[61, 1, .25]], .8); strike(o, sr, .012, iron(1.5, .3), .3); hiss(o, sr, r, 0, .06, 'lp', 1400, .7, .8, hit); }),
  ring: sr => mono(sr, 2.6, 300, (o, r) => { for (let k = 0; k < 4; k++) for (const [d, f] of [[0, 988], [.09, 1319], [.18, 1568], [.27, 1319]]) { const a = Math.round((k * .62 + d) * sr), n = Math.round(.085 * sr); let p = 0; for (let i = 0; i < n && a + i < o.length; i++) { const u = i / n; p += TAU * f / sr; o[a + i] += (Math.sin(p) + .5 * Math.sin(2 * p) + .3 * Math.sign(Math.sin(p))) * .4 * Math.min(1, u * 30, (1 - u) * 12); } } }),
  irRoom: sr => impulse(sr, .5, .34, 4800, 900, [[.0031, .7], [.0067, .55], [.0094, .5], [.0142, .35]], 300),
  irHall: sr => impulse(sr, 1.6, 1.3, 3000, 500, [[.011, .5], [.023, .4], [.041, .3]], 310),
};
function impulse(sr, sec, t60, bright, dark, echoes, seed) {
  const chans = [0, 1].map((side) => {
    const r = seeded(seed + side), o = new Float32Array(Math.round(sr * sec));
    const lp = filter(sr, 'lp', bright, 0.6);
    for (let i = 0; i < o.length; i++) {
      if (i % 256 === 0) lp.set(dark + (bright - dark) * Math.exp(-4 * i / o.length));
      const t = i / sr;
      o[i] = lp(r() * 2 - 1) * Math.exp(-6.91 * t / t60) * Math.min(1, t / 0.004);
    }
    for (const [t, g] of echoes) o[Math.round((t * (1 + side * 0.06)) * sr)] += g;
    return o;
  });
  return finish(chans, sr);
}

// [seconds, midi, level]. "in" is a lullaby that never resolves. "out" is the same tune, coming home.
const TUNES = {
  in: { len: 24, loop: true, notes: [[0, 57, .5], [0, 64, .3], [1.5, 69, .4], [3, 72, .4], [4.5, 71, .4], [6, 53, .5], [6, 64, .4], [7.5, 69, .36], [9, 67, .36], [12, 50, .5], [12, 65, .4], [13.5, 69, .36], [15, 72, .4], [16.5, 74, .4], [18, 52, .5], [18, 71, .42], [19.5, 68, .4], [21, 64, .34]] },
  out: { len: 48, loop: false, notes: [[0, 48, .5], [0, 64, .3], [1.6, 67, .4], [3.2, 72, .44], [4.8, 71, .4], [6.4, 45, .5], [6.4, 67, .4], [8, 69, .36], [9.6, 64, .36], [12.8, 53, .5], [12.8, 65, .4], [14.4, 69, .4], [16, 72, .44], [17.6, 74, .44], [19.2, 55, .5], [19.2, 71, .42], [20.8, 67, .4], [22.4, 74, .4], [25.6, 48, .55], [25.6, 76, .5], [27.2, 72, .4], [28.8, 67, .4], [32, 53, .5], [32, 69, .4], [33.6, 72, .4], [35.2, 77, .44], [36.8, 76, .44], [38.4, 55, .5], [38.4, 74, .4], [40, 71, .36], [41.6, 48, .6], [41.6, 72, .5], [41.7, 64, .4], [41.8, 67, .4]] },
};

export function createAudio() {
  let ctx = null, g = null, volume = 1, paused = false, voices = 0, warm = [], tune = null, pauseTimer = 0, breathe = null, unlockedAt = -1e9; const cache = new Map(), amb = { rain: 0, fridge: 0, dawn: 0 }, want = { tune: null, breath: [0, 0] }; let dreadAt = 0, lastTick = 0;
  const now = () => ctx.currentTime, between = (a, b) => a + (b - a) * Math.random(), pick = n => Math.floor(Math.random() * n);
  const glide = (p, v, tau = .05) => { p.cancelScheduledValues(now()); p.setTargetAtTime(v, now(), tau); };
  const gain = (v, ...to) => { const n = ctx.createGain(); n.gain.value = v; to.forEach(d => n.connect(d)); return n; };
  const biquad = (type, f, q, ...to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; to.forEach(d => n.connect(d)); return n; };
  const baked = (name, ...args) => { const key = [name, ...args].join(); if (!cache.has(key)) { const { chans, sr } = BAKE[name](ctx.sampleRate, ...args), b = ctx.createBuffer(chans.length, chans[0].length, sr); chans.forEach((c, i) => b.getChannelData(i).set(c)); cache.set(key, b); } return cache.get(key); };
  const looped = (b, ...to) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; to.forEach(d => s.connect(d)); s.start(); return s; };
  // One-shots are dropped, not queued, while the sound is asleep, so nothing bursts out on resume.
  const live = () => ctx && g && !paused && (ctx.state === 'running' || performance.now() - unlockedAt < 1500);
  function play(name, args = [], { at = 0, level = .2, rate = 1, pan = 0, to = null } = {}) {
    if (!live() || voices > 40) return; const s = ctx.createBufferSource(), a = gain(level); s.buffer = baked(name, ...args); s.playbackRate.value = rate; s.connect(a); const nodes = [s, a]; let out = a; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); a.connect(p); nodes.push(p); out = p; } out.connect(to || g.room);
    voices++; s.onended = () => { voices--; nodes.forEach(n => n.disconnect()); }; s.start(now() + at);
  }
  function build() {
    g = {}; g.volume = gain(volume, ctx.destination); const sh = ctx.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = i / 2048 - 1, a = Math.abs(x), k = .5, room = CEILING - k; cv[i] = Math.sign(x) * (a < k ? a : k + room * Math.tanh((a - k) / room)); } sh.curve = cv; sh.connect(g.volume);
    const trim = gain(.6, sh), comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 6; comp.ratio.value = 10; comp.attack.value = .002; comp.release.value = .22; comp.connect(trim); g.bus = gain(1, comp); g.beds = gain(1, g.bus);
    const verb = (ir, wet) => { const c = ctx.createConvolver(); c.buffer = baked(ir); c.connect(gain(wet, g.bus)); return c; }; const room = verb('irRoom', .5), hall = verb('irHall', .5); g.room = gain(1, g.bus, room); g.hall = gain(1, g.bus, hall); g.far = biquad('lowpass', 900, .6, g.bus, hall); g.music = gain(.3, g.bus, gain(.5, hall));
    g.noise = looped(baked('noise')); g.rain = gain(0, g.beds); g.noise.connect(biquad('bandpass', 2300, .35, gain(.5, g.rain))); g.noise.connect(biquad('lowpass', 420, .4, gain(.55, g.rain)));
    g.fridge = gain(0, g.beds, room); g.tap = gain(0, g.beds, room); g.noise.connect(biquad('bandpass', 1500, .7, gain(.5, g.tap))); g.noise.connect(biquad('highpass', 3800, .5, gain(.35, g.tap))); const h = ctx.createOscillator(); h.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(12), new Float32Array([0, .5, 1, .14, .5, .06, .3, .03, .12, 0, .07, 0]))); h.frequency.value = 50; h.connect(g.fridge); h.start(); g.noise.connect(biquad('bandpass', 260, 1.2, gain(.35, g.fridge)));
    g.dread = gain(0, g.beds); g.dreadTone = biquad('lowpass', 300, .5, g.dread); looped(baked('dread'), g.dreadTone); g.dawn = gain(0, g.bus); g.noise.connect(biquad('bandpass', 520, .4, gain(.10, g.dawn))); g.nextBird = g.nextDrop = g.nextCreak = now() + 2; g.nextCreak += 8;
    warm = [['buzz'], ['click', 0], ['click', 1]]; for (const s of ['key', 'latch', 'bolt']) for (const n of ['lockStart', 'tick', 'lockDone', 'spring']) warm.push([n, s]); for (const k of ['lino', 'carpet']) for (let i = 0; i < 4; i++) warm.push(['step', k, i]); warm.push(['blow', 'palm'], ['blow', 'face'], ['blow', 'slam'], ['blow', 'torch'], ['blow', 'false'], ['shut', 0], ['shut', 1], ['ring'], ['lampOn'], ['sting', 'man'], ['cut'], ['jam'], ['lampOut'], ['shift'], ['settle'], ['sting', 'seen'], ['breath', 0], ['sting', 'close'], ['sting', 'near'], ['hand'], ['knock'], ['creak', 0], ['creak', 1], ['creak', 2], ['step', 'wood', 0], ['step', 'wood', 1], ['step', 'wood', 2], ['step', 'wood', 3], ['palm'], ['sting', 'glass'], ['breath', 1], ['breath', 2], ['door'], ['piano']);
    applyAmb(); if (want.tune) api.music(want.tune);
  }
  function applyAmb() { if (!g) return; glide(g.rain.gain, amb.rain * .125, .8); glide(g.fridge.gain, amb.fridge * .022, amb.fridge ? .5 : .12); glide(g.dawn.gain, amb.dawn * .5, 1.5); }
  function tick() {
    if (!g) return; if (warm.length) baked(...warm.shift()); if (!live()) return; const t = now();
    if (amb.rain && t > g.nextDrop) { play('drop', [pick(6)], { level: between(.01, .035) * amb.rain, pan: between(-.8, .8), rate: between(.7, 1.3) }); g.nextDrop = t + between(.05, .5) / (.4 + amb.rain); }
    if (amb.dawn && t > g.nextBird) { const n = 1 + pick(3), v = pick(8), p = between(-.9, .9), r = between(.85, 1.15); for (let i = 0; i < n; i++) play('bird', [v], { at: i * between(.45, .7), level: between(.02, .05), pan: p, rate: r, to: g.hall }); g.nextBird = t + between(.5, 2.4); }
    if (!amb.dawn && t > g.nextCreak) { play('creak', [pick(3)], { level: between(.02, .05), pan: between(-.9, .9), rate: between(.8, 1.1), to: g.far }); g.nextCreak = t + between(12, 34); }
    if (breathe && t > breathe.next) { play('breath', [pick(3)], { level: .22 * breathe.level, pan: breathe.pan * .6, rate: between(.95, 1.04), to: g.bus }); breathe.next = t + between(3.9, 4.6); }
    if (tune) { const T = TUNES[tune.kind]; while (tune.i < T.notes.length && tune.start + T.notes[tune.i][0] < t + .4) { const [at, m, l] = T.notes[tune.i++]; play('piano', [], { at: Math.max(0, tune.start + at - t), level: l * .5, rate: 2 ** ((m - 57) / 12), to: tune.out }); } if (tune.i >= T.notes.length && T.loop) { tune.i = 0; tune.start += T.len; } }
  }
  const wake = () => Promise.race([Promise.resolve(ctx.resume()).catch(() => {}), new Promise(r => setTimeout(r, 400))]);
  const api = {
    async unlock() { unlockedAt = performance.now(); if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); ctx.resume(); build(); setInterval(tick, 90); } if (!paused && ctx.state !== 'running') await wake(); },
    setVolume(v) { volume = clamp(v); if (g && !paused) glide(g.volume.gain, volume, .05); },
    suspend() { if (paused) return; paused = true; if (!g) return; glide(g.volume.gain, 0, .02); clearTimeout(pauseTimer); pauseTimer = setTimeout(() => { if (paused) ctx.suspend().catch(() => {}); }, 120); },
    resume() { if (!paused) { if (ctx && ctx.state !== 'running') wake(); return; } paused = false; clearTimeout(pauseTimer); if (!g) return; unlockedAt = performance.now(); glide(g.volume.gain, volume, .15); wake(); },
    ambience(o) { Object.assign(amb, o); applyAmb(); },
    dread(v) { if (g && performance.now() - dreadAt > 120) { dreadAt = performance.now(); glide(g.dread.gain, v ** 1.3 * .22, .5); glide(g.dreadTone.frequency, 200 + 1400 * v, .5); } },
    step(kind, level = 1, pan = 0) { play('step', [kind, pick(4)], { level: { carpet: .2, lino: .17, wood: .24, grass: .12 }[kind] * level * between(.85, 1.05), rate: between(.94, 1.06), pan, to: kind === 'wood' ? g?.hall : null }); },
    buzz() { play('buzz', [], { level: .13 }); },
    lampOut() { play('lampOut', [], { level: .10 }); }, lampOn(big) { play('lampOn', [], { level: big ? .2 : .11 }); },
    shift(pan) { play('shift', [], { level: .3, pan: pan * .8 }); }, seen(stage) { play('sting', [stage > 1 ? 'close' : 'seen'], { level: stage > 1 ? .34 : .2 }); }, settle() { play('settle', [], { level: .15 }); },
    breath(level, pan = 0) { breathe = level ? { level, pan, next: g ? now() + .35 : 0 } : null; },
    hand() { api.breath(0); play('hand', [], { level: .42 }); },
    lockStart(s) { play('lockStart', [s], { level: .2 }); }, lockSpring(s, p) { play('spring', [s], { level: .1 + .14 * p }); }, jam() { play('jam', [], { level: .28 }); },
    lockMove(s, p, moving) { if (!moving) return; const n = Math.floor(p * (s === 'bolt' ? 9 : 14)); if (n !== lastTick) { lastTick = n; if (n) play('tick', [s], { level: .06 + .07 * p, rate: .92 + p * .2 }); } },
    lockDone(s, all) { play('lockDone', [s], { level: s === 'alarm' ? .16 : all ? .46 : .34, rate: all ? .96 : 1.06 }); },
    knock() { play('knock', [], { level: .42, to: g?.far, at: .05 }); }, creak(pan = 0) { play('creak', [0], { level: .2, pan, to: g?.hall }); play('creak', [1], { level: .16, pan, at: .9, to: g?.hall }); },
    switchOn() { play('click', [1], { level: .24 }); }, torch() { play('click', [0], { level: .2 }); }, powerCut(soft) { play('cut', [], { level: soft ? .22 : .36 }); },
    sting(kind) { play('sting', [kind], { level: .22 }); }, palm() { play('palm', [], { level: .34 }); }, door() { play('door', [], { level: .34, to: g?.hall }); }, take() { play('cloth', [], { level: .12 }); }, cloth() { play('cloth', [], { level: .16 }); },
    // Silence after a jump: the beds drop away and creep back.
    hush(sec) { if (!g) return; const p = g.beds.gain, t = now(); p.cancelScheduledValues(t); p.setTargetAtTime(.10, t, .03); p.setTargetAtTime(1, t + sec, .9); },
    tap(on) { if (g) glide(g.tap.gain, on ? .05 : 0, on ? .3 : .03); },
    // At most about 12 dB over the rain, and the limiter is always on.
    jump(kind, soft) { if (kind === 'ring') { play('ring', [], { level: soft ? .03 : .09 }); return; } play('blow', [kind], { level: soft ? .07 : { false: .32, slam: .30 }[kind] || .44, to: kind === 'slam' ? g?.hall : null }); if (soft) play('sting', ['near'], { level: .14 }); },
    jumpStop() {}, doorShut(near, soft) { play('shut', [pick(3)], { level: (soft ? .05 : .16) + (soft ? .08 : .40) * near, rate: .92 + near * .1, to: g?.hall }); },
    music(kind) { want.tune = kind; if (tune) { const o = tune.out; glide(o.gain, 0, .8); setTimeout(() => o.disconnect(), 5000); tune = null; } if (kind && g) tune = { kind, i: 0, start: now() + .6, out: gain(1, g.music) }; },
    stopAll() { api.breath(0); api.ambience({ rain: .12, fridge: 0, dawn: amb.dawn * .4 }); },
    get state() { return ctx?.state; }, get inside() { return { ctx, g, play }; },
  };
  return api;
}
