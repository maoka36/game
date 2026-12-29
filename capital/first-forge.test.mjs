import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import * as C from '../docs/collab/gemini/world/src/craft-rules.js';
import { computeBilletMetrics, evaluateCraftOrder } from '../docs/collab/gemini/world/src/forge-rules.js';
import { BRAN_FIRST_ORDER, ORDER_SLIPS, expandRecipeToSlots, getOrderSpecById } from '../docs/collab/gemini/world/src/forge-data.js';
import { commitForgedSword, applyItemDestination, nameFreshSword } from '../docs/collab/gemini/world/src/forge-tx.js';
import { WORLD_STORAGE_KEY, getWorldPersistenceStatus, getWorldState, loadWorldState, mutateWorld, recordCash, verifyCashInvariant } from '../docs/collab/gemini/world/src/state.js';
import { closeEpilogue, commissionMetrics, commissionStage, deliverCommission, finishCommissionSword, saveCommissionCraft, signCommission, startCommission } from '../docs/collab/gemini/world/src/bran-commission.js';

const metricsOf = counts => computeBilletMetrics(expandRecipeToSlots(counts));
// Hit whatever is thickest, heavy while it is far from the line.
function aim(c) {
  const d = c.w.map((v, k) => v - C.FORM[c.form].T[k]), k = d.indexOf(Math.max(...d));
  C.strike(c, 30, C.SEG_AT[k] * C.lengthOf(c), d[k] > 5);
}
// The same hands every time: skim what floats, hammer to the line, one pass on the wheel, a straight hilt.
function forge(counts, profileId, { dirty = false, easy = false, handle = 'leather', heat = null, fit = true } = {}) {
  const metrics = metricsOf(counts), c = C.newCraft({ metrics, profileId, seed: 11, easy, handle, luck: 0 });
  while (c.up.length && !dirty) C.skim(c, 0);
  C.pour(c);
  for (let i = 0; i < 30 && C.fitOf(c) < 86; i++) { if (c.heat < 0.25) C.reheat(c); aim(c); }
  if (heat !== null) c.heat = heat;
  expect(C.quenchBlade(c)).toBe(true);
  const start = [...c.edge];
  for (let t = 0; t <= 1; t += 0.01) C.grindAt(c, t, start);
  C.startFit(c, metrics);
  if (fit) for (const x of [1, -2, 0]) C.dropPart(c, x);
  return { c, metrics };
}
function stock(counts, profileId, opId) {
  const { c, metrics } = forge(counts, profileId);
  const r = commitForgedSword({ opId, metrics, technique: C.shapeOf(c, metrics), profileId, handleChoice: c.handle, look: C.lookOf(c), history: C.historyOf(c) });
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
  const fresh = (easy = false) => { const c = C.newCraft({ metrics, profileId: 'armorPiercer', seed: 5, easy, luck: 0 }); C.pour(c); return c; };
  const on = (c, s) => { const p = C.placeOf(c, s); return [p.x, p.y]; };
  test('slag left in the pot becomes spots, and clean metal has none', () => {
    expect(fresh().spots.length).toBeGreaterThan(3);
    const c = C.newCraft({ metrics, profileId: 'armorPiercer', seed: 5 });
    while (C.slagLeft(c)) { if (c.up.length) C.skim(c, 0); else C.blow(c); }
    C.pour(c);
    expect(c.spots).toEqual([]);
    expect(C.weightOf(c)).toBeLessThan(metrics.weight);
  });
  test('light blows squeeze a spot out, a heavy one splits it, a fold welds it', () => {
    const a = fresh(), n = a.spots.length, s = a.spots[0];
    expect(C.strike(a, ...on(a, s), false)).toBe('spot-soft');
    expect(C.strike(a, ...on(a, s), false)).toBe('spot-out');
    expect(a.spots.length).toBe(n - 1);
    const b = fresh();
    expect(C.strike(b, ...on(b, b.spots[0]), true)).toBe('crack');
    const worse = C.marksOf(b).tough, thin = b.w[1];
    expect(C.fold(b)).toBe(true);
    expect(b.cracks).toEqual([]);
    expect(b.w[1]).toBeGreaterThan(thin);
    expect(C.weightOf(b)).toBeLessThan(metrics.weight);
    expect(C.marksOf(b).tough).toBeGreaterThan(worse);
  });
  test('hot water cuts, cool water bends, boiling tears', () => {
    const at = heat => { const { c } = forge({ iron: 4, steel: 6 }, 'armorPiercer', { heat }); return { ...C.marksOf(c), boil: c.quench.boil }; };
    expect(at(0.8).sharp).toBeGreaterThan(at(0.3).sharp);
    expect(at(0.3).tough).toBeGreaterThan(at(0.8).tough);
    expect(at(0.95)).toMatchObject({ boil: true, cap: 1 });
  });
  test('one push takes one layer, a thinner edge cuts better and too thin curls', () => {
    const { c } = forge({ iron: 4, steel: 6 }, 'armorPiercer'), blunt = { ...c, edge: Array(32).fill(0) };
    expect(Math.max(...c.edge)).toBeLessThanOrEqual(1);
    expect(C.marksOf(c).sharp).toBeGreaterThan(C.marksOf(blunt).sharp + 4);
    const thin = { ...c, edge: Array(32).fill(1.9) }, curled = { ...c, edge: Array(32).fill(3.2) };
    expect(C.marksOf(thin).sharp).toBeGreaterThan(C.marksOf(c).sharp);
    expect(C.marksOf(thin).tough).toBeLessThan(C.marksOf(c).tough);
    expect(C.marksOf(curled).sharp).toBeLessThan(C.marksOf(c).sharp);
  });
  test('a crooked hilt part can be knocked straight, left alone, or picked up after a miss', () => {
    const { c } = forge({ iron: 4, steel: 6 }, 'armorPiercer', { fit: false });
    expect(C.dropPart(c, 22)).toBe('miss');
    expect(C.dropPart(c, 12)).toBe('crooked');
    expect(C.knockPart(c, -1)).toBe('worse');
    expect(C.knockPart(c, 1)).toBe('closer');
    while (C.knockPart(c, 1) !== 'true');
    expect(c.part).toBe(1);
    expect(C.dropPart(c, 2)).toBe('true');
    expect(C.dropPart(c, 8)).toBe('crooked');
    C.leavePart(c);
    expect([c.part, C.fitBonus(c), C.lookOf(c).off]).toEqual([3, -1, [0, 0, 2]]);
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
    for (let i = 0; i < 6; i++) { c.heat = 0.5; C.fold(c); C.reheat(c); C.remelt(c); }
    expect(C.weightOf(c)).toBe(14);
  });
  test('there is always a way forward, however wild the blows', () => {
    for (let seed = 0; seed < 40; seed++) for (const easy of [true, false]) {
      const c = C.newCraft({ metrics, profileId: 'armorPiercer', seed, easy }); C.pour(c);
      for (let i = 0; i < 14; i++) C.strike(c, 0, ((seed * 7 + i * 37) % 90) / 100 * C.lengthOf(c), (i + seed) % 2 === 0);
      let more = 0;
      for (; !C.formed(c) && more < 60; more++) {
        const { key } = C.hammerHint(c);
        if (key === 'dead') C.remelt(c); else if (key === 'reheat') C.reheat(c); else if (key === 'fold') C.fold(c); else aim(c);
      }
      expect(C.formed(c), `seed ${seed} easy ${easy} w ${c.w}`).toBe(true);
    }
  });
  test('a billet survives a save in the middle', () => {
    const c = fresh(); C.strike(c, 0, 40, true);
    const copy = JSON.parse(JSON.stringify(c));
    expect(C.validCraft(copy)).toBe(true);
    for (const x of [c, copy]) { C.fold(x); C.strike(x, 2, 30, false); C.remelt(x); }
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
  test('the first mark is chosen on the finished sword and never again', () => {
    const { itemId } = run();
    signCommission(1, '艾拉');
    deliverCommission();
    const s = getWorldState();
    expect(s.smith).toMatchObject({ gender: 1, name: '艾拉', licensed: true });
    expect(s.items[itemId]).toMatchObject({ creatorName: '艾拉', makerMark: `艾拉·${s.smith.makerMark}`, owner: 'sold:bran' });
    expect(s.receipts[0]).toMatchObject({ creatorName: '艾拉', makerMark: s.items[itemId].makerMark });
    signCommission(0, '莱恩');
    expect(getWorldState().smith.name).toBe('艾拉');
  });
  test('a smith who already has a name keeps it', () => {
    mutateWorld(s => Object.assign(s.smith, { name: '阿铁', gender: 0, smithId: 'smith-old', licensed: true }));
    const shelf = structuredClone(getWorldState().items['sw-shelf-plain']);
    const { itemId } = run();
    signCommission(1, '艾拉');
    expect(getWorldState().smith).toMatchObject({ name: '阿铁', gender: 0, smithId: 'smith-old' });
    expect(getWorldState().items[itemId]).toMatchObject({ creatorId: 'smith-old', creatorName: '阿铁' });
    expect(getWorldState().items['sw-shelf-plain']).toEqual(shelf);
  });
  test('a sword can be named while it lies in the shop, not after it is sold', () => {
    const it = stock({ iron: 8, steel: 2 }, 'light', 'named'), before = structuredClone(it);
    expect(nameFreshSword(it.itemId, '寒芒·归燕')).toBe(true);
    expect(getWorldState().items[it.itemId]).toEqual({ ...before, customName: '寒芒·归燕' });
    const { itemId } = run(); deliverCommission();
    expect(nameFreshSword(itemId, '寒芒·归燕')).toBe(false);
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
