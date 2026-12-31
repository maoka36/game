// The opening and the ending around the first sword. Played on the game's own street and shop paintings,
// graded to a rainy night, with the game's own people. Every beat moves on by itself or on a tap.
import { createStage } from './stage.js';
import { people, P, branArt, bodies, facePicture, figure } from './people.js';
import { snd } from './sound.js';
import { INK, clamp, ease, hash, lerp, rect } from './pixels.js';
import { MARK, SH, SW, swordCells, swordLook, swordUp } from './sword.js';
import { inkText } from '../pixel/pixel-text.js';
import { CANDIDATE_NAMES } from '../../docs/collab/gemini/data/lore.js';

const BRAN = face => ({ id: 'bran', name: '布兰', face }), FINN = face => ({ id: 'finn', name: '芬恩', face });
const calmFace = { brow: 'calm', eyes: 'calm', mouth: 'calm' }, FIRE = [88, 238];

/* ---------- paintings ---------- */
// Cool everything down, then give the light back near the lamps in dithered steps.
function grade(source, lights, sky) {
  const c = document.createElement('canvas'); c.width = source.width; c.height = source.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(source, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), D = im.data;
  for (let y = 0, i = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) {
    let r = D[i], G = D[i + 1], b = D[i + 2]; if (sky?.(x, y) && b > 150 && b > r + 25) { r = 30 + hash(x >> 2, y >> 2) * 8; G = 40; b = 78; } else {
      let w = 0; for (const [lx, ly, R, p = 1] of lights) { const d = Math.hypot(x - lx, y - ly) / R; if (d < 1) w = Math.max(w, (1 - d) * p); }
      w = Math.floor(w * 6 + ((x ^ y) & 1) * 0.5) / 6; if (r > 225 && G > 130 && b < 105) w = Math.max(w, 0.9);
      r *= 0.36 + w * 0.72; G *= 0.4 + w * 0.52; b *= 0.66 + w * 0.18; }
    D[i] = Math.min(255, r); D[i + 1] = Math.min(255, G); D[i + 2] = Math.min(255, b);
  }
  g.putImageData(im, 0, 0); return c;
}
const load = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
let paint = null;
export async function loadScenes({ shop, street }) {
  paint ||= (async () => {
    const [room, a, b] = await Promise.all([load(shop), ...street.map(load)]), wide = document.createElement('canvas'); wide.width = a.width + b.width; wide.height = a.height; const g = wide.getContext('2d'); g.drawImage(a, 0, 0); g.drawImage(b, a.width, 0);
    const win = (x, y) => x > 126 && x < 234 && y > 36 && y < 126;
    return { day: wide, room: { day: room, night: grade(room, [[FIRE[0], FIRE[1], 250, 1.05], [8, 214, 70, 0.8], [214, 330, 150, 0.45]], win) }, night: grade(wide, [[128, 610, 62, 1.1], [165, 735, 120, 0.8], [8, 560, 60, 1], [275, 575, 36, 0.8]], (x, y) => y < 545 || x > 380) };
  })();
  return paint;
}

/* ---------- a tiny director ---------- */
function director({ label, skip = null, exit = null, slow = 1 }) {
  const st = createStage({ label, skip, exit, room: [246, 290], cover: 448 }), jobs = [];
  st.el.classList.add('scene'); let tap = false;
  st.down = () => { tap = true; }; st.talkTap = () => { tap = true; };
  const D = {
    st, t: 0, cam: [0, 0], size: [448, 560], wipe: 0, wipeTo: 0, wipeColor: '#1a1018',
    each: null, paint: null, rain: 0,
    until(fn) { return new Promise(done => jobs.push([fn, done])); },
    wait(n) { let k = 0; return D.until(() => ++k >= n); },
    run(n, fn) { let k = 0; return D.until(() => { k += 1; fn(Math.min(1, k / n), k); return k >= n; }); },
    async say(text, who, stay = 42) { tap = false; let k = 0; st.say(text, who, { next: true }); await D.until(() => { if (st.typing) { if (tap) { st.finishLine(); tap = false; } return false; } if (tap) { st.stopSpeech(); return true; } return ++k > stay + text.length * 1.6 && !st.speaking; }); tap = false; },
    async cover(n = 16, color = '#1a1018') { D.wipeColor = color; await D.run(n, k => { D.wipe = k; }); },
    async reveal(n = 18) { await D.run(n, k => { D.wipe = 1 - k; }); },
    close() { st.close(); },
  };
  let held = 0; st.step = () => { if (slow > 1 && ++held % slow) return; D.t += 1; D.each?.(); for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i][0]()) { const [[, done]] = jobs.splice(i, 1); done(); } };
  // Camera: a point of the painting sits in the middle of whatever the interface leaves free.
  st.draw = g => {
    const f = st.free, [bw, bh] = D.size, fit = (at, room, all) => Math.round(all >= room ? clamp(at, room - all, 0) : (room - all) / 2), cx = fit((f.x0 + f.x1) / 2 - D.cam[0], st.W, bw), cy = fit((f.y0 + f.y1) / 2 - D.cam[1] + (st.wide ? 44 : 0), st.H, bh);
    rect(g, -9, -9, st.W + 18, st.H + 18, '#1a1018'); g.save(); g.translate(cx, cy); D.view = { x0: -cx, y0: -cy, x1: st.W - cx, y1: st.H - cy }; D.paint?.(g); g.restore();
    if (D.rain) drops(g, st, D);
    if (D.wipe > 0) { const n = 16; g.fillStyle = D.wipeColor; for (let j = 0; j * n < st.H; j++) for (let i = 0; i * n < st.W; i++) { const q = clamp(D.wipe * 2.2 - (i + j) * n / (st.W + st.H) * 1.2, 0, 1), z = Math.ceil(n * q); if (z) g.fillRect(i * n + ((n - z) >> 1), j * n + ((n - z) >> 1), z, z); } }
  };
  return D;
}
const drops = (g, st, D) => { for (let i = 0; i < 70 * D.rain; i++) { const s = 5 + (i % 4), x = ((hash(i, 1) * (st.W + 80) - D.t * 1.3 * (s / 5)) % (st.W + 80) + st.W + 80) % (st.W + 80) - 20, y = (hash(i, 2) * st.H + D.t * s) % (st.H + 20) - 10; g.fillStyle = i % 3 ? '#5b7197' : '#8fa8cc'; g.fillRect(Math.round(x), Math.round(y), 1, s); g.fillRect(Math.round(x) - 1, Math.round(y) + s, 1, s - 2); } };
const shadow = (g, x, y, r) => { g.fillStyle = 'rgba(16,6,16,.5)'; for (let i = -4; i <= 4; i++) { const w = Math.round(r * Math.sqrt(1 - (i / 4.6) ** 2)); g.fillRect(Math.round(x - w), Math.round(y + i - 1), w * 2, 1); } };

