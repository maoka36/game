// Campaign Chapter-1 Second Forge: Maeve's Hand-Forged Patrol Sword Trial API.
// Explicitly invoked by Codex after Maeve pushes the single-sword billet across the table.
// STRICT GUARANTEES:
//   - Requires an in-process Symbol-sealed grant (`createMaeveTrialGrant()`):
//     cannot be bypassed via URL query params, raw JSON, or bare client booleans.
//   - Does NOT relax normal-mode shortage checks in `evaluateMaevePatrolSupplyOffer`.
//   - Enforces explicit state preconditions (Bran delivered, not already settled,
//     other active order check, own-draft policy) with idempotent repeat/recovery.
//   - Maeve's supplied metal (8 iron + 2 steel, valuation 84g) NEVER enters warehouse or bag,
//     NEVER deducts player materials, and rejects shelf/old/equip-swapped/cross-order swords
//     from the moment the trial is accepted.
//   - Reuses official forge math (`computeBilletMetrics`, `evaluateCraftOrder`, `quotePatrolSupplyDelivery`),
//     atomic single-write settlement (`applyItemDestination` -> `commitAtomicWorldTx`),
//     and verified delivery facts (`verifyOrderDelivery`).

import { CHARACTER_COMFORT, ORDER_SLIPS, expandRecipeToSlots } from './forge-data.js';
import {
  computeBilletMetrics,
  evaluateCharacterComfort,
  evaluateCraftOrder,
} from './forge-rules.js';
import { applyItemDestination, commitForgedSword } from './forge-tx.js';
import { WORLD_REASON_TEXT } from './pricing.js';
import { commissionStage } from './bran-commission.js';
import { historyOf, lookOf, shapeOf } from './craft-rules.js';
import { verifyOrderDelivery, queryCityLifeSummary } from './city-life-facts.js';
import {
  MAEVE_PATROL_ORDER_ID,
  MAEVE_PATROL_SUPPLY_COUNTS,
  findReadyMaevePatrolSword,
  isMaevePatrolSword,
  isPatrolOrderSettled,
  patrolSupplyMetrics,
  patrolSupplySpec,
  patrolSupplyStage,
  quotePatrolSupplyDelivery,
} from './patrol-supply.js';
import { commitAtomicWorldTx, getWorldState, mutateWorld } from './state.js';

const GRANT_SEAL = Symbol('maeve_campaign_trial_grant');
const PATROL_ORDER = ORDER_SLIPS.smallGuildBatch;
const EILEEN_COMFORT = CHARACTER_COMFORT.eileen;

export const MAEVE_TRIAL_GRANT_SOURCE = 'maeve_campaign_grant';

/** Finn's concise one-line coaching cue for the second forge (one-handed grip + weight). */
export const FINN_SECOND_FORGE_CUE =
  '艾琳左手举盾，只能单手使剑——分量压在 9–15（她 11–15 最趁手），留足至少 1 份精钢，别再按布兰的双手重剑打。';

/**
 * Creates a non-serializable Symbol-sealed grant object for Codex's Maeve cutscene caller.
 * URL parameters, localStorage JSON, or bare `{ force: true }` booleans can never forge this seal.
 */
export function createMaeveTrialGrant(meta = {}) {
  return Object.freeze({
    [GRANT_SEAL]: true,
    source: MAEVE_TRIAL_GRANT_SOURCE,
    grantedBy: typeof meta.grantedBy === 'string' && meta.grantedBy ? meta.grantedBy : 'maeve',
    scene: typeof meta.scene === 'string' && meta.scene ? meta.scene : 'lamp-backroom',
  });
}

function isValidGrant(grant) {
  return Boolean(grant && typeof grant === 'object' && grant[GRANT_SEAL] === true && grant.source === MAEVE_TRIAL_GRANT_SOURCE);
}

function isTrialRecord(ps) {
  return Boolean(ps && ps.mode === 'campaign_trial' && ps.grantSource === MAEVE_TRIAL_GRANT_SOURCE);
}

function hasOwnForgeDraft(state) {
  const f = state?.forge;
  if (!f) return false;
  if (f.draftState && typeof f.draftState === 'object') return true;
  if (Array.isArray(f.draftSlots) && f.draftSlots.length > 0) return true;
  return false;
}

function getOtherActiveOrder(state) {
  const active = state?.forge?.activeOrderSlip;
  if (!active || !active.orderId || active.orderId === MAEVE_PATROL_ORDER_ID) return null;
  if (state?.forge?.orderStates?.[active.orderId] === 'settled') return null;
  return active;
}

/**
 * Pure check: true if the state currently has an accepted/active/delivered Maeve campaign trial.
 */
export function isCampaignTrialActive(state = getWorldState()) {
  const ps = state?.social?.smallGuild?.patrolSupply;
  if (!isTrialRecord(ps)) return false;
  const stage = patrolSupplyStage(state);
  return stage === 'accepted' || stage === 'forging' || stage === 'ready' || stage === 'delivered';
}

/**
 * Shared cross-module handoff facts (`README.md` contract):
 * ONLY exposes fields that truly exist — NEVER fabricates missing itemId, weight, paidGold, or receiptNo!
 */
