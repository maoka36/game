// Group G · city material jam / recovery sample.
// Reproduce from the repository root:
//   node docs/collab/p1/forge-audit/g/jam-recovery.mjs
// Uses real world modules. Does not invent a second economy.
// City-reachable = shop + Dawn Capital streets/rooms. North-gate overworld is recovery only.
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

const C = await import('../../../gemini/world/src/craft-rules.js');
const { computeBilletMetrics, evaluateCraftOrder, checkForgeMaterialAvailability } =
  await import('../../../gemini/world/src/forge-rules.js');
const { BRAN_FIRST_ORDER, ORDER_SLIPS, expandRecipeToSlots } =
  await import('../../../gemini/world/src/forge-data.js');
const { commitForgedSword, applyItemDestination } =
  await import('../../../gemini/world/src/forge-tx.js');
const {
  createDefaultWorldState, getWorldState, loadWorldState, mutateWorld, verifyCashInvariant,
} = await import('../../../gemini/world/src/state.js');
const {
  getTotalAvailableMat, addMaterialToBagMut, syncMaterialsView,
} = await import('../../../gemini/world/src/inventory.js');
const {
  startCommission, finishCommissionSword, signCommission, deliverCommission, closeEpilogue,
} = await import('../../../gemini/world/src/bran-commission.js');
const { planVisit, commitVisit } = await import('../../../gemini/world/src/shop-notes.js');

const HERE = dirname(fileURLToPath(import.meta.url));
const PATROL = ORDER_SLIPS.smallGuildBatch;
const LEA = ORDER_SLIPS.whiteFeather;

function aim(c) {
  const d = c.w.map((v, k) => v - C.FORM[c.form].T[k]);
  const k = d.indexOf(Math.max(...d));
  C.strike(c, 30, C.SEG_AT[k] * C.lengthOf(c), d[k] > 5);
}

function makeCraft(counts, profileId, handle) {
  const metrics = computeBilletMetrics(expandRecipeToSlots(counts));
  const c = C.newCraft({ metrics, profileId, seed: 11, easy: false, handle, luck: 0 });
  while (c.up.length) C.skim(c, 0);
  C.pour(c);
  for (let i = 0; i < 30 && C.fitOf(c) < 86; i++) {
    if (c.heat < 0.25) C.reheat(c);
    aim(c);
  }
  assert.equal(C.quenchBlade(c), true);
  const start = [...c.edge];
  for (let t = 0; t <= 1; t += 0.01) C.grindAt(c, t, start);
  C.startFit(c, metrics);
  for (const x of [1, -2, 0]) C.dropPart(c, x);
  return { c, metrics, technique: C.shapeOf(c, metrics) };
}

function stock() {
  const s = getWorldState();
  syncMaterialsView(s);
  return {
    gold: s.gold,
    iron: getTotalAvailableMat(s, 'iron'),
    steel: getTotalAvailableMat(s, 'steel'),
    warehouseIron: s.warehouseMaterials.iron,
    warehouseSteel: s.warehouseMaterials.steel,
    cashOk: verifyCashInvariant().ok,
  };
}

function can(counts) {
  return checkForgeMaterialAvailability(getWorldState().materials, counts);
}

function freeForge(counts, opId, handle) {
  const { c, metrics, technique } = makeCraft(counts, 'light', handle);
  const result = commitForgedSword({
    opId, metrics, technique, profileId: 'light', handleChoice: c.handle,
    look: C.lookOf(c), history: C.historyOf(c),
  });
  return {
    ok: result.ok,
    reason: result.reason || null,
    handle,
    counts,
    formed: technique.formed,
    weight: technique.finalWeight,
  };
}

function warehouseEligible(order) {
  return Object.values(getWorldState().items)
    .filter((it) => it.owner === 'warehouse' && evaluateCraftOrder(order, it).eligible)
    .map((it) => ({
      itemId: it.itemId,
      handle: it.handle,
      total: evaluateCraftOrder(order, it).total,
    }));
}

function resetCity() {
  values.clear();
  loadWorldState();
  const s = getWorldState();
  assert.equal(s.bran.commission.state, 'none');
  assert.deepEqual(stock(), {
    gold: 80, iron: 18, steel: 4, warehouseIron: 13, warehouseSteel: 2, cashOk: true,
  });
}

function finishBranOpening() {
  const before = stock();
  startCommission();
  const { c } = makeCraft(BRAN_FIRST_ORDER.suppliedCounts, BRAN_FIRST_ORDER.profileId, 'leather');
  const finish = finishCommissionSword(c);
  assert.equal(finish.ok, true);
  signCommission(0, '莱恩');
  const delivered = deliverCommission();
  closeEpilogue();
  const after = stock();
  assert.equal(delivered.ok, true);
  assert.equal(delivered.paid, 15);
  assert.equal(after.iron, before.iron);
  assert.equal(after.steel, before.steel);
  assert.equal(after.gold, 95);
  return {
    track: 'branCustomerStock',
    suppliedCounts: { ...BRAN_FIRST_ORDER.suppliedCounts },
    playerStockUnchanged: true,
    paid: delivered.paid,
    goldAfter: after.gold,
  };
}

