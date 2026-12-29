import {
  MATERIALS_TABLE,
  PLAYABLE_MATERIAL_IDS,
  TEN_SLOT_SAMPLES,
  ALLOY_RESEARCH_TABLE,
  CHARACTER_COMFORT,
  ORDER_SLIPS,
  expandRecipeToSlots,
} from '../../../gemini/world/src/forge-data.js';
import {
  computeBilletMetrics,
  evaluateCharacterComfort,
  evaluateCraftOrder,
  evaluateTechniqueOutcome,
  checkHiddenPatternDiscovery,
  smeltAlloyPure,
  checkForgeMaterialAvailability,
  FORGE_PROFILES,
} from '../../../gemini/world/src/forge-rules.js';
import {
  computeWielderCombatProfile,
  computeLiveStrikeDamage,
  simulateSparringTrial,
  createSeededRng,
  COMBAT_COEFFS,
} from '../../../gemini/world/src/forge-combat.js';
import { evaluateFeatherOrder } from '../../../gemini/world/src/pricing.js';
import { orderQuote } from '../../../gemini/world/src/forge-quote.js';

export {
  MATERIALS_TABLE,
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
  orderQuote,
};

export const MAT_ORDER = [...PLAYABLE_MATERIAL_IDS];
export const START_STOCK = Object.freeze({
  iron: 18, steel: 4, copper: 0, silver: 0, gold: 0, mithril: 0,
  redCopperSteel: 0, featherSteel: 0, goldGleamSteel: 0,
});
export const START_GOLD = 80;
export const HANDLES = ['wood', 'leather'];

export function countsKey(counts) {
  return MAT_ORDER.map((id) => counts[id] || 0).join('-');
}

export function countsFromSlots(slots) {
  const counts = {};
  for (const id of slots) counts[id] = (counts[id] || 0) + 1;
  return counts;
}

export function metricsFromCounts(counts) {
  return computeBilletMetrics(expandRecipeToSlots(counts));
}

export function consignPrice(cost, grade) {
  return Math.max(48, Math.round((cost || 80) * 1.15 + (grade || 0) * 14));
}

export function formedItem(metrics, extras = {}) {
  return {
    kind: 'sword',
    owner: extras.owner || 'warehouse',
    formed: extras.formed !== false,
    weight: extras.weight ?? metrics.weight,
    steel: metrics.pureSteel,
    pureSteel: metrics.pureSteel,
    steelEquiv: metrics.steelEquiv,
    handle: extras.handle || 'wood',
    materialCounts: metrics.counts,
    materialCost: metrics.materialCost,
    grade: extras.grade ?? 0,
    isPureGold: metrics.isPureGold,
    sharpness: extras.sharpness ?? metrics.sharpness,
    toughness: extras.toughness ?? metrics.toughness,
    technique: extras.technique,
  };
}

export function visitTenSlot(fn, materialIds = PLAYABLE_MATERIAL_IDS) {
  const slots = [];
  let checked = 0;
  function visit(start) {
    if (slots.length < 10) {
      for (let i = start; i < materialIds.length; i++) {
        slots.push(materialIds[i]);
        visit(i);
        slots.pop();
      }
      return;
    }
    checked += 1;
    fn(slots, checked);
  }
  visit(0);
  return checked;
}

export function stockFits(stock, counts) {
  for (const [id, n] of Object.entries(counts || {})) {
    if ((stock[id] || 0) < n) return false;
  }
  return true;
}

export function cloneStock(stock) {
  return { ...START_STOCK, ...stock };
}