// One walking or standing person. Feet move with the ground actually covered.
function actor(who, x, y, dir = 'down', { flip = false, face = null, r = 22 } = {}) {
  const a = { who, x, y, dir, flip, face, r, phase: 0.25, beat: 0, walking: false, on: true, dy: 0,
    draw(g, t, calm) {
      if (!a.on) return; shadow(g, a.x, a.y, a.r); const base = who + '_' + a.dir, n = Math.floor(a.phase * 12) % 12, name = a.walking && P[base + n] ? base + n : P[base] ? base : who;
      figure.draw(g, name, a.x, a.y + a.dy, { flip: a.flip, face: a.face, t: t / 60, seed: who.length, walking: a.walking, calm });
    },
    async to(D, tx, ty, speed = 1.15) {
      const x0 = a.x, y0 = a.y, d = Math.hypot(tx - x0, (ty - y0) / 0.86), dx = tx - x0, dy = ty - y0; a.dir = Math.abs(dx) > Math.abs(dy) ? 'side' : dy < 0 ? 'up' : 'down'; if (a.dir === 'side') a.flip = (P[who + '_side']?.face || 1) * dx < 0; else a.flip = false;
      a.walking = true; let last = 0; await D.run(Math.max(1, Math.round(d / speed)), k => { a.x = lerp(x0, tx, k); a.y = lerp(y0, ty, k); a.phase += d * (k - last) / 64; last = k; if (Math.floor(a.phase * 2) !== a.beat) { a.beat = Math.floor(a.phase * 2); snd.step(0.18, D.size[0] === 448); } }); a.walking = false;
    } };
  return a;
}

/* ---------- things ---------- */
function crate(g, x, y, open = 0, small = false) {
  x = Math.round(x); y = Math.round(y); const w = small ? 30 : 44, h = small ? 20 : 26, l = x - (w >> 1), t = y - h;
  rect(g, l - 1, t - 1, w + 2, h + 2, INK); rect(g, l, t, w, h, '#8a5530'); for (let i = 0; i < 3; i++) { rect(g, l, t + Math.round(h * i / 3), w, 1, '#5a3420'); rect(g, l, t + Math.round(h * i / 3) + 1, w, 1, '#a86c40'); }
  for (const k of [l, l + w - 5]) { rect(g, k, t, 5, h, '#6d4027'); rect(g, k, t, 1, h, '#9c6444'); rect(g, k + 2, t + 3, 1, 1, '#d5dae0'); rect(g, k + 2, t + h - 4, 1, 1, '#d5dae0'); }
  if (small) return; rect(g, x - 5, t + 8, 10, 9, '#b8382f'); rect(g, x - 3, t + 10, 6, 1, '#ffe7ae'); rect(g, x - 1, t + 9, 2, 6, '#ffe7ae');
  if (open) { rect(g, l + 2, t - 1, w - 4, 4, '#2a1620'); rect(g, l + 4, t, w - 8, 2, '#ffcf6e'); }
  else { rect(g, l - 3, t - 5, w + 6, 6, INK); rect(g, l - 2, t - 4, w + 4, 4, '#a86c40'); rect(g, l - 2, t - 4, w + 4, 1, '#c98f5a'); }
}
function ingot(g, x, y, steel) {
  x = Math.round(x); y = Math.round(y); const [a, b, c] = steel ? ['#eaf6ff', '#8fb2cf', '#4d6d8e'] : ['#d9cfc6', '#9a8f8a', '#5f5560'];
  rect(g, x - 9, y - 4, 18, 9, INK); rect(g, x - 8, y - 3, 16, 7, b); rect(g, x - 7, y - 3, 14, 2, a); rect(g, x - 8, y + 2, 16, 2, c); rect(g, x - 2, y, 4, 1, c);
}
const flames = (g, t, big = 0) => { const [x, y] = FIRE; g.save(); g.beginPath(); [[71, 194], [107, 186], [107, 250], [72, 268]].forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.clip(); for (const [col, k, w] of [['#c8401c', 0.95, 6.3], ['#f0781f', 0.75, 7.4], ['#ffb23c', 0.52, 8.6], ['#ffe27a', 0.32, 9.7]]) { g.fillStyle = col; for (let i = 0; i < 34; i++) { const u = i / 33, e = Math.sin(Math.PI * u) ** 0.7, q = Math.floor(t / 5) / 11, n = 0.62 + 0.24 * Math.sin(i * 0.42 + q * w) + 0.16 * Math.sin(i * 0.93 - q * w * 1.7), h = Math.round((58 + big * 26) * k * e * n); g.fillRect(x - 16 + i, y + 29 - Math.round(u * 15) - h, 1, h); } } g.restore(); if (big) for (let r = 5; r > 0; r--) { g.fillStyle = `rgba(255,150,50,${0.07 * big})`; const R = r * 22; for (let v = -R; v <= R; v += 3) { const w = Math.round(Math.sqrt(R * R - v * v) / 3) * 3; g.fillRect(x - w, y + v, w * 2, 3); } } };
// The shop sign over the door. It hangs from one nail until Bran sees to it.
function sign(g, tilt) {
  const c = document.createElement('canvas'); c.width = 66; c.height = 22; const q = c.getContext('2d'); rect(q, 0, 0, 66, 22, INK); rect(q, 1, 1, 64, 20, '#9c6238'); rect(q, 1, 1, 64, 2, '#c98f5a'); rect(q, 1, 18, 64, 3, '#6d4027'); for (let i = 0; i < 9; i++) rect(q, 3 + hash(i, 8) * 50, 4 + i * 1.6, 8, 1, '#8a5530'); inkText(q, '七号铺', 33, 15, '#ffe7ae'); for (const x of [4, 60]) rect(q, x, 4, 2, 2, '#e4e9f2');
  g.save(); g.translate(114, 548); g.rotate(tilt); g.drawImage(c, -5, -5); g.restore();
}
const scene = () => paint;

