// 哈克。候选造型，待审：换人时只换 art/cast 里 hark 开头的帧和下面的 HAND，剧情代码不用动。
import { fig, small, sizeOf } from './kit.js';
import { held } from './blade.js';
import { PALM, PRESENT } from './handoff.js';

// 每个姿势里手在哪儿、剑朝哪边（以脚底为原点，面朝左）
export const HAND = { hark_take: PALM, hark_sight: [-5, -82, 3.44], hark_grip: [-33, -66, -1.75] };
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
      const name = a.pose || (p.dir === 'side' ? 'hark' : p.dir === 'up' ? 'hark_up' : 'hark_front'), H = HAND[name], w = a.item && H, out = a.pose && flip;      // out：转身把剑递给另一边，柄朝外
      // 掂量时肩、手腕和剑一起动，脚留在原地。
      const lift = w ? a.lift : 0;
      x += f.dx || 0; y += f.dy || 0;
      fig.draw(g, sizeOf(name) ? name : 'hark', x, y, { flip, head: f.head || null, chest: (f.chest || 0) + lift, t, seed: 5, calm });
      if (w) {      // 掌心托着时剑在手上面；看刃和试握时手在剑外面
        g.save();
        g.translate(Math.round(x + (out ? -H[0] : H[0])), Math.round(y + H[1] + lift));
        held(g, a.item, (out ? PRESENT : H[2]) + a.tilt); g.restore();
        if (sizeOf(name + '_hands')) small(g, name + '_hands', x, y, flip); if (name === 'hark_grip') small(g, 'hark_fist', x, y, flip);
      }
    }
    a.over?.(g, x, y, t);
  };
  return a;
}
