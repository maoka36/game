import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import * as C from '../docs/collab/gemini/world/src/craft-rules.js';
import { ORDER_SLIPS, TEN_SLOT_SAMPLES, expandRecipeToSlots } from '../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics, checkForgeMaterialAvailability, evaluateCraftOrder } from '../docs/collab/gemini/world/src/forge-rules.js';
import { commitForgedSword, applyItemDestination } from '../docs/collab/gemini/world/src/forge-tx.js';
import { bookPlans } from '../docs/collab/gemini/world/src/recipe-book.js';
import { WORLD_STORAGE_KEY, getWorldPersistenceStatus, getWorldState, loadWorldState, mutateWorld, verifyCashInvariant } from '../docs/collab/gemini/world/src/state.js';
import { closeEpilogue, deliverCommission, finishCommissionSword, startCommission } from '../docs/collab/gemini/world/src/bran-commission.js';
import { getBagMatCount, getWarehouseMatCount, syncMaterialsView } from '../docs/collab/gemini/world/src/inventory.js';
import { verifyOrderDelivery, queryGuildRoomDisplays, queryCityLifeSummary } from '../docs/collab/gemini/world/src/city-life-facts.js';
import {
  abandonMaevePatrolSupply,
  evaluateMaevePatrolSupplyOffer,
  evaluatePatrolOrderChoice,
  findReadyMaevePatrolSword,
  finishMaevePatrolSword,
  isMaevePatrolSword,
  patrolSupplyMetrics,
  patrolSupplyStage,
  quotePatrolSupplyDelivery,
  saveMaevePatrolCraft,
  startMaevePatrolSupply,
} from '../docs/collab/gemini/world/src/patrol-supply.js';
import { WORLD_REASON_TEXT } from '../docs/collab/gemini/world/src/pricing.js';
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
      st.bran.repaired = true;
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
      st.bran.repaired = true;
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
      st.bran.repaired = true;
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
      st.bran.repaired = true;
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

  test('triggers ONLY when all 4 conditions hold (用尽 & 只缺精钢 yes; declined/settled/warehouse-sword/bag-stock no)', () => {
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
  ])('Maeve supplied billet (%s handle, gross %i, tip %i): 0 inventory touch, non-sellable, +%i net labor fee, formal Hark receipt & Eileen verify', (handle, gross, tip, netLabor) => {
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
      st.bran.repaired = true;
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

describe('S03 save durability, interruptions, rapid double-click, legacy saves & draft isolation', () => {
  function setupShortageWithOwnDraft() {
    // Complete Bran's real opening commission first so bran.commission is genuinely delivered with receipt & ledger!
    startCommission();
    const { c: branCraft } = forgeHand({ iron: 4, steel: 6 }, 'armorPiercer', 'leather');
    expect(finishCommissionSword(branCraft).ok).toBe(true);
    expect(deliverCommission().ok).toBe(true);
    closeEpilogue();
    clearWarehouseSwords();
    setStock({ whIron: 4, whSteel: 0, bagIron: 1, bagSteel: 0 });
    mutateWorld((st) => {
      st.chapter1.maeveDecision = 'guided_small_guild';
      st.social.smallGuild.smallOrderAccepted = true;
      // Active other order (White Feather) + player's own in-progress anvil draft + lastForgeSnapshot!
      st.forge.activeOrderSlip = { ...ORDER_SLIPS.whiteFeather, slipKey: 'whiteFeather', accepted: true };
      st.forge.orderStates['order-white-feather-01'] = 'carried';
      st.forge.draftSlots = expandRecipeToSlots({ iron: 10 });
      st.forge.lockedSlotIndices = [0, 9];
      st.forge.draftState = {
        phase: 'anvil',
        slots: expandRecipeToSlots({ iron: 10 }),
        lockedSlotIndices: [0, 9],
        profileId: 'light',
        handleChoice: 'leather',
        keepRidge: true,
        guardFold: 'inward',
        sim: { w: [20, 18, 16], len: 170, temp: 82, strikes: 3 },
      };
      st.forge.lastForgeSnapshot = { itemId: 'sw-prev-own', label: '自有试坯', weight: 10 };
    });
  }

  test('reload at every stage (start, smelt, hammer, grind, fit, ready, delivered) loses zero progress and keeps own drafts/orders intact', () => {
    setupShortageWithOwnDraft();
    const initial = structuredClone(getWorldState());
    const ownDraftSlots = structuredClone(initial.forge.draftSlots);
    const ownDraftState = structuredClone(initial.forge.draftState);
    const ownLocks = structuredClone(initial.forge.lockedSlotIndices);
    const ownSlip = structuredClone(initial.forge.activeOrderSlip);
    const ownSnapshot = structuredClone(initial.forge.lastForgeSnapshot);
    const ownBran = structuredClone(initial.bran);
    const ownSmith = structuredClone(initial.smith);

    // 1) Start + rapid double-click start + reload
    const s1 = startMaevePatrolSupply();
    const s2 = startMaevePatrolSupply();
    expect(s1.ok && s2.ok).toBe(true);
    expect(s2.opId).toBe(s1.opId);
    loadWorldState();
    expect(patrolSupplyStage(getWorldState())).toBe('forging');
    expect(getWorldState().social.smallGuild.patrolSupply.opId).toBe(s1.opId);

    // 2) Smelt interruption + reload
    const metrics = patrolSupplyMetrics();
    const c = C.newCraft({ metrics, profileId: 'light', seed: 77, easy: false, handle: 'wood', luck: 0 });
    C.skim(c, 0);
    C.skim(c, 0);
    saveMaevePatrolCraft(c);
    loadWorldState();
    let loadedCraft = getWorldState().social.smallGuild.patrolSupply.craft;
    expect(C.validCraft(loadedCraft)).toBe(true);
    expect(loadedCraft).toMatchObject({ stage: 'smelt', took: 2 });

    // 3) Hammer interruption + reload
    C.pour(loadedCraft);
    for (let i = 0; i < 6; i++) {
      const d = loadedCraft.w.map((v, k) => v - C.FORM[loadedCraft.form].T[k]);
      const k = d.indexOf(Math.max(...d));
      C.strike(loadedCraft, 30, C.SEG_AT[k] * C.lengthOf(loadedCraft), d[k] > 5);
    }
    saveMaevePatrolCraft(loadedCraft);
    loadWorldState();
    loadedCraft = getWorldState().social.smallGuild.patrolSupply.craft;
    expect(C.validCraft(loadedCraft)).toBe(true);
    expect(loadedCraft.stage).toBe('hammer');
    expect(loadedCraft.light + loadedCraft.heavy).toBe(6);

    // 4) Finish hammer -> quench -> partial grind interruption + reload
    for (let i = 0; i < 30 && C.fitOf(loadedCraft) < 88; i++) {
      if (loadedCraft.heat < 0.25) C.reheat(loadedCraft);
      const d = loadedCraft.w.map((v, k) => v - C.FORM[loadedCraft.form].T[k]);
      const k = d.indexOf(Math.max(...d));
      C.strike(loadedCraft, 30, C.SEG_AT[k] * C.lengthOf(loadedCraft), d[k] > 5);
    }
    expect(C.quenchBlade(loadedCraft)).toBe(true);
    const startEdge = [...loadedCraft.edge];
    for (let t = 0; t <= 0.5; t += 0.02) C.grindAt(loadedCraft, t, startEdge);
    saveMaevePatrolCraft(loadedCraft);
    loadWorldState();
    loadedCraft = getWorldState().social.smallGuild.patrolSupply.craft;
    expect(C.validCraft(loadedCraft)).toBe(true);
    expect(loadedCraft.stage).toBe('grind');
    expect(C.edgeOf(loadedCraft).mean).toBeGreaterThan(0.2);

    // 5) Finish grind -> partial fit interruption (switch handle + drop 2 parts) + reload
    const edge2 = [...loadedCraft.edge];
    for (let t = 0; t <= 1; t += 0.01) C.grindAt(loadedCraft, t, edge2);
    C.startFit(loadedCraft, metrics);
    loadedCraft.handle = 'wood';
    expect(C.dropPart(loadedCraft, 0)).toBe('true');
    expect(C.dropPart(loadedCraft, 0)).toBe('true');
    saveMaevePatrolCraft(loadedCraft);
    loadWorldState();
    loadedCraft = getWorldState().social.smallGuild.patrolSupply.craft;
    expect(C.validCraft(loadedCraft)).toBe(true);
    expect(loadedCraft).toMatchObject({ stage: 'fit', part: 2, handle: 'wood' });

    // 6) Final part + rapid triple-click commit -> strictly ONE item, recoverable across reload!
    expect(C.dropPart(loadedCraft, 0)).toBe('true');
    const c1 = finishMaevePatrolSword(loadedCraft);
    const c2 = finishMaevePatrolSword(loadedCraft);
    const c3 = finishMaevePatrolSword(loadedCraft);
    expect(c1.ok && c2.ok && c3.ok).toBe(true);
    expect(c2.itemId).toBe(c1.itemId);
    expect(c3.itemId).toBe(c1.itemId);
    expect(Object.keys(getWorldState().items).length).toBe(Object.keys(initial.items).length + 1);

    // Cannot abandon once sword is already forged!
    expect(abandonMaevePatrolSupply()).toMatchObject({ ok: false, reason: 'already_ready' });

    loadWorldState();
    expect(patrolSupplyStage(getWorldState())).toBe('ready');
    expect(findReadyMaevePatrolSword(getWorldState())?.itemId).toBe(c1.itemId);
    expect(getWorldState().items[c1.itemId].look).toEqual(C.lookOf(loadedCraft));

    // 7) Rapid triple-click deliver -> strictly ONE payout (+24g), ONE receipt, ONE ledger entry!
    const evalRes = evaluateCraftOrder(PATROL, getWorldState().items[c1.itemId]);
    const d1 = applyItemDestination(c1.itemId, 'deliver:order', { orderId: PATROL.orderId, slipKey: 'smallGuildBatch', evalRes });
    const d2 = applyItemDestination(c1.itemId, 'deliver:order', { orderId: PATROL.orderId, slipKey: 'smallGuildBatch', evalRes });
    const d3 = applyItemDestination(c1.itemId, 'deliver:order', { orderId: PATROL.orderId, slipKey: 'smallGuildBatch', evalRes });
    expect(d1).toMatchObject({ ok: true, paid: 24, grossTotal: 108, suppliedDeduction: 84 });
    expect(d2.ok).toBe(false);
    expect(d3.ok).toBe(false);

    // 8) Reload after delivery -> everything consistent & player's own drafts, active slip, Bran & Smith 100% untouched!
    loadWorldState();
    const finalState = getWorldState();
    expect(getWorldPersistenceStatus().canSave).toBe(true);
    expect(finalState.gold).toBe(initial.gold + 24);
    expect(finalState.materials).toEqual(initial.materials);
    expect(finalState.warehouseMaterials).toEqual(initial.warehouseMaterials);
    expect(finalState.bag).toEqual(initial.bag);
    expect(finalState.receipts.filter((r) => r.orderId === PATROL.orderId)).toHaveLength(1);
    expect(finalState.ledger.length).toBe(initial.ledger.length + 1);
    expect(verifyCashInvariant().ok).toBe(true);
    expect(patrolSupplyStage(finalState)).toBe('delivered');
    expect(finalState.social.smallGuild.patrolSupply).toMatchObject({
      state: 'delivered',
      itemId: c1.itemId,
      receiptNo: d1.receiptNo,
      ledgerId: d1.ledgerId,
    });
    expect(verifyOrderDelivery(finalState, PATROL.orderId).verified).toBe(true);

    // Strict isolation checks: own draft, other active slip, Bran opening commission, smith identity untouched!
    expect(finalState.forge.draftSlots).toEqual(ownDraftSlots);
    expect(finalState.forge.draftState).toEqual(ownDraftState);
    expect(finalState.forge.lockedSlotIndices).toEqual(ownLocks);
    expect(finalState.forge.activeOrderSlip).toEqual(ownSlip);
    expect(finalState.forge.lastForgeSnapshot).toEqual(ownSnapshot);
    expect(finalState.bran).toEqual(ownBran);
    expect(finalState.smith).toEqual(ownSmith);
  });

  test('legacy save without patrolSupply loads cleanly, preserves own drafts, and recovers undelivered Maeve sword even if metadata stripped', () => {
    setupShortageWithOwnDraft();
    // Simulate legacy save missing `social.smallGuild.patrolSupply` completely
    const rawLegacy = JSON.parse(store.getItem(WORLD_STORAGE_KEY));
    delete rawLegacy.social.smallGuild.patrolSupply;
    store.setItem(WORLD_STORAGE_KEY, JSON.stringify(rawLegacy));

    loadWorldState();
    const s0 = getWorldState();
    expect(getWorldPersistenceStatus().canSave).toBe(true);
    expect(s0.social.smallGuild.patrolSupply).toEqual({
      state: 'none', craft: null, opId: null, itemId: null, ledgerId: null, receiptNo: null,
    });
    expect(s0.forge.draftState.phase).toBe('anvil');
    expect(s0.forge.activeOrderSlip.orderId).toBe('order-white-feather-01');

    // Forge Maeve sword, then strip `patrolSupply` metadata from storage to test recovery from physical item!
    expect(startMaevePatrolSupply().ok).toBe(true);
    const { c } = forgeHand({ iron: 8, steel: 2 }, 'light', 'leather');
    const made = finishMaevePatrolSword(c);
    expect(made.ok).toBe(true);

    const stripped = JSON.parse(store.getItem(WORLD_STORAGE_KEY));
    stripped.social.smallGuild.patrolSupply = { state: 'none', craft: null, opId: null, itemId: null };
    store.setItem(WORLD_STORAGE_KEY, JSON.stringify(stripped));

    loadWorldState();
    const recovered = getWorldState();
    expect(patrolSupplyStage(recovered)).toBe('ready');
    expect(recovered.social.smallGuild.patrolSupply).toMatchObject({
      state: 'ready',
      itemId: made.itemId,
    });
    expect(findReadyMaevePatrolSword(recovered)?.itemId).toBe(made.itemId);
  });

  test('fabricated delivered flags or corrupted craft never fabricate receipts or break persistence', () => {
    setupShortageWithOwnDraft();
    const tampered = JSON.parse(store.getItem(WORLD_STORAGE_KEY));
    tampered.social.smallGuild.smallOrderDone = true;
    tampered.social.smallGuild.patrolSupply = {
      state: 'delivered',
      craft: { stage: 'smelt' }, // invalid partial craft
      itemId: 'sw-fake-01',
      receiptNo: 'OD-FAKE',
      ledgerId: 'led-fake',
    };
    store.setItem(WORLD_STORAGE_KEY, JSON.stringify(tampered));

    loadWorldState();
    const s = getWorldState();
    expect(getWorldPersistenceStatus().canSave).toBe(true);
    // Must NEVER trust fabricated delivered status without real receipt + sold:hark item + ledger!
    expect(verifyOrderDelivery(s, PATROL.orderId)).toMatchObject({
      verified: false,
      reason: 'unverified_flag_only',
    });
    expect(queryGuildRoomDisplays(s).byKey['lamp-backroom/rack'].state).toBe('empty');
    expect(s.social.smallGuild.patrolSupply).toEqual({
      state: 'none', craft: null, opId: null, itemId: null, ledgerId: null, receiptNo: null,
    });
    expect(evaluateMaevePatrolSupplyOffer(s).eligible).toBe(true);

    // Corrupted forging craft sanitizes craft to null cleanly while keeping state='forging'
    const badCraftSave = JSON.parse(store.getItem(WORLD_STORAGE_KEY));
    badCraftSave.social.smallGuild.patrolSupply = { state: 'forging', opId: 'op-1', craft: { stage: 'grind', edge: [] } };
    store.setItem(WORLD_STORAGE_KEY, JSON.stringify(badCraftSave));
    loadWorldState();
    expect(getWorldState().social.smallGuild.patrolSupply).toMatchObject({
      state: 'forging',
      opId: 'op-1',
      craft: null,
    });
  });

  test('abandoning mid-forge before finish reloads cleanly to none without touching own draftSlots or activeOrderSlip', () => {
    setupShortageWithOwnDraft();
    const ownDraft = structuredClone(getWorldState().forge.draftState);
    const ownSlip = structuredClone(getWorldState().forge.activeOrderSlip);
    expect(startMaevePatrolSupply().ok).toBe(true);
    const c = C.newCraft({ metrics: patrolSupplyMetrics(), profileId: 'light', seed: 9, handle: 'wood' });
    saveMaevePatrolCraft(c);
    loadWorldState();
    expect(patrolSupplyStage(getWorldState())).toBe('forging');

    expect(abandonMaevePatrolSupply().ok).toBe(true);
    loadWorldState();
    const after = getWorldState();
    expect(patrolSupplyStage(after)).toBe('none');
    expect(after.forge.draftState).toEqual(ownDraft);
    expect(after.forge.activeOrderSlip).toEqual(ownSlip);
    expect(evaluateMaevePatrolSupplyOffer(after).eligible).toBe(true);
  });
});

describe('Fix 2: atomic single-write checkout, write-failure retry, and legacy half-write non-double-pay recovery', () => {
  function setupReadyMaeve(handle = 'wood') {
    clearWarehouseSwords();
    setStock({ whIron: 0, whSteel: 0, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => {
      st.bran.repaired = true;
      st.chapter1.maeveDecision = 'guided_small_guild';
      st.social.smallGuild.smallOrderAccepted = true;
    });
    expect(startMaevePatrolSupply().ok).toBe(true);
    const { c } = forgeHand({ iron: 8, steel: 2 }, 'light', handle);
    const made = finishMaevePatrolSword(c);
    expect(made.ok).toBe(true);
    return made.itemId;
  }

  test('deliver commits gold, ledger, item owner, order state and receipt in strictly ONE storage write', () => {
    const id = setupReadyMaeve('wood');
    let writes = 0;
    const real = store.setItem;
    store.setItem = (k, v) => {
      if (k === WORLD_STORAGE_KEY) writes += 1;
      real(k, v);
    };
    const res = applyItemDestination(id, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: evaluateCraftOrder(PATROL, getWorldState().items[id]),
    });
    store.setItem = real;
    expect(res).toMatchObject({ ok: true, paid: 24, suppliedDeduction: 84 });
    expect(writes).toBe(1);
    loadWorldState();
    const s = getWorldState();
    expect([s.gold, s.items[id].owner, patrolSupplyStage(s), s.receipts.length]).toEqual([104, 'sold:hark', 'delivered', 1]);
    expect(verifyOrderDelivery(s, PATROL.orderId).verified).toBe(true);
    expect(verifyCashInvariant().ok).toBe(true);
  });

  test('QuotaExceededError on write #1 rolls back cleanly (never reports ok) and succeeds on retry after reload or in-place', () => {
    const id = setupReadyMaeve('wood');
    const read = () => {
      const s = getWorldState();
      return [s.gold, s.items[id].owner, patrolSupplyStage(s), s.receipts.length, s.ledger.length];
    };
    const deliver = () => applyItemDestination(id, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: evaluateCraftOrder(PATROL, getWorldState().items[id]),
    });

    const before = read();
    const beforeLedgerLen = before[4];
    const real = store.setItem;
    store.setItem = (k, v) => {
      if (k === WORLD_STORAGE_KEY) throw new DOMException('quota', 'QuotaExceededError');
      real(k, v);
    };
    const failed = deliver();
    expect(failed).toMatchObject({ ok: false, reason: 'save_failed' });
    expect(read()).toEqual(before);

    // Restore storage, reload from disk -> exact untouched state, then retry succeeds cleanly!
    store.setItem = real;
    loadWorldState();
    expect(read()).toEqual(before);

    const retried = deliver();
    expect(retried).toMatchObject({ ok: true, paid: 24 });
    expect(read()).toEqual([104, 'sold:hark', 'delivered', 1, beforeLedgerLen + 1]);
    loadWorldState();
    expect(read()).toEqual([104, 'sold:hark', 'delivered', 1, beforeLedgerLen + 1]);
    expect(verifyCashInvariant().ok).toBe(true);
  });

  test('legacy half-written save (ledger already paid +24g, missing receipt/owner) finishes delivery without double-paying, and mismatched ledger refuses fabrication', () => {
    const id = setupReadyMaeve('wood');
    // Simulate exact legacy half-written save from pre-atomic 2-write path
    const raw = JSON.parse(store.getItem(WORLD_STORAGE_KEY));
    const expectedLedgerLen = raw.ledger.length + 1;
    raw.gold = 104;
    raw.nextSeq = (raw.nextSeq || 1) + 1;
    raw.ledger.push({
      id: 'led-legacy-1',
      seq: raw.ledger.length,
      delta: 24,
      balance: 104,
      kind: 'order_delivery',
      label: '小公会巡防单 · 耐用铁钢剑客供净加工费（梅芙借料8铁2钢·料值84金）',
      refId: PATROL.orderId,
    });
    store.setItem(WORLD_STORAGE_KEY, JSON.stringify(raw));

    // Reloading does NOT fabricate a receipt or delete the sword!
    loadWorldState();
    const mid = getWorldState();
    expect([mid.gold, mid.items[id].owner, patrolSupplyStage(mid), mid.receipts.length]).toEqual([104, 'reserved', 'ready', 0]);

    // Retrying delivery finishes receipt + ownership with 0 additional gold (ZERO double-pay)!
    const recover = applyItemDestination(id, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: evaluateCraftOrder(PATROL, mid.items[id]),
    });
    expect(recover).toMatchObject({
      ok: true,
      recoveredFromHalfWrite: true,
      paid: 0,
      alreadyPaidGold: 24,
      ledgerId: 'led-legacy-1',
    });
    loadWorldState();
    const done = getWorldState();
    expect([done.gold, done.items[id].owner, patrolSupplyStage(done), done.receipts.length, done.ledger.length]).toEqual([
      104, 'sold:hark', 'delivered', 1, expectedLedgerLen,
    ]);
    expect(verifyOrderDelivery(done, PATROL.orderId).verified).toBe(true);
    expect(verifyCashInvariant().ok).toBe(true);

    // Second retry after recovery is blocked cleanly (zero double-pay)
    const secondTry = applyItemDestination(id, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: evaluateCraftOrder(PATROL, done.items[id]),
    });
    expect(secondTry.ok).toBe(false);
    expect(getWorldState().gold).toBe(104);
  });

  test('mismatched legacy ledger amount refuses to double-pay or fabricate receipt', () => {
    const id2 = setupReadyMaeve('leather'); // netPaid = 14
    const rawBad = JSON.parse(store.getItem(WORLD_STORAGE_KEY));
    rawBad.ledger.push({
      id: 'led-bad',
      seq: rawBad.ledger.length,
      delta: 99,
      balance: rawBad.gold + 99,
      kind: 'order_delivery',
      label: 'corrupted legacy entry',
      refId: PATROL.orderId,
    });
    rawBad.gold += 99;
    store.setItem(WORLD_STORAGE_KEY, JSON.stringify(rawBad));
    loadWorldState();
    const badRes = applyItemDestination(id2, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: evaluateCraftOrder(PATROL, getWorldState().items[id2]),
    });
    expect(badRes).toMatchObject({ ok: false, reason: 'legacy_ledger_mismatch' });
    expect(getWorldState().gold).toBe(179);
    expect(getWorldState().receipts.filter((r) => r.orderId === PATROL.orderId)).toHaveLength(0);
    expect(getWorldState().items[id2].owner).toBe('reserved');
  });

  test('Bran deliverCommission and surplus/consign also commit in ONE write and roll back cleanly on write failure', () => {
    startCommission();
    const { c } = forgeHand({ iron: 4, steel: 6 }, 'armorPiercer', 'leather');
    expect(finishCommissionSword(c).ok).toBe(true);
    let writes = 0;
    const real = store.setItem;
    store.setItem = (k, v) => {
      if (k === WORLD_STORAGE_KEY) {
        writes += 1;
        if (writes === 1) throw new DOMException('quota', 'QuotaExceededError');
      }
      real(k, v);
    };
    const fail1 = deliverCommission();
    expect(fail1).toMatchObject({ ok: false, reason: 'save_failed' });
    expect(getWorldState().gold).toBe(80);
    expect(getWorldState().receipts).toHaveLength(0);
    writes = 0;
    store.setItem = (k, v) => {
      if (k === WORLD_STORAGE_KEY) writes += 1;
      real(k, v);
    };
    const ok1 = deliverCommission();
    store.setItem = real;
    expect(ok1).toMatchObject({ ok: true, paid: 15 });
    expect(writes).toBe(1);
    expect(getWorldState().gold).toBe(95);
    expect(verifyCashInvariant().ok).toBe(true);
  });
});

