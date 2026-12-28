// 人物绘制的包装：每种表情拼一整张人物图，动作、呼吸、眨眼都走原来的代码，所以脸不会和身子错开。
import { createCast as make } from '../../pixel/pixel-actors.js'; import png from './art/faces.png?inline'; import M from './art/faces.json'; import { mood } from './mood.js';
export * from '../../pixel/pixel-actors.js';
const patch = new Image(); patch.src = png; const SHEETS = new Map(), WHO = [['ella', /^ella(_|$)/], ['bran', /^bran(_|$)/]];
// 按需拼：第一次用到某种表情才画，铺内、街上、屋里共用同一张
function sheetOf(src, P, face) {
  if (SHEETS.has(face)) return SHEETS.get(face); if (!src.complete || !src.naturalWidth || !patch.complete || !patch.naturalWidth) return null;
  const c = document.createElement('canvas'); c.width = src.naturalWidth; c.height = src.naturalHeight; const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  for (const v in M) { const set = M[v].faces[face]; if (!set) continue; for (const n in M[v].at) { const q = set[n.endsWith('_blink') ? 'blink' : 'all'], f = P[n], [ox, oy] = M[v].at[n]; if (q && f) g.drawImage(patch, q[0], q[1], q[2], q[3], f.x + ox + q[4], f.y + oy + q[5], q[2], q[3]); } }
  SHEETS.set(face, c); return c;
}
export function createCast(g, sheet, P) {
  const plain = make(g, sheet, P); if (!P.ella_down) return plain; const casts = new Map();
  const on = (name) => { const who = WHO.find((w) => w[1].test(name))?.[0], face = who && mood.get(who); if (!face) return plain; let c = casts.get(face); if (!c) { const s = sheetOf(sheet, P, face); if (!s) return plain; casts.set(face, c = make(g, s, P)); } return c; };
  const cast = { ...plain }; for (const k of ['blit', 'idle', 'draw']) cast[k] = (name, ...a) => on(name)[k](name, ...a);
  return cast;
}
