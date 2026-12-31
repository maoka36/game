// One full-screen pixel stage for the opening scenes and the forge bench. A low-resolution canvas,
// a dialogue box with a face, a row of numbers and a row of buttons. Landscape puts the text aside.
import { sfx } from '../../docs/collab/gemini/audio/sfx.js';
import { INK, particles, rect } from './pixels.js';
import { dialogue } from './dialogue.js';
import { snd } from './sound.js';
import { facePicture } from './people.js';

const HAND = ['...11.......', '..1221......', '..1221......', '..1221......', '..1221111...', '..1221221211', '.112212212221', '12122222222221', '122222222222 1', '.12222222222 1', '..1222222221', '...12222221.', '...12222221.', '...11111111.'].map(r => r.replace(/ /g, '2'));

export function createStage({ label, steps = null, exit = null, skip = null, room: need = [178, 256], cover = 0, glass = false, parent = document.getElementById('world-app') }) {
  const el = document.createElement('section');
  el.className = glass ? 'fb glass' : steps ? 'fb at-bench' : 'fb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', label);
  el.innerHTML = `<canvas class="fb-cv" aria-label="${label}"></canvas>
    <div class="fb-side">
      <div class="fb-top"><ol class="fb-steps">${(steps || []).map(s => `<li>${s}</li>`).join('')}</ol>
        <div class="fb-tools">${skip ? '<button type="button" class="fb-skip">跳过</button>' : ''}<button type="button" class="fb-snd" aria-label="声音开关"></button>${exit ? '<button type="button" class="fb-exit">先放下</button>' : ''}</div></div>
      <div class="fb-talk"><canvas class="fb-face" width="64" height="64" aria-hidden="true"></canvas><div class="fb-paper"><b class="fb-who"></b><p class="px-big" aria-live="polite"></p><i class="fb-next" hidden></i></div></div>
      <div class="fb-gap"></div>
      <div class="fb-bar"><div class="fb-need"></div><div class="fb-acts"></div></div>
    </div><div class="fb-card" hidden><b class="px-big"></b><span class="px-big"></span></div>`;
  parent.append(el);
  const q = s => el.querySelector(s), cv = q('.fb-cv'), out = cv.getContext('2d'), low = document.createElement('canvas'), g = low.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ps = particles(), text = q('.fb-paper p');
  let said = null, shown = null, buttons = null, needs = '', shake = 0, raf = 0, last = 0, debt = 0, typed = 0, line = '', cardTimer = 0;
  const speech = import.meta.env.HAS_VOICE_TRIAL ? dialogue(import.meta.env.VOICE_TRIAL) : null;
  const st = {
    get speaking() { return speech?.playing || false; },
    stopSpeech() { speech?.stop(); },
    el, g, ps, calm, W: 0, H: 0, tick: 0, k: 1, wide: false, free: { x0: 0, y0: 0, x1: 1, y1: 1 }, ptr: null, sx: 0, sy: 0,
    step: null, draw: null, down: null, move: null, up: null, resized: null, closed: false,
    kick(v) { shake = calm ? 0 : Math.max(shake, v); },
    // Who is speaking, in what mood. The same words never start typing twice.
    say(words, who = null, { next = false } = {}) {
      const id = (who?.name || '') + words; q('.fb-next').hidden = !next;
      if (who) { const f = JSON.stringify([who.id, who.face]); if (f !== shown) { shown = f; const c = q('.fb-face').getContext('2d'); if (who.picture) who.picture(c, 64); else facePicture(c, who.id, who.face, 64); } }
      if (st.closed || id === said) return;
      speech?.say(who?.id, words);
      if (speech) words = speech.subtitle(who?.id, words);
      said = id; line = words; typed = calm ? words.length : 0;
      el.classList.toggle('silent', !words); q('.fb-who').textContent = who?.name || ''; el.dataset.speaker = who?.id || '';
      text.innerHTML = [...words].map(c => `<span class="px-big">${c}</span>`).join(''); text.setAttribute('aria-label', words); if (calm) text.classList.add('all'); else text.classList.remove('all');
    },
    get typing() { return typed < line.length; },
    finishLine() { typed = line.length; text.classList.add('all'); },
    stepTo(i) { el.querySelectorAll('.fb-steps li').forEach((li, k) => { li.className = k === i ? 'on' : k < i ? 'past' : ''; }); },
    // A chapter card crosses the stage once and never blocks a finger.
    card(title, sub) { const c = q('.fb-card'); c.querySelector('b').textContent = title; c.querySelector('span').textContent = sub; c.hidden = true; void c.offsetWidth; c.hidden = false; clearTimeout(cardTimer); cardTimer = setTimeout(() => { c.hidden = true; }, calm ? 900 : 1250); },
    need(list) {
      const html = list ? list.map(w => `<div class="${w.now == null ? '' : w.ok ? 'ok' : ''}"><span>${w.name}</span><b class="px-big">${w.now ?? '·'}</b><small>${w.range || (w.sign > 0 ? '至少 ' : '不超 ') + w.goal}</small></div>`).join('') : '';
      if (html !== needs) { needs = html; q('.fb-need').innerHTML = html; }
    },
    acts(list) {
      const id = list.map(a => [a.id, a.text, a.off, a.kind].join()).join('|'); if (id === buttons) return; buttons = id;
      q('.fb-acts').replaceChildren(...list.map(a => {
        const b = document.createElement('button'); b.type = 'button'; b.className = `btn px-big ${a.kind || 'btn-wood'}`; b.id = a.id; b.textContent = a.text; b.disabled = !!a.off;
        b.onclick = () => { snd.wake(); a.run(); }; return b;
      }));
    },
    panel(node) { q('.fb-panel')?.remove(); el.classList.toggle('paneled', !!node); if (node) { node.classList.add('fb-panel'); q('.fb-bar').prepend(node); } measure(); },
    // The coach's finger, drawn over everything. Tip of the finger at (x, y).
    hand(x, y, pressed = false) { const o = pressed ? 1 : 0; x = Math.round(x) - 3; y = Math.round(y) + o; HAND.forEach((r, j) => [...r].forEach((c, i) => { if (c === '1' || c === '2') rect(g, x + i, y + j, 1, 1, c === '1' ? INK : i > 9 || j > 11 ? '#e9b98c' : '#ffe3c0'); })); if (pressed) for (const [a, b] of [[-5, -3], [9, -3], [2, -7]]) rect(g, x + a, y + b, 3, 2, '#fff0a8'); },
    // Dim everything but one round patch. Drawn as a coarse dither so it stays pixel art.
    spot(x, y, r, a = 0.5) { g.fillStyle = `rgba(20,8,18,${a})`; for (let j = 0; j < st.H; j += 2) { const d = j - y, w = Math.abs(d) < r ? Math.sqrt(r * r - d * d) : 0; if (w) { g.fillRect(0, j, Math.max(0, Math.round((x - w) / 2) * 2), 2); g.fillRect(Math.round((x + w) / 2) * 2, j, st.W, 2); } else g.fillRect(0, j, st.W, 2); } },
    close() { if (st.closed) return; st.closed = true; speech?.stop(); cancelAnimationFrame(raf); clearTimeout(cardTimer); watch.disconnect(); release.abort(); el.remove(); },
  };
  const mute = () => { q('.fb-snd').textContent = sfx.isMuted() ? '静音' : '有声'; };
  q('.fb-snd').onclick = () => { sfx.toggleMute(); mute(); snd.ding(); }; mute();
  if (exit) q('.fb-exit').onclick = exit;
  if (skip) q('.fb-skip').onclick = skip;

  function measure() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    const d = window.devicePixelRatio || 1, wide = w > h * 1.1;
    el.classList.toggle('wide', wide); el.classList.toggle('short', !wide && h < 620);
    // Text a little larger than the interface font, but still a whole number of device pixels per font pixel.
    el.style.setProperty('--fb-text', `${12 * Math.max(1, Math.round((d === 1 ? 14 : 18) * d / 12)) / d}px`);
    const box = el.getBoundingClientRect(), gap = q('.fb-gap').getBoundingClientRect(), side = q('.fb-side').getBoundingClientRect();
    const beside = side.width < w - 1, room = beside ? { x: side.right - box.left, y: 0, w: w - (side.right - box.left), h } : { x: 0, y: gap.top - box.top, w, h: gap.height };
    // A painted room always reaches both edges of the screen.
    const fit = Math.min(room.w * d / need[0], room.h * d / need[1]);
    // A 320px phone used to throw away almost half a pixel per device pixel.
    // Keep the authored sprites integral. Scale the whole playable surface once.
    const k = steps ? Math.max(.6 * d, Math.floor(fit * 8) / 8) :
      Math.max(1, cover ? Math.ceil(w * d / cover) : 0, Math.floor(fit));
    const W = Math.ceil(w * d / k), H = Math.ceil(h * d / k), a = v => v * d / k;
    const cw = Math.ceil(W*k), ch = Math.ceil(H*k);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    cv.style.width = W * k / d + 'px'; cv.style.height = H * k / d + 'px';
    if (low.width !== W || low.height !== H) { low.width = W; low.height = H; }
    const free = { x0: Math.ceil(a(room.x)), y0: Math.ceil(a(room.y)), x1: Math.floor(a(room.x + room.w)), y1: Math.floor(a(room.y + room.h)) }, o = st.free;
    const same = st.W === W && st.H === H && ['x0', 'y0', 'x1', 'y1'].every(p => o[p] === free[p]);
    const paperTop = wide ? a(q('.fb-paper').getBoundingClientRect().top - box.top) : H;
    if (!same || st.k !== k) interrupt();
    Object.assign(st, { W, H, k, wide, free, paperTop }); if (!same) st.resized?.();
  }
  st.measure = measure;
  const watch = new ResizeObserver(measure); watch.observe(el); watch.observe(q('.fb-gap')); watch.observe(q('.fb-paper'));

  const pt = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * st.W / r.width, y: (e.clientY - r.top) * st.H / r.height }; };
  cv.onpointerdown = e => { if (st.ptr || e.button > 0) return; snd.wake(); const p = pt(e); try { cv.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ } st.ptr = { id: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y, at: performance.now(), far: 0 }; st.down?.(st.ptr); };
  cv.onpointermove = e => { const p = st.ptr; if (!p || p.id !== e.pointerId) return; const n = pt(e), px = p.x, py = p.y; p.x = n.x; p.y = n.y; p.far = Math.max(p.far, Math.hypot(n.x - p.x0, n.y - p.y0)); st.move?.(p, px, py); };
  const drop = e => { const p = st.ptr; if (!p || p.id !== e.pointerId) return; st.ptr = null; p.held = performance.now() - p.at; st.up?.(p, e.type === 'pointercancel'); };
  const release = new AbortController();
  function interrupt() {
    const p = st.ptr;
    if (!p || st.closed) return;
    st.ptr = null;
    st.up?.(p, true);
    if (cv.hasPointerCapture?.(p.id)) cv.releasePointerCapture(p.id);
  }
  for (const type of ['pagehide', 'blur', 'resize']) {
    window.addEventListener?.(type, interrupt, {signal:release.signal});
  }
  document.addEventListener?.('visibilitychange', () => {
    if (document.hidden) interrupt();
  }, {signal:release.signal});
  cv.onlostpointercapture = e => { if (e.pointerId === st.ptr?.id) interrupt(); };
  cv.onpointerup = drop; cv.onpointercancel = drop; cv.oncontextmenu = e => e.preventDefault();
  q('.fb-talk').onclick = () => { if (st.typing) st.finishLine(); else st.talkTap?.(); };

  // Sixty steps a second on every screen, as in the sketch.
  raf = requestAnimationFrame(function loop(now) {
    if (st.closed) return; raf = requestAnimationFrame(loop);
    if (document.hidden) { last = 0; return; }
    debt = Math.min(4, debt + (last ? now - last : 16.667) / 16.667); last = now; if (debt < 0.99) return;
    while (debt >= 0.99 && !st.closed) {
      debt -= 1; st.tick += 1; ps.step(); st.step?.(); shake = shake > 0.3 ? shake * 0.78 : 0;
      if (typed < line.length && st.tick % 2 === 0) { text.children[typed]?.classList.add('in'); typed += 1; }
    }
    if (st.closed || !st.W) return;
    st.sx = Math.round((Math.random() - 0.5) * shake); st.sy = Math.round((Math.random() - 0.5) * shake);
    g.imageSmoothingEnabled = false; if (glass) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, st.W, st.H); out.clearRect(0, 0, cv.width, cv.height); } g.setTransform(1, 0, 0, 1, st.sx, st.sy); st.draw?.(g); g.setTransform(1, 0, 0, 1, 0, 0);
    out.imageSmoothingEnabled = false; out.drawImage(low, 0, 0, cv.width, cv.height);
  });
  measure();
  return st;
}
