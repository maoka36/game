#!/usr/bin/env node
/**
 * 第二炉定向复算。从仓库根目录运行：
 *   node docs/collab/p1/second/grok/run.mjs
 * 只读 1559239 的世界函数，不改游戏代码。
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..', '..', '..', '..');
const SRC = join(REPO, 'docs/collab/gemini/world/src');
const BASELINE = '1559239b12e9fd2192cb0fe2b238d2d81cb45ee8';

function installStorage() {
  const data = Object.create(null);
  const store = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
    setItem(k, v) { data[k] = String(v); },
    removeItem(k) { delete data[k]; },
  };
  globalThis.localStorage = store;
  globalThis.window = globalThis;
}

function src(name) {
  return pathToFileURL(join(SRC, name)).href;
}

installStorage();

const state = await import(src('state.js'));
const data = await import(src('forge-data.js'));
const rules = await import(src('forge-rules.js'));
const craft = await import(src('craft-rules.js'));
const tx = await import(src('forge-tx.js'));
const bran = await import(src('bran-commission.js'));
const supply = await import(src('patrol-supply.js'));
const inventory = await import(src('inventory.js'));

const PATROL = data.ORDER_SLIPS.smallGuildBatch;
const t0 = Date.now();

function fresh() {
  state.configureWorldProfile({ storageKey: 'forge_next_play_v1', areas: ['shop'], shopSpawn: { x: 214, y: 494 } });
  globalThis.localStorage.removeItem('forge_next_play_v1');
  state.resetWorldOnly();
  return state.loadWorldState();
}

function metricsOf(counts) {
  return rules.computeBilletMetrics(data.expandRecipeToSlots(counts));
}

function aim(c) {
  const d = c.w.map((v, k) => v - craft.FORM[c.form].T[k]);
  const k = d.indexOf(Math.max(...d));
  craft.strike(c, 30, craft.SEG_AT[k] * craft.lengthOf(c), d[k] > 5);
}

function forgeCraft(counts, profileId, { handle = 'wood', easy = false, stopEarly = false } = {}) {
  const metrics = metricsOf(counts);
  const c = craft.newCraft({ metrics, profileId, seed: 11, easy, handle, luck: 0 });
  while (c.up.length) craft.skim(c, 0);
  craft.pour(c);
  if (stopEarly) {
    craft.strike(c, 30, craft.SEG_AT[0] * craft.lengthOf(c), false);
    return { c, metrics, technique: craft.shapeOf(c, metrics) };
  }
  for (let i = 0; i < 30 && craft.fitOf(c) < 86; i++) {
    if (c.heat < 0.25) craft.reheat(c);
    aim(c);
  }
  if (!craft.quenchBlade(c)) return { c, metrics, technique: craft.shapeOf(c, metrics) };
  const start = [...c.edge];
  for (let t = 0; t <= 1; t += 0.01) craft.grindAt(c, t, start);
  craft.startFit(c, metrics);
  for (const x of [1, -2, 0]) craft.dropPart(c, x);
  return { c, metrics, technique: craft.shapeOf(c, metrics) };
}

function snapshot(label) {
  const s = state.getWorldState();
  const offer = supply.evaluateMaevePatrolSupplyOffer(s);
  return {
    label,
    gold: s.gold,
    iron: s.materials.iron,
    steel: s.materials.steel,
    maeveDecision: s.chapter1?.maeveDecision ?? null,
    branRepaired: Boolean(s.bran?.repaired),
    branReceipt: s.receipts.find((r) => r.orderId === 'order-bran-first-01') || null,
    warehouseSwords: supply.findEligibleWarehousePatrolSwords(s).map((it) => ({
      itemId: it.itemId, handle: it.handle, weight: it.weight, steel: it.steel ?? it.pureSteel, owner: it.owner,
    })),
    knownPlans: supply.findCraftableKnownPatrolPlans(s),
    offer: {
      eligible: offer.eligible,
      reason: offer.reason,
      stage: offer.stage,
      matchingItemIds: offer.matchingItemIds || null,
      craftablePlans: offer.craftablePlans || null,
      quote: offer.quote,
    },
    cash: state.verifyCashInvariant(),
  };
}

function completeBran() {
  bran.startCommission();
  const forged = forgeCraft(data.BRAN_FIRST_ORDER.suppliedCounts, 'armorPiercer', { handle: 'leather', easy: true });
  const fin = bran.finishCommissionSword(forged.c);
  if (!fin.ok) throw new Error(`bran finish failed: ${fin.reason} fit=${forged.technique.fit}`);
  bran.signCommission(0, '莱恩');
  const paid = bran.deliverCommission();
  bran.closeEpilogue();
  return { forged: { fit: forged.technique.fit, formed: forged.technique.formed, weight: forged.technique.finalWeight, grip: 'two' }, paid };
}

function ruleItem(over) {
  return {
    kind: 'sword',
    grip: 'one',
    formed: true,
    owner: 'warehouse',
    handle: 'wood',
    weight: 12,
    steel: 2,
    pureSteel: 2,
    steelEquiv: 2,
    materialCounts: { iron: 8, steel: 2 },
    ...over,
  };
}

function judge(item) {
  const order = rules.evaluateCraftOrder(PATROL, item);
  const comfort = rules.evaluateCharacterComfort('eileen', item.weight);
  return {
    orderEligible: order.eligible,
    orderReason: order.reason,
    gross: order.total,
    tip: order.tip,
    eileen: comfort.status,
    eileenLabel: comfort.label,
    speedPenalty: comfort.speedPenalty,
  };
}

function getWorldStateItem(itemId) {
  return state.getWorldState().items[itemId];
}

function clearShelfAndStock() {
  state.mutateWorld((st) => {
    for (const id of ['sw-shelf-plain', 'sw-shelf-pref']) {
      if (st.items[id]) st.items[id].owner = 'sold:fixture';
    }
    st.warehouseMaterials.iron = 0;
    st.warehouseMaterials.steel = 0;
    for (const sl of st.bag.slots) {
      if (sl && sl.type === 'mat' && (sl.matId === 'iron' || sl.matId === 'steel')) sl.count = 0;
    }
    inventory.syncMaterialsView(st);
  });
}

const cases = [];
function add(row) {
  cases.push(row);
  return row;
}

// --- 1. 真实新档路径，不改库存 ---
fresh();
const startSnap = snapshot('new_save');
add({
  id: 'S0',
  group: 'supply',
  kind: '实算',
  input: '新档 forge_next_play_v1，未改库存',
  expected: '记录开局金币、材料、货架剑',
  actual: startSnap,
  source: 'state.js createDefaultWorldState; patrol-supply.js evaluateMaevePatrolSupplyOffer',
});

const branRun = completeBran();
const afterBran = snapshot('after_bran_delivery');
add({
  id: 'S1',
  group: 'supply',
  kind: '实算',
  input: '新档完成布兰新造并交付',
  expected: '首笔加工费 15，金币 95，玩家铁钢不被扣',
  actual: { branRun, snap: afterBran },
  source: 'bran-commission.js deliverCommission; forge-tx.js commitForgedSword commission 不扣自料',
});

state.mutateWorld((st) => { st.chapter1.maeveDecision = 'guided_small_guild'; st.chapter1.maeveMet = true; });
const afterMaeve = snapshot('after_maeve_promise_real_new_save');
add({
  id: 'S2',
  group: 'supply',
  kind: '实算',
  input: '真实新档：布兰已交，梅芙 guided_small_guild，库存与货架保持默认',
  expected: '旧供料判断按代码顺序返回；本档不应靠改库存',
  actual: afterMaeve,
  source: 'patrol-supply.js evaluateMaevePatrolSupplyOffer 顺序：担保→已结→已出炉→货架合格剑→已知可做方案',
});

const startOffer = supply.startMaevePatrolSupply();
add({
  id: 'S3',
  group: 'supply',
  kind: '实算',
  input: '真实新档在梅芙担保后调用 startMaevePatrolSupply',
  expected: '若货架仍有合格剑，不得开客料炉',
  actual: { startOffer, gold: state.getWorldState().gold, iron: state.getWorldState().materials.iron, steel: state.getWorldState().materials.steel },
  source: 'patrol-supply.js startMaevePatrolSupply',
});

// 对照：缺旧标志。仍用真实新档库存，只改担保字段。
fresh();
completeBran();
const noFlag = snapshot('missing_maeve_flag');
add({
  id: 'S4',
  group: 'supply',
  kind: '实算',
  input: '真实新档已交布兰，maeveDecision 仍为 null',
  expected: 'not_guaranteed_by_maeve',
  actual: noFlag.offer,
  source: 'patrol-supply.js:260',
});

// 规则对照夹具：任务要求分别看六种返回。标明不是新档。
function fixture(label, setup) {
  fresh();
  completeBran();
  setup();
  const snap = snapshot(label);
  return snap;
}

const fxWarehouse = fixture('fixture_has_warehouse_sword', () => {
  state.mutateWorld((st) => { st.chapter1.maeveDecision = 'guided_small_guild'; });
});
add({
  id: 'S5', group: 'supply', kind: '实算',
  input: '担保后保留默认货架合格剑',
  expected: 'has_warehouse_sword',
  actual: fxWarehouse.offer, source: 'patrol-supply.js findEligibleWarehousePatrolSwords',
});

const fxPlan = fixture('fixture_known_plan', () => {
  clearShelfAndStock();
  state.mutateWorld((st) => {
    st.chapter1.maeveDecision = 'guided_small_guild';
    st.warehouseMaterials.iron = 8;
    st.warehouseMaterials.steel = 2;
    inventory.syncMaterialsView(st);
  });
});
add({
  id: 'S6', group: 'supply', kind: '规则对照',
  input: '夹具：清掉货架剑，仓内留 8 铁 2 钢，担保梅芙',
  expected: 'has_craftable_known_plan（函数会把推荐方 standard_steel_sword 算进已知）',
  actual: fxPlan.offer, source: 'patrol-supply.js:148-149',
});

const fxNone = fixture('fixture_neither', () => {
  clearShelfAndStock();
  state.mutateWorld((st) => { st.chapter1.maeveDecision = 'guided_small_guild'; });
});
add({
  id: 'S7', group: 'supply', kind: '规则对照',
  input: '夹具：无合格货架剑，铁钢为 0，已担保',
  expected: 'ok，可借一炉 8 铁 2 钢',
  actual: fxNone.offer, source: 'patrol-supply.js evaluateMaevePatrolSupplyOffer',
});

let readySnap = null;
let readyFinish = null;
{
  fresh();
  completeBran();
  clearShelfAndStock();
  state.mutateWorld((st) => { st.chapter1.maeveDecision = 'guided_small_guild'; });
  const started = supply.startMaevePatrolSupply();
  const made = forgeCraft({ iron: 8, steel: 2 }, 'light', { handle: 'wood' });
  readyFinish = supply.finishMaevePatrolSword(made.c);
  readySnap = snapshot('fixture_ready');
  add({
    id: 'S8', group: 'supply', kind: '规则对照',
    input: '夹具缺料后开客料炉并出炉木柄',
    expected: 'ready_awaiting_delivery；自料库存仍为 0',
    actual: { started, finish: { ok: readyFinish.ok, itemId: readyFinish.itemId, reason: readyFinish.reason }, snap: readySnap },
    source: 'patrol-supply.js finishMaevePatrolSword; forge-tx.js owner reserved',
  });
}

let deliveredPay = null;
{
  const itemId = readyFinish.itemId;
  const before = state.getWorldState().gold;
  deliveredPay = tx.applyItemDestination(itemId, 'deliver:order', { orderId: PATROL.orderId });
  const again = tx.applyItemDestination(itemId, 'deliver:order', { orderId: PATROL.orderId });
  const after = snapshot('fixture_delivered');
  add({
    id: 'S9', group: 'supply', kind: '规则对照',
    input: '夹具客料木柄剑交给 order-small-guild-01，再交一次',
    expected: '首次净入账 24；重复交付 already_settled；供料判断 already_settled',
    actual: { before, deliveredPay, again, afterOffer: after.offer, gold: after.gold, iron: after.iron, steel: after.steel },
    source: 'forge-tx.js applyItemDestination deliver:order',
  });
}

// --- 2. 交货与手感 ---
const billet82 = metricsOf({ iron: 8, steel: 2 });
for (const handle of ['wood', 'leather']) {
  const item = ruleItem({
    handle,
    weight: billet82.weight,
    steel: billet82.pureSteel,
    pureSteel: billet82.pureSteel,
    steelEquiv: billet82.steelEquiv,
    materialCounts: billet82.counts,
  });
  add({
    id: `W-82-${handle}`,
    group: 'boundary',
    kind: '实算',
    input: { counts: { iron: 8, steel: 2 }, handle, grip: 'one', formed: true, realRecipe: true },
    expected: '订单可收；艾琳重量 12 合手；木柄小费 10',
    actual: { metrics: { weight: billet82.weight, cost: billet82.materialCost, steel: billet82.pureSteel }, ...judge(item) },
    source: 'forge-data.js smallGuildBatch; forge-rules.js evaluateCraftOrder / evaluateCharacterComfort',
  });
}

const weightCases = [
  { weight: 8, steel: 1, realRecipe: false, note: '铁钢十格最轻是 10 铁重 10，重量 8 不是真实铁钢配方' },
  { weight: 9, steel: 1, realRecipe: false, note: '重量 9 不是当前铁钢十格实配方' },
  { weight: 10, steel: 1, realRecipe: false, note: '真实 10 铁重量为 10 但钢为 0；此处只改重量、钢固定 1' },
  { weight: 11, steel: 1, realRecipe: true, note: '对应 9 铁 1 钢' },
  { weight: 15, steel: 1, realRecipe: true, note: '对应 5 铁 5 钢' },
  { weight: 16, steel: 1, realRecipe: true, note: '对应 4 铁 6 钢' },
];
for (const row of weightCases) {
  add({
    id: `W-wt-${row.weight}`,
    group: 'boundary',
    kind: row.realRecipe ? '实算' : '规则测试',
    input: { weight: row.weight, steel: row.steel, handle: 'wood', grip: 'one', formed: true, note: row.note },
    expected: '只变重量，其余保持单手、已成形、钢 1、木柄',
    actual: judge(ruleItem({ weight: row.weight, steel: row.steel, pureSteel: row.steel, steelEquiv: row.steel })),
    source: 'ORDER_SLIPS.smallGuildBatch minWeight 9 maxWeight 15; CHARACTER_COMFORT.eileen 11-15',
  });
}

add({
  id: 'W-steel-0', group: 'boundary', kind: '实算',
  input: { counts: { iron: 10 }, weight: 10, steel: 0, handle: 'wood', grip: 'one', formed: true },
  expected: 'needSteel',
  actual: { metrics: metricsOf({ iron: 10 }), ...judge(ruleItem({ weight: 10, steel: 0, pureSteel: 0, steelEquiv: 0, materialCounts: { iron: 10 } })) },
  source: 'evaluateCraftOrder minSteel 1',
});
add({
  id: 'W-steel-1', group: 'boundary', kind: '实算',
  input: { counts: { iron: 9, steel: 1 }, handle: 'wood', grip: 'one', formed: true },
  expected: '订单可收；艾琳重量 11 合手',
  actual: { metrics: metricsOf({ iron: 9, steel: 1 }), ...judge(ruleItem({
    weight: metricsOf({ iron: 9, steel: 1 }).weight,
    steel: 1, pureSteel: 1, steelEquiv: 1, materialCounts: { iron: 9, steel: 1 },
  })) },
  source: 'computeBilletMetrics + evaluateCraftOrder',
});
add({
  id: 'W-twohand', group: 'boundary', kind: '实算',
  input: { counts: { iron: 8, steel: 2 }, grip: 'two', handle: 'wood', formed: true },
  expected: 'needOneHand',
  actual: judge(ruleItem({ grip: 'two' })),
  source: 'forge-rules.js:221',
});
add({
  id: 'W-unformed', group: 'boundary', kind: '规则测试',
  input: { counts: { iron: 8, steel: 2 }, formed: false, grip: 'one', handle: 'wood' },
  expected: 'unformed',
  actual: judge(ruleItem({ formed: false })),
  source: 'forge-rules.js:217',
});

// 最轻合格自料：真实新档库存上，铁钢配方
const lightSelf = [];
for (let steel = 0; steel <= 4; steel++) {
  const counts = { iron: 10 - steel, steel };
  const m = metricsOf(counts);
  const wood = rules.evaluateCraftOrder(PATROL, ruleItem({
    weight: m.weight, steel: m.pureSteel, pureSteel: m.pureSteel, steelEquiv: m.steelEquiv, materialCounts: m.counts, handle: 'wood',
  }));
  lightSelf.push({
    counts, weight: m.weight, cost: m.materialCost, eligible: wood.eligible, reason: wood.reason, grossWood: wood.total,
    eileen: rules.evaluateCharacterComfort('eileen', m.weight).status,
    stockFits: (m.counts.iron || 0) <= 18 && (m.counts.steel || 0) <= 4,
  });
}
add({
  id: 'W-lightest', group: 'boundary', kind: '实算',
  input: '开局铁钢库存上的五种十格方',
  expected: '最轻合格自料是 9 铁 1 钢，重 11，不是客料 8 铁 2 钢',
  actual: lightSelf,
  source: 'computeBilletMetrics; smallGuildBatch',
});

// 真实货架剑
fresh();
const shelfPlain = state.getWorldState().items['sw-shelf-plain'];
const shelfPref = state.getWorldState().items['sw-shelf-pref'];
add({
  id: 'W-shelf', group: 'boundary', kind: '实算',
  input: '新档货架 sw-shelf-plain / sw-shelf-pref',
  expected: '两把都是现货，能否交巡防单以 evaluateCraftOrder 为准',
  actual: {
    plain: { item: { handle: shelfPlain.handle, weight: shelfPlain.weight, steel: shelfPlain.steel, owner: shelfPlain.owner, grip: shelfPlain.grip || null }, ...judge(shelfPlain) },
    pref: { item: { handle: shelfPref.handle, weight: shelfPref.weight, steel: shelfPref.steel, owner: shelfPref.owner, grip: shelfPref.grip || null }, ...judge(shelfPref) },
  },
  source: 'state.js 开局 items; evaluateCraftOrder',
});

// --- 3. 收益与重试 ---
fresh();
completeBran();
const gold95 = state.getWorldState().gold;
const selfWood = tx.applyItemDestination('sw-shelf-plain', 'deliver:order', { orderId: PATROL.orderId });
const goldAfterSelfWood = state.getWorldState().gold;
const selfWoodAgain = tx.applyItemDestination('sw-shelf-plain', 'deliver:order', { orderId: PATROL.orderId });
add({
  id: 'P-self-wood', group: 'pay', kind: '实算',
  input: '真实新档，布兰已交到 95 金，把货架木柄现货交给巡防单',
  expected: '自料成交入账 108，不是 24；材料仍是开局库存；重复交付失败',
  actual: {
    gold95, selfWood, goldAfterSelfWood, selfWoodAgain,
    iron: state.getWorldState().materials.iron, steel: state.getWorldState().materials.steel,
    receipt: state.getWorldState().receipts.find((r) => r.orderId === PATROL.orderId),
    cash: state.verifyCashInvariant(),
  },
  source: 'forge-tx.js 自料 netPaid = freshEval.total',
});

fresh();
completeBran();
const selfLeather = tx.applyItemDestination('sw-shelf-pref', 'deliver:order', { orderId: PATROL.orderId });
add({
  id: 'P-self-leather', group: 'pay', kind: '实算',
  input: '真实新档 95 金后交付货架皮柄现货',
  expected: '自料皮柄入账 98',
  actual: { selfLeather, gold: state.getWorldState().gold, cash: state.verifyCashInvariant() },
  source: 'smallGuildBatch base 98 tip 10 preferred wood',
});

fresh();
completeBran();
clearShelfAndStock();
state.mutateWorld((st) => { st.chapter1.maeveDecision = 'guided_small_guild'; });
supply.startMaevePatrolSupply();
const leatherCraft = forgeCraft({ iron: 8, steel: 2 }, 'light', { handle: 'leather' });
const leatherFin = supply.finishMaevePatrolSword(leatherCraft.c);
const leatherPay = tx.applyItemDestination(leatherFin.itemId, 'deliver:order', { orderId: PATROL.orderId });
add({
  id: 'P-maeve-leather', group: 'pay', kind: '规则对照',
  input: '缺料夹具，客料皮柄交付',
  expected: '毛收入 98，扣客料 84，净入账 14',
  actual: {
    leatherFin: { ok: leatherFin.ok, itemId: leatherFin.itemId },
    leatherPay, gold: state.getWorldState().gold,
    quote: supply.quotePatrolSupplyDelivery(PATROL, getWorldStateItem(leatherFin.itemId), { eligible: true, total: 98 }),
    cash: state.verifyCashInvariant(),
  },
  source: 'quotePatrolSupplyDelivery; forge-tx.js suppliedDeduction',
});

fresh();
completeBran();
const goldBeforeEquip = state.getWorldState().gold;
const eq = tx.applyItemDestination('sw-shelf-plain', 'equip:smith');
const goldAfterEquip = state.getWorldState().gold;
const back = tx.applyItemDestination('sw-shelf-plain', 'equip:smith');
add({
  id: 'P-equip', group: 'pay', kind: '实算',
  input: '把货架木柄剑换到掌柜手上',
  expected: '换装不改变金币',
  actual: { goldBeforeEquip, eq, goldAfterEquip, secondEquip: back, owner: state.getWorldState().items['sw-shelf-plain'].owner },
  source: 'forge-tx.js equip:smith',
});

fresh();
completeBran();
clearShelfAndStock();
state.mutateWorld((st) => { st.chapter1.maeveDecision = 'guided_small_guild'; });
const goldBeforeAbandon = state.getWorldState().gold;
supply.startMaevePatrolSupply();
const abandoned = supply.abandonMaevePatrolSupply();
const restart = supply.startMaevePatrolSupply();
add({
  id: 'P-abandon', group: 'pay', kind: '规则对照',
  input: '缺料夹具开客料炉后放弃，再重开',
  expected: '放弃与重开都不改变金币和自料',
  actual: {
    goldBeforeAbandon, abandoned, restart,
    gold: state.getWorldState().gold,
    iron: state.getWorldState().materials.iron,
    steel: state.getWorldState().materials.steel,
  },
  source: 'patrol-supply.js abandonMaevePatrolSupply / startMaevePatrolSupply',
});

fresh();
const branAgain = bran.deliverCommission();
completeBran();
const branDup = bran.deliverCommission();
add({
  id: 'P-bran-retry', group: 'pay', kind: '实算',
  input: '未出炉时交付布兰；交付后再交一次',
  expected: '未完成失败；完成后只付一次 15',
  actual: { beforeForge: branAgain, gold: state.getWorldState().gold, branDup, cash: state.verifyCashInvariant() },
  source: 'bran-commission.js deliverCommission',
});

// 自料成品：真实库存锻 8 铁 2 钢木柄
fresh();
completeBran();
const selfForge = forgeCraft({ iron: 8, steel: 2 }, 'light', { handle: 'wood' });
const selfCommit = tx.commitForgedSword({
  opId: 'self-82-wood',
  metrics: selfForge.metrics,
  technique: selfForge.technique,
  profileId: 'light',
  handleChoice: 'wood',
  look: craft.lookOf(selfForge.c),
  history: craft.historyOf(selfForge.c),
});
const selfItem = state.getWorldState().items[selfCommit.itemId];
add({
  id: 'P-self-forged', group: 'pay', kind: '实算',
  input: '真实新档用自料锻 8 铁 2 钢木柄，先不交货',
  expected: '扣 8 铁 2 钢；金币仍 95；料值 84 不是现金支出',
  actual: {
    commit: { ok: selfCommit.ok, reason: selfCommit.reason, itemId: selfCommit.itemId },
    formed: selfForge.technique.formed,
    fit: selfForge.technique.fit,
    weight: selfItem?.weight,
    gold: state.getWorldState().gold,
    iron: state.getWorldState().materials.iron,
    steel: state.getWorldState().materials.steel,
    materialCost: selfItem?.materialCost,
    order: selfItem ? rules.evaluateCraftOrder(PATROL, selfItem) : null,
  },
  source: 'commitForgedSword 自料扣仓+包；recordCash 不记料值',
});

// --- 4. 新手误操作 ---
fresh();
completeBran();
const early = forgeCraft({ iron: 8, steel: 2 }, 'light', { handle: 'wood', stopEarly: true });
const earlyCommit = tx.commitForgedSword({
  opId: 'novice-early', metrics: early.metrics, technique: early.technique, profileId: 'light', handleChoice: 'wood',
});
add({
  id: 'N-unformed', group: 'novice', kind: '实算',
  input: '8 铁 2 钢只轻敲一锤就尝试出炉',
  expected: 'unformed，不扣料',
  actual: {
    fit: early.technique.fit, formed: early.technique.formed, commit: earlyCommit,
    iron: state.getWorldState().materials.iron, steel: state.getWorldState().materials.steel,
  },
  source: 'commitForgedSword formed 检查',
});

const twoHand = forgeCraft({ iron: 8, steel: 2 }, 'armorPiercer', { handle: 'wood' });
const twoCommit = tx.commitForgedSword({
  opId: 'novice-two', metrics: twoHand.metrics, technique: twoHand.technique, profileId: 'armorPiercer', handleChoice: 'wood',
});
const twoItem = state.getWorldState().items[twoCommit.itemId];
const twoEval = twoItem ? rules.evaluateCraftOrder(PATROL, twoItem) : null;
const twoDeliver = twoItem ? tx.applyItemDestination(twoItem.itemId, 'deliver:order', { orderId: PATROL.orderId }) : null;
add({
  id: 'N-wrong-grip', group: 'novice', kind: '实算',
  input: '同样 8 铁 2 钢打成双手重剑再交巡防',
  expected: '出炉可以成功，交货 needOneHand，剑留在仓库',
  actual: {
    formed: twoHand.technique.formed, grip: twoItem?.grip, twoEval, twoDeliver,
    owner: twoItem ? state.getWorldState().items[twoItem.itemId].owner : null,
    gold: state.getWorldState().gold,
  },
  source: 'evaluateCraftOrder grip; applyItemDestination',
});

fresh();
completeBran();
const light = forgeCraft({ iron: 10 }, 'light', { handle: 'wood' });
const lightCommit = tx.commitForgedSword({
  opId: 'novice-light', metrics: light.metrics, technique: light.technique, profileId: 'light', handleChoice: 'wood',
});
const lightItem = state.getWorldState().items[lightCommit.itemId];
add({
  id: 'N-too-light-steel', group: 'novice', kind: '实算',
  input: '自料 10 轻铁单手剑交巡防',
  expected: 'needSteel；重量 10 也低于艾琳舒适下限 11',
  actual: {
    weight: lightItem?.weight,
    eval: lightItem ? rules.evaluateCraftOrder(PATROL, lightItem) : lightCommit,
    comfort: lightItem ? rules.evaluateCharacterComfort('eileen', lightItem.weight) : null,
    deliver: lightItem ? tx.applyItemDestination(lightItem.itemId, 'deliver:order', { orderId: PATROL.orderId }) : null,
    gold: state.getWorldState().gold,
  },
  source: 'smallGuildBatch; eileen comfort',
});

fresh();
completeBran();
const stockBeforeHeavy = {
  iron: state.getWorldState().materials.iron,
  steel: state.getWorldState().materials.steel,
  fourSix: rules.checkForgeMaterialAvailability(state.getWorldState().materials, { iron: 4, steel: 6 }),
};
const heavyOk = forgeCraft({ iron: 6, steel: 4 }, 'light', { handle: 'wood' });
const heavyCommit = tx.commitForgedSword({
  opId: 'novice-4steel', metrics: heavyOk.metrics, technique: heavyOk.technique, profileId: 'light', handleChoice: 'wood',
});
const heavyItem = state.getWorldState().items[heavyCommit.itemId];
add({
  id: 'N-four-steel', group: 'novice', kind: '实算',
  input: '自料 6 铁 4 钢木柄，对照 4 铁 6 钢是否够料',
  expected: '6 铁 4 钢可交；4 铁 6 钢开局不够钢',
  actual: {
    sixFour: {
      formed: heavyOk.technique.formed,
      weight: heavyItem?.weight,
      eval: heavyItem ? rules.evaluateCraftOrder(PATROL, heavyItem) : heavyCommit,
      comfort: heavyItem ? rules.evaluateCharacterComfort('eileen', heavyItem.weight) : null,
    },
    stockBeforeHeavy,
  },
  source: 'checkForgeMaterialAvailability; start steel 4',
});

fresh();
completeBran();
clearShelfAndStock();
state.mutateWorld((st) => { st.chapter1.maeveDecision = 'guided_small_guild'; });
supply.startMaevePatrolSupply();
const wrongMaeve = forgeCraft({ iron: 8, steel: 2 }, 'armorPiercer', { handle: 'wood' });
const wrongFinish = supply.finishMaevePatrolSword(wrongMaeve.c);
add({
  id: 'N-maeve-twohand', group: 'novice', kind: '规则对照',
  input: '客料炉用双手轮廓出炉',
  expected: 'needOneHand，不能出炉',
  actual: wrongFinish,
  source: 'patrol-supply.js finishMaevePatrolSword profileId !== light',
});

// 真实锻打会扣减重量。订单看的是成品重量，不是坯料表上的整数重。
const craftedWeights = [];
for (const [counts, op] of [
  [{ iron: 9, steel: 1 }, 'craft-91'],
  [{ iron: 8, steel: 2 }, 'craft-82'],
  [{ iron: 6, steel: 4 }, 'craft-64'],
]) {
  fresh();
  completeBran();
  const made = forgeCraft(counts, 'light', { handle: 'wood' });
  const commit = tx.commitForgedSword({
    opId: op, metrics: made.metrics, technique: made.technique, profileId: 'light', handleChoice: 'wood',
    look: craft.lookOf(made.c), history: craft.historyOf(made.c),
  });
  const item = commit.ok ? state.getWorldState().items[commit.itemId] : null;
  craftedWeights.push({
    counts,
    billetWeight: made.metrics.weight,
    finalWeight: item?.weight ?? made.technique.finalWeight,
    loss: made.c.loss,
    formed: made.technique.formed,
    order: item ? rules.evaluateCraftOrder(PATROL, item) : commit,
    eileen: item ? rules.evaluateCharacterComfort('eileen', item.weight) : null,
  });
}
add({
  id: 'W-crafted-weight',
  group: 'boundary',
  kind: '实算',
  input: '同一套顺利手法锻 9铁1钢、8铁2钢、6铁4钢，读取成品重量',
  expected: '交货与手感按 technique.finalWeight，不按坯料整数重',
  actual: craftedWeights,
  source: 'craft-rules.js weightOf / shapeOf trimmedScrap; evaluateCraftOrder 使用 item.weight',
});

const elapsedMs = Date.now() - t0;
const out = {
  baseline: BASELINE,
  node: process.version,
  elapsedMs,
  sampleCount: cases.length,
  command: 'node docs/collab/p1/second/grok/run.mjs',
  cases,
};
mkdirSync(HERE, { recursive: true });
writeFileSync(join(HERE, 'cases.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify({
  baseline: BASELINE,
  samples: cases.length,
  elapsedMs,
  newSaveOffer: afterMaeve.offer.reason,
  startSupply: startOffer,
  branGold: afterBran.gold,
  selfWoodPaid: selfWood.paid,
  maeveWoodPaid: deliveredPay?.paid,
  maeveLeatherPaid: leatherPay?.paid,
}, null, 2));
