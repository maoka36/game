// Group G · Maeve supply / net-wage hypothesis trial.
// Reproduce: node docs/collab/p1/forge-audit/g/wage-compare.mjs
// Shipped facts come from real order evaluation. The 8+2 supply and 14/24 wage
// are a hypothesis and are not written into game state.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const values = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, String(v)),
    removeItem: (k) => values.delete(k),
  },
};

const { computeBilletMetrics, evaluateCraftOrder } =
  await import('../../../gemini/world/src/forge-rules.js');
const { ORDER_SLIPS, BRAN_FIRST_ORDER, expandRecipeToSlots, MATERIALS_TABLE } =
  await import('../../../gemini/world/src/forge-data.js');
const { applyItemDestination } = await import('../../../gemini/world/src/forge-tx.js');
const { getWorldState, loadWorldState, mutateWorld } =
  await import('../../../gemini/world/src/state.js');
const { getTotalAvailableMat } = await import('../../../gemini/world/src/inventory.js');
const { orderQuote } = await import('../../../gemini/world/src/forge-quote.js');

const HERE = dirname(fileURLToPath(import.meta.url));
const PATROL = ORDER_SLIPS.smallGuildBatch;
const LEA = ORDER_SLIPS.whiteFeather;
const RECIPE = { iron: 8, steel: 2 };

function reset() {
  values.clear();
  loadWorldState();
}

function stock() {
  const s = getWorldState();
  return {
    gold: s.gold,
    iron: getTotalAvailableMat(s, 'iron'),
    steel: getTotalAvailableMat(s, 'steel'),
  };
}

function preview(handle) {
  const m = computeBilletMetrics(expandRecipeToSlots(RECIPE));
  const item = {
    kind: 'sword', grip: 'one', owner: 'warehouse', formed: true,
    weight: m.weight, steel: m.pureSteel, pureSteel: m.pureSteel, steelEquiv: m.steelEquiv,
    materialCounts: m.counts, handle, materialCost: m.materialCost, grade: 0,
  };
  const evaluation = evaluateCraftOrder(PATROL, item);
  return { metrics: m, item, evaluation, quote: orderQuote(PATROL, evaluation, m.materialCost, null, true) };
}

const wood = preview('wood');
const leather = preview('leather');
assert.equal(wood.metrics.materialCost, 84);
assert.equal(wood.evaluation.total, 108);
assert.equal(leather.evaluation.total, 98);
assert.equal(wood.quote.gap, 24);
assert.equal(leather.quote.gap, 14);

const valuation = RECIPE.iron * MATERIALS_TABLE.iron.unitCost + RECIPE.steel * MATERIALS_TABLE.steel.unitCost;
assert.equal(valuation, 84);

reset();
mutateWorld((st) => {
  st.chapter1.maeveDecision = 'guided_small_guild';
  st.social.smallGuild.smallOrderAccepted = true;
});
const shippedMaeve = {
  decision: getWorldState().chapter1.maeveDecision,
  stock: stock(),
  suppliesMetal: false,
  note: 'Maeve accept writes guided_small_guild and smallOrderAccepted only',
};
assert.deepEqual(shippedMaeve.stock, { gold: 80, iron: 18, steel: 4 });

const shelfPlain = evaluateCraftOrder(PATROL, getWorldState().items['sw-shelf-plain']);
const shelfPref = evaluateCraftOrder(PATROL, getWorldState().items['sw-shelf-pref']);
assert.equal(shelfPlain.total, 108);
assert.equal(shelfPref.total, 98);

const noAidShelf = applyItemDestination('sw-shelf-plain', 'deliver:order', {
  orderId: 'smallGuildBatch', evalRes: shelfPlain,
});
assert.equal(noAidShelf.ok, true);
assert.equal(noAidShelf.paid, 108);
const afterShelf = stock();
assert.deepEqual(afterShelf, { gold: 188, iron: 18, steel: 4 });

const consign = (cost, grade) => Math.max(48, Math.round(cost * 1.15 + grade * 14));
const leaWood = evaluateCraftOrder(LEA, { ...wood.item, handle: 'wood' });
const leaLeather = evaluateCraftOrder(LEA, { ...leather.item, handle: 'leather' });

const shippedNoAid = {
  label: 'shipped',
  name: 'no-aid',
  playerPaysMaterials: true,
  quotes: { leather: 98, wood: 108 },
  valuationDeductedFromCash: false,
  displayedGapIfRestockAt84: { leather: 14, wood: 24 },
  cashIfForgeFromOwnStock: { leather: 98, wood: 108, ironSpent: 8, steelSpent: 2 },
  cashIfDeliverExistingShelf: { plainWood: 108, prefLeather: 98, ironSpent: 0, steelSpent: 0 },
  measuredShelfDelivery: { paid: noAidShelf.paid, stockAfter: afterShelf },
};