export function buildTrialFacts(state = getWorldState()) {
  const facts = { orderId: MAEVE_PATROL_ORDER_ID };
  const verified = verifyOrderDelivery(state, MAEVE_PATROL_ORDER_ID);
  if (verified.verified) {
    const deliveredItem = state?.items?.[verified.itemId] || null;
    if (verified.itemId) facts.itemId = verified.itemId;
    if (deliveredItem?.grip) facts.grip = deliveredItem.grip;
    if (typeof verified.weight === 'number') facts.weight = verified.weight;
    if (verified.handle) facts.handle = verified.handle;
    if (typeof verified.paidGold === 'number') facts.paidGold = verified.paidGold;
    if (verified.receiptNo) facts.receiptNo = verified.receiptNo;
    return facts;
  }
  const ready = findReadyMaevePatrolSword(state);
  if (ready) {
    facts.itemId = ready.itemId;
    if (ready.grip) facts.grip = ready.grip;
    if (typeof ready.weight === 'number') facts.weight = ready.weight;
    if (ready.handle) facts.handle = ready.handle;
  }
  return facts;
}

/**
 * Pure read-only snapshot of Maeve's second-forge trial status.
 * Safe for Codex, Claude, and `capital/second-forge/` UI to poll at any time (zero state mutation).
 */
export function getTrialStatus(state = getWorldState()) {
  const ps = state?.social?.smallGuild?.patrolSupply || {};
  const trialMode = isTrialRecord(ps);
  const stage = patrolSupplyStage(state);
  const verified = verifyOrderDelivery(state, MAEVE_PATROL_ORDER_ID);
  const readyItem = stage === 'ready' ? findReadyMaevePatrolSword(state) : null;
  const deliveredItem = verified.verified ? (state?.items?.[verified.itemId] || null) : null;
  const boundItem = deliveredItem || readyItem || null;
  const metrics = patrolSupplyMetrics();
  const otherOrder = getOtherActiveOrder(state);
  const cityLife = queryCityLifeSummary(state);

  return {
    active: trialMode && stage !== 'none',
    mode: trialMode ? 'campaign_trial' : (stage === 'none' ? 'none' : 'shortage'),
    stage,
    orderId: MAEVE_PATROL_ORDER_ID,
    orderSpec: {
      slipKey: PATROL_ORDER.slipKey,
      orderId: PATROL_ORDER.orderId,
      title: PATROL_ORDER.title,
      buyerId: PATROL_ORDER.buyerId,
      buyerName: PATROL_ORDER.buyerName,
      wielderId: PATROL_ORDER.wielderId,
      wielderName: PATROL_ORDER.wielderName,
      grip: PATROL_ORDER.grip,
      minWeight: PATROL_ORDER.minWeight,
      maxWeight: PATROL_ORDER.maxWeight,
      minSteel: PATROL_ORDER.minSteel,
      acceptAlloySteelEquiv: PATROL_ORDER.acceptAlloySteelEquiv,
      preferredHandle: PATROL_ORDER.preferredHandle,
      baseGold: PATROL_ORDER.baseGold,
      tipGold: PATROL_ORDER.tipGold,
    },
    eileenComfort: {
      min: EILEEN_COMFORT.comfortMin,
      max: EILEEN_COMFORT.comfortMax,
      weaponClass: EILEEN_COMFORT.weaponClass,
    },
    suppliedCounts: { ...MAEVE_PATROL_SUPPLY_COUNTS },
    suppliedMaterialCost: metrics.materialCost,
    handleChoice: ps.handleChoice === 'leather' ? 'leather' : 'wood',
    attempts: Number.isFinite(ps.attempts) ? ps.attempts : 0,
    itemId: boundItem?.itemId || null,
    boundItem: boundItem ? { ...boundItem } : null,
    grip: boundItem?.grip || null,
    weight: typeof boundItem?.weight === 'number' ? boundItem.weight : null,
    handle: boundItem?.handle || null,
    paidGold: verified.verified ? verified.paidGold : null,
    receiptNo: verified.verified ? verified.receiptNo : null,
    ledgerId: verified.verified ? verified.ledgerId : null,
    settled: verified.verified === true,
    canStartForge: trialMode && stage === 'accepted',
    canResumeForge: trialMode && stage === 'forging',
    canAbandonForge: trialMode && stage === 'forging',
    canSubmit: trialMode && stage === 'ready' && Boolean(readyItem),
    hasOwnDraft: hasOwnForgeDraft(state),
    otherActiveOrderId: otherOrder?.orderId || null,
    crossCheck: {
      eileenSeen: cityLife.eileenSeenMatches,
      rackChecked: cityLife.rackCheckedMatches,
      crossVerified: cityLife.crossVerified,
    },
    facts: buildTrialFacts(state),
  };
}

/**
 * Explicitly accepts Maeve's campaign trial opportunity (called by Codex after scene E).
 *
 * Parameters:
 *   - `grant`: REQUIRED Symbol-sealed object from `createMaeveTrialGrant()`.
 *   - `draftPolicy`: `'block'` (default: returns `has_own_draft` if player has an existing own draft)
 *                    | `'preserve'` (accepts trial in isolated slot while keeping own draft untouched).
 *   - `allowWithOtherActiveOrder`: `false` (default: returns `other_active_order`) | `true` (keeps other slip untouched).
 *   - `handle`: initial preferred handle `'wood'` (default) | `'leather'`.
 *
 * Failure reasons:
 *   - `missing_campaign_grant`: missing/forged/non-Symbol grant (blocks URL/client boolean bypass!)
 *   - `bran_not_delivered`: Bran's opening commission is not yet delivered (`commissionStage !== 'done' && !== 'closed'`)
 *   - `already_delivered`: `order-small-guild-01` is already verified settled
 *   - `other_active_order`: player currently carries another unsettled order slip (and `allowWithOtherActiveOrder` is false)
 *   - `has_own_draft`: player has an existing own anvil draft (and `draftPolicy !== 'preserve'`)
 *   - `save_failed`: atomic persistence failed (live state rolled back cleanly, retryable)
 */
