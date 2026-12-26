// A player with one thumb. It reads the screen the way a person does: the marker, the edge arrow, the lock ring,
// and which way the man's arm goes. It touches the page only through real pointer input.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { launch } from './lib.mjs';

export async function bot({ shots = null, speed = 1, start = 'back', ...o } = {}) {
  const t = await launch({ query: speed > 1 ? `&speed=${speed}` : '', scale: 1, ...o }), { page } = t, W = o.width || 390, H = o.height || 844, log = []; if (shots) mkdirSync(shots, { recursive: true });
  const cdp = (o.engine || 'chromium') === 'chromium' && o.touch !== false ? await t.ctx.newCDPSession(page) : null; let down = false;
  const pt = async (type, x, y) => { if (cdp) await soon(cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] })); else if (type === 'down') { await page.mouse.move(x, y); await page.mouse.down(); } else if (type === 'move') await page.mouse.move(x, y); else await page.mouse.up(); down = type !== 'up'; };
  // Chrome sometimes forgets to acknowledge a touch; the page has already had it by then.
  const soon = p => Promise.race([p.catch(() => {}), new Promise(r => setTimeout(r, 500))]);
  const sleep = ms => page.waitForTimeout(ms / Math.max(1, speed * .7));
  const B = {
    ...t, log, sleep, n: 0, pointing: [],
    look: () => page.evaluate(() => {
      const g = window.__game, s = g.story, box = q => { const e = document.querySelector(q); if (!e || e.hidden || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; }, T = s.ten, m = g.world.man;
      return { mode: g.mode, t: +s.t.toFixed(1), chapter: s.chapter, ring: box('#ring'), mark: box('#mark'), edge: document.querySelector('#edge').hidden ? 0 : document.querySelector('#edge').className === 'left' ? -1 : 1, choice: box('#choice'), hint: document.querySelector('#hint.on')?.textContent || '', cap: document.querySelector('#caption.on')?.textContent || '', note: document.querySelector('#note.on span')?.textContent || '', moving: g.player.moving, frozen: g.player.frozen, danger: !!T && !T.caught && !T.quiet, seen: T?.seen, side: m.side, manOn: m.on, yaw: g.player.yaw, stage: T?.stage, lost: !document.querySelector('#lost').hidden, end: document.querySelector('#end').hidden ? '' : document.querySelector('#end').className, lock: s.lock && { id: s.lock.id, done: s.lock.done, p: s.lock.p, jam: !!s.lock.jam?.() } };
    }),
    async shot(name) { if (shots) await page.screenshot({ path: path.join(shots, `${String(B.n++).padStart(2, '0')}-${name.replace(/[^a-z0-9]+/gi, '-').slice(0, 44)}.png`) }); },
    async tap(x, y) { await pt('down', x, y); await page.waitForTimeout(40); await pt('up', x, y); },
    // Drag sideways: dir +1 looks right, so the thumb goes left.
    async swipe(dir, amount = .4) { const x0 = dir > 0 ? W * .8 : W * .2, y = H * .62, n = 6; await pt('down', x0, y); for (let i = 1; i <= n; i++) { await pt('move', x0 - dir * amount * W * i / n, y); await page.waitForTimeout(16); } await page.waitForTimeout(90); await pt('up', x0 - dir * amount * W, y); },
    async hold(x, y, stop, max = 9000) { await pt('down', x, y); const t0 = Date.now(); let s; do { await page.waitForTimeout(45); s = await B.look(); } while (!stop(s) && Date.now() - t0 < max); await pt('up', x, y); return s; },
    // Notice new words and keep a picture of each.
    async watch(s) { for (const k of ['note', 'cap', 'hint']) if (s[k] && s[k] !== B['last' + k]) { B['last' + k] = s[k]; log.push(`${s.t}s ${k}: ${s[k]}`); await sleep(500); await B.shot(s[k]); } },
    // Follow his arm. Returns how far it had to turn, or null if the thing was not on that side.
    async follow() { const s0 = await B.look(), dir = s0.side; let turned = 0, last = s0.yaw; for (let i = 0; i < 26; i++) { const s = await B.look(); await B.watch(s); turned += Math.abs(Math.atan2(Math.sin(s.yaw - last), Math.cos(s.yaw - last))); last = s.yaw; if (!s.danger) break; if (s.seen) { await B.shot('found-' + s.stage); await sleep(260); continue; } if (turned > 3.6) { B.pointing.push({ dir, ok: false, turned }); return null; } await B.swipe(dir, .14); await sleep(60); } B.pointing.push({ dir, ok: true, turned: +turned.toFixed(2) }); return turned; },
    // Play until done(s). choose: 'lock' | 'open'. careful: false never looks where he points.
    async play(done, { choose = 'lock', careful = true, max = 600 } = {}) {
      const t0 = Date.now(); let s, still = 0, stuck = '';
      while (Date.now() - t0 < max * 1000) {
        s = await B.look(); await B.watch(s); if (done(s)) return s; if (s.lost || s.end) return s;
        if (s.danger && (careful || s.lock?.id === 'window' && s.lock.jam)) { await B.follow(); continue; }
        if (s.choice) { const b = await page.locator(choose === 'lock' ? '#c-lock' : '#c-open').boundingBox(); await B.shot('choice'); await B.hold(b.x + b.width / 2, b.y + b.height / 2, q => !q.choice || q.lock?.p > .5 && !B.half && (B.half = true) && false); continue; }
        if (s.ring && s.lock) { const d = s.lock.done, id = s.lock.id; await B.hold(s.ring.x, s.ring.y, q => { if (q.cap && q.cap !== B.lastcap) { B.lastcap = q.cap; log.push(`${q.t}s cap: ${q.cap}`); } return !q.lock || q.lock.id !== id || q.lock.done > d || careful && q.danger || q.cap.startsWith("It won't") || q.lost; }); await sleep(120); if (!careful) continue; s = await B.look(); if (s.cap.startsWith("It won't")) { await B.shot('jammed'); if (!s.danger) await sleep(500); } continue; }
        if (s.mark && !s.moving) { await B.shot('tap-mark'); await B.tap(s.mark.x, s.mark.y); await sleep(350); continue; }
        if (s.edge && !s.moving) { await B.swipe(s.edge, .22); await sleep(80); continue; }
        await sleep(150);
      }
      throw new Error('stuck: ' + JSON.stringify(s));
    },
  };
  await page.waitForFunction(() => document.body.classList.contains('ready')); await page.waitForTimeout(400); await B.shot('title');
  if (start === 'back') { if (cdp) { const b = await page.locator('#begin').boundingBox(); await B.tap(b.x + b.width / 2, b.y + b.height / 2); } else await page.locator('#begin').click(); } else await page.evaluate(c => window.__game.play(c), start);
  return B;
}
