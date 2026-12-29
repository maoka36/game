// Group E helpers. Every verdict comes from the live rule modules.
// This file does not reimplement weight, steel, grip, or payment formulas.
import {
  BRAN_FIRST_ORDER,
  ORDER_SLIPS,
  PLAYABLE_MATERIAL_IDS,
  expandRecipeToSlots,
} from '../../../gemini/world/src/forge-data.js';
import {
  FORGE_PROFILES,
  checkForgeMaterialAvailability,
  computeBilletMetrics,
  evaluateCraftOrder,
  evaluateTechniqueOutcome,
} from '../../../gemini/world/src/forge-rules.js';
import { MAX_LOSS } from '../../../gemini/world/src/craft-rules.js';
import { orderQuote } from '../../../gemini/world/src/forge-quote.js';
import { bookPlans } from '../../../gemini/world/src/recipe-book.js';

export const MATERIAL_IDS = PLAYABLE_MATERIAL_IDS;
export const MIX_COUNT = 43758;
export const HANDLES = ['wood', 'leather'];
export const GRIPS = [
  { key: 'one', grip: 'one', profileId: 'light' },
  { key: 'two', grip: 'two', profileId: 'armorPiercer' },
  { key: 'none', grip: undefined, profileId: null },
];

export const REAL_ORDERS = [
  ...Object.values(ORDER_SLIPS),
  BRAN_FIRST_ORDER,
];

export const NEW_SAVE_STOCK = Object.freeze({
  iron: 18, steel: 4, copper: 0, silver: 0, gold: 0, mithril: 0,
  redCopperSteel: 0, featherSteel: 0, goldGleamSteel: 0,
});

export function slotsFromCounts(counts) {
  return expandRecipeToSlots(counts);
}

export function metricsOf(slots) {
  return computeBilletMetrics(slots);
}

export function previewItem({ metrics, grip, handle }) {
  const item = {
    kind: 'sword',
    status: 'free',
    formed: true,
    weight: metrics.weight,
    steel: metrics.pureSteel,
    pureSteel: metrics.pureSteel,
    steelEquiv: metrics.steelEquiv,
    handle,
    materialCounts: metrics.counts,
  };
  if (grip !== undefined) item.grip = grip;
  return item;
}

export function finishedTechnique(metrics, profileId, handle, trimmedScrap) {
  const prof = FORGE_PROFILES[profileId] || FORGE_PROFILES.light;
  return evaluateTechniqueOutcome({
    metrics,
    profileId: prof.id,
    w: [...prof.targetW],
    len: prof.targetLen,
    quenchScore: 80,
    honeScore: 80,
    handle,
    trimmedScrap,
  });
}

export function finishedItem({ metrics, profileId, grip, handle, trimmedScrap }) {
  const technique = finishedTechnique(metrics, profileId || (grip === 'two' ? 'armorPiercer' : 'light'), handle, trimmedScrap);
  const item = {
    kind: 'sword',
    owner: 'warehouse',
    formed: technique.formed,
    weight: technique.finalWeight,
    steel: metrics.pureSteel,
    pureSteel: metrics.pureSteel,
    steelEquiv: metrics.steelEquiv,
    handle,
    materialCounts: metrics.counts,
    materialCost: metrics.materialCost,
  };
  if (grip !== undefined) item.grip = grip;
  return { item, technique };
}

export function deliveryOf(order, item) {
  return evaluateCraftOrder(order, item);
}

export function quoteOf(order, evaluation, materialCost, stockOk) {
  return orderQuote(order, evaluation, materialCost, null, stockOk);
}

export function stockCheck(stock, counts) {
  return checkForgeMaterialAvailability(stock, counts);
}

export function fitsStock(stock, counts) {
  return Object.entries(counts || {}).every(([id, n]) => (stock[id] || 0) >= n);
}

export function visitMixes(fn) {
  const slots = [];
  let checked = 0;
  function visit(from) {
    if (slots.length < 10) {
      for (let i = from; i < MATERIAL_IDS.length; i++) {
        slots.push(MATERIAL_IDS[i]);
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

export function countsKey(counts) {
  return MATERIAL_IDS.filter((id) => counts[id]).map((id) => `${id}:${counts[id]}`).join(',');
}

export function chapter1CityStock() {
  // New-save warehouse + bag from state.js / inventory.js. No later grants.
  return { ...NEW_SAVE_STOCK };
}

export function branClientStock() {
  return { ...(BRAN_FIRST_ORDER.suppliedCounts || {}) };
}

export { MAX_LOSS, bookPlans, BRAN_FIRST_ORDER, ORDER_SLIPS };