export function acceptTrial({
  grant = null,
  draftPolicy = 'block',
  allowWithOtherActiveOrder = false,
  handle = 'wood',
} = {}) {
  if (!isValidGrant(grant)) {
    return { ok: false, reason: 'missing_campaign_grant' };
  }

  const s0 = getWorldState();
  const branStage = commissionStage(s0);
  if (branStage !== 'done' && branStage !== 'closed') {
    return { ok: false, reason: 'bran_not_delivered', branStage };
  }

  if (isPatrolOrderSettled(s0)) {
    return {
      ok: false,
      reason: 'already_delivered',
      settled: true,
      facts: buildTrialFacts(s0),
      status: getTrialStatus(s0),
    };
  }

  const currentStage = patrolSupplyStage(s0);
  const ps0 = s0.social?.smallGuild?.patrolSupply;
  // Idempotent repeat authorization & reload recovery when campaign trial is already active!
  if (isTrialRecord(ps0) && (currentStage === 'accepted' || currentStage === 'forging' || currentStage === 'ready')) {
    return {
      ok: true,
      idempotent: true,
      stage: currentStage,
      orderId: MAEVE_PATROL_ORDER_ID,
      suppliedCounts: { ...MAEVE_PATROL_SUPPLY_COUNTS },
      suppliedMaterialCost: patrolSupplyMetrics().materialCost,
      ownDraftPreserved: hasOwnForgeDraft(s0),
      status: getTrialStatus(s0),
    };
  }

  // If a legacy shortage Maeve sword is already forging or ready, promote cleanly without duplicating!
  if (!isTrialRecord(ps0) && (currentStage === 'forging' || currentStage === 'ready')) {
    const promoted = commitAtomicWorldTx((st) => {
      st.social.smallGuild.smallOrderAccepted = true;
      st.social.smallGuild.patrolSupply = {
        ...(st.social.smallGuild.patrolSupply || {}),
        mode: 'campaign_trial',
        grantSource: MAEVE_TRIAL_GRANT_SOURCE,
        handleChoice: handle === 'leather' ? 'leather' : 'wood',
        attempts: Number.isFinite(st.social.smallGuild.patrolSupply?.attempts) ? st.social.smallGuild.patrolSupply.attempts : 0,
      };
      return { ok: true, idempotent: true, stage: currentStage };
    });
    if (!promoted.ok) return promoted;
    return {
      ...promoted,
      orderId: MAEVE_PATROL_ORDER_ID,
      suppliedCounts: { ...MAEVE_PATROL_SUPPLY_COUNTS },
      suppliedMaterialCost: patrolSupplyMetrics().materialCost,
      ownDraftPreserved: hasOwnForgeDraft(getWorldState()),
      status: getTrialStatus(),
    };
  }

  const otherOrder = getOtherActiveOrder(s0);
  if (otherOrder && !allowWithOtherActiveOrder) {
    return {
      ok: false,
      reason: 'other_active_order',
      activeOrderId: otherOrder.orderId,
      activeOrderTitle: otherOrder.title || otherOrder.orderId,
    };
  }

  const ownDraftExists = hasOwnForgeDraft(s0);
  if (ownDraftExists && draftPolicy !== 'preserve') {
    return {
      ok: false,
      reason: 'has_own_draft',
      ownDraft: {
        phase: s0.forge.draftState?.phase || 'setup',
        slotCount: Array.isArray(s0.forge.draftSlots) ? s0.forge.draftSlots.length : 0,
      },
      canPreserve: true,
    };
  }

  const tx = commitAtomicWorldTx((st) => {
    st.social.smallGuild.smallOrderAccepted = true;
    st.social.smallGuild.patrolSupply = {
      state: 'accepted',
      mode: 'campaign_trial',
      grantSource: MAEVE_TRIAL_GRANT_SOURCE,
      handleChoice: handle === 'leather' ? 'leather' : 'wood',
      attempts: 0,
      craft: null,
      opId: null,
      itemId: null,
      ledgerId: null,
      receiptNo: null,
    };
    return { ok: true };
  });

  if (!tx.ok) {
    return { ...tx, retryable: tx.reason === 'save_failed' };
  }

  return {
    ok: true,
    idempotent: false,
    stage: 'accepted',
    orderId: MAEVE_PATROL_ORDER_ID,
    suppliedCounts: { ...MAEVE_PATROL_SUPPLY_COUNTS },
    suppliedMaterialCost: patrolSupplyMetrics().materialCost,
    ownDraftPreserved: ownDraftExists,
    status: getTrialStatus(),
  };
}

function countsMatchSupplied(counts) {
  if (!counts || typeof counts !== 'object') return false;
  const entries = Object.entries(counts).filter(([, v]) => Number(v) > 0);
  return entries.length === 2 && Number(counts.iron) === 8 && Number(counts.steel) === 2;
}

