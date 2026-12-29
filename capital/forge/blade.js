// Draws a finished sword from what actually happened to it: the hammered outline, the slag that
// stayed, cracks, folds, the clay line and the bright spot. The rack, the reveal and Bran's hands
// all use this one painter.
import { FORGE_PROFILES } from '../../docs/collab/gemini/world/src/forge-rules.js';
import { widthAt } from '../../docs/collab/gemini/world/src/craft-rules.js';
import { clamp, hash, INK } from './pixels.js';

export const GRADES = [
  { b: ['#e3e7ec', '#b9c0ca', '#8d95a3', '#666e80', '#454b5e'], m: ['#c9cdd4', '#8c93a0', '#555c6c'] },
  { b: ['#f4f9fc', '#cddbe6', '#9db3c8', '#6f88a5', '#475a7c'], m: ['#ffdf8e', '#d09a45', '#86532a'] },
  { b: ['#ffffff', '#d5ecf2', '#9dcbd8', '#5f98b0', '#356582'], m: ['#ffe9a0', '#e3ac48', '#965c28'] },
  { b: ['#ffffff', '#cdeaff', '#8cc3f4', '#4c88d6', '#2c4e9e'], m: ['#fff0b4', '#efbb4e', '#a0602a'] },
  { b: ['#ffffff', '#fff0c4', '#ffd884', '#dd9c48', '#96562e'], m: ['#fff6cc', '#ffcd58', '#b56a28'] },
];
export const HANDLES = { leather: ['#4fc4b2', '#1f8f86', '#14605f'], wood: ['#c98f5a', '#9a6238', '#63391f'] };
const FLAME = ['..1..', '.11..', '.111.', '11211', '12221', '.121.'];

export const plainLook = grip => {
  const p = FORGE_PROFILES[grip === 'two' ? 'armorPiercer' : 'light'];
  return { v: 1, w: p.targetW, len: p.targetLen, folds: 0, spots: [], cracks: [], heat: 0.5, boil: false, clay: null, luck: null };
};
// Sizes at scale 1 are the 124×40 rack picture.
export const hiltOf = (grip, s = 1) => {
  const two = grip === 'two', n = v => Math.max(1, Math.round(v * s));
  return { two, pommel: n(two ? 4 : 5), grip: n(two ? 37 : 20), half: Math.max(2, Math.round(3 * s)), guard: n(two ? 4 : 5), wing: n(two ? 15 : 11) };
};
export const bladeScale = (grip, L, look) => L / (look.len || 212) * (grip === 'two' ? 1.12 : 1.02);

