// How loud things really are, measured at the output in Chrome: ambience, each jump, and the highest peak.
import { launch } from './lib.mjs';
const t = await launch({ touch: false, scale: 1 }); let bad = 0; const ok = (n, v, m = '') => { console.log(v ? 'ok  ' : 'FAIL', n, m); if (!v) bad++; }; await t.page.waitForFunction(() => document.body.classList.contains('ready')); await t.page.mouse.click(5, 5);
await t.page.waitForTimeout(9000); const r = await t.page.evaluate(async () => {
  const g = window.__game, a = g.audio; g.story.stop(); a.music(null); a.setVolume(1); await a.unlock(); const { ctx, g: G } = a.inside, an = ctx.createAnalyser(); an.fftSize = 16384; G.volume.connect(an); const buf = new Float32Array(an.fftSize), wait = ms => new Promise(r => setTimeout(r, ms)), db = x => 20 * Math.log10(Math.max(1e-6, x));
  const measure = async ms => { let rms = 0, peak = 0; const t0 = performance.now(); while (performance.now() - t0 < ms) { await wait(40); an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) { s += x * x; peak = Math.max(peak, Math.abs(x)); } rms = Math.max(rms, Math.sqrt(s / buf.length)); } return [db(rms), db(peak)]; };
  a.ambience({ rain: .55, fridge: 1, dawn: 0 }); a.dread(.3); await wait(2500); const out = { bed: await measure(2500) };
  for (const k of ['palm', 'face', 'slam', 'torch', 'false', 'ring']) { await wait(1200); a.jump(k, false); out[k] = await measure(1000); } await wait(2500); a.jump('face', true); out.soft = await measure(1500); await wait(1500);
  for (const k of ['buzz', 'knock', 'settle', 'palm', 'lampOn']) { a[k](); out['fx ' + k] = await measure(900); await wait(700); } a.lockDone('key', true); out['fx lock'] = await measure(900); a.step('carpet'); out['fx step'] = await measure(500); a.breath(1, 0); await wait(300); out['fx breath'] = await measure(3500); a.breath(0); return out;
});
for (const k in r) console.log(k.padEnd(12), r[k].map(x => x.toFixed(1).padStart(6)).join('  '), k.startsWith('fx') || k === 'bed' ? '' : `${(r[k][0] - r.bed[0]).toFixed(1)} over`);
for (const k of ['palm', 'face', 'slam', 'torch', 'false', 'ring']) ok(`${k} is at most about 12 dB over the room`, r[k][0] - r.bed[0] <= 12.5); ok('the limiter holds', Object.values(r).every(x => x[1] < -2.9)); ok('nothing is silent', Object.values(r).every(x => x[0] > -60)); await t.done(); process.exit(bad ? 1 : 0);
