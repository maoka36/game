// Tasks 6 & 7: Verifiable Condition Evaluators for Borrow, Repair, Specific Sword, and Custody.
// STRICT GUARANTEES:
//   - 100% pure read-only: NEVER mutates `world` or `journal`!
//   - Only allows existing obtainable materials (`PLAYABLE_MATERIAL_IDS` + `scrap`); unknown/Stage 4–6 materials are deferred.
//   - `verifyFirstPatrolSword` validates ALL FIVE anchors: receipt + ledger + item + buyer (`hark` / `sold:hark`) + wielder (`eileen`).
//   - Explicitly rejects: old starter sword, guild consignment, equipped sword, unformed training blank, follow-up/other orders, and bare flags!

import {
  verifyOrderDelivery,
  describePatrolSwordFeel,
} from '../../world/src/city-life-facts.js';
import { PLAYABLE_MATERIAL_IDS, MATERIALS_TABLE } from '../../world/src/forge-data.js';
import { deepFreeze, isPlainObj, nonEmptyStrOrNull } from './utils.js';

export const OBTAINABLE_MATERIAL_IDS = Object.freeze([...PLAYABLE_MATERIAL_IDS, 'scrap']);
export const DEFERRED_UNKNOWN_MATERIAL_IDS = Object.freeze([
  'obsidian',
  'crimsonCrystal',
  'frostIron',
  'starSilver',
  'meteorIron',
  'dragonHeart',
  'starChimeSteel',
  'silverSteel',
  'blackEdgeSteel',
  'frostPatternSteel',
  'starMeteorAlloy',
]);

/**
 * Task 6 (1/4): Verifiable condition for BORROW (`借物`).
 * Guarantees single-copy loan ownership: cannot lend an already-loaned item, cannot return an unloaned item.
 */
export function verifyBorrowCondition(world, journal, { phase = 'settle', objectId, borrowerNpcId, eventId } = {}) {
  const objId = nonEmptyStrOrNull(objectId);
  if (!objId) return deepFreeze({ ok: false, category: 'borrow', reason: 'missing_object_id' });
  const loans = isPlainObj(journal?.loans) ? journal.loans : {};
  const existing = isPlainObj(loans[objId]) ? loans[objId] : null;

  if (phase === 'accept') {
    if (existing && existing.active === true) {
      return deepFreeze({
        ok: false,
        category: 'borrow',
        reason: 'object_already_loaned',
        objectId: objId,
        activeBorrower: existing.borrowerNpcId,
      });
    }
    return deepFreeze({
      ok: true,
      category: 'borrow',
      reason: 'ready_to_lend',
      objectId: objId,
      requiresNewFormalItem: false,
      narrativeFallback: '通过独立 journal.loans 借物条登记，无需新增正式库存道具。',
    });
  }

  // Settle / return check
  if (!existing || existing.active !== true) {
    return deepFreeze({
      ok: false,
      category: 'borrow',
      reason: 'no_active_loan',
      objectId: objId,
    });
  }
  if (borrowerNpcId && existing.borrowerNpcId !== borrowerNpcId) {
    return deepFreeze({
      ok: false,
      category: 'borrow',
      reason: 'borrower_mismatch',
      objectId: objId,
      expectedBorrower: borrowerNpcId,
      actualBorrower: existing.borrowerNpcId,
    });
  }
  if (eventId && existing.eventId && existing.eventId !== eventId) {
    return deepFreeze({
      ok: false,
      category: 'borrow',
      reason: 'loan_event_mismatch',
      objectId: objId,
    });
  }

  return deepFreeze({
    ok: true,
    category: 'borrow',
    reason: 'loan_ready_for_return',
    objectId: objId,
    borrowerNpcId: existing.borrowerNpcId,
    loanedDay: existing.loanedDay,
    requiresNewFormalItem: false,
  });
}

/**
 * Task 6 (2/4): Verifiable condition for CUSTODY (`暂存`).
 * Guarantees unique physical custody holder across days; intact handback to the real owner NPC only.
 */
