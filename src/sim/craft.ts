import {
  ADDITIVES, ASSEMBLE, BASE_CRIT, BASE_CRIT_DMG, BASE_DUR, BLOCK, CRIT_GAIN, CRYSTAL_MULT, Elem, FORGE_ODDS, GRADES, HeroDef, INLAY_MULT,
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

export interface ForgeOddsOpts {
  stepCount?: number;
  pity?: number;
  failStreak?: number;
  safe?: boolean;
  allMachine?: boolean;
  avgOverride?: number;
}
export interface ForgeOdds {
  avg: number;
  eff: number;
  maxGrade: number;
  ceilingTip: string;
  fail: number;
  grades: number[];
  cracked: boolean;
}
export type RolledOutcome = { failed: true } | { failed: false; grade: number };

export function avgQualityOf(cells: Cell[]) {
  return cells.length ? cells.reduce((a, c) => a + c.q, 0) / cells.length : 1;
}

/** 计算本炉的真实出货概率：fail + sum(grades) === 1，显示与摇奖共用同一结果 */
export function forgeOdds(spec: Pick<Spec, 'kind' | 'route' | 'cells' | 'scores'>, opts: ForgeOddsOpts = {}): ForgeOdds {
  const list = ROUTES[spec.route].steps.map(s => spec.scores[s]).filter((x): x is number => x !== undefined);
  const avg = opts.avgOverride ?? (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 75);
  const mat = mainMaterial(spec.cells);
  const avgQ = avgQualityOf(spec.cells);
  const steps = opts.stepCount ?? (list.length || ROUTES[spec.route].steps.length);
  const cracked = spec.route === 'metal' && spec.scores.quench !== undefined && spec.scores.quench <= 40;

  let maxGrade = 4;
  let ceilingTip = '稀有工艺，最高可冲传说';
  if (opts.allMachine) {
    maxGrade = 2;
    ceilingTip = '全机器代工稳出货，最高精品（亲手做可冲神器）';
  } else if (spec.route === 'metal') {
    if (steps <= 3) {
      maxGrade = 2;
      ceilingTip = '未解锁淬火与开刃，最高可出精品';
    } else if (steps === 4) {
      if (mat.star >= 2) {
        maxGrade = 3;
        ceilingTip = '稀有金属但未开刃，最高可出神器';
      } else {
        maxGrade = 2;
        ceilingTip = '未解锁开刃，1★ 材料最高可出精品';
      }
    } else if (mat.star >= 2 || avgQ >= FORGE_ODDS.rareQuality) {
      maxGrade = 4;
      ceilingTip = '全工序 + 稀有/极品用料，最高可冲传说';
    } else {
      maxGrade = 3;
      ceilingTip = '五步齐全，最高可冲神器（换二星料或极品成色可冲传说）';
    }
  }

  const streak = opts.failStreak ?? 0;
  let fail = 0;
  if (!opts.safe && !opts.allMachine && spec.route !== 'gem' && streak < FORGE_ODDS.failStreakSafe) {
    if (avg < FORGE_ODDS.failZeroAt || cracked) {
      const baseFail = avg >= FORGE_ODDS.failZeroAt ? 0
        : avg >= FORGE_ODDS.failMidAt
          ? ((FORGE_ODDS.failZeroAt - avg) / (FORGE_ODDS.failZeroAt - FORGE_ODDS.failMidAt)) * FORGE_ODDS.failMidRate
          : FORGE_ODDS.failMidRate + (FORGE_ODDS.failMidAt - avg) * FORGE_ODDS.failSlopeLow;
      const qAdj = FORGE_ODDS.qualityFail[Math.max(0, Math.min(4, Math.round(avgQ)))];
      const cAdj = cracked ? FORGE_ODDS.crackFail : 0;
      fail = clamp(baseFail + qAdj + cAdj, 0, FORGE_ODDS.failMax);
      if (streak === 1) fail *= FORGE_ODDS.failStreakMult;
    }
  }

  const stepOff = spec.route === 'metal' ? (FORGE_ODDS.stepOffset[Math.min(5, Math.max(3, steps))] ?? 0) : 0;
  const pity = clamp(opts.pity ?? 0, 0, FORGE_ODDS.pityMax);
  const eff = avg + stepOff + (avgQ - 1) * FORGE_ODDS.qualityStep + pity;
  const denom = 2 * FORGE_ODDS.sigma * FORGE_ODDS.sigma;
  const raw = FORGE_ODDS.centers.map((c, i) => (i > maxGrade ? 0 : Math.exp(-((eff - c) ** 2) / denom)));
  const rawSum = raw.reduce((a, b) => a + b, 0) || 1;
  let best = 0;
  for (let i = 1; i < raw.length; i++) if (raw[i] > raw[best]) best = i;
  const pruned = raw.map((w, i) => (i !== best && w / rawSum < 0.005 ? 0 : w));
  const sum = pruned.reduce((a, b) => a + b, 0) || 1;
  const grades = pruned.map(w => (w / sum) * (1 - fail));
  return { avg, eff, maxGrade, ceilingTip, fail, grades, cracked };
}

/** 按 forgeOdds 摇出最终结果：炸炉或对应品级 */
export function rollForgeOutcome(odds: ForgeOdds, rand: () => number): RolledOutcome {
  let r = rand();
  if (r < odds.fail) return { failed: true };
  r -= odds.fail;
  let last = 0;
  for (let i = 0; i < odds.grades.length; i++) {
    if (odds.grades[i] > 0) last = i;
    if ((r -= odds.grades[i]) < 0) return { failed: false, grade: i };
  }
  return { failed: false, grade: last };
}

export function forge(spec: Spec, uid = 0, forcedGrade?: number): Gear {
  const { scores, kind, route } = spec;
  const base = baseOf(spec);
  const list = ROUTES[route].steps.map(s => scores[s]).filter((x): x is number => x !== undefined);
  const avg = list.reduce((a, b) => a + b, 0) / list.length;
  const grade = forcedGrade ?? gradeOf(avg);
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
