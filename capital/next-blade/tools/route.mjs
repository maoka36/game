// Finds a walkable street route on the game's own floor data.  node route.mjs x,y x,y ...   → corner points, each leg checked
import { onFloor, sideOf } from '../../market/play/scene.js';
const G = 6, R = 9, key = (s, x, y) => s + ':' + x + ',' + y;
const free = (s, x, y) => onFloor(s, x, y) && [[R, 0], [-R, 0], [0, R / 2], [0, -R / 2]].every(([a, b]) => onFloor(s, x + a, y + b) || onFloor(sideOf(s, x + a, y + b), x + a, y + b));
export function route([ax, ay], [bx, by], side = 'front') {
  const q = [[0, Math.round(ax / G), Math.round(ay / G), side]], from = new Map(), cost = new Map([[key(side, q[0][1], q[0][2]), 0]]), goal = [Math.round(bx / G), Math.round(by / G)];
  while (q.length) {
    let bi = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[bi][0]) bi = i; const [, x, y, s] = q.splice(bi, 1)[0], k = key(s, x, y);
    if (Math.abs(x - goal[0]) <= 1 && Math.abs(y - goal[1]) <= 1) { const p = [[x * G, y * G, s]]; let c = k; while (from.has(c)) { const [pk, px, py, ps] = from.get(c); p.unshift([px * G, py * G, ps]); c = pk; } return p; }
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; let ns = sideOf(s, nx * G, ny * G); if (!onFloor(ns, nx * G, ny * G)) ns = s; if (!free(ns, nx * G, ny * G)) continue; const nk = key(ns, nx, ny), c = cost.get(k) + Math.hypot(dx, dy); if (c < (cost.get(nk) ?? 1e9)) { cost.set(nk, c); from.set(nk, [k, x, y, s]); q.push([c + Math.hypot(nx - goal[0], ny - goal[1]), nx, ny, ns]); } }
  }
  return null;
}
const clear = ([x0, y0, s0], [x1, y1]) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3); let s = s0; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, t = sideOf(s, x, y); if (onFloor(t, x, y)) s = t; if (!free(s, x, y)) return false; } return true; };
export function corners(p) { const o = [p[0]]; let i = 0; while (i < p.length - 1) { let j = p.length - 1; while (j > i + 1 && !clear(p[i], p[j])) j--; o.push(p[j]); i = j; } return o; }
if (process.argv[1]?.endsWith('route.mjs')) { const pts = process.argv.slice(2).map(s => s.split(',').map(Number)); let side = 'front'; for (let i = 0; i < pts.length - 1; i++) { const r = route(pts[i], pts[i + 1], side); if (!r) { console.log('no route', pts[i], pts[i + 1]); break; } side = r.at(-1)[2]; console.log(JSON.stringify(corners(r))); } }
