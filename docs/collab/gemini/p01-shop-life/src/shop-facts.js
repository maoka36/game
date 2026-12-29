// Task 1: Pure Read-Only Shop-Day State Derivation (`getShopDay(world, journal)`).
// STRICT GUARANTEES:
//   - 100% pure read-only: NEVER mutates `world` or `journal`!
//   - Reuses upstream `city-life-facts.js` (`verifyOrderDelivery`, `querySmallGuildFollowUpFacts`, `queryGuildRoomDisplays`)
//     and `inventory.js` (`ALL_TRACKED_MAT_IDS`, `getWarehouseMatCount`, `getBagMatCount`, `getTotalAvailableMat`).
//   - REFUSES to fabricate real achievements from bare boolean flags without real receipt + item + ledger proof!
//   - Completely immune to wall-clock / system-time tampering (never inspects Date.now()).

import {
  verifyOrderDelivery,
  querySmallGuildFollowUpFacts,
  queryGuildRoomDisplays,
} from '../../world/src/city-life-facts.js';
import {
  ALL_TRACKED_MAT_IDS,
  getWarehouseMatCount,
  getBagMatCount,
  getTotalAvailableMat,
} from '../../world/src/inventory.js';
import { ORDER_SLIPS } from '../../world/src/forge-data.js';
import { deepFreeze, finiteOrNull, isPlainObj, nonEmptyStrOrNull } from './utils.js';
import { createShopJournal } from './journal.js';

export const SHOP_DAY_QUERY_SCHEMA = 'p01-shop-day-query-v1';

const ALL_ORDER_IDS = Object.values(ORDER_SLIPS).map((s) => s.orderId);

function verifyLedgerMilestone(world, predicate, flagSet, flagTag) {
  const ledger = Array.isArray(world?.ledger) ? world.ledger : [];
  const entry = ledger.find((e) => isPlainObj(e) && predicate(e)) || null;
  if (entry) {
    return {
      verified: true,
      ledgerId: nonEmptyStrOrNull(entry.id),
      delta: finiteOrNull(entry.delta) ?? 0,
      refId: nonEmptyStrOrNull(entry.refId),
      flagOnly: false,
      flagTag: null,
    };
  }
  return {
    verified: false,
    ledgerId: null,
    delta: 0,
    refId: null,
    flagOnly: Boolean(flagSet),
    flagTag: flagSet ? flagTag : null,
  };
}

function summarizeSwords(world) {
  const items = isPlainObj(world?.items) ? world.items : {};
  const buckets = {
    warehouse: [],
    equippedSmith: [],
    equippedBran: [],
    consigned: [],
    sold: [],
    unformed: [],
    other: [],
  };

  for (const [id, raw] of Object.entries(items)) {
    if (!isPlainObj(raw) || raw.kind !== 'sword') continue;
    const itemId = nonEmptyStrOrNull(raw.itemId) || id;
    const owner = typeof raw.owner === 'string' ? raw.owner : 'unknown';
    const summary = {
      itemId,
      label: nonEmptyStrOrNull(raw.customName) || nonEmptyStrOrNull(raw.label) || itemId,
      makerMark: nonEmptyStrOrNull(raw.makerMark),
      creatorName: nonEmptyStrOrNull(raw.creatorName),
      owner,
      formed: raw.formed === true,
      weight: finiteOrNull(raw.weight),
      handle: nonEmptyStrOrNull(raw.handle),
      grade: finiteOrNull(raw.grade),
      isStarterOld: itemId === 'sw-starter-01' || raw.creatorName === '旧铺前任',
      isTrainingBlank: raw.formed !== true || raw.isTrainingBlank === true,
    };

    if (summary.formed !== true) buckets.unformed.push(summary);
    else if (owner === 'warehouse') buckets.warehouse.push(summary);
    else if (owner === 'equipped:smith') buckets.equippedSmith.push(summary);
    else if (owner === 'equipped:bran') buckets.equippedBran.push(summary);
    else if (owner === 'consigned:guild') buckets.consigned.push(summary);
    else if (owner.startsWith('sold:')) buckets.sold.push(summary);
    else buckets.other.push(summary);
  }

  return buckets;
}

