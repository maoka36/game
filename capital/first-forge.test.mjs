import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import * as C from '../docs/collab/gemini/world/src/craft-rules.js';
import { computeBilletMetrics, evaluateCraftOrder } from '../docs/collab/gemini/world/src/forge-rules.js';
import { BRAN_FIRST_ORDER, ORDER_SLIPS, expandRecipeToSlots, getOrderSpecById } from '../docs/collab/gemini/world/src/forge-data.js';
import { commitForgedSword, applyItemDestination } from '../docs/collab/gemini/world/src/forge-tx.js';
import { WORLD_STORAGE_KEY, getWorldPersistenceStatus, getWorldState, loadWorldState, mutateWorld, recordCash, verifyCashInvariant } from '../docs/collab/gemini/world/src/state.js';
import { closeEpilogue, commissionMetrics, commissionStage, deliverCommission, finishCommissionSword, saveCommissionCraft, startCommission } from '../docs/collab/gemini/world/src/bran-commission.js';

const metricsOf = counts => computeBilletMetrics(expandRecipeToSlots(counts));
// The same hands every time: skim what floats, then hit whatever is thickest.
function forge(counts, profileId, { dirty = false, easy = false, handle = 'leather' } = {}) {
  const metrics = metricsOf(counts), c = C.newCraft({ metrics, profileId, seed: 11, easy });
  while (c.up.length && !dirty) C.skim(c, 0);
  C.pour(c);
  for (let i = 0; i < 30 && C.shapeOf(c, metrics).fit < 88; i++) {
    const d = c.w.map((v, k) => v - C.profileOf(c).targetW[k]), k = d.indexOf(Math.max(...d));
    if (c.heat < 0.2) C.reheat(c);
    C.strike(c, C.SEG_AT[k], -1, d[k] > 4);
  }
  C.quenchBlade(c);
  c.grip = handle; c.turns = C.TURNS[handle]; c.stage = 'stamp';
  return { c, metrics };
}
function stock(counts, profileId, opId) {
  const { c, metrics } = forge(counts, profileId);
  const r = commitForgedSword({ opId, metrics, technique: C.shapeOf(c, metrics), profileId, handleChoice: c.grip, look: C.lookOf(c), history: C.historyOf(c) });
  return getWorldState().items[r.itemId];
}

let store;
beforeEach(() => {
  const values = new Map();
  store = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
  vi.stubGlobal('window', { localStorage: store });
  store.removeItem(WORLD_STORAGE_KEY);
  loadWorldState();
  mutateWorld(s => { s.warehouseMaterials.iron = 200; s.warehouseMaterials.steel = 200; });
});
afterEach(() => vi.unstubAllGlobals());

describe('grip', () => {
  test.each([[4, 6], [6, 4]])('%i iron and %i steel: the outline decides, never the weight', (iron, steel) => {
    const light = stock({ iron, steel }, 'light', `a${iron}`), heavy = stock({ iron, steel }, 'armorPiercer', `b${iron}`);
    mutateWorld(s => { for (const it of [light, heavy]) s.items[it.itemId].weight = iron + steel * 2; });
    for (const order of [ORDER_SLIPS.heavyBreaker, BRAN_FIRST_ORDER]) {
      expect(evaluateCraftOrder(order, light)).toMatchObject({ eligible: false, reason: 'needTwoHand', total: 0 });
      expect(evaluateCraftOrder(order, heavy)).toMatchObject({ eligible: true });
    }
    expect([light.grip, heavy.grip]).toEqual(['one', 'two']);
  });
  test('a refused sword stays on the rack and nobody is paid', () => {
    const it = stock({ iron: 4, steel: 6 }, 'light', 'r1'), gold = getWorldState().gold;
    const evalRes = evaluateCraftOrder(ORDER_SLIPS.heavyBreaker, it);
    expect(applyItemDestination(it.itemId, 'deliver:order', { orderId: 'heavyBreaker', evalRes }).ok).toBe(false);
    expect(getWorldState().items[it.itemId].owner).toBe('warehouse');
    expect(getWorldState().gold).toBe(gold);
  });
  test('Lea takes one hand only, and swords from before the field still count for her', () => {
    const w = { kind: 'sword', formed: true, status: 'free', weight: 12, steel: 2, handle: 'leather' };
    expect(evaluateCraftOrder(ORDER_SLIPS.whiteFeather, w)).toMatchObject({ eligible: true, total: 138 });
    expect(evaluateCraftOrder(ORDER_SLIPS.whiteFeather, { ...w, grip: 'two' }).reason).toBe('needOneHand');
    expect(evaluateCraftOrder(ORDER_SLIPS.heavyBreaker, { ...w, weight: 16, steel: 6 }).reason).toBe('needTwoHand');
  });
  test('handle material says nothing about the grip', () => {
    const it = stock({ iron: 4, steel: 6 }, 'armorPiercer', 'w1');
    for (const handle of ['wood', 'leather']) expect(evaluateCraftOrder(ORDER_SLIPS.heavyBreaker, { ...it, handle, weight: 16 }).eligible).toBe(true);
  });
});

