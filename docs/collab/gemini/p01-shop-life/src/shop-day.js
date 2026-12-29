// Tasks 2 & 3: Pure, Serializable Shop-Day Lifecycle Engine (`startDay`, `offerJobs`, `accept`, `defer`, `decline`, `settle`, `closeDay`).
// STRICT INVARIANTS:
//   - 100% pure functions: NEVER mutates `world` or input `journal`!
//   - NEVER directly adds/deducts `world.gold`, `world.materials`, `world.items`, `world.ledger`, or `world.receipts`!
//   - Emits serializable `intents` for Codex's upstream integration layer to execute explicitly.
//   - Day advances ONLY on player-initiated `closeDay()`; Day 1 NEVER forces closing.
//   - Cross-day preservation of held deposits, unfinished forge drafts, notebook records, pending commitments, custody, and loans.
//   - Completely immune to reload, tab backgrounding, and system clock changes (wall-clock timestamps NEVER drive progression or rewards).

import {
  appendBounded,
  appendUniqueBounded,
  ensureJournalStructure,
  JOURNAL_LIMITS,
  pushJournalLog,
} from './journal.js';
import { getShopDay } from './shop-facts.js';
import { getEventById, getEventsCatalog } from './events-catalog.js';
import { deepClone, hashSeed, isPlainObj, nonEmptyStrOrNull, pickDeterministic } from './utils.js';

export const SHOP_DAY_ENGINE_VERSION = 'p01-shop-day-engine-v1';

function hasOp(journal, opId) {
  return Boolean(opId && Array.isArray(journal.committedOps) && journal.committedOps.includes(opId));
}

function recordOp(journal, opId) {
  if (!opId) return;
  journal.committedOps = appendUniqueBounded(journal.committedOps, opId, JOURNAL_LIMITS.MAX_COMMITTED_OPS);
}

function checkMaterialsReadOnly(shopDay, reqMap) {
  if (!isPlainObj(reqMap)) return { ok: true, missing: [] };
  const missing = [];
  for (const [matId, needRaw] of Object.entries(reqMap)) {
    const need = Math.max(0, Math.floor(Number(needRaw) || 0));
    if (need <= 0) continue;
    const have = Math.max(0, Number(shopDay.materials?.total?.[matId]) || 0);
    if (have < need) {
      missing.push({ matId, need, have, lack: need - have });
    }
  }
  return { ok: missing.length === 0, missing };
}

function reconcileDepositMirrorMut(journal, shopDay) {
  const dep = shopDay.heldDeposit;
  const prev = journal.depositMirror || { status: 'none', ledgerId: null, refundLedgerId: null, amount: 0, lastSeenDay: 1 };
  let nextStatus = 'none';
  if (dep.status === 'held') nextStatus = 'held';
  else if (dep.status === 'refunded') nextStatus = 'refunded';
  else if (dep.status === 'settled') nextStatus = 'settled';

  const changed = (
    prev.status !== nextStatus
    || prev.ledgerId !== dep.ledgerId
    || prev.refundLedgerId !== dep.refundLedgerId
  );

  journal.depositMirror = {
    status: nextStatus,
    ledgerId: dep.ledgerId || null,
    refundLedgerId: dep.refundLedgerId || null,
    amount: nextStatus === 'held' ? dep.amount : 0,
    lastSeenDay: journal.dayNumber,
  };

  if (changed && nextStatus === 'refunded') {
    pushJournalLog(journal, {
      action: 'reconcile_deposit_refund',
      refundLedgerId: dep.refundLedgerId,
      prevLedgerId: prev.ledgerId,
    });
  }
}

/**
 * Pure Task 2: Open current shop day.
 * - Idempotent if current day is already open (page reload / re-calling startDay yields ZERO extra intents or rerolls!).
 * - Ignores any wall-clock / system-time input completely.
 * - Preserves cross-day deposit mirror, unfinished drafts, pending commitments, custody, and loans.
 */