function summarizeMaterials(world) {
  const total = {};
  const warehouse = {};
  const bag = {};
  const explicitWh = isPlainObj(world?.warehouseMaterials);
  const explicitBag = isPlainObj(world?.bag);
  for (const matId of ALL_TRACKED_MAT_IDS) {
    const wh = getWarehouseMatCount(world, matId);
    const bg = getBagMatCount(world, matId);
    const sum = explicitWh || explicitBag
      ? getTotalAvailableMat(world, matId)
      : Math.max(0, Math.floor(finiteOrNull(world?.materials?.[matId]) ?? 0));
    warehouse[matId] = explicitWh ? wh : sum;
    bag[matId] = explicitBag ? bg : 0;
    total[matId] = sum;
  }
  return { total, warehouse, bag };
}

function checkCashConservation(world) {
  const initialGold = finiteOrNull(world?.initialGold);
  const gold = finiteOrNull(world?.gold);
  const ledger = Array.isArray(world?.ledger) ? world.ledger : [];
  if (initialGold === null || gold === null) {
    return { ok: false, gold: gold ?? 0, initialGold: initialGold ?? 0, ledgerSum: 0, ledgerCount: ledger.length };
  }
  const ledgerSum = ledger.reduce((acc, e) => acc + (isPlainObj(e) && finiteOrNull(e.delta) !== null ? e.delta : 0), initialGold);
  return {
    ok: Math.abs(ledgerSum - gold) < 1e-6 && gold >= 0,
    gold,
    initialGold,
    ledgerSum,
    ledgerCount: ledger.length,
  };
}

/**
 * Task 1: Pure read-only derivation of Seven-Shop business state from real world proofs + standalone journal.
 * Refuses to invent achievements from unverified boolean flags!
 */
