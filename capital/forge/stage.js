// One full-screen pixel stage for the opening scenes and the forge bench: a low-resolution
// canvas, one line of text, one row of buttons. Portrait stacks them, landscape puts text aside.
import { sfx } from '../../docs/collab/gemini/audio/sfx.js';
import { particles, rect } from './pixels.js';
import { snd } from './sound.js';
import { facePicture } from './people.js';
import './forge.css';

export function createStage({ label, onExit = null, exitText = '先放下', parent = document.getElementById('world-app') }) {
  const el = document.createElement('section');
  el.className = 'fb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', label);
  el.innerHTML = `<canvas class="fb-cv" aria-label="${label}"></canvas>
    <div class="fb-side"><div class="fb-top"><canvas class="fb-face" width="48" height="48" aria-hidden="true"></canvas>
      <p class="fb-say" aria-live="polite"><b class="fb-who"></b><span class="px-big"></span></p>
      <div class="fb-tools"><button type="button" class="fb-snd" aria-label="声音"></button>${onExit ? `<button type="button" class="fb-exit">${exitText}</button>` : ''}</div></div>
      <div class="fb-bar"><p class="fb-fact"></p><div class="fb-acts"></div></div></div>`;
  parent.append(el);
  const q = s => el.querySelector(s), cv = q('.fb-cv'), out = cv.getContext('2d'), low = document.createElement('canvas'), g = low.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ps = particles();
  const st = {
    el, g, ps, calm, W: 0, H: 0, tick: 0, k: 1, wide: false, free: { x0: 0, y0: 0, x1: 1, y1: 1 }, ptr: null,
    step: null, draw: null, down: null, move: null, up: null, resized: null, closed: false,
    kick(v) { shake = calm ? 0 : Math.max(shake, v); },
    // One prompt at a time. A repeated text does not re-announce itself.
    say(text, who = '', face = null) {
      const id = who + text; if (id !== said) { said = id; q('.fb-who').textContent = who; q('.fb-who').hidden = !who; q('.fb-say span').textContent = text; el.classList.toggle('voiced', !!who); }
      if (face !== null) st.face(face); measure();
    },
    face(spec) {
      const key = spec ? JSON.stringify(spec) : ''; if (key === shown) return; shown = key;
      const c = q('.fb-face'), f = c.getContext('2d'); f.clearRect(0, 0, 48, 48); el.classList.toggle('faceless', !spec);
      if (spec) facePicture(f, spec.who, spec.face, 48);
    },
    fact(html) { if (html !== facts) { facts = html; q('.fb-fact').innerHTML = html; q('.fb-fact').hidden = !html; measure(); } },
    acts(list) {
      const id = list.map(a => [a.id, a.text, a.off, a.kind].join()).join('|'); if (id === buttons) return; buttons = id;
      q('.fb-acts').replaceChildren(...list.map(a => {
        const b = document.createElement('button'); b.type = 'button'; b.className = `btn ${a.kind || 'btn-wood'}`; b.id = a.id; b.textContent = a.text; b.disabled = !!a.off;
        b.onclick = () => { snd.wake(); a.run(); }; return b;
      }));
      measure();
    },
    panel(node) { q('.fb-panel')?.remove(); if (node) { node.classList.add('fb-panel'); q('.fb-bar').prepend(node); } measure(); },
    close() { if (st.closed) return; st.closed = true; cancelAnimationFrame(raf); watch.disconnect(); el.remove(); },
  };
  let said = '', shown = null, facts = '', buttons = null, shake = 0, raf = 0, last = 0, debt = 0;
  const mute = () => { q('.fb-snd').textContent = sfx.isMuted() ? '静' : '响'; q('.fb-snd').setAttribute('aria-pressed', !sfx.isMuted()); };
  q('.fb-snd').onclick = () => { sfx.toggleMute(); mute(); snd.ding(); }; mute();
  if (onExit) q('.fb-exit').onclick = onExit;

  function measure() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    const d = window.devicePixelRatio || 1, wide = w > h * 1.1; el.classList.toggle('wide', wide);
    const k = Math.max(1, Math.floor(Math.min(w * d / (wide ? 380 : 160), h * d / (wide ? 236 : 262)))), W = Math.ceil(w * d / k), H = Math.ceil(h * d / k);
    if (cv.width !== W * k || cv.height !== H * k) { cv.width = W * k; cv.height = H * k; cv.style.width = W * k / d + 'px'; cv.style.height = H * k / d + 'px'; }
    if (low.width !== W || low.height !== H) { low.width = W; low.height = H; }
    const box = el.getBoundingClientRect(), a = v => v * d / k, top = q('.fb-top').getBoundingClientRect(), bar = q('.fb-bar').getBoundingClientRect();
    const free = wide ? { x0: Math.ceil(a(top.right - box.left)), y0: 0, x1: W, y1: H } : { x0: 0, y0: Math.ceil(a(top.bottom - box.top)), x1: W, y1: Math.floor(a(bar.top - box.top)) };
    // The play area only shrinks inside one step, so a longer sentence cannot move the sword under a finger.
    const old = st.free, same = st.W === W && st.H === H && st.lock;
    Object.assign(st, { W, H, k, wide, free: same ? { x0: old.x0, x1: old.x1, y0: Math.max(old.y0, free.y0), y1: Math.min(old.y1, free.y1) } : free }); st.lock = true;
    const f = st.free; if (f.x0 !== old.x0 || f.y0 !== old.y0 || f.x1 !== old.x1 || f.y1 !== old.y1) st.resized?.();
  }
  st.relayout = () => { st.lock = false; measure(); };
  const watch = new ResizeObserver(() => { st.lock = false; measure(); }); watch.observe(el);

  const pt = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * st.W / r.width, y: (e.clientY - r.top) * st.H / r.height }; };
  cv.onpointerdown = e => { if (st.ptr) return; snd.wake(); const p = pt(e); try { cv.setPointerCapture(e.pointerId); } catch {} st.ptr = { id: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y, at: performance.now(), far: 0 }; st.down?.(st.ptr); };
  cv.onpointermove = e => { const p = st.ptr; if (!p || p.id !== e.pointerId) return; const n = pt(e), px = p.x, py = p.y; p.x = n.x; p.y = n.y; p.far = Math.max(p.far, Math.hypot(n.x - p.x0, n.y - p.y0)); st.move?.(p, px, py); };
  const drop = e => { const p = st.ptr; if (!p || p.id !== e.pointerId) return; st.ptr = null; p.held = performance.now() - p.at; st.up?.(p, e.type === 'pointercancel'); };
  cv.onpointerup = drop; cv.onpointercancel = drop; cv.oncontextmenu = e => e.preventDefault();

  raf = requestAnimationFrame(function loop(now) {
    if (st.closed) return; raf = requestAnimationFrame(loop);
    debt = Math.min(5, debt + (last ? now - last : 16) / 16.667); last = now; if (debt < 1) return;
    while (debt >= 1 && !st.closed) { debt -= 1; st.tick += 1; ps.step(); st.step?.(); shake = shake > 0.3 ? shake * 0.78 : 0; }
    if (st.closed || !st.W) return;
    const sx = Math.round((Math.random() - 0.5) * shake), sy = Math.round((Math.random() - 0.5) * shake);
    g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, sx, sy); st.draw?.(g); ps.draw(g); g.setTransform(1, 0, 0, 1, 0, 0);
    out.imageSmoothingEnabled = false; out.drawImage(low, 0, 0, cv.width, cv.height);
  });
  measure();
  return st;
}
export { rect };