/* ---------- opening ---------- */
// `crateOnly` stops once the crate is down and `slow` holds every step that many frames. Both are for looking at the movement.
export async function playOpening({ gender = 0, short = false, onDone, crateOnly = false, slow = 1 }) {
  const art = await scene(); let over = false; const finish = () => { if (over) return; over = true; D.close(); onDone(); };
  const D = director({ label: '雨夜的第一单', skip: () => finish(), slow }), { st } = D, calm = st.calm, hero = gender ? 'ella' : 'ryan';
  const bran = actor('bran', 258, 880, 'up', { r: 27 }); let knock = 0, light = 0, down = 0;
  D.rain = 1; st.el.dataset.rain = "on"; D.wipe = 1; st.say('');
  if (!short) {
    D.size = [704, 1152];
    D.cam = [160, 500];
    D.paint = g => {
      g.drawImage(art.night, 0, 0); sign(g, 0.16 + (calm ? 0 : Math.sin(D.t * 0.05) * 0.03));
      for (let i = 0; i < 10; i++) { const k = (D.t + i * 17) % 90; if (k < 8) { const x = 20 + hash(i, (D.t + i * 17) / 90 | 0) * 300, y = 730 + hash(i, 7 + ((D.t + i * 17) / 90 | 0)) * 220; rect(g, x - k / 2, y, k + 1, 1, '#9fb6d8'); } }
      if (light) { for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(255,170,80,${light * 0.09})`; g.fillRect(100 - i * 10, 700, 90 + i * 20, 30 + i * 22); } }
      for (let i = 0; i < 7; i++) { const k = (D.t * 0.4 + i * 26) % 180; g.fillStyle = `rgba(150,150,170,${0.28 * (1 - k / 180)})`; const r = Math.round(4 + k / 12); g.fillRect(Math.round(232 + Math.sin(k * 0.04 + i) * 6 + k * 0.12) - r, Math.round(372 - k) - r, r * 2, r * 2); }
      if (down < 1) haulBack(g, bran, down); else { bran.draw(g, D.t, calm); crate(g, bran.x + 41, bran.y + 4); }
      if (knock > 0) for (const [a, b] of [[-20, -8], [-25, 0], [-20, 8]]) rect(g, bran.x + a, bran.y - 62 + b, 6, 2, '#ffe7ae');
    };
    D.reveal(24); D.each = () => { D.cam[1] = lerp(D.cam[1], D.t < 40 ? 500 : Math.min(690, bran.y - 62), 0.05); };
    st.card('晨曦王都', '铁匠街七号 · 雨夜');
    await D.wait(16); await bran.to(D, 178, 742, 1.6); bran.dir = 'up'; await D.run(16, k => { down = Math.min(0.99, ease(k)); }); down = 1; snd.thud(); st.kick(2); await D.wait(10);
    for (let i = 0; i < 3; i++) { knock = 1; snd.knock(); st.kick(2); await D.wait(6); knock = 0; await D.wait(9); }
    D.run(14, k => { light = k; }); await D.wait(16); await D.cover(14); await D.wait(4);
  }
  // Inside. The fire is the only light. Rain stays outside.
  D.rain = 0; delete st.el.dataset.rain; D.t = 0; D.each = null; D.size = [448, 560]; D.cam = [208, 402];
  Object.assign(bran, { x: 212, y: 562, dir: 'up' }); let hold = null, step = [212, 556]; const smith = actor(hero, 166, 402, 'down'), finn = actor('finn', 120, 340, 'side', { flip: true, face: 'oh' }); let box = null, bars = [], big = 0, hop = 0;
  D.paint = g => {
    g.drawImage(art.room.night, 0, 0); flames(g, D.t, big); const wet = []; for (let i = 0; i < 5; i++) if (bran.y < 520 - i * 26) wet.push([212 + i * 9 + (i % 2) * 8, 524 - i * 26]); for (const [x, y] of wet) { rect(g, x, y, 7, 2, '#3c4a66'); rect(g, x + 1, y + 2, 4, 1, '#3c4a66'); }
    for (let i = 0; i < 26; i++) { const k = (D.t * 3.2 + i * 31) % 90, x = 130 + hash(i, 3) * 100, y = 40 + k; if (y < 62 + (232 - x) * 0.35 + 42 && y > 40 + (232 - x) * 0.36) rect(g, x, y, 1, 4, '#6f86ad'); }
    const all = [smith, finn, bran].sort((a, b) => a.y - b.y); for (const a of all) if (a === bran && hold) haul(g, bran, hold); else { a.draw(g, D.t, calm); if (a === bran && step) crate(g, ...step); }
    if (bran.y < 470 && D.t % 3) for (let i = 0; i < 4; i++) { const k = (D.t + i * 13) % 40; if (k < 22) rect(g, bran.x - 18 + i * 12, bran.y - 34 + k * 1.5, 1, 3, '#8fa8cc'); }
    if (box) { crate(g, box.x, box.y, box.open); if (box.lid) { g.save(); g.translate(box.x + box.lid * 34, box.y - 28 - Math.sin(box.lid * 3.14) * 34 + box.lid * 26); g.rotate(box.lid * 2.6); rect(g, -25, -3, 50, 6, INK); rect(g, -24, -2, 48, 4, '#a86c40'); g.restore(); } }
    for (const b of bars) if (b.on) ingot(g, b.x, b.y + (b.fly ? 0 : Math.round(Math.sin(D.t * 0.08 + b.i) * 1.5)), b.steel);
    st.ps.each(p => rect(g, p.x, p.y, p.s, p.s, p.c));
    if (hop) { rect(g, finn.x - 1, finn.y - 112, 3, 9, '#ffe08a'); rect(g, finn.x - 1, finn.y - 101, 3, 3, '#ffe08a'); }
  };
  // The door opens and he looks in first. Only then does he turn for the crate and back in with it.
  if (crateOnly) D.cam = [228, 470]; else if (st.wide) { D.size = [448, 640]; D.cam[1] = 550; D.each = () => { D.cam[1] += ((bran.dir === 'up' ? 550 : Math.max(402, bran.y - 62)) - D.cam[1]) * 0.08; }; } D.reveal(14); snd.door(); await bran.to(D, 212, 544, 0.8); await D.wait(8); hop = 1; await D.say('还亮着灯！', BRAN({ brow: 'up', eyes: 'calm', mouth: 'open' }), 18); hop = 0; st.say('');
  bran.dir = 'side'; bran.flip = false; await D.wait(6); bran.dir = 'down'; await D.wait(5);
  bran.face = { brow: 'grit', eyes: 'down', mouth: 'grit' }; hold = { bend: 0, grip: 0, box: step }; step = null; await D.run(16, k => { hold.bend = ease(k); hold.grip = ease(k); }); hold.box = null; snd.snug(); await D.wait(5);
  await D.run(24, k => { hold.bend = 1 - ease(k); }); bran.face = { brow: 'grit', eyes: 'calm', mouth: 'grit' }; await D.wait(4);
  bran.walking = true; await D.run(84, k => { const y = lerp(544, 432, k); bran.phase -= Math.abs(y - bran.y) / 50; bran.y = y; bran.x = lerp(212, 230, k); const b = Math.floor(bran.phase * 2); if (b !== bran.beat) { bran.beat = b; snd.step(0.22, true); } }); bran.walking = false; bran.face = { brow: 'grit', eyes: 'down', mouth: 'grit' }; await D.wait(6);
  // Knees, crate on the boards, a beat with both hands still on it, then the hands, then he stands.
  await D.run(30, k => { hold.bend = k * k * (2.2 - 1.2 * k); }); hold.bend = 1; hold.box = [230, 444]; snd.thud(); st.kick(5); st.ps.burst(210, 444, 12, ['#8a7468', '#b59c86', '#5d4a48'], 2.0); st.ps.burst(250, 444, 12, ['#8a7468', '#b59c86', '#5d4a48'], 2.0); finn.dir = 'down'; hop = 1; await D.wait(14);
  await D.run(12, k => { hold.grip = 1 - ease(k); }); await D.wait(3); bran.face = calmFace; await D.run(22, k => { hold.bend = 1 - ease(k); }); hop = 0; hold = null; box = { x: 230, y: 444, open: 0, lid: 0 }; await D.wait(6);
  if (crateOnly) { await D.wait(50); finish(); return; }
  await bran.to(D, 282, 422, 1.3); bran.dir = 'down'; await D.wait(6);
  await D.say('掌柜的，给我打把双手重剑。明早我得押麦车。', BRAN(calmFace));
  bran.face = { brow: 'knit', eyes: 'calm', mouth: 'press' }; await D.say('碰上石甲兽，第一剑得劈得开，第二剑得抬得起来。', BRAN(bran.face));
  const materials = D.say('料我带来了。', BRAN({ brow: 'up', eyes: 'calm', mouth: 'corner' }), 0); bran.face = { brow: 'up', eyes: 'down', mouth: 'corner' }; snd.latch(); D.run(26, k => { box.lid = k; }).then(() => { box.lid = 0; }); box.open = 1; smith.dir = 'side'; smith.flip = P[hero + '_side'].face < 0;
  for (let i = 0; i < 10; i++) { const b = { i, steel: i > 3, on: true, x: 230, y: 418 }, col = i < 4 ? i : (i - 4) % 6, tx = i < 4 ? 184 + col * 20 : 164 + col * 20, ty = i < 4 ? 402 : 384; bars.push(b); if (i % 2 === 0) snd.ding(); D.run(20, k => { const e = ease(k); b.x = lerp(230, tx, e); b.y = lerp(418, ty, e) - Math.sin(e * 3.14) * 18; }); await D.wait(4); }
  finn.to(D, 132, 344, 1.4).then(() => { finn.dir = 'down'; finn.face = 'grin'; }); await D.wait(18);
  // The crate may finish opening before Bran finishes speaking.
  await materials;
  await D.say('四块轻铁，六块精钢！掌柜的，我拉风箱，开炉吧！', FINN('grin'), 44);
  bars.forEach((b, i) => D.wait(1 + i * 4).then(() => { b.fly = true; const x = b.x, y = b.y; return D.run(20, k => { b.x = lerp(x, FIRE[0], k); b.y = lerp(y, FIRE[1] + 10, k) - Math.sin(k * 3.14) * 46; }); }).then(() => { b.on = false; big = Math.min(1, big + 0.12); snd.fire(); st.ps.burst(FIRE[0], FIRE[1], 8); }));
  await D.wait(66); await D.cover(14, '#f58a26'); finish();
}

/* ---------- Bran and his sword ---------- */
const ARM = [['#1a0c14', 5], ['#7d4a2c', 4], ['#9c6038', 2]];
function limb(g, x0, y0, x1, y1, cols) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (const [c, r] of cols) { g.fillStyle = c; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); if (r > 2) { g.fillRect(Math.round(x) - r, Math.round(y) - r + 1, r * 2, r * 2 - 2); g.fillRect(Math.round(x) - r + 1, Math.round(y) - r, r * 2 - 2, r * 2); } else g.fillRect(Math.round(x) - 2, Math.round(y) - 3, r, r); } } }
// Two bones from shoulder to grip. The elbow goes wherever the length allows.
function reach(g, sx, sy, hx, hy, bend) {
  const A = 19, B = 20, d = clamp(Math.hypot(hx - sx, hy - sy), 4, A + B - 1), a = Math.atan2(hy - sy, hx - sx) + bend * Math.acos(clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1)), ex = sx + Math.cos(a) * A, ey = sy + Math.sin(a) * A;
  limb(g, sx, sy, ex, ey, ARM); limb(g, ex, ey, hx, hy, ARM); const u = 0.62, bx = lerp(ex, hx, u), by = lerp(ey, hy, u); limb(g, bx, by, lerp(ex, hx, 0.8), lerp(ey, hy, 0.8), [[INK, 5], ['#5d6d88', 4], ['#c3ccd6', 2]]);
}
// Bran with the crate, seen from the front. `bend` lowers him from the knees and the back, `grip` keeps both hands on the wood.
// The far arm goes round behind the crate. The near palm carries the lower edge.
function haul(g, b, { bend, grip, box }) {
  const x = Math.round(b.x), y = Math.round(b.y), n = ((Math.floor(b.phase * 12) % 12) + 12) % 12, bob = b.walking ? Math.round(Math.abs(Math.sin(b.phase * 6.28)) * 1.4) : 0, dl = Math.round(14 * bend), dt = Math.round(17 * bend), D = dl + dt, w = P['bran_down' + n], f = P.bran_down, body = bodies['bran_down-rl'], whole = figure.cell('bran_down', b.face);
  shadow(g, x, y, 28); g.imageSmoothingEnabled = false;
  const cut = (img, m, y0, y1, d0, d1, l = -40, r = 40) => { const a = Math.max(m.x, m.x + m.ax + l), e = Math.min(m.x + m.w, m.x + m.ax + r); g.drawImage(img, a, m.y + m.ay + y0, e - a, y1 - y0, x + a - m.x - m.ax, y + d0, e - a, d1 - d0); };
  if (b.walking) cut(people, w, -34, Math.min(4, w.h - w.ay), -34 + dl, Math.min(4, w.h - w.ay), -21, 21); else { cut(branArt, body, -12, 1, -12, 1); cut(branArt, body, -34, -12, -34 + dl, -12); }
  cut(branArt, body, -62, -32, -62 + D - bob, -32 + dl); cut(branArt, body, -body.ay, -62, -body.ay + D - bob, -62 + D - bob);
  g.drawImage(whole.c, f.ax - 14, 0, 30, 40, x - 14, y - f.ay + D - bob + Math.round(bend * 3), 30, 40);
  const cx = box ? box[0] : x, cy = box ? box[1] : y - 33 - bob + Math.round(45 * bend), sy = y - 70 + D - bob, far = [lerp(x - 25, cx - 17, grip), lerp(y - 42 + D * 0.9, cy - 14, grip)], near = [lerp(x + 24, cx + 17, grip), lerp(y - 42 + D * 0.9, cy - 1, grip)], elbow = [x + 29 + 4 * grip, lerp((sy + near[1]) / 2, sy + 19, grip)];
  const plates = () => { for (const [px, pw] of [[0, 14], [43, 15]]) g.drawImage(branArt, body.x + px, body.y + 31, pw, 19, x - body.ax + px, y - body.ay + D - bob + 31, pw, 19); };
  reach(g, x - 19, sy, ...far, 0.7); fist(g, ...far); limb(g, x + 17, sy, ...elbow, ARM); limb(g, ...elbow, ...near, ARM); { const m = [0.4, 0.62].map(k => [lerp(elbow[0], near[0], k), lerp(elbow[1], near[1], k)]); limb(g, ...m[0], ...m[1], [[INK, 5], ['#5d6d88', 4], ['#c3ccd6', 2]]); } plates(); fist(g, ...near); crate(g, cx, cy);
  // Fingers of the near hand, curled up over the lower edge towards us.
  if (grip > 0.6) { const [hx, hy] = near.map(Math.round); rect(g, hx - 9, hy - 5, 16, 9, INK); rect(g, hx - 8, hy - 4, 14, 7, '#e9b189'); rect(g, hx - 8, hy - 4, 14, 2, '#ffd9b0'); for (const k of [-5, -1, 3]) rect(g, hx + k, hy - 4, 1, 5, '#b87858'); } else if (grip < 0.35) { fist(g, ...near); fist(g, ...far); }
}
// The same load from behind: his back hides the crate, only its ends and his elbows show. `down` puts it beside him.
function haulBack(g, b, down) {
  const x = Math.round(b.x), y = Math.round(b.y), n = Math.floor(b.phase * 12) % 12, w = P[b.walking ? 'bran_up' + n : 'bran_up'], u = P.bran_up, bob = b.walking ? Math.round(Math.abs(Math.sin(b.phase * 6.28)) * 1.4) : Math.round(Math.sin(down * 3.14) * 9), cx = x + lerp(0, 41, down), cy = y + lerp(-34, 4, down * down), side = down > 0.45, r = down < 0.9 ? 21 : 40, l = Math.max(0, w.ax - r), m = Math.min(w.w, w.ax + r) - l;
  shadow(g, x, y, 28); const bow = (k, hx, hy) => { const ex = x + k * 29, ey = y - 49 + bob; limb(g, x + k * 20, y - 65 + bob, ex, ey, ARM); limb(g, ex, ey, hx, hy, ARM); };
  if (!side) { bow(-1, x - 15, y - 36 + bob); bow(1, x + 15, y - 36 + bob); crate(g, cx, cy); } g.drawImage(people, w.x + l, w.y + w.ay - 34, m, w.h - w.ay + 34, x - w.ax + l, y - 34, m, w.h - w.ay + 34);
  g.drawImage(people, u.x, u.y, u.w, u.ay - 60, x - u.ax, y - u.ay + bob, u.w, u.ay - 60); g.drawImage(people, u.x + u.ax - 21, u.y + u.ay - 60, 42, 30, x - 21, y - 60 + bob, 42, 30 - Math.max(0, bob - 2));
  if (side) { crate(g, cx, cy); reach(g, x + 21, y - 64 + bob, lerp(x + 24, cx - 14, down), Math.min(y - 30, cy - 26), -0.6); limb(g, x - 21, y - 64 + bob, x - 26, y - 46 + bob, ARM); }
  for (const px of [u.ax - 27, u.ax + 14]) g.drawImage(people, u.x + px, u.y + u.ay - 82, 13, 18, x - u.ax + px, y - 82 + bob, 13, 18);
}
const fist = (g, x, y) => { x = Math.round(x); y = Math.round(y); rect(g, x - 5, y - 4, 10, 9, INK); rect(g, x - 4, y - 5, 8, 11, INK); rect(g, x - 4, y - 4, 8, 9, '#e9b189'); rect(g, x - 4, y - 4, 8, 3, '#ffd9b0'); for (const k of [-2, 1]) rect(g, x - 3, y + k, 6, 1, '#b87858'); };
function branArmed(g, x, y, sword, { ang, gx, gy, face, behind = false, mark = false }, bob = 0) {
  const f = P.bran_down, b = bodies['bran_down-rl'], whole = figure.cell('bran_down', face), HY = 113, HX = 20, s = Math.sin(ang), c = Math.cos(ang), at = k => [x + gx - s * k, y + gy + bob + c * k];
  const blade = () => { g.save(); g.translate(Math.round(x + gx), Math.round(y + gy + bob)); g.rotate(ang); g.imageSmoothingEnabled = false; g.drawImage(sword, -HX, -HY); g.restore(); };
  shadow(g, x, y, 28); if (behind) blade();
  g.drawImage(branArt, b.x, b.y, b.w, b.h, x - b.ax, y - b.ay + bob, b.w, b.h);
  // The face comes from the normal figure, so every expression works here too.
  const hx = f.ax - 14, hw = 30; g.drawImage(whole.c, hx, 0, hw, 40, x - f.ax + hx, y - f.ay + bob, hw, 40);
  if (!behind) blade(); const lo = at(9), hi = at(-9), L = [x - 19, y - 70 + bob], Rr = [x + 15, y - 70 + bob];
  reach(g, ...L, ...lo, 0.9); reach(g, ...Rr, ...hi, -0.9);
  // The sprite's own shoulder plates go back over the arms.
  for (const [px, w] of [[0, 14], [43, 15]]) g.drawImage(branArt, b.x + px, b.y + 31, w, 19, x - b.ax + px, y - b.ay + bob + 31, w, 19);
  fist(g, ...lo); fist(g, ...hi);
}
function shell(g, x, y, broke, hit, clean) {
  rect(g, x - 17, y - 24, 34, 25, INK); rect(g, x - 16, y - 23, 32, 23, '#74452e'); rect(g, x - 16, y - 23, 32, 3, '#a56d49'); for (let i = 0; i < 4; i++) rect(g, x - 14 + i * 8, y - 18, 1, 17, '#4c2a20');
  for (const s of [-1, 1]) { const k = clean ? broke : broke * (s > 0 ? 1 : 0.15), ox = s * k * 24, oy = k * k * 26 - Math.sin(k * 3.14) * 12; g.save(); g.translate(Math.round(x + ox), Math.round(y - 24 + oy)); g.rotate(s * k * 0.9);
    for (let j = 0; j < 27; j++) { const w = Math.round(Math.sqrt(1 - ((27 - j) / 28) ** 2) * 24); for (let i = 0; i < w; i++) { const X = s > 0 ? i : -i - 1, e = i > w - 2 || j < 1 || j > 25, plate = (j + (i >> 1)) % 9 === 0; g.fillStyle = e ? INK : broke && i < 2 ? '#d8cfc2' : plate ? '#4a4650' : hash(X, j) > 0.86 ? '#a39c98' : i + 26 - j < 16 && s < 0 ? '#938c8c' : s < 0 ? '#7c7680' : '#635e6b'; g.fillRect(X, j - 27, 1, 1); } } g.restore(); }
  if (hit && !broke) for (let j = 0; j < 12; j++) rect(g, x - 1 + Math.round(Math.sin(j * 1.9) * 2), y - 50 + j, 2, 1, '#1a0c14');
}
const smear = (g, x, y, from, to, r, a) => { g.fillStyle = `rgba(255,244,214,${a})`; for (let i = 0; i <= 60; i++) { const q = lerp(from, to, i / 60), w = i / 60; for (let R = r - 22 * w; R <= r; R += 2) g.fillRect(Math.round(x + Math.sin(q) * R), Math.round(y - Math.cos(q) * R), 3, 3); } };

// What Bran says comes from what his hands just felt.
export function branVerdict(item, wishes) {
  const L = item.look, sharp = wishes[0].ok, tough = wishes[1].ok, burr = L.th.some(v => v > L.lim), bent = L.off.filter(Boolean).length;
  const special = L.boil ? '剑身有一声不对劲。押完这趟，你再给我看看。' : L.folds && !L.cracks.length ? '这道折纹，是裂过又救回来的吧？它比我命硬。' : L.cracks.length ? '这儿留着道裂口。我悠着使，你也记着点。' : bent ? '柄有点歪。挺好，丢了我也认得出来。' : !L.spots.length ? '剑面干干净净，一个黑点都没有。' : '这几个黑点我认得，是我那块精钢。';
  return { first: sharp ? '一剑就开！好利的刃！' : burr ? '刃卷了一段，好在分量够，砸开了。' : '刃钝了些，靠分量也压开了。', second: tough ? '第二剑也收得住，手不麻。' : '第二剑抬得起来，就是震手。', grip: item.handle === 'leather' ? '缠了皮，湿手也攥得牢。' : '木柄趁手。下雨我自己裹条布。', special, sharp, tough };
}

/* ---------- trial, mark, sign, slip ---------- */
export async function playEnding({ guildEnding = false, item, wishes, smith, from = 'trial', onMark, onPay, onDone }) {
  const art = await scene(); let over = false, D; const said = branVerdict(item, wishes);
  const finish = () => { if (over) return; over = true; D.close(); onDone(); };
  if (from === 'trial') await new Promise(next => {
    let gone = false; const go = () => { if (gone) return; gone = true; D.close(); next(); };
    D = director({ label: '布兰试剑', skip: go }); (async () => {
      const { st } = D, sword = swordUp(swordLook(item), item.handle, { mark: false, half: true }), finn = actor('finn', 132, 356, 'down', { face: 'grin' }), hero = actor(smith.gender ? 'ella' : 'ryan', 158, 396, 'side', { flip: false });
      hero.flip = P[hero.who + '_side'].face < 0; const B = { x: 214, y: 452, ang: 0.5, gx: 6, gy: -50, face: { brow: 'up', eyes: 'down', mouth: 'corner' }, behind: false }; let broke = 0, hit = false, arc = null, bob = 0;
      D.cam = [226, 408]; D.wipe = 1; st.say('');
      D.paint = g => {
        g.drawImage(art.room.night, 0, 0); flames(g, D.t); finn.draw(g, D.t, st.calm); hero.draw(g, D.t, st.calm); shadow(g, 312, 456, 28); shell(g, 312, 456, broke, hit, said.sharp);
        if (arc) smear(g, B.x + B.gx, B.y + B.gy, arc[0], arc[1], 94, arc[2]); branArmed(g, B.x, B.y, sword, B, bob); st.ps.each(p => rect(g, p.x, p.y, p.s, p.s, p.c));
      };
      D.each = () => { bob = st.calm ? 0 : Math.sin(D.t * 0.05) > 0.3 ? 1 : 0; if (arc) { arc[2] -= 0.09; if (arc[2] <= 0) arc = null; } };
      const pose = (n, to, k = ease) => { const a = { ...B }; return D.run(n, q => { for (const key of ['ang', 'gx', 'gy']) B[key] = lerp(a[key], to[key], k(q)); }); };
      await D.reveal(16); await D.say('沉，稳。两只手正好放得开。', BRAN(B.face), 40); st.say('让开点。', BRAN({ brow: 'grit', eyes: 'calm', mouth: 'press' })); B.face = { brow: 'grit', eyes: 'right', mouth: 'grit' }; B.behind = true;
      await pose(26, { ang: -0.95, gx: -8, gy: -66 }); await D.wait(14); snd.swing(true); B.behind = false; await pose(7, { ang: 1.35, gx: 14, gy: -56 }, q => q * q); arc = [-0.6, 1.35, 0.8];
      hit = true; snd.clang(true, 0.2); st.kick(9); st.ps.burst(312, 408, 40, ['#d8cfc2', '#938c8c', '#ffe08a', '#ffffff'], 3); await D.wait(said.sharp ? 5 : 16); snd.break(); st.kick(5); D.run(20, k => { broke = k; }); hero.face = 'smile'; await D.wait(26);
      B.face = said.sharp ? 'grin' : { brow: 'up', eyes: 'down', mouth: 'press' }; await D.say(said.first, BRAN(B.face), 40);
      B.face = { brow: 'grit', eyes: 'calm', mouth: 'grit' }; st.say('再来！', BRAN(B.face)); await pose(16, { ang: 2.0, gx: 12, gy: -44 }); snd.swing(false); await pose(9, { ang: 0.75, gx: 12, gy: -58 }, q => q * (2 - q)); arc = [2.0, 0.75, 0.6]; if (!said.tough) await D.run(26, (k, n) => { B.gx = 12 + (n % 4 < 2 ? 1 : -1) * (1 - k) * 2; }); else await D.wait(26);
      B.face = { brow: 'up', eyes: 'down', mouth: 'corner' }; await pose(18, { ang: 0.5, gx: 6, gy: -50 }); await D.say(said.second + said.grip, BRAN(B.face)); await D.say(said.special, BRAN(B.face)); go();
    })();
  });
  if (from !== 'epilogue') { await stampMark({ item, smith, onMark }); await onPay(); }
  if (guildEnding) { onDone(); return; }
  D = director({ label: '招牌与退货单', skip: finish }); D.size = [704, 1152]; const { st } = D;
  // Dawn. The rain has gone, and so has one of the two things that were crooked.
  const bran = actor('bran', 178, 738, 'up', { r: 27 }); let tilt = 0.19, hammer = 0; D.cam = [160, 650]; D.wipe = 1; st.say('');
  const sword = swordUp(swordLook(item), item.handle, { half: true });
  D.paint = g => { g.drawImage(art.day, 0, 0); sign(g, tilt); if (bran.dir === 'up') { shadow(g, bran.x, bran.y, 27); } bran.draw(g, D.t, st.calm); if (bran.dir !== 'up' || !hammer) { g.save(); g.translate(Math.round(bran.x + (bran.dir === 'up' ? 6 : 2)), Math.round(bran.y - 62)); g.rotate(-0.62); g.drawImage(sword, -20, -86); g.restore(); if (bran.dir === 'side') bran.draw(g, D.t, st.calm); } if (hammer) { const k = hammer; rect(g, bran.x - 5 + 1, bran.y - 124 - k, 4, 22, INK); rect(g, bran.x - 3, bran.y - 124 - k, 2, 20, '#9a6238'); rect(g, bran.x - 10, bran.y - 132 - k, 15, 9, INK); rect(g, bran.x - 9, bran.y - 131 - k, 13, 7, '#77808f'); rect(g, bran.x - 9, bran.y - 131 - k, 13, 2, '#c3ccd6'); } st.ps.each(p => rect(g, p.x, p.y, p.s, p.s, p.c)); };
  st.card('天亮了', '雨停了'); await D.reveal(18); await D.wait(30); await D.say('你这招牌，跟我那柄一样，歪的。', BRAN({ brow: 'up', eyes: 'up', mouth: 'corner' }), 36);
  await bran.to(D, 170, 716, 1.2); bran.dir = 'up'; for (let i = 0; i < 3; i++) { await D.run(12, k => { hammer = 1 + k * 12; }); await D.run(4, k => { hammer = 1 + (1 - k) * 12; }); const a = tilt, b = [0.1, 0.035, 0][i]; snd.nail(); st.kick(2); st.ps.burst(174, 556, 9); D.run(6, k => { tilt = lerp(a, b, k); }); await D.wait(9); } hammer = 0;
  await D.say('正了。七号铺，我记住了。', BRAN('grin'), 40); st.say(''); bran.to(D, 420, 800, 1.7); await D.wait(70); await D.cover(16);
  // A slip of paper comes in under the door.
  const hero = actor(smith.gender ? 'ella' : 'ryan', 206, 430, 'down'), finn = actor('finn', 140, 344, 'down', { face: 'oh' }); let slip = 0; D.size = [448, 560]; D.cam = [212, 432]; D.t = 0; D.each = null;
  D.paint = g => { g.drawImage(art.room.day, 0, 0); flames(g, D.t); finn.draw(g, D.t, st.calm); hero.draw(g, D.t, st.calm); if (slip) { const y = Math.round(lerp(566, 508, slip)), x = Math.round(214 + Math.sin(slip * 5) * 3); rect(g, x - 10, y - 7, 20, 14, INK); rect(g, x - 9, y - 6, 18, 12, '#f6e6bd'); for (let i = 0; i < 3; i++) rect(g, x - 7, y - 4 + i * 3, 10 + (i % 2) * 3, 1, '#a08060'); rect(g, x + 4, y + 1, 4, 4, '#b8382f'); } };
  await D.reveal(16); await D.wait(24); snd.paper(); await D.run(30, k => { slip = ease(k); }); finn.face = 'oh'; await D.say('掌柜的，门缝里塞进来一张单子。', FINN('oh'), 30);
  const paper = document.createElement('div'); paper.className = 'fb-slip'; paper.innerHTML = '<h3 class="px-big">运钢单 · 退回</h3><p>收货　铁匠街七号</p><p>货物　精钢</p><p class="blank">担保人　<u></u></p><i class="px-big">退</i>'; st.panel(paper); snd.paper();
  await D.wait(20); st.say('没人担保，赊不到钢。去金狮公会问问？', FINN('oh'));
  st.acts([{ id: 'fb-keep', text: '带上退单', kind: 'btn-gold', run: async () => { st.acts([]); st.panel(null); await D.cover(14); finish(); } }]);
}

// The first mark: whose hands made this. Name and looks are chosen here, because here they mean something.
function stampMark({ item, smith, onMark }) {
  return new Promise(next => {
    const st = createStage({ label: '落下炉印', room: [178, 200] }), cells = swordCells(swordLook(item), item.handle, { mark: false }), who = { gender: smith.gender, name: smith.licensed ? [smith.name, smith.name] : [smith.maleName, smith.femaleName] }; let page = 0, fall = -1, done = false;
    const Z = 3, box = document.createElement('div'); box.className = 'fb-id'; box.innerHTML = '<div class="fb-id-pics"></div><div class="fb-id-names"></div>';
    function choices() {
      const pics = box.children[0], names = box.children[1], all = CANDIDATE_NAMES[who.gender], cur = who.name[who.gender], list = all.slice(page * 7, page * 7 + 7);
      pics.replaceChildren(...[0, 1].map(g => { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 48; b.type = 'button'; b.dataset.g = g; b.setAttribute('aria-label', g ? '女掌柜' : '男掌柜'); b.setAttribute('aria-pressed', String(g === who.gender)); facePicture(c.getContext('2d'), g ? 'ella' : 'ryan', 'calm', 48); b.append(c); b.onclick = () => { who.gender = g; page = 0; snd.snug(); choices(); }; return b; }));
      names.replaceChildren(...list.map(n => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.dataset.name = n; b.setAttribute('aria-pressed', String(n === cur)); b.onclick = () => { who.name[who.gender] = n; snd.snug(); choices(); }; return b; }), (() => { const b = document.createElement('button'); b.type = 'button'; b.className = 'more'; b.textContent = '换一批'; b.onclick = () => { page = (page + 1) % Math.ceil(all.length / 7); snd.snug(); choices(); }; return b; })());
      st.say(smith.licensed ? '老规矩，落你的印。' : '剑上还没你的印。你叫什么？', BRAN({ brow: 'up', eyes: 'calm', mouth: 'corner' }));
      st.acts([{ id: 'fb-mark', text: `${cur}，落印`, kind: 'btn-gold', run: () => { if (fall >= 0) return; fall = 0; st.panel(null); st.acts([]); if (!smith.licensed) st.say('这是你的第一枚印。', FINN('grin')); } }]);
    }
    st.step = () => {
      if (fall < 0) return; fall += 1; const f = st.free, x = (f.x0 + f.x1) / 2, y = (f.y0 + f.y1) / 2;
      if (fall === 20) { done = true; snd.clang(true, 0.3); snd.hiss(); st.kick(7); st.ps.burst(x, y, 46); onMark(who.gender, who.name[who.gender]); }
      if (fall > 24 && fall < 90 && fall % 3 === 0) st.ps.add({ x: x + (Math.random() - 0.5) * 40, y, vx: (Math.random() - 0.5) * 0.6, vy: -1.2, life: 44, s: 3 });
      if (fall === 46) st.say(`${who.name[who.gender]}。好，我记住这个印了。十五金，数好。`, BRAN('grin')); if (fall === 80 || fall === 88 || fall === 96) snd.coin();
      if (fall === 60) st.acts([{ id: 'fb-coin', text: '收下 15 金', kind: 'btn-gold', run: () => { snd.coin(); st.close(); next(); } }]);
    };
    st.draw = g => {
      const f = st.free, cx = Math.round((f.x0 + f.x1) / 2), cy = Math.round((f.y0 + f.y1) / 2); rect(g, -9, -9, st.W + 18, st.H + 18, '#5b3524'); for (let y = -9; y < st.H + 9; y += 22) { rect(g, -9, y, st.W + 18, 2, '#432518'); for (let i = 0; i < 9; i++) rect(g, hash(i, y) * st.W, y + 4 + hash(y, i) * 14, 12 + hash(i, 2) * 26, 1, '#6d4027'); }
      // Around the ricasso, three times life size. The guard shows below.
      for (let y = 132; y < 232; y++) for (let x = 6; x < 74; x++) { const c = cells[y * SW + x]; if (c) rect(g, cx + (x - 40) * Z - 1, cy + (y - 176) * Z, Z, Z, c); }
      if (done) MARK.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') rect(g, cx - 11 + i * Z, cy - 9 + j * Z, Z, Z, fall < 60 ? (c === '3' ? '#ffffff' : c === '2' ? '#ffd56a' : '#f58a26') : c === '3' ? '#ffe28a' : c === '2' ? '#d8743a' : '#6b2420'); }));
      const h = fall < 0 ? 62 + (st.calm ? 0 : Math.sin(st.tick * 0.06) * 3) : fall < 20 ? 62 * (1 - (fall / 20) ** 3) : Math.min(260, (fall - 24) * 9 * (fall > 24)); if (fall < 60) { const y = Math.round(cy - h); if (fall < 20) shadow(g, cx, cy + 4, 18 - h / 8); rect(g, cx - 8, y - 78, 16, 58, INK); rect(g, cx - 7, y - 78, 14, 57, '#9a6238'); rect(g, cx - 7, y - 78, 4, 57, '#c98f5a'); rect(g, cx - 15, y - 24, 30, 30, INK); rect(g, cx - 14, y - 23, 28, 28, '#5e6675'); rect(g, cx - 14, y - 23, 28, 4, '#aab2be'); rect(g, cx - 14, y, 28, 5, fall >= 0 ? '#ffbd48' : '#f0781f'); }
      st.ps.draw(g);
    };
    if (!smith.licensed) st.panel(box); choices();
  });
}
