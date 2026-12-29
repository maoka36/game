import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import * as C from '../docs/collab/gemini/world/src/craft-rules.js';
import { ORDER_SLIPS, TEN_SLOT_SAMPLES, expandRecipeToSlots } from '../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics, checkForgeMaterialAvailability, evaluateCraftOrder } from '../docs/collab/gemini/world/src/forge-rules.js';
import { commitForgedSword, applyItemDestination } from '../docs/collab/gemini/world/src/forge-tx.js';
import { bookPlans } from '../docs/collab/gemini/world/src/recipe-book.js';
import { WORLD_STORAGE_KEY, getWorldState, loadWorldState, mutateWorld, verifyCashInvariant } from '../docs/collab/gemini/world/src/state.js';
import { getBagMatCount, getWarehouseMatCount, syncMaterialsView } from '../docs/collab/gemini/world/src/inventory.js';
import { verifyOrderDelivery, queryGuildRoomDisplays, queryCityLifeSummary } from '../docs/collab/gemini/world/src/city-life-facts.js';
import { preferredOrder } from './orders.js';
import { direction } from './guide.js';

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
