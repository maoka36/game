import {
  ADDITIVES, ASSEMBLE, BASE_CRIT, BASE_CRIT_DMG, BASE_DUR, BLOCK, CRIT_GAIN, CRYSTAL_MULT, Elem, GRADES, HeroDef, INLAY_MULT,
  JUDGES, KINDS, Kind, LETTERS, MACHINE_SCORE, MAT, Material, NO_TOUGH, OVER_MAX, OVER_PENALTY, QUALITY, RANKS, ROUTES, Route, Step, TIGHT,
} from './data';

export interface Cell { mat: string; q: number }
export interface Spec {
  kind: Kind; route: Route; cells: Cell[];
  scores: Partial<Record<Step, number>>;
  handle: string; inlay: string | null; adds: string[];
}
export interface Gear extends Spec {
  uid: number; name: string; avg: number; grade: number; power: number; weight: number; dur: number;
  crit: number; critDmg: number; block: number; speedMult: number;
  elem: Elem | null; elemMult: number; tight: number; main: string;
}

const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));

// ---------- 每一步怎么打分 ----------
export const HEAT_GOAL = 3, HEAT_LIMIT = 8;
export const scoreHeat = (gold: number, white: number) => clamp((gold / HEAT_GOAL) * 100 - white * 20);
export const HIT = { perfect: 0.1, good: 0.22 };
export const HITS = 8;
export const judgeHit = (off: number) => (Math.abs(off) <= HIT.perfect ? 100 : Math.abs(off) <= HIT.good ? 70 : 30);
export const hitCount = (heat: number) => HITS + (heat >= 90 ? 2 : heat < 60 ? -1 : 0);
export const scoreHammer = (hits: number[]) => clamp(hits.reduce((a, b) => a + b, 0) / HITS);
export const CRACK_AT = 3.2 / 3;
export const scoreQuench = (t: number, target: number) => (t > target * CRACK_AT ? 40 : clamp((t / target) * 100));
export const scoreAssemble = (twist: number, slam: number) =>
  ASSEMBLE.base + ASSEMBLE.twist * clamp(twist, 0, 1) + ASSEMBLE.slam * clamp(slam, 0, 1);

export const judge = (score: number) => JUDGES.find(j => score >= j.min)!;
export const gradeOf = (avg: number) => GRADES.reduce((g, x, i) => (avg >= x.min ? i : g), 0);
export function letter(table: keyof typeof RANKS, v: number) {
  const r = RANKS[table];
  let i = 0;
  while (i + 1 < r.length && v >= r[i + 1] - 1e-9) i++;
  return LETTERS[i];
}

/** 坩埚里哪种金属最多就按哪种的方式做，一样多按更重的 */
export function mainMaterial(cells: Cell[]): Material {
  const n: Record<string, number> = {};
  cells.forEach(c => (n[c.mat] = (n[c.mat] ?? 0) + 1));
  return Object.keys(n).map(id => MAT[id]).sort((a, b) => n[b.id] - n[a.id] || b.weight - a.weight || b.power - a.power)[0];
}
export function neededCells(kind: Kind, mat: Material) { return mat.route === 'metal' ? KINDS[kind].cells : mat.need; }

/** 配料决定的基础攻击（防御）和重量 */
export function baseOf(spec: Pick<Spec, 'kind' | 'route' | 'cells'>) {
  const { kind, route, cells } = spec;
  if (!cells.length) return { power: 0, weight: 0 };
  let power: number, weight: number;
  if (route === 'metal') {
    power = cells.reduce((a, c) => a + MAT[c.mat].power * QUALITY[c.q].mult, 0);
    weight = cells.reduce((a, c) => a + MAT[c.mat].weight, 0);
  } else {
    const mat = MAT[cells[0].mat];
    const share = KINDS[kind].cells / 10; // 头盔只有一半大
    power = (mat.power * share * cells.reduce((a, c) => a + QUALITY[c.q].mult, 0)) / cells.length;
    weight = Math.round(mat.weight * share);
  }
  return { power: KINDS[kind].defense ? power / 2 : power, weight };
}