// Colour of one blade pixel. t runs from guard to tip, d is the distance from the middle.
export function steelAt(look, tones, grip, L, k) {
  const w = look.w, cracks = look.cracks || [], spots = look.spots || [], size = Math.max(1, L / 78);
  return (t, d, h) => {
    const u = d / (h || 1), a = Math.abs(d), y = t * L;
    for (const c of cracks) if (Math.abs(y - c.t * L - Math.sin(d * 1.3 / size) * 1.6 * size) < 0.6 * size + 0.3 && Math.abs(d - c.u * h * 0.8) < h * 0.62) return '#170a0e';
    if (look.boil && u > -0.2 && Math.abs(y - L * (0.42 + 0.17 * Math.floor(t * 3)) - Math.sin(d * 0.9 / size) * 2 * size) < 0.5 * size) return '#2a1c26';
    for (const s of spots) if (Math.hypot(d - s.u * widthAt(w, s.t, grip) * k * 0.85, (y - s.t * L) * 0.8) < 1.15 * size) return a < h ? '#3a3440' : tones[4];
    if (a === h) return d < 0 ? tones[0] : tones[3];
    if (look.clay) {
      const x = t * (look.clay.length - 1), i = Math.floor(x), v = look.clay[i] + ((look.clay[i + 1] ?? look.clay[i]) - look.clay[i]) * (x - i);
      const e = v * h + (Math.sin(t * 46) * 0.7 + Math.sin(t * 103 + 1) * 0.5) * Math.min(1, size * 0.6);
      if (Math.abs(a - e) < 0.55 + size * 0.12) return '#ffffff';
      if (a > e) return d < 0 ? tones[0] : tones[1];
      if (a > h * 0.16) return d < 0 ? tones[2] : tones[3];
    }
    if (look.luck) {
      const dx = (d - look.luck.u * h) / size, dy = (y - look.luck.t * L) / size * 0.6;
      const r = Math.hypot(dx, dy) + Math.sin(Math.atan2(dy, dx) * 3 + look.luck.seed) * 0.8;
      if (r < 13 && ((r / 2.4) % 2) < 0.95) return d < 0 ? '#f2feff' : '#a6dbe8';
    }
    if (look.folds && Math.abs(u) < 0.82 && Math.sin(y / size * 0.42 * Math.min(3, look.folds) + Math.sin(d / size * 0.9) * 1.7) > 0.8) return d < 0 ? tones[2] : tones[3];
    // A heavy blade carries a thick raised spine. A light one has a narrow groove.
    if (grip === 'two') {
      const m = Math.max(1, Math.round(h * 0.2));
      if (a <= m) return d < 0 ? tones[0] : d > 0 ? tones[4] : tones[1];
      if (a === m + 1) return tones[4];
      return (hash(Math.floor(y / 2 / size), d) > 0.94) ? tones[2] : d < 0 ? tones[1] : tones[2];
    }
    if (t < 0.62 && a <= Math.max(1, Math.round(h * 0.22))) return d < 0 ? tones[4] : d > 0 ? tones[1] : tones[3];
    if (d < 0 && (Math.floor(y / size) + a * 2) % 23 < 4) return tones[0];
    return d < 0 ? tones[1] : d > 0 ? tones[2] : tones[1];
  };
}

