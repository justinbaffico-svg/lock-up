// node tests/pose.mjs <out folder> <width> <height> name=js name=js ... : sets the scene up from code and photographs it. For judging the light.
import { mkdirSync } from 'node:fs'; import { launch } from './lib.mjs';
const [dir, w, h, ...poses] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const t = await launch({ width: +w, height: +h, touch: false, scale: 1 }); await t.page.waitForFunction(() => window.__game.world.S.ready2, null, { timeout: 90000 }).catch(() => console.log('slow load'));
await t.page.evaluate(() => { const g = window.__game; document.querySelector('#title').hidden = true; g.story.stop();
  window.look = (x, z, yaw, pitch = 0, o = {}) => { const { world: W, player: P } = g; P.stop(); P.vx = 0; P.x = x * W.S.m; P.z = z; P.yaw = yaw; P.pitch = pitch; W.S.fade = W.S.fadeTo = 1; W.lamps(o.hall ?? 0, o.kitchen ?? o.hall ?? 0, true); W.S.torch = W.S.torchTo = o.torch ?? 1; W.S.out = o.out ?? 0; W.S.dread = W.S.dreadTo = o.dread ?? 0; };
  window.who = (n, x, z) => { const N = g.world.N[n]; g.world.scene.attach(N); N.position.set(x, 0, z); N.rotation.set(0, Math.atan2(g.player.x - x, g.player.z - z), 0); N.scale.setScalar(1); N.visible = true; };
  window.him = (z, x = .95, pose = 'point', tx = -1.4) => g.world.setMan({ on: true, pose, pos: new g.THREE.Vector3(x, pose === 'point' ? -.1 : pose === 'near' ? .78 : 1.05, z), target: new g.THREE.Vector3(tx, 1, -8), eye: new g.THREE.Vector3(g.player.x, 1.6, g.player.z) }); });
for (const p of poses) { const i = p.indexOf('='), name = p.slice(0, i); await t.page.evaluate(p.slice(i + 1)); await t.page.waitForTimeout(700); await t.page.screenshot({ path: `${dir}/${name}.png` }); }
if (t.errors.length) console.log([...new Set(t.errors)].slice(0, 4).join('\n').slice(0, 1800)); await t.done();
