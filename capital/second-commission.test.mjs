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
  evaluatePatrolOrderChoice,
  findCraftableKnownPatrolPlans,
  findEligibleWarehousePatrolSwords,
  findReadyMaevePatrolSword,
  patrolSupplyStage,
} from '../docs/collab/gemini/world/src/patrol-supply.js';
import { applyItemDestination, commitForgedSword } from '../docs/collab/gemini/world/src/forge-tx.js';
import { verifyOrderDelivery } from '../docs/collab/gemini/world/src/city-life-facts.js';
import {
  FINN_SECOND_FORGE_CUE,
  MAEVE_TRIAL_GRANT_SOURCE,
  abandonTrialForge,
  acceptTrial,
  buildTrialFacts,
  createMaeveTrialGrant,
  finishTrialForge,
  getTrialStatus,
  isCampaignTrialActive,
  previewTrial,
  recordTrialEileenCheck,
  recordTrialRackCheck,
  saveTrialCraft,
  setTrialHandleChoice,
  startTrialForge,
  submitTrial,
} from '../docs/collab/gemini/world/src/second-commission.js';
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

describe('P0.2 explicit campaign trial API (second-commission.js): grant guards, preconditions, idempotency, preview diagnostics', () => {
  test('blocks missing/forged/client-boolean grants and enforces Bran delivery precondition', () => {
    // 1) Missing or spoofed grant rejected even before touching state
    expect(acceptTrial()).toMatchObject({ ok: false, reason: 'missing_campaign_grant' });
    expect(acceptTrial({ force: true })).toMatchObject({ ok: false, reason: 'missing_campaign_grant' });
    expect(acceptTrial({ grant: { source: MAEVE_TRIAL_GRANT_SOURCE } })).toMatchObject({
      ok: false,
      reason: 'missing_campaign_grant',
    });

    // 2) Valid Symbol-sealed grant still refuses when Bran opening is NOT delivered
    const grant = createMaeveTrialGrant();
    expect(acceptTrial({ grant })).toMatchObject({ ok: false, reason: 'bran_not_delivered', branStage: 'none' });

    startCommission();
    expect(acceptTrial({ grant })).toMatchObject({ ok: false, reason: 'bran_not_delivered', branStage: 'forging' });

    const { c } = forgeHand(BRAN_FIRST_ORDER.suppliedCounts, BRAN_FIRST_ORDER.profileId, 'leather', 11);
    expect(finishCommissionSword(c).ok).toBe(true);
    expect(acceptTrial({ grant })).toMatchObject({ ok: false, reason: 'bran_not_delivered', branStage: 'ready' });

    signCommission(0, '莱恩');
    expect(deliverCommission().ok).toBe(true);
    expect(acceptTrial({ grant })).toMatchObject({ ok: false, reason: 'bran_not_delivered', branStage: 'epilogue' });

    // 3) Once epilogue closes, acceptTrial succeeds WITHOUT selling shelf swords or emptying bag!
    closeEpilogue();
    const res = acceptTrial({ grant });
    expect(res).toMatchObject({
      ok: true,
      idempotent: false,
      stage: 'accepted',
      orderId: PATROL.orderId,
      suppliedCounts: { iron: 8, steel: 2 },
      suppliedMaterialCost: 84,
      ownDraftPreserved: false,
    });
    expect(isCampaignTrialActive(getWorldState())).toBe(true);
    expect(getWorldState().materials).toMatchObject({ iron: 18, steel: 4 });
    expect(getWorldState().items['sw-shelf-plain'].owner).toBe('warehouse');

    // 4) Repeat acceptTrial (and after reload) is strictly idempotent
    const repeat1 = acceptTrial({ grant });
    expect(repeat1).toMatchObject({ ok: true, idempotent: true, stage: 'accepted' });
    loadWorldState();
    const repeat2 = acceptTrial({ grant });
    expect(repeat2).toMatchObject({ ok: true, idempotent: true, stage: 'accepted' });
    expect(getWorldState().materials).toMatchObject({ iron: 18, steel: 4 });
    expect(getWorldState().gold).toBe(95);
  });

  test('explicitly handles other active carried order, existing own draft, and already-delivered patrol order', () => {
    completeRealBranOpening(1, '艾拉');
    const grant = createMaeveTrialGrant();

    // Case A: Another active unsettled order slip (White Feather) blocks by default
    mutateWorld((st) => {
      st.forge.activeOrderSlip = { ...ORDER_SLIPS.whiteFeather, slipKey: 'whiteFeather', accepted: true };
      st.forge.orderStates[ORDER_SLIPS.whiteFeather.orderId] = 'carried';
    });
    expect(acceptTrial({ grant })).toMatchObject({
      ok: false,
      reason: 'other_active_order',
      activeOrderId: ORDER_SLIPS.whiteFeather.orderId,
    });

    // Clear other active order, add an own anvil draft -> blocks by default, succeeds with draftPolicy: 'preserve'
    const ownSlots = expandRecipeToSlots({ iron: 10 });
    const ownDraft = { phase: 'anvil', slots: ownSlots, profileId: 'light', handleChoice: 'leather' };
    mutateWorld((st) => {
      st.forge.activeOrderSlip = null;
      st.forge.draftSlots = [...ownSlots];
      st.forge.draftState = structuredClone(ownDraft);
    });
    expect(acceptTrial({ grant })).toMatchObject({
      ok: false,
      reason: 'has_own_draft',
      canPreserve: true,
    });
    const preserved = acceptTrial({ grant, draftPolicy: 'preserve' });
    expect(preserved).toMatchObject({ ok: true, ownDraftPreserved: true, stage: 'accepted' });
    expect(getWorldState().forge.draftSlots).toEqual(ownSlots);
    expect(getWorldState().forge.draftState).toEqual(ownDraft);

    // Normal mode preservation check: on a separate fresh save WITHOUT acceptTrial,
    // evaluateMaevePatrolSupplyOffer STILL rejects while shelf swords/stock exist,
    // and regular shelf delivery still pays full 108g!
    store.clear();
    loadWorldState();
    completeRealBranOpening(0, '莱恩');
    mutateWorld((st) => { st.chapter1.maeveDecision = 'guided_small_guild'; });
    expect(evaluateMaevePatrolSupplyOffer(getWorldState())).toMatchObject({
      eligible: false,
      reason: 'has_warehouse_sword',
    });
    const regularPay = applyItemDestination('sw-shelf-plain', 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
    });
    expect(regularPay).toMatchObject({ ok: true, paid: 108, suppliedDeduction: 0 });
    // Now patrol order is already settled -> acceptTrial returns already_delivered!
    expect(acceptTrial({ grant })).toMatchObject({
      ok: false,
      reason: 'already_delivered',
      settled: true,
    });
  });

  test('previewTrial dynamically calculates net fees, Eileen comfort vs acceptance range, and catches doomed recipes upfront', () => {
    completeRealBranOpening(0, '莱恩');
    const grant = createMaeveTrialGrant();
    expect(acceptTrial({ grant }).ok).toBe(true);
    expect(FINN_SECOND_FORGE_CUE).toContain('单手');
    expect(FINN_SECOND_FORGE_CUE).toContain('9–15');

    // 1) Supplied Maeve billet (8 iron + 2 steel, light one-handed): wood=24g, leather=14g
    const woodPrev = previewTrial({ counts: { iron: 8, steel: 2 }, profileId: 'light', handle: 'wood' });
    expect(woodPrev).toMatchObject({
      ok: true,
      eligible: true,
      usesSuppliedMetal: true,
      previewOnly: false,
      weight: 12,
      steel: 2,
      grossTotal: 108,
      suppliedDeduction: 84,
      netPaid: 24,
      willFailAtSettlement: false,
      backToStep: null,
    });
    expect(woodPrev.handleQuotes).toEqual({
      wood: { grossTotal: 108, suppliedDeduction: 84, netPaid: 24 },
      leather: { grossTotal: 98, suppliedDeduction: 84, netPaid: 14 },
    });
    expect(woodPrev.acceptanceRange).toMatchObject({ minWeight: 9, maxWeight: 15, minSteel: 1, grip: 'one' });
    expect(woodPrev.eileenComfort).toMatchObject({ min: 11, max: 15, status: 'fit' });

    const leatherPrev = previewTrial({ counts: { iron: 8, steel: 2 }, profileId: 'light', handle: 'leather' });
    expect(leatherPrev).toMatchObject({ ok: true, eligible: true, netPaid: 14, grossTotal: 98, suppliedDeduction: 84 });

    // 2) Wrong grip (two-handed) caught upfront -> backToStep: 'craft'
    const twoHandPrev = previewTrial({ counts: { iron: 8, steel: 2 }, profileId: 'armorPiercer', handle: 'wood' });
    expect(twoHandPrev).toMatchObject({
      ok: false,
      eligible: false,
      reason: 'needOneHand',
      willFailAtSettlement: true,
      backToStep: 'craft',
    });

    // 3) Zero steel (10 iron) caught upfront -> backToStep: 'mix', previewOnly: true
    const zeroSteelPrev = previewTrial({ counts: { iron: 10 }, profileId: 'light', handle: 'wood' });
    expect(zeroSteelPrev).toMatchObject({
      ok: false,
      eligible: false,
      reason: 'needSteel',
      previewOnly: true,
      willFailAtSettlement: true,
      backToStep: 'mix',
    });

    // 4) Overweight (6 steel + 4 iron = weight 16 > 15) caught upfront -> backToStep: 'mix'
    const heavyPrev = previewTrial({ counts: { iron: 4, steel: 6 }, profileId: 'light', handle: 'wood' });
    expect(heavyPrev).toMatchObject({
      ok: false,
      eligible: false,
      reason: 'tooHeavy',
      weight: 16,
      willFailAtSettlement: true,
      backToStep: 'mix',
    });

    // 5) Unformed blank caught upfront -> backToStep: 'hammer'
    const unformedPrev = previewTrial({ counts: { iron: 8, steel: 2 }, profileId: 'light', formed: false });
    expect(unformedPrev).toMatchObject({
      ok: false,
      eligible: false,
      reason: 'unformed',
      willFailAtSettlement: true,
      backToStep: 'hammer',
    });

    // 6) Acceptance 9–15 vs Eileen comfort 11–15 distinction (e.g. 8 iron + 1 steel + 1 mithril = weight 10.5)
    const lightComfortPrev = previewTrial({ counts: { iron: 8, steel: 1, mithril: 1 }, profileId: 'light', handle: 'wood' });
    expect(lightComfortPrev).toMatchObject({ ok: true, eligible: true, weight: 10.5, previewOnly: true });
    expect(lightComfortPrev.eileenComfort.status).toBe('light');

    // 7) Previewing pre-existing shelf sword while trial is accepted -> trial_requires_hand_forged!
    expect(previewTrial({ itemId: 'sw-shelf-plain' })).toMatchObject({
      ok: false,
      eligible: false,
      reason: 'trial_requires_hand_forged',
      netPaid: 0,
      backToStep: 'forge',
    });
  });
});