// The picture is computed once in sword space: `a` along the blade, `d` across it.
export function paintSword({ grade = 0, grip = 'one', handle = 'wood', look = null, L = 78, s = L / 78, mark = false, turns = 1, hilt = true, extra = null }) {
  look ||= plainLook(grip);
  const G = GRADES[grade] || GRADES[0], H = hiltOf(grip, s), k = bladeScale(grip, L, look), px = new Map();
  const tail = hilt ? H.guard + H.grip + H.pommel * 2 : Math.round(12 * s), top = L + 2, half = Math.max(H.wing + 2, Math.ceil(27 * k));
  const N = half * 2 + 1, put = (a, d, c) => { if (c && a >= -tail && a <= top && Math.abs(d) <= half) px.set((a + tail) * N + d + half, c); };
  const box = (a, n, d, m, c) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) put(a + i, d + j, c); };
  const color = steelAt(look, G.b, grip, L, k);
  for (let a = 0; a < L; a++) { const t = a / (L - 1), h = Math.max(a > L - 3 ? 0 : 1, Math.round(widthAt(look.w, t, grip) * k)); for (let d = -h; d <= h; d++) put(a, d, extra?.(t, d, h) || color(t, d, h)); }
  if (hilt) {
    const T = HANDLES[handle] || HANDLES.wood, g0 = -H.guard - H.grip, wrapped = Math.round(H.grip * turns);
    // tang first, then whatever has been wrapped so far, from the pommel up
    for (let i = 0; i < H.grip; i++) for (let d = -H.half; d <= H.half; d++) {
      if (i >= wrapped) { if (Math.abs(d) <= Math.max(1, H.half - 1)) put(g0 + i, d, d < 0 ? G.b[2] : G.b[3]); continue; }
      const p = Math.max(5, Math.round(5 * s)), band = handle === 'leather' && ((i + d) % p + p) % p < Math.max(1, s * 0.8);
      put(g0 + i, d, band ? T[2] : d < -H.half * 0.4 ? T[0] : d > H.half * 0.45 ? T[2] : handle !== 'leather' && hash(Math.floor(i / 3 / s), d) > 0.86 ? T[2] : T[1]);
    }
    const ring = (at, extraW = 1) => { const w = H.half + extraW, n = Math.max(2, Math.round(2 * s)); box(at, n, -w, w * 2 + 1, G.m[1]); box(at, n, -w, Math.max(1, Math.round(s)), G.m[0]); box(at, n, w, 1, G.m[2]); };
    ring(g0); ring(-H.guard - Math.max(2, Math.round(2 * s)));
    // Two hands need two places. The middle ring keeps them apart.
    if (H.two) ring(g0 + Math.round(H.grip / 2) - 1);
    const pr = H.pommel, pc = g0 - pr;
    for (let i = -pr; i <= pr; i++) for (let d = -pr; d <= pr; d++) if (i * i + d * d < pr * pr + pr * 0.6) put(pc + i, d, d - i < -pr * 0.7 ? G.m[0] : d - i > pr * 0.8 ? G.m[2] : G.m[1]);
    for (let d = -H.wing; d <= H.wing; d++) {
      const end = Math.abs(d) > H.wing - Math.round(4 * s), lift = H.two && end ? Math.round(2 * s) : 0;
      for (let i = 0; i < H.guard; i++) put(-H.guard + i + lift, d, i === 0 ? G.m[2] : i >= H.guard - Math.max(1, Math.round(s * 0.8)) || d < -H.wing + s ? G.m[0] : d > H.wing - s ? G.m[2] : G.m[1]);
    }
    if (grade > 0) box(-H.guard, H.guard, -Math.round(1.5 * s), Math.round(3 * s), grade > 1 ? '#1f8f86' : G.m[0]);
  }
  if (mark) {
    const q = Math.max(1, Math.round(s * 0.7)), a0 = Math.round(L * 0.035) + 1;
    FLAME.forEach((r, i) => [...r].forEach((c, j) => { if (c !== '.') box(a0 + (5 - i) * q, q, (j - 2) * q - (q >> 1), q, c === '2' ? '#ffd75e' : '#5a1f1f'); }));
  }
  const len = top + tail + 1, out = [...px];
  for (const [key] of px) for (const step of [1, -1, N, -N]) if (!px.has(key + step)) out.push([key + step, INK]);
  return { px: out, N, len, half, tail, L };
}
const cache = new Map();
// up: tip points up. otherwise the tip points right. `at` is where the guard meets the blade.
export function swordPicture(options, up = false) {
  const key = JSON.stringify(options) + up; let hit = options.extra ? null : cache.get(key);
  if (hit) return hit;
  const p = paintSword(options), cv = document.createElement('canvas'), m = 2;
  cv.width = (up ? p.N : p.len) + m * 2; cv.height = (up ? p.len : p.N) + m * 2;
  const g = cv.getContext('2d');
  for (const [key2, c] of p.px) { const i = Math.floor(key2 / p.N), j = key2 - i * p.N; g.fillStyle = c; if (up) g.fillRect(j + m, p.len - 1 - i + m, 1, 1); else g.fillRect(i + m, j + m, 1, 1); }
  hit = { canvas: cv, ax: up ? p.half + m : p.tail + m, ay: up ? p.len - 1 - p.tail + m : p.half + m, tail: p.tail, L: p.L };
  if (!options.extra) { if (cache.size > 160) cache.clear(); cache.set(key, hit); }
  return hit;
}
// The 124×40 picture used by the rack, the counter, the bag and the field.
export function rackPicture({ grade, handle, grip, look }) {
  look ||= plainLook(grip);
  const two = grip === 'two', ref = two ? 212 : 226, L = Math.round(clamp((two ? 75 : 80) * look.len / ref, 62, two ? 76 : 82));
  const pic = swordPicture({ grade, handle, grip: two ? 'two' : 'one', look, L, s: 1, mark: true });
  const cv = document.createElement('canvas'); cv.width = 124; cv.height = 40;
  cv.getContext('2d').drawImage(pic.canvas, 0 - 2, 20 - pic.ay);
  return cv;
}
