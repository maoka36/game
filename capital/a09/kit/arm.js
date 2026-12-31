// 会伸的手臂。一个人登记一行（肩在哪、袖子和手什么颜色），手就能伸到任何一点，胳膊自己弯肘跟过去，手里的东西跟着手走。
// 坐标都以脚底为原点、按图上原样（没翻面）算；转身翻面时整只手臂一起翻。
const INK = [38, 22, 34], hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const BRAN = { len: [19, 21], r: [6, 4.6], hand: 4.6, cloth: ['#9a5c34', '#7a4526', '#54301e'], cuff: ['#c4ceda', '#6d7b92', '#3a4460'], skin: ['#ffe2c8', '#f5c3a2', '#cf8a70'], bare: 1 };
const HERO = { len: [16, 17], r: [6, 3.9], hand: 4.6, cloth: ['#ffffff', '#ece8e4', '#b9b6c6'], cuff: ['#8a5030', '#6b3a24', '#43241a'], skin: ['#8a4c2c', '#6b3622', '#432016'], arm: ['#ffe2c8', '#f7c5a4', '#d08c70'], bare: 0.5 };
const FINN = { len: [13, 15], r: [5.4, 3.5], hand: 4.4, cloth: ['#fdf2c6', '#f0dfa6', '#c0a878'], cuff: ['#7a5a40', '#5e4430', '#3a2a20'], skin: ['#7d6048', '#5e4634', '#3a2a22'], arm: ['#ffe2c8', '#f7c5a4', '#d08c70'], bare: 0.5 };
const NORA = { len: [11, 12], r: [4.2, 3.2], hand: 3.4, cloth: ['#ffffff', '#ece4d6', '#b9ab98'], cuff: ['#ffffff', '#e2d8ca', '#b4a694'], skin: ['#ffeede', '#f8d5bd', '#d49c86'], bare: 0.9 };
// L / R：画面左、右那只手。at 肩，cut 是要让开的那条垂着的胳膊（几块矩形，x0,y0,x1,y1）
export const RIG = {
  bran: { ...BRAN, down: { L: { at: [-22, -67], cut: [[-40, -68, -17, -53], [-40, -53, -20, -30]] }, R: { at: [23, -67], cut: [[18, -68, 40, -53], [21, -53, 40, -30]] } }, up: { L: { at: [-22, -67], cut: [[-40, -68, -17, -53], [-40, -53, -22, -30]] }, R: { at: [23, -67], cut: [[17, -68, 40, -53], [22, -53, 40, -30]] } }, side: { at: [-11, -64] } },
  finn: { ...FINN, down: { L: { at: [-14, -50], cut: [[-30, -51, -12, -16]] }, R: { at: [15, -50], cut: [[13, -51, 30, -16]] } }, up: { L: { at: [-14, -50], cut: [[-30, -50, -12, -14]] }, R: { at: [14, -50], cut: [[13, -50, 30, -14]] } }, side: { at: [-4, -48] } },
  ryan: { ...HERO, down: { L: { at: [-16, -61], cut: [[-30, -60, -13, -24]] }, R: { at: [18, -61], cut: [[16, -60, 34, -24]] } }, up: { L: { at: [-15, -60], cut: [[-30, -60, -13, -24]] }, R: { at: [16, -60], cut: [[14, -60, 30, -24]] } }, side: { at: [-7, -58] } },
  nora: { ...NORA, up: { R: { at: [11, -65], cut: [[10, -69, 19, -47], [5, -51, 13, -41]] } } },       // 她左手总拿着单子，只有背对我们时才用右手敲门
};
RIG.ella = RIG.ryan;
// 手的常用位置，单位是「一条胳膊的长度」：x 往前（正面、背面是往外），y 往下
export const SPOT = { rest: [0.12, 0.96], belt: [-0.12, 0.72], chest: [-0.2, 0.32], heart: [-0.42, 0.22], chin: [-0.42, -0.12], front: [0.82, 0.2], offer: [0.94, 0.26], out: [0.93, 0.02], high: [0.34, -0.9], top: [0.02, -0.98], brow: [0.05, -0.5], low: [0.5, 0.82] };
// 侧身时伸的是远的那只手，贴着身子的动作要往前挪一点，才不会全被身子挡住
const SIDE = { chin: [0.34, -0.3], chest: [0.42, 0.3], heart: [0.36, 0.12], belt: [0.2, 0.66], brow: [0.4, -0.55], rest: [0.16, 0.9] };
export const armOf = (who, dir, side = 'R') => { const r = RIG[who]?.[dir]; return !r ? null : dir === 'side' ? { ...r, out: -1 } : { ...(r[side] || r.R), out: r[side] && side === 'L' ? -1 : 1 }; };
export function spot(who, dir, side, p) { const a = armOf(who, dir, side); if (!a) return null; const q = typeof p === 'string' ? (dir === 'side' && SIDE[p]) || SPOT[p] : p, L = RIG[who].len[0] + RIG[who].len[1]; return [a.at[0] + q[0] * L * a.out, a.at[1] + q[1] * L]; }
// 两段骨头的肘：够不着就伸直，肘朝下、朝外
export function elbow([sx, sy], [tx, ty], [a, b], out) {
  let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy) || 0.01; const max = a + b - 0.2, min = Math.abs(a - b) + 1.5; if (d > max) { dx *= max / d; dy *= max / d; d = max; } else if (d < min) { dx *= min / d; dy *= min / d; d = min; }
  const u = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - u * u)), nx = -dy / d, ny = dx / d, pick = s => [sx + dx / d * u + nx * h * s, sy + dy / d * u + ny * h * s], p = pick(1), q = pick(-1), good = v => v[1] + v[0] * out * 0.6;
  return { e: good(p) >= good(q) ? p : q, h: [sx + dx, sy + dy] };
}
const cache = new Map();
function limb(who, S, E, H, open) {
  const k = [who, ...S, ...E.map(Math.round), ...H.map(Math.round), open].join(), hit = cache.get(k); if (hit) return hit;
  const R = RIG[who], pal = { c: R.cloth.map(hex), f: R.cuff.map(hex), s: R.skin.map(hex), a: (R.arm || R.skin).map(hex) }, pts = [S, E, H], pad = 12, x0 = Math.floor(Math.min(...pts.map(p => p[0]))) - pad, y0 = Math.floor(Math.min(...pts.map(p => p[1]))) - pad, w = Math.ceil(Math.max(...pts.map(p => p[0]))) + pad - x0, h = Math.ceil(Math.max(...pts.map(p => p[1]))) + pad - y0;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), I = g.createImageData(w, h), D = I.data, [r0, r1] = R.r, fx = H[0] - E[0], fy = H[1] - E[1], fl = Math.hypot(fx, fy) || 1, ux = fx / fl, uy = fy / fl, fists = createFist(open, H, ux, uy, R.hand);
  const seg = (px, py, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / (vx * vx + vy * vy || 1))); return [Math.hypot(px - a[0] - vx * t, py - a[1] - vy * t), t, a[0] + vx * t, a[1] + vy * t]; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i + 0.5, y = y0 + j + 0.5; let best = null; const see = (d, r, p, cx, cy, z) => { const q = d - r; if (q < 1.05 && (!best || z > best.z || (q < 0 && best.q >= 0) && z >= best.z - 1)) if (!best || q < 0 || best.q >= 0) best = { q, p, cx, cy, r, z }; };
    const u = seg(x, y, S, E), f = seg(x, y, E, H); see(u[0], r0 - 0.8 * u[1], pal.c, u[2], u[3], 0);
    { const r = f[1] < R.bare ? r0 - 0.9 - 0.8 * f[1] : f[1] > 0.6 && f[1] < 0.86 ? r1 + 0.5 : r1; see(f[0], r, f[1] < R.bare - (R.arm ? 0.18 : 0.4) ? pal.c : f[1] > 0.6 && !(R.arm && f[1] < 0.72) ? pal.f : pal.a, f[2], f[3], 1); }
    for (const [cx, cy, r] of fists) see(Math.hypot(x - cx, y - cy), r, pal.s, cx, cy, 2);
    if (!best) continue; const n = ((best.cx - x) * 0.6 + (best.cy - y) * 0.8) / best.r, col = best.q >= 0 ? INK : best.p[n > 0.3 ? 0 : n < -0.42 ? 2 : 1], o = (j * w + i) * 4; D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = 255;
  }
  g.putImageData(I, 0, 0); const out = { c, x: x0, y: y0 }; if (cache.size > 500) cache.clear(); cache.set(k, out); return out;
}
// 手：握拳、张开、伸一根手指
function createFist(open, [x, y], ux, uy, r) {
  const at = (f, s, q) => [x + ux * f - uy * s, y + uy * f + ux * s, q];
  if (open === 'point') return [at(1, 0, r - 0.5), at(5.5, -1, 1.5), at(8, -1, 1.4), at(10, -1, 1.3)];
  if (open === 'palm') return [at(1, 0, r - 0.4), at(6, -2.6, 1.7), at(7, 0.2, 1.7), at(5.6, 2.8, 1.6), at(1.5, -4.6, 1.6)];
  return [at(1.2, 0, r)];
}
// 画一只伸出去的手。hand 是目标点；hold(g) 画手里的东西，原点就是手心，angle 是它歪多少
// joint 可指定同坐标系中的肘点，供有透视缩短的握剑姿势使用。
export function drawArm(g, who, dir, x, y, { side = 'R', hand = 'rest', flip = false, open = null, hold = null, angle = 0, lift = 0, joint = null } = {}) {
  const a = armOf(who, dir, side); if (!a) return null; const to = typeof hand === 'string' ? spot(who, dir, side, hand) : hand, k = joint ? { e: joint, h: to } : elbow(a.at, to, RIG[who].len, a.out), L = limb(who, a.at, k.e, k.h, hold ? null : open), hx = Math.round(k.h[0]), hy = Math.round(k.h[1]);
  g.save(); g.translate(Math.round(x), Math.round(y) + lift); if (flip) g.scale(-1, 1); g.imageSmoothingEnabled = false; g.drawImage(L.c, L.x, L.y);
  if (hold) { g.save(); g.translate(hx, hy); g.rotate(angle); hold(g); g.restore(); const r = Math.ceil(RIG[who].hand) + 2; g.beginPath(); g.rect(hx - r, hy - r, r * 2 + 1, r * 2 + 1); g.clip(); const F = fist(who); g.drawImage(F.c, hx + F.x, hy + F.y); }
  g.restore(); return [x + (flip ? -k.h[0] : k.h[0]), y + k.h[1]];
}
const knuckles = new Map();
function fist(who) { let f = knuckles.get(who); if (!f) { const R = RIG[who], p = R.skin.map(hex), n = 14, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), I = g.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i - 6.5, y = j - 6.5, d = Math.hypot(x, y * 1.12) - R.hand + 0.4; if (d > 0.9) continue; const col = d > 0 ? INK : (Math.abs(x + y * 0.3) % 3 < 0.8 && y > -1) ? p[2] : p[y < -1 ? 0 : 1], o = (j * n + i) * 4; I.data.set([...col, 255], o); } g.putImageData(I, 0, 0); f = { c, x: -7, y: -7 }; knuckles.set(who, f); } return f; }
// 把垂着的那条胳膊让开：抠掉几块，再给露出来的边描一道线
export function cutter(who, dir, side) {
  const a = armOf(who, dir, side); if (!a?.cut) return null;
  return { id: who + dir + side, run(g, b) { const I = g.getImageData(0, 0, b.w, b.h), D = I.data, gone = new Uint8Array(b.w * b.h), at = (x, y) => (y * b.w + x);
    for (const [x0, y0, x1, y1] of a.cut) for (let y = Math.max(0, y0 + b.ay); y < Math.min(b.h, y1 + b.ay); y++) for (let x = Math.max(0, x0 + b.ax); x < Math.min(b.w, x1 + b.ax); x++) if (D[at(x, y) * 4 + 3]) { gone[at(x, y)] = 1; D[at(x, y) * 4 + 3] = 0; }
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (D[at(x, y) * 4 + 3] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => { const p = x + u, q = y + v; return p >= 0 && q >= 0 && p < b.w && q < b.h && gone[at(p, q)]; })) D.set([...INK, 255], at(x, y) * 4);
    g.putImageData(I, 0, 0); } };
}