function buildDiagnostics({ grip, weight, effSteel, formed, handle, verdict, netPaid, woodNet, isExistingItem }) {
  const gaps = [];
  let backToStep = null;
  const setStep = (step) => { if (!backToStep) backToStep = step; };

  if (grip !== 'one') {
    setStep('craft');
    gaps.push({
      field: 'grip',
      actual: grip,
      target: 'one',
      ok: false,
      backToStep: 'craft',
      message: '握法不符：艾琳左手举盾只能用单手剑，请回到剑型选择改回「单手剑」。',
    });
  } else {
    gaps.push({ field: 'grip', actual: 'one', target: 'one', ok: true, backToStep: null, message: '单手剑达标（配盾可单手拔剑）。' });
  }

  if (formed === false) {
    setStep('hammer');
    gaps.push({
      field: 'formed',
      actual: false,
      target: true,
      ok: false,
      backToStep: 'hammer',
      message: '轮廓未成形：请回到锻打步骤敲进白线轮廓（贴合 ≥ 65%）。',
    });
  } else {
    gaps.push({ field: 'formed', actual: true, target: true, ok: true, backToStep: null, message: '剑身成形达标。' });
  }

  if (weight < PATROL_ORDER.minWeight || weight > PATROL_ORDER.maxWeight) {
    setStep(isExistingItem ? 'forge' : 'mix');
    gaps.push({
      field: 'weight',
      actual: weight,
      target: `${PATROL_ORDER.minWeight}–${PATROL_ORDER.maxWeight}`,
      ok: false,
      backToStep: isExistingItem ? 'forge' : 'mix',
      message: weight > PATROL_ORDER.maxWeight
        ? `超重 ${Number((weight - PATROL_ORDER.maxWeight).toFixed(2))}：当前重 ${weight}，超过巡防单上限 ${PATROL_ORDER.maxWeight}，请回到配料减钢换轻铁。`
        : `过轻 ${Number((PATROL_ORDER.minWeight - weight).toFixed(2))}：当前重 ${weight}，低于巡防单下限 ${PATROL_ORDER.minWeight}，请回到配料补重。`,
    });
  } else {
    const inComfort = weight >= EILEEN_COMFORT.comfortMin && weight <= EILEEN_COMFORT.comfortMax;
    gaps.push({
      field: 'weight',
      actual: weight,
      target: `${PATROL_ORDER.minWeight}–${PATROL_ORDER.maxWeight}`,
      ok: true,
      inEileenComfort: inComfort,
      backToStep: null,
      message: inComfort
        ? `重量 ${weight} 达标（验收 9–15，且落在艾琳最趁手区间 11–15）。`
        : `重量 ${weight} 达标（满足验收 9–15，但略轻于艾琳最趁手区间 11–15）。`,
    });
  }

  if (effSteel < PATROL_ORDER.minSteel) {
    setStep(isExistingItem ? 'forge' : 'mix');
    gaps.push({
      field: 'steel',
      actual: effSteel,
      target: `>= ${PATROL_ORDER.minSteel}`,
      ok: false,
      backToStep: isExistingItem ? 'forge' : 'mix',
      message: `精钢不足：当前 ${effSteel} 份，巡防单要求精钢（或钢当量）≥ ${PATROL_ORDER.minSteel}，请回到配料补足精钢。`,
    });
  } else {
    gaps.push({
      field: 'steel',
      actual: effSteel,
      target: `>= ${PATROL_ORDER.minSteel}`,
      ok: true,
      backToStep: null,
      message: `精钢 ${effSteel} 份达标（要求 ≥ ${PATROL_ORDER.minSteel}，合金按现有规则折算）。`,
    });
  }

  const handleIsPreferred = handle === PATROL_ORDER.preferredHandle;
  gaps.push({
    field: 'handle',
    actual: handle,
    target: PATROL_ORDER.preferredHandle,
    ok: true, // handle preference affects tip (+10g), never fails acceptance!
    preferred: handleIsPreferred,
    backToStep: handleIsPreferred ? null : 'fit',
    message: handleIsPreferred
      ? `木柄合意：含哈克偏好小费 +${PATROL_ORDER.tipGold} 金，净工钱 ${netPaid} 金。`
      : `皮柄可验收：无木柄小费，净工钱 ${netPaid} 金（若要 ${woodNet} 金，可在落柄步骤切回「夹木柄」）。`,
  });

  if (!verdict.eligible && !backToStep) {
    backToStep = 'forge';
  }
  return { gaps, backToStep };
}

/**
 * Pure read-only preview & pre-forge diagnostic for Maeve's second-forge trial.
 * - Evaluates EITHER an existing item (`{ itemId }` / `{ item }`) OR a craft plan (`{ counts/slots, profileId/grip, handle, formed }`).
 * - Computes every value via official `computeBilletMetrics`, `evaluateCraftOrder`, `quotePatrolSupplyDelivery`, and `evaluateCharacterComfort` (NEVER hardcodes!).
 * - Flags doomed recipes upfront (`willFailAtSettlement: true`) with exact `gaps` and `backToStep`.
 */
