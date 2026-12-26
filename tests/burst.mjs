// node tests/burst.mjs <folder> <chapter> <seconds> <lock|open> [gap ms] : plays a chapter at real speed and photographs it steadily. For catching the jumps.
import { mkdirSync } from 'node:fs'; import { bot } from './bot.mjs';
const [dir, start, secs, how = 'lock', gap = 200, only = ''] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const B = await bot({ start, speed: 1 }); let on = true, n = 0; B.play(() => !on, { choose: how }).catch(() => {}); const t0 = Date.now();
while (Date.now() - t0 < secs * 1000) { const hot = !only || await B.page.evaluate(() => { const g = window.__game, h = g.haunt; if ((h.jumps || 0) !== (h.sawJump || 0)) { h.sawJump = h.jumps; h.hotUntil = performance.now() + 2600; } return performance.now() < (h.hotUntil || 0); }); if (hot) await B.page.screenshot({ path: `${dir}/${String(n++).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 80 }); await new Promise(r => setTimeout(r, hot ? +gap : 60)); }
on = false; console.log(n, 'frames', await B.page.evaluate(() => ({ jumps: window.__game.haunt.jumps, placed: window.__game.haunt.list }))); if (B.errors.length) console.log(B.errors.slice(0, 3)); await B.done(); process.exit();
