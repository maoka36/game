// 街上那位艾琳，借来演几场戏：同一套图、同一套步态，只是由剧情走位。正式主线接的时候先把巡逻的那位停住，别让街上有两个她。
import data from '../../a09/cast/eileen/art.json';
import url from '../../a09/cast/eileen/art.png?inline';
import { createEileen, createGuard } from '../../a09/kit/eileen.js';
import { held } from './blade.js';

const img = Object.assign(new Image(), { src: url }); export const guardReady = () => img.decode();
// a.item：她带着的剑（没交剑之前是 null）；a.pose：{ arm:'hilt'|'hold'|'reach'|'salute', sword:'hip'|'hand'|'tilt'|'none', face, head }
// The same blue steel shield carried by the walking sprite, edge on the rim path.
export function drawShield(g) {
  const f = data.frames.shield_guard;
  g.drawImage(img, f.x, f.y, f.w, f.h, 206, -90, 120, 210);
}
export function dressGuard(a, calm) {
  if (a.guard) return a; const art = createEileen(img, data), walk = createGuard(data.stride); a.guard = walk; a.item = null; a.pose = null; let lx, ly, lt;
  a.draw = (g, x, y, t) => {
    const dt = lt == null ? 0 : Math.min(0.1, Math.max(0, t - lt)), dx = a.x - (lx ?? a.x), dy = (a.y - (ly ?? a.y)) / 0.86, d = Math.hypot(dx, dy); lx = a.x; ly = a.y; lt = t; walk.tick(dt);
    if (a.path && d > 0.01 && d < 14) walk.move(dx, dy); else { walk.rest(dt); if (!walk.walking) { const p = a.gait.pose; walk.look(p.dir, p.face > 0); } }
    const gait = walk.gait, front = gait.view === 'down' && gait.phase == null, p = front ? a.pose : null, f = a.fx || {};
    a.under?.(g, x, y, t); art.draw(g, x + (f.dx || 0), y + a.dy + (f.dy || 0), { gait, t: t + 1.7, calm, armed: !!a.item, shield: a.shield !== false, pose: { ...p, face: a.mood || p?.face, head: f.head || p?.head, chest: f.chest || 0 }, sword: a.item ? (q, o) => { q.save(); q.translate(o.x, o.y); held(q, a.item, o.kind === 'hip' ? 1.06 + 0.04 * (o.sway - 1) : o.kind === 'tilt' ? -1.2 : -1.98); q.restore(); } : null }); a.over?.(g, x, y, t);
  };
  return a;
}
