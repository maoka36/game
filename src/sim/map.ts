export interface Pt { x: number; y: number }

export const PATH: Pt[] = [
  { x: 80, y: 60 }, { x: 80, y: 215 }, { x: 640, y: 215 }, { x: 640, y: 405 },
  { x: 80, y: 405 }, { x: 80, y: 595 }, { x: 640, y: 595 }, { x: 640, y: 785 }, { x: 190, y: 785 },
];
const segs = PATH.slice(1).map((p, i) => {
  const a = PATH[i];
  return { a, b: p, len: Math.hypot(p.x - a.x, p.y - a.y) };
});
export const PATH_LEN = segs.reduce((s, g) => s + g.len, 0);

export function pointAt(d: number): Pt {
  let left = Math.max(0, d);
  for (const s of segs) {
    if (left <= s.len) {
      const t = left / s.len;
      return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t };
    }
    left -= s.len;
  }
  return { ...PATH[PATH.length - 1] };
}

const COLS = [195, 305, 415, 525];
const ROWS = [310, 500, 690];
export const SLOTS: Pt[] = ROWS.flatMap(y => COLS.map(x => ({ x, y })));
/** 同一排左右相邻的摊位编号 */
export const neighbors = (i: number): number[] =>
  [i % 4 > 0 ? i - 1 : -1, i % 4 < 3 ? i + 1 : -1].filter(n => n >= 0);
