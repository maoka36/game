// The finished sword, drawn from what the player actually did. Shapes, palettes and trims are the
// approved ones from the ore-to-sword sketch. Bran's broad sword gets a hilt long enough for two hands.
import { FORM, widthAt } from '../../docs/collab/gemini/world/src/craft-rules.js';
import { clamp, hash, INK } from './pixels.js';

export const SW = 80, SH = 284, GY = 190, NC = 32, WS = 0.74;
export const GL = { broad: 62, willow: 34 };
export const partMiddle = form => [GY + 2, GY + 7 + GL[form] / 2, GY + 13 + GL[form]];
const BLUE = ['#ffffff', '#dcebf4', '#b4cadb', '#89a4be', '#627e9d', '#445a78'], WARM = ['#fffdf2', '#e6e3d9', '#c2c0bb', '#999a9d', '#737680', '#535762'];
const TRIM = [['#d5dae0', '#959ca8', '#5c6372'], ['#ffd99a', '#c98f45', '#7d4f26'], ['#fff0ae', '#eab54a', '#a0632a']];
const WRAP = { broad: ['#a8623c', '#7d4329', '#4e2819'], willow: ['#4fc0ae', '#22877f', '#15585a'] }, WOOD = ['#e0ae6e', '#b57a44', '#744424'];
export const MARK = ['1.....1', '11...11', '121.121', '.12321.', '..131..', '...1...'];