function grantOverworld(matId, name, qty, detail) {
  let added = 0;
  mutateWorld((st) => {
    added = addMaterialToBagMut(st, matId, name, qty, {
      area: 'overworld', x: 0, y: 0, source: 'g-recovery-sample', detail,
    }).added;
  });
  return added;
}

resetCity();
const fresh = {
  start: createDefaultWorldState().bran.commission.state,
  stock: stock(),
  shelfPlainPatrol: evaluateCraftOrder(PATROL, getWorldState().items['sw-shelf-plain']),
  shelfPrefLea: evaluateCraftOrder(LEA, getWorldState().items['sw-shelf-pref']),
  maevesShippedAid: 'guarantee only; chapter1 Maeve accept writes flags, zero materials',
};

const bran = finishBranOpening();

// Neighbor track stays independent: one iron hook repair, gold unchanged.
{
  const w = getWorldState();
  w.location.area = 'shop';
  assert.equal(commitVisit(w, planVisit(w, 'open')), true);
  assert.equal(commitVisit(w, planVisit(w, 'accept', 'evt-barkeep-kettle-hook', 'repair_with_iron')), true);
}
const neighborBefore = stock();
{
  const w = getWorldState();
  assert.equal(commitVisit(w, planVisit(w, 'settle', 'evt-barkeep-kettle-hook')), true);
}
const neighborAfter = stock();
assert.equal(neighborAfter.iron, neighborBefore.iron - 1);
assert.equal(neighborAfter.gold, neighborBefore.gold);

// Restore a clean post-Bran city stock for the shortest forge jam. Neighbor spend is recorded above, not mixed in.
resetCity();
finishBranOpening();
const jamStart = stock();

const onePractice = freeForge({ iron: 10 }, 'g-jam-10iron', 'wood');
assert.equal(onePractice.ok, true);
const afterOnePractice = {
  stock: stock(),
  canForgePatrol82: can({ iron: 8, steel: 2 }),
  note: 'one 10-iron free forge is not a jam: 8 iron + 4 steel still fills the patrol/Liya recipe',
};
assert.equal(afterOnePractice.canForgePatrol82.ok, true);

resetCity();
finishBranOpening();
const forge1 = freeForge({ iron: 8, steel: 2 }, 'g-jam-82-a', 'wood');
const forge2 = freeForge({ iron: 8, steel: 2 }, 'g-jam-82-b', 'leather');
assert.equal(forge1.ok, true);
assert.equal(forge2.ok, true);
const jammed = stock();
assert.deepEqual({ iron: jammed.iron, steel: jammed.steel }, { iron: 2, steel: 0 });
const jamCheck = {
  canForge82: can({ iron: 8, steel: 2 }),
  canForge91: can({ iron: 9, steel: 1 }),
  canForge10Iron: can({ iron: 10 }),
  thirdForge: freeForge({ iron: 8, steel: 2 }, 'g-jam-82-c', 'wood'),
};
assert.equal(jamCheck.canForge82.ok, false);
assert.equal(jamCheck.thirdForge.ok, false);
assert.equal(jamCheck.thirdForge.reason, 'insufficient_materials');

const cityOrderRecovery = {
  patrolShelves: warehouseEligible(PATROL),
  leaShelves: warehouseEligible(LEA),
  note: 'stock jam does not jam patrol or Liya while shelf swords remain; those swords are player inventory already forged, not new city ore',
};
assert.ok(cityOrderRecovery.patrolShelves.some((x) => x.itemId === 'sw-shelf-plain'));
assert.ok(cityOrderRecovery.leaShelves.some((x) => x.itemId === 'sw-shelf-pref'));

const patrolDeliver = applyItemDestination('sw-shelf-plain', 'deliver:order', {
  orderId: 'smallGuildBatch',
  evalRes: evaluateCraftOrder(PATROL, getWorldState().items['sw-shelf-plain']),
});
assert.equal(patrolDeliver.ok, true);
assert.equal(patrolDeliver.paid, 108);
const patrolDeliverStable = {
  ok: patrolDeliver.ok,
  owner: patrolDeliver.owner,
  paid: patrolDeliver.paid,
  grossTotal: patrolDeliver.grossTotal,
  depositDeducted: patrolDeliver.depositDeducted,
};
const afterPatrolShelf = stock();
assert.equal(afterPatrolShelf.iron, 2);
assert.equal(afterPatrolShelf.steel, 0);

