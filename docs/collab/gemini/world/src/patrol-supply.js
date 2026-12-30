// Isolated Chapter-1 City-Only Fallback: Maeve's Single Patrol-Sword Supplied Billet.
// STRICT GUARANTEES:
//   - Triggers ONLY when:
//       1) Maeve truly guaranteed the patrol sword (`chapter1.maeveDecision === 'guided_small_guild'`)
//       2) First patrol order (`order-small-guild-01`) is NOT settled
//       3) NO eligible warehouse sword exists for `order-small-guild-01`
//       4) Combined carried bag + warehouse cannot craft any known deliverable plan for `order-small-guild-01`
//   - Supplied metal (8 iron + 2 steel, valuation 84g, one-handed) NEVER enters player inventory or generates refund arbitrage.
//   - Resulting sword is locked (`owner: 'reserved'`, `suppliedBy: 'maeve'`, `commissionOrderId: 'order-small-guild-01'`)
//     and can ONLY be delivered to `order-small-guild-01` for net labor fee (98 - 84 = 14g; wood handle 108 - 84 = 24g).
//   - Completely isolated from `bran.commission` and from player's own `forge.draftSlots` / `forge.draftState`.

import { ORDER_SLIPS, TEN_SLOT_SAMPLES, expandRecipeToSlots } from './forge-data.js';
import { computeBilletMetrics, evaluateCraftOrder } from './forge-rules.js';
import { commitForgedSword } from './forge-tx.js';
import { ALL_TRACKED_MAT_IDS, getTotalAvailableMat } from './inventory.js';
import { verifyOrderDelivery } from './city-life-facts.js';
import { getWorldState, mutateWorld } from './state.js';
import { historyOf, lookOf, shapeOf } from './craft-rules.js';

export const MAEVE_PATROL_ORDER_ID = ORDER_SLIPS.smallGuildBatch.orderId;

export const MAEVE_PATROL_SUPPLY_COUNTS = Object.freeze({ iron: 8, steel: 2 });

export function createEmptyPatrolSupply() {
  return {
    state: 'none', // 'none' | 'forging' | 'ready' | 'delivered'
    craft: null,
    opId: null,
    itemId: null,
    ledgerId: null,
    receiptNo: null,
  };
}

export function patrolSupplyMetrics() {
  return computeBilletMetrics(expandRecipeToSlots(MAEVE_PATROL_SUPPLY_COUNTS));
}

export function patrolSupplySpec() {
  const metrics = patrolSupplyMetrics();
  return {
    ...ORDER_SLIPS.smallGuildBatch,
    profileId: 'light',
    grip: 'one',
    suppliedBy: 'maeve',
    suppliedCounts: { ...MAEVE_PATROL_SUPPLY_COUNTS },
    suppliedMaterialCost: metrics.materialCost,
  };
}

export function isMaevePatrolSword(item) {
  return Boolean(
    item
    && item.kind === 'sword'
    && item.suppliedBy === 'maeve'
    && item.commissionOrderId === MAEVE_PATROL_ORDER_ID
  );
}

export function isPatrolOrderSettled(state) {
  if (!state || typeof state !== 'object') return false;
  return verifyOrderDelivery(state, MAEVE_PATROL_ORDER_ID).verified === true;
}

export function findReadyMaevePatrolSword(state) {
  const items = state?.items && typeof state.items === 'object' ? Object.values(state.items) : [];
  return items.find((it) => isMaevePatrolSword(it) && it.owner === 'reserved' && it.formed === true) || null;
}

/**
 * Evaluates a candidate sword against an order while enforcing Maeve patrol-sword binding:
 * once a Maeve client-supplied patrol sword is forged (`ready`), `order-small-guild-01`
 * ONLY accepts that bound sword's exact `itemId` (normal orders & unready patrol orders stay unchanged).
 */