const hypothesisOnce = {
  label: 'hypothesis',
  name: 'one-time-customer-supply',
  assumedSupply: { iron: 8, steel: 2, guarantor: 'Maeve', times: 1 },
  assumedDeduction: 84,
  assumedNetWage: { from98: 14, from108: 24 },
  modeledLike: {
    branFirstOrder: {
      suppliedCounts: BRAN_FIRST_ORDER.suppliedCounts,
      pay: BRAN_FIRST_ORDER.baseGold,
      skipsPlayerStock: true,
    },
  },
  cashIfImplementedLikeBran: { leather: 14, wood: 24, playerIronSpent: 0, playerSteelSpent: 0 },
  notShipped: true,
};

const hypothesisRecoverable = {
  label: 'hypothesis',
  name: 'recoverable-materials',
  assumedSupply: { iron: 8, steel: 2 },
  assumedNetWage: { from98: 14, from108: 24 },
  variants: [
    {
      id: 'fail-returns-metal',
      rule: 'unformed or abandoned billet returns 8 iron + 2 steel to the guarantor pool',
      wageOnFail: 0,
      risk: 'lossless retry makes craft difficulty free; wage still paid only on accepted delivery',
    },
    {
      id: 'delivery-returns-metal',
      rule: 'after patrol payment the 8+2 come back to the player or the pool',
      wageOnSuccess: { leather: 14, wood: 24 },
      risk: 'if metal returns to player inventory, one delivery mints 8+2 stock plus wage',
    },
  ],
  notShipped: true,
};

const arbitrage = [
  {
    id: 'shelf-instead-of-supply',
    path: 'If supply enters any spendable pool, deliver sw-shelf-plain for shipped 108 and keep 8 iron + 2 steel',
    shippedAnchor: { shelfPays: 108, stockUnchanged: true },
  },
  {
    id: 'divert-to-lea',
    path: 'Use guaranteed 8+2 on Liya instead of patrol',
    leaQuotes: { wood: leaWood.total, leather: leaLeather.total },
    vsHypothesisWage: { wood: 24, leather: 14 },
  },
  {
    id: 'surplus-or-consign',
    path: 'Turn supplied metal into a free sword, then surplus-sale 72 or consign',
    surplusSale: 72,
    consignGrade0: consign(84, 0),
    consignGrade2: consign(84, 2),
    vsHypothesisWageWood: 24,
  },
  {
    id: 'repeat-recoverable',
    path: 'If recoverable metal returns to the player after pay, repeat patrol wage without new city ore',
    requiresUnshippedRepeatOrders: true,
  },
  {
    id: 'full-quote-plus-supply',
    path: 'If the game still pays 98/108 while also granting 8+2, the smith keeps both cash and metal',
    shippedPatrolPay: { leather: 98, wood: 108 },
  },
];

const sample = {
  group: 'G',
  kind: 'wage-hypothesis-compare',
  recipe: RECIPE,
  valuation84: {
    ironUnit: MATERIALS_TABLE.iron.unitCost,
    steelUnit: MATERIALS_TABLE.steel.unitCost,
    total: valuation,
    formula: '8*6 + 2*18',
  },
  quotes: {
    leather: { evaluation: leather.evaluation, quote: leather.quote },
    wood: { evaluation: wood.evaluation, quote: wood.quote },
  },
  shippedMaeve,
  compare: {
    noAid: shippedNoAid,
    oneTimeCustomerSupply: hypothesisOnce,
    recoverableMaterials: hypothesisRecoverable,
  },
  assumptions: [
    'City quotes stay 98 without wood tip and 108 with wood tip; preferredHandle is wood.',
    'Valuation 84 is MATERIALS_TABLE unitCost, the same figure orderQuote subtracts for display gap.',
    'Hypothesis pay is 98-84=14 and 108-84=24; shipped delivery still pays the full quote.',
    'One-time supply is modeled on Bran client metal: commission commit does not touch player inventory.',
    'Recoverable variants are accounting trials only; no recycle path exists in inventory.js.',
    'Shelf swords remain eligible for patrol and Liya under current evaluateCraftOrder.',
  ],
  arbitrage,
  unverified: [
    'No shipped Maeve supply transaction exists to execute.',
    'Whether a future supply would bind delivery to the supplied billet.',
    'Whether recoverable metal would return to player stock or a closed client pool.',
  ],
};

writeFileSync(join(HERE, 'wage-compare.sample.json'), `${JSON.stringify(sample, null, 2)}\n`);
console.log(JSON.stringify({
  ok: true,
  shippedQuotes: { leather: 98, wood: 108 },
  hypothesisNetWage: { leather: 14, wood: 24 },
  shippedShelfPaid: noAidShelf.paid,
  sample: 'docs/collab/p1/forge-audit/g/wage-compare.sample.json',
}, null, 2));
