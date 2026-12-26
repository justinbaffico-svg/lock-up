// The night itself: the locks, the rule, the texts, and the order things happen in.
// Times are game seconds, so a pause stops everything. Places are house metres (see world.js).
import * as THREE from 'three';
import { wrap } from './player.js';
const V3 = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const CHAPTERS = ['back', 'window', 'cellar', 'mirror', 'long'];
export const PLACE = { back: 'the back door', window: 'the kitchen window', cellar: 'the cellar door', mirror: 'upstairs', long: 'the front door' };
export const ENDINGS = { in: "Everyone's in", out: 'Out' };
const JUST = { CoatStand: 'Just a coat stand.', CurtainFeet: 'Just a curtain.', ChairFacing: 'Just a chair.', CoatFigure: 'Just a coat.', CoatFar: 'Just the dark.' };
const MID = { CoatStand: 1.1, CurtainFeet: 1.0, ChairFacing: .6, CoatFigure: 1.15, CoatFar: 1.15 };
export const HOLD = 1.6, GAZE = .9;

// Every lock: which node turns, how far, where you stand and what you face.
const LOCKS = {
  back: { node: 'BackLock', axis: 'z', turn: -Math.PI / 2, spot: [-1.12, -9.95], face: [-1.14, 1.36, -10.95], name: 'Back door', sound: 'key' },
  window: { node: 'WindowLatch', axis: 'z', turn: -Math.PI / 2, spot: [1, -9.98], face: [1, 1.40, -10.95], name: 'Kitchen window', sound: 'latch' },
  cellar: { node: 'CellarLock', axis: 'x', turn: -Math.PI / 2, spot: [.2, -4.78], face: [-.9, 1.22, -4.78], name: 'Cellar door', sound: 'bolt' },
  front: { node: 'FrontLock', axis: 'z', turn: Math.PI / 2, spot: [0, -1.16], face: [-.08, 1.36, 0], name: 'Front door', sound: 'key', front: true },
  alarm: { node: 'AlarmPanel', axis: null, turn: 0, spot: [.18, -.9], face: [-.86, 1.42, -.84], name: 'Alarm', sound: 'alarm', front: true },
};

