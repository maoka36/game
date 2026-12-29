// The hands-on forge, as plain data. Every sword, first or fiftieth, runs through these
// functions. No drawing, no timers and no world state here, so a billet can be saved after
// any blow and picked up again.
import { FORGE_PROFILES, evaluateTechniqueOutcome } from './forge-rules.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round = (v, n = 2) => Number(v.toFixed(n));

export const SEG_AT = [0.14, 0.5, 0.86]; // root, belly, tip along the blade
export const HEAVY_MS = 260;
export const CLAY_CELLS = 24;
export const HONE_CELLS = 10;
export const BOIL = 0.86;      // hotter than this and the water tears the skin of the blade
export const MAX_LOSS = 2;     // the same trimming limit evaluateTechniqueOutcome enforces
export const TURNS = { leather: 6, wood: 2 };
const LOSS = { gray: 0.2, burn: 0.05, fold: 0.3, reheat: 0.2 };

// Saved with the billet: a reload must not reroll the slag or the bright spot.
function rnd(c) {
  c.n = (c.n + 0x6d2b79f5) | 0;
  let t = Math.imul(c.n ^ (c.n >>> 15), 1 | c.n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// What the chosen metal feels like: iron is soft and dirty, steel is clean and stubborn.
export function billetFeel(metrics) {
  return {
    hard: round(clamp((metrics.sharpness - 16) / 24, 0.12, 0.9)),
    slag: 6 + Math.round((metrics.counts.iron || 0) * 0.8 + (metrics.counts.copper || 0) * 0.5),
  };
}

export function newCraft({ metrics, profileId = 'light', seed = 1, easy = false, clay = false, hone = false, luck = 0 }) {
  const feel = billetFeel(metrics);
  const c = {
    v: 1, n: seed | 0, stage: 'smelt', profileId, easy, canClay: clay, canHone: hone,
    base: metrics.weight, hard: feel.hard, loss: 0,
    deep: [], up: [], took: 0, gray: 0,
    w: [...(FORGE_PROFILES[profileId] || FORGE_PROFILES.light).initW], heat: 1,
    spots: [], cracks: [], folds: 0, reheats: 0, light: 0, heavy: 0, luckOdds: luck, luck: null,
    clay: null, quench: null, hone: null, grip: null, turns: 0,
  };
  const total = easy ? 8 : feel.slag;
  const gray = Math.round(total * (easy ? 0.25 : 0.4));
  // Dirty slag floats first. The grey pieces that hold good metal sit at the bottom.
  c.deep = [...Array(total - gray).fill(0), ...Array(gray).fill(1)];
  c.up = c.deep.splice(0, 5);
  return c;
}

// A draft saved by the previous three-button anvil keeps its shape and simply goes on here.
export function craftFromOldAnvil(sim, options) {
  const c = newCraft(options);
  c.stage = 'hammer'; c.deep = []; c.up = [];
  if (Array.isArray(sim?.w) && sim.w.length === 3 && sim.w.every(Number.isFinite)) c.w = sim.w.map(v => clamp(v, 3.5, 34));
  if (Number.isFinite(sim?.temp)) c.heat = clamp(sim.temp / 100, 0.2, 1);
  c.light = Number(sim?.lightStrikes) || 0; c.heavy = Number(sim?.heavyStrikes) || 0;
  return c;
}

const STAGES = new Set(['smelt', 'hammer', 'clay', 'wipe', 'hone', 'grip', 'stamp']);
export function validCraft(c) {
  return !!c && c.v === 1 && STAGES.has(c.stage) && !!FORGE_PROFILES[c.profileId] &&
    Array.isArray(c.w) && c.w.length === 3 && c.w.every(Number.isFinite) && Number.isFinite(c.heat) &&
    [c.deep, c.up, c.spots, c.cracks].every(Array.isArray);
}

export const profileOf = c => FORGE_PROFILES[c.profileId] || FORGE_PROFILES.light;
export const weightOf = c => round(c.base - c.loss);
const lose = (c, v) => { c.loss = round(clamp(c.loss + v, 0, MAX_LOSS)); };

/* ---- crucible ---- */
export function skim(c, index) {
  const [kind] = c.up.splice(index, 1);
  if (kind === undefined) return null;
  c.took += 1;
  if (kind) { c.gray += 1; lose(c, LOSS.gray); }
  return kind ? 'gray' : 'black';
}
export function blow(c) {
  if (c.deep.length) { c.up.push(c.deep.shift()); return true; }
  lose(c, LOSS.burn);
  return false;
}
export const slagLeft = c => c.deep.length + c.up.length;
export function pour(c) {
  const n = Math.min(6, Math.ceil(slagLeft(c) * 0.6));
  c.spots = [];
  for (let i = 0; i < n; i++) c.spots.push({ t: round(0.1 + 0.8 * (i + 0.2 + rnd(c) * 0.6) / n), u: round((rnd(c) - 0.5) * 1.1), hp: 2 });
  if (rnd(c) < c.luckOdds) c.luck = { t: round(0.28 + rnd(c) * 0.44), u: round((rnd(c) - 0.5) * 0.7), hp: 2, seed: round(rnd(c) * 99), out: false };
  c.up = []; c.deep = [];
  c.stage = 'hammer';
}

/* ---- anvil ---- */
// The blade's half width at any point. The tip is drawn out only as far as it has been hammered thin.
export function widthAt(w, t, grip = 'one') {
  const [a, b, d] = SEG_AT;
  const ease = k => (1 - Math.cos(k * Math.PI)) / 2;
  const v = t < a ? w[0] : t > d ? w[2] : t < b ? w[0] + (w[1] - w[0]) * ease((t - a) / (b - a)) : w[1] + (w[2] - w[1]) * ease((t - b) / (d - b));
  // A heavy blade keeps its width and ends in a short chisel point. A light one tapers early.
  const from = grip === 'two' ? 0.86 : 0.74, power = grip === 'two' ? 1.25 : 1.6;
  const drawn = clamp((20 - w[2]) / (grip === 'two' ? 9 : 12), 0, 1), end = clamp((t - from) / (1 - from), 0, 1);
  return v * (1 - drawn * end ** power);
}
export function lengthOf(c) {
  const p = profileOf(c), sum = a => a[0] + a[1] + a[2];
  return round(p.targetLen * sum(p.targetW) / sum(c.w) * (weightOf(c) / c.base), 1);
}
export function shapeOf(c, metrics, extra = {}) {
  return evaluateTechniqueOutcome({
    metrics, profileId: c.profileId, w: c.w, len: lengthOf(c),
    quenchScore: c.quench?.score || 0, honeScore: honeScore(c), handle: c.grip || 'wood',
    trimmedScrap: c.loss, craft: marksOf(c), ...extra,
  });
}
const heatPower = q => (q > 0.5 ? 1 : q > 0.25 ? 0.7 : 0.35);
const nearest = (list, t, u, reach) => {
  let best = -1, dist = reach;
  list.forEach((s, i) => { const d = Math.hypot((s.t - t) * 9, (s.u - u) * 0.9); if (d < dist) { dist = d; best = i; } });
  return best;
};
// One blow lands exactly where the finger did. `u` is -1 at the left edge, 1 at the right.
export function strike(c, t, u, heavy) {
  const target = profileOf(c).targetW, power = (heavy ? 4.6 : 2.1) * (1.15 - 0.5 * c.hard) * heatPower(c.heat);
  let thin = false;
  c.w = c.w.map((v, i) => {
    const spare = v - target[i];
    // Light blows settle on the line. Heavy ones keep going and can ruin it.
    const grip = heavy ? clamp((spare + (c.easy ? 3 : 6)) / 7, c.easy ? 0.12 : 0.35, 1) : clamp((spare + 1.2) / 3.4, 0.12, 1);
    const next = Math.max(3.5, v - power * grip * Math.exp(-(((t - SEG_AT[i]) / 0.24) ** 2)));
    if (next < target[i] - 3 && next < v - 0.4) thin = true;
    return round(next);
  });
  c.heat = round(Math.max(0.05, c.heat - (heavy ? 0.07 : 0.042)), 3);
  c[heavy ? 'heavy' : 'light'] += 1;

  const lucky = c.luck && !c.luck.out && nearest([c.luck], t, u, 1.05) === 0, spot = nearest(c.spots, t, u, heavy ? 1.15 : 1.05);
  if (lucky && (spot < 0 || nearest([c.luck, c.spots[spot]], t, u, 2) === 0)) {
    if (heavy) { c.luck = null; return 'luck-lost'; }
    if (--c.luck.hp <= 0) { c.luck.out = true; return 'luck-out'; }
    return 'luck-soft';
  }
  if (spot >= 0) {
    const s = c.spots[spot];
    if (heavy) { c.spots.splice(spot, 1); c.cracks.push({ t: s.t, u: s.u }); return 'crack'; }
    if (--s.hp <= 0) { c.spots.splice(spot, 1); return 'spot-out'; }
    return 'spot-soft';
  }
  return thin ? 'thin' : 'plain';
}
export function fold(c) {
  if (c.heat < 0.3) return 'cold';
  c.w = c.w.map(v => round(Math.min(26, v + 4.2)));
  const had = c.spots.length + c.cracks.length;
  c.spots = c.spots.slice(0, Math.floor(c.spots.length * 0.34)).map(s => ({ ...s, t: round(1 - s.t * 0.8), hp: 2 }));
  c.cracks = [];
  if (c.luck && !c.luck.out) c.luck.t = round(1 - c.luck.t * 0.8);
  c.folds += 1;
  lose(c, LOSS.fold);
  c.heat = round(Math.max(0.05, c.heat - 0.16), 3);
  return had ? 'mended' : 'folded';
}
export function reheat(c) {
  if (c.heat > 0.92) return false;
  c.heat = 1; c.reheats += 1; lose(c, LOSS.reheat);
  return true;
}

/* ---- clay, water, stone ---- */
export function paintClay(c, t, v) {
  c.clay ||= Array(CLAY_CELLS).fill(null);
  const i = clamp(Math.floor(t * CLAY_CELLS), 0, CLAY_CELLS - 1), k = round(clamp(v, 0.12, 0.96));
  c.clay[i] = k;
  for (const j of [i - 1, i + 1]) if (j >= 0 && j < CLAY_CELLS) c.clay[j] = c.clay[j] == null ? k : round((c.clay[j] + k) / 2);
}
export const clayDone = c => !!c.clay && c.clay.every(v => v != null);
export function quenchBlade(c) {
  const q = c.heat, boil = q > BOIL;
  c.quench = { heat: q, boil, score: boil ? 55 : Math.round(clamp(98 - Math.abs(q - 0.62) * 85, 55, 98)) };
  if (c.clay && !clayDone(c)) c.clay = null;
  c.stage = c.clay ? 'wipe' : c.canHone ? 'hone' : 'grip';
  return c.quench;
}
export function honeAt(c, side, t) {
  c.hone ||= [Array(HONE_CELLS).fill(0), Array(HONE_CELLS).fill(0)];
  const i = clamp(Math.floor(t * HONE_CELLS), 0, HONE_CELLS - 1);
  c.hone[side][i] = round(Math.min(2, c.hone[side][i] + 0.34));
  return c.hone[side][i];
}
export function honeScore(c) {
  if (!c.hone) return 0;
  const cells = c.hone.flat(), done = cells.reduce((s, v) => s + Math.min(1, v), 0) / cells.length;
  if (done < 0.05) return 0;
  const burnt = cells.filter(v => v > 1.75).length;
  return Math.round(clamp(55 + 43 * done - burnt * 1.5, 55, 98));
}

/* ---- what all of it did to the sword ---- */
export function marksOf(c) {
  const q = c.quench;
  let sharp = 0, tough = -c.spots.length - c.cracks.length * 3 - c.reheats + Math.min(2, c.folds);
  if (q) {
    sharp += (q.heat - 0.5) * 8 - (q.boil ? 2 : 0);
    tough += (0.5 - q.heat) * 8 - (q.boil ? 4 : 0);
    if (clayDone(c)) {
      const cover = c.clay.reduce((s, v) => s + v, 0) / c.clay.length;
      sharp += 1 + (0.5 - cover) * 6;
      tough += 1 + (cover - 0.35) * 6;
    }
  }
  return {
    sharp: round(clamp(sharp, -6, 6), 1), tough: round(clamp(tough, -8, 6), 1),
    cap: c.cracks.length || q?.boil ? 0 : c.spots.length > 2 ? 1 : 3,
  };
}
// Everything the painter needs to draw this exact blade again, on a shelf or in a hand.
export function lookOf(c) {
  return {
    v: 1, w: c.w.map(v => round(v, 1)), len: lengthOf(c), folds: c.folds,
    spots: c.spots.map(({ t, u }) => ({ t, u })), cracks: c.cracks.map(({ t, u }) => ({ t, u })),
    heat: round(c.quench?.heat ?? 0.5), boil: !!c.quench?.boil,
    clay: clayDone(c) ? [...c.clay] : null,
    luck: c.luck?.out ? { t: c.luck.t, u: c.luck.u, seed: c.luck.seed } : null,
    honed: honeScore(c) > 0,
  };
}
export function heatWord(q) {
  return q > BOIL ? '白亮' : q > 0.62 ? '金黄' : q > 0.42 ? '橙红' : q > 0.22 ? '暗红' : '发黑';
}
// The short true history of this sword, shown once it is finished and kept with it.
export function historyOf(c) {
  const lines = [];
  lines.push(`拨渣 ${c.took} 块${c.gray ? `，灰渣带走 ${round(c.gray * LOSS.gray, 1)} 料` : ''}`);
  lines.push(`重锤 ${c.heavy}，轻锤 ${c.light}${c.folds ? `，对折 ${c.folds}` : ''}${c.reheats ? `，回炉 ${c.reheats}` : ''}`);
  if (c.quench) lines.push(`${heatWord(c.quench.heat)}入水，${c.quench.boil ? '水炸了纹' : c.quench.heat > 0.55 ? '偏利' : c.quench.heat < 0.4 ? '偏韧' : '利韧各半'}`);
  if (c.cracks.length) lines.push(`留着 ${c.cracks.length} 道裂口`);
  else if (c.spots.length) lines.push(`留着 ${c.spots.length} 个黑点`);
  if (c.luck?.out) lines.push('化开一处亮纹');
  return lines;
}

// Exactly one next thing to do. Rescue advice appears only after something needs rescuing.
export function hammerHint(c, tech) {
  const names = ['剑根', '剑腹', '剑尖'], target = profileOf(c).targetW, diff = c.w.map((v, i) => v - target[i]);
  const most = diff.indexOf(Math.max(...diff)), thin = Math.min(...diff) < -3.2;
  if (c.cracks.length) return c.heat < 0.3 ? { key: 'cold-crack', text: '先回炉烧亮，再往上划，把裂口折进去' } : { key: 'fold', text: '裂了。往上划，对折焊合' };
  if (c.light + c.heavy === 0) return { key: 'start', text: '往虚线里收。点是轻锤，按住再松是重锤' };
  if (thin) return { key: 'fold', text: '有一段太薄。往上划，对折补厚' };
  if (c.heat < 0.2 && tech.fit < 88) return { key: 'reheat', text: tech.formed ? '铁发黑了，能收工。想再改就回炉' : '铁发黑，敲不动了。回炉' };
  if (tech.formed && c.heat > BOIL) return { key: 'hot', text: '形够了，就是太烫。让它暗一点再入水' };
  if (tech.fit >= 88) return { key: 'dunk', text: '形够了。按住剑，往下拖进水里' };
  if (c.spots.length && c.light + c.heavy > 1) return { key: 'spot', text: '黑点是没拨净的渣。轻点两下挤出来' };
  if (tech.formed) return { key: 'dunk', text: `能入水了。${names[most]}也还能再收` };
  return { key: 'shape', text: `${names[most]}还厚，往那儿落锤` };
}