export function previewTrial(candidate = {}, state = getWorldState()) {
  const status = getTrialStatus(state);
  const targetItem = candidate?.item
    || (typeof candidate?.itemId === 'string' && candidate.itemId ? state?.items?.[candidate.itemId] : null);

  // Mode A: Inspecting an existing physical item against the trial
  if (candidate?.itemId || candidate?.item) {
    if (!targetItem) {
      return {
        ok: false,
        eligible: false,
        reason: 'not_found',
        reasonText: '未找到指定物件。',
        willFailAtSettlement: true,
        backToStep: 'forge',
        gaps: [{ field: 'item', actual: candidate?.itemId || null, target: 'bound_trial_sword', ok: false, backToStep: 'forge', message: '未找到该剑，请先用梅芙专料亲手锻造。' }],
      };
    }

    const readyBound = findReadyMaevePatrolSword(state);
    if (status.settled) {
      return {
        ok: false,
        eligible: false,
        reason: 'already_delivered',
        reasonText: '本单已结清交付，不可重复验剑或收款。',
        willFailAtSettlement: true,
        backToStep: null,
        itemId: targetItem.itemId,
        facts: status.facts,
        gaps: [],
      };
    }

    if (readyBound && targetItem.itemId !== readyBound.itemId) {
      return {
        ok: false,
        eligible: false,
        reason: 'maeve_supply_bound',
        reasonText: WORLD_REASON_TEXT.maeve_supply_bound,
        boundItemId: readyBound.itemId,
        itemId: targetItem.itemId,
        grossTotal: 0,
        suppliedDeduction: 0,
        netPaid: 0,
        willFailAtSettlement: true,
        backToStep: 'submit',
        gaps: [{
          field: 'itemId',
          actual: targetItem.itemId,
          target: readyBound.itemId,
          ok: false,
          backToStep: 'submit',
          message: `梅芙客供巡防剑（${readyBound.itemId}）已出炉，本单只认该绑定剑，不可改交旧剑或库存剑。`,
        }],
      };
    }

    if (status.mode === 'campaign_trial' && !isMaevePatrolSword(targetItem)) {
      return {
        ok: false,
        eligible: false,
        reason: 'trial_requires_hand_forged',
        reasonText: WORLD_REASON_TEXT.trial_requires_hand_forged,
        itemId: targetItem.itemId,
        grossTotal: 0,
        suppliedDeduction: 0,
        netPaid: 0,
        willFailAtSettlement: true,
        backToStep: 'forge',
        gaps: [{
          field: 'source',
          actual: targetItem.owner,
          target: 'maeve_hand_forged',
          ok: false,
          backToStep: 'forge',
          message: '梅芙试单要求亲手用客料新造一把单手巡防剑；货架现货、旧剑与换装释放的剑均不可替交。',
        }],
      };
    }

    const evalRes = evaluateCraftOrder(PATROL_ORDER, targetItem);
    const quote = quotePatrolSupplyDelivery(PATROL_ORDER, targetItem, evalRes);
    const woodQuote = quotePatrolSupplyDelivery(
      PATROL_ORDER,
      { ...targetItem, handle: 'wood' },
      evaluateCraftOrder(PATROL_ORDER, { ...targetItem, handle: 'wood' })
    );
    const comfort = evaluateCharacterComfort('eileen', targetItem.weight);
    const effSteel = targetItem.steelEquiv ?? targetItem.pureSteel ?? targetItem.steel ?? 0;
    const { gaps, backToStep } = buildDiagnostics({
      grip: targetItem.grip || 'one',
      weight: targetItem.weight,
      effSteel,
      formed: targetItem.formed !== false,
      handle: targetItem.handle || 'wood',
      verdict: evalRes,
      netPaid: quote.netPaid,
      woodNet: woodQuote.netPaid,
      isExistingItem: true,
    });

    return {
      ok: evalRes.eligible,
      eligible: evalRes.eligible,
      reason: evalRes.reason,
      reasonText: WORLD_REASON_TEXT[evalRes.reason] || evalRes.reason,
      itemId: targetItem.itemId,
      grip: targetItem.grip || 'one',
      weight: targetItem.weight,
      steel: effSteel,
      handle: targetItem.handle || 'wood',
      formed: targetItem.formed !== false,
      baseGold: evalRes.base,
      tipGold: evalRes.tip,
      grossTotal: quote.grossTotal,
      suppliedDeduction: quote.suppliedDeduction,
      netPaid: quote.netPaid,
      eileenComfort: {
        min: EILEEN_COMFORT.comfortMin,
        max: EILEEN_COMFORT.comfortMax,
        ...comfort,
      },
      acceptanceRange: {
        minWeight: PATROL_ORDER.minWeight,
        maxWeight: PATROL_ORDER.maxWeight,
        minSteel: PATROL_ORDER.minSteel,
        grip: PATROL_ORDER.grip,
      },
      willFailAtSettlement: !evalRes.eligible,
      backToStep,
      gaps,
    };
  }

  // Mode B: Pre-forge / Teaching Simulator preview (NEVER consumes or grants metal!)
  const slots = Array.isArray(candidate?.slots) && candidate.slots.length > 0
    ? candidate.slots.slice(0, 10)
    : expandRecipeToSlots(candidate?.counts || MAEVE_PATROL_SUPPLY_COUNTS);
  const metrics = computeBilletMetrics(slots);
  const grip = candidate?.grip
    ? (candidate.grip === 'two' ? 'two' : 'one')
    : (candidate?.profileId === 'armorPiercer' ? 'two' : 'one');
  const profileId = grip === 'two' ? 'armorPiercer' : 'light';
  const handle = candidate?.handle === 'leather' ? 'leather' : 'wood';
  const formed = candidate?.formed !== false;
  const usesSuppliedMetal = countsMatchSupplied(metrics.counts) && !candidate?.selfSupplied;
  const previewOnly = Boolean(candidate?.previewOnly || !usesSuppliedMetal || grip !== 'one');

  const syntheticItem = {
    kind: 'sword',
    grip,
    profileId,
    formed,
    status: 'free',
    weight: metrics.weight,
    steel: metrics.pureSteel,
    pureSteel: metrics.pureSteel,
    steelEquiv: metrics.steelEquiv,
    materialCounts: metrics.counts,
    handle,
    ...(usesSuppliedMetal ? {
      suppliedBy: 'maeve',
      commissionOrderId: MAEVE_PATROL_ORDER_ID,
      suppliedCounts: { ...MAEVE_PATROL_SUPPLY_COUNTS },
    } : {}),
  };

  const evalRes = evaluateCraftOrder(PATROL_ORDER, syntheticItem);
  const quote = quotePatrolSupplyDelivery(PATROL_ORDER, syntheticItem, evalRes);
  const woodEval = evaluateCraftOrder(PATROL_ORDER, { ...syntheticItem, handle: 'wood' });
  const leatherEval = evaluateCraftOrder(PATROL_ORDER, { ...syntheticItem, handle: 'leather' });
  const woodQuote = quotePatrolSupplyDelivery(PATROL_ORDER, { ...syntheticItem, handle: 'wood' }, woodEval);
  const leatherQuote = quotePatrolSupplyDelivery(PATROL_ORDER, { ...syntheticItem, handle: 'leather' }, leatherEval);
  const comfort = evaluateCharacterComfort('eileen', metrics.weight);
  const { gaps, backToStep } = buildDiagnostics({
    grip,
    weight: metrics.weight,
    effSteel: metrics.steelEquiv,
    formed,
    handle,
    verdict: evalRes,
    netPaid: quote.netPaid,
    woodNet: woodQuote.netPaid,
    isExistingItem: false,
  });

  return {
    ok: evalRes.eligible,
    eligible: evalRes.eligible,
    reason: evalRes.reason,
    reasonText: WORLD_REASON_TEXT[evalRes.reason] || evalRes.reason,
    previewOnly,
    usesSuppliedMetal,
    counts: { ...metrics.counts },
    profileId,
    grip,
    weight: metrics.weight,
    steel: metrics.pureSteel,
    steelEquiv: metrics.steelEquiv,
    materialCost: metrics.materialCost,
    handle,
    formed,
    baseGold: evalRes.base,
    tipGold: evalRes.tip,
    grossTotal: quote.grossTotal,
    suppliedDeduction: quote.suppliedDeduction,
    netPaid: quote.netPaid,
    handleQuotes: {
      wood: { grossTotal: woodQuote.grossTotal, suppliedDeduction: woodQuote.suppliedDeduction, netPaid: woodQuote.netPaid },
      leather: { grossTotal: leatherQuote.grossTotal, suppliedDeduction: leatherQuote.suppliedDeduction, netPaid: leatherQuote.netPaid },
    },
    eileenComfort: {
      min: EILEEN_COMFORT.comfortMin,
      max: EILEEN_COMFORT.comfortMax,
      ...comfort,
      differsFromAcceptance: true,
    },
    acceptanceRange: {
      minWeight: PATROL_ORDER.minWeight,
      maxWeight: PATROL_ORDER.maxWeight,
      minSteel: PATROL_ORDER.minSteel,
      grip: PATROL_ORDER.grip,
    },
    willFailAtSettlement: !evalRes.eligible,
    backToStep,
    gaps,
  };
}