// Material recovery cannot happen inside the city: no iron/steel vendor on capital streets.
// Shortest counted overworld grants that restore 8 iron + 2 steel from iron 2 / steel 0:
// ash-fort iron x3 + surface outcrop iron x3 and steel x3.
const recoveryInputs = [
  { where: 'ashfortSupply', y: 1130, grants: { iron: 3 }, detail: '灰烬前哨备用轻铁 ×3' },
  { where: 'mineOutcrop', y: 2015, grants: { iron: 3, steel: 3 }, detail: '萤火矿营露头' },
];
const recoveryAdds = [];
for (const step of recoveryInputs) {
  if (step.grants.iron) recoveryAdds.push({ matId: 'iron', added: grantOverworld('iron', '轻铁', step.grants.iron, step.detail) });
  if (step.grants.steel) recoveryAdds.push({ matId: 'steel', added: grantOverworld('steel', '精钢', step.grants.steel, step.detail) });
}
const recovered = stock();
assert.equal(recovered.iron, 8);
assert.equal(recovered.steel, 3);
const recoveredForge = freeForge({ iron: 8, steel: 2 }, 'g-recover-82', 'wood');
assert.equal(recoveredForge.ok, true);

// Nearby two-pickup miss: meadow iron x2 + outcrop still leaves iron 7 after the jam.
resetCity();
finishBranOpening();
freeForge({ iron: 8, steel: 2 }, 'g-near-a', 'wood');
freeForge({ iron: 8, steel: 2 }, 'g-near-b', 'leather');
grantOverworld('iron', '轻铁', 2, '草甸侧路旧木箱');
grantOverworld('iron', '轻铁', 3, '萤火矿营露头轻铁');
grantOverworld('steel', '精钢', 3, '萤火矿营露头钢矿');
const nearMiss = { stock: stock(), canForge82: can({ iron: 8, steel: 2 }) };
assert.equal(nearMiss.stock.iron, 7);
assert.equal(nearMiss.canForge82.ok, false);

const sample = {
  group: 'G',
  kind: 'shortest-jam-recovery',
  baselineHint: 'run against grok/p1-forge-audit; rules from docs/collab/gemini/world/src',
  cityReachable: ['shop', 'capital streets', 'bakery-front', 'lamp-backroom', 'royal-hall', 'kettle-tavern'],
  notCity: ['overworld', 'mine', 'windmill village', 'riverpost', 'west bridge', 'ash fort'],
  sixTracks: {
    branCustomerStock: 'BRAN_FIRST_ORDER.suppliedCounts 4 iron + 6 steel; commitForgedSword(commission) skips player inventory',
    playerInventory: 'warehouse 13 iron + 2 steel, bag 5 iron + 2 steel, gold 80; shelf swords already forged',
    freeForging: 'commitForgedSword without commission deducts player inventory, 10 slots required',
    leaOrder: 'whiteFeather 126/138, shelf swords eligible, independent of patrol payment',
    patrolSword: 'smallGuildBatch 98/108 after Maeve guarantee; Maeve currently supplies no metal',
    neighbors: 'shop-notes repair_with_iron consumes 1 iron; cold straighten consumes 0; gold unchanged',
  },
  shippedFacts: {
    fresh,
    bran,
    neighborHook: { before: neighborBefore, after: neighborAfter, ironSpent: 1, goldUnchanged: true },
    onePracticeIsNotJam: afterOnePractice,
  },
  shortestJam: {
    inputs: [
      { action: 'freeForge', counts: { iron: 8, steel: 2 }, handle: 'wood', opId: 'g-jam-82-a' },
      { action: 'freeForge', counts: { iron: 8, steel: 2 }, handle: 'leather', opId: 'g-jam-82-b' },
    ],
    startAfterBran: jamStart,
    after: jammed,
    checks: jamCheck,
    whyShortest: 'start 18 iron + 4 steel = 22 units; a 10-slot forge spends 10; one forge leaves 12 units and 8+2 still works; two forges leave 2 units',
  },
  recovery: {
    cityMaterials: 'none: market is dialogue, Maeve gives no steel, no recycle of finished swords',
    cityOrdersWithoutRestock: {
      deliverShelfPlainToPatrol: patrolDeliverStable,
      stockAfter: afterPatrolShelf,
      remainingLeaShelf: 'sw-shelf-pref still in warehouse unless separately delivered or sold',
    },
    materialRecoveryLeavesCity: {
      from: { iron: 2, steel: 0 },
      inputs: recoveryInputs,
      adds: recoveryAdds,
      after: recovered,
      thenForge82: recoveredForge,
      nearMissMeadowThenOutcrop: nearMiss,
      walkDistance: 'unverified in this sample; grants copied from explore-overlays.js quantities',
    },
  },
  unverified: [
    'browser walk from north gate to ash fort / outcrop / meadow cache',
    'whether combat iron drops can supply the missing +1 iron after meadow+outcrop',
    'capital demo wiring of apprentice claim (claim still requires leaving town in world-engine)',
  ],
};

writeFileSync(join(HERE, 'jam-recovery.sample.json'), `${JSON.stringify(sample, null, 2)}\n`);
console.log(JSON.stringify({
  ok: true,
  jamAfter: jammed,
  recoveredAfter: recovered,
  recoveredForge: recoveredForge.ok,
  sample: 'docs/collab/p1/forge-audit/g/jam-recovery.sample.json',
}, null, 2));
