// 盾沿机位的画法，芬恩和艾琳共用：底图（人和盾）→ 剑 → 鞘 → 手。路线都读 rim.js。
import { piece, shake } from './kit.js';
import { RIM, along, slant } from './rim.js';
import { flat } from './blade.js';
const SKIN = { finn: ['#ffd2b8', '#f0a78c', '#ffe6d4'], eileen: ['#dcdfe8', '#9a9fb4', '#fbfbfe'] };
const ELBOW = { eileen: [80, 170] };      // 她的袖口比芬恩低一点
export const GUARD = 94;      // 平放的剑图里，护手中线离左边多远
// p：{ who:'finn'|'eileen', item, pull, turn, hand 0..1, open, hit }
export function paintRim(g, p, time, calm) {
  const w = p.who || 'finn', j = p.hit != null && !calm ? Math.round(shake(time - p.hit, 3, 46, 9)) : 0, turn = p.turn || 0, a = slant(turn), c = flat(p.item), [x, y] = along(p.pull, turn); g.imageSmoothingEnabled = false;
  g.save(); g.translate(j, -Math.abs(j >> 1)); piece(g, p.hand > 0 ? w + '_plate_arm' : w + '_plate', 0, 0);
  const frame = (px, py, fn) => { g.save(); g.translate(Math.round(px), Math.round(py)); g.rotate(a); fn(); g.restore(); };
  // 鞘口以下整段刃都在鞘内，异形刃也不应从鞘边穿出来。
  frame(x, y, () => {
    g.beginPath(); g.rect(-GUARD, -c.height / 2, GUARD + p.pull, c.height); g.clip();
    g.drawImage(c, -GUARD, -Math.round(c.height / 2));
  });
  frame(...RIM.hip, () => { const L = w === 'eileen' ? ['#e6c878', '#a87a34', '#2c3560', '#1d2344', '#141833'] : ['#d6a45c', '#94602e', '#6b4028', '#4c2a1e', '#331b16']; const r = (k, ...q) => { g.fillStyle = k; g.fillRect(...q); };
    r('#26161f', 1, -12, 150, 24); r(L[2], 2, -11, 149, 22); r(L[3], 2, 1, 149, 10); r(L[4], 2, 8, 149, 3); r('#26161f', -1, -13, 13, 26); r(L[1], 0, -12, 11, 24); r(L[0], 0, -12, 11, 5); r('#26161f', 11, -12, 1, 24); });
  if (p.hand > 0) {      // 前臂从手肘接到拳头：手到哪儿，胳膊跟到哪儿
    const [ex, ey] = ELBOW[w] || RIM.elbow, [u, v] = along(p.pull + RIM.hold, turn), hx = ex + 26 + (u - ex - 26) * p.hand, hy = ey + 24 + (v - ey - 24) * p.hand, b = Math.atan2(hy - ey, hx - ex), L = Math.hypot(hx - ex, hy - ey) - 40, T = SKIN[w];
    g.save(); g.translate(ex, ey); g.rotate(b); const x0 = w === 'eileen' ? 10 : -4, len = L + 4 - x0; if (len > 0) { g.fillStyle = '#26161f'; g.fillRect(x0, -12, len, 24); g.fillStyle = T[0]; g.fillRect(x0, -11, len, 22); g.fillStyle = T[1]; g.fillRect(x0, 3, len, 8); g.fillStyle = T[2]; g.fillRect(x0, -11, len, 3); }
    if (w === 'eileen') { for (const [r, c] of [[13, '#1a2150']]) { g.fillStyle = c; for (let j = -r; j <= r; j++) { const n = Math.floor(Math.sqrt(r * r - j * j)); g.fillRect(-n, j, n * 2, 1.6); } } const R = (k, ...q) => { g.fillStyle = k; g.fillRect(...q); }; R('#1a1428', 11, -13, 6, 26); R('#e6c060', 12, -12, 4, 24); R('#a8762e', 12, 4, 4, 8); }      // 袖口和金边盖住手肘，抬手时不露方头
    g.restore();
    g.save(); g.translate(Math.round(hx), Math.round(hy)); g.rotate(b); piece(g, w + '_fist', 0, 0); g.restore();
  }
  g.restore();
  if (p.hit != null) { const t = time - p.hit; if (t < 0.18) { g.fillStyle = t < 0.08 ? '#fffbe0' : '#ffd070'; const r = 6 + t * 150; for (let i = 0; i < 8; i++) { const q = i * 0.785 + 0.3, m = 2 + (i % 2) * 2; g.fillRect(Math.round(RIM.edge[0] + Math.cos(q) * r), Math.round(RIM.edge[1] + Math.sin(q) * r), m, m); } } }
}
