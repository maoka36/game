// Small boundary check for group E. Run from repo root:
//   node docs/collab/p1/forge-audit/e/boundary.mjs
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEN_SLOT_SAMPLES } from '../../../gemini/world/src/forge-data.js';
import {
  BRAN_FIRST_ORDER,
  GRIPS,
  HANDLES,
  MAX_LOSS,
  MIX_COUNT,
  NEW_SAVE_STOCK,
  ORDER_SLIPS,
  REAL_ORDERS,
  bookPlans,
  branClientStock,
  chapter1CityStock,
  deliveryOf,
  finishedItem,
  metricsOf,
  previewItem,
  quoteOf,
  slotsFromCounts,
  stockCheck,
  visitMixes,
} from './lib.mjs';
import { FORGE_PROFILES } from '../../../gemini/world/src/forge-rules.js';
import { evaluateFeatherOrder } from '../../../gemini/world/src/pricing.js';
import { WORLD_STORAGE_KEY, getWorldState, loadWorldState, mutateWorld } from '../../../gemini/world/src/state.js';
import { commitForgedSword } from '../../../gemini/world/src/forge-tx.js';

const here = dirname(fileURLToPath(import.meta.url));
const findings = [];
const notes = [];

function record(kind, title, detail) {
  findings.push({ kind, title, ...detail });
}

function previewVerdict(order, metrics, grip, handle) {
  return deliveryOf(order, previewItem({ metrics, grip, handle }));
}

function finishedVerdict(order, metrics, gripKey, handle, trim) {
  const grip = gripKey === 'none' ? undefined : gripKey;
  const profileId = gripKey === 'two' ? 'armorPiercer' : 'light';
  const { item, technique } = finishedItem({
    metrics, profileId, grip, handle, trimmedScrap: trim,
  });
  return { item, technique, verdict: deliveryOf(order, item) };
}

// --- mix enumerator identity ---
const mixChecked = visitMixes(() => {});
assert.equal(mixChecked, MIX_COUNT, 'ten-slot mix enumerator must visit 43758 count mixes');

// --- recommended recipes: preview / finish / delivery, grips, handles ---
const recommended = [];
for (const order of REAL_ORDERS) {
  const recipeCounts = order.recommendedRecipeId
    ? TEN_SLOT_SAMPLES.find((r) => r.id === order.recommendedRecipeId)?.counts
    : null;
  const counts = recipeCounts || order.suppliedCounts;
  assert.ok(counts, `${order.slipKey} needs a recommended or supplied mix`);
  const metrics = metricsOf(slotsFromCounts(counts));
  const row = { slipKey: order.slipKey, orderId: order.orderId, counts, weight: metrics.weight, cases: [] };
  for (const g of GRIPS) {
    for (const handle of HANDLES) {
      const preview = previewVerdict(order, metrics, g.grip, handle);
      const fin0 = finishedVerdict(order, metrics, g.key, handle, 0);
      const finMax = finishedVerdict(order, metrics, g.key, handle, MAX_LOSS);
      row.cases.push({
        grip: g.key,
        handle,
        preferred: handle === order.preferredHandle,
        preview: { eligible: preview.eligible, reason: preview.reason, total: preview.total, tip: preview.tip },
        finished0: { weight: fin0.item.weight, eligible: fin0.verdict.eligible, reason: fin0.verdict.reason, total: fin0.verdict.total },
        finishedMaxLoss: { weight: finMax.item.weight, eligible: finMax.verdict.eligible, reason: finMax.verdict.reason, total: finMax.verdict.total },
      });
      if (preview.eligible !== fin0.verdict.eligible || preview.reason !== fin0.verdict.reason) {
        record('preview-vs-finished', `${order.slipKey} ${g.key} ${handle} preview disagrees with untrimmed finish`, {
          counts, preview, finished: fin0.verdict, previewWeight: metrics.weight, finishedWeight: fin0.item.weight,
        });
      }
      if (fin0.verdict.eligible && !finMax.verdict.eligible) {
        record('min-weight-trim', `${order.slipKey} ${g.key} ${handle} untrimmed pass becomes fail after max trim`, {
          counts, billetWeight: metrics.weight, finishedWeight: finMax.item.weight,
          minWeight: order.minWeight || 0, preview, finishedMax: finMax.verdict,
        });
      }
    }
  }
  recommended.push(row);
}