describe('hands', () => {
  const metrics = metricsOf({ iron: 4, steel: 6 });
  const fresh = () => { const c = C.newCraft({ metrics, profileId: 'armorPiercer', seed: 5 }); C.pour(c); return c; };
  test('slag left in the pot becomes spots, and clean metal has none', () => {
    expect(fresh().spots.length).toBeGreaterThan(3);
    const c = C.newCraft({ metrics, profileId: 'armorPiercer', seed: 5 });
    while (C.slagLeft(c)) { if (c.up.length) C.skim(c, 0); else C.blow(c); }
    C.pour(c);
    expect(c.spots).toEqual([]);
    expect(C.weightOf(c)).toBeLessThan(metrics.weight);
  });
  test('light blows squeeze a spot out, a heavy one splits it, a fold welds it', () => {
    const a = fresh(), s = { ...a.spots[0] }, n = a.spots.length;
    expect(C.strike(a, s.t, s.u, false)).toBe('spot-soft');
    expect(C.strike(a, s.t, s.u, false)).toBe('spot-out');
    expect(a.spots.length).toBe(n - 1);
    const b = fresh();
    expect(C.strike(b, s.t, s.u, true)).toBe('crack');
    const worse = C.marksOf(b).tough, thin = b.w[1];
    expect(C.fold(b)).toBe('mended');
    expect(b.cracks).toEqual([]);
    expect(b.w[1]).toBeGreaterThan(thin);
    expect(C.weightOf(b)).toBeLessThan(metrics.weight);
    expect(C.marksOf(b).tough).toBeGreaterThan(worse);
  });
  test('hot water cuts, cool water bends, boiling tears', () => {
    const at = heat => { const c = fresh(); c.spots = []; c.heat = heat; C.quenchBlade(c); return { ...C.marksOf(c), boil: c.quench.boil }; };
    expect(at(0.8).sharp).toBeGreaterThan(at(0.3).sharp);
    expect(at(0.3).tough).toBeGreaterThan(at(0.8).tough);
    expect(at(0.95)).toMatchObject({ boil: true, cap: 0 });
  });
  test('two sets of hands on the same metal leave two different swords', () => {
    const a = forge({ iron: 4, steel: 6 }, 'armorPiercer'), b = forge({ iron: 4, steel: 6 }, 'armorPiercer', { dirty: true });
    expect(C.lookOf(a.c)).not.toEqual(C.lookOf(b.c));
  });
  test('metal loss can never sink the opening order', () => {
    const c = C.newCraft({ metrics, profileId: 'armorPiercer', seed: 3, easy: true });
    for (let i = 0; i < 90; i++) C.blow(c);
    while (c.up.length) C.skim(c, 0);
    C.pour(c);
    for (let i = 0; i < 12; i++) { c.heat = 0.5; C.fold(c); C.reheat(c); }
    expect(C.weightOf(c)).toBe(14);
  });
  test('wild first-timers are at most a few guided blows from a sword', () => {
    for (let seed = 0; seed < 40; seed++) {
      const c = C.newCraft({ metrics, profileId: 'armorPiercer', seed, easy: true });
      C.pour(c);
      for (let i = 0; i < 12; i++) C.strike(c, ((seed * 7 + i * 37) % 90) / 100 + 0.05, 0, (i + seed) % 2 === 0);
      let more = 0;
      for (; !C.shapeOf(c, metrics).formed && more < 9; more++) {
        const d = c.w.map((v, k) => v - C.profileOf(c).targetW[k]), k = d.indexOf(Math.max(...d));
        if (c.heat < 0.2) C.reheat(c);
        if (Math.min(...d) < -3.2) C.fold(c); else C.strike(c, C.SEG_AT[k], 0, true);
      }
      expect(more, `seed ${seed} w ${c.w}`).toBeLessThan(9);
    }
  });
  test('a billet survives a save in the middle', () => {
    const c = fresh(); C.strike(c, 0.5, 0, true);
    const copy = JSON.parse(JSON.stringify(c));
    expect(C.validCraft(copy)).toBe(true);
    for (const x of [c, copy]) { C.fold(x); C.strike(x, 0.3, 0.2, false); }
    expect(copy).toEqual(c);
    expect(C.validCraft({ stage: 'smelt' })).toBe(false);
  });
});

