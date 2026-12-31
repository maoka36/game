// 从矿石到剑: the approved ore-to-sword sketch (docs/collab/p01/forge-lab/claude/smelt-hammer.html)
// as plain data. Every sword, first or fiftieth, goes through the same four jobs:
// skim the melt, hammer the billet, grind the edge, drop the hilt parts.
// No drawing, no timers and no world state here, so a billet can be saved after any gesture.
import { FORGE_PROFILES, evaluateTechniqueOutcome } from './forge-rules.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round = (v, n = 2) => Number(v.toFixed(n));
const sum = a => a.reduce((x, y) => x + y, 0);

// The two approved outlines. T: half width at root, belly and point. L: finished length.
export const FORM = {
  broad: { name: '阔刃剑', T: [15, 14, 9], L: 160 },
  willow: { name: '柳叶剑', T: [10, 12.5, 6], L: 174 },
};
export const formOf = profileId => (FORGE_PROFILES[profileId]?.grip === 'two' ? 'broad' : 'willow');
export const BASE = [23, 22, 20];
export const SEG_AT = [0.14, 0.5, 0.86];
export const HEAVY_MS = 220;
export const BOIL = 0.86;      // hotter than this and the water tears the skin of the blade
export const EDGE_CELLS = 32;
export const MAX_REHEATS = 2;
export const MAX_LOSS = 2;     // the trimming limit evaluateTechniqueOutcome enforces
export const PARTS = ['guard', 'grip', 'pommel'];
const LOSS = { gray: 0.4, burn: 0.05, fold: 0.4, reheat: 0.6, regrind: 0.2, remelt: 1 };