/** 三类做法里，各步骤对应同样的三个属性 */
const ROLE: Record<Route, { power: Step; tough: Step }> = {
  metal: { power: 'hammer', tough: 'quench' },
  gem: { power: 'carve', tough: 'light' },
  beast: { power: 'fit', tough: 'bind' },
};

export function forge(spec: Spec, uid = 0): Gear {
  const { scores, kind, route } = spec;
  const base = baseOf(spec);
  const list = ROUTES[route].steps.map(s => scores[s]).filter((x): x is number => x !== undefined);
  const avg = list.reduce((a, b) => a + b, 0) / list.length;
  const grade = gradeOf(avg);
  const gm = GRADES[grade].mult;
  const asm = scores.assemble ?? 0;
  const tight = TIGHT.findIndex(t => asm >= t.min);
  const power01 = (scores[ROLE[route].power] ?? 0) / 100;
  const tough = scores[ROLE[route].tough];
  const sharp = (scores.grind ?? 0) / 100;
  const mat = mainMaterial(spec.cells);
  const has = (id: string) => spec.adds.includes(id);
  const def = KINDS[kind].defense;
  const inlay = spec.inlay === 'icegem' ? 'ice' : spec.inlay === 'firegem' ? 'fire' : null;
  return {
    ...spec, uid, avg, grade, tight, main: mat.id, weight: base.weight,
    name: `${mat.name}${KINDS[kind].name}`,
    power: Math.round(base.power * power01 * gm * TIGHT[tight].power * (has('shell') ? 1.05 : 1)),
    dur: Math.round(BASE_DUR * (tough === undefined ? NO_TOUGH : tough / 100) * gm * TIGHT[tight].dur
      * (spec.handle === 'bone' ? 1.2 : 1) * (has('slimegel') ? 1.15 : 1)),
    crit: def ? 0 : BASE_CRIT + CRIT_GAIN * sharp + (mat.crit ?? 0) + (has('fang') ? 0.05 : 0),
    critDmg: def ? 0 : BASE_CRIT_DMG + (spec.handle === 'copper' ? 0.2 : 0) + (has('firefly') ? 0.1 : 0),
    block: def ? BLOCK[kind as 'chest' | 'helmet'][0] + BLOCK[kind as 'chest' | 'helmet'][1] * sharp : 0,
    speedMult: spec.handle === 'leather' ? 1.1 : 1,
    elem: mat.elem ?? inlay,
    elemMult: mat.elem ? CRYSTAL_MULT : inlay ? INLAY_MULT : 1,
  };
}

export const overweight = (weight: number, cap: number) => Math.max(0, weight - cap);
export const slowdown = (weight: number, cap: number) => 1 - Math.min(OVER_MAX, overweight(weight, cap) * OVER_PENALTY);
export const attackSpeed = (h: HeroDef, g: Pick<Gear, 'weight' | 'speedMult'> | null) =>
  h.atkSpeed * (g ? slowdown(g.weight, h.power) * g.speedMult : 1);
/** 战力 = 攻击 × 攻速 ×（1 + 暴击率 ×（暴击伤害 - 1））；防具直接用防御 */
export const might = (h: HeroDef, g: Gear) =>
  Math.round(KINDS[g.kind].defense ? g.power * (1 + g.block) : g.power * attackSpeed(h, g) * (1 + g.crit * (g.critDmg - 1)));
export const additiveName = (id: string) => ADDITIVES.find(a => a.id === id)!.name;

/** 量产线出货的平均分和评级 */
export const lineAverage = (levels: number[], assemble: number) =>
  (levels.reduce((a, l) => a + MACHINE_SCORE[l], 0) + assemble) / (levels.length + 1);
