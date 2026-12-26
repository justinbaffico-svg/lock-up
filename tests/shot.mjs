// node tests/shot.mjs out.png [width height] [js to run in the page] [wait ms] [query]
import { launch } from './lib.mjs';
const [out, w = 390, h = 844, js = '', ms = 1500, query = '', engine = 'chromium'] = process.argv.slice(2);
const t = await launch({ width: +w, height: +h, touch: +w < 1000, scale: 1, query, engine }); await t.page.waitForTimeout(800);
const r = js && await t.page.evaluate(js); if (r) console.log(r); await t.page.waitForTimeout(+ms); await t.page.screenshot({ path: out }); if (t.errors.length) console.log(t.errors.slice(0, 6).join('\n').slice(0, 3000)); await t.done();