export function startDay(world, journal, opts = {}) {
  const j = ensureJournalStructure(journal);
  const opId = nonEmptyStrOrNull(opts.opId);
  const preDay = getShopDay(world, j);

  if (hasOp(j, opId)) {
    return { ok: true, reason: 'duplicate_op', journal: j, intents: [], shopDay: preDay };
  }
  if (j.phase === 'open') {
    reconcileDepositMirrorMut(j, preDay);
    return {
      ok: true,
      reason: 'already_open',
      journal: j,
      intents: [],
      shopDay: getShopDay(world, j),
    };
  }

  j.phase = 'open';
  reconcileDepositMirrorMut(j, preDay);
  recordOp(j, opId);

  const postDay = getShopDay(world, j);
  pushJournalLog(j, {
    action: 'start_day',
    dayNumber: j.dayNumber,
    quietMorning: postDay.isQuietMorning,
    carryOverCount: postDay.carryOver.pendingCommitments.length
      + postDay.carryOver.activeCustody.length
      + postDay.carryOver.activeLoans.length
      + (postDay.carryOver.heldDeposit.active ? 1 : 0)
      + (postDay.carryOver.unfinishedDraft.hasDraft ? 1 : 0),
  });

  const intents = [
    {
      kind: 'shop_day_opened',
      dayNumber: j.dayNumber,
      isQuietMorning: postDay.isQuietMorning,
      carryOverSummary: deepClone(postDay.carryOver),
    },
  ];

  return {
    ok: true,
    reason: 'opened',
    journal: j,
    intents,
    shopDay: postDay,
  };
}

/**
 * Pure Task 2: Deterministically offer eligible daily events for the open day.
 * - Fixed-seed deterministic by `(journal.seed, journal.dayNumber)`.
 * - Calling again on the same day returns the EXACT SAME offer list (refreshing never rerolls!).
 * - Always carries forward active accepted/deferred commitments from earlier days.
 */