export function verifyCustodyCondition(world, journal, { phase = 'settle', objectId, ownerNpcId, eventId } = {}) {
  const objId = nonEmptyStrOrNull(objectId);
  if (!objId) return deepFreeze({ ok: false, category: 'custody', reason: 'missing_object_id' });
  const custody = isPlainObj(journal?.custody) ? journal.custody : {};
  const existing = isPlainObj(custody[objId]) ? custody[objId] : null;

  if (phase === 'accept') {
    if (existing && existing.active === true) {
      return deepFreeze({
        ok: false,
        category: 'custody',
        reason: 'object_already_in_custody',
        objectId: objId,
        activeOwner: existing.ownerNpcId,
      });
    }
    return deepFreeze({
      ok: true,
      category: 'custody',
      reason: 'ready_to_store',
      objectId: objId,
      requiresNewFormalItem: false,
      narrativeFallback: '通过独立 journal.custody 暂存台签记录，跨天保留且无需新增正式库存道具。',
    });
  }

  if (!existing || existing.active !== true) {
    return deepFreeze({
      ok: false,
      category: 'custody',
      reason: 'no_active_custody',
      objectId: objId,
    });
  }
  if (existing.intact === false) {
    return deepFreeze({
      ok: false,
      category: 'custody',
      reason: 'custody_object_damaged',
      objectId: objId,
    });
  }
  if (ownerNpcId && existing.ownerNpcId !== ownerNpcId) {
    return deepFreeze({
      ok: false,
      category: 'custody',
      reason: 'custody_owner_mismatch',
      objectId: objId,
      expectedOwner: ownerNpcId,
      actualOwner: existing.ownerNpcId,
    });
  }
  if (eventId && existing.eventId && existing.eventId !== eventId) {
    return deepFreeze({
      ok: false,
      category: 'custody',
      reason: 'custody_event_mismatch',
      objectId: objId,
    });
  }

  return deepFreeze({
    ok: true,
    category: 'custody',
    reason: 'custody_ready_for_handback',
    objectId: objId,
    ownerNpcId: existing.ownerNpcId,
    receivedDay: existing.receivedDay,
    requiresNewFormalItem: false,
  });
}

/**
 * Task 6 (3/4): Verifiable condition for REPAIR (`修补`).
 * - Rejects unknown/unobtainable Stage 4–6 materials (`unobtainable_material_deferred`).
 * - Checks real read-only stock; when short, reports exact shortfall and confirms defer/decline/narrative fallback!
 */
export function verifyRepairCondition(world, journal, shopDay, {
  requiredMaterials = null,
  narrativeOnly = false,
  narrativeFallback = null,
} = {}) {
  if (narrativeOnly === true) {
    return deepFreeze({
      ok: true,
      category: 'repair',
      reason: 'narrative_fallback_ok',
      narrativeOnly: true,
      missing: [],
      canDefer: true,
      canDecline: true,
      narrativeFallback: narrativeFallback || '纯叙事手艺整理，不消耗库存原料。',
    });
  }

  const req = isPlainObj(requiredMaterials) ? requiredMaterials : {};
  const deferredMaterials = [];
  const missing = [];

  for (const [matId, rawQty] of Object.entries(req)) {
    const need = Math.max(0, Math.floor(Number(rawQty) || 0));
    if (need <= 0) continue;
    if (!OBTAINABLE_MATERIAL_IDS.includes(matId)) {
      deferredMaterials.push({
        matId,
        name: MATERIALS_TABLE[matId]?.name || matId,
        reason: 'not_obtainable_in_current_build',
      });
      continue;
    }
    const have = Math.max(0, Number(shopDay?.materials?.total?.[matId]) || 0);
    if (have < need) {
      missing.push({
        matId,
        name: MATERIALS_TABLE[matId]?.name || matId,
        need,
        have,
        lack: need - have,
      });
    }
  }

  if (deferredMaterials.length > 0) {
    return deepFreeze({
      ok: false,
      category: 'repair',
      reason: 'unobtainable_material_deferred',
      deferredMaterials,
      missing,
      canDefer: true,
      canDecline: true,
      narrativeFallback: narrativeFallback || null,
    });
  }

  if (missing.length > 0) {
    return deepFreeze({
      ok: false,
      category: 'repair',
      reason: 'insufficient_materials',
      missing,
      canDefer: true,
      canDecline: true,
      narrativeFallback: narrativeFallback || null,
    });
  }

  return deepFreeze({
    ok: true,
    category: 'repair',
    reason: 'materials_verified',
    narrativeOnly: false,
    missing: [],
    canDefer: true,
    canDecline: true,
    narrativeFallback: narrativeFallback || null,
  });
}

/**
 * Task 6 (4/4) & Task 7: Strict First Patrol Sword Verification (`指定剑`).
 * Validates ALL FIVE anchors:
 *   1. `receipt` (`orderId === 'order-small-guild-01'`)
 *   2. `ledger` (`id === receipt.ledgerId`, `kind === 'order_delivery'`, `refId === 'order-small-guild-01'`)
 *   3. `item` (`kind === 'sword'`, `formed === true`, not training blank)
 *   4. `buyer` (`buyerId === 'hark'`, `item.owner === 'sold:hark'`)
 *   5. `wielder` (`wielderId === 'eileen'`)
 *
 * Explicitly diagnoses & rejects impostors when `candidateItemId` is provided:
 *   - Old starter sword (`old_starter_sword`)
 *   - Guild consigned sword (`consigned_sword`)
 *   - Equipped sword (`equipped_sword`)
 *   - Unformed / training blank (`unformed_training_blank`)
 *   - Follow-up deposit order or other order sword (`followup_order_not_first`)
 *   - Warehouse unsold sword (`warehouse_unsold_sword`)
 *   - Bare boolean flags without proof (`unverified_flag_only`)
 */