describe('Fix 3: bound Maeve patrol sword ID lock across equip-swap, old swords, reload, double-click, and regular order preservation', () => {
  function setupShortageForBind({ whIron = 6, whSteel = 4 } = {}) {
    clearWarehouseSwords();
    setStock({ whIron, whSteel, bagIron: 0, bagSteel: 0 });
    mutateWorld((st) => {
      st.bran.repaired = true;
      st.chapter1.maeveDecision = 'guided_small_guild';
      st.social.smallGuild.smallOrderAccepted = true;
    });
  }

  test('equip-swap freeing sw-starter-01, old shelf sword, reload, and forged evalRes CANNOT bypass ready Maeve sword', () => {
    setupShortageForBind({ whIron: 6, whSteel: 4 });
    const own = 'sw-starter-01';
    const { c: hc, metrics: hm } = forgeHand({ iron: 6, steel: 4 }, 'armorPiercer', 'wood');
    const heavy = commitForgedSword({
      opId: 'fix3-two-hand',
      metrics: hm,
      technique: C.shapeOf(hc, hm),
      profileId: 'armorPiercer',
      handleChoice: 'wood',
    });
    expect(heavy.ok).toBe(true);
    expect(startMaevePatrolSupply().ok).toBe(true);
    const made = finishMaevePatrolSword(forgeHand({ iron: 8, steel: 2 }, 'light', 'wood').c);
    expect(made.ok).toBe(true);
    const boundId = made.itemId;

    // Equip the heavy two-handed sword -> sw-starter-01 returns to warehouse!
    expect(applyItemDestination(heavy.itemId, 'equip:smith').ok).toBe(true);
    expect(getWorldState().items[own].owner).toBe('warehouse');

    // Also put an old shelf sword back into warehouse to test shelf-sword bypass too
    mutateWorld((st) => {
      st.items['sw-shelf-plain'].owner = 'warehouse';
    });

    const goldBefore = getWorldState().gold;

    // 1) UI/rules evaluator rejects BOTH sw-starter-01 and sw-shelf-plain with maeve_supply_bound
    expect(evaluatePatrolOrderChoice(getWorldState(), PATROL, getWorldState().items[own])).toMatchObject({
      eligible: false,
      reason: 'maeve_supply_bound',
      boundItemId: boundId,
      total: 0,
    });
    expect(evaluatePatrolOrderChoice(getWorldState(), PATROL, getWorldState().items['sw-shelf-plain'])).toMatchObject({
      eligible: false,
      reason: 'maeve_supply_bound',
      boundItemId: boundId,
      total: 0,
    });
    expect(WORLD_REASON_TEXT.maeve_supply_bound).toContain('梅芙客供巡防剑已出炉');

    // 2) Transaction layer rejects even if caller supplies a forged `eligible: true` evalRes!
    const forgedEval = { eligible: true, reason: 'ok', base: 98, tip: 10, total: 108 };
    const bypassStarter = applyItemDestination(own, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: forgedEval,
    });
    expect(bypassStarter).toMatchObject({ ok: false, reason: 'maeve_supply_bound', boundItemId: boundId });

    const bypassShelf = applyItemDestination('sw-shelf-plain', 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: forgedEval,
    });
    expect(bypassShelf).toMatchObject({ ok: false, reason: 'maeve_supply_bound', boundItemId: boundId });

    // Gold, receipts, order state, and bound sword untouched!
    expect(getWorldState().gold).toBe(goldBefore);
    expect(getWorldState().receipts).toHaveLength(0);
    expect(getWorldState().items[own].owner).toBe('warehouse');
    expect(getWorldState().items['sw-shelf-plain'].owner).toBe('warehouse');
    expect(getWorldState().items[boundId].owner).toBe('reserved');

    // 3) Reload preserves ready binding; bypass still rejected after reload
    loadWorldState();
    expect(patrolSupplyStage(getWorldState())).toBe('ready');
    expect(findReadyMaevePatrolSword(getWorldState())?.itemId).toBe(boundId);
    expect(applyItemDestination(own, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: forgedEval,
    })).toMatchObject({ ok: false, reason: 'maeve_supply_bound', boundItemId: boundId });

    // 4) Other orders (e.g. White Feather) remain 100% usable with player's own warehouse sword!
    const wfSpec = ORDER_SLIPS.whiteFeather;
    expect(evaluatePatrolOrderChoice(getWorldState(), wfSpec, getWorldState().items[own]).eligible).toBe(true);
    expect(evaluatePatrolOrderChoice(getWorldState(), wfSpec, getWorldState().items[boundId])).toMatchObject({
      eligible: false,
      reason: 'reserved',
    });

    // 5) Delivering the bound Maeve sword succeeds once (+24g wood), and rapid double-click is blocked!
    const boundEval = evaluatePatrolOrderChoice(getWorldState(), PATROL, getWorldState().items[boundId]);
    expect(boundEval).toMatchObject({ eligible: true, reason: 'ok', base: 98, tip: 10, total: 108 });
    const d1 = applyItemDestination(boundId, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: boundEval,
    });
    const d2 = applyItemDestination(boundId, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: boundEval,
    });
    const d3 = applyItemDestination(own, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: forgedEval,
    });
    expect(d1).toMatchObject({ ok: true, paid: 24, suppliedDeduction: 84 });
    expect(d2.ok).toBe(false);
    expect(d3).toMatchObject({ ok: false, reason: 'already_settled' });
    loadWorldState();
    const after = getWorldState();
    expect(after.gold).toBe(goldBefore + 24);
    expect(after.items[boundId].owner).toBe('sold:hark');
    expect(patrolSupplyStage(after)).toBe('delivered');
    expect(after.receipts.filter((r) => r.orderId === PATROL.orderId)).toHaveLength(1);
    expect(verifyCashInvariant().ok).toBe(true);
  });

  test('leather-handle bound Maeve sword still pays +14g while blocking own swords, and normal self-supplied order without Maeve sword keeps 108g rule unchanged', () => {
    // Part A: Leather-handle bound Maeve sword -> +14g, own sword blocked
    setupShortageForBind({ whIron: 0, whSteel: 0 });
    expect(startMaevePatrolSupply().ok).toBe(true);
    const madeLeather = finishMaevePatrolSword(forgeHand({ iron: 8, steel: 2 }, 'light', 'leather').c);
    expect(madeLeather.ok).toBe(true);
    mutateWorld((st) => { st.items['sw-shelf-plain'].owner = 'warehouse'; });
    expect(applyItemDestination('sw-shelf-plain', 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
    })).toMatchObject({ ok: false, reason: 'maeve_supply_bound', boundItemId: madeLeather.itemId });
    const paidLeather = applyItemDestination(madeLeather.itemId, 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
    });
    expect(paidLeather).toMatchObject({ ok: true, paid: 14, suppliedDeduction: 84 });
    expect(verifyCashInvariant().ok).toBe(true);
  });

  test('normal self-supplied patrol order without ready Maeve sword keeps 108g rule unchanged', () => {
    mutateWorld((st) => {
      st.bran.repaired = true;
      st.chapter1.maeveDecision = 'guided_small_guild';
      st.social.smallGuild.smallOrderAccepted = true;
    });
    const shelf = getWorldState().items['sw-shelf-plain'];
    const regEval = evaluatePatrolOrderChoice(getWorldState(), PATROL, shelf);
    expect(regEval).toMatchObject({ eligible: true, reason: 'ok', base: 98, tip: 10, total: 108 });
    const regDeliv = applyItemDestination('sw-shelf-plain', 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: regEval,
    });
    expect(regDeliv).toMatchObject({ ok: true, paid: 108, suppliedDeduction: 0 });
    expect(getWorldState().gold).toBe(188);
    expect(verifyCashInvariant().ok).toBe(true);
  });
});