export function offerJobs(world, journal, opts = {}) {
  const j = ensureJournalStructure(journal);
  if (j.phase !== 'open') {
    return { ok: false, reason: 'shop_not_open', journal: j, offers: [], intents: [] };
  }

  const catalog = getEventsCatalog(opts.catalog);
  const shopDay = getShopDay(world, j);
  const maxOffers = Number.isInteger(opts.maxOffers) && opts.maxOffers >= 1 ? opts.maxOffers : 3;

  const carriedIds = Object.values(j.events)
    .filter((ev) => isPlainObj(ev) && (ev.status === 'accepted' || ev.status === 'deferred'))
    .map((ev) => ev.eventId)
    .filter((id) => Boolean(getEventById(id, catalog)));

  let eventIds;
  if (j.dailyOffers.dayNumber === j.dayNumber && j.dailyOffers.eventIds.length > 0) {
    eventIds = [...new Set([...carriedIds, ...j.dailyOffers.eventIds])];
  } else {
    const eligibleFresh = catalog.filter((ev) => {
      if (carriedIds.includes(ev.eventId)) return false;
      if ((ev.minDay || 1) > j.dayNumber) return false;
      const prev = j.events[ev.eventId];
      if (prev && prev.status === 'settled' && ev.repeatable !== true) return false;
      if (prev && prev.status === 'declined' && prev.declinedDay === j.dayNumber) return false;
      if (typeof ev.isEligible === 'function' && !ev.isEligible(world, j, shopDay)) return false;
      return true;
    });

    const picked = [];
    const quietCandidate = shopDay.isQuietMorning
      ? eligibleFresh.find((ev) => ev.isQuietMorning === true)
      : null;
    if (quietCandidate) picked.push(quietCandidate);

    const remainingPool = eligibleFresh.filter((ev) => !picked.includes(ev));
    const slotsLeft = Math.max(0, maxOffers - picked.length);
    const seed = hashSeed('p01-offer', j.seed, j.dayNumber);
    picked.push(...pickDeterministic(remainingPool, seed, slotsLeft));

    eventIds = [...new Set([...carriedIds, ...picked.map((e) => e.eventId)])];
    j.dailyOffers = {
      dayNumber: j.dayNumber,
      eventIds,
    };
    pushJournalLog(j, { action: 'offer_jobs', eventIds: [...eventIds] });
  }

  const offers = eventIds
    .map((id) => getEventById(id, catalog))
    .filter(Boolean)
    .map((ev) => {
      const stateRec = j.events[ev.eventId] || null;
      const matCheck = ev.materialCost ? checkMaterialsReadOnly(shopDay, ev.materialCost) : { ok: true, missing: [] };
      const verification = typeof ev.verifyCondition === 'function'
        ? ev.verifyCondition(world, j, shopDay, {})
        : { ok: true, reason: 'ok' };
      return {
        eventId: ev.eventId,
        npcId: ev.npcId,
        npcName: ev.npcName,
        title: ev.title,
        category: ev.category,
        requiresForging: Boolean(ev.requiresForging),
        isQuietMorning: Boolean(ev.isQuietMorning),
        concreteObject: deepClone(ev.concreteObject),
        motivation: ev.motivation,
        aftermath: ev.aftermath,
        narrativeFallback: ev.narrativeFallback || null,
        status: stateRec?.status || 'offered',
        carriedOver: Boolean(stateRec && (stateRec.status === 'accepted' || stateRec.status === 'deferred')
          && ((stateRec.acceptedDay && stateRec.acceptedDay < j.dayNumber)
            || (stateRec.deferredDay && stateRec.deferredDay < j.dayNumber))),
        materialAvailability: matCheck,
        conditionPreview: deepClone(verification),
        choices: deepClone(ev.choices || []),
        dialogue: deepClone(ev.dialogue || {}),
      };
    });

  return {
    ok: true,
    reason: 'offered',
    journal: j,
    offers,
    intents: [],
  };
}

/**
 * Pure Task 2: Accept an offered/deferred event with a concrete choiceId.
 * - Never mutates `world`! Emits serializable `intents` only.
 * - Enforces single-owner borrow/custody uniqueness and material availability checks before accepting material-bound choices.
 */
