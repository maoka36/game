import { beforeEach, afterEach, describe, expect, test } from 'vitest';
import * as C from '../docs/collab/gemini/world/src/craft-rules.js';
import { BRAN_FIRST_ORDER, ORDER_SLIPS, expandRecipeToSlots } from '../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics, evaluateCraftOrder } from '../docs/collab/gemini/world/src/forge-rules.js';
import {
  WORLD_STORAGE_KEY,
  configureWorldProfile,
  getWorldState,
  loadWorldState,
  mutateWorld,
  verifyCashInvariant,
} from '../docs/collab/gemini/world/src/state.js';
import {
  closeEpilogue,
  commissionMetrics,
  commissionStage,
  deliverCommission,
  finishCommissionSword,
  signCommission,
  startCommission,
} from '../docs/collab/gemini/world/src/bran-commission.js';
import {
  evaluateMaevePatrolSupplyOffer,
  findCraftableKnownPatrolPlans,
  findEligibleWarehousePatrolSwords,
} from '../docs/collab/gemini/world/src/patrol-supply.js';
import { getBagMatCount, getWarehouseMatCount } from '../docs/collab/gemini/world/src/inventory.js';

const PATROL = ORDER_SLIPS.smallGuildBatch;
const metricsOf = (counts) => computeBilletMetrics(expandRecipeToSlots(counts));

function forgeHand(counts, profileId = 'light', handle = 'wood', seed = 23) {
  const metrics = metricsOf(counts);
  const c = C.newCraft({ metrics, profileId, seed, easy: false, handle, luck: 0 });
  while (c.up.length) C.skim(c, 0);
  C.pour(c);
  for (let i = 0; i < 36 && C.fitOf(c) < 88; i++) {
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

function completeRealBranOpening(smithGender = 0, smithName = '莱恩') {
  startCommission();
  const { c } = forgeHand(BRAN_FIRST_ORDER.suppliedCounts, BRAN_FIRST_ORDER.profileId, 'leather', 17);
  const finished = finishCommissionSword(c);
  expect(finished.ok).toBe(true);
  signCommission(smithGender, smithName);
  const delivered = deliverCommission();
  expect(delivered).toMatchObject({ ok: true, paid: 15 });
  closeEpilogue();
  return { branItemId: finished.itemId, receiptNo: delivered.receiptNo };
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); },
  };
}

let store;
let prevWindow;
let prevKey;

beforeEach(() => {
  prevWindow = globalThis.window;
  prevKey = WORLD_STORAGE_KEY;
  store = createMemoryStorage();
  globalThis.window = { localStorage: store };
  configureWorldProfile({
    storageKey: 'forge_next_play_v1',
    areas: ['shop', 'capital', 'royal-hall', 'lamp-backroom'],
    shopSpawn: { x: 214, y: 494 },
  });
  loadWorldState();
});

afterEach(() => {
  configureWorldProfile({
    storageKey: prevKey || 'gemini_world_v1',
    areas: ['shop', 'overworld', 'guild', 'mine'],
  });
  globalThis.window = prevWindow;
});

describe('P0.1 baseline conflict audit: campaign post-Bran state vs legacy shortage-only evaluateMaevePatrolSupplyOffer', () => {
  test('reproduces all three sequential eligibility conflicts right after real Bran opening delivery in forge_next_play_v1', () => {
    const { branItemId } = completeRealBranOpening(0, '莱恩');
    // Campaign reaches Maeve pushing the billet over (`nextBlade = 'e'`), without running old ch1-maeve-accept
    mutateWorld((st) => {
      st.nextBlade = 'e';
    });

    const s = getWorldState();

    // 1) Exact post-Bran inventory & story facts in `forge_next_play_v1`
    expect(WORLD_STORAGE_KEY).toBe('forge_next_play_v1');
    expect(commissionStage(s)).toBe('done');
    expect(s.smith.licensed).toBe(true);
    expect(s.bran.repaired).toBe(true);
    expect(s.gold).toBe(95); // 80 initial + 15 Bran commission
    expect(verifyCashInvariant().ok).toBe(true);
    expect(s.items[branItemId]).toMatchObject({ owner: 'sold:bran', grip: 'two', formed: true });

    // Stock untouched by Bran's client-supplied forge: warehouse (13 iron, 2 steel) + bag (5 iron, 2 steel) = 18 iron, 4 steel
    expect(getWarehouseMatCount(s, 'iron')).toBe(13);
    expect(getWarehouseMatCount(s, 'steel')).toBe(2);
    expect(getBagMatCount(s, 'iron')).toBe(5);
    expect(getBagMatCount(s, 'steel')).toBe(2);
    expect(s.materials.iron).toBe(18);
    expect(s.materials.steel).toBe(4);

    // Pre-existing shelf swords & equipped starter sword are still present
    expect(s.items['sw-starter-01'].owner).toBe('equipped:smith');
    expect(s.items['sw-shelf-plain'].owner).toBe('warehouse');
    expect(s.items['sw-shelf-pref'].owner).toBe('warehouse');
    expect(evaluateCraftOrder(PATROL, s.items['sw-shelf-plain'])).toMatchObject({ eligible: true, total: 108 });
    expect(evaluateCraftOrder(PATROL, s.items['sw-shelf-pref'])).toMatchObject({ eligible: true, total: 98 });

    // Old chapter1 guarantee flag is NOT set in the new campaign playthrough
    expect(s.chapter1.maeveDecision).toBeNull();
    expect(s.social.smallGuild.smallOrderAccepted).toBe(false);

    // 2) Conflict #1: legacy offer depends on old `chapter1.maeveDecision === 'guided_small_guild'`
    const offer1 = evaluateMaevePatrolSupplyOffer(s);
    expect(offer1).toMatchObject({ eligible: false, reason: 'not_guaranteed_by_maeve', stage: 'none' });

    // 3) Conflict #2: even if `chapter1.maeveDecision` were set, existing warehouse shelf swords still block supply!
    mutateWorld((st) => { st.chapter1.maeveDecision = 'guided_small_guild'; });
    const eligibleWarehouse = findEligibleWarehousePatrolSwords(getWorldState());
    expect(eligibleWarehouse.map((x) => x.itemId).sort()).toEqual(['sw-shelf-plain', 'sw-shelf-pref']);
    const offer2 = evaluateMaevePatrolSupplyOffer(getWorldState());
    expect(offer2).toMatchObject({ eligible: false, reason: 'has_warehouse_sword', stage: 'none' });

    // 4) Conflict #3: even if all warehouse swords were sold/removed, 18 iron + 4 steel can still craft standard_steel_sword!
    mutateWorld((st) => {
      st.items['sw-shelf-plain'].owner = 'sold:shop';
      st.items['sw-shelf-pref'].owner = 'sold:shop';
    });
    const craftable = findCraftableKnownPatrolPlans(getWorldState());
    expect(craftable.some((p) => p.id === 'standard_steel_sword')).toBe(true);
    const offer3 = evaluateMaevePatrolSupplyOffer(getWorldState());
    expect(offer3).toMatchObject({ eligible: false, reason: 'has_craftable_known_plan', stage: 'none' });

    // Official pricing baseline verified dynamically (not hardcoded)
    expect(offer3.quote).toMatchObject({
      suppliedCounts: { iron: 8, steel: 2 },
      suppliedMaterialCost: 84,
      weight: 12,
      pureSteel: 2,
      baseGross: 98,
      woodGross: 108,
      tipGold: 10,
      laborBaseGold: 14,
      laborWoodGold: 24,
    });
  });
});