// Handle must not change eligibility; preferred handle only changes tip.
for (const row of recommended) {
  const order = REAL_ORDERS.find((o) => o.slipKey === row.slipKey);
  for (const g of GRIPS) {
    const wood = row.cases.find((c) => c.grip === g.key && c.handle === 'wood');
    const leather = row.cases.find((c) => c.grip === g.key && c.handle === 'leather');
    assert.equal(wood.preview.eligible, leather.preview.eligible, `${row.slipKey} ${g.key} handle changed preview eligibility`);
    assert.equal(wood.finished0.eligible, leather.finished0.eligible, `${row.slipKey} ${g.key} handle changed finish eligibility`);
    if (wood.preview.eligible) {
      const pref = order.preferredHandle === 'wood' ? wood : leather;
      const other = order.preferredHandle === 'wood' ? leather : wood;
      assert.equal(pref.preview.tip, order.tipGold || 0);
      assert.equal(other.preview.tip, 0);
      assert.equal(pref.preview.total - other.preview.total, order.tipGold || 0);
    }
  }
}

// --- bidirectional grip refusals: heavy sword vs patrol ---
const heavyMats = metricsOf(slotsFromCounts({ iron: 4, steel: 6 }));
const patrolMats = metricsOf(slotsFromCounts({ iron: 8, steel: 2 }));
const gripCases = [];
for (const [label, order, metrics] of [
  ['heavyBreaker', ORDER_SLIPS.heavyBreaker, heavyMats],
  ['branFirst', BRAN_FIRST_ORDER, heavyMats],
  ['smallGuildBatch', ORDER_SLIPS.smallGuildBatch, patrolMats],
  ['whiteFeather', ORDER_SLIPS.whiteFeather, patrolMats],
]) {
  const one = previewVerdict(order, metrics, 'one', order.preferredHandle);
  const two = previewVerdict(order, metrics, 'two', order.preferredHandle);
  const none = previewVerdict(order, metrics, undefined, order.preferredHandle);
  gripCases.push({
    label, orderGrip: order.grip || null, counts: metrics.counts, weight: metrics.weight,
    one: { eligible: one.eligible, reason: one.reason },
    two: { eligible: two.eligible, reason: two.reason },
    none: { eligible: none.eligible, reason: none.reason },
  });
}

assert.equal(gripCases[0].one.reason, 'needTwoHand');
assert.equal(gripCases[0].two.eligible, true);
assert.equal(gripCases[0].none.reason, 'needTwoHand');
assert.equal(gripCases[1].one.reason, 'needTwoHand');
assert.equal(gripCases[1].two.eligible, true);
assert.equal(gripCases[1].none.reason, 'needTwoHand');
assert.equal(gripCases[2].one.eligible, true);
assert.equal(gripCases[2].two.reason, 'needOneHand');
assert.equal(gripCases[2].none.eligible, true);
assert.equal(gripCases[3].one.eligible, true);
assert.equal(gripCases[3].two.reason, 'needOneHand');
assert.equal(gripCases[3].none.eligible, true);

// Same heavy mix, wrong sword type: materials would pass if grip matched.
record('wrong-sword-type', '6 steel + 4 iron meets heavyBreaker materials, one-hand grip is refused', {
  order: 'heavyBreaker', counts: heavyMats.counts, weight: heavyMats.weight,
  matchingGrip: gripCases[0].two, wrongGrip: gripCases[0].one, oldSave: gripCases[0].none,
});
record('wrong-sword-type', '2 steel + 8 iron meets patrol materials, two-hand grip is refused', {
  order: 'smallGuildBatch', counts: patrolMats.counts, weight: patrolMats.weight,
  matchingGrip: gripCases[2].one, wrongGrip: gripCases[2].two, oldSave: gripCases[2].none,
});

// White feather uses evaluateFeatherOrder through evaluateCraftOrder.
const leaOld = { kind: 'sword', formed: true, status: 'free', weight: 12, steel: 2, handle: 'leather' };
assert.equal(evaluateFeatherOrder(ORDER_SLIPS.whiteFeather, leaOld).eligible, true);
assert.equal(deliveryOf(ORDER_SLIPS.whiteFeather, leaOld).eligible, true);
assert.equal(deliveryOf(ORDER_SLIPS.whiteFeather, { ...leaOld, grip: 'two' }).reason, 'needOneHand');

// Starter shelf swords have no grip field.
const starter = {
  kind: 'sword', owner: 'warehouse', formed: true, weight: 12, steel: 2, handle: 'wood',
};
const starterRows = REAL_ORDERS.map((order) => ({
  slipKey: order.slipKey,
  verdict: deliveryOf(order, starter),
}));
notes.push({ starterShelfNoGrip: starterRows.map((r) => ({ slipKey: r.slipKey, eligible: r.verdict.eligible, reason: r.verdict.reason })) });