export function accept(world, journal, eventId, opts = {}) {
  const j = ensureJournalStructure(journal);
  if (j.phase !== 'open') {
    return { ok: false, reason: 'shop_not_open', journal: j, intents: [], eventState: null };
  }
  const opId = nonEmptyStrOrNull(opts.opId);
  if (hasOp(j, opId)) {
    return { ok: true, reason: 'duplicate_op', journal: j, intents: [], eventState: deepClone(j.events[eventId] || null) };
  }

  const catalog = getEventsCatalog(opts.catalog);
  const ev = getEventById(eventId, catalog);
  if (!ev) {
    return { ok: false, reason: 'unknown_event', journal: j, intents: [], eventState: null };
  }

  const prev = j.events[eventId];
  if (prev?.status === 'settled' && ev.repeatable !== true) {
    return { ok: false, reason: 'already_settled', journal: j, intents: [], eventState: deepClone(prev) };
  }
  if (prev?.status === 'accepted') {
    return { ok: true, reason: 'already_accepted', journal: j, intents: [], eventState: deepClone(prev) };
  }

  const choices = Array.isArray(ev.choices) ? ev.choices : [];
  const acceptChoices = choices.filter((c) => c.kind === 'accept');
  const choice = opts.choiceId
    ? acceptChoices.find((c) => c.choiceId === opts.choiceId)
    : acceptChoices[0];
  if (!choice) {
    return { ok: false, reason: 'invalid_choice', journal: j, intents: [], eventState: null };
  }

  const shopDay = getShopDay(world, j);

  if (choice.requiresMaterials) {
    const matCheck = checkMaterialsReadOnly(shopDay, choice.requiresMaterials);
    if (!matCheck.ok) {
      return {
        ok: false,
        reason: 'insufficient_materials',
        missing: matCheck.missing,
        canDeferOrDecline: true,
        journal: j,
        intents: [],
        eventState: deepClone(prev || null),
      };
    }
  }

  if (typeof ev.verifyOnAccept === 'function') {
    const cond = ev.verifyOnAccept(world, j, shopDay, { ...opts, choiceId: choice.choiceId });
    if (!cond.ok) {
      return {
        ok: false,
        reason: cond.reason || 'condition_not_met',
        detail: deepClone(cond),
        journal: j,
        intents: [],
        eventState: deepClone(prev || null),
      };
    }
  }

  const intents = [];

  if (choice.loanObject) {
    const objId = choice.loanObject.objectId;
    const existingLoan = j.loans[objId];
    if (existingLoan && existingLoan.active === true) {
      return {
        ok: false,
        reason: 'object_already_loaned',
        activeHolder: existingLoan.borrowerNpcId,
        journal: j,
        intents: [],
        eventState: deepClone(prev || null),
      };
    }
    j.loans[objId] = {
      objectId: objId,
      objectName: choice.loanObject.objectName,
      borrowerNpcId: choice.loanObject.borrowerNpcId,
      eventId,
      loanedDay: j.dayNumber,
      returnedDay: null,
      active: true,
    };
    intents.push({
      kind: 'lend_tool_record',
      eventId,
      objectId: objId,
      objectName: choice.loanObject.objectName,
      borrowerNpcId: choice.loanObject.borrowerNpcId,
      dayNumber: j.dayNumber,
    });
  }

  if (choice.custodyObject) {
    const objId = choice.custodyObject.objectId;
    const existingCustody = j.custody[objId];
    if (existingCustody && existingCustody.active === true) {
      return {
        ok: false,
        reason: 'object_already_in_custody',
        activeOwner: existingCustody.ownerNpcId,
        journal: j,
        intents: [],
        eventState: deepClone(prev || null),
      };
    }
    j.custody[objId] = {
      objectId: objId,
      objectName: choice.custodyObject.objectName,
      ownerNpcId: choice.custodyObject.ownerNpcId,
      eventId,
      receivedDay: j.dayNumber,
      returnedDay: null,
      intact: true,
      active: true,
    };
    intents.push({
      kind: 'hold_custody_record',
      eventId,
      objectId: objId,
      objectName: choice.custodyObject.objectName,
      ownerNpcId: choice.custodyObject.ownerNpcId,
      dayNumber: j.dayNumber,
    });
  }

  const nextEvState = {
    eventId,
    npcId: ev.npcId,
    category: ev.category,
    status: 'accepted',
    choiceId: choice.choiceId,
    acceptedDay: j.dayNumber,
    deferredDay: prev?.deferredDay ?? null,
    settledDay: prev?.settledDay ?? null,
    settlementKey: prev?.settlementKey ?? null,
    declinedDay: null,
    revisitCount: prev?.revisitCount || 0,
    metadata: {
      narrativeOnly: Boolean(choice.narrativeOnly),
      requiresMaterials: choice.requiresMaterials ? deepClone(choice.requiresMaterials) : null,
      candidateItemId: nonEmptyStrOrNull(opts.candidateItemId),
    },
  };
  j.events[eventId] = nextEvState;
  j.visitedNpcs[ev.npcId] = { lastDay: j.dayNumber, lastEventId: eventId };

  if (ev.isQuietMorning && !j.quietMorningConsumedDays.includes(j.dayNumber)) {
    j.quietMorningConsumedDays.push(j.dayNumber);
  }

  recordOp(j, opId);
  pushJournalLog(j, { action: 'accept', eventId, choiceId: choice.choiceId });

  intents.push({
    kind: 'record_commitment',
    eventId,
    npcId: ev.npcId,
    choiceId: choice.choiceId,
    dayNumber: j.dayNumber,
  });

  return {
    ok: true,
    reason: 'accepted',
    journal: j,
    intents,
    eventState: deepClone(nextEvState),
  };
}

