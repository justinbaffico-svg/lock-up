// The house-sitter: where you stand, where you look, and how you get about. Works in world metres.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), PI = Math.PI;
export const wrap = a => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };

export function createPlayer(world, audio) {
  const P = {
    x: 0, z: -.75, y: 0, yaw: 0, pitch: 0, vx: 0, vp: 0, lean: 0, eye: 1.6, path: [], face: null, onArrive: null, moving: false, speed: 0, frozen: false, looked: 0, bob: 0, keys: { turn: 0, tilt: 0 }, steer: 0, held: false,
    rects: [], floor: () => 'carpet', forward: () => [-Math.sin(P.yaw), -Math.cos(P.yaw)],
    // The floor you can stand on: hall, doorway, kitchen. Built again whenever the house changes.
    plan(kind = 'house') {
      const m = world.S.m, L = world.S.L, box = (a, b, c, d) => ({ x0: Math.min(a * m, b * m), x1: Math.max(a * m, b * m), z0: c, z1: d });
      P.rects = kind === 'lawn' ? [{ x0: -4, x1: 4, z0: -24, z1: -14 }] : [box(-.48, .48, -7.7, -.62 + L), box(-1.75, 1.75, -10.0, -7.45)];
    },
    inside: (x, z) => P.rects.some(r => x >= r.x0 - .001 && x <= r.x1 + .001 && z >= r.z0 - .001 && z <= r.z1 + .001),
    clear(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .08); for (let i = 0; i <= n; i++) if (!P.inside(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true; },
    nearest(x, z) { let best = null, bd = 1e9; for (const r of P.rects) { const cx = clamp(x, r.x0, r.x1), cz = clamp(z, r.z0, r.z1), d = Math.hypot(cx - x, cz - z); if (d < bd) { bd = d; best = [cx, cz]; } } return best; },
    go(x, z, face = null, onArrive = null) {
      [x, z] = P.nearest(x, z); const path = []; if (!P.clear(P.x, P.z, x, z)) { const inK = v => v < -7.6; if (inK(P.z) !== inK(z)) path.push([clamp(P.z < z ? P.x : x, -.3, .3), -7.55]); }
      path.push([x, z]); P.path = path; P.face = face; P.onArrive = onArrive; P.steer = 1;
    },
    stop() { P.path = []; P.face = null; P.onArrive = null; P.steer = 0; },
    // Point the eyes at something, smoothly. Any drag by the player takes over.
    lookAt(p, rate = 1) { P.face = [Math.atan2(-(p.x - P.x), -(p.z - P.z)), Math.atan2(p.y - P.eye - P.y, Math.hypot(p.x - P.x, p.z - P.z))]; P.steer = rate; },
    drag(dx, dy, dt) { const [w, h] = world.size, k = w < h ? 2.75 / w : 2.9 / Math.max(w, 700); P.turn(dx * k, dy * k * .8); if (dt > 0) { P.vx = clamp(P.vx * .5 + dx * k / dt * .5, -4.5, 4.5); P.vp = 0; } },
    turn(a, b) { P.yaw = wrap(P.yaw + a); P.pitch = clamp(P.pitch + b, -.95, .75); P.looked += Math.abs(a); P.steer = 0; if (!P.path.length) P.face = null; },
    step(dt) {
      if (P.keys.turn || P.keys.tilt) P.turn(P.keys.turn * 2.1 * dt, P.keys.tilt * 1.2 * dt);
      if (P.held) { /* the thumb is on the glass: no glide until it lifts */ } else if (Math.abs(P.vx) > .02) { P.yaw = wrap(P.yaw + P.vx * dt); P.looked += Math.abs(P.vx * dt); P.vx *= Math.exp(-dt * 7); } else P.vx = 0;
      let arrive = null;
      if (P.path.length && !P.frozen) {
        const [tx, tz] = P.path[0], dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz), last = P.path.length === 1; let left = d; for (let i = 1; i < P.path.length; i++) left += Math.hypot(P.path[i][0] - P.path[i - 1][0], P.path[i][1] - P.path[i - 1][1]);
        P.speed += (Math.min(P.pace || 1.75, .35 + left * 2.6) - P.speed) * Math.min(1, dt * 6); const go = Math.min(d, P.speed * dt); if (d > 1e-4) { P.x += dx / d * go; P.z += dz / d * go; } P.bob += go; P.moving = true;
        if (P.steer) { const want = left > .9 || !P.face ? (d > .25 ? [Math.atan2(-dx, -dz), -.06] : null) : P.face; if (want) P.ease(want, dt, 4.2 * P.steer); }
        if (d < .03) { P.path.shift(); if (last) { P.moving = false; P.speed = 0; arrive = P.onArrive; P.onArrive = null; } }
        const n = Math.floor(P.bob / .72); if (n !== P.foot) { P.foot = n; audio.step(P.floor(P.x, P.z)); }
      } else { P.moving = false; P.speed = 0; if (P.face && P.steer) { P.ease(P.face, dt, 5 * P.steer); if (Math.abs(wrap(P.face[0] - P.yaw)) < .004 && Math.abs(P.face[1] - P.pitch) < .004) P.face = null; } }
      arrive?.();
    },
    ease([y, p], dt, r) { const k = 1 - Math.exp(-dt * r); P.yaw = wrap(P.yaw + clamp(wrap(y - P.yaw) * k, -3.6 * dt, 3.6 * dt)); P.pitch += (p - P.pitch) * k; },
    apply(t, calm) {
      const c = world.cam, k = calm ? 0 : 1, b = P.bob / .72 * PI, amp = Math.min(1, P.speed / 1.5) * k, l = P.lean * .2; c.position.set(P.x - Math.sin(P.yaw) * l + Math.cos(P.yaw) * Math.sin(b) * .012 * amp, P.y + P.eye + Math.abs(Math.sin(b)) * .028 * amp + Math.sin(t * 1.3) * .003 * k, P.z - Math.cos(P.yaw) * l);
      c.rotation.set(P.pitch + Math.sin(t * .7) * .003 * k, P.yaw + Math.sin(t * .43 + 1) * .004 * k, Math.sin(b) * .004 * amp); c.updateMatrixWorld();
    },
  };
  return P;
}