export function verifyFirstPatrolSword(world, candidateItemId = null) {
  const w = isPlainObj(world) ? world : {};
  const items = isPlainObj(w.items) ? w.items : {};
  const receipts = Array.isArray(w.receipts) ? w.receipts : [];

  // If a specific candidate sword is presented, inspect impostor classes FIRST for crystal-clear rejection diagnostics!
  const candId = nonEmptyStrOrNull(candidateItemId);
  if (candId) {
    const cand = isPlainObj(items[candId]) ? items[candId] : null;
    if (!cand) {
      return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'item_not_found', candidateItemId: candId });
    }
    if (cand.kind !== 'sword') {
      return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'wrong_kind', candidateItemId: candId });
    }
    if (candId === 'sw-starter-01' || cand.creatorName === '旧铺前任') {
      return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'old_starter_sword', candidateItemId: candId });
    }
    if (cand.formed !== true || cand.isTrainingBlank === true) {
      return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'unformed_training_blank', candidateItemId: candId });
    }
    if (cand.owner === 'consigned:guild') {
      return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'consigned_sword', candidateItemId: candId });
    }
    if (typeof cand.owner === 'string' && cand.owner.startsWith('equipped:')) {
      return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'equipped_sword', candidateItemId: candId, owner: cand.owner });
    }
    if (cand.owner === 'warehouse' || cand.owner === 'bag' || cand.owner === 'safe') {
      return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'warehouse_unsold_sword', candidateItemId: candId });
    }
    const candReceipts = receipts.filter((r) => isPlainObj(r) && r.itemId === candId);
    const nonFirstReceipt = candReceipts.find((r) => r.orderId && r.orderId !== 'order-small-guild-01');
    if (nonFirstReceipt && !candReceipts.some((r) => r.orderId === 'order-small-guild-01')) {
      return deepFreeze({
        ok: false,
        verified: false,
        category: 'specific_sword',
        reason: 'followup_order_not_first',
        candidateItemId: candId,
        actualOrderId: nonFirstReceipt.orderId,
      });
    }
  }

  // Anchor strictly on upstream `verifyOrderDelivery(world, 'order-small-guild-01')`
  const fact = verifyOrderDelivery(w, 'order-small-guild-01');
  if (!fact.verified) {
    return deepFreeze({
      ok: false,
      verified: false,
      category: 'specific_sword',
      reason: fact.reason || 'not_delivered',
      candidateItemId: candId,
      upstreamStatus: fact.status,
    });
  }

  // Extra strict checks on candidate match, old-sword guard, buyer, and wielder
  if (candId && fact.itemId !== candId) {
    return deepFreeze({
      ok: false,
      verified: false,
      category: 'specific_sword',
      reason: 'candidate_not_first_patrol_sword',
      candidateItemId: candId,
      verifiedFirstItemId: fact.itemId,
    });
  }

  const item = items[fact.itemId];
  if (!item || fact.itemId === 'sw-starter-01' || item.creatorName === '旧铺前任') {
    return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'old_starter_sword', itemId: fact.itemId });
  }
  if (item.isTrainingBlank === true || item.formed !== true) {
    return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'unformed_training_blank', itemId: fact.itemId });
  }
  if (fact.buyerId !== 'hark' || fact.owner !== 'sold:hark') {
    return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'buyer_mismatch', itemId: fact.itemId });
  }
  if (fact.wielderId !== 'eileen') {
    return deepFreeze({ ok: false, verified: false, category: 'specific_sword', reason: 'wielder_mismatch', itemId: fact.itemId });
  }

  return deepFreeze({
    ok: true,
    verified: true,
    category: 'specific_sword',
    reason: 'ok',
    orderId: fact.orderId,
    itemId: fact.itemId,
    itemName: fact.itemName,
    makerMark: fact.makerMark,
    ledgerId: fact.ledgerId,
    receiptNo: fact.receiptNo,
    buyerId: fact.buyerId,
    buyerName: fact.buyerName,
    wielderId: fact.wielderId,
    wielderName: fact.wielderName,
    owner: fact.owner,
    weight: fact.weight,
    handle: fact.handle,
    feel: describePatrolSwordFeel(fact),
  });
}
