// Words and marks on top of the picture: the phone's notifications, captions, hints and the lock ring.
const $ = s => document.querySelector(s);
const show = (el, on) => { if (el.hidden === !!on) el.hidden = !on; };

export function createUI() {
  let clock = 0, noteEnd = 0, capEnd = 0, next = [], hintText = null; const note = $('#note'), cap = $('#caption'), hint = $('#hint'), ring = $('#ring'), fill = ring.querySelector('.fill'), mark = $('#mark'), edge = $('#edge'), choice = $('#choice');
  const put = (el, x, y) => { el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; };
  const ui = {
    text(line, hold = 6, photo = null) { note.querySelector('span').textContent = line; note.querySelector('canvas')?.remove(); if (photo) note.querySelector('p').append(photo); note.classList.add('on'); noteEnd = clock + Math.max(hold, 2.8 + line.length * .07); },
    // Captions wait their turn, but only for a moment.
    caption(line, s = 3) { if (clock < capEnd - .8 && cap.textContent !== line) next = [[line, s]]; else ui.capNow(line, s); },
    capNow(line, s) { cap.textContent = line; cap.classList.add('on'); capEnd = clock + Math.max(s, 1.2 + line.length * .055); },
    captionOff() { next = []; capEnd = clock; cap.classList.remove('on'); },
    hint(line) { hintText = line; }, get forced() { return hintText; },
    showHint(line) { if (line) hint.textContent = line; hint.classList.toggle('on', !!line); },
    ring(p) { show(ring, p); if (p) { put(ring, p.x, p.y); fill.style.strokeDasharray = `${p.k * 100} 100`; ring.classList.toggle('call', p.k < .01 && p.call); } },
    mark(p) { show(mark, p); if (p) { put(mark, p.x, p.y); const s = mark.lastElementChild; if (s.textContent !== p.name) s.textContent = p.name; } },
    edge(side, name) { show(edge, side); if (side) { edge.className = side < 0 ? 'left' : 'right'; edge.querySelector('span').textContent = name; } },
    choice(on, k = 0) { show(choice, on); if (on) { const a = $('#c-lock'), b = $('#c-open'); a.style.setProperty('--p', Math.max(0, k)); b.style.setProperty('--p', Math.max(0, -k)); a.classList.toggle('on', k > .02); b.classList.toggle('on', k < -.02); } },
    pulse(p = 18) { try { navigator.vibrate?.(p); } catch {} },
    call(on, soft) { const c = $('#call'); c.className = soft ? 'soft' : ''; show(c, on); },
    clear() { ui.captionOff(); noteEnd = 0; note.classList.remove('on'); hintText = null; ui.showHint(null); ui.ring(null); ui.mark(null); ui.edge(0); ui.choice(false); ui.call(false); },
    step(dt) { clock += dt; if (clock > noteEnd) note.classList.remove('on'); if (clock > capEnd) { if (next.length) ui.capNow(...next.shift()); else { cap.classList.remove('on'); if (clock > capEnd + .35 && cap.textContent) cap.textContent = ''; } } },
  };
  return ui;
}
