// The rule: where he points is where it is, from where you stand. Checked by working the line out again from the picture on screen.
import { launch } from './lib.mjs';
const t = await launch({ touch: false, scale: 1 }); let bad = 0; const ok = (name, v, more = '') => { console.log(v ? 'ok  ' : 'FAIL', name, more); if (!v) bad++; };
await t.page.waitForFunction(() => document.body.classList.contains('ready'));
const r = await t.page.evaluate(() => {
  const g = window.__game, { world: W, player: P, THREE } = g, V = THREE.Vector3, out = { n: 0, side: 0, angle: 0, worst: 0, clamped: 0, off: 0 }; g.story.stop();
  for (const m of [1, -1]) { W.mirror(m < 0); for (const [px, pz] of [[1, -9.98], [.4, -9.6], [-1.12, -9.95]]) for (const mz of [-24, -17.6, -14.6]) for (const mx of [.95, -.4]) for (const [tx, tz] of [[-1.35, -8.05], [1.45, -8.1], [1.35, -7.95], [-1.5, -8.6], [.35, -1.7], [-.4, -5]]) {
    P.x = px * m; P.z = pz; P.y = 0; P.yaw = 0; P.pitch = 0; P.lean = 0; P.apply(0, true); const eye = new V(P.x, 1.6, P.z), T = new V(tx * m, 1.1, tz), pos = new V(mx * m, -.1, mz); W.setMan({ on: true, pose: 'point', pos, target: T, eye }); out.n++;
    // Walk a little way along the true line from his shoulder to the thing, and see which way that goes on screen.
    const S = pos.clone().setY(1.86), a = S.clone().project(W.cam), b = S.clone().lerp(T, .0005).project(W.cam), asp = W.cam.aspect, dx = (b.x - a.x) * asp, dy = b.y - a.y, want = Math.atan2(dy, Math.abs(dx)), side = dx < 0 ? -1 : 1;
    if (side === W.man.side) out.side++; // Where the painted arm goes on screen: he is a flat picture that faces you.
    const f = S.clone().sub(eye).setY(0).normalize(), k = W.man.angle, hand = S.clone().add(new V(-f.z, 0, f.x).multiplyScalar(W.man.side * Math.cos(k) * .01)).setY(S.y + Math.sin(k) * .01).project(W.cam), drawn = Math.atan2(hand.y - a.y, Math.abs((hand.x - a.x) * asp));
    if (k <= -.4999 || k >= .4199) { out.clamped++; out.angle++; } else { const e = Math.abs(drawn - want); out.worst = Math.max(out.worst, e); if (e < .01) out.angle++; }
    // The picture really is flipped the way the rule says.
    if (Math.sign(W.man.mesh.scale.x) !== (W.man.side < 0 ? 1 : -1)) out.off++;
  } } W.mirror(false); return out;
});
ok('his arm goes to the correct side', r.side === r.n, `${r.side} of ${r.n}`); ok('his arm has the correct slope', r.angle === r.n, `worst ${(r.worst * 57.3).toFixed(2)} degrees, ${r.clamped} at the limit of his shoulder`); ok('the picture is flipped to match', r.off === 0);
// What the player does with it: turning that way finds the thing before turning the other way would.
const s = await t.page.evaluate(() => { const g = window.__game, W = g.world, V = g.THREE.Vector3; const res = []; for (const [x, z] of [[-1.35, -8.05], [1.45, -8.1], [1.35, -7.95], [-1.5, -8.6]]) for (const m of [1, -1]) { const T = new V(x * m, 1.1, z), eye = new V(m, 1.6, -9.98), a = W.aim(new V(.95 * m, 1.86, -14.6), eye, T), yaw = Math.atan2(-(T.x - eye.x), -(T.z - eye.z)); res.push(Math.sign(-yaw) === a.side); } return res; });
ok('turning the way he points is the short way round', s.every(Boolean), `${s.filter(Boolean).length} of ${s.length}`);
const st = await t.page.evaluate(async () => { const g = window.__game; g.play('window'); const s = g.story, W = g.world; await new Promise(r => setTimeout(r, 300)); return { lock: !!s.lock, things: s.things.size }; }); ok('a chapter starts with a lock to turn', st.lock && st.things === 1);
if (t.errors.length) { bad++; console.log(t.errors.slice(0, 3)); } await t.done(); process.exit(bad ? 1 : 0);
