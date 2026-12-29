// 五档像素剑（124×40）。走 registerPatternRenderer 接口；剑柄材质、品级、剑型都读物品数据。
import { swordFlat, swordHeld } from '../forge/sword.js';
const G = [
  { b: ['#e3e7ec', '#b9c0ca', '#8d95a3', '#666e80', '#454b5e'], m: ['#c9cdd4', '#8c93a0', '#555c6c'], n: 0 },
  { b: ['#f4f9fc', '#cddbe6', '#9db3c8', '#6f88a5', '#475a7c'], m: ['#ffdf8e', '#d09a45', '#86532a'], n: 1 },
  { b: ['#ffffff', '#d5ecf2', '#9dcbd8', '#5f98b0', '#356582'], m: ['#ffe9a0', '#e3ac48', '#965c28'], n: 2 },
  { b: ['#ffffff', '#cdeaff', '#8cc3f4', '#4c88d6', '#2c4e9e'], m: ['#fff0b4', '#efbb4e', '#a0602a'], n: 3 },
  { b: ['#ffffff', '#fff0c4', '#ffd884', '#dd9c48', '#96562e'], m: ['#fff6cc', '#ffcd58', '#b56a28'], n: 4 },
];
const K = '#23121c', cache = new Map();
// A sword forged on the bench carries its own look, cut down to this slot. Older ones keep the drawing below.
export function swordCanvas({ grade = 0, handle = 'wood', swallow = false, damagedGuard = false, look = null }) {
  if (look && !swallow && !damagedGuard) return swordHeld(look, handle);
  const key = [grade, handle, swallow, damagedGuard].join(); if (cache.has(key)) return cache.get(key);
  const S = G[grade] || G[0], W = 124, H = 40, cy = 20, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), M = new Map();
  const p = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) M.set(y * W + x, c); }, r = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p(x + i, y + j, c); };
  // 剑身
  const b0 = 40, b1 = 119, hw = 5, bend = (x) => (swallow ? -Math.round(((x - b0) / (b1 - b0)) ** 2 * 5) : 0);
  for (let x = b0; x <= b1; x++) { const L = b1 - x, h = Math.min(hw - (x > 86 ? 1 : 0), Math.ceil(L / 3.2)), y0 = cy + bend(x);
    for (let y = -h; y <= h; y++) { const top = y < 0, e = Math.abs(y) === h; let c = e ? (top ? S.b[0] : S.b[3]) : top ? S.b[1] : S.b[2]; if (y === 0) c = S.b[top ? 1 : 3]; if (!e && y === -1 && x < 98) c = S.b[4]; if (!e && y === 0 && x < 98) c = S.b[2]; if (!e && y === 1 && x < 98) c = S.b[1];
      if (!e && top && y < -1 && (x + y * 2) % 23 < 5) c = S.b[0]; if (!e && y > 1 && (x - y) % 29 < 3) c = S.b[1]; p(x, y0 + y, c); } }
  if (S.n >= 3) for (let i = 0; i < 6; i++) { const x = 52 + i * 8; for (const [a, b] of [[0, 0], [1, -1], [1, 1], [2, 0]]) p(x + a, cy + bend(x) + b, S.n === 4 ? '#d5402f' : '#e9ffff'); }
  if (S.n === 0) for (const [x, y] of [[58, 3], [59, 3], [73, -3], [88, 2], [101, -2]]) p(x, cy + y, S.b[4]);
  // 柄与柄头
  const L = handle === 'leather' ? ['#4fc4b2', '#1f8f86', '#14605f'] : ['#c98f5a', '#9a6238', '#63391f'];
  for (let x = 14; x < 34; x++) for (let y = -3; y <= 3; y++) { const t = handle === 'leather' ? (x + y) % 5 : 9; p(x, cy + y, t === 0 ? L[2] : y < -1 ? L[0] : y > 1 ? L[2] : (handle !== 'leather' && (x * 7 + y * 3) % 13 === 0) ? L[2] : L[1]); }
  r(13, cy - 4, 2, 9, S.m[1]); r(33, cy - 4, 2, 9, S.m[1]); p(13, cy - 4, S.m[0]); p(33, cy - 4, S.m[0]); r(13, cy + 3, 2, 2, S.m[2]); r(33, cy + 3, 2, 2, S.m[2]);
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y < 20) p(9 + x, cy + y, x + y < -3 ? S.m[0] : x + y > 3 ? S.m[2] : S.m[1]); if (S.n >= 2) { r(8, cy - 1, 3, 3, '#2aa79c'); p(8, cy - 1, '#c8fff2'); }
  // 护手：凡品是直杠，往上逐档变成舒展的羽翼
  if (S.n === 0) { r(35, cy - 11, 5, 23, S.m[1]); r(35, cy - 11, 1, 23, S.m[0]); r(39, cy - 11, 1, 23, S.m[2]); r(35, cy + 10, 5, 2, S.m[2]); }
  else for (const s of [-1, 1]) { if (damagedGuard && s > 0) { r(35, cy + 1, 5, 6, S.m[2]); continue; } const N = 2 + S.n, R = 9 + S.n * 2; // 一根根羽毛
    for (let f = 0; f < N; f++) { const len = R - f * 2.2, a = (swallow ? 2.0 : 0.95) - f * (swallow ? 0.24 : -0.2) + 0.15; for (let d = 0; d <= len; d += 0.5) { const u = d / len, th = u > 0.85 ? 0 : 1, x = 37 + Math.cos(a) * d * 1.15 + u * u * (swallow ? 4 : -1.5), y = cy + s * (2 + Math.sin(a) * d); for (let k = -th; k <= th; k++) p(Math.round(x + k), Math.round(y), k < 0 ? S.m[0] : k > 0 ? S.m[2] : u > 0.7 ? S.m[0] : S.m[1]); } } r(35, cy + (s < 0 ? -5 : 1), 5, 5, S.m[1]); r(35, cy + (s < 0 ? -5 : 1), 1, 5, S.m[0]); }
  if (S.n >= 2) { r(36, cy - 2, 4, 5, '#1f8f86'); r(36, cy - 2, 2, 2, '#c8fff2'); r(39, cy + 1, 1, 2, '#14605f'); } else r(36, cy - 1, 3, 3, S.m[0]);
  if (S.n >= 3) for (let i = 0; i < 11; i++) { const y = cy + 4 + i; r(8 + (i > 7 ? 1 : 0) - (i >> 3), y, i < 3 ? 2 : 4, 1, i === 3 ? S.m[0] : i % 3 ? '#c8322c' : '#7e1b22'); }
  const keys = [...M.keys()], out = new Set(); for (const k of keys) for (const d of [1, -1, W, -W]) if (!M.has(k + d) && !(d === 1 && k % W === W - 1) && !(d === -1 && k % W === 0)) out.add(k + d);
  g.fillStyle = K; for (const k of out) g.fillRect(k % W, (k / W) | 0, 1, 1); for (const [k, c] of M) { g.fillStyle = c; g.fillRect(k % W, (k / W) | 0, 1, 1); }
  cache.set(key, cv); return cv;
}
const urls = new WeakMap();
export function swordURL(options) {
  const cv = options.big && options.look && !options.swallow && !options.damagedGuard ? swordFlat(options.look, options.handle) : swordCanvas(options);
  if (!urls.has(cv)) urls.set(cv,cv.toDataURL());
  return urls.get(cv);
}
export function registerPixelSwords(hooks) {
  const html = (swallow) => ({ grade, handle, damagedGuard, item }) => `<img class="px-sword" alt="" src="${swordURL({ grade, handle, swallow, damagedGuard, look: item?.look && { ...item.look, tier: grade > 2 ? 2 : grade > 0 ? 1 : 0 }, big: true })}">`;
  hooks.registerPatternRenderer('standard', html(false)); hooks.registerPatternRenderer('swallow_return', html(true));
}