// --- alloy vs pure steel ---
const alloyHeavy = metricsOf(slotsFromCounts({ iron: 2, featherSteel: 8 }));
const alloyPatrol = metricsOf(slotsFromCounts({ iron: 7, featherSteel: 3 }));
const purePatrol = metricsOf(slotsFromCounts({ iron: 8, steel: 2 }));
const alloyRows = [];
for (const order of REAL_ORDERS) {
  for (const [name, metrics] of [['feather8iron2', alloyHeavy], ['feather3iron7', alloyPatrol], ['steel2iron8', purePatrol]]) {
    const grip = order.grip || 'one';
    const v = previewVerdict(order, metrics, grip, order.preferredHandle);
    alloyRows.push({
      order: order.slipKey, mix: name, acceptAlloy: Boolean(order.acceptAlloySteelEquiv),
      pureSteel: metrics.pureSteel, steelEquiv: metrics.steelEquiv, weight: metrics.weight,
      eligible: v.eligible, reason: v.reason,
    });
  }
}
const heavyAlloy = alloyRows.find((r) => r.order === 'heavyBreaker' && r.mix === 'feather8iron2');
const patrolAlloy = alloyRows.find((r) => r.order === 'smallGuildBatch' && r.mix === 'feather3iron7');
assert.equal(alloyHeavy.pureSteel, 0);
assert.ok(alloyHeavy.steelEquiv >= 4);
record('alloy-vs-pure', 'alloy mix with zero pure steel against heavyBreaker and patrol', {
  heavyAlloy, patrolAlloy, alloyHeavyCounts: alloyHeavy.counts, alloyPatrolCounts: alloyPatrol.counts,
  heavyWeight: alloyHeavy.weight, heavySteelEquiv: alloyHeavy.steelEquiv,
});

// Red-copper and gold-gleam likewise contribute twelfths, not pure steel.
const redCopper = metricsOf(slotsFromCounts({ iron: 4, redCopperSteel: 6 }));
const gleam = metricsOf(slotsFromCounts({ iron: 4, goldGleamSteel: 6 }));
notes.push({
  otherAlloys: [redCopper, gleam].map((m) => ({
    counts: m.counts, pureSteel: m.pureSteel, steelEquiv: m.steelEquiv, weight: m.weight,
    heavy: previewVerdict(ORDER_SLIPS.heavyBreaker, m, 'two', 'leather'),
    patrol: previewVerdict(ORDER_SLIPS.smallGuildBatch, m, 'one', 'wood'),
  })),
});

// --- weight near minimum ---
const nearMin = [];
const nearSpecs = [
  { order: ORDER_SLIPS.heavyBreaker, counts: { iron: 6, steel: 4 }, grip: 'two' }, // weight 14
  { order: ORDER_SLIPS.heavyBreaker, counts: { iron: 5, steel: 5 }, grip: 'two' }, // weight 15
  { order: BRAN_FIRST_ORDER, counts: { iron: 4, steel: 6 }, grip: 'two' }, // supplied 16
  { order: ORDER_SLIPS.smallGuildBatch, counts: { iron: 10 }, grip: 'one' }, // 10, min 9, steel 0 should fail steel first
  { order: ORDER_SLIPS.smallGuildBatch, counts: { iron: 9, steel: 1 }, grip: 'one' }, // 11
  { order: ORDER_SLIPS.smallGuildDeposit, counts: { iron: 8, steel: 2 }, grip: 'one' }, // 12, min 10
  { order: ORDER_SLIPS.bigGuildCoop, counts: { iron: 7, steel: 3 }, grip: 'one' }, // 13, min 11
  { order: ORDER_SLIPS.goldCollector, counts: { gold: 10 }, grip: 'one' }, // 30, min 24
];
for (const spec of nearSpecs) {
  const metrics = metricsOf(slotsFromCounts(spec.counts));
  const preview = previewVerdict(spec.order, metrics, spec.grip, spec.order.preferredHandle);
  const fin0 = finishedVerdict(spec.order, metrics, spec.grip, spec.order.preferredHandle, 0);
  const fin04 = finishedVerdict(spec.order, metrics, spec.grip, spec.order.preferredHandle, 0.4);
  const fin2 = finishedVerdict(spec.order, metrics, spec.grip, spec.order.preferredHandle, MAX_LOSS);
  nearMin.push({
    order: spec.order.slipKey, counts: spec.counts, minWeight: spec.order.minWeight || 0,
    maxWeight: spec.order.maxWeight, billet: metrics.weight,
    preview: { eligible: preview.eligible, reason: preview.reason },
    trim0: { weight: fin0.item.weight, eligible: fin0.verdict.eligible, reason: fin0.verdict.reason },
    trim04: { weight: fin04.item.weight, eligible: fin04.verdict.eligible, reason: fin04.verdict.reason },
    trim2: { weight: fin2.item.weight, eligible: fin2.verdict.eligible, reason: fin2.verdict.reason },
  });
}
const heavyAt14 = nearMin.find((r) => r.order === 'heavyBreaker' && r.billet === 14);
assert.equal(heavyAt14.preview.eligible, true);
if (!heavyAt14.trim04.eligible) {
  record('min-weight', 'heavyBreaker billet weight 14 passes preview, gray-slag loss 0.4 drops finished weight below 14', {
    ...heavyAt14, reproduction: { counts: { iron: 6, steel: 4 }, grip: 'two', handle: 'leather', trimmedScrap: 0.4 },
  });
}