export const plainLook = form => ({ v: 1, form, w: [...FORM[form].T], L: FORM[form].L, spots: [], cracks: [], folds: 0, luck: null, hot: true, boil: false, th: Array(NC).fill(1), lim: 2.5, tier: 0, off: [0, 0, 0] });
export const halfWidth = (o, t) => widthAt(o.w, t, o.form) * WS;
export function steelAt(o, t, d, h, y, raw = false) {
  const p = o.hot ? BLUE : WARM, a = Math.abs(d), th = o.th[clamp(Math.floor(t * NC), 0, NC - 1)], bevel = th < 0.25 ? 0 : 1.4 + Math.min(th, o.lim) * 1.15;
  for (const c of o.cracks) if (Math.abs(y - c.t * o.L - Math.sin(d * 1.3) * 2) < 1 && Math.abs(d - c.u * 5) < 5) return '#1a0f14';
  if (o.boil && Math.abs(y - o.L * 0.6 - Math.sin(d * 0.9) * 3) < 1 && d > 0) return '#1a0f14';
  if (th > o.lim && a >= h - 1) return y % 4 < 2 ? null : '#c98a5c';
  if (bevel && a > h - bevel) return a >= h - 0.5 ? p[d < 0 ? 0 : 1] : p[d < 0 ? 1 : 3];
  if (raw) return hash(d + 40, y >> 1) > 0.8 ? '#5d5862' : hash(d, y) > 0.5 ? '#4b4751' : '#443f49';
  for (const s of o.spots) if (Math.hypot(d - s.u * h * 0.8, (y - s.t * o.L) * 0.8) < 1.9) return p[5];
  if (o.luck) { const dx = d - o.luck.u * 5, dy = (y - o.luck.t * o.L) * 0.5, q = Math.hypot(dx * 1.3, dy) + Math.sin(Math.atan2(dy, dx) * 3 + o.luck.seed) * 2 + Math.sin(y * 0.13 + o.luck.seed) * 1.4; if (q < 30 && ((q / 2.9) % 2 + 2) % 2 < 0.95) return p[d < 0 ? 0 : 2]; }
  let c = d < 0 ? 2 : 3;
  if (o.form === 'broad') { const e = 0.66 - a * 0.012; if (a <= 2 && t < e) c = d === -2 ? 5 : d === 2 ? 1 : d < 0 ? 4 : 3; else if (a <= 3 && t < e + 0.012) c = d < 0 ? 1 : 4; }
  else c = a < 1 ? 0 : d < 0 ? (a < 3 ? 1 : 2) : (a < 3 ? 4 : 3);
  if (o.folds && Math.sin(y * 0.15 * o.folds + Math.sin(d * 0.6) * 1.7) > 0.84) c = Math.min(5, c + 1);
  const glint = ((y + d * 2) % 61 + 61) % 61; if (glint < 7 && a > 2) c = Math.max(0, c - 1); if (y < 5) c = Math.min(5, c + 1);
  return p[c];
}
// Colours first, one outline last. `only` draws a single part for the hilt drop.
export function swordCells(o, handle = 'leather', { only = null, mark = false } = {}) {
  const M = Array(SW * SH).fill(null), cx = 40, on = k => !only || only === k, off = only ? [0, 0, 0] : o.off || [0, 0, 0], T = TRIM[o.tier] || TRIM[0], br = o.form === 'broad', gl = GL[o.form]; let dx = 0;
  const p = (x, y, c) => { x = Math.round(x + dx); y = Math.round(y); if (c && x >= 0 && x < SW && y >= 0 && y < SH) M[y * SW + x] = c; };
  if (on('blade')) {
    for (let y = 0; y < o.L; y++) { const t = y / (o.L - 1), h = Math.max(0, Math.round(halfWidth(o, t))); for (let d = -h; d <= h; d++) p(cx + d, GY - 1 - y, steelAt(o, t, d, h || 1, y)); }
    if (mark) MARK.forEach((r, i) => [...r].forEach((c, j) => { if (c !== '.') p(cx - 3 + j, GY - 17 + i, c === '3' ? '#ffe28a' : c === '2' ? '#f08a3c' : '#6b2420'); }));
  }
  dx = off[1];
  if (on('grip')) {
    const wood = handle === 'wood', G = wood ? WOOD : WRAP[o.form];
    for (let y = 0; y < gl; y++) { const h = 3 + Math.round(Math.sin(y / gl * 3.14) * 1.2); for (let d = -h; d <= h; d++) { const k = ((y + d) % 5 + 5) % 5; p(cx + d, GY + 7 + y, wood ? (hash(d, y >> 3) > 0.8 ? G[2] : d < -1 ? G[0] : d > 1 ? G[2] : G[1]) : k === 0 ? G[2] : d < -1 ? G[0] : d > 1 ? G[2] : G[1]); } }
    // Two hands need two places. The middle ring keeps them apart.
    const rings = br ? [GY + 7, GY + 7 + (gl >> 1), GY + 5 + gl] : [GY + 7, GY + 5 + gl];
    for (const y of rings) for (let d = -4; d <= 4; d++) { p(cx + d, y, T[d < -1 ? 0 : d > 2 ? 2 : 1]); p(cx + d, y + 1, T[2]); }
    if (wood) for (const k of br ? [0.25, 0.74] : [0.5]) for (const [a, b, c] of [[0, 0, 0], [1, 0, 1], [0, 1, 1], [1, 1, 2]]) p(cx - 1 + a, GY + 7 + Math.round(gl * k) + b, TRIM[0][c]);
  }
  dx = off[2];
  if (on('pommel')) { const py = GY + 13 + gl, r = br ? 6.6 : 5.2; for (let y = -8; y <= 9; y++) for (let x = -8; x <= 8; x++) { const q = br ? Math.hypot(x, y) : Math.hypot(x * (y < 0 ? 1.25 : 1), y * 0.8); if (q < r) p(cx + x, py + y, q < r * 0.42 ? (o.tier > 1 ? (x + y < -1 ? '#ffffff' : br ? '#d9443a' : '#35c4c0') : T[x + y < 0 ? 2 : 1]) : x + y < -3 ? T[0] : x + y > 4 ? T[2] : T[1]); } }
  dx = off[0];
  if (on('guard')) {
    if (br) for (let x = -27; x <= 27; x++) { const a = Math.abs(x), h = a > 22 ? 4.5 : a < 6 ? 4 : 2.6 + a * 0.03, b = a > 22 ? 0 : Math.sin(a / 22 * 3.14) * 1.6; for (let y = -Math.round(h); y <= Math.round(h); y++) p(cx + x, GY + 2 + b + y, y <= -h + 1.2 ? T[0] : y >= h - 1.2 ? T[2] : a === 22 ? T[2] : T[1]); }
    else for (const s of [-1, 1]) for (let f = 0; f < 3; f++) { const R = 24 - f * 6; for (let k = 0; k <= R; k += 0.5) { const u = k / R, x = 3 + k * (0.98 - f * 0.04), y = GY + 4 - f * 0.5 - u ** 2 * (13 - f) - f * 2.2, w = (1 - u) * 2.4 + 0.5; for (let j = -w; j <= w; j++) p(cx + s * x, y + j, j < -w * 0.35 ? T[0] : j > w * 0.4 ? T[2] : T[1]); } }
    for (let y = -4; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.abs(x) + Math.abs(y - 0.5) * (br ? 0.6 : 1.05) < 6) p(cx + x, GY + 2 + y, x + y < -3 ? T[0] : x + y > 4 ? T[2] : T[1]);
    if (o.tier > 1) { const g = br ? ['#ffb0a0', '#d9443a', '#8a1f24'] : ['#d9fffa', '#35c4c0', '#15726f']; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) + Math.abs(y) < 3) p(cx + x, GY + 2 + y, g[x + y < -1 ? 0 : x + y > 1 ? 2 : 1]); }
  }
  const out = [];
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) if (!M[y * SW + x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < SW && y + b >= 0 && y + b < SH && M[(y + b) * SW + x + a])) out.push(y * SW + x);
  for (const k of out) M[k] = INK;
  return M;
}
const cache = new Map();
// Tip up, as a canvas. `half` halves it cleanly for a rack slot or a hand.
export function swordUp(look, handle, { mark = true, half = false } = {}) {
  const key = JSON.stringify([look, handle, mark, half]); let cv = cache.get(key); if (cv) return cv;
  const M = swordCells(look, handle, { mark }); cv = document.createElement('canvas');
  if (!half) { cv.width = SW; cv.height = SH; const g = cv.getContext('2d'); M.forEach((c, i) => { if (c) { g.fillStyle = c; g.fillRect(i % SW, (i / SW) | 0, 1, 1); } }); }
  else {
    cv.width = SW / 2; cv.height = SH / 2; const g = cv.getContext('2d');
    for (let y = 0; y < SH / 2; y++) for (let x = 0; x < SW / 2; x++) {
      const four = [M[2 * y * SW + 2 * x], M[2 * y * SW + 2 * x + 1], M[(2 * y + 1) * SW + 2 * x], M[(2 * y + 1) * SW + 2 * x + 1]].filter(Boolean); if (four.length < 2) continue;
      const body = four.filter(c => c !== INK), pick = body.length > 1 ? body[0] : body.length && four.length > 3 ? body[0] : INK; g.fillStyle = pick; g.fillRect(x, y, 1, 1);
    }
  }
  if (cache.size > 120) cache.clear(); cache.set(key, cv); return cv;
}
// Tip right. Used by racks, sheets and the counter.
export function swordFlat(look, handle, options) {
  const key = 'flat' + JSON.stringify([look, handle, options]); let cv = cache.get(key); if (cv) return cv;
  const up = swordUp(look, handle, options), s = up.width; cv = document.createElement('canvas'); cv.width = up.height; cv.height = Math.round(s * 0.78);
  const g = cv.getContext('2d'); g.translate(up.height, 0); g.rotate(Math.PI / 2); g.drawImage(up, -Math.round(s * 0.11), 0); cache.set(key, cv); return cv;
}
// Tip right with the middle of the grip at (24, 20), the size and anchor the walking figures expect.
export function swordHeld(look, handle) {
  const key = 'held' + JSON.stringify([look, handle]); let cv = cache.get(key); if (cv) return cv;
  const up = swordUp(look, handle, { half: true }); cv = document.createElement('canvas'); cv.width = 142; cv.height = 40;
  const g = cv.getContext('2d'); g.translate(24 + (GY + 7 + GL[look.form] / 2) / 2, 0); g.rotate(Math.PI / 2); g.drawImage(up, 0, 0); cache.set(key, cv); return cv;
}
