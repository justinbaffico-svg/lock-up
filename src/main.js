import * as THREE from 'three';
import { createWorld } from './world.js';
import { createPlayer, wrap } from './player.js';
import { createStory, CHAPTERS, PLACE, ENDINGS } from './story.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';
import { createHaunt } from './haunt.js';

const $ = s => document.querySelector(s), KEY = 'lockup.v1', q = new URLSearchParams(location.search), canvas = $('#scene');
const save = {
  data: { endings: [], chapter: null, volume: .9, hints: true, soft: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches },
  write() { try { localStorage.setItem(KEY, JSON.stringify(save.data)); } catch {} },
  at(c) { save.data.chapter = c; save.write(); }, end(k) { if (!save.data.endings.includes(k)) save.data.endings.push(k); save.data.chapter = null; save.write(); },
};
try { Object.assign(save.data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {} if (!CHAPTERS.includes(save.data.chapter)) save.data.chapter = null;

const audio = createAudio(), ui = createUI(); let world, P, story, haunt, mode = 'load', paused = false, last = 0, clock = 0;
const LINES = { in: 'You did everything she asked.', out: 'He was pointing at it the whole time.' };

function apply() { audio.setVolume(save.data.volume); if (world) world.S.calm = save.data.calm; $('#s-volume').value = save.data.volume; $('#s-hints').checked = save.data.hints; $('#s-calm').checked = save.data.calm; $('#s-soft').checked = save.data.soft; }
function showTitle() {
  mode = 'title'; story.stop(); story.title(); ui.clear(); audio.stopAll(); audio.music(null); for (const id of ['#hud', '#end', '#lost']) $(id).hidden = true; $('#title').hidden = false; $('#title').classList.remove('gone');
  const c = save.data.chapter, far = c && c !== 'back'; $('#begin').textContent = far ? `Carry on from ${PLACE[c]}` : save.data.endings.length ? 'Play again' : 'Start'; $('#again-from').hidden = !far; $('#again-from').textContent = 'Start from the beginning';
  const h = $('#hooks'); h.className = save.data.endings.join(' '); h.setAttribute('aria-label', 'Endings found: ' + (save.data.endings.map(e => ENDINGS[e]).join(', ') || 'none'));
}
function play(chapter) { audio.unlock(); audio.music(null); mode = 'play'; pause(false); for (const id of ['#end', '#lost']) $(id).hidden = true; $('#hud').hidden = false; $('#title').classList.add('gone'); setTimeout(() => { if (mode !== 'title') $('#title').hidden = true; }, 1100); canvas.focus({ preventScroll: true }); let ch = chapter; story.log.length = 0; story.start(ch); }
function lost() { mode = 'lost'; ui.clear(); $('#hud').hidden = true; $('#lost').hidden = false; $('.tip').textContent = ['You did not look where he was pointing.', 'When his arm moves, something in the room has moved.', 'Let go of the lock. Turn round. Hold your light on it.'][(story.fails - 1) % 3]; $('#retry').focus({ preventScroll: true }); }
function ended(kind) { mode = 'end'; ui.clear(); $('#hud').hidden = true; const e = $('#end'); e.className = 'screen ' + kind; e.hidden = false; e.querySelector('h2').textContent = ENDINGS[kind]; e.querySelector('.line').textContent = LINES[kind]; const n = save.data.endings.length; e.querySelector('.count').textContent = n > 1 ? 'You have found both endings.' : 'One of two endings.'; }
function pause(on) { if (on === paused) return; paused = on; if (on) { release(); audio.suspend(); } else audio.resume(); }
function settings() { release(); if (mode === 'play') pause(true); for (const id of ['#s-lock', '#s-quit']) $(id).hidden = mode !== 'play'; const l = $('#s-log'); l.hidden = mode !== 'play' || !story.log.length; l.open = false; l.querySelector('ol').replaceChildren(...story.log.slice(-8).map(t => Object.assign(document.createElement('li'), { textContent: t }))); $('#s-title').textContent = mode === 'play' ? 'Paused' : 'Settings'; $('#settings').showModal(); }

$('#settings').addEventListener('close', () => pause(false)); $('#settings').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#s-back').onclick = () => $('#settings').close(); $('#s-lock').onclick = () => { $('#settings').close(); play(story.chapter); }; $('#s-quit').onclick = () => { $('#settings').close(); showTitle(); };
$('#s-volume').oninput = e => { save.data.volume = +e.target.value; save.write(); apply(); }; for (const k of ['hints', 'calm', 'soft']) $('#s-' + k).onchange = e => { save.data[k] = e.target.checked; save.write(); apply(); };
document.querySelectorAll('.open-settings').forEach(b => { b.onclick = e => { e.stopPropagation(); settings(); }; }); $('#pause').onclick = settings;
$('#begin').onclick = e => { e.stopPropagation(); play(save.data.chapter || 'back'); }; $('#again-from').onclick = e => { e.stopPropagation(); play('back'); }; $('#retry').onclick = () => play(story.chapter); $('#end-again').onclick = () => play('back'); $('#end-home').onclick = showTitle;
$('#title').addEventListener('click', () => { if (mode === 'title') play(save.data.chapter || 'back'); });

// ---- One thumb
let touch = null; const HOLD_AFTER = .22;
const lockAt = () => { const l = story.lock; return l ? world.project(l.pos()) : null; };
const ready = () => story.atLock() && !P.moving && story.playing;
function release() { touch = null; story?.setHold(0); if (P) { P.keys.turn = P.keys.tilt = 0; } }
canvas.addEventListener('pointerdown', e => {
  if (e.button || mode !== 'play' || paused || touch) return; e.preventDefault(); audio.unlock(); try { canvas.setPointerCapture(e.pointerId); } catch {}
  touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, hold: false, at: clock }; P.vx = 0;
  const p = lockAt(); if (p && ready() && p.front && !story.choice && Math.hypot(p.x - e.clientX, p.y - e.clientY) < 84) { touch.hold = true; story.setHold(1); }
});
canvas.addEventListener('pointermove', e => {
  if (!touch || e.pointerId !== touch.id) return; const n = performance.now(), dx = e.clientX - touch.x, dy = e.clientY - touch.y, far = Math.hypot(e.clientX - touch.x0, e.clientY - touch.y0); touch.moved = Math.max(touch.moved, far);
  if (touch.hold) { if (far > 28) { touch.hold = false; story.setHold(0); P.drag(e.clientX - touch.x0, e.clientY - touch.y0, 0); touch.x = e.clientX; touch.y = e.clientY; } return; }
  if (touch.moved > 7) P.drag(dx, dy, Math.max(.008, (n - (touch.last || n - 16)) / 1000)); touch.last = n; touch.x = e.clientX; touch.y = e.clientY;
});
const up = e => {
  if (!touch || e.pointerId !== touch.id) return; const t = touch; touch = null; if (t.hold) { story.setHold(0); if (t.moved < 12 && performance.now() - t.t < 260 && story.lock) ui.caption('Keep holding to turn it.', 1.6); return; }
  if (performance.now() - (t.last || 0) > 70) P.vx = 0; if (e.type === 'pointerup' && t.moved < 12) tap(t.x0, t.y0);
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
// Press for a moment anywhere while you stand at the lock and it counts as holding it.
function longPress() { if (!touch || touch.hold || touch.moved > 9 || clock - touch.at < HOLD_AFTER || story.choice) return; const p = lockAt(); if (p && ready() && p.front && Math.abs(p.nx) < 1 && Math.abs(p.ny) < 1.1) { touch.hold = true; story.setHold(1); } }

function tap(x, y) {
  if (!story.playing || P.frozen && !story.things.size) return; let best = null, bd = 1e9; const reach = Math.max(74, Math.min(...world.size) * .2);
  for (const t of story.things.values()) { const p = world.project(t.pos()); if (!p.front) continue; const d = Math.hypot(p.x - x, p.y - y), near = 1 / Math.max(.6, Math.hypot(t.pos().x - P.x, t.pos().z - P.z)); if (d < reach * (1 + near) && d < bd) { bd = d; best = t; } }
  if (story.goal?.id === 'hand') best = story.things.get('hand'); if (best) { if (best.lock && ready()) { ui.caption('Press and hold to turn it.', 1.8); P.lookAt(best.lock.faceW(), .8); } else best.tap(); return; }
  if (P.frozen) return; const r = world.ray(x, y), l = Math.hypot(r.x, r.z) || 1; walk(r.x / l, r.z / l, r.y < -.04 ? Math.min(7, (P.eye + P.y) / -r.y * l) : 5);
}
// Walk as far as the floor goes in a direction. Every tap leads somewhere.
function walk(dx, dz, far) { let gx = P.x, gz = P.z; const miss = .5; let lastGood = 0; for (let d = .1; d <= far; d += .1) { const [nx, nz] = P.nearest(P.x + dx * d, P.z + dz * d); if (Math.hypot(nx - P.x - dx * d, nz - P.z - dz * d) > miss) break; gx = nx; gz = nz; lastGood = d; } if (lastGood && Math.hypot(gx - P.x, gz - P.z) > .2) P.go(gx, gz); }

for (const [id, dir] of [['#c-lock', 1], ['#c-open', -1]]) { const b = $(id); let own = false; const go = e => { if (e.type === 'keydown' && ![' ', 'Enter'].includes(e.key) || e.repeat) return; e.preventDefault(); own = true; audio.unlock(); const l = story.lock; if (l && !ready()) story.things.get('lock').tap(); story.setHold(dir); if (e.pointerId != null) try { b.setPointerCapture(e.pointerId); } catch {} }, off = () => { if (own) { own = false; story.setHold(0); } }; b.addEventListener('pointerdown', go); b.addEventListener('keydown', go); for (const n of ['pointerup', 'pointercancel', 'keyup', 'blur']) b.addEventListener(n, off); b.addEventListener('contextmenu', e => e.preventDefault()); }

const down = new Set();
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (mode === 'title' && !document.activeElement?.closest('button') && (k === 'enter' || k === ' ')) { play(save.data.chapter || 'back'); return; }
  if (mode !== 'play' || paused) return; if (document.activeElement?.tagName === 'BUTTON' && (k === ' ' || k === 'enter')) return; if (e.repeat) { if (/arrow| /.test(k)) e.preventDefault(); return; } down.add(k); audio.unlock();
  if (k === 'escape' || k === 'p') { settings(); return; } if (k === 'a' || k === 'arrowleft') P.keys.turn = 1; if (k === 'd' || k === 'arrowright') P.keys.turn = -1;
  if (['w', 'arrowup', 's', 'arrowdown'].includes(k) && !P.frozen) { const s = k === 'w' || k === 'arrowup' ? 1 : -1, [x, z] = P.forward(); walk(x * s, z * s, 1.3); P.steer = 0; }
  if ([' ', 'e', 'enter'].includes(k)) { if (story.lock && ready()) story.setHold(1); else { const t = story.things.get(story.goal?.id) || story.things.values().next().value; if (story.playing) t?.tap(); } } if (k === 'o' && story.choice) story.setHold(-1); if (k.startsWith('arrow') || k === ' ') e.preventDefault();
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); down.delete(k); if (['a', 'd', 'arrowleft', 'arrowright'].includes(k)) P.keys.turn = down.has('a') || down.has('arrowleft') ? 1 : down.has('d') || down.has('arrowright') ? -1 : 0; if ([' ', 'e', 'enter', 'o'].includes(k)) story?.setHold(0); });
addEventListener('blur', () => { down.clear(); release(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play' && !paused) settings(); audio.suspend(); } else if (!paused) audio.resume(); });

// ---- What to show on top of the picture
function overlay() {
  const l = story.lock, g = story.goal, here = ready(), due = g && story.t >= g.at && (g.must || save.data.hints); let ring = null, mark = null, edge = 0, name = '', hint = ui.forced;
  if (l && here && !story.choice) { const p = world.project(l.pos()); if (p.front && Math.abs(p.nx) < 1.05 && Math.abs(p.ny) < 1.05) { ring = { x: p.x, y: p.y, k: l.p, call: due && g.id === 'lock' }; if (!hint && due && g.id === 'lock' && l.near && l.p < .05) hint = l.near; } }
  if (l && !here && story.holding === 0 && l.p > 0) ring = null;
  if (due && !ring && !P.moving && !story.choice) { if (g.id === 'look') hint ||= g.hint; else { const t = story.things.get(g.id); if (t) { const p = world.project(t.pos()); name = t.name; if (p.front && Math.abs(p.nx) < .94 && Math.abs(p.ny) < .94) mark = { x: p.x, y: p.y, name }; else { const v = t.pos(); edge = wrap(Math.atan2(-(v.x - P.x), -(v.z - P.z)) - P.yaw) > 0 ? -1 : 1; } if (g.hint && !(l && here && g.id === 'lock')) hint ||= g.hint; } } }
  ui.ring(ring); ui.mark(mark); ui.edge(edge, name); ui.showHint(hint); ui.choice(story.choice && !!l, l ? l.p * (l.dir || 1) : 0);
}
function step(dt) { P.held = !!touch; P.step(dt); if (mode === 'play' || mode === 'lost') story.step(dt); ui.step(dt); longPress(); clock += dt; }
function frame(ms) {
  requestAnimationFrame(frame); const raw = Math.min(.25, (ms - last) / 1000 || 0); last = ms; const dt = Math.min(.05, raw);
  if (!paused) { const n = Number(q.get('speed')) || 1; for (let i = 0; i < n; i++) { P.apply(clock, save.data.calm); step(dt); } audio.dread(world.S.dread); } P.apply(clock, save.data.calm); if (mode === 'play') overlay(); world.render(clock, paused ? 0 : raw);
}

(async () => {
  try {
    world = await createWorld(canvas, k => { $('#begin').textContent = k < 1 ? `Loading ${Math.round(k * 100)}%` : 'Loading'; }); P = createPlayer(world, audio); P.plan(); haunt = createHaunt({ world, player: P, audio, save }); haunt.build(); world.onExtra = () => haunt.build(); story = createStory({ world, player: P, audio, ui, save, haunt, onEnd: ended, onLost: lost }); apply(); showTitle(); await world.warm(); $('#begin').disabled = false; document.body.classList.add('ready'); requestAnimationFrame(frame); world.rest().catch(e => console.warn(e));
    if (q.has('test')) window.__game = { world, haunt, player: P, story, audio, save, ui, play, THREE, step, get mode() { return mode; }, get paused() { return paused; } };
  } catch (e) { console.error(e); $('#begin').textContent = 'This device cannot show the game'; }
})();
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
if ('sw' in document.documentElement.dataset && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => { const t = setInterval(() => { if (world?.S.ready2) { clearInterval(t); r.active.postMessage('keep'); } }, 2000); }).catch(() => {});
