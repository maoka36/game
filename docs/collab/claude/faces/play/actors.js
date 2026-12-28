// 人物绘制的包装：每种表情拼一整张人物图，动作、呼吸、眨眼都走原来的代码，所以脸不会和身子错开。
import { createCast as make } from '../../pixel/pixel-actors.js'; import png from './art/faces.png?inline'; import M from './art/faces.json'; import { mood } from './mood.js';
export * from '../../pixel/pixel-actors.js';
const patch = new Image(); patch.src = png; const SHEETS = new Map(), VIEW = {}, PERSON = { ella: 'smith', ryan: 'smith' };
for (const v in M) for (const n in M[v].at) VIEW[n] = v;
const person = (name) => { const w = name.split('_')[0]; return PERSON[w] || w; };
// 按需拼：第一次用到某种表情才画；同一张人物图（P）铺内、街上、屋里共用
function sheetOf(src, P, face) {
  let mine = SHEETS.get(P); if (!mine) SHEETS.set(P, mine = new Map()); if (mine.has(face)) return mine.get(face);
  if (!src.complete || !src.naturalWidth || !patch.complete || !patch.naturalWidth) return null;
  const c = document.createElement('canvas'); c.width = src.naturalWidth; c.height = src.naturalHeight; const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  for (const n in VIEW) { const { faces, at } = M[VIEW[n]], q = faces[face]?.[n.endsWith('_blink') ? 'blink' : 'all'], f = P[n]; if (q && f) g.drawImage(patch, q[0], q[1], q[2], q[3], f.x + at[n][0] + q[4], f.y + at[n][1] + q[5], q[2], q[3]); }
  mine.set(face, c); return c;
}
export function createCast(g, sheet, P) {
  const plain = make(g, sheet, P), casts = new Map(), KNOWN = new Set(Object.keys(P).filter((n) => VIEW[n]).map((n) => n.split('_')[0])); if (!KNOWN.size) return plain;
  // 原来就有的那张脸（多半是笑）没有贴片，直接用原图，不另占内存
  const drawn = {}; for (const n in P) if (VIEW[n]) for (const [k, q] of Object.entries(M[VIEW[n]].faces)) if (q.all) (drawn[k] ||= new Set()).add(n.split('_')[0]);
  const on = (name) => { const w = name.split('_')[0]; if (!KNOWN.has(w)) return plain; const face = mood.get(person(name)); if (!face || !drawn[face]?.has(w)) return plain; let c = casts.get(face); if (!c) { const s = sheetOf(sheet, P, face); if (!s) return plain; casts.set(face, c = make(g, s, P)); } return c; };
  const cast = { ...plain }; for (const k of ['blit', 'idle', 'draw']) cast[k] = (name, ...a) => on(name)[k](name, ...a);
  return cast;
}