/**
 * Pure Task 2: Defer an event cleanly across visits / days with zero penalty.
 */
export function defer(world, journal, eventId, opts = {}) {
  const j = ensureJournalStructure(journal);
  if (j.phase !== 'open') {
    return { ok: false, reason: 'shop_not_open', journal: j, intents: [], eventState: null };
  }
  const opId = nonEmptyStrOrNull(opts.opId);
  if (hasOp(j, opId)) {
    return { ok: true, reason: 'duplicate_op', journal: j, intents: [], eventState: deepClone(j.events[eventId] || null) };
  }

  const catalog = getEventsCatalog(opts.catalog);
  const ev = getEventById(eventId, catalog);
  if (!ev) {
    return { ok: false, reason: 'unknown_event', journal: j, intents: [], eventState: null };
  }

  const prev = j.events[eventId];
  if (prev?.status === 'settled' && ev.repeatable !== true) {
    return { ok: false, reason: 'already_settled', journal: j, intents: [], eventState: deepClone(prev) };
  }
  if (prev?.status === 'deferred' && prev.deferredDay === j.dayNumber) {
    return { ok: true, reason: 'already_deferred', journal: j, intents: [], eventState: deepClone(prev) };
  }

  const nextEvState = {
    eventId,
    npcId: ev.npcId,
    category: ev.category,
    status: 'deferred',
    choiceId: nonEmptyStrOrNull(opts.choiceId) || 'defer_later',
    acceptedDay: prev?.acceptedDay ?? null,
    deferredDay: j.dayNumber,
    settledDay: prev?.settledDay ?? null,
    settlementKey: prev?.settlementKey ?? null,
    declinedDay: null,
    revisitCount: prev?.revisitCount || 0,
    metadata: {
      ...(isPlainObj(prev?.metadata) ? deepClone(prev.metadata) : {}),
      deferReason: nonEmptyStrOrNull(opts.reason) || 'player_deferred',
    },
  };
  j.events[eventId] = nextEvState;
  j.visitedNpcs[ev.npcId] = { lastDay: j.dayNumber, lastEventId: eventId };

  recordOp(j, opId);
  pushJournalLog(j, { action: 'defer', eventId, reason: nextEvState.metadata.deferReason });

  return {
    ok: true,
    reason: 'deferred',
    journal: j,
    intents: [
      {
        kind: 'defer_commitment',
        eventId,
        npcId: ev.npcId,
        carryOverToNextDay: true,
        dayNumber: j.dayNumber,
      },
    ],
    eventState: deepClone(nextEvState),
  };
}

/**
 * Pure Task 2/11: Politely decline an event with zero reputation/gold penalty and zero forced guild/romance/combat flags.
 */