export function evaluatePatrolOrderChoice(state, order, item) {
  const baseEval = evaluateCraftOrder(order, item);
  if (order?.orderId === MAEVE_PATROL_ORDER_ID && !isPatrolOrderSettled(state)) {
    const bound = findReadyMaevePatrolSword(state);
    if (bound && item?.itemId !== bound.itemId) {
      return {
        eligible: false,
        reason: 'maeve_supply_bound',
        boundItemId: bound.itemId,
        base: 0,
        tip: 0,
        total: 0,
      };
    }
    const ps = state?.social?.smallGuild?.patrolSupply;
    const isTrial = ps?.mode === 'campaign_trial' && ps?.grantSource === 'maeve_campaign_grant';
    if (isTrial && !bound && !isMaevePatrolSword(item)) {
      return {
        eligible: false,
        reason: 'trial_requires_hand_forged',
        base: 0,
        tip: 0,
        total: 0,
      };
    }
  }
  return baseEval;
}

export function patrolSupplyStage(state) {
  if (!state || typeof state !== 'object') return 'none';
  if (isPatrolOrderSettled(state)) return 'delivered';
  if (findReadyMaevePatrolSword(state)) return 'ready';
  const ps = state.social?.smallGuild?.patrolSupply;
  if (ps?.state === 'forging') return 'forging';
  if (ps?.mode === 'campaign_trial' && ps?.grantSource === 'maeve_campaign_grant' && ps?.state === 'accepted') {
    return 'accepted';
  }
  return 'none';
}

export function getCombinedStockSnapshot(state) {
  const stock = {};
  for (const matId of ALL_TRACKED_MAT_IDS) {
    stock[matId] = getTotalAvailableMat(state, matId);
  }
  return stock;
}

export function findEligibleWarehousePatrolSwords(state) {
  const items = state?.items && typeof state.items === 'object' ? Object.values(state.items) : [];
  return items.filter(
    (it) => it && it.owner === 'warehouse' && evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, it).eligible
  );
}

function countsFitStock(counts, stock) {
  if (!counts || typeof counts !== 'object') return false;
  let total = 0;
  for (const [matId, qtyRaw] of Object.entries(counts)) {
    const qty = Number(qtyRaw) || 0;
    if (qty <= 0) continue;
    total += qty;
    if ((stock[matId] || 0) < qty) return false;
  }
  return total === 10;
}

function countsFromSlots(slots) {
  if (!Array.isArray(slots) || slots.length !== 10) return null;
  const counts = {};
  for (const id of slots) {
    if (typeof id !== 'string' || !id) return null;
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

/**
 * Pure check of all known deliverable 10-slot recipes for `order-small-guild-01`:
 * - Known recipes in `state.notebook.known` PLUS the patrol slip's recommended recipe (`standard_steel_sword`)
 * - Player's own saved 10-slot presets (`state.forge.savedPresets`)
 * Evaluated against combined `warehouseMaterials + bag` stock via official `computeBilletMetrics` & `evaluateCraftOrder`.
 */
export function findCraftableKnownPatrolPlans(state) {
  const stock = getCombinedStockSnapshot(state);
  const knownIds = new Set(Array.isArray(state?.notebook?.known) ? state.notebook.known : []);
  if (ORDER_SLIPS.smallGuildBatch.recommendedRecipeId) {
    knownIds.add(ORDER_SLIPS.smallGuildBatch.recommendedRecipeId);
  }

  const craftable = [];
  for (const sample of TEN_SLOT_SAMPLES) {
    if (!knownIds.has(sample.id)) continue;
    const m = computeBilletMetrics(expandRecipeToSlots(sample.counts));
    const verdict = evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, {
      kind: 'sword',
      grip: 'one',
      formed: true,
      status: 'free',
      weight: m.weight,
      steel: m.pureSteel,
      pureSteel: m.pureSteel,
      steelEquiv: m.steelEquiv,
      materialCounts: m.counts,
    });
    if (verdict.eligible && countsFitStock(sample.counts, stock)) {
      craftable.push({ source: 'sample', id: sample.id, name: sample.name, counts: { ...sample.counts } });
    }
  }

  const presets = Array.isArray(state?.forge?.savedPresets) ? state.forge.savedPresets : [];
  for (let i = 0; i < presets.length; i++) {
    const pr = presets[i];
    const counts = countsFromSlots(pr?.slots);
    if (!counts) continue;
    const m = computeBilletMetrics(pr.slots);
    const grip = pr.profileId === 'armorPiercer' ? 'two' : 'one';
    const verdict = evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, {
      kind: 'sword',
      grip,
      formed: true,
      status: 'free',
      weight: m.weight,
      steel: m.pureSteel,
      pureSteel: m.pureSteel,
      steelEquiv: m.steelEquiv,
      materialCounts: m.counts,
    });
    if (verdict.eligible && countsFitStock(counts, stock)) {
      craftable.push({ source: 'preset', id: `preset-${i}`, name: pr.name || `方案#${i + 1}`, counts });
    }
  }

  return craftable;
}

