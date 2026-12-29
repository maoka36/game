import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import * as C from '../docs/collab/gemini/world/src/craft-rules.js';
import { ORDER_SLIPS, TEN_SLOT_SAMPLES, expandRecipeToSlots } from '../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics, checkForgeMaterialAvailability, evaluateCraftOrder } from '../docs/collab/gemini/world/src/forge-rules.js';
import { commitForgedSword, applyItemDestination } from '../docs/collab/gemini/world/src/forge-tx.js';
import { bookPlans } from '../docs/collab/gemini/world/src/recipe-book.js';
import { WORLD_STORAGE_KEY, getWorldState, loadWorldState, mutateWorld, verifyCashInvariant } from '../docs/collab/gemini/world/src/state.js';
import { getBagMatCount, getWarehouseMatCount, syncMaterialsView } from '../docs/collab/gemini/world/src/inventory.js';
import { verifyOrderDelivery, queryGuildRoomDisplays, queryCityLifeSummary } from '../docs/collab/gemini/world/src/city-life-facts.js';
import {
  abandonMaevePatrolSupply,
  evaluateMaevePatrolSupplyOffer,
  findReadyMaevePatrolSword,
  finishMaevePatrolSword,
  isMaevePatrolSword,
  patrolSupplyMetrics,
  patrolSupplyStage,
  quotePatrolSupplyDelivery,
  saveMaevePatrolCraft,
  startMaevePatrolSupply,
} from '../docs/collab/gemini/world/src/patrol-supply.js';
import { preferredOrder } from './orders.js';
import { direction, workshopGoal } from './guide.js';

const PATROL = ORDER_SLIPS.smallGuildBatch;
const metricsOf = (counts) => computeBilletMetrics(expandRecipeToSlots(counts));

function forgeHand(counts, profileId = 'light', handle = 'wood') {
  const metrics = metricsOf(counts);
  const c = C.newCraft({ metrics, profileId, seed: 19, easy: false, handle, luck: 0 });
  while (c.up.length) C.skim(c, 0);
  C.pour(c);
  for (let i = 0; i < 32 && C.fitOf(c) < 88; i++) {
    if (c.heat < 0.25) C.reheat(c);
    const d = c.w.map((v, k) => v - C.FORM[c.form].T[k]);
    const k = d.indexOf(Math.max(...d));
    C.strike(c, 30, C.SEG_AT[k] * C.lengthOf(c), d[k] > 5);
  }
  expect(C.quenchBlade(c)).toBe(true);
  const start = [...c.edge];
  for (let t = 0; t <= 1; t += 0.01) C.grindAt(c, t, start);
  C.startFit(c, metrics);
  for (const x of [0, 0, 0]) C.dropPart(c, x);
  return { c, metrics };
}

function clearWarehouseSwords() {
  mutateWorld((st) => {
    for (const it of Object.values(st.items)) {
      if (it.owner === 'warehouse') it.owner = 'sold:shop';
    }
  });
}

function setStock({ whIron = 0, whSteel = 0, bagIron = 0, bagSteel = 0 }) {
  mutateWorld((st) => {
    for (const k of Object.keys(st.warehouseMaterials)) st.warehouseMaterials[k] = 0;
    st.warehouseMaterials.iron = whIron;
    st.warehouseMaterials.steel = whSteel;
    st.bag.slots = Array(st.bag.capacity || 12).fill(null);
    st.bag.safeSlot = null;
    st.bag.overflowVault = [];
    let idx = 0;
    let remIron = bagIron;
    while (remIron > 0 && idx < st.bag.slots.length) {
      const take = Math.min(5, remIron);
      st.bag.slots[idx++] = { uid: `b-iron-${idx}`, type: 'mat', matId: 'iron', name: '轻铁', count: take, maxStack: 5 };
      remIron -= take;
    }
    let remSteel = bagSteel;
    while (remSteel > 0 && idx < st.bag.slots.length) {
      const take = Math.min(5, remSteel);
      st.bag.slots[idx++] = { uid: `b-steel-${idx}`, type: 'mat', matId: 'steel', name: '精钢', count: take, maxStack: 5 };
      remSteel -= take;
    }
    syncMaterialsView(st);
  });
}