export function decline(world, journal, eventId, opts = {}) {
  const j = ensureJournalStructure(journal);
  if (j.phase !== 'open') {
    return { ok: false, reason: 'shop_not_open', journal: j, intents: [], eventState: null };
  }
  const opId = nonEmptyStrOrNull(opts.opId);
  if (hasOp(j, opId)) {
    return { ok: true, reason: 'duplicate_op', journal: j, intents: [], eventState: deepClone(j.events[eventId] || null) };
  }

  const catalog = getEventsCatalog(opts.catalog);
  const ev = getEventById(eventId, catalog);
  if (!ev) {
    return { ok: false, reason: 'unknown_event', journal: j, intents: [], eventState: null };
  }

  const prev = j.events[eventId];
  if (prev?.status === 'settled' && ev.repeatable !== true) {
    return { ok: false, reason: 'already_settled', journal: j, intents: [], eventState: deepClone(prev) };
  }
  if (prev?.status === 'declined') {
    return { ok: true, reason: 'already_declined', journal: j, intents: [], eventState: deepClone(prev) };
  }

  for (const rec of Object.values(j.custody)) {
    if (isPlainObj(rec) && rec.eventId === eventId && rec.active === true) {
      rec.active = false;
      rec.returnedDay = j.dayNumber;
    }
  }
  for (const rec of Object.values(j.loans)) {
    if (isPlainObj(rec) && rec.eventId === eventId && rec.active === true) {
      rec.active = false;
      rec.returnedDay = j.dayNumber;
    }
  }

  const nextEvState = {
    eventId,
    npcId: ev.npcId,
    category: ev.category,
    status: 'declined',
    choiceId: nonEmptyStrOrNull(opts.choiceId) || 'decline_politely',
    acceptedDay: prev?.acceptedDay ?? null,
    deferredDay: prev?.deferredDay ?? null,
    settledDay: null,
    settlementKey: null,
    declinedDay: j.dayNumber,
    revisitCount: prev?.revisitCount || 0,
    metadata: {
      declineReason: nonEmptyStrOrNull(opts.reason) || 'player_declined',
    },
  };
  j.events[eventId] = nextEvState;
  j.visitedNpcs[ev.npcId] = { lastDay: j.dayNumber, lastEventId: eventId };

  recordOp(j, opId);
  pushJournalLog(j, { action: 'decline', eventId, choiceId: nextEvState.choiceId });

  return {
    ok: true,
    reason: 'declined',
    journal: j,
    intents: [
      {
        kind: 'record_polite_decline',
        eventId,
        npcId: ev.npcId,
        dayNumber: j.dayNumber,
      },
    ],
    eventState: deepClone(nextEvState),
  };
}

/**
 * Pure Task 2: Settle an accepted event.
 * - STRICT SEPARATION: NEVER mutates `world.gold`, `world.items`, `world.materials`, `world.ledger`, or `world.receipts`!
 * - Outputs explicit serializable `intents` for Codex's upstream glue to handle any real material deduction or order handoff.
 * - Strictly enforces unique settlement (cannot settle twice or double-emit intents!).
 */
