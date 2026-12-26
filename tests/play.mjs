// Plays the whole game with real pointer input on a 390 by 844 touch screen: both endings and one failure, in Chrome and in WebKit.
// node tests/play.mjs [chromium|webkit|desktop] [speed]
import { bot } from './bot.mjs';
const [only = '', speed = 2] = process.argv.slice(2); let bad = 0; const ok = (name, v, more = '') => { console.log(v ? 'ok  ' : 'FAIL', name, more); if (!v) bad++; };
for (const engine of ['chromium', 'webkit'].filter(e => !only || e === only)) {
  const jobs = [['Out', { choose: 'open' }, 'out'], ["Everyone's in", { choose: 'lock' }, 'in'], ['a failure', { careful: false }, 'lost']];
  for (const [name, how, want] of jobs) {
    const B = await bot({ engine, speed: +speed }); let s; try { s = await B.play(() => false, { ...how, max: 420 }); } catch (e) { ok(`${engine}: ${name}`, false, e.message.slice(0, 600)); await B.done(); continue; }
    if (want === 'lost') { ok(`${engine}: ignoring him ends the run`, s.lost, `at ${s.t}s`); const b = await B.page.locator('#retry').boundingBox(); await B.tap(b.x + b.width / 2, b.y + b.height / 2); await B.page.waitForTimeout(900); const r = await B.look(); ok(`${engine}: one tap starts again from the last lock`, r.mode === 'play' && r.chapter === s.chapter); }
    else {
      ok(`${engine}: ending "${name}"`, s.end.includes(want), `${s.t}s of play`); ok(`${engine}: following his arm always found it`, B.pointing.length >= 5 && B.pointing.every(p => p.ok), `${B.pointing.length} times`);
      const h = await B.page.evaluate(() => ({ jumps: window.__game.haunt.jumps, placed: window.__game.haunt.list, saved: JSON.parse(localStorage['lockup.v1']) })); ok(`${engine}: the jumps happened`, h.jumps >= 6, `${h.jumps}`); ok(`${engine}: things were out of place`, h.placed.length >= 10, h.placed.join(', ')); ok(`${engine}: the ending is saved`, h.saved.endings.includes(want) && !h.saved.chapter);
    }
    ok(`${engine}: no errors`, !B.errors.length, [...new Set(B.errors)].slice(0, 3).join(' | ').slice(0, 500)); await B.done();
  }
}
// Once more with a mouse on a wide screen, where things leave the torch long before they leave the picture.
if (!only || only === 'desktop') for (const choose of ['open', 'lock']) {
  const B = await bot({ engine: 'chromium', speed: +speed, start: 'window', width: 1280, height: 800, touch: false }); let s; try { s = await B.play(() => false, { choose, max: 240 }); } catch (e) { s = { end: '', t: 0 }; }
  ok(`desktop, mouse: ending "${choose}"`, s.end.includes(choose === 'open' ? 'out' : 'in'), `${s.t}s of play`); ok('desktop: no errors', !B.errors.length, B.errors.slice(0, 2).join(' | ')); await B.done();
}
process.exit(bad ? 1 : 0);
