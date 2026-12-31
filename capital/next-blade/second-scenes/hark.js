// 哈克。候选造型，待审：换人时只换 art/cast 里 hark 开头的帧和下面的 HAND，剧情代码不用动。
import { fig, small, sizeOf } from './kit.js';
import { held } from './blade.js';

// 每个姿势里手在哪儿、剑朝哪边（以脚底为原点，面朝左）
export const HAND = { hark_take: [-24, -52, 3.05], hark_sight: [-20, -72, 3.05], hark_grip: [-22, -56, -2.1] };
const STEP = 46;      // 走一个来回（两步）的路程
export function dressHark(a, calm) {
  if (a.hark) return a; a.hark = true; a.item = null; a.pose = null; a.tilt = 0; a.lift = 0; let lx, ly, dist = 0;
  a.draw = (g, x, y, t) => {
    const d = Math.hypot(a.x - (lx ?? a.x), a.y - (ly ?? a.y)); lx = a.x; ly = a.y; const go = !!a.path && d > 0.01 && d < 14; dist = go ? dist + d : 0; const p = a.gait.pose, f = a.fx || {}, flip = p.dir === 'side' && p.face > 0; a.under?.(g, x, y, t);
    if (go) {      // 长大衣盖到小腿，走路只见靴子前后换：靴子、衣摆、身子三层
      const k = dist / STEP * Math.PI * 2, base = p.dir === 'side' ? 'hark_side' : p.dir === 'up' ? 'hark_up' : 'hark_front', bob = Math.round(Math.abs(Math.cos(k)) * 1.4), s = flip ? -1 : 1;
      for (const [o, far] of [[Math.PI, 1], [0, 0]]) { const u = Math.cos(k + o), v = Math.max(0, -Math.sin(k + o)); if (p.dir === 'side') small(g, 'hark_boot_side', x + s * (-u * 9 + (far ? 1 : -1)), y - v * 4 - far, flip); else small(g, 'hark_boot', x + (far ? -6 : 6), y - v * 3 - (u > 0) * 1, !!far); }
      small(g, base + '_coat', x, y - bob, flip);
    } else {
      const name = a.pose || (p.dir === 'side' ? 'hark' : p.dir === 'up' ? 'hark_up' : 'hark_front'), H = HAND[name], w = a.item && H;
      if (w && name !== 'hark_grip') { g.save(); g.translate(Math.round(x + H[0]), Math.round(y + H[1] + a.lift)); held(g, a.item, H[2] + a.tilt); g.restore(); }
      fig.draw(g, sizeOf(name) ? name : 'hark', x + (f.dx || 0), y + (f.dy || 0), { flip: flip && !a.pose, head: f.head || null, chest: f.chest || 0, t, seed: 5, calm });
      if (w && name === 'hark_grip') { g.save(); g.translate(Math.round(x + H[0]), Math.round(y + H[1] + a.lift)); held(g, a.item, H[2] + a.tilt); g.restore(); small(g, 'hark_fist', x + H[0], y + H[1] + a.lift); }
    }
    a.over?.(g, x, y, t);
  };
  return a;
}