export function settle(world, journal, eventId, opts = {}) {
  const j = ensureJournalStructure(journal);
  if (j.phase !== 'open') {
    return { ok: false, reason: 'shop_not_open', journal: j, intents: [], settlement: null };
  }
  const opId = nonEmptyStrOrNull(opts.opId);
  if (hasOp(j, opId)) {
    return { ok: false, reason: 'duplicate_op', journal: j, intents: [], settlement: null };
  }

  const catalog = getEventsCatalog(opts.catalog);
  const ev = getEventById(eventId, catalog);
  if (!ev) {
    return { ok: false, reason: 'unknown_event', journal: j, intents: [], settlement: null };
  }

  const prev = j.events[eventId];
  if (!prev || prev.status !== 'accepted') {
    return {
      ok: false,
      reason: prev?.status === 'settled' ? 'already_settled' : 'not_accepted',
      journal: j,
      intents: [],
      settlement: null,
    };
  }

  const settlementKey = ev.repeatable === true ? `${eventId}@day${j.dayNumber}` : `${eventId}:once`;
  if (j.settlements[settlementKey]) {
    return { ok: false, reason: 'already_settled', journal: j, intents: [], settlement: null };
  }

  const shopDay = getShopDay(world, j);

  if (typeof ev.verifyCondition === 'function') {
    const cond = ev.verifyCondition(world, j, shopDay, {
      ...opts,
      choiceId: prev.choiceId,
      candidateItemId: opts.candidateItemId ?? prev.metadata?.candidateItemId,
      eventState: prev,
    });
    if (!cond.ok) {
      return {
        ok: false,
        reason: cond.reason || 'condition_not_met',
        detail: deepClone(cond),
        journal: j,
        intents: [],
        settlement: null,
      };
    }
  }

  const intents = [];

  const reqMats = prev.metadata?.requiresMaterials;
  if (reqMats && !prev.metadata?.narrativeOnly) {
    const matCheck = checkMaterialsReadOnly(shopDay, reqMats);
    if (!matCheck.ok) {
      return {
        ok: false,
        reason: 'insufficient_materials',
        missing: matCheck.missing,
        canDeferOrDecline: true,
        journal: j,
        intents: [],
        settlement: null,
      };
    }
    for (const [matId, qty] of Object.entries(reqMats)) {
      if (qty > 0) {
        intents.push({
          kind: 'request_upstream_material_consume',
          eventId,
          settlementKey,
          matId,
          qty,
          reason: `p01:${eventId}:${prev.choiceId}`,
        });
      }
    }
  }

  for (const rec of Object.values(j.custody)) {
    if (isPlainObj(rec) && rec.eventId === eventId && rec.active === true) {
      rec.active = false;
      rec.returnedDay = j.dayNumber;
      intents.push({
        kind: 'release_custody_record',
        eventId,
        objectId: rec.objectId,
        ownerNpcId: rec.ownerNpcId,
        receivedDay: rec.receivedDay,
        returnedDay: j.dayNumber,
      });
    }
  }

  for (const rec of Object.values(j.loans)) {
    if (isPlainObj(rec) && rec.eventId === eventId && rec.active === true) {
      rec.active = false;
      rec.returnedDay = j.dayNumber;
      intents.push({
        kind: 'return_loan_record',
        eventId,
        objectId: rec.objectId,
        borrowerNpcId: rec.borrowerNpcId,
        loanedDay: rec.loanedDay,
        returnedDay: j.dayNumber,
      });
    }
  }

  if (typeof ev.buildSettleIntents === 'function') {
    const extra = ev.buildSettleIntents(world, j, shopDay, {
      ...opts,
      choiceId: prev.choiceId,
      settlementKey,
      eventState: prev,
    });
    if (Array.isArray(extra)) {
      for (const item of extra) intents.push(deepClone(item));
    }
  }

  const settlement = {
    settlementKey,
    eventId,
    npcId: ev.npcId,
    category: ev.category,
    choiceId: prev.choiceId,
    acceptedDay: prev.acceptedDay,
    settledDay: j.dayNumber,
    crossedDays: j.dayNumber > (prev.acceptedDay || j.dayNumber),
    narrativeOnly: Boolean(prev.metadata?.narrativeOnly),
    directGoldMutation: 0,
    directItemMutation: false,
  };

  j.settlements[settlementKey] = settlement;
  j.events[eventId] = {
    ...prev,
    status: 'settled',
    settledDay: j.dayNumber,
    settlementKey,
  };

  j.notes = appendBounded(
    j.notes,
    {
      id: `note-${settlementKey}`,
      day: j.dayNumber,
      npcId: ev.npcId,
      eventId,
      text: `${ev.npcName} · ${ev.title}（${ev.aftermath}）`,
    },
    JOURNAL_LIMITS.MAX_NOTES
  );

  intents.push({
    kind: 'record_narrative_echo',
    settlementKey,
    eventId,
    npcId: ev.npcId,
    choiceId: prev.choiceId,
    dayNumber: j.dayNumber,
    aftermath: ev.aftermath,
  });

  recordOp(j, opId);
  pushJournalLog(j, { action: 'settle', eventId, settlementKey, choiceId: prev.choiceId });

  return {
    ok: true,
    reason: 'settled',
    journal: j,
    intents,
    settlement: deepClone(settlement),
  };
}

/**
 * Pure Tasks 2 & 3: Player-initiated shop closing -> advances to next day (`dayNumber + 1`).
 * - Rejects automatic / clock-driven / background-driven day rollover (`initiatedBy !== 'player'`).
 * - Day 1 never forces closing (`forceCloseDay1 === false`).
 * - Explicitly carries over held deposits, unfinished drafts, notebook records, pending commitments, custody, and loans.
 */
