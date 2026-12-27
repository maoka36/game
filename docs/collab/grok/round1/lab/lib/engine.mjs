import {
  MATERIALS_TABLE,
  BASE_12_MATERIAL_IDS,
  PLAYABLE_MATERIAL_IDS,
  TEN_SLOT_SAMPLES,
  ALLOY_RESEARCH_TABLE,
  CHARACTER_COMFORT,
  ORDER_SLIPS,
  expandRecipeToSlots,
} from '../../../../gemini/world/src/forge-data.js';
import {
  computeBilletMetrics,
  evaluateCharacterComfort,
  evaluateCraftOrder,
  evaluateTechniqueOutcome,
  checkHiddenPatternDiscovery,
  smeltAlloyPure,
  checkForgeMaterialAvailability,
  FORGE_PROFILES,
} from '../../../../gemini/world/src/forge-rules.js';
import {
  computeWielderCombatProfile,
  computeLiveStrikeDamage,
  simulateSparringTrial,
  createSeededRng,
  COMBAT_COEFFS,
} from '../../../../gemini/world/src/forge-combat.js';
import { evaluateFeatherOrder } from '../../../../gemini/world/src/pricing.js';

export {
  MATERIALS_TABLE,
  BASE_12_MATERIAL_IDS,
  PLAYABLE_MATERIAL_IDS,
  TEN_SLOT_SAMPLES,
  ALLOY_RESEARCH_TABLE,
  CHARACTER_COMFORT,
  ORDER_SLIPS,
  expandRecipeToSlots,
  computeBilletMetrics,
  evaluateCharacterComfort,
  evaluateCraftOrder,
  evaluateTechniqueOutcome,
  checkHiddenPatternDiscovery,
  smeltAlloyPure,
  checkForgeMaterialAvailability,
  FORGE_PROFILES,
  computeWielderCombatProfile,
  computeLiveStrikeDamage,
  simulateSparringTrial,
  createSeededRng,
  COMBAT_COEFFS,
  evaluateFeatherOrder,
};

export const MAT_ORDER = [...PLAYABLE_MATERIAL_IDS];
export const START_STOCK = Object.freeze({
  iron: 18, steel: 4, copper: 0, silver: 0, gold: 0, mithril: 0,
  redCopperSteel: 0, featherSteel: 0, goldGleamSteel: 0,
});
export const START_GOLD = 80;

export const STAGE_UNLOCKS = {
  start: ['iron', 'steel'],
  stage1: ['iron', 'steel'],
  stage2: ['iron', 'steel', 'copper', 'silver', 'gold', 'redCopperSteel'],
  stage3: [...PLAYABLE_MATERIAL_IDS],
  allPlayable: [...PLAYABLE_MATERIAL_IDS],
};

/** CASES.md 固定对照：函数输入样本，不是铁砧从初坯敲出来的实测轮廓。 */
export const REF_TECHNIQUE = Object.freeze({
  profileId: 'light',
  w: [14, 12, 6],
  len: 226,
  handle: 'wood',
  keepRidge: false,
  guardFold: 'standard',
  quenchScore: 0,
  honeScore: 0,
  quenchUnlocked: false,
  honeUnlocked: false,
  trimmedScrap: 0,
});

export function countsKey(counts) {
  return MAT_ORDER.map((id) => counts[id] || 0).join('-');
}

export function countsFromSlots(slots) {
  const counts = {};
  for (const id of slots) counts[id] = (counts[id] || 0) + 1;
  return counts;
}

export function validateCounts(counts, { allowed = PLAYABLE_MATERIAL_IDS, total = 10 } = {}) {
  if (!counts || typeof counts !== 'object') return { ok: false, reason: 'not_object' };
  let sum = 0;
  for (const [id, n] of Object.entries(counts)) {
    if (!allowed.includes(id)) return { ok: false, reason: 'unknown_or_locked', id };
    if (!Number.isInteger(n) || n < 0) return { ok: false, reason: 'not_nonneg_int', id, n };
    sum += n;
  }
  if (sum !== total) return { ok: false, reason: 'slot_sum', sum, total };
  return { ok: true, sum };
}

/** 严格十格：先校验再展开，禁止 expandRecipeToSlots 自动补铁或截断。 */
export function slotsFromCountsStrict(counts) {
  const v = validateCounts(counts);
  if (!v.ok) throw new Error(`invalid counts: ${JSON.stringify(v)}`);
  const slots = [];
  for (const id of MAT_ORDER) {
    const n = counts[id] || 0;
    for (let i = 0; i < n; i++) slots.push(id);
  }
  if (slots.length !== 10) throw new Error('slot length');
  return slots;
}

export function metricsFromCounts(counts) {
  return computeBilletMetrics(slotsFromCountsStrict(counts));
}

export function applyTechnique(metrics, tech = REF_TECHNIQUE) {
  return evaluateTechniqueOutcome({ metrics, ...tech });
}

export function makeItem(metrics, technique, handle = technique.handle || 'wood') {
  return {
    kind: 'sword',
    owner: 'warehouse',
    status: 'free',
    formed: technique.formed,
    weight: technique.finalWeight,
    sharpness: technique.finalSharpness,
    toughness: technique.finalToughness,
    steel: metrics.pureSteel,
    pureSteel: metrics.pureSteel,
    steelEquiv: metrics.steelEquiv,
    materialCounts: { ...metrics.counts },
    materialCost: metrics.materialCost,
    handle,
    technique,
    isPureGold: metrics.isPureGold,
    isPureMithril: metrics.isPureMithril,
  };
}

export function craftFromCounts(counts, tech = REF_TECHNIQUE) {
  const metrics = metricsFromCounts(counts);
  const technique = applyTechnique(metrics, tech);
  const item = makeItem(metrics, technique, tech.handle || 'wood');
  return { metrics, technique, item };
}

export function stockFits(stock, counts) {
  for (const [id, n] of Object.entries(counts)) {
    if ((n || 0) > (stock[id] || 0)) return false;
  }
  return true;
}

export function materialShortfall(stock, counts) {
  const missing = [];
  for (const id of MAT_ORDER) {
    const need = counts[id] || 0;
    const have = stock[id] || 0;
    if (need > have) missing.push({ id, need, have, lack: need - have });
  }
  return missing;
}

export function round2(x) {
  return Math.round(x * 100) / 100;
}

export function factorial(n) {
  let x = 1;
  for (let i = 2; i <= n; i++) x *= i;
  return x;
}

export function multinomial(counts, total = 10) {
  let den = 1;
  for (const id of MAT_ORDER) den *= factorial(counts[id] || 0);
  return factorial(total) / den;
}

export function* enumerateCounts(ids = MAT_ORDER, total = 10) {
  const n = ids.length;
  const cur = Array(n).fill(0);
  function* rec(i, left) {
    if (i === n - 1) {
      cur[i] = left;
      const counts = {};
      for (let k = 0; k < n; k++) if (cur[k]) counts[ids[k]] = cur[k];
      yield counts;
      return;
    }
    for (let v = 0; v <= left; v++) {
      cur[i] = v;
      yield* rec(i + 1, left - v);
    }
  }
  yield* rec(0, total);
}

export function binomial(n, k) {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

export function starsAndBars(slots, kinds) {
  return binomial(slots + kinds - 1, slots);
}
