// 盾沿机位的画法，芬恩和艾琳共用：底图（人和盾）→ 剑 → 鞘 → 手。路线都读 rim.js。
import { piece, shake } from './kit.js';
import { RIM, along, slant } from './rim.js';
import { flat } from './blade.js';
export const GUARD = 94;      // 平放的剑图里，护手中线离左边多远
// p：{ who:'finn'|'eileen', item, pull, turn, hand 0..1, open, hit }
export function paintRim(g, p, time, calm) {
  const w = p.who || 'finn', j = p.hit != null && !calm ? Math.round(shake(time - p.hit, 3, 46, 9)) : 0, turn = p.turn || 0, a = slant(turn), c = flat(p.item), [x, y] = along(p.pull, turn); g.imageSmoothingEnabled = false;
  g.save(); g.translate(j, -Math.abs(j >> 1)); piece(g, w + '_plate', 0, 0);
  const frame = (px, py, fn) => { g.save(); g.translate(Math.round(px), Math.round(py)); g.rotate(a); fn(); g.restore(); };
  frame(x, y, () => { g.drawImage(c, -GUARD, -Math.round(c.height / 2)); });
  frame(...RIM.hip, () => { const L = w === 'eileen' ? ['#e6c878', '#a87a34', '#2c3560', '#1d2344', '#141833'] : ['#d6a45c', '#94602e', '#6b4028', '#4c2a1e', '#331b16']; const r = (k, ...q) => { g.fillStyle = k; g.fillRect(...q); };
    r('#26161f', 1, -12, 150, 24); r(L[2], 2, -11, 149, 22); r(L[3], 2, 1, 149, 10); r(L[4], 2, 8, 149, 3); r('#26161f', -1, -13, 13, 26); r(L[1], 0, -12, 11, 24); r(L[0], 0, -12, 11, 5); r('#26161f', 11, -12, 1, 24); });
  if (p.hand > 0) { const [u, v] = along(p.pull + RIM.hold, turn), off = 1 - p.hand; frame(u - off * 96, v + off * 60, () => { piece(g, w + (p.open ? '_open' : '_fist'), 0, 0); }); }
  g.restore();
  if (p.hit != null) { const t = time - p.hit; if (t < 0.18) { g.fillStyle = t < 0.08 ? '#fffbe0' : '#ffd070'; const r = 6 + t * 150; for (let i = 0; i < 8; i++) { const q = i * 0.785 + 0.3, m = 2 + (i % 2) * 2; g.fillRect(Math.round(RIM.edge[0] + Math.cos(q) * r), Math.round(RIM.edge[1] + Math.sin(q) * r), m, m); } } }
}