describe('P0.3 hand-forged-only anti-substitution, atomic tx rollback, half-write recovery, and cross-check order', () => {
  test('rejects shelf swords, old sword, equip-swap, reload, cross-order, and double-submit across full wood (+24g) lifecycle', () => {
    completeRealBranOpening(0, '莱恩');
    const grant = createMaeveTrialGrant();
    expect(acceptTrial({ grant }).ok).toBe(true);

    // Before forging: shared facts contain ONLY orderId (no fabricated itemId/paidGold/receiptNo!)
    expect(buildTrialFacts(getWorldState())).toEqual({ orderId: PATROL.orderId });

    // Anti-substitution right from acceptance (before forging!)
    expect(submitTrial({ itemId: 'sw-shelf-plain' })).toMatchObject({ ok: false, reason: 'trial_requires_hand_forged' });
    expect(applyItemDestination('sw-shelf-plain', 'deliver:order', {
      orderId: PATROL.orderId,
      slipKey: 'smallGuildBatch',
      evalRes: { eligible: true, base: 98, tip: 10, total: 108 },
    })).toMatchObject({ ok: false, reason: 'trial_requires_hand_forged' });
    expect(evaluatePatrolOrderChoice(getWorldState(), PATROL, getWorldState().items['sw-shelf-plain'])).toMatchObject({
      eligible: false,
      reason: 'trial_requires_hand_forged',
    });

    // Start forge -> mid-forge save -> reload -> abandon -> retry cleanly with ZERO metal/gold drift
    const stockBefore = structuredClone(getWorldState().materials);
    const whBefore = structuredClone(getWorldState().warehouseMaterials);
    const bagBefore = structuredClone(getWorldState().bag);
    expect(startTrialForge({ handle: 'wood' })).toMatchObject({ ok: true, idempotent: false, handle: 'wood' });
    expect(startTrialForge()).toMatchObject({ ok: true, idempotent: true });

    const partial = C.newCraft({ metrics: metricsOf({ iron: 8, steel: 2 }), profileId: 'light', seed: 41, handle: 'wood' });
    C.skim(partial, 0);
    expect(saveTrialCraft(partial)).toBe(true);
    loadWorldState();
    expect(getTrialStatus().stage).toBe('forging');

    // Abandon mid-forge -> returns to 'accepted', attempts increments, zero stock/gold change
    expect(abandonTrialForge()).toMatchObject({ ok: true, stage: 'accepted', attempts: 1 });
    loadWorldState();
    expect(getTrialStatus()).toMatchObject({ stage: 'accepted', attempts: 1, canStartForge: true });
    expect(getWorldState().materials).toEqual(stockBefore);
    expect(getWorldState().warehouseMaterials).toEqual(whBefore);
    expect(getWorldState().bag).toEqual(bagBefore);

    // Restart and validate wrong-grip / unformed rejection in finishTrialForge
    expect(startTrialForge({ handle: 'wood' }).ok).toBe(true);
    const wrongGripCraft = forgeHand({ iron: 8, steel: 2 }, 'armorPiercer', 'wood', 42).c;
    expect(finishTrialForge(wrongGripCraft)).toMatchObject({ ok: false, reason: 'needOneHand' });

    const unformedCraft = C.newCraft({ metrics: metricsOf({ iron: 8, steel: 2 }), profileId: 'light', seed: 43, handle: 'wood' });
    C.pour(unformedCraft);
    expect(finishTrialForge(unformedCraft)).toMatchObject({ ok: false, reason: 'unformed' });

    // Forge real one-handed wood sword + triple-click finishTrialForge -> strictly ONE item
    const { c: goodCraft } = forgeHand({ iron: 8, steel: 2 }, 'light', 'wood', 44);
    const f1 = finishTrialForge(goodCraft);
    const f2 = finishTrialForge(goodCraft);
    const f3 = finishTrialForge(goodCraft);
    expect(f1.ok && f2.ok && f3.ok).toBe(true);
    expect(f2.itemId).toBe(f1.itemId);
    expect(f3.itemId).toBe(f1.itemId);
    const sid = f1.itemId;
    expect(abandonTrialForge()).toMatchObject({ ok: false, reason: 'already_ready' });

    // Ready facts expose ONLY existing fields (orderId, itemId, grip, weight, handle — no fake receiptNo/paidGold!)
    const forgedWeight = getWorldState().items[sid].weight;
    expect(forgedWeight).toBeGreaterThanOrEqual(9);
    expect(forgedWeight).toBeLessThanOrEqual(15);
    expect(buildTrialFacts(getWorldState())).toEqual({
      orderId: PATROL.orderId,
      itemId: sid,
      grip: 'one',
      weight: forgedWeight,
      handle: 'wood',
    });

    // Equip another sword (`sw-shelf-pref`) so `sw-starter-01` returns to warehouse -> bypass still blocked!
    expect(applyItemDestination('sw-shelf-pref', 'equip:smith').ok).toBe(true);
    expect(getWorldState().items['sw-starter-01'].owner).toBe('warehouse');
    expect(submitTrial({ itemId: 'sw-starter-01' })).toMatchObject({
      ok: false,
      reason: 'maeve_supply_bound',
      boundItemId: sid,
    });
    expect(submitTrial({ itemId: 'sw-shelf-plain' })).toMatchObject({
      ok: false,
      reason: 'maeve_supply_bound',
      boundItemId: sid,
    });
    // Bound sword cannot be used for another order, equipped, or sold!
    expect(applyItemDestination(sid, 'equip:smith')).toMatchObject({ ok: false, reason: 'owner_locked' });
    expect(applyItemDestination(sid, 'sell:surplus')).toMatchObject({ ok: false, reason: 'owner_locked' });
    expect(applyItemDestination(sid, 'deliver:order', { orderId: ORDER_SLIPS.whiteFeather.orderId })).toMatchObject({
      ok: false,
      reason: 'owner_locked',
    });

    // Reload -> bound sword still ready -> submitTrial commits in 1 write & fires onSettled ONCE!
    loadWorldState();
    expect(findReadyMaevePatrolSword(getWorldState())?.itemId).toBe(sid);

    let writes = 0;
    const realSet = store.setItem;
    store.setItem = (k, v) => {
      if (k === WORLD_STORAGE_KEY) writes += 1;
      realSet(k, v);
    };
    const settledEvents = [];
    const sub1 = submitTrial({ onSettled: (facts) => settledEvents.push(facts) });
    const sub2 = submitTrial({ onSettled: (facts) => settledEvents.push(facts) });
    store.setItem = realSet;

    expect(writes).toBe(1);
    expect(sub1).toMatchObject({
      ok: true,
      newlySettled: true,
      settledAt: 'atomic_commit',
      verified: true,
      itemId: sid,
      paidGold: 24,
      grossTotal: 108,
      suppliedDeduction: 84,
    });
    expect(sub2).toMatchObject({ ok: false, reason: 'already_delivered', newlySettled: false });
    expect(settledEvents).toHaveLength(1);
    expect(settledEvents[0]).toEqual({
      orderId: PATROL.orderId,
      itemId: sid,
      grip: 'one',
      weight: forgedWeight,
      handle: 'wood',
      paidGold: 24,
      receiptNo: sub1.receiptNo,
    });

    // Reload after delivery -> cash, inventory, receipt, ledger, cross-check (Eileen-first then Rack)
    loadWorldState();
    const after = getWorldState();
    expect(after.gold).toBe(119); // 95 + 24
    expect(after.materials).toEqual(stockBefore);
    expect(after.warehouseMaterials).toEqual(whBefore);
    expect(after.bag).toEqual(bagBefore);
    expect(verifyOrderDelivery(after, PATROL.orderId).verified).toBe(true);
    expect(verifyCashInvariant().ok).toBe(true);

    // Cross-verification order A: Eileen first, then Rack (idempotent, zero cash/item side effects!)
    const c1 = recordTrialEileenCheck();
    expect(c1).toMatchObject({ ok: true, idempotent: false, order: 'eileen_first', eileenSeen: true, rackChecked: false, crossVerified: false });
    const c2 = recordTrialRackCheck();
    expect(c2).toMatchObject({ ok: true, idempotent: false, order: 'eileen_first_then_rack', crossVerified: true });
    const c3 = recordTrialRackCheck();
    expect(c3).toMatchObject({ ok: true, idempotent: true, crossVerified: true });
    expect(getWorldState().gold).toBe(119);
  });

  test('leather handle (+14g), QuotaExceededError rollback on accept/finish/submit, legacy half-write recovery, and Rack-first then Eileen', () => {
    completeRealBranOpening(1, '艾拉');
    const grant = createMaeveTrialGrant();
    const realSet = store.setItem;

    // 1) Write failure on acceptTrial rolls back cleanly -> retry succeeds
    store.setItem = (k, v) => {
      if (k === WORLD_STORAGE_KEY) throw new DOMException('quota', 'QuotaExceededError');
      realSet(k, v);
    };
    expect(acceptTrial({ grant, handle: 'leather' })).toMatchObject({ ok: false, reason: 'save_failed', retryable: true });
    expect(isCampaignTrialActive(getWorldState())).toBe(false);
    store.setItem = realSet;
    expect(acceptTrial({ grant, handle: 'leather' })).toMatchObject({ ok: true, stage: 'accepted' });

    // Switch handle via setTrialHandleChoice and start forge
    expect(setTrialHandleChoice('wood')).toMatchObject({ ok: true, handle: 'wood' });
    expect(setTrialHandleChoice('leather')).toMatchObject({ ok: true, handle: 'leather' });
    expect(startTrialForge({ handle: 'leather' }).ok).toBe(true);

    // 2) Write failure on finishTrialForge rolls back cleanly -> no orphan item -> retry succeeds
    const { c: leatherCraft } = forgeHand({ iron: 8, steel: 2 }, 'light', 'leather', 55);
    const itemsBefore = Object.keys(getWorldState().items).length;
    store.setItem = (k, v) => {
      if (k === WORLD_STORAGE_KEY) throw new DOMException('quota', 'QuotaExceededError');
      realSet(k, v);
    };
    expect(finishTrialForge(leatherCraft)).toMatchObject({ ok: false, reason: 'save_failed' });
    expect(Object.keys(getWorldState().items).length).toBe(itemsBefore);
    expect(patrolSupplyStage(getWorldState())).toBe('forging');
    store.setItem = realSet;

    const made = finishTrialForge(leatherCraft);
    expect(made.ok).toBe(true);
    const sid = made.itemId;
    expect(getWorldState().items[sid].handle).toBe('leather');

    // 3) Write failure on submitTrial rolls back cleanly & NEVER fires onSettled -> reload + retry succeeds!
    const settledEvents = [];
    store.setItem = (k, v) => {
      if (k === WORLD_STORAGE_KEY) throw new DOMException('quota', 'QuotaExceededError');
      realSet(k, v);
    };
    const failSubmit = submitTrial({ onSettled: (f) => settledEvents.push(f) });
    expect(failSubmit).toMatchObject({ ok: false, reason: 'save_failed', retryable: true, newlySettled: false });
    expect(settledEvents).toHaveLength(0);
    expect(getWorldState().gold).toBe(95);
    expect(getWorldState().items[sid].owner).toBe('reserved');

    store.setItem = realSet;
    loadWorldState();
    expect(getWorldState().gold).toBe(95);
    expect(getWorldState().items[sid].owner).toBe('reserved');

    const okSubmit = submitTrial({ onSettled: (f) => settledEvents.push(f) });
    expect(okSubmit).toMatchObject({
      ok: true,
      newlySettled: true,
      paidGold: 14,
      grossTotal: 98,
      suppliedDeduction: 84,
      itemId: sid,
    });
    expect(settledEvents).toHaveLength(1);
    expect(getWorldState().gold).toBe(109); // 95 + 14

    // Cross-verification order B: Rack first, then Eileen
    const r1 = recordTrialRackCheck();
    expect(r1).toMatchObject({ ok: true, idempotent: false, order: 'rack_first', rackChecked: true, eileenSeen: false, crossVerified: false });
    const r2 = recordTrialEileenCheck();
    expect(r2).toMatchObject({ ok: true, idempotent: false, order: 'rack_first_then_eileen', crossVerified: true });
    loadWorldState();
    expect(getTrialStatus().crossCheck).toEqual({ eileenSeen: true, rackChecked: true, crossVerified: true });
    expect(getWorldState().gold).toBe(109);
    expect(verifyCashInvariant().ok).toBe(true);
  });

  test('legacy half-written save during trial submission completes receipt with paidGold=0 (zero double-pay)', () => {
    completeRealBranOpening(0, '莱恩');
    const grant = createMaeveTrialGrant();
    expect(acceptTrial({ grant }).ok).toBe(true);
    expect(startTrialForge({ handle: 'wood' }).ok).toBe(true);
    const { c } = forgeHand({ iron: 8, steel: 2 }, 'light', 'wood', 66);
    const made = finishTrialForge(c);
    expect(made.ok).toBe(true);

    // Inject legacy half-written save: ledger already credited +24g, receipt & ownership missing
    const raw = JSON.parse(store.getItem(WORLD_STORAGE_KEY));
    raw.gold += 24;
    raw.nextSeq = (raw.nextSeq || 1) + 1;
    raw.ledger.push({
      id: 'led-legacy-trial-1',
      seq: raw.ledger.length,
      delta: 24,
      balance: raw.gold,
      kind: 'order_delivery',
      label: 'legacy half-write',
      refId: PATROL.orderId,
    });
    store.setItem(WORLD_STORAGE_KEY, JSON.stringify(raw));

    loadWorldState();
    const rec = submitTrial();
    expect(rec).toMatchObject({
      ok: true,
      recoveredFromHalfWrite: true,
      paidGold: 0,
      alreadyPaidGold: 24,
      ledgerId: 'led-legacy-trial-1',
    });
    expect(getWorldState().gold).toBe(119); // 95 + 24 once, NEVER 143!
    expect(verifyOrderDelivery(getWorldState(), PATROL.orderId).verified).toBe(true);
    expect(verifyCashInvariant().ok).toBe(true);
  });
});