/**
 * Computes verified labor-fee settlement for a patrol sword delivery.
 * - Regular self-supplied sword: `suppliedDeduction = 0`, `netPaid = evalRes.total` (98g / 108g untouched).
 * - Maeve-supplied sword: deducts verified supplied material valuation (84g) from total payable,
 *   yielding positive net labor fee only (`98 - 84 = 14g` leather, `108 - 84 = 24g` wood; tip counted once).
 */
export function quotePatrolSupplyDelivery(order, item, evalRes) {
  if (!evalRes || !evalRes.eligible) {
    return { isMaeveSupplied: false, grossTotal: 0, suppliedDeduction: 0, netPaid: 0 };
  }
  const grossTotal = Number(evalRes.total) || 0;
  if (order?.orderId === MAEVE_PATROL_ORDER_ID && isMaevePatrolSword(item)) {
    const counts = item.suppliedCounts && typeof item.suppliedCounts === 'object'
      ? item.suppliedCounts
      : MAEVE_PATROL_SUPPLY_COUNTS;
    const verifiedCost = computeBilletMetrics(expandRecipeToSlots(counts)).materialCost;
    const suppliedDeduction = Number.isFinite(verifiedCost) && verifiedCost > 0 ? verifiedCost : 84;
    return {
      isMaeveSupplied: true,
      grossTotal,
      suppliedDeduction,
      netPaid: Math.max(0, grossTotal - suppliedDeduction),
    };
  }
  return {
    isMaeveSupplied: false,
    grossTotal,
    suppliedDeduction: 0,
    netPaid: grossTotal,
  };
}

/**
 * Pure read-only eligibility + official-rule pricing check for showing "问梅芙借一炉料".
 */
export function evaluateMaevePatrolSupplyOffer(state) {
  const metrics = patrolSupplyMetrics();
  const sampleSword = {
    kind: 'sword',
    grip: 'one',
    formed: true,
    status: 'free',
    weight: metrics.weight,
    steel: metrics.pureSteel,
    pureSteel: metrics.pureSteel,
    steelEquiv: metrics.steelEquiv,
    materialCounts: metrics.counts,
  };
  const leatherEval = evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, { ...sampleSword, handle: 'leather' });
  const woodEval = evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, { ...sampleSword, handle: 'wood' });
  const quote = {
    suppliedCounts: { ...MAEVE_PATROL_SUPPLY_COUNTS },
    suppliedMaterialCost: metrics.materialCost,
    weight: metrics.weight,
    pureSteel: metrics.pureSteel,
    baseGross: leatherEval.total,
    woodGross: woodEval.total,
    tipGold: ORDER_SLIPS.smallGuildBatch.tipGold,
    laborBaseGold: Math.max(0, leatherEval.total - metrics.materialCost),
    laborWoodGold: Math.max(0, woodEval.total - metrics.materialCost),
  };

  if (state?.chapter1?.maeveDecision !== 'guided_small_guild') {
    return { eligible: false, reason: 'not_guaranteed_by_maeve', stage: patrolSupplyStage(state), quote };
  }
  if (isPatrolOrderSettled(state)) {
    return { eligible: false, reason: 'already_settled', stage: 'delivered', quote };
  }
  const readyItem = findReadyMaevePatrolSword(state);
  if (readyItem) {
    return { eligible: false, reason: 'ready_awaiting_delivery', stage: 'ready', itemId: readyItem.itemId, quote };
  }
  const warehouseMatches = findEligibleWarehousePatrolSwords(state);
  if (warehouseMatches.length > 0) {
    return {
      eligible: false,
      reason: 'has_warehouse_sword',
      stage: patrolSupplyStage(state),
      matchingItemIds: warehouseMatches.map((it) => it.itemId),
      quote,
    };
  }
  const craftablePlans = findCraftableKnownPatrolPlans(state);
  if (craftablePlans.length > 0) {
    return {
      eligible: false,
      reason: 'has_craftable_known_plan',
      stage: patrolSupplyStage(state),
      craftablePlans,
      quote,
    };
  }
  if (!leatherEval.eligible || !woodEval.eligible) {
    return { eligible: false, reason: 'billet_ineligible', stage: patrolSupplyStage(state), quote };
  }
  return {
    eligible: true,
    reason: 'ok',
    stage: patrolSupplyStage(state),
    quote,
  };
}

