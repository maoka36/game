// 艾琳的绘制。只认脚底坐标和当前动作，不管巡逻、订单和存档。
//   drawEileenPatrolCanvas(ctx, { x, y, facing, pose, t, weapon, hasDeliveredSword })
// 其余参数可以不给：dir 'side'|'down'|'up'，phase 0–1 步态相位，gesture 'hilt'|'look'，calm 减少动态。
// weapon 为空、没有 itemId、或 hasDeliveredSword 为假：一律按普通执勤画，腰上没有剑。
import sheetSrc from './art/eileen.png?inline'; import E from './art/eileen.json';
const sheet = typeof Image === 'undefined' ? null : Object.assign(new Image(), { src: sheetSrc }), F = E.frames, N = E.steps;
export const EILEEN = E, eileenReady = () => !!sheet?.complete && sheet.naturalWidth > 0;
export const hasSword = (weapon, delivered) => !!(delivered && weapon && typeof weapon.itemId === 'string' && weapon.itemId);
export function drawEileenPatrolCanvas(ctx, { x, y, facing = 1, pose = 'idle', t = 0, weapon = null, hasDeliveredSword = false, dir = pose === 'walk' ? 'side' : 'down', phase, gesture = null, calm = false } = {}) {
  if (!eileenReady()) return false; const walk = pose === 'walk' || phase != null, p = phase ?? (t * 1.25) % 1, i = Math.floor(p * N + 1e-6) % N, flip = facing > 0;   // 原画朝左
  const breath = (d) => (!walk && !calm && Math.sin((t - d) * 2.1) > 0.25 ? 1 : 0), chest = breath(0), head = breath(0.16), body = walk ? dir + i : dir === 'down' ? 'look' : dir, src = body === 'look' && !calm && t % 4.3 < 0.13 ? 'look_blink' : body;
  const arm = !walk && gesture === 'hilt' ? 'hilt_arm' : !walk && gesture === 'hilt1' ? 'hilt1_arm' : (body === 'look' ? 'down' : body) + '_arm', [bx, by] = walk ? E.bob[dir][i] : [0, 0];
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1);
  const put = (n, dx, dy) => { const f = F[n]; if (f) ctx.drawImage(sheet, f.x, f.y, f.w, f.h, dx - f.ax, dy - f.ay, f.w, f.h); }, strip = (n, a, b, dy) => { const f = F[n], A = Math.max(0, a + f.ay), B = Math.min(f.h, b + f.ay); if (B > A) ctx.drawImage(sheet, f.x, f.y + A, f.w, B - A, -f.ax, A - f.ay + dy, f.w, B - A); };
  for (const layer of !walk && gesture === 'hilt' && dir !== 'up' ? E.order.hold : E.order[dir]) {   // 平时剑柄压在手臂前，扶剑时手盖在护手上
    if (layer === 'body') { if (walk || !(chest || head)) put(src, 0, 0); else { strip(src, -60, 40, 0); strip(src, -88, -60, chest); strip(src, -200, -88, head); } }
    else if (layer === 'arm') put(arm, 0, walk ? 0 : chest);
    else if (hasSword(weapon, hasDeliveredSword)) {   // 剑只在这里画一次；鞘随步子轻晃，橙穗晚半拍
      const h = E.anchors.hip[dir], sx = Math.round(h[0] + bx), sy = Math.round(h[1] + by), sw = walk && !calm ? 1 + Math.round(Math.sin(p * Math.PI * 4 - 0.8) * 0.9) : 1; put(`sword_${dir === 'up' ? 'up' : 'side'}${sw}`, sx, sy);
      const u = calm ? 0 : Math.round(Math.sin(walk ? p * Math.PI * 4 - 1.8 : t * 1.7) * (walk ? 1.3 : 0.6)), q = (c, a, b, w, k) => { ctx.fillStyle = c; ctx.fillRect(a, b, w, k); }, k = dir === 'up' ? 1 : -1, tx = sx + (dir === 'up' ? 6 : -7), ty = sy - 2;
      q('#26161f', tx - 2, ty - 2, 4, 5); q('#2fb8a8', tx - 1, ty - 1, 2, 3); q('#26161f', tx - 2 + u, ty + 3, 4, 8); q('#f08a2c', tx - 1 + u, ty + 3, 2, 7); q('#ffc061', tx - 1 + u, ty + 4, 1, 4);
      if (!calm && weapon.glow !== false && (t % 5) < 0.18) q('#ffffff', sx + 12 * -k * (dir === 'up' ? 0 : 1), sy + 14, 1, 3);
    }
  }
  ctx.restore(); return true;
}
// 近看用的整把剑
export function drawPatrolSword(ctx, x, y) { if (!eileenReady()) return false; const f = F.sword_big; ctx.drawImage(sheet, f.x, f.y, f.w, f.h, x, y, f.w, f.h); return [f.w, f.h]; }