export function createStory({ world, player: P, audio, ui, save, haunt: H, onEnd, onLost }) {
  const S = world.S, N = world.N, at = world.at; let gen = 0, waits = [];
  const st = {
    t: 0, playing: false, chapter: 'back', lock: null, things: new Map(), goal: null, ten: null, holding: 0, log: [], locksTurned: 0, fails: 0, choice: false,
    get hold() { return st.holding; },
  };
  // ---- Time
  const until = test => { const g = gen; return new Promise(ok => waits.push({ g, test, ok })); };
  const wait = s => { const end = st.t + s; return until(() => st.t >= end); };
  const ramp = (s, fn) => { const from = st.t; return until(() => { const k = clamp((st.t - from) / s, 0, 1); fn(k); return k >= 1; }); };

  // ---- Small helpers
  const later = (s, fn) => { wait(s).then(fn); };
  const text = (line, hold, photo = null) => { st.log.push(line); audio.buzz(); ui.text(line, hold, photo); };
  const say = (line, s) => ui.caption(line, s);
  const pan = p => { const a = wrap(Math.atan2(-(p.x - P.x), -(p.z - P.z)) - P.yaw); return clamp(-Math.sin(a), -1, 1); };
  const goal = (id, hint = null, after = 0, must = false) => { st.goal = id ? { id, hint, at: st.t + after, must } : null; };
  const eyes = () => new V3(P.x, P.y + P.eye, P.z);
  const eyeAt = l => at(l.spot[0], P.eye, l.spot[1], l.front);

  // The street lamp goes out for a moment. Nobody can see him in the dark, so that is when he may change.
  async function dip(fn) {
    if (st.dipping) { await until(() => !st.dipping); } st.dipping = true; audio.lampOut(); const slow = S.calm ? .5 : .1;
    await ramp(slow, k => { S.out = k; }); fn(); await wait(S.calm ? .5 : .42); audio.lampOn(); await ramp(S.calm ? .6 : .16, k => { S.out = 1 - k; }); st.dipping = false;
  }
  const manSeen = () => world.man.on && !world.man.shadow && world.onScreen(new V3(world.man.pos.x, 1.2, world.man.pos.z), 1.1);
  // Change the man: at once if you are not looking, in a blink of the street lamp if you are.
  function moveMan(o, { blink = true } = {}) { const g = gen, go = () => { if (g === gen) world.setMan({ eye: null, ...o }); }; if (!manSeen() || S.out > .95) { go(); return Promise.resolve(); } if (blink) return dip(go); return until(() => !manSeen()).then(go); }

  // ---- The Tenant
  const mid = T => new V3(T.pos.x, MID[T.shape], T.pos.z);
  function put(T) { const n = N[T.shape]; if (n.parent !== world.scene) world.scene.attach(n); n.position.set(T.pos.x, 0, T.pos.z); n.scale.setScalar(1); n.rotation.set(0, Math.atan2(P.x - T.pos.x, P.z - T.pos.z), 0); n.visible = true; n.updateMatrixWorld(true); }
  function clearTenant() { if (st.ten) { N[st.ten.shape].visible = false; st.ten = null; } S.dim = 0; S.dreadTo = 0; audio.breath(0); }
  // It comes in only where you are not looking.
  async function arrive(shape, x, z, { front = false, quiet = false, man = {} } = {}) {
    const p = at(x, 0, z, front); await until(() => !world.onScreen(new V3(p.x, 1, p.z), .75)); if (st.ten) clearTenant();
    const T = st.ten = { shape, pos: p, stage: 1, gaze: 0, caught: false, quiet, since: st.t }; put(T);
    if (!quiet) { audio.shift(pan(p)); say('Something settles in the room.'); S.dreadTo = .3; S.dim = .12; }
    if (!quiet) await moveMan({ target: mid(T), eye: eyes(), ...man }); return T;
  }
  const caught = T => until(() => T.caught);
  function stepTenant(dt) {
    const T = st.ten; if (!T) return; const c = mid(T), on = world.onScreen(c, .25), p = world.project(c), d = Math.hypot(c.x - P.x, c.z - P.z);
    const aside = Math.atan2(-(c.x - P.x), -(c.z - P.z)) - P.yaw, inBeam = Math.abs(Math.atan2(Math.sin(aside), Math.cos(aside))) < .30;   // in the torch, not just somewhere on a wide screen
    T.seen = on && inBeam && p.front && Math.abs(p.nx) < .72 && Math.abs(p.ny) < 1.0 && lineOfSight(c);
    if (T.caught) { if (!world.onScreen(new V3(T.pos.x, 1, T.pos.z), 1.0)) { N[T.shape].visible = false; const f = T.onGone; st.ten = null; f?.(); } return; }
    if (T.seen) { if (!T.met) { T.met = true; if (!T.quiet) audio.seen(T.stage); } T.gaze += dt; } else T.gaze = Math.max(0, T.gaze - dt * .5);
    if (T.gaze >= GAZE) { T.caught = true; S.dim = 0; S.dreadTo = 0; audio.breath(0); audio.settle(); say(T.just || JUST[T.shape], 2.6); T.onCaught?.(); }
    else if (!T.quiet) S.dim = (T.stage === 2 ? .52 : .14) + (S.calm ? 0 : .08 * Math.sin(st.t * 13) * Math.sin(st.t * 5.3));
    T.d = d;
  }
  // The doorway is the only gap between the kitchen and the hall.
  function lineOfSight(p) { const k = z => z < -7; if (k(P.z) === k(p.z) || !S.inside) return true; const f = (-7 - P.z) / (p.z - P.z); return Math.abs(P.x + (p.x - P.x) * f) < .82; }
  function closer() {
    const T = st.ten; if (!T || T.caught || T.quiet) return; T.stage++; T.gaze = 0; T.met = false;
    if (T.stage >= 3) { fail(); return; }
    const [fx, fz] = P.forward(), side = wrap(Math.atan2(-(T.pos.x - P.x), -(T.pos.z - P.z)) - P.yaw) > 0 ? -1 : 1;
    N[T.shape].visible = false; T.pos = new V3(P.x - fx * .95 - fz * side * .5, 0, P.z - fz * .95 + fx * side * .5); put(T); S.dreadTo = .85; S.dim = .5; audio.breath(1, pan(T.pos)); say('Somebody else is breathing. Close behind you.', 4); moveMan({ target: mid(T), eye: eyes() });
  }
  async function fail() {
    st.fails++; gen++; waits = []; st.dipping = false; st.playing = false; st.holding = 0; P.stop(); goal(null); ui.captionOff(); audio.hand(); S.dreadTo = 1;
    await ramp(S.calm ? 2.2 : 1.9, k => { S.hand = k; }); S.fade = S.fadeTo = 0; clearTenant(); await wait(.9); audio.buzz(); onLost();
  }

  // ---- Locks
  function thing(id, o) { st.things.set(id, { id, ...o }); }
  function useLock(id, turns, o = {}) {
    const d = LOCKS[id], n = N[d.node], g = gen; const l = st.lock = { id, ...d, turns, done: 0, p: 0, v: 0, fired: new Set(), events: {}, jam: null, ...o };
    n.userData.rest ??= n.rotation.clone(); l.reset = () => { n.rotation.copy(n.userData.rest); };
    l.pos = () => world.posOf(d.node); l.spotW = () => at(d.spot[0], 0, d.spot[1], d.front); l.faceW = () => at(d.face[0], d.face[1], d.face[2], d.front);
    thing('lock', { name: d.name, pos: l.pos, lock: l, tap: () => { const s = l.spotW(); P.go(s.x, s.z, faceFrom(s, l.faceW())); } });
    goal('lock', o.hint, o.after ?? 0, o.must); return until(() => l.done >= l.turns && g === gen);
  }
  const faceFrom = (s, f) => [Math.atan2(-(f.x - s.x), -(f.z - s.z)), Math.atan2(f.y - P.eye, Math.hypot(f.x - s.x, f.z - s.z))];
  st.atLock = () => { const l = st.lock; if (!l) return false; const s = l.spotW(); return Math.hypot(s.x - P.x, s.z - P.z) < .4; };
  st.setHold = dir => { if (dir && !st.playing) return; if (dir === st.holding) return; const l = st.lock; if (dir && !l) return; if (dir && !st.holding) { l.jammed = false; audio.lockStart(l.sound); } if (!dir && st.holding && l && l.p > .06) audio.lockSpring(l.sound, l.p); st.holding = dir; };
  function stepLock(dt) {
    const l = st.lock; if (!l) return; const here = st.atLock() && !P.moving, hold = st.holding && here && st.playing;
    P.lean += ((hold ? 1 : 0) - P.lean) * Math.min(1, dt * 4);
    if (hold) {
      if (!l.eyes) { l.eyes = true; P.face = faceFrom(l.spotW(), l.faceW()); P.steer = .8; }
      const dir = l.choice ? st.holding : 1; if (l.dir !== dir) { l.dir = dir; if (l.choice) l.p = Math.min(l.p, .02); }
      const stuck = l.jam?.(); const lim = stuck ? .24 : 1; if (stuck && l.p >= .235 && !l.jammed) { l.jammed = true; audio.jam(); say(l.jamLine || "It won't turn.", 2.2); l.onJam?.(); }
      const was = l.p; l.p = Math.min(lim, l.p + dt / HOLD); audio.lockMove(l.sound, l.p, l.p > was); for (const k in l.events) if (!l.fired.has(k) && l.done + l.p >= +k) { l.fired.add(k); l.events[k](); if (st.lock !== l || !st.playing) return; }
      if (l.p >= 1) { l.p = 0; l.done++; st.locksTurned++; st.holding = 0; l.eyes = false; audio.lockDone(l.sound, l.done >= l.turns); ui.pulse(); l.back = 1; const last = l.done >= l.turns; if (last) { st.things.delete('lock'); l.set = true; st.lock = null; if (st.goal?.id === 'lock') st.goal = null; P.lean = 0; l.onDone?.(dir); } else if (!l.choice) say(l.turns - l.done === 1 ? 'One more turn.' : 'It needs another turn.', 1.8); closer(); }
    } else { l.eyes = false; l.p = Math.max(0, l.p - dt * 3.2); }
    if (l.axis) { const n = N[l.node], r = n.userData.rest[l.axis], e = l.set ? 1 : l.p * l.p * (3 - 2 * l.p); n.rotation[l.axis] = r + l.turn * e * (l.choice && l.dir < 0 ? -1 : 1); }
  }

  // ---- The house as it is at the start of each chapter
  function setup(ch) {
    gen++; waits = []; st.dipping = false; st.chapter = ch; st.things.clear(); st.lock = null; st.goal = null; st.holding = 0; st.choice = false; st.cut = ch !== 'back' && ch !== 'window'; clearTenant(); P.stop(); P.frozen = false; P.y = 0; P.lean = 0; P.vx = 0; P.pace = 1.75; S.fadeRate = 1.2;
    for (const n of Object.keys(LOCKS)) { const k = N[LOCKS[n].node]; if (k.userData.rest) k.rotation.copy(k.userData.rest); } coats?.forEach(c => c.removeFromParent()); coats = null; coatHome(); N.FrontDoor.rotation.y = 0;
    world.ending(null); world.mirror(ch === 'mirror' || ch === 'long'); world.long(0); world.stairs(false); Object.assign(S, { out: 0, hand: 0, white: 0, dim: 0, dreadTo: 0, dread: 0, doorGlow: .45, dawn: 0, dying: 1, steam: 0 });
    // Even while the lamps are on, the kitchen one is dying and the way there is already dark.
    if (st.cut) world.lamps(0, 0, true); else world.lamps(.9, .45, true); S.torchTo = S.torch = st.cut ? 1 : 0; P.plan(); P.floor = (x, z) => S.dawn ? 'grass' : z < -7 && !S.kitchenGone ? 'lino' : 'carpet';
    world.setMan({ on: false, shadow: false, target: null }); audio.ambience({ rain: .55, fridge: 1, dawn: 0 }); audio.music(null); audio.breath(0); H.reset(ch);
  }
  const stand = (x, z, fx, fz, front = false) => { const p = at(x, 0, z, front), f = at(fx, 0, fz, front); P.x = p.x; P.z = p.z; P.yaw = Math.atan2(-(f.x - p.x), -(f.z - p.z)); P.pitch = -.05; };
  let coats = null; const home = (c => [c.parent, c.position.clone(), c.quaternion.clone(), c.scale.clone()])(N.YourCoat);
  const coatHome = () => { const c = N.YourCoat, [p, a, q, s] = home; p.add(c); c.position.copy(a); c.quaternion.copy(q); c.scale.copy(s); };
  // The kitchen lamp gutters slowly, like a bad starter. No strobing.
  function stepLamp() { if (st.cut || S.calm) { S.dying = 1; return; } const a = Math.sin(st.t * 1.7) + Math.sin(st.t * 2.9 + 1) + Math.sin(st.t * .8 + 2); S.dying += ((a > 1.1 ? .12 : a < -1.6 ? .5 : 1) - S.dying) * .12; }

  // The lamps go. Once, and for good.
  async function cut() {
    if (st.cut) return; st.cut = true; audio.powerCut(); world.lamps(0); S.dying = 1; audio.ambience({ fridge: 0 }); audio.hush(1.2); await wait(1.3); S.torchTo = 1; audio.torch(); H.clock('back'); H.coats([0, 1]); H.photos(1); await wait(2.2); text('Oh, the lights do that. Your phone has a torch.', 6.5);
  }

  // Two of the jumps swap places from one night to the next.
  let first = Math.random() < .5; const side = () => (Math.random() < .5 ? -1 : 1);
  // You looked, there was nothing, you turn back, and it is between you and the lock.
  function jumpTurn() { const g = gen; until(() => !st.ten && st.lock && !st.holding && !st.dipping && (() => { const p = world.project(st.lock.pos()); return p.front && Math.abs(p.nx) < 1.1 && Math.abs(p.ny) < 1.3; })()).then(() => { if (g === gen) H.face(Math.random() < .5 ? 'close' : 'face'); }); }
  function jumpTorch(test, x = null, z = null) { const g = gen; until(() => test() && !st.ten && !st.holding).then(async () => { if (g !== gen) return; if (P.moving) P.stop(); await H.torchOut(x, z, false); }); }

  // ---- Chapters
  const FAR = () => at(-1.75, -.1, -24), CHAIR = () => at(.3, .6, -1.6);
  const run = {
    async back() {
      stand(0, -.95, 0, -8); first = Math.random() < .5; S.out = 1; world.setMan({ on: true, pose: 'point', pos: FAR(), target: CHAIR(), eye: eyeAt(LOCKS.back) });
      world.lamps(0, 0, true); world.lamps(.9, .45); S.fadeTo = 1; audio.switchOn(); later(64, cut); await wait(1.2); text('Hi! Thanks so much for doing this. Just need you to lock up before bed :)', 6);
      await wait(1); P.looked = 0; ui.hint('Drag to look around'); { const t0 = st.t; await until(() => P.looked > .9 || (P.looked > .25 && st.t - t0 > 4) || P.moving || st.t - t0 > 7); } ui.hint(null); await wait(.4);
      text('Back door first, it sticks. Then the kitchen window, the cellar, the front door. Alarm last.', 8.5);
      const done = useLock('back', 1, { must: true, hint: 'Tap the back door to walk there', near: 'Press and hold to turn the lock', after: .8 }); until(() => P.z < -8.2).then(() => { if (!st.cut) { world.lamps(0, S.lampKTo); audio.torch(); } H.chair(1.3, -7.38); }); await done;
      say('Locked.', 1.4); await wait(1); audio.lampOn(true); await ramp(S.calm ? 1.2 : .5, k => { S.out = 1 - k; }); P.lookAt(new V3(world.man.pos.x + (P.x - world.man.pos.x) * .25, 1.35, world.man.pos.z), .5); audio.sting('man'); await wait(.7); say('There is a man at the end of the garden. He is pointing.', 4.2); arrive('ChairFacing', .35, -1.7, { quiet: true });
      await wait(4.2); text("Ignore him. He's harmless. He does that.", 6); await wait(1.2);
    },
    async window(fresh) {
      if (fresh) { stand(-.5, -9.45, .95, -11); world.lamps(0, .45, true); world.setMan({ on: true, pose: 'point', pos: FAR(), target: CHAIR(), eye: eyes() }); text('Kitchen window next please.', 5); }
      const l = LOCKS.window; let learnt = false; const near = () => st.lock ? st.lock.done + st.lock.p : 9;
      const done = useLock('window', 3, { must: true, hint: 'Kitchen window next', near: 'Press and hold the catch', after: .5, jam: () => st.lock?.done === 1 && !learnt, jamLine: "It won't turn.", events: { .45: cut } });
      until(() => st.atLock() || P.z < -8.6 && Math.abs(P.x - at(1, 0, 0).x) < .8).then(() => moveMan({ on: true, pose: 'point', pos: at(.95, -.1, -17.6), target: at(-1.45, 1.1, -8.0), eye: eyeAt(l) }));
      await until(() => near() >= 1); H.prints([[-1.0, -9.35, -.25], [-.45, -7.95, -.32], [-.1, -6.4, -.05]]); await wait(2.2); const T = await arrive('CoatStand', -1.35, -8.05); const t0 = st.t;
      until(() => T.caught || (st.t - t0 > (save.data.hints ? 2 : 9))).then(() => { if (!T.caught) goal('look', 'He is pointing at something. Look there.', 0, true); }); await caught(T); learnt = true; if (st.goal?.id === 'look') goal(null);
      await until(() => !manSeen()); world.setMan({ pos: at(.9, -.1, -14.6) }); await wait(1.2); goal('lock', 'Finish the window', 3, true); until(() => !st.ten && manSeen()).then(() => { audio.sting('near'); say('He is closer.', 2.4); });
      await until(() => near() >= 1.42); H.cupboards(true); H.chair(.15, -8.35);
      arrive('ChairFacing', 1.45, -8.1).then(T => { nudge(T); T.onCaught = () => { if (first) jumpTurn(); }; }); later(3.2, () => { if (st.playing && st.chapter === 'window') text('What did you stop for?', 5); });
      // Before the last turn he is gone: back at the far fence, very small.
      until(() => near() >= 2 && (!st.ten || st.ten.caught) || near() >= 2.05).then(() => moveMan({ pos: FAR(), target: at(-.4, 1.1, -5), eye: eyes() }));
      await done; say('Locked.', 1.2); await wait(1.15); // The palm. It is the only time he ever makes you jump.
      world.setMan({ pose: 'palm', on: true, pos: at(1, 1.05, -11.05), target: at(-1.5, 1, -8), eye: eyes() }); P.lookAt(at(1, 1.5, -11), 6); H.hit('palm', 1); S.steam = .12; await wait(H.calm() ? 1.6 : .95); await dip(() => { world.setMan({ on: false }); }); audio.hush(3); await wait(2.6);
    },
    async cellar(fresh) {
      if (fresh) { stand(.4, -9, 0, -6); } text("That's the window. Cellar next, in the hall. It locks from your side.", 6.5); H.tap(false); H.chair(.42, -2.1, true); H.photos(2);
      until(() => P.z > -6.8).then(() => { moveMan({ on: true, pose: 'point', pos: at(.75, -.1, -12.7), target: at(0, 1.1, -3), eye: at(0, 1.6, -5) }); H.cupboards(false); H.curtains(false); H.tap(true); });
      if (first) until(() => P.z > -6.4 && !P.moving).then(async () => { if (!st.ten) { await arrive('CoatStand', -.45, -7.9, { quiet: true }); until(() => st.ten?.seen).then(() => audio.jump('false', H.calm())); } }); else jumpTorch(() => P.z > -6.2 && Math.abs(Math.sin(P.yaw)) < .9);
      const done = useLock('cellar', 2, { must: true, hint: 'The cellar door is in the hall', near: 'Press and hold the bolt', after: 1.5, events: { 1.45: () => { audio.hush(1.6); audio.knock(); say('Something on the cellar stairs knocks. Once. Politely.', 3.4); } } });
      await done; await wait(2.3); if (!H.calm()) ui.captionOff(); await H.slam(); await wait(2.4); text("Don't answer that.", 4.5); await wait(4.4); H.coats([1]);
      await until(() => !world.onScreen(at(.95, 1.2, -3.2), 1.25)); world.stairs(true); audio.creak(pan(at(1, 1, -3.2))); await wait(.5); text('Did you do the upstairs one?', 6.5); await wait(1.6); say('Wood creaks behind you, going up.', 3);
      let go = false; thing('stairs', { name: 'Upstairs', pos: () => at(1.5, .9, -3.2), tap: () => { const a = at(.3, 0, -3.2); P.go(a.x, a.z, faceFrom(a, at(3, 2.0, -3.2)), () => { go = true; }); } }); goal('stairs', 'There were no stairs before', 2.5, true);
      await until(() => go); st.things.clear(); goal(null); P.frozen = true; const x0 = P.x, x1 = at(4.1, 0, 0).x, z0 = P.z; let foot = -1; P.lookAt(at(4.6, 3.6, -3.2), .5); S.fadeRate = .8;
      await ramp(5.6, k => { P.x = x0 + (x1 - x0) * k; P.z = z0 + (-3.2 - z0) * Math.min(1, k * 4); const run = Math.abs(P.x) - .95; P.y = clamp(run * .72, 0, 2.7); const n = Math.floor(k * 11); if (n !== foot) { foot = n; audio.step('wood'); } if (k > .72) S.fadeTo = 0; }); P.frozen = false;
    },
    async mirror() {
      setup('mirror'); st.playing = true; S.fade = 0; world.lamps(.30, 0, true); S.fadeRate = .9; stand(.42, -3.2, -.9, -2.3); const a = at(.02, 0, -3.1); P.go(a.x, a.z, faceFrom(a, at(-.8, 1.45, -1.7))); await wait(.35); S.fadeTo = 1; H.ajar(); H.post(); H.curtains(true); H.chair(-.9, -8.0); world.setMan({ on: true, pose: 'point', pos: at(.95, -.1, -14.2), target: at(-1.7, 1, -8.2), eye: eyeAt(LOCKS.window) });
      await wait(2.4); say('The same hall. The other way round.', 3.4); until(() => world.onScreen(world.posOf('Hooks'), .2) && S.fade > .9).then(async () => { await wait(4); if (st.chapter === 'mirror' && P.z > -5) say('Your coat is not on the hook.', 3.2); }); await wait(4.2); text('Same again up here please. Window first.', 6); world.lamps(0); audio.powerCut(true);
      if (first) jumpTorch(() => P.z < -4.2 && P.z > -8.4 && P.moving); const l = LOCKS.window, near = () => st.lock ? st.lock.done + st.lock.p : 9, done = useLock('window', 4, { must: true, hint: 'The kitchen window, again', near: 'Press and hold the catch', after: 1.5 });
      until(() => P.z < -9.2 && !P.moving && st.atLock()).then(async () => { await until(() => S.black < .1 && world.onScreen(at(1, 1.5, -11), .1)); if (!H.made.curtains?.visible) return; await wait(.5); audio.torch(); await ramp(.06, k => { S.black = k; }); H.curtains(false); await wait(.42); await ramp(.08, k => { S.black = 1 - k; }); });
      await until(() => near() >= .5); H.curtains(false); await dip(() => { world.setMan({ on: true, pose: 'near', pos: at(1.0, .78, -11.95), target: at(-1.65, 1, -8.3), eye: eyeAt(l) }); }); audio.sting('glass'); say('He is right outside. He holds up his palm.', 3.2);
      await until(() => near() >= 1); await wait(.6); text("You're not holding it properly", 5); H.cupboards(Math.random() < .5); H.clock('none'); if (Math.random() < .6) H.tap(true); H.prints([[.95, -8.95, .1], [.55, -7.6, .3]]);
      await until(() => near() >= 1.3); arrive('CurtainFeet', -1.5, -8.6).then(nudge);
      await until(() => near() > 5 || near() >= 2.3 && (!st.ten || st.ten.caught)); if (st.lock) { arrive('CoatFigure', 1.35, -7.95).then(T => { nudge(T); T.onCaught = () => { if (!first) jumpTurn(); until(() => !st.ten && manSeen() && st.atLock()).then(async () => { await wait(2); if (st.lock) say('There is a drawing on his palm. A door, open.', 4.8); }); }; }); later(3.5, () => { if (st.playing && st.chapter === 'mirror' && st.lock) text("Don't look at him. He'll only upset you.", 5.5); }); }
      await done; say('Locked.', 1.4); await wait(1.4);
    },
    async long(fresh) {
      if (fresh) stand(.3, -9.6, .9, -11); S.torchTo = 1; const l = LOCKS.front; await until(() => !world.onScreen(at(0, 1.2, -6.5), .9) || S.fade < .1); world.long(6); H.openDoors(); H.made.leaves.forEach(g => { g.visible = false; }); H.note('light under a door'); H.post(); H.photos(3, true); H.coats([], true); P.plan(); S.doorGlow = 1; P.pace = 2.3;
      moveMan({ on: true, shadow: true, pose: 'point', pos: at(0, 0, .9, true), target: at(-.7, 1.1, -2.2, true), eye: eyeAt(l) }); text("Just the front door now. It isn't far.", 6);
      let mid = false; const half = at(0, 0, -7 + S.L * .52), last = () => { const s = at(l.spot[0], 0, l.spot[1], true); return s; };
      const go = () => { if (!mid) P.go(half.x, half.z, [Math.PI, -.03], () => { mid = true; }); else { const s = last(); P.go(s.x, s.z, faceFrom(s, at(...l.face, true)), () => {}); } };
      thing('far', { name: 'Front door', pos: () => at(0, 1.3, 0, true), tap: go }); goal('far', 'The front door', 1.5, true); await until(() => mid || P.z > half.z); mid = true; goal(null);
      await wait(.45); audio.step('carpet', .9, 0); await wait(.35); say('You stop. The footsteps take one more.', 3.2); await until(() => !world.onScreen(at(0, 1, -7.4), 1.6)); world.long(6, 3); for (const g of H.made.leaves) { const p = at(g.position.x, 1, g.position.z); if (g.position.z < P.z + .4) H.when(() => p, 1, () => { g.visible = true; }); }
      await wait(2.2); { const shot = H.snap(); text("You're doing so well. We can all hear you.", 7, shot); } arrive('CoatFigure', .1, -7 + S.L * .52 - 8.5, { quiet: true }).then(T => { T.just = 'Somebody is standing in your coat.'; }); goal('far', 'Keep going', 2.5, true);
      await until(() => P.z > half.z + 1.6); audio.hush(1.2); await wait(.5); await H.closeDoors(); await until(() => { const s = last(); return Math.hypot(P.x - s.x, P.z - s.z) < .45 && !P.moving; });
      st.things.clear(); goal(null); if (st.ten) clearTenant(); text('Which coat is yours?', 6); audio.ambience({ rain: .75 }); await wait(1.4); let looked = false;
      const lock = useLock('front', 1, { must: true, near: 'Press and hold the lock', after: 30, jam: () => !looked, jamLine: "It won't turn yet." }); const T = await arrive('CoatFigure', -.40, -2.5, { front: true }); T.just = 'Just a coat. Yours.'; later(3.5, () => { if (!T.caught) goal('look', 'Look where he is pointing', 0, true); }); await caught(T); goal(null); looked = true;
      await wait(2.6); text('Lock it. Then the alarm. Nearly there. Then we\'ll all be in.', 10); let way = 0; if (st.lock) { Object.assign(st.lock, { choice: true, jam: null, near: null, onDone: d => { way = d; } }); st.lock.events = { .3: ring }; } st.choice = true; goal('lock', null, 1.2, true); await lock; st.choice = false; goal(null); await (way < 0 ? endOut() : endIn());
    },
  };
  // The last jump: the phone in your hand.
  async function ring() { st.holding = 0; const soft = H.calm(); st.ringing = true; ui.call(true, soft); H.hit('ring', .4); ui.pulse([300, 120, 300]); await ramp(soft ? .8 : .03, k => { S.flash = k * (soft ? .4 : .85); }); await wait(2); ui.call(false); audio.jumpStop(); S.flash = 0; audio.hush(2.6); st.ringing = false; }
  const nudge = T => { until(() => T.caught || st.ten !== T || st.t - T.since > 7).then(() => { if (st.ten === T && !T.caught && save.data.hints) { goal('look', 'Look where he is pointing', 0); until(() => T.caught || st.ten !== T).then(() => { if (st.goal?.id === 'look') goal('lock', null, 4, true); }); } }); };

  // ---- Endings
  async function endIn() {
    world.setMan({ on: false }); say('Locked.', 1.6); await wait(1.4); text('Thank you. Now the alarm, please.', 6);
    await useLock('alarm', 1, { must: true, hint: 'Set the alarm', near: 'Press and hold to set the alarm', after: .8 }); await wait(.8); S.torchTo = 0; await wait(.5); hangCoats(); await wait(.7); audio.switchOn(); world.lamps(2.3); S.doorGlow = .1; audio.ambience({ rain: .25, fridge: 1 }); audio.music('in');
    await wait(1.4); text("Thank you. That's everyone in for the night.", 9); { const a = at(.44, 0, -1.95, true); P.go(a.x, a.z, faceFrom(a, world.posOf('Hooks').add(new V3(0, -.42, 0)))); } await wait(2); say('Every hook has a coat on it.', 4); await wait(5.5);
    S.fadeRate = .6; S.fadeTo = 0; await wait(2); st.things.clear(); st.lock = null; world.mirror(false); world.long(0); world.ending('in'); coats?.forEach(c => { c.visible = false; }); world.setMan({ on: false, shadow: false }); P.plan('lawn'); P.frozen = true; P.lean = 0; P.x = 1.25; P.z = -13.1; P.yaw = Math.PI; P.pitch = .02; P.lookAt(new V3(1, 1.62, -11), 3); audio.ambience({ rain: 1, fridge: 0 }); world.lamps(.5, 2.6, true); S.torch = S.torchTo = 0;
    const n = N.CoatFigure; world.scene.attach(n); n.position.set(1.05, .12, -10.35); n.rotation.set(0, Math.PI, 0); n.scale.setScalar(1); n.visible = true; await wait(.8); S.fadeTo = 1; const z0 = P.z; ramp(26, k => { P.z = z0 - k * 3.6; }); await wait(4); say('The house is warm. Every lamp is on.', 4); await wait(5); say('Somebody is at the window, standing very still.', 4.5); await wait(5.4); say('It is you.', 5); await wait(5); text('Hi! Thanks so much for doing this. Just need you to lock up before bed :)', 8); await wait(5.5); S.fadeRate = .35; S.fadeTo = 0; await wait(3); finish('in');
  }
  function hangCoats() { coats = []; const h = N.Hooks, y = N.YourCoat, tint = [0x8d8378, 0x6c7a86, 0xffffff, 0x7a6660, 0x74806c]; H.coats([], true); [-.42, -.21, 0, .21, .42].forEach((dz, i) => { const c = y.clone(); c.visible = true; c.position.z = h.position.z + dz; c.scale.multiplyScalar(.96 + (i % 3) * .05); c.traverse(o => { if (o.isMesh) { const k = [].concat(o.material).map(m => { const q = m.clone(); q.color.multiply(new THREE.Color(tint[i])); return q; }); o.material = k.length > 1 ? k : k[0]; } }); world.front.add(c); coats.push(c); }); }
  async function endOut() {
    if (st.ten) clearTenant(); audio.door(); P.frozen = true; world.long(0); S.open = true; world.S.L = 0; P.z -= 21; world.front.position.z = 0; world.house.updateMatrixWorld(true);
    world.setMan({ shadow: false, on: true, pose: 'point', pos: at(.05, -.12, 1.2), target: at(-.42, 1.1, -2.35), eye: eyes() }); const z0 = P.z; P.lookAt(at(0, 1.55, 1.2), .7); world.outside.userData.street = true;
    await ramp(2.8, k => { const e = k * k * (3 - 2 * k); N.FrontDoor.rotation.y = -1.75 * e; P.z = z0 - .35 * e; }); audio.ambience({ rain: 1, fridge: 0 }); await wait(.9); text("That isn't locking.", 4.5); await wait(3.4); audio.music('out'); audio.ambience({ rain: .4 }); ramp(3.6, k => world.melt('hand', k)); await wait(1.4); say('He lowers his arm.', 3.4); await wait(3.4); say('He holds out his hand.', 3.4);
    let took = false; thing('hand', { name: 'Take his hand', pos: () => new V3(world.man.pos.x - handX() * 1.5, 1.22, world.man.pos.z), tap: () => { took = true; } }); goal('hand', 'Tap to take his hand', .4, true); await until(() => took); st.things.clear(); goal(null); audio.take(); await ramp(3.4, k => { P.z = z0 - .35 + k * 1.05; S.white = clamp(k * 1.5 - .5, 0, 1); S.torchTo = 0; });
    N.FrontDoor.rotation.y = 0; world.mirror(false); world.long(0); world.ending('out'); P.plan('lawn'); world.lamps(0, 0, true); P.frozen = true; P.stop(); P.x = 0; P.z = -18.4; P.yaw = 0; P.pitch = 0; P.pace = 1.4; world.setMan({ on: true, pose: 'hand', pos: new V3(.35, -.12, -21.2), target: null, side: -1 }); audio.ambience({ rain: 0, fridge: 0, dawn: 1 }); await wait(1.4); await ramp(4, k => { S.white = 1 - k; }); say('Wet grass. Birds. It is morning.', 4); await wait(4.2);
    const back = new V3(0, 2, -9); goal('house', 'Look back at the house', .4, true); thing('house', { name: 'The house', pos: () => back.clone(), tap: () => P.lookAt(back, .8) }); { let g = 0; const t0 = st.t; await until(() => { const p = world.project(back); g += p.front && Math.abs(p.nx) < .7 ? .016 : 0; if (st.t - t0 > 16 && !P.steer) P.lookAt(back, .6); return g > .5; }); }
    P.lookAt(new V3(.2, 3, -6.6), .5); st.things.clear(); goal(null); await wait(.8); say('There are no doors. There are no windows. There never were.', 5); const mx = P.x, mz = P.z; await until(() => !manSeen()); world.setMan({ pos: new V3(mx + .25, -.12, mz - 1.75), pose: 'hand', target: null, side: -1 }); const coat = N.YourCoat; world.outside.attach(coat); coat.visible = true; coat.scale.setScalar(.72); coat.position.set(world.man.pos.x + handX(), 1.30, world.man.pos.z + .10); coat.rotation.set(0, -Math.PI / 2, 0); await wait(4.4); text('come back you forgot your coat', 9); await wait(3);
    let have = false; thing('coat', { name: 'Your coat', pos: () => new V3(coat.position.x, .95, coat.position.z), tap: () => { have = true; } }); goal('coat', 'He has something of yours', .2, true); until(() => world.onScreen(coat.position, .1)).then(async () => { await wait(.6); if (!have) say('He has your coat.', 4); }); await until(() => have); st.things.clear(); goal(null); audio.cloth(); const e = coat.position.clone(); P.lookAt(new V3(world.man.pos.x, 1.85, world.man.pos.z), .7); await ramp(1.6, k => { const s = k * k * (3 - 2 * k); coat.position.set(e.x + (P.x - e.x) * s, e.y - .35 * s, e.z + (P.z - .25 - e.z) * s); }); coat.visible = false; say('It is still warm.', 4); await wait(4); say('He was only ever pointing.', 5); await wait(5); await ramp(3, k => { S.white = k; }); finish('out');
  }
  const handX = () => -.24 * (world.man.side < 0 ? 1 : -1);
  function finish(kind) { st.playing = false; audio.stopAll(); save.end(kind); onEnd(kind); }

  Object.assign(st, {
    ramp, wait, H,
    async start(ch = 'back') {
      setup(ch); st.playing = true; S.fade = 0; const from = CHAPTERS.indexOf(ch); if (ch !== 'mirror') S.fadeTo = 1; ui.clear();
      // A run that is replaced by a new start never wakes again, because its waits are thrown away.
      let fresh = true; for (const c of CHAPTERS.slice(from)) { st.chapter = c; save.at(c); await run[c](fresh); fresh = false; }
    },
    stop() { gen++; waits = []; st.playing = false; st.things.clear(); st.goal = null; st.lock = null; st.holding = 0; clearTenant(); world.setMan({ on: false }); },
    title() { setup('back'); st.playing = false; stand(0, -.95, 0, -8); world.lamps(0, 0, true); S.torchTo = S.torch = 0; S.fadeTo = 1; world.setMan({ on: false }); },
    step(dt) { st.t += dt; stepTenant(dt); stepLock(dt); stepLamp(); H.step(dt); const list = waits; waits = []; const keep = []; for (const w of list) { if (w.g !== gen) continue; if (w.test()) w.ok(); else keep.push(w); } waits = keep.concat(waits); },
  });
  H.bind(st); return st;
}