export function closeDay(world, journal, opts = {}) {
  const j = ensureJournalStructure(journal);
  const initiatedBy = nonEmptyStrOrNull(opts.initiatedBy) || 'player';
  if (initiatedBy !== 'player') {
    return {
      ok: false,
      reason: 'player_close_required',
      closedDay: null,
      nextDay: j.dayNumber,
      carriedOver: null,
      journal: j,
      intents: [],
    };
  }
  if (j.phase !== 'open') {
    return {
      ok: false,
      reason: 'shop_not_open',
      closedDay: null,
      nextDay: j.dayNumber,
      carriedOver: null,
      journal: j,
      intents: [],
    };
  }
  const opId = nonEmptyStrOrNull(opts.opId);
  if (hasOp(j, opId)) {
    return {
      ok: false,
      reason: 'duplicate_op',
      closedDay: null,
      nextDay: j.dayNumber,
      carriedOver: null,
      journal: j,
      intents: [],
    };
  }

  const closingDay = j.dayNumber;
  const shopDay = getShopDay(world, j);
  reconcileDepositMirrorMut(j, shopDay);

  const carriedOver = deepClone(shopDay.carryOver);
  const settledToday = Object.values(j.settlements)
    .filter((s) => isPlainObj(s) && s.settledDay === closingDay)
    .map((s) => s.eventId);

  const summary = {
    dayNumber: closingDay,
    operatedWithoutTasks: shopDay.operatingWithoutTasks,
    settledEventIds: settledToday,
    carriedDepositActive: carriedOver.heldDeposit.active,
    carriedDepositAmount: carriedOver.heldDeposit.amount,
    carriedDraft: carriedOver.unfinishedDraft.hasDraft,
    carriedCommitments: carriedOver.pendingCommitments.map((c) => c.eventId),
    carriedCustody: carriedOver.activeCustody.map((c) => c.objectId),
    carriedLoans: carriedOver.activeLoans.map((l) => l.objectId),
    notebookNoteCount: carriedOver.notebook.journalNoteCount,
  };

  j.daySummaries = appendBounded(j.daySummaries, summary, JOURNAL_LIMITS.MAX_DAY_SUMMARIES);
  j.carryOverSnapshots = appendBounded(
    j.carryOverSnapshots,
    { fromDay: closingDay, toDay: closingDay + 1, ...carriedOver },
    JOURNAL_LIMITS.MAX_DAY_SUMMARIES
  );

  j.dayNumber = closingDay + 1;
  j.phase = 'closed';
  j.dailyOffers = { dayNumber: 0, eventIds: [] };

  recordOp(j, opId);
  pushJournalLog(j, {
    action: 'close_day',
    closedDay: closingDay,
    nextDay: j.dayNumber,
    carriedCommitments: summary.carriedCommitments.length,
    carriedDeposit: summary.carriedDepositActive,
    carriedDraft: summary.carriedDraft,
  });

  return {
    ok: true,
    reason: 'closed',
    closedDay: closingDay,
    nextDay: j.dayNumber,
    carriedOver,
    journal: j,
    intents: [
      {
        kind: 'shop_day_closed',
        closedDay: closingDay,
        nextDay: j.dayNumber,
        carriedOver,
      },
    ],
  };
}

/**
 * Explicit anti-exploit verifier (Task 3):
 * Page reload, background/foreground tab switch, and system clock manipulation (+hours/-days)
 * MUST produce zero day advance, zero reroll, zero gold/material gain, and zero intents.
 */
export function handleNonProgressionSignal(world, journal, signal = {}) {
  const j = ensureJournalStructure(journal);
  const kind = nonEmptyStrOrNull(signal.kind) || 'unknown';
  const shopDay = getShopDay(world, j);
  return {
    ok: true,
    reason: `no_profit_on_${kind}`,
    dayChanged: false,
    profitGranted: 0,
    journal: j,
    intents: [],
    shopDay,
  };
}