/** Updates player's chosen handle (`'wood' | 'leather'`) while trial is accepted or forging. */
export function setTrialHandleChoice(handle) {
  const nextHandle = handle === 'leather' ? 'leather' : 'wood';
  const s = getWorldState();
  const stage = patrolSupplyStage(s);
  if (!isTrialRecord(s.social?.smallGuild?.patrolSupply) || (stage !== 'accepted' && stage !== 'forging')) {
    return { ok: false, reason: 'trial_not_editable', stage };
  }
  return commitAtomicWorldTx((st) => {
    st.social.smallGuild.patrolSupply.handleChoice = nextHandle;
    if (st.social.smallGuild.patrolSupply.craft && typeof st.social.smallGuild.patrolSupply.craft === 'object') {
      st.social.smallGuild.patrolSupply.craft.handle = nextHandle;
    }
    return { ok: true, handle: nextHandle };
  });
}

/** Starts (or idempotently resumes) forging Maeve's supplied single-sword billet for the campaign trial. */
export function startTrialForge({ handle = null } = {}) {
  const s = getWorldState();
  const ps = s.social?.smallGuild?.patrolSupply;
  const stage = patrolSupplyStage(s);
  if (stage === 'delivered') return { ok: false, reason: 'already_delivered' };
  if (stage === 'ready') {
    const it = findReadyMaevePatrolSword(s);
    return { ok: false, reason: 'already_ready', itemId: it?.itemId || null };
  }
  if (!isTrialRecord(ps)) {
    return { ok: false, reason: 'trial_not_accepted' };
  }
  if (stage === 'forging') {
    return { ok: true, idempotent: true, opId: ps.opId, handle: ps.handleChoice || 'wood' };
  }
  if (stage !== 'accepted') {
    return { ok: false, reason: 'trial_not_accepted', stage };
  }
  const chosenHandle = handle ? (handle === 'leather' ? 'leather' : 'wood') : (ps.handleChoice === 'leather' ? 'leather' : 'wood');
  const opId = `maeve-trial-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const tx = commitAtomicWorldTx((st) => {
    st.social.smallGuild.patrolSupply = {
      ...st.social.smallGuild.patrolSupply,
      state: 'forging',
      mode: 'campaign_trial',
      grantSource: MAEVE_TRIAL_GRANT_SOURCE,
      handleChoice: chosenHandle,
      opId,
      craft: null,
    };
    return { ok: true, idempotent: false, opId, handle: chosenHandle };
  });
  return tx;
}

/** Saves mid-forge craft progress atomically (safe on reload / pagehide / blur). */
export function saveTrialCraft(craft) {
  const s = getWorldState();
  if (!isTrialRecord(s.social?.smallGuild?.patrolSupply) || patrolSupplyStage(s) !== 'forging') {
    return false;
  }
  const res = commitAtomicWorldTx((st) => {
    if (st.social.smallGuild.patrolSupply?.state !== 'forging') return { ok: false, reason: 'not_forging' };
    st.social.smallGuild.patrolSupply.craft = craft ? structuredClone(craft) : null;
    if (craft?.handle === 'leather' || craft?.handle === 'wood') {
      st.social.smallGuild.patrolSupply.handleChoice = craft.handle;
    }
    return { ok: true };
  });
  return res.ok === true;
}

/**
 * Abandons the current mid-forge billet and returns to `'accepted'` so the player can cleanly retry
 * with Maeve's original single billet (ZERO metal added to inventory, ZERO gold or item duplication).
 */
export function abandonTrialForge() {
  const s = getWorldState();
  const ps = s.social?.smallGuild?.patrolSupply;
  const stage = patrolSupplyStage(s);
  if (stage === 'ready') return { ok: false, reason: 'already_ready' };
  if (stage === 'delivered') return { ok: false, reason: 'already_delivered' };
  if (!isTrialRecord(ps) || stage !== 'forging') {
    return { ok: false, reason: 'not_forging', stage };
  }
  return commitAtomicWorldTx((st) => {
    const cur = st.social.smallGuild.patrolSupply;
    st.social.smallGuild.patrolSupply = {
      state: 'accepted',
      mode: 'campaign_trial',
      grantSource: MAEVE_TRIAL_GRANT_SOURCE,
      handleChoice: cur.handleChoice === 'leather' ? 'leather' : 'wood',
      attempts: (Number(cur.attempts) || 0) + 1,
      craft: null,
      opId: null,
      itemId: null,
      ledgerId: null,
      receiptNo: null,
    };
    return { ok: true, stage: 'accepted', attempts: st.social.smallGuild.patrolSupply.attempts };
  });
}

/**
 * Commits the completed hand-forged Maeve trial sword atomically (`commitForgedSword` -> `commitAtomicWorldTx`).
 * Rejects wrong grip (`needOneHand`) and unformed blanks (`unformed`) before committing.
 * Idempotent if already `ready` (never creates a duplicate sword!).
 */
export function finishTrialForge(craft) {
  const s = getWorldState();
  const ps = s.social?.smallGuild?.patrolSupply;
  const stage = patrolSupplyStage(s);
  if (stage === 'delivered') return { ok: false, reason: 'already_delivered' };
  if (stage === 'ready') {
    const existing = findReadyMaevePatrolSword(s);
    return existing ? { ok: true, idempotent: true, itemId: existing.itemId, item: existing } : { ok: false, reason: 'not_found' };
  }
  if (!isTrialRecord(ps) || stage !== 'forging') {
    return { ok: false, reason: 'not_forging', stage };
  }
  if (!craft || craft.profileId !== 'light') {
    return { ok: false, reason: 'needOneHand' };
  }
  const metrics = patrolSupplyMetrics();
  const technique = shapeOf(craft, metrics);
  if (!technique?.formed) {
    return { ok: false, reason: 'unformed', fit: technique?.fit ?? 0 };
  }
  const opId = ps.opId || `maeve-trial-${Date.now().toString(36)}`;
  const res = commitForgedSword({
    opId,
    metrics,
    technique,
    profileId: 'light',
    handleChoice: craft.handle === 'leather' ? 'leather' : 'wood',
    look: lookOf(craft),
    history: historyOf(craft),
    commission: patrolSupplySpec(),
  });
  return res.ok ? { ...res, item: getWorldState().items[res.itemId] } : res;
}

/**
 * Atomically submits & settles Maeve's bound trial sword for `order-small-guild-01` (Hark acceptance).
 *
 * SETTLEMENT MOMENT FOR CLAUDE CUTSCENES:
 *   - Gold, ledger, ownership (`sold:hark`), order state (`settled`), and receipt are committed in ONE atomic write.
 *   - `onSettled(facts, result)` fires ONLY AFTER persistence succeeds AND `verifyOrderDelivery(...).verified === true`.
 *   - If persistence fails (`QuotaExceededError` / `ExternalChange`), returns `{ ok: false, reason: 'save_failed', retryable: true }`,
 *     rolls back live state cleanly, and NEVER invokes `onSettled`.
 *   - Double-click / replay / reload after settlement returns `{ ok: false, reason: 'already_delivered', newlySettled: false }`,
 *     NEVER pays twice, and NEVER invokes `onSettled` a second time!
 */
export function submitTrial({ itemId = null, onSettled = null } = {}) {
  const s = getWorldState();
  if (isPatrolOrderSettled(s)) {
    return {
      ok: false,
      reason: 'already_delivered',
      newlySettled: false,
      facts: buildTrialFacts(s),
    };
  }

  const ps = s.social?.smallGuild?.patrolSupply;
  if (!isTrialRecord(ps)) {
    return { ok: false, reason: 'trial_not_accepted', newlySettled: false };
  }

  const bound = findReadyMaevePatrolSword(s);
  if (!bound) {
    if (itemId && s.items?.[itemId]) {
      return { ok: false, reason: 'trial_requires_hand_forged', newlySettled: false };
    }
    return { ok: false, reason: 'trial_not_forged', newlySettled: false };
  }

  if (itemId && itemId !== bound.itemId) {
    return {
      ok: false,
      reason: 'maeve_supply_bound',
      boundItemId: bound.itemId,
      newlySettled: false,
    };
  }

  const evalRes = evaluateCraftOrder(PATROL_ORDER, bound);
  if (!evalRes.eligible) {
    return {
      ok: false,
      reason: evalRes.reason,
      newlySettled: false,
    };
  }

  const res = applyItemDestination(bound.itemId, 'deliver:order', {
    orderId: MAEVE_PATROL_ORDER_ID,
    slipKey: 'smallGuildBatch',
    evalRes,
  });

  if (!res.ok) {
    return {
      ...res,
      newlySettled: false,
      retryable: res.reason === 'save_failed',
    };
  }

  const verified = verifyOrderDelivery(getWorldState(), MAEVE_PATROL_ORDER_ID);
  const facts = buildTrialFacts(getWorldState());
  const payload = {
    ok: true,
    newlySettled: true,
    settledAt: 'atomic_commit',
    verified: verified.verified === true,
    itemId: bound.itemId,
    paidGold: res.paid,
    alreadyPaidGold: res.alreadyPaidGold || 0,
    recoveredFromHalfWrite: Boolean(res.recoveredFromHalfWrite),
    grossTotal: res.grossTotal,
    suppliedDeduction: res.suppliedDeduction,
    receiptNo: res.receiptNo,
    ledgerId: res.ledgerId,
    facts,
  };

  if (verified.verified && typeof onSettled === 'function') {
    onSettled(facts, payload);
  }
  return payload;
}

/**
 * Idempotently records checking the Lamp Guild backroom weapon rack for the verified delivered patrol sword.
 * Never adds gold, metal, or items; safe to repeat or run in either order with `recordTrialEileenCheck`.
 */
export function recordTrialRackCheck() {
  const s = getWorldState();
  const v = verifyOrderDelivery(s, MAEVE_PATROL_ORDER_ID);
  if (!v.verified) return { ok: false, reason: 'not_delivered' };
  const already = s.cityLife.rackCheckedItemId === v.itemId && s.cityLife.rackCheckedReceiptNo === v.receiptNo;
  if (!already) {
    const tx = commitAtomicWorldTx((st) => {
      st.cityLife.rackCheckedItemId = v.itemId;
      st.cityLife.rackCheckedReceiptNo = v.receiptNo;
      return { ok: true };
    });
    if (!tx.ok) return tx;
  }
  const summary = queryCityLifeSummary(getWorldState());
  return {
    ok: true,
    idempotent: already,
    order: summary.eileenSeenMatches ? 'eileen_first_then_rack' : 'rack_first',
    crossVerified: summary.crossVerified,
    eileenSeen: summary.eileenSeenMatches,
    rackChecked: summary.rackCheckedMatches,
    facts: buildTrialFacts(getWorldState()),
  };
}

/**
 * Idempotently records meeting patrolling Eileen carrying the verified delivered patrol sword.
 * Never adds gold, metal, or items; safe to repeat or run in either order with `recordTrialRackCheck`.
 */
export function recordTrialEileenCheck() {
  const s = getWorldState();
  const v = verifyOrderDelivery(s, MAEVE_PATROL_ORDER_ID);
  if (!v.verified) return { ok: false, reason: 'not_delivered' };
  const already = s.cityLife.eileenSwordSeenItemId === v.itemId && s.cityLife.eileenSwordSeenReceiptNo === v.receiptNo;
  if (!already) {
    const tx = commitAtomicWorldTx((st) => {
      st.cityLife.eileenMet = true;
      st.cityLife.eileenSwordSeenItemId = v.itemId;
      st.cityLife.eileenSwordSeenOrderId = v.orderId;
      st.cityLife.eileenSwordSeenLedgerId = v.ledgerId;
      st.cityLife.eileenSwordSeenReceiptNo = v.receiptNo;
      return { ok: true };
    });
    if (!tx.ok) return tx;
  }
  const summary = queryCityLifeSummary(getWorldState());
  return {
    ok: true,
    idempotent: already,
    order: summary.rackCheckedMatches ? 'rack_first_then_eileen' : 'eileen_first',
    crossVerified: summary.crossVerified,
    eileenSeen: summary.eileenSeenMatches,
    rackChecked: summary.rackCheckedMatches,
    facts: buildTrialFacts(getWorldState()),
  };
}