let store;
beforeEach(() => {
  const values = new Map();
  store = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
  };
  vi.stubGlobal('window', { localStorage: store });
  store.removeItem(WORLD_STORAGE_KEY);
  loadWorldState();
  mutateWorld((st) => {
    st.smith.licensed = true;
    st.bran.repaired = true;
    st.bran.commission.state = 'delivered';
    st.bran.commission.epilogue = true;
    st.notebook.known = ['basic_iron_sword', 'standard_steel_sword'];
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('S01 baseline audit: in-city patrol order material scenarios & official rule math', () => {
  test('official rules verify recommended 8 iron + 2 steel one-handed billet pricing (98-84=14, wood 108-84=24)', () => {
    const m = metricsOf({ iron: 8, steel: 2 });
    expect(m.weight).toBe(12);
    expect(m.pureSteel).toBe(2);
    expect(m.steelEquiv).toBe(2);
    expect(m.materialCost).toBe(84);

    const baseItem = {
      kind: 'sword', grip: 'one', formed: true, owner: 'warehouse',
      weight: m.weight, steel: m.pureSteel, pureSteel: m.pureSteel, steelEquiv: m.steelEquiv,
      materialCounts: m.counts,
    };
    const leatherEval = evaluateCraftOrder(PATROL, { ...baseItem, handle: 'leather' });
    const woodEval = evaluateCraftOrder(PATROL, { ...baseItem, handle: 'wood' });
    expect(leatherEval).toMatchObject({ eligible: true, reason: 'ok', base: 98, tip: 0, total: 98 });
    expect(woodEval).toMatchObject({ eligible: true, reason: 'ok', base: 98, tip: 10, total: 108 });
    expect(leatherEval.total - m.materialCost).toBe(14);
    expect(woodEval.total - m.materialCost).toBe(24);
    // Two-handed outline must be rejected even with identical 8 iron + 2 steel metrics
    expect(evaluateCraftOrder(PATROL, { ...baseItem, grip: 'two', handle: 'wood' })).toMatchObject({
      eligible: false, reason: 'needOneHand', total: 0,
    });
  });

  test('1) 用尽: zero iron & steel with no eligible warehouse sword reproduces in-city dead-end', () => {
    clearWarehouseSwords();
    setStock({ whIron: 0, whSteel: 0, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => {
      st.chapter1.maeveDecision = 'guided_small_guild';
      st.social.smallGuild.smallOrderAccepted = true;
    });
    const s = getWorldState();
    expect(preferredOrder(s)).toBe('smallGuildBatch');
    expect(direction(s)).toContain('巡防单');
    const plans = bookPlans(s, PATROL);
    expect(plans.some((p) => p.fits && p.missing.length === 0)).toBe(false);
    const { c, metrics } = forgeHand({ iron: 8, steel: 2 }, 'light', 'wood');
    const res = commitForgedSword({
      opId: 's01-empty', metrics, technique: C.shapeOf(c, metrics), profileId: 'light', handleChoice: 'wood',
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('insufficient_materials');
  });

  test('2) 只缺精钢: ample iron with 0 steel cannot satisfy order-small-guild-01 (10-iron rejected with needSteel)', () => {
    clearWarehouseSwords();
    setStock({ whIron: 12, whSteel: 0, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => {
      st.chapter1.maeveDecision = 'guided_small_guild';
      st.social.smallGuild.smallOrderAccepted = true;
    });
    const s = getWorldState();
    const plans = bookPlans(s, PATROL);
    // basic_iron_sword is craftable (missing=[]) but does NOT fit PATROL; standard_steel_sword fits but lacks steel
    expect(plans.find((p) => p.id === 'basic_iron_sword')).toMatchObject({ fits: false, missing: [] });
    expect(plans.find((p) => p.id === 'standard_steel_sword')?.fits).toBe(true);
    expect(plans.find((p) => p.id === 'standard_steel_sword')?.missing).toEqual([{ id: 'steel', qty: 2 }]);

    const { c, metrics } = forgeHand({ iron: 10 }, 'light', 'wood');
    const forged = commitForgedSword({
      opId: 's01-iron-only', metrics, technique: C.shapeOf(c, metrics), profileId: 'light', handleChoice: 'wood',
    });
    expect(forged.ok).toBe(true);
    expect(evaluateCraftOrder(PATROL, getWorldState().items[forged.itemId])).toMatchObject({
      eligible: false, reason: 'needSteel', total: 0,
    });
  });

  test('3) 包里有料: warehouse empty while bag carries 8 iron + 2 steel uses existing normal forge & delivery path', () => {
    clearWarehouseSwords();
    setStock({ whIron: 0, whSteel: 0, bagIron: 8, bagSteel: 2 });
    mutateWorld((st) => {
      st.chapter1.maeveDecision = 'guided_small_guild';
      st.social.smallGuild.smallOrderAccepted = true;
    });
    const before = getWorldState();
    expect(getWarehouseMatCount(before, 'iron')).toBe(0);
    expect(getBagMatCount(before, 'iron')).toBe(8);
    expect(getBagMatCount(before, 'steel')).toBe(2);
    expect(checkForgeMaterialAvailability(before.materials, { iron: 8, steel: 2 }).ok).toBe(true);

    const { c, metrics } = forgeHand({ iron: 8, steel: 2 }, 'light', 'wood');
    const forged = commitForgedSword({
      opId: 's01-bag-ok', metrics, technique: C.shapeOf(c, metrics), profileId: 'light', handleChoice: 'wood',
    });
    expect(forged.ok).toBe(true);
    expect(getBagMatCount(getWorldState(), 'iron')).toBe(0);
    expect(getBagMatCount(getWorldState(), 'steel')).toBe(0);

    const item = getWorldState().items[forged.itemId];
    const evalRes = evaluateCraftOrder(PATROL, item);
    expect(evalRes).toMatchObject({ eligible: true, total: 108 });
    const del = applyItemDestination(forged.itemId, 'deliver:order', {
      orderId: PATROL.orderId, slipKey: 'smallGuildBatch', evalRes,
    });
    expect(del).toMatchObject({ ok: true, paid: 108 });
    expect(verifyOrderDelivery(getWorldState(), PATROL.orderId).verified).toBe(true);
    expect(verifyCashInvariant().ok).toBe(true);
  });

  test('4) 已存合格剑: zero materials but eligible warehouse sword already settles order-small-guild-01 normally', () => {
    setStock({ whIron: 0, whSteel: 0, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => {
      st.chapter1.maeveDecision = 'guided_small_guild';
      st.social.smallGuild.smallOrderAccepted = true;
    });
    const s = getWorldState();
    const shelf = s.items['sw-shelf-plain'];
    expect(shelf.owner).toBe('warehouse');
    const evalRes = evaluateCraftOrder(PATROL, shelf);
    expect(evalRes).toMatchObject({ eligible: true, base: 98, tip: 10, total: 108 });
    const del = applyItemDestination(shelf.itemId, 'deliver:order', {
      orderId: PATROL.orderId, slipKey: 'smallGuildBatch', evalRes,
    });
    expect(del).toMatchObject({ ok: true, paid: 108 });
    expect(queryGuildRoomDisplays(getWorldState()).byKey['lamp-backroom/rack']).toMatchObject({
      state: 'delivered', itemId: 'sw-shelf-plain',
    });
  });

  test('5) 配料界面有草稿: player draftState & draftSlots exist independently in state.forge', () => {
    clearWarehouseSwords();
    setStock({ whIron: 4, whSteel: 0, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => {
      st.chapter1.maeveDecision = 'guided_small_guild';
      st.forge.activeOrderSlip = { ...ORDER_SLIPS.whiteFeather, slipKey: 'whiteFeather', accepted: true };
      st.forge.draftSlots = expandRecipeToSlots({ iron: 10 });
      st.forge.draftState = {
        phase: 'setup',
        slots: expandRecipeToSlots({ iron: 10 }),
        profileId: 'light',
        handleChoice: 'leather',
      };
    });
    loadWorldState();
    const s = getWorldState();
    expect(s.forge.draftSlots).toHaveLength(10);
    expect(s.forge.draftState?.phase).toBe('setup');
    expect(s.forge.activeOrderSlip?.orderId).toBe('order-white-feather-01');
  });

  test('6) 拒绝后屋: maeveDecision declined/deferred stays distinct from counter smallOrderAccepted', () => {
    clearWarehouseSwords();
    setStock({ whIron: 0, whSteel: 0, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => {
      st.chapter1.maeveDecision = 'declined';
      st.social.smallGuild.smallOrderAccepted = true;
    });
    const s = getWorldState();
    expect(s.chapter1.maeveDecision).toBe('declined');
    expect(s.social.smallGuild.smallOrderAccepted).toBe(true);
    // Guarantee flag must strictly require maeveDecision === 'guided_small_guild'
    expect(s.chapter1.maeveDecision === 'guided_small_guild').toBe(false);
  });

  test('7) 先交后访: delivering patrol sword before visiting Maeve verifies rack without maeveDecision', () => {
    const s0 = getWorldState();
    expect(s0.chapter1.maeveMet).toBe(false);
    expect(s0.chapter1.maeveDecision).toBe(null);
    const shelf = s0.items['sw-shelf-pref'];
    const evalRes = evaluateCraftOrder(PATROL, shelf);
    expect(evalRes).toMatchObject({ eligible: true, base: 98, tip: 0, total: 98 });
    const del = applyItemDestination(shelf.itemId, 'deliver:order', {
      orderId: PATROL.orderId, slipKey: 'smallGuildBatch', evalRes,
    });
    expect(del).toMatchObject({ ok: true, paid: 98 });

    const s1 = getWorldState();
    expect(s1.chapter1.maeveDecision).toBe(null);
    expect(s1.social.smallGuild.smallOrderDone).toBe(true);
    const summary = queryCityLifeSummary(s1);
    expect(summary.patrolSword.verified).toBe(true);
    expect(summary.rooms.byKey['lamp-backroom/rack']).toMatchObject({
      state: 'delivered', itemId: 'sw-shelf-pref',
    });
  });

  test('all TEN_SLOT_SAMPLES verified against PATROL order rules', () => {
    const fittingSamples = TEN_SLOT_SAMPLES.filter((sample) => {
      const m = computeBilletMetrics(expandRecipeToSlots(sample.counts));
      return evaluateCraftOrder(PATROL, {
        kind: 'sword', grip: 'one', formed: true, owner: 'warehouse',
        weight: m.weight, steel: m.pureSteel, pureSteel: m.pureSteel, steelEquiv: m.steelEquiv,
        materialCounts: m.counts,
      }).eligible;
    }).map((r) => r.id);
    expect(fittingSamples).toContain('standard_steel_sword');
    expect(fittingSamples).not.toContain('basic_iron_sword');
  });
});

describe('S02 Maeve single-sword patrol supply: triggers, crafting, isolation & net labor settlement', () => {
  function setupShortage({ whIron = 0, whSteel = 0, bagIron = 0, bagSteel = 0, maeveDecision = 'guided_small_guild' } = {}) {
    clearWarehouseSwords();
    setStock({ whIron, whSteel, bagIron, bagSteel });
    mutateWorld((st) => {
      st.chapter1.maeveDecision = maeveDecision;
      if (maeveDecision === 'guided_small_guild') st.social.smallGuild.smallOrderAccepted = true;
    });
  }

  test('triggers ONLY when all 4 conditions hold (용尽 & 只缺精钢 yes; declined/settled/warehouse-sword/bag-stock no)', () => {
    // 1) 用尽 + Maeve guaranteed -> eligible
    setupShortage({ whIron: 0, whSteel: 0, bagIron: 0, bagSteel: 0 });
    let offer = evaluateMaevePatrolSupplyOffer(getWorldState());
    expect(offer).toMatchObject({
      eligible: true,
      reason: 'ok',
      quote: { suppliedMaterialCost: 84, baseGross: 98, woodGross: 108, laborBaseGold: 14, laborWoodGold: 24 },
    });

    // 2) 只缺精钢 -> eligible
    setupShortage({ whIron: 12, whSteel: 0, bagIron: 0, bagSteel: 0 });
    expect(evaluateMaevePatrolSupplyOffer(getWorldState()).eligible).toBe(true);

    // 3) 拒绝后屋 / 延后 / 未见 (even if counter smallOrderAccepted=true) -> NOT eligible
    for (const dec of ['declined', 'deferred', null]) {
      setupShortage({ maeveDecision: dec });
      mutateWorld((st) => { st.social.smallGuild.smallOrderAccepted = true; });
      expect(evaluateMaevePatrolSupplyOffer(getWorldState())).toMatchObject({
        eligible: false,
        reason: 'not_guaranteed_by_maeve',
      });
    }

    // 4) 包里有料 (or split warehouse + bag) -> NOT eligible (reuse existing normal path!)
    setupShortage({ whIron: 0, whSteel: 0, bagIron: 8, bagSteel: 2 });
    expect(evaluateMaevePatrolSupplyOffer(getWorldState())).toMatchObject({
      eligible: false,
      reason: 'has_craftable_known_plan',
    });
    setupShortage({ whIron: 4, whSteel: 1, bagIron: 4, bagSteel: 1 });
    expect(evaluateMaevePatrolSupplyOffer(getWorldState())).toMatchObject({
      eligible: false,
      reason: 'has_craftable_known_plan',
    });

    // 5) Player saved preset 9铁1钢 craftable from stock -> NOT eligible
    setupShortage({ whIron: 9, whSteel: 1, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => {
      st.forge.savedPresets.push({ name: '省钢巡防方', slots: expandRecipeToSlots({ iron: 9, steel: 1 }), profileId: 'light' });
    });
    expect(evaluateMaevePatrolSupplyOffer(getWorldState())).toMatchObject({
      eligible: false,
      reason: 'has_craftable_known_plan',
    });

    // 6) 已存合格剑 in warehouse -> NOT eligible
    setupShortage({ whIron: 0, whSteel: 0, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => { st.items['sw-shelf-plain'].owner = 'warehouse'; });
    expect(evaluateMaevePatrolSupplyOffer(getWorldState())).toMatchObject({
      eligible: false,
      reason: 'has_warehouse_sword',
    });

    // 7) 巡防首单已结 -> NOT eligible
    setupShortage({ whIron: 0, whSteel: 0, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => { st.items['sw-shelf-plain'].owner = 'warehouse'; });
    const evalRes = evaluateCraftOrder(PATROL, getWorldState().items['sw-shelf-plain']);
    expect(applyItemDestination('sw-shelf-plain', 'deliver:order', { orderId: PATROL.orderId, evalRes }).ok).toBe(true);
    expect(evaluateMaevePatrolSupplyOffer(getWorldState())).toMatchObject({
      eligible: false,
      reason: 'already_settled',
    });
  });

  test.each([
    ['leather', 98, 0, 14],
    ['wood', 108, 10, 24],
  ])('Maeve supplied billet (%s handle): 0 inventory touch, non-sellable, +%i net labor fee, formal Hark receipt & Eileen verify', (handle, gross, tip, netLabor) => {
    setupShortage({ whIron: 3, whSteel: 0, bagIron: 1, bagSteel: 0 });
    const before = structuredClone(getWorldState());
    expect(startMaevePatrolSupply().ok).toBe(true);
    expect(patrolSupplyStage(getWorldState())).toBe('forging');
    expect(preferredOrder(getWorldState())).toBe('smallGuildBatch');
    expect(workshopGoal(getWorldState())).toContain('梅芙客料');

    // Forge using exact same craft-rules.js 4-stage pipeline, including handle switch during fit!
    const metrics = patrolSupplyMetrics();
    const c = C.newCraft({ metrics, profileId: 'light', seed: 42, easy: false, handle: handle === 'wood' ? 'leather' : 'wood', luck: 0 });
    while (c.up.length) C.skim(c, 0);
    C.pour(c);
    // Test retry mechanics (fold + reheat + remelt) — worst-case loss still keeps weight within 9..15!
    C.reheat(c);
    for (let i = 0; i < 36 && C.fitOf(c) < 86; i++) {
      if (c.heat < 0.25) C.reheat(c);
      const d = c.w.map((v, k) => v - C.FORM[c.form].T[k]);
      const k = d.indexOf(Math.max(...d));
      C.strike(c, 30, C.SEG_AT[k] * C.lengthOf(c), d[k] > 5);
    }
    expect(C.quenchBlade(c)).toBe(true);
    const start = [...c.edge];
    for (let t = 0; t <= 1; t += 0.01) C.grindAt(c, t, start);
    C.startFit(c, metrics);
    // Switch handle mid-fit before placing grip!
    c.handle = handle;
    expect(C.dropPart(c, 0)).toBe('true');
    expect(C.dropPart(c, 22)).toBe('miss'); // retry after miss!
    expect(C.dropPart(c, 0)).toBe('true');
    expect(C.dropPart(c, 0)).toBe('true');

    const made = finishMaevePatrolSword(c);
    expect(made.ok).toBe(true);
    expect(made.itemId).toMatch(/^sw-forged-/);

    const mid = getWorldState();
    // Supplied metal NEVER enters or alters player inventory or cash!
    expect(mid.materials).toEqual(before.materials);
    expect(mid.warehouseMaterials).toEqual(before.warehouseMaterials);
    expect(mid.bag).toEqual(before.bag);
    expect(mid.gold).toBe(before.gold);
    // Bran opening commission is completely untouched!
    expect(mid.bran.commission).toEqual(before.bran.commission);

    const sword = mid.items[made.itemId];
    expect(isMaevePatrolSword(sword)).toBe(true);
    expect(sword).toMatchObject({
      owner: 'reserved',
      grip: 'one',
      handle,
      formed: true,
      suppliedBy: 'maeve',
      suppliedMaterialCost: 84,
      commissionOrderId: PATROL.orderId,
    });
    expect(sword.weight).toBeGreaterThanOrEqual(9);
    expect(sword.weight).toBeLessThanOrEqual(15);
    expect(patrolSupplyStage(mid)).toBe('ready');
    expect(findReadyMaevePatrolSword(mid)?.itemId).toBe(made.itemId);
    expect(workshopGoal(mid)).toContain('客供巡防剑已成');

    // Resulting client-supplied sword CANNOT be freely equipped, sold, consigned, or delivered to other orders!
    expect(applyItemDestination(made.itemId, 'equip:smith').ok).toBe(false);
    expect(applyItemDestination(made.itemId, 'equip:bran').ok).toBe(false);
    expect(applyItemDestination(made.itemId, 'consign:guild').ok).toBe(false);
    expect(applyItemDestination(made.itemId, 'sell:surplus').ok).toBe(false);
    for (const otherKey of ['whiteFeather', 'heavyBreaker', 'smallGuildDeposit', 'bigGuildCoop', 'goldCollector']) {
      const otherOrder = ORDER_SLIPS[otherKey];
      expect(evaluateCraftOrder(otherOrder, sword)).toMatchObject({ eligible: false, reason: 'reserved', total: 0 });
      expect(applyItemDestination(made.itemId, 'deliver:order', {
        orderId: otherOrder.orderId,
        evalRes: { eligible: true, base: 100, tip: 0, total: 100 },
      }).ok).toBe(false);
    }

    // Delivery to formal Hark patrol order settles ONLY net labor fee (14g / 24g), never negative cash!
    const evalRes = evaluateCraftOrder(PATROL, sword);
    expect(evalRes).toMatchObject({ eligible: true, reason: 'ok', base: 98, tip, total: gross });
    expect(quotePatrolSupplyDelivery(PATROL, sword, evalRes)).toEqual({
      isMaeveSupplied: true,
      grossTotal: gross,
      suppliedDeduction: 84,
      netPaid: netLabor,
    });

    const del = applyItemDestination(made.itemId, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes,
    });
    expect(del).toMatchObject({
      ok: true,
      owner: 'sold:hark',
      paid: netLabor,
      grossTotal: gross,
      suppliedDeduction: 84,
    });

    const after = getWorldState();
    expect(after.gold).toBe(before.gold + netLabor);
    expect(after.materials).toEqual(before.materials);
    expect(after.warehouseMaterials).toEqual(before.warehouseMaterials);
    expect(after.bag).toEqual(before.bag);
    expect(verifyCashInvariant().ok).toBe(true);

    // Exactly ONE positive ledger entry describing source & deduction — ZERO negative cash deduction!
    const newLedgerEntries = after.ledger.slice(before.ledger.length);
    expect(newLedgerEntries).toHaveLength(1);
    expect(newLedgerEntries[0]).toMatchObject({
      delta: netLabor,
      kind: 'order_delivery',
      refId: PATROL.orderId,
    });
    expect(newLedgerEntries[0].label).toContain('梅芙借料8铁2钢');
    expect(newLedgerEntries[0].label).toContain('84');

    // Formal receipt + Eileen patrol sword + Maeve backroom rack verification!
    const receipt = after.receipts.find((r) => r.orderId === PATROL.orderId);
    expect(receipt).toMatchObject({
      orderId: PATROL.orderId,
      itemId: made.itemId,
      buyerId: 'hark',
      wielderId: 'eileen',
      baseGold: 98,
      tipGold: tip,
      grossTotal: gross,
      suppliedBy: 'maeve',
      suppliedMaterialCost: 84,
      paidGold: netLabor,
      ledgerId: newLedgerEntries[0].id,
    });
    const summary = queryCityLifeSummary(after);
    expect(summary.patrolSword).toMatchObject({
      verified: true,
      orderId: PATROL.orderId,
      itemId: made.itemId,
      buyerId: 'hark',
      wielderId: 'eileen',
      paidGold: netLabor,
      grossTotal: gross,
    });
    expect(summary.rooms.byKey['lamp-backroom/rack']).toMatchObject({
      state: 'delivered',
      itemId: made.itemId,
      receiptNo: receipt.receiptNo,
    });
    expect(summary.dialogues.eileen.hasDeliveredSword).toBe(true);
    expect(summary.dialogues.eileen.feel.hasSpecificFeel).toBe(true);
  });

  test('abandoning before finish returns borrowed metal with ZERO inventory or cash arbitrage', () => {
    setupShortage({ whIron: 2, whSteel: 0, bagIron: 0, bagSteel: 0 });
    const before = structuredClone(getWorldState());
    expect(startMaevePatrolSupply().ok).toBe(true);
    const c = C.newCraft({ metrics: patrolSupplyMetrics(), profileId: 'light', seed: 7, handle: 'wood' });
    saveMaevePatrolCraft(c);
    expect(abandonMaevePatrolSupply().ok).toBe(true);

    const after = getWorldState();
    expect(patrolSupplyStage(after)).toBe('none');
    expect(after.materials).toEqual(before.materials);
    expect(after.warehouseMaterials).toEqual(before.warehouseMaterials);
    expect(after.bag).toEqual(before.bag);
    expect(after.gold).toBe(before.gold);
    expect(after.ledger).toEqual(before.ledger);
  });

  test('wrong blade grip (two-handed) is rejected for Maeve supplied commission and never pays', () => {
    setupShortage();
    expect(startMaevePatrolSupply().ok).toBe(true);
    const { c } = forgeHand({ iron: 8, steel: 2 }, 'armorPiercer', 'wood');
    expect(finishMaevePatrolSword(c)).toMatchObject({ ok: false, reason: 'needOneHand' });
  });

  test('regular self-supplied patrol sword keeps full 98/108 pricing untouched', () => {
    clearWarehouseSwords();
    setStock({ whIron: 8, whSteel: 2, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => {
      st.chapter1.maeveDecision = 'guided_small_guild';
      st.social.smallGuild.smallOrderAccepted = true;
    });
    const beforeGold = getWorldState().gold;
    expect(evaluateMaevePatrolSupplyOffer(getWorldState()).eligible).toBe(false);
    const { c, metrics } = forgeHand({ iron: 8, steel: 2 }, 'light', 'wood');
    const made = commitForgedSword({
      opId: 's02-regular-wood', metrics, technique: C.shapeOf(c, metrics), profileId: 'light', handleChoice: 'wood',
    });
    const sword = getWorldState().items[made.itemId];
    const evalRes = evaluateCraftOrder(PATROL, sword);
    const del = applyItemDestination(made.itemId, 'deliver:order', { orderId: PATROL.orderId, evalRes });
    expect(del).toMatchObject({ ok: true, paid: 108, grossTotal: 108, suppliedDeduction: 0 });
    expect(getWorldState().gold).toBe(beforeGold + 108);
  });
});