// 4 steel 6 iron is weight 14, chapter-1 city stock only has 4 steel.
const city = chapter1CityStock();
const heavyCity = stockCheck(city, { iron: 6, steel: 4 });
const heavyNeed6 = stockCheck(city, { iron: 4, steel: 6 });
notes.push({
  chapter1CityStock: city,
  fourSteelSixIronAvailable: heavyCity.ok,
  sixSteelFourIronAvailable: heavyNeed6.ok,
  branClient: branClientStock(),
});
if (!heavyNeed6.ok) {
  record('chapter1-stock', 'theoretical heavy mix 6 steel + 4 iron is not in new-save city stock of 4 steel', {
    stock: city, need: { iron: 4, steel: 6 }, missing: heavyNeed6.missing,
  });
}

// Preview does not consult stock; quote does.
const goldPreview = previewVerdict(ORDER_SLIPS.goldCollector, metricsOf(slotsFromCounts({ gold: 10 })), 'one', 'leather');
const goldStock = stockCheck(city, { gold: 10 });
const goldQuote = quoteOf(ORDER_SLIPS.goldCollector, goldPreview, 450, goldStock.ok);
assert.equal(goldPreview.eligible, true);
assert.equal(goldStock.ok, false);
assert.equal(goldQuote, null);
record('preview-vs-loss', 'gold collector preview can pass on formula while new-save stock cannot pay the materials', {
  preview: goldPreview, stock: goldStock, quoteWhenStockMissing: goldQuote,
});

// Notebook bookPlans stamps the order grip onto the recipe preview.
const fakeWorld = {
  notebook: { known: ['standard_steel_sword', 'heavy_steel_sword'], pinnedRecipeId: null },
  materials: { ...NEW_SAVE_STOCK, steel: 40, iron: 40 },
};
const heavyPlans = bookPlans(fakeWorld, ORDER_SLIPS.heavyBreaker);
const patrolPlans = bookPlans(fakeWorld, ORDER_SLIPS.smallGuildBatch);
notes.push({
  bookPlansHeavy: heavyPlans.map((p) => ({ id: p.id, fits: p.fits, weight: p.weight })),
  bookPlansPatrol: patrolPlans.map((p) => ({ id: p.id, fits: p.fits, weight: p.weight })),
});
const heavyPlanOnHeavyOrder = heavyPlans.find((p) => p.id === 'heavy_steel_sword');
if (heavyPlanOnHeavyOrder?.fits) {
  record('wrong-sword-type', 'recipe book marks heavy_steel_sword as fitting heavyBreaker by forcing order grip, independent of the anvil profile', {
    plan: { id: heavyPlanOnHeavyOrder.id, fits: heavyPlanOnHeavyOrder.fits, counts: heavyPlanOnHeavyOrder.counts },
    reproduction: 'bookPlans(world, ORDER_SLIPS.heavyBreaker) sets grip: order.grip on the preview item',
  });
}