// Saved with the billet: a reload must not reroll the slag or the bright spot.
function rnd(c) {
  c.n = (c.n + 0x6d2b79f5) | 0;
  let t = Math.imul(c.n ^ (c.n >>> 15), 1 | c.n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Iron is soft and dirty, steel is hard and takes a thinner edge.
export function newCraft({ metrics, profileId = 'light', seed = 1, easy = false, luck = 0.4, handle = 'leather' }) {
  const c = {
    v: 1, n: seed | 0, stage: 'smelt', profileId, form: formOf(profileId), easy, handle,
    base: metrics.weight, hard: round(clamp((metrics.sharpness - 14) / 28, 0.3, 0.75)), loss: 0,
    deep: [], up: [], took: 0, gray: 0, dirty: 0,
    w: [...BASE], heat: 1, spots: [], cracks: [], folds: 0, reheats: 0, light: 0, heavy: 0, luckOdds: luck, luck: null,
    quench: null, edge: null, redo: 0, tier: 0, part: 0, off: [0, 0, 0], good: 0, slipped: false,
  };
  const slag = easy ? 9 : 10 + Math.round((metrics.counts.iron || 0) * 0.6 + (metrics.counts.copper || 0) * 0.4);
  const gray = Math.round(slag * (easy ? 0.25 : 0.42));
  // Black slag floats first. The grey pieces that hold good metal sit at the bottom.
  c.deep = [...Array(slag - gray).fill(0), ...Array(gray).fill(1)];
  c.up = c.deep.splice(0, 5);
  return c;
}
// A billet saved by the previous three-button anvil keeps its shape and simply goes on here.
export function craftFromOldAnvil(sim, options) {
  const c = newCraft(options), old = FORGE_PROFILES[c.profileId].targetW, T = FORM[c.form].T;
  c.stage = 'hammer'; c.deep = []; c.up = [];
  if (Array.isArray(sim?.w) && sim.w.length === 3 && sim.w.every(Number.isFinite)) c.w = sim.w.map((v, i) => round(clamp(v / old[i] * T[i], 3.5, 24)));
  if (Number.isFinite(sim?.temp)) c.heat = clamp(sim.temp / 100, 0.2, 1);
  return c;
}
const STAGES = new Set(['smelt', 'hammer', 'grind', 'fit']);
export function validCraft(c) {
  return !!c && c.v === 1 && STAGES.has(c.stage) && !!FORM[c.form] && !!FORGE_PROFILES[c.profileId] &&
    Array.isArray(c.w) && c.w.length === 3 && c.w.every(Number.isFinite) && Number.isFinite(c.heat) &&
    [c.deep, c.up, c.spots, c.cracks, c.off].every(Array.isArray) && (c.stage !== 'grind' || c.edge?.length === EDGE_CELLS);
}
export const weightOf = c => round(c.base - c.loss);
const metalOf = c => 14 * weightOf(c) / c.base;
const lose = (c, v) => { c.loss = round(clamp(c.loss + v, 0, MAX_LOSS)); };

/* ---- 熔炼 ---- */
export function skim(c, index) {
  const [kind] = c.up.splice(index, 1);
  if (kind === undefined) return null;
  c.took += 1;
  if (kind) { c.gray += 1; lose(c, LOSS.gray); }
  return kind ? 'gray' : 'black';
}
export function sink(c, index) { const [kind] = c.up.splice(index, 1); if (kind !== undefined) c.deep.unshift(kind); }
export function blow(c) {
  if (c.deep.length) { c.up.push(c.deep.shift()); return true; }
  lose(c, LOSS.burn);
  return false;
}
export const slagLeft = c => c.deep.length + c.up.length;
export function pour(c) {
  c.dirty = slagLeft(c); c.up = []; c.deep = [];
  cast(c);
}
function cast(c) {
  const n = Math.min(c.easy ? 4 : 8, Math.round(c.dirty / 1.5));
  Object.assign(c, { stage: 'hammer', w: [...BASE], heat: 1, spots: [], cracks: [], folds: 0, reheats: 0, luck: null });
  for (let i = 0; i < n; i++) c.spots.push({ t: round(0.08 + 0.84 * (i + 0.2 + rnd(c) * 0.6) / n), u: round((rnd(c) - 0.5) * 1.1), hp: 2 });
  if (rnd(c) < c.luckOdds) c.luck = { t: round(0.25 + rnd(c) * 0.5), u: round((rnd(c) - 0.5) * 0.7), hp: 2, seed: round(rnd(c) * 99), out: false };
}
// Two reheats used up and still no sword: melt it down and pour again, one part lighter.
export function remelt(c) { lose(c, LOSS.remelt); cast(c); }

/* ---- 锻打 ---- */
const mix = (w, t) => {
  const [a, b, d] = SEG_AT, e = x => (1 - Math.cos(x * Math.PI)) / 2;
  return t < a ? w[0] : t > d ? w[2] : t < b ? w[0] + (w[1] - w[0]) * e((t - a) / (b - a)) : w[1] + (w[2] - w[1]) * e((t - b) / (d - b));
};
// Broad: straight sides and a round point. Willow: narrow waist, full belly, long point.
export const ideal = {
  broad: t => (t < 0.76 ? 15 - 2.6 * Math.sin(t / 0.76 * 1.57) : 12.4 * clamp((1 - t) / 0.24, 0, 1) ** 0.62),
  willow: t => (t < 0.56 ? 9.6 + 2.9 * (1 - Math.cos(clamp((t - 0.12) / 0.44, 0, 1) * Math.PI)) / 2 : 12.5 * clamp(1 - Math.max(0, (t - 0.56) / 0.44) ** 1.55, 0, 1) ** 0.92),
};
export function widthAt(w, t, form) {
  const T = FORM[form].T, ra = w.map((v, i) => v / T[i]), b = clamp((sum(ra) / 3 - 1.06) / 0.55, 0, 1), p = ideal[form](t);
  return mix(ra, t) * (p + (mix(T, t) - p) * b);
}
export const fullLength = c => FORM[c.form].L * metalOf(c) / 14;
export const lengthOf = c => clamp(fullLength(c) * sum(FORM[c.form].T) / sum(c.w), 40, 184);
export const fitOf = c => Math.round(clamp(100 - 2.9 * sum(c.w.map((v, i) => Math.abs(v - FORM[c.form].T[i]))), 0, 100));
export const formed = c => fitOf(c) >= 65;
const heatPower = q => (q > 0.5 ? 1 : q > 0.25 ? 0.75 : 0.45);
// A spot sits on the billet in sketch pixels, so reach is measured the way a finger sees it.
export const placeOf = (c, s, w = c.w, len = lengthOf(c)) => ({ x: s.u * widthAt(w, s.t, c.form) * 0.9, y: s.t * len });
const nearest = (c, list, x, y) => {
  let best = -1, far = 1e9;
  list.forEach((s, i) => { const p = placeOf(c, s), d = Math.hypot(p.x - x, p.y - y); if (d < far) { far = d; best = i; } });
  return [best, far];
};
// x, y: where the finger came down, measured from the middle of the blade's root.
export function strike(c, x, y, heavy) {
  const [spot, far] = nearest(c, c.spots, x, y), [, glow] = c.luck && !c.luck.out ? nearest(c, [c.luck], x, y) : [0, 1e9];
  let event = '';
  if (glow < (heavy ? 14 : 12) && glow < far) {
    if (heavy) { c.luck = null; event = 'luck-lost'; }
    else if (--c.luck.hp <= 0) { c.luck.out = true; event = 'luck-out'; } else event = 'luck-soft';
  } else if (spot >= 0 && far < (heavy ? 17 : 13)) {
    const s = c.spots[spot];
    if (heavy) { c.spots.splice(spot, 1); c.cracks.push({ t: s.t, u: s.u }); event = 'crack'; }
    else if (--s.hp <= 0) { c.spots.splice(spot, 1); event = 'spot-out'; } else event = 'spot-soft';
  }
  const T = FORM[c.form].T, t = clamp(y / lengthOf(c), 0.02, 0.98), power = (heavy ? 4.2 : 1.8) * heatPower(c.heat);
  c.w = c.w.map((v, i) => {
    // The first billet forgives: blows soften as they reach the white line.
    const soft = c.easy ? clamp((v - T[i] + (heavy ? 2.4 : 1.6)) / 5, 0.1, 1) : 1;
    return round(Math.max(3.5, v - power * soft * Math.exp(-(((t - SEG_AT[i]) / 0.27) ** 2))));
  });
  c.heat = round(Math.max(0.04, c.heat - (heavy ? 0.13 : 0.075) * (c.easy ? 0.7 : 1)), 3);
  c[heavy ? 'heavy' : 'light'] += 1;
  return event;
}
export function fold(c) {
  if (c.heat < 0.3) return false;
  c.w = c.w.map(v => round(Math.min(24, v + 4.5)));
  c.spots = c.spots.slice(0, Math.floor(c.spots.length * 0.3)); c.cracks = [];
  if (c.luck && !c.luck.out) c.luck.t = round(1 - c.luck.t * 0.8);
  c.folds += 1; lose(c, LOSS.fold); c.heat = round(Math.max(0.04, c.heat - 0.2), 3);
  return true;
}
export function reheat(c) {
  if (c.heat > 0.9 || c.reheats >= MAX_REHEATS) return false;
  c.heat = 1; c.reheats += 1; lose(c, LOSS.reheat);
  return true;
}
// A tap uses the familiar water bath. A deliberate plunge can be timed by
// watching the steam. Timing can improve the edge but never erase a hot crack.
export const STEAM_START = 32, STEAM_END = 76;
export function steamStage(ticks) {
  if (ticks == null || ticks < 8) return 'auto';
  return ticks < STEAM_START ? 'early' : ticks <= STEAM_END ? 'fine' : 'late';
}
export function quenchBlade(c, ticks) {
  if (!formed(c)) return false;
  c.quench = { heat: c.heat, boil: c.heat > BOIL };
  const steam = steamStage(ticks);
  if (steam !== 'auto') c.quench.steam = steam;
  c.edge = Array(EDGE_CELLS).fill(0); c.stage = 'grind';
  return true;
}

/* ---- 开刃 ---- */
// Harder metal and hotter water take a thinner edge before it curls.
export const edgeLimit = c => 2.05 + 0.95 * clamp((c.quench?.heat ?? c.heat) * (0.5 + c.hard), 0, 1);
// `start` is the edge as this push began: one push takes off at most one layer.
export function grindAt(c, t, start) {
  const at = clamp(t, 0, 1) * EDGE_CELLS - 0.5;
  for (let i = 0; i < EDGE_CELLS; i++) c.edge[i] = round(Math.min(start[i] + 1, c.edge[i] + 0.12 * Math.exp(-((i - at) ** 2) / 5.1)), 3);
  return c.edge[clamp(Math.round(at), 0, EDGE_CELLS - 1)];
}
export function regrind(c) { c.edge.fill(0); c.redo += 1; lose(c, LOSS.regrind); }
export function edgeOf(c) {
  const e = c.edge, lim = edgeLimit(c); if (!e) return { keen: 1, thin: 0, burr: 0, mean: 0, low: 0 };
  return {
    keen: sum(e.map(v => (v > lim ? 0.3 : v <= 1 ? v : 1 + (v - 1) * 0.9))) / e.length,
    thin: sum(e.map(v => Math.max(0, Math.min(v, lim) - 1))) / e.length,
    burr: e.filter(v => v > lim).length / e.length, mean: sum(e) / e.length, low: Math.min(...e),
  };
}

/* ---- 落柄 ---- */
export function startFit(c, metrics) { c.stage = 'fit'; c.part = 0; c.off = [0, 0, 0]; c.good = 0; c.slipped = false; const g = shapeOf(c, metrics).grade; c.tier = g > 2 ? 2 : g > 0 ? 1 : 0; }
export function dropPart(c, x) {
  const a = Math.abs(x);
  if (a > 14) { c.slipped = true; return 'miss'; }
  if (a <= 5) { c.good += 1; c.part += 1; return 'true'; }
  c.off[c.part] = Math.sign(x) * (a < 9 ? 2 : 4);
  return 'crooked';
}
export function knockPart(c, side) {
  const was = Math.sign(c.off[c.part]); let v = clamp(c.off[c.part] - side * 2, -6, 6);
  if (Math.sign(v) === -was) v = 0;
  c.off[c.part] = v;
  if (!v) c.part += 1;
  return !v ? 'true' : side === was ? 'closer' : 'worse';
}
export const leavePart = c => { c.part += 1; };
export const fitBonus = c => (c.good === 3 && !c.slipped ? 1 : 0) - c.off.filter(Boolean).length;

/* ---- what all of it did to the sword ---- */
export function marksOf(c) {
  const q = c.quench?.heat ?? c.heat, boil = c.quench ? c.quench.boil : q > BOIL, E = edgeOf(c), fit = fitOf(c);
  const timed = c.quench?.steam === 'fine' && q >= .25 && !boil ? 1 : 0;
  const sharp = timed + 17 * (q - 0.5) * (0.75 + 0.5 * c.hard) + (fit - 90) * 0.05 - c.reheats + (E.keen - 1) * 6;
  const tough = timed - 13 * (q - 0.5) * (0.7 + 0.6 * c.hard) - c.spots.length * 1.4 - c.cracks.length * 4 - c.reheats * 2 + c.folds * 1.5
    - (boil ? 6 : 0) - (100 - fit) * 0.06 - E.thin * 4 - E.burr * 8 - c.redo + fitBonus(c)
    + c.loss * 2.5; // lost metal is already charged by the shared weight rule
  const cap = c.cracks.length || boil ? 1 : c.spots.length > 2 || E.burr > 0.04 || c.off.some(Boolean) ? 2 : 3;
  return { fit, sharp: round(clamp(sharp, -9, 9), 1), tough: round(clamp(tough, -14, 8 + c.loss * 2.5), 1), cap };
}
// The shared evaluator still owns grade, durability, crit and repair cost.
export function shapeOf(c, metrics, extra = {}) {
  const p = FORGE_PROFILES[c.profileId], T = FORM[c.form].T, q = c.quench?.heat, E = edgeOf(c), cover = c.edge ? sum(c.edge.map(v => Math.min(1, v))) / c.edge.length : 0;
  return evaluateTechniqueOutcome({
    metrics, profileId: c.profileId, w: c.w.map((v, i) => round(v / T[i] * p.targetW[i])), len: round(lengthOf(c) / FORM[c.form].L * p.targetLen),
    quenchScore: q === undefined ? 0 : c.quench.boil ? 55 : Math.round(clamp(98 - Math.abs(q - 0.55) * 85, 55, 98)),
    honeScore: cover < 0.1 ? 0 : Math.round(clamp(50 + 48 * cover - E.burr * 60, 40, 98)),
    keepRidge: !!c.ridge, guardFold: c.guard || 'standard',
    handle: c.handle, trimmedScrap: c.loss, craft: marksOf(c), ...extra,
  });
}
// Three things the client cares about. Weight is the order's hard rule, the other two are wishes.
export function wishesOf(metrics, order, profileId) {
  const two = formOf(profileId) === 'broad', max = order?.maxWeight, min = order?.minWeight;
  return [
    { key: 'sharp', name: '锋利', goal: Math.round(metrics.sharpness + (two ? -2 : 3)), sign: 1 },
    { key: 'tough', name: '韧性', goal: Math.round(metrics.toughness - (two ? 1 : 5)), sign: 1 },
    { key: 'weight', name: '重量', goal: two ? min ?? round(metrics.weight - 2) : max ?? metrics.weight, sign: two ? 1 : -1,
      ...(min > 0 && max > 0 ? { range: min+'–'+max, min, max } : {}) },
  ];
}
export function wishStatus(c, metrics, wishes) {
  const t = shapeOf(c, metrics), now = { sharp: Math.round(t.finalSharpness), tough: Math.round(t.finalToughness), weight: t.finalWeight };
  return wishes.map(w => ({ ...w, now: now[w.key], ok: w.range ? now[w.key] >= w.min && now[w.key] <= w.max : w.sign > 0 ? now[w.key] >= w.goal : now[w.key] <= w.goal }));
}
// Everything the painter needs to draw this exact blade again, on a shelf or in a hand.
export function lookOf(c) {
  const T = FORM[c.form].T;
  return {
    v: 1, form: c.form, w: c.w.map((v, i) => round(T[i] * (1 + (v / T[i] - 1) * 0.45))), L: Math.round(clamp(lengthOf(c) * 1.12, 90, 180)),
    spots: c.spots.map(({ t, u }) => ({ t, u })), cracks: c.cracks.map(({ t, u }) => ({ t, u })), folds: c.folds,
    luck: c.luck?.out ? { t: c.luck.t, u: c.luck.u, seed: c.luck.seed } : null,
    hot: (c.quench?.heat ?? 0.5) > 0.5, boil: !!c.quench?.boil, th: (c.edge || Array(EDGE_CELLS).fill(1)).map(v => round(v, 1)), lim: round(edgeLimit(c)),
    tier: c.tier, off: [...c.off],
  };
}
export function heatWord(q) { return q > BOIL ? '白亮' : q > 0.62 ? '金黄' : q > 0.42 ? '橙红' : q > 0.22 ? '暗红' : '发黑'; }
// The short true history of this sword, shown once it is finished and kept with it.
export function historyOf(c) {
  const E = edgeOf(c), lines = [`拨掉 ${c.took} 块渣，敲了 ${c.light + c.heavy} 锤${c.folds ? `，对折 ${c.folds} 次` : ''}${c.reheats ? `，回炉 ${c.reheats} 次` : ''}`];
  const fine = c.quench?.steam === 'fine' && c.quench.heat >= .25 && !c.quench.boil;
  if (c.quench) lines.push(`${heatWord(c.quench.heat)}时入水，${fine ? '汽细提剑，利韧各增一点' : c.quench.boil ? '太烫，炸出了裂纹' : c.quench.heat > 0.55 ? '偏锋利' : c.quench.heat < 0.42 ? '偏韧' : '利韧各半'}`);
  lines.push(E.mean < 0.35 ? '几乎没开刃' : E.burr ? '刃有一段磨卷了' : E.thin > 0.7 ? '刃磨得很薄' : E.thin > 0.2 ? '刃磨得偏薄' : '刃留得厚');
  if (c.cracks.length) lines.push(`留着 ${c.cracks.length} 道裂口`); else if (c.spots.length) lines.push(`留着 ${c.spots.length} 个黑点`);
  const bent = c.off.filter(Boolean).length; lines.push(bent ? `柄上有 ${bent} 件没扶正` : c.good === 3 && !c.slipped ? '三件柄都一次落正' : '柄装正了');
  if (c.luck?.out) lines.push('化开了亮点，长出自己的花纹');
  return lines;
}
const NAMES = ['剑根', '剑腹', '剑尖'];
export function hammerHint(c) {
  const T = FORM[c.form].T, d = c.w.map((v, i) => v - T[i]), most = d.indexOf(Math.max(...d)), fit = fitOf(c), out = c.reheats >= MAX_REHEATS;
  if (fit < 65 && sum(c.w) < sum(T) - 2) return c.heat < 0.3 ? (out ? { key: 'dead', text: '太薄，也折不动了。化掉重打吧' } : { key: 'reheat', text: '敲得太薄。先回炉，再往上划，对折补厚' }) : { key: 'fold', text: '敲得太薄。往上划，对折补厚' };
  if (c.cracks.length && c.heat < .3 && out) return formed(c)
    ? {key:'dunk',text:'有裂纹。入水留着用，或化掉重打。'}
    : {key:'dead',text:'铁冷了，没法焊裂口。化掉重打吧。'};
  if (c.cracks.length) return c.heat < 0.3 && !out ? { key: 'reheat', text: '铁凉了折不动。先回炉，再对折焊裂口' } : c.heat >= 0.3 ? { key: 'fold', text: '裂了。往上划，对折能焊回去' } : { key: 'dunk', text: '裂口焊不上了。能收工就收工' };
  if (fit >= 88) return c.heat > BOIL ? { key: 'hot', text: '形够了，但太烫。再轻敲两下让它暗一点' } : { key: 'dunk', text: '形够了。按住剑往下拖，入水' };
  if (c.spots.length && c.light + c.heavy > 0) return { key: 'spot', text: '黑点是没拨净的渣。轻点两下，挤出来' };
  if (c.heat < 0.25) return fit >= 65 ? { key: 'dunk', text: '铁发暗了。回炉再修，或者就这样入水' } : out ? { key: 'dead', text: '敲不动，也没法再回炉了。化掉重打' } : { key: 'reheat', text: '铁发暗，敲不太动了。回炉烧亮' };
  if (fit >= 65) return { key: 'dunk', text: `能入水了，${NAMES[most]}还能再收` };
  return { key: 'shape', text: `${NAMES[most]}还厚，往白线里收` };
}