export function getShopDay(world, journal) {
  const w = isPlainObj(world) ? world : {};
  const j = isPlainObj(journal) ? journal : createShopJournal();

  const unverifiedFlags = [];

  // 1) Verify every real craft order strictly through `city-life-facts.js`
  const verifiedOrders = {};
  for (const orderId of ALL_ORDER_IDS) {
    const res = verifyOrderDelivery(w, orderId);
    verifiedOrders[orderId] = res;
    if (res.status === 'unverified_flag_only') {
      unverifiedFlags.push(`${orderId}:flag_without_proof`);
    } else if (res.status === 'conflict' || res.status === 'broken_link') {
      unverifiedFlags.push(`${orderId}:${res.reason}`);
    }
  }

  const firstPatrol = verifiedOrders['order-small-guild-01'];
  const followupDepositOrder = verifiedOrders['order-small-guild-deposit-01'];
  const bigGuildCoopOrder = verifiedOrders['order-big-guild-coop-01'];
  const whiteFeatherOrder = verifiedOrders['order-white-feather-01'];

  if (w.chapter1?.smallGuildDoorSignChanged === true && !firstPatrol.verified) {
    if (!unverifiedFlags.includes('order-small-guild-01:flag_without_proof')) {
      unverifiedFlags.push('smallGuildDoorSignChanged_without_proof');
    }
  }
  if (w.lea?.deliveredItemId && !whiteFeatherOrder.verified) {
    unverifiedFlags.push('lea_deliveredItemId_without_proof');
  }

  // 2) Verify ledger-backed world milestones (NEVER trust bare booleans!)
  const branRepair = verifyLedgerMilestone(
    w,
    (e) => e.kind === 'bran_repair' || e.refId === 'bran-repair-once',
    w.bran?.repaired === true || w.bran?.repairFeePaid === true,
    'bran_repaired_without_ledger'
  );
  if (branRepair.flagOnly) unverifiedFlags.push(branRepair.flagTag);

  const westBridgeCleared = verifyLedgerMilestone(
    w,
    (e) => e.kind === 'west_bridge_clear' || (typeof e.refId === 'string' && e.refId.startsWith('west-bridge-trip-')),
    w.westCart?.cleared === true,
    'west_bridge_cleared_without_ledger'
  );
  if (westBridgeCleared.flagOnly) unverifiedFlags.push(westBridgeCleared.flagTag);

  const miraWindmillFixed = verifyLedgerMilestone(
    w,
    (e) => e.kind === 'mira_windmill',
    w.village?.windmillFixed === true || w.village?.miraSigned === true,
    'mira_windmill_without_ledger'
  );
  if (miraWindmillFixed.flagOnly) unverifiedFlags.push(miraWindmillFixed.flagTag);

  // 3) Follow-up facts & room displays (strictly read-only upstream queries)
  const followUp = querySmallGuildFollowUpFacts(w);
  const rooms = queryGuildRoomDisplays(w);
  const registerPoint = rooms.byKey['royal-hall/register'];
  const rackPoint = rooms.byKey['lamp-backroom/rack'];

  const rawDepActive = isPlainObj(w.social?.smallGuild?.depositActive) ? w.social.smallGuild.depositActive : null;
  if (rawDepActive?.status === 'held' && followUp.depositOrder.status !== 'held') {
    unverifiedFlags.push('deposit_held_without_ledger');
  }

  const cl = isPlainObj(w.cityLife) ? w.cityLife : {};
  const eileenSeenMatches = Boolean(firstPatrol.verified && cl.eileenSwordSeenItemId === firstPatrol.itemId);
  const rackCheckedMatches = Boolean(firstPatrol.verified && cl.rackCheckedItemId === firstPatrol.itemId);
  if (cl.eileenSwordSeenItemId && !eileenSeenMatches) {
    unverifiedFlags.push('eileen_seen_unverified_or_mismatched');
  }
  if (cl.rackCheckedItemId && !rackCheckedMatches) {
    unverifiedFlags.push('rack_checked_unverified_or_mismatched');
  }

  // 4) Real holdings (cash, materials, swords, deposit)
  const cash = checkCashConservation(w);
  const materials = summarizeMaterials(w);
  const swords = summarizeSwords(w);
  const heldDeposit = {
    active: followUp.depositOrder.status === 'held',
    status: followUp.depositOrder.status,
    orderId: followUp.depositOrder.orderId,
    amount: followUp.depositOrder.status === 'held' ? followUp.depositOrder.amount : 0,
    ledgerId: followUp.depositOrder.depositLedgerId,
    refundLedgerId: followUp.depositOrder.refundLedgerId,
  };

  // 5) Forge history & work-in-progress
  const forge = isPlainObj(w.forge) ? w.forge : {};
  const nb = isPlainObj(w.notebook) ? w.notebook : {};
  const draftSlots = Array.isArray(forge.draftSlots) ? forge.draftSlots.filter((s) => typeof s === 'string') : [];
  const hasDraftState = isPlainObj(forge.draftState);
  const activeOrderSlip = isPlainObj(forge.activeOrderSlip)
    ? {
      orderId: nonEmptyStrOrNull(forge.activeOrderSlip.orderId),
      slipKey: nonEmptyStrOrNull(forge.activeOrderSlip.slipKey),
      title: nonEmptyStrOrNull(forge.activeOrderSlip.title),
    }
    : null;

  const forgedItemsCount = Object.keys(isPlainObj(w.items) ? w.items : {}).filter((id) => id.startsWith('sw-forged-')).length;
  const rawForgeCount = Math.max(0, Math.floor(finiteOrNull(forge.forgeCount) ?? 0));
  if (rawForgeCount > 0 && forgedItemsCount === 0 && !firstPatrol.verified && !whiteFeatherOrder.verified) {
    unverifiedFlags.push('forgeCount_without_forged_item');
  }
  const verifiedForgeCount = forgedItemsCount > 0 ? Math.max(forgedItemsCount, rawForgeCount) : 0;

  const forgeHistory = {
    forgeCount: verifiedForgeCount,
    forgedItemsPresent: forgedItemsCount,
    firstIronDone: Boolean(forge.firstIronDone && verifiedForgeCount > 0),
    hasUnfinishedDraft: draftSlots.length > 0 || hasDraftState,
    draftSlotsCount: draftSlots.length,
    draftPhase: hasDraftState ? nonEmptyStrOrNull(forge.draftState.phase) : null,
    activeOrderSlip,
    lastForgeItemId: nonEmptyStrOrNull(forge.lastForgeSnapshot?.itemId),
    discoveredPatternIds: Array.isArray(forge.discoveredPatterns)
      ? forge.discoveredPatterns.map((p) => nonEmptyStrOrNull(p?.patternId)).filter(Boolean)
      : [],
    knownRecipes: Array.isArray(nb.known) ? nb.known.filter((x) => typeof x === 'string') : [],
    notebookMemoryCount: Array.isArray(nb.memories) ? nb.memories.length : 0,
    notebookContributionCount: Array.isArray(nb.contributions) ? nb.contributions.length : 0,
  };

  // 6) Seen characters grounded strictly on real interaction records
  const c1 = isPlainObj(w.chapter1) ? w.chapter1 : {};
  const visitedNpcs = isPlainObj(j.visitedNpcs) ? j.visitedNpcs : {};
  const seenCharacters = {
    greven: {
      met: Boolean(c1.grevenAsked === true && (c1.grevenResponse === 'polite_wait' || c1.grevenResponse === 'firm_self')),
      pencilled: registerPoint.state === 'pencilled',
      veteranSkipped: registerPoint.veteranSkipped,
      responseKind: registerPoint.responseKind,
    },
    nora: {
      met: Boolean(w.guild?.noraMet || w.smith?.licensed || c1.noraDrawnMap || c1.noraDeclined || visitedNpcs.nora),
      drewMap: c1.noraDrawnMap === true,
      declinedMap: c1.noraDeclined === true,
    },
    maeve: {
      met: Boolean(c1.maeveMet === true || firstPatrol.verified || Boolean(visitedNpcs.maeve)),
      decision: nonEmptyStrOrNull(c1.maeveDecision),
      rackState: rackPoint.state,
    },
    bran: {
      met: Boolean(branRepair.verified || (w.bran?.state && w.bran.state !== 'inShop') || Boolean(visitedNpcs.bran) || w.smith?.licensed),
      repairedVerified: branRepair.verified,
      assignedWeaponId: nonEmptyStrOrNull(w.bran?.assignedWeaponId),
    },
    eileen: {
      met: Boolean(cl.eileenMet === true || eileenSeenMatches || Boolean(visitedNpcs.eileen)),
      holdsVerifiedFirstSword: firstPatrol.verified,
      swordSeenInPatrol: eileenSeenMatches,
    },
    lea: {
      met: Boolean(w.lea?.orderAccepted || whiteFeatherOrder.verified || w.smith?.licensed),
      orderDelivered: whiteFeatherOrder.verified,
    },
    baker: {
      met: Boolean(visitedNpcs.baker || firstPatrol.verified),
      visitedInJournal: Boolean(visitedNpcs.baker),
    },
    barkeep: {
      met: Boolean(visitedNpcs.barkeep),
      visitedInJournal: Boolean(visitedNpcs.barkeep),
    },
  };

  // 7) Journal business state & cross-day carry-overs
  const dayNumber = Number.isInteger(j.dayNumber) && j.dayNumber >= 1 ? j.dayNumber : 1;
  const phase = ['opening', 'open', 'closed'].includes(j.phase) ? j.phase : 'opening';
  const quietConsumed = Array.isArray(j.quietMorningConsumedDays) && j.quietMorningConsumedDays.includes(dayNumber);
  const eventsMap = isPlainObj(j.events) ? j.events : {};
  const pendingCommitments = Object.values(eventsMap)
    .filter((ev) => isPlainObj(ev) && (ev.status === 'accepted' || ev.status === 'deferred'))
    .map((ev) => ({
      eventId: ev.eventId,
      status: ev.status,
      choiceId: nonEmptyStrOrNull(ev.choiceId),
      acceptedDay: finiteOrNull(ev.acceptedDay),
      deferredDay: finiteOrNull(ev.deferredDay),
      carryOver: true,
    }));

  const activeCustody = Object.values(isPlainObj(j.custody) ? j.custody : {})
    .filter((c) => isPlainObj(c) && c.active === true)
    .map((c) => ({
      objectId: c.objectId,
      objectName: c.objectName,
      ownerNpcId: c.ownerNpcId,
      eventId: c.eventId,
      receivedDay: c.receivedDay,
    }));

  const activeLoans = Object.values(isPlainObj(j.loans) ? j.loans : {})
    .filter((l) => isPlainObj(l) && l.active === true)
    .map((l) => ({
      objectId: l.objectId,
      objectName: l.objectName,
      borrowerNpcId: l.borrowerNpcId,
      eventId: l.eventId,
      loanedDay: l.loanedDay,
    }));

  const journalNotes = Array.isArray(j.notes) ? j.notes : [];

  const carryOver = {
    heldDeposit,
    unfinishedDraft: {
      hasDraft: forgeHistory.hasUnfinishedDraft,
      draftSlotsCount: forgeHistory.draftSlotsCount,
      draftPhase: forgeHistory.draftPhase,
      activeOrderSlip,
    },
    notebook: {
      worldKnownCount: forgeHistory.knownRecipes.length,
      worldMemoryCount: forgeHistory.notebookMemoryCount,
      worldContributionCount: forgeHistory.notebookContributionCount,
      journalNoteCount: journalNotes.length,
    },
    pendingCommitments,
    activeCustody,
    activeLoans,
    hasAnyCarryOver: Boolean(
      heldDeposit.active
      || forgeHistory.hasUnfinishedDraft
      || activeOrderSlip
      || pendingCommitments.length > 0
      || activeCustody.length > 0
      || activeLoans.length > 0
      || journalNotes.length > 0
      || forgeHistory.notebookMemoryCount > 0
    ),
  };

  // 8) High-level milestones & day posture
  const isQuietMorning = Boolean(
    dayNumber >= 2
    && !quietConsumed
    && (phase === 'opening' || phase === 'open')
    && !activeOrderSlip
  );

  const milestones = {
    licensed: Boolean(w.smith?.licensed),
    hasFirstWork: Boolean(branRepair.verified || verifiedForgeCount > 0 || firstPatrol.verified),
    firstPatrolVerified: firstPatrol.verified,
    patrolBeforeGreven: Boolean(firstPatrol.verified && !seenCharacters.greven.pencilled),
    followupDepositHeld: heldDeposit.active,
    followupDepositRefunded: followUp.depositOrder.status === 'refunded',
    followupDepositSettled: followupDepositOrder.verified,
    bigGuildInvited: followUp.bigGuildCoop.status !== 'locked',
    bigGuildDeclined: followUp.bigGuildCoop.status === 'declined',
    bigGuildSettled: bigGuildCoopOrder.verified,
    whiteFeatherDelivered: whiteFeatherOrder.verified,
    crossVerifiedPatrol: Boolean(firstPatrol.verified && eileenSeenMatches && rackCheckedMatches),
  };

  const activeTaskCount = pendingCommitments.length + (activeOrderSlip ? 1 : 0);

  return deepFreeze({
    schemaVersion: SHOP_DAY_QUERY_SCHEMA,
    dayNumber,
    phase,
    canOpenDay: phase === 'opening' || phase === 'closed',
    canCloseDay: phase === 'open',
    forceCloseDay1: false,
    openWithoutTasksAllowed: true,
    clockTamperImmune: true,
    isQuietMorning,
    activeTaskCount,
    operatingWithoutTasks: phase === 'open' && activeTaskCount === 0,
    smithName: nonEmptyStrOrNull(w.smith?.name) || '掌柜',
    makerMark: nonEmptyStrOrNull(w.smith?.makerMark) || '燕羽炉印',
    cash,
    materials,
    swords,
    heldDeposit,
    verifiedOrders,
    ledgerMilestones: {
      branRepair,
      westBridgeCleared,
      miraWindmillFixed,
    },
    roomDisplays: {
      registerState: registerPoint.state,
      rackState: rackPoint.state,
      rackItemId: rackPoint.itemId,
      rackReceiptNo: rackPoint.receiptNo,
      rackLedgerId: rackPoint.ledgerId,
      eileenSeenMatches,
      rackCheckedMatches,
      crossVerified: milestones.crossVerifiedPatrol,
    },
    forgeHistory,
    seenCharacters,
    carryOver,
    milestones,
    unverifiedFlags,
    hasUnverifiedFlags: unverifiedFlags.length > 0,
  });
}
