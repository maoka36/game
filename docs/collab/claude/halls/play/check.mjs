// 离线可达性检查：node docs/collab/claude/halls/play/check.mjs。不开浏览器，几秒跑完
import fs from 'node:fs'; import { slideRoom, onRoom, inside, doorPath } from './walk.js'; import { onFloor, SPOTS, P } from '../../royal/play/scene.js';
const { rooms } = JSON.parse(fs.readFileSync(new URL('../rooms.json', import.meta.url))); let bad = 0; const T = (n, v, x = '') => { if (!v) bad++; console.log(v ? '✓' : '✗', n, x); }, G = 4;
for (const r of Object.values(rooms)) {
  const free = (x, y) => onRoom(r, x, y) && !r.people.some((p) => Math.hypot((p.at[0] - x) / p.r, (p.at[1] - y) / (p.r / 2)) < 1);
  const flood = (from) => { const key = (a, b) => a + ',' + b, st = from.map((v) => Math.round(v / G)), seen = new Map([[key(...st), 0]]), q = [st]; for (let i = 0; i < q.length; i++) { const [a, b] = q[i]; for (const [c, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(a + c, b + d); if (!seen.has(k) && free((a + c) * G, (b + d) * G)) { seen.set(k, i); q.push([a + c, b + d]); } } } return { n: q.length, hit: (p, rad) => q.some(([a, b]) => Math.hypot(a * G - p[0], (b * G - p[1]) * 1.5) < rad) }; };
  const all = flood(r.points.entry.at); T(`${r.name} 可走 ${all.n} 格`, all.n > 300);
  for (const [k, p] of Object.entries(r.points)) { T(`  ${k} 站位在地面上`, free(...p.at), p.at.join()); T(`  入口 → ${k} → 入口`, all.hit(p.at, 6) && flood(p.at).hit(r.points.entry.at, 6)); }
  for (const p of r.people) if (p.say) T(`  能走到「${p.label}」身边`, all.hit(p.at, 50));
  T('  出口范围踩得到', r.floor && Array.from({ length: 40 }, (_, i) => [r.points.exit.at[0] + (i % 8 - 4) * 4, r.points.exit.at[1] + (i / 8 | 0) * 3]).some(([x, y]) => free(x, y) && inside(r.exit.zone, x, y))); T('  入口不在出口范围里（不会一进门又弹出去）', !inside(r.exit.zone, ...r.points.entry.at));
  const L = r.exit.landing, spot = SPOTS.find((s) => s.id === r.spotKey); T('  回街落点在街面上', onFloor(L.side, ...L.street), L.side + ' ' + L.street); T('  落点离门还在互动距离附近', Math.hypot(spot.at[0] - L.street[0], (spot.at[1] - L.street[1]) * 1.5) < 90);
  for (const ph of [0.25, 0.4, 0.6, 0.75, 0.9]) for (const dx of [-12, 0, 12]) { const a = [r.points.exit.at[0] + dx, r.points.exit.at[1]], end = doorPath(a, r.exit.path, r.exit.stretch, ph), q = end.at(1e9), w = [q[0] + r.origin[0], q[1] + r.origin[1]]; if (!onFloor(L.side, ...w)) T(`  出门落点 ${ph}/${dx}`, false, w); }
  let out = 0; for (let s = 1, i = 0; i < 40000; i++) { s = (s * 16807) % 2147483647; const a = s / 2147483647 * 6.283; r.t ||= [...r.points.entry.at]; r.t = slideRoom(r, r.t[0], r.t[1], Math.cos(a) * 3, Math.sin(a) * 2.6); if (!onRoom(r, ...r.t)) out++; } T('  乱走 4 万步不出地面', out === 0);
  for (const o of r.occluders) for (const [k, p] of Object.entries(r.points)) if (o.tall && Math.abs(p.at[0] - (o.base[0][0] + o.base[1][0]) / 2) < 22 && p.at[1] < o.base[0][1]) T(`  ${k} 站位躲在 ${o.key} 后面`, false);
}
console.log(bad ? `${bad} 处不对` : '全部可达'); process.exit(bad ? 1 : 0);