describe('opening commission', () => {
  const run = (handle = 'leather') => {
    startCommission();
    const { c } = forge(BRAN_FIRST_ORDER.suppliedCounts, 'armorPiercer', { easy: true, handle });
    return finishCommissionSword(c);
  };
  test('his metal, one sword, fifteen gold, once', () => {
    const before = structuredClone(getWorldState());
    const made = run(), again = run();
    expect(made.ok && again.ok).toBe(true);
    expect(again.itemId).toBe(made.itemId);
    const s = getWorldState();
    expect(s.materials).toEqual(before.materials);
    expect(Object.keys(s.items).length).toBe(Object.keys(before.items).length + 1);
    expect(applyItemDestination(made.itemId, 'consign:guild').ok).toBe(false);
    expect(applyItemDestination(made.itemId, 'equip:smith').ok).toBe(false);
    expect(deliverCommission()).toMatchObject({ ok: true, paid: 15 });
    expect(deliverCommission().ok).toBe(false);
    expect(s.gold).toBe(before.gold + 15);
    expect(s.receipts.filter(r => r.orderId === BRAN_FIRST_ORDER.orderId)).toHaveLength(1);
    expect(s.receipts[0]).toMatchObject({ grip: 'two', itemId: made.itemId, wielderId: 'bran' });
    expect(s.items[made.itemId]).toMatchObject({ owner: 'sold:bran', grip: 'two', handle: 'leather' });
    expect(s.bran.assignedWeaponId).toBe(made.itemId);
    closeEpilogue();
    expect(commissionStage(s)).toBe('done');
    expect(verifyCashInvariant().ok).toBe(true);
  });
  test('a wooden grip is accepted too', () => {
    run('wood');
    expect(deliverCommission().ok).toBe(true);
  });
  test('every interruption comes back to the same place', () => {
    startCommission();
    const { c } = forge(BRAN_FIRST_ORDER.suppliedCounts, 'armorPiercer', { easy: true });
    saveCommissionCraft(c); loadWorldState();
    expect(getWorldState().bran.commission).toMatchObject({ state: 'forging', craft: c });
    const { itemId } = finishCommissionSword(c); loadWorldState();
    expect(commissionStage(getWorldState())).toBe('ready');
    deliverCommission(); loadWorldState();
    expect(commissionStage(getWorldState())).toBe('epilogue');
    closeEpilogue(); loadWorldState();
    expect(commissionStage(getWorldState())).toBe('done');
    expect(getWorldState().items[itemId].look).toEqual(C.lookOf(c));
    expect(getWorldPersistenceStatus().canSave).toBe(true);
  });
  test('it settles apart from the later heavy order', () => {
    run(); deliverCommission();
    const it = stock({ iron: 4, steel: 6 }, 'armorPiercer', 'later'), gold = getWorldState().gold;
    const evalRes = evaluateCraftOrder(getOrderSpecById('heavyBreaker'), it);
    expect(applyItemDestination(it.itemId, 'deliver:order', { orderId: 'heavyBreaker', evalRes })).toMatchObject({ ok: true, paid: 184 });
    expect(getWorldState().gold).toBe(gold + 184);
    expect(getWorldState().receipts).toHaveLength(2);
  });
  test('a save that already paid for the old repair is left alone', () => {
    recordCash(15, 'bran_repair', '布兰断剑修补工钱（首单）', 'bran-repair-once');
    loadWorldState();
    expect(commissionStage(getWorldState())).toBe('closed');
    startCommission();
    expect(getWorldState().bran.commission.state).toBe('none');
  });
  test('an unfinished old save gets the new order and keeps its own billet', () => {
    mutateWorld(s => { s.smith.licensed = true; delete s.bran.commission; s.forge.draftState = { phase: 'anvil', slots: Array(10).fill('iron') }; });
    loadWorldState();
    expect(commissionStage(getWorldState())).toBe('none');
    run(); deliverCommission();
    expect(getWorldState().forge.draftState.phase).toBe('anvil');
  });
});