// --- actual loss via commitForgedSword on a mocked save ---
const store = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  },
};
store.delete(WORLD_STORAGE_KEY);
loadWorldState();
const before = { ...getWorldState().materials };
const mix = metricsOf(slotsFromCounts({ iron: 8, steel: 2 }));
const previewBefore = previewVerdict(ORDER_SLIPS.whiteFeather, mix, 'one', 'leather');
assert.equal(previewBefore.eligible, true);
assert.deepEqual({ iron: getWorldState().materials.iron, steel: getWorldState().materials.steel }, { iron: before.iron, steel: before.steel });
const tech = finishedItem({ metrics: mix, profileId: 'light', grip: 'one', handle: 'leather', trimmedScrap: 0 }).technique;
const committed = commitForgedSword({
  opId: 'e-boundary-1', metrics: mix, technique: tech, profileId: 'light', handleChoice: 'leather',
});
assert.equal(committed.ok, true);
const after = getWorldState().materials;
assert.equal(after.iron, before.iron - 8);
assert.equal(after.steel, before.steel - 2);
const delivered = deliveryOf(ORDER_SLIPS.whiteFeather, committed.item);
assert.equal(delivered.eligible, true);
assert.equal(committed.item.grip, 'one');
assert.equal(committed.item.weight, mix.weight);

const lightHeavy = commitForgedSword({
  opId: 'e-boundary-2',
  metrics: heavyMats,
  technique: finishedItem({ metrics: heavyMats, profileId: 'light', grip: 'one', handle: 'leather', trimmedScrap: 0 }).technique,
  profileId: 'light',
  handleChoice: 'leather',
});
// New save only has 4 steel; 6 steel commit must fail without deducting.
if (!lightHeavy.ok) {
  notes.push({ sixSteelCommitOnNewSave: lightHeavy });
} else {
  const refused = deliveryOf(ORDER_SLIPS.heavyBreaker, lightHeavy.item);
  assert.equal(refused.reason, 'needTwoHand');
}

mutateWorld((s) => {
  s.warehouseMaterials.steel = 20;
  s.warehouseMaterials.iron = 20;
});
const oneHandHeavy = commitForgedSword({
  opId: 'e-boundary-3',
  metrics: heavyMats,
  technique: finishedItem({ metrics: heavyMats, profileId: 'light', grip: 'one', handle: 'leather', trimmedScrap: 0 }).technique,
  profileId: 'light',
  handleChoice: 'leather',
});
assert.equal(oneHandHeavy.ok, true);
assert.equal(oneHandHeavy.item.grip, FORGE_PROFILES.light.grip);
assert.equal(deliveryOf(ORDER_SLIPS.heavyBreaker, oneHandHeavy.item).reason, 'needTwoHand');
assert.equal(deliveryOf(ORDER_SLIPS.smallGuildBatch, oneHandHeavy.item).reason, 'tooHeavy');

const twoHandPatrol = commitForgedSword({
  opId: 'e-boundary-4',
  metrics: patrolMats,
  technique: finishedItem({ metrics: patrolMats, profileId: 'armorPiercer', grip: 'two', handle: 'wood', trimmedScrap: 0 }).technique,
  profileId: 'armorPiercer',
  handleChoice: 'wood',
});
assert.equal(twoHandPatrol.ok, true);
assert.equal(twoHandPatrol.item.grip, 'two');
assert.equal(deliveryOf(ORDER_SLIPS.smallGuildBatch, twoHandPatrol.item).reason, 'needOneHand');
assert.equal(deliveryOf(ORDER_SLIPS.heavyBreaker, twoHandPatrol.item).reason, 'tooLight');

const out = {
  group: 'E',
  kind: 'boundary',
  mixChecked,
  maxLoss: MAX_LOSS,
  orders: REAL_ORDERS.map((o) => ({ slipKey: o.slipKey, orderId: o.orderId, grip: o.grip || null, minWeight: o.minWeight || 0, maxWeight: o.maxWeight, minSteel: o.minSteel, acceptAlloySteelEquiv: Boolean(o.acceptAlloySteelEquiv), preferredHandle: o.preferredHandle })),
  recommended,
  gripCases,
  starterRows: starterRows.map((r) => ({ slipKey: r.slipKey, eligible: r.verdict.eligible, reason: r.verdict.reason, total: r.verdict.total })),
  alloyRows,
  nearMin,
  commitSample: {
    whiteFeather: { ok: committed.ok, grip: committed.item.grip, weight: committed.item.weight, delivery: delivered, stockAfter: { iron: after.iron, steel: after.steel } },
    oneHandHeavyRefusedByHeavy: deliveryOf(ORDER_SLIPS.heavyBreaker, oneHandHeavy.item),
    twoHandPatrolRefusedByPatrol: deliveryOf(ORDER_SLIPS.smallGuildBatch, twoHandPatrol.item),
  },
  findings,
  notes,
};
writeFileSync(join(here, 'boundary-result.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify({
  ok: true,
  mixChecked,
  findings: findings.length,
  gripCases,
  nearMinAtHeavy14: heavyAt14,
  chapter1SixSteel: heavyNeed6.ok,
}, null, 2));
