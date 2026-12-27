// 赛璐珞绘制工具：样条造型 + 随受光方向变粗细的勾线 + 硬边双色阴影 + 边缘光。
// 点写成 [x,y] 为圆滑，[x,y,1] 为尖角。
export let g; export const use = (c) => { g = c; };
export function sample(P, closed = true, n = 12) {
  const N = P.length, out = [], at = (i) => closed ? P[(i + N) % N] : P[Math.max(0, Math.min(N - 1, i))];
  for (let i = 0; i < (closed ? N : N - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), k = 1 / 6;
    const b1 = b[2] ? [b[0] + (c[0] - b[0]) * 0.12, b[1] + (c[1] - b[1]) * 0.12] : [b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k];
    const b2 = c[2] ? [c[0] - (c[0] - b[0]) * 0.12, c[1] - (c[1] - b[1]) * 0.12] : [c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k];
    for (let j = 0; j < n; j++) { const t = j / n, u = 1 - t; out.push([u * u * u * b[0] + 3 * u * u * t * b1[0] + 3 * u * t * t * b2[0] + t * t * t * c[0], u * u * u * b[1] + 3 * u * u * t * b1[1] + 3 * u * t * t * b2[1] + t * t * t * c[1]]); }
  }
  if (!closed) out.push(P[N - 1].slice(0, 2)); return out;
}
export function path(P, closed = true) { const s = sample(P, closed), p = new Path2D(); s.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); if (closed) p.closePath(); return p; }
export let light = [0.6, -0.8]; export const setLight = (l) => { light = l; };
/** 勾线。闭合线：背光侧更粗。开放线：两头收尖。 */
export function ink(P, { closed = true, w = 4, c = '#3a1a2a', taper = 1 } = {}) {
  const s = sample(P, closed), N = s.length; let A = 0; for (let i = 0; i < N; i++) { const a = s[i], b = s[(i + 1) % N]; A += a[0] * b[1] - b[0] * a[1]; }
  const sg = A > 0 ? 1 : -1, L = [], R = [];
  for (let i = 0; i < N; i++) {
    const a = s[closed ? (i - 1 + N) % N : Math.max(0, i - 1)], b = s[closed ? (i + 1) % N : Math.min(N - 1, i + 1)]; let nx = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nx, ny) || 1; nx = nx / l * sg; ny = ny / l * sg;
    const t = i / (N - 1), h = closed ? w * (0.34 + 0.36 * Math.max(0, -(nx * light[0] + ny * light[1]))) : w * 0.5 * (taper ? Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0.02, taper === 2 ? 0.5 + t * 0.49 : t))), 0.6) : 1);
    L.push([s[i][0] + nx * h, s[i][1] + ny * h]); R.push([s[i][0] - nx * h, s[i][1] - ny * h]);
  }
  g.fillStyle = c; g.beginPath();
  if (closed) { for (const Q of [L, R]) { Q.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); } g.fill('evenodd'); }
  else { L.concat(R.reverse()).forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fill(); }
}
/** 一块赛璐珞：底色、自动阴影(sh/so 偏移)、第二层阴影、边缘光(rim/ro)、内部细节 fn、勾线。 */
export function cel(P, base, o = {}) {
  const p = path(P); g.save(); g.clip(p);
  if (o.sh) { g.fillStyle = o.sh; g.fill(p); g.save(); g.translate(...(o.so || [12, -10])); g.fillStyle = base; g.fill(p); g.restore(); } else { g.fillStyle = base; g.fill(p); }
  if (o.fn) o.fn();
  if (o.rim) { const [dx, dy] = o.ro || [-6, 5], q = new Path2D(); q.rect(-3000, -3000, 6000, 6000); q.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy])); g.fillStyle = o.rim; g.fill(q, 'evenodd'); }
  g.restore(); if (o.line !== null) ink(P, { w: o.w || 4, c: o.line || '#3a1a2a' });
}
export const fill = (P, c) => { g.fillStyle = c; g.fill(path(P)); };
export const line = (P, w, c, taper = 1) => ink(P, { closed: false, w, c, taper });
export const lin = (x0, y0, x1, y1, ...st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
export const rad = (x, y, r, ...st) => { const q = g.createRadialGradient(x, y, 0, x, y, r); st.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
/** 一缕头发：根宽 w，从 a 到 b，bend 为弯曲量，尖端收尖。 */
export function lock(a, b, w, bend = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, P = (t, s, k) => [a[0] + dx * t + nx * (s + k * bend), a[1] + dy * t + ny * (s + k * bend)];
  return [P(0, -w * 0.42, 0), P(0.35, -w * 0.52, 0.8), P(0.72, -w * 0.3, 0.9), [...b, 1], P(0.68, w * 0.3, 0.92), P(0.33, w * 0.5, 0.8), P(0, w * 0.42, 0)];
}
export function rng(s) { return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296); }
