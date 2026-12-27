// node check.mjs：不开浏览器检查走动数据。门、人物、路线都要到得了，且不会卡死
import { DOOR, FOLK, P, SPOTS, onFloor, sideOf, slide } from './scene.js';
let bad = 0; const no = (m) => { bad++; console.log('✗', m); };
const seen = new Map(), key = (s, x, y) => `${s}:${x}:${y}`, Q = [['front', 160, 364]]; seen.set(key(...Q[0]), null);
while (Q.length) { const [s, x, y] = Q.pop(); for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const nx = x + dx, ny = y + dy; if (!onFloor(s, nx, ny)) continue; const t = sideOf(s, nx, ny), k = key(t, nx, ny); if (!onFloor(t, nx, ny)) { no(`换面后落在墙里 ${k}`); continue; } if (!seen.has(k)) { seen.set(k, 1); Q.push([t, nx, ny]); } } }
const reach = (at, r, side) => [...seen.keys()].some((k) => { const [s, x, y] = k.split(':'); return (!side || s === side) && Math.hypot(x - at[0], (y - at[1]) * 1.5) < r; });
for (const q of SPOTS) if (!reach(q.at, q.r - 8, q.side)) no('到不了 ' + q.id); for (const q of FOLK) if (!reach(q.at, 46, q.side)) no('到不了 ' + q.id);
// 换面时至少要能原路退回
let n = 0; for (const k of seen.keys()) { const [s, x, y] = k.split(':'), X = +x, Y = +y; const m = [[4, 0], [-4, 0], [0, 4], [0, -4]].filter(([a, b]) => { const [u, v] = slide(s, X, Y, a, b); return Math.hypot(u - X, v - Y) > 0.5; }).length; if (!m) { no('卡死点 ' + k); } n++; }
console.log(bad ? `${bad} 处问题` : `通过：可走 ${n} 格，${SPOTS.length} 个互动点和 ${FOLK.length} 个人都到得了`); process.exit(bad ? 1 : 0);