export function startMaevePatrolSupply() {
  const s = getWorldState();
  const stage = patrolSupplyStage(s);
  if (stage === 'forging') {
    return { ok: true, opId: s.social.smallGuild.patrolSupply.opId };
  }
  if (stage === 'ready') {
    const it = findReadyMaevePatrolSword(s);
    return { ok: false, reason: 'already_ready', itemId: it?.itemId || null };
  }
  if (stage === 'delivered') {
    return { ok: false, reason: 'already_settled' };
  }
  const offer = evaluateMaevePatrolSupplyOffer(s);
  if (!offer.eligible) {
    return { ok: false, reason: offer.reason };
  }
  const opId = `maeve-patrol-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  mutateWorld((st) => {
    st.social.smallGuild.patrolSupply = {
      ...createEmptyPatrolSupply(),
      state: 'forging',
      opId,
    };
  });
  return { ok: true, opId };
}

export function saveMaevePatrolCraft(craft) {
  const s = getWorldState();
  if (patrolSupplyStage(s) !== 'forging') return false;
  mutateWorld((st) => {
    if (st.social.smallGuild.patrolSupply?.state !== 'forging') return;
    st.social.smallGuild.patrolSupply.craft = craft ? structuredClone(craft) : null;
  });
  return true;
}

export function abandonMaevePatrolSupply() {
  const s = getWorldState();
  const stage = patrolSupplyStage(s);
  if (stage !== 'forging') {
    return { ok: false, reason: stage === 'ready' ? 'already_ready' : 'not_forging' };
  }
  mutateWorld((st) => {
    st.social.smallGuild.patrolSupply = createEmptyPatrolSupply();
  });
  return { ok: true };
}

export function finishMaevePatrolSword(craft) {
  const s = getWorldState();
  const stage = patrolSupplyStage(s);
  if (stage === 'ready') {
    const existing = findReadyMaevePatrolSword(s);
    return existing ? { ok: true, itemId: existing.itemId, item: existing } : { ok: false, reason: 'not_found' };
  }
  if (stage !== 'forging') {
    return { ok: false, reason: stage === 'delivered' ? 'already_settled' : 'not_forging' };
  }
  if (!craft || craft.profileId !== 'light') {
    return { ok: false, reason: 'needOneHand' };
  }
  const metrics = patrolSupplyMetrics();
  const ps = s.social.smallGuild.patrolSupply;
  const opId = ps?.opId || `maeve-patrol-${Date.now().toString(36)}`;
  const res = commitForgedSword({
    opId,
    metrics,
    technique: shapeOf(craft, metrics),
    profileId: 'light',
    handleChoice: craft.handle === 'leather' ? 'leather' : 'wood',
    look: lookOf(craft),
    history: historyOf(craft),
    commission: patrolSupplySpec(),
  });
  return res.ok ? { ...res, item: getWorldState().items[res.itemId] } : res;
}
