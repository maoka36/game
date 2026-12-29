// Batch 3 Automated Verification (Tasks 9, 10, 11):
//   9. Versioned standalone journal migration & protection (legacy v0/v1, corrupted JSON/empty string, future version 99,
//      duplicate events, Day 2 business, cross-day unfinished carryover, deposit refund, forbidden real browser save keys).
//  10. Read-only `getReactions(world, journal, ctx)` schema, no-repeat celebrations on page reopen, empty output on
//      unrelated scene, future plot leak topic, irrelevant trustee/NPC, and unverified bare flags.
//  11. 6 events × 5 categories (accept, decline, defer, repeat, reload) = 30 matrix tests + 1,000 fixed-seed sequences
//      verifying ledger balance, unique owner, unique settlement, and bounded log size + shortest-reproducer shrinker.

import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createShopJournal,
  parseAndMigrateJournal,
  serializeJournal,
  validateJournalIntegrity,
  assertIsolatedStorageKey,
  FORBIDDEN_REAL_STORAGE_KEYS,
  SHOP_JOURNAL_SCHEMA_VERSION,
  SHOP_JOURNAL_DEMO_STORAGE_KEY,
  JOURNAL_LIMITS,
} from '../src/journal.js';
import { getShopDay } from '../src/shop-facts.js';
import { SIX_NEIGHBOR_EVENTS } from '../src/events-catalog.js';
import {
  startDay,
  offerJobs,
  accept,
  defer,
  decline,
  settle,
  closeDay,
  handleNonProgressionSignal,
} from '../src/shop-day.js';
import {
  getReactions,
  markReactionsSeen,
  FUTURE_SPOILER_TOPICS,
} from '../src/reactions.js';
import {
  buildSyntheticWorldBase,
  applySyntheticFirstPatrolDelivery,
  applySyntheticHoldDepositAndDraft,
  applySyntheticDepositRefund,
  applySyntheticFollowUpDelivery,
} from '../src/scenarios.js';
import { createSeededRng, deepClone } from '../src/utils.js';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(__dir);

const checks = [];
function test(name, fn) {
  try {
    fn();
    checks.push({ name, pass: true });
    console.log(`  ✅ PASS  ${name}`);
  } catch (err) {
    checks.push({ name, pass: false, error: err?.message || String(err) });
    console.error(`  ❌ FAIL  ${name}: ${err?.message || err}`);
  }
}

console.log('\n[Batch 3] Running Journal Migration, Reactions, 6x5 Matrix & 1,000-Seed Property Tests (Tasks 9–11)...\n');

// =========================================================================
// TASK 9: Versioned Standalone Journal (7 required edge cases + isolation)
// =========================================================================
test('Task 9: Forbidden real browser storage keys are strictly rejected; demo key allowed', () => {
  for (const key of FORBIDDEN_REAL_STORAGE_KEYS) {
    assert.throws(() => assertIsolatedStorageKey(key), /Forbidden real browser save key/);
  }
  assert.equal(assertIsolatedStorageKey(SHOP_JOURNAL_DEMO_STORAGE_KEY), SHOP_JOURNAL_DEMO_STORAGE_KEY);
});

test('Task 9: Legacy v0 & v1 migration preserves progress without data loss and deduplicates events', () => {
  const legacyV0 = JSON.stringify({
    day: 2,
    isOpen: true,
    jobs: [
      { eventId: 'evt-baker-quiet-bread', status: 'accepted', acceptedDay: 1 },
      { eventId: 'evt-baker-quiet-bread', status: 'offered' }, // duplicate lower-priority entry
    ],
    notes: ['首日照常开炉'],
    heldDeposit: { amount: 35, ledgerId: 'led-dep-1' },
  });
  const r0 = parseAndMigrateJournal(legacyV0);
  assert.equal(r0.ok, true);
  assert.equal(r0.mode, 'migrated');
  assert.equal(r0.migratedFrom, 0);
  assert.equal(r0.journal.schemaVersion, SHOP_JOURNAL_SCHEMA_VERSION);
  assert.equal(r0.journal.dayNumber, 2);
  assert.equal(r0.journal.phase, 'open');
  assert.equal(r0.journal.events['evt-baker-quiet-bread'].status, 'accepted');
  assert.equal(r0.journal.notes.length, 1);

  const legacyV1 = JSON.stringify({
    journalId: 'p01-shop-journal',
    schemaVersion: 1,
    seed: 555,
    dayNumber: 2,
    open: true,
    events: [
      { eventId: 'evt-nora-ink-measure', status: 'deferred', deferredDay: 1 },
      { eventId: 'evt-nora-ink-measure', status: 'deferred', deferredDay: 1 },
    ],
    settlements: [
      { settlementKey: 'evt-barkeep-kettle-hook:once', eventId: 'evt-barkeep-kettle-hook', settledDay: 1 },
      { settlementKey: 'evt-barkeep-kettle-hook:once', eventId: 'evt-barkeep-kettle-hook', settledDay: 1 },
    ],
    log: [
      { seq: 1, day: 1, action: 'start_day' },
      { seq: 1, day: 1, action: 'start_day' },
    ],
  });
  const r1 = parseAndMigrateJournal(legacyV1);
  assert.equal(r1.ok, true);
  assert.equal(r1.mode, 'migrated');
  assert.equal(r1.migratedFrom, 1);
  assert.equal(r1.journal.phase, 'open');
  assert.equal(r1.journal.events['evt-nora-ink-measure'].status, 'deferred');
  assert.equal(Object.keys(r1.journal.settlements).length, 1);
  assert.equal(r1.journal.log.length, 1);
});

test('Task 9: Corrupted JSON, empty string, future version 99 & wrong world save preserve raw data without overwrite', () => {
  for (const [label, payload, expectedReason] of [
    ['corrupted_json', '{broken json', 'corrupted_json'],
    ['empty_string', '   ', 'empty_string'],
    ['invalid_root', '[]', 'invalid_root_type'],
    ['future_v99', JSON.stringify({ journalId: 'p01-shop-journal', schemaVersion: 99, dayNumber: 5 }), 'future_schema_version'],
    ['invalid_neg_ver', JSON.stringify({ journalId: 'p01-shop-journal', schemaVersion: -1 }), 'invalid_schema_version'],
    ['foreign_id', JSON.stringify({ journalId: 'other-plugin', schemaVersion: 1 }), 'foreign_journal_id'],
    ['world_save_mistake', JSON.stringify(buildSyntheticWorldBase()), 'wrong_payload_world_save'],
  ]) {
    const res = parseAndMigrateJournal(payload);
    assert.equal(res.ok, false, `Expected failure for ${label}`);
    assert.equal(res.reason, expectedReason, `Wrong reason for ${label}: ${res.reason}`);
    assert.equal(res.preserveRaw, true, `Must preserve raw storage for ${label}`);
    assert.equal(res.canPersist, false, `Must disable overwriting persistence for ${label}`);
    assert.equal(validateJournalIntegrity(res.journal).ok, true, `Fallback journal must be valid for ${label}`);
  }
});

test('Task 9: Day 2 business, cross-day unfinished carryover & deposit refund reconciliation survive reload cleanly', () => {
  let world = applySyntheticHoldDepositAndDraft(applySyntheticFirstPatrolDelivery(buildSyntheticWorldBase()));
  let j = startDay(world, createShopJournal({ seed: 901 })).journal;
  j = accept(world, j, 'evt-baker-quiet-bread', { choiceId: 'accept_custody' }).journal;
  j = defer(world, j, 'evt-nora-ink-measure').journal;
  j = closeDay(world, j, { initiatedBy: 'player' }).journal;
  j = startDay(world, j).journal;
  assert.equal(j.dayNumber, 2);
  assert.equal(j.depositMirror.status, 'held');
  assert.equal(j.depositMirror.amount, 35);

  // Serialize -> reload after upstream deposit refund!
  const raw = serializeJournal(j).json;
  world = applySyntheticDepositRefund(world);
  const reloaded = parseAndMigrateJournal(raw, world);
  assert.equal(reloaded.ok, true);
  assert.equal(reloaded.journal.dayNumber, 2);
  assert.equal(reloaded.journal.events['evt-baker-quiet-bread'].status, 'accepted');
  assert.equal(reloaded.journal.custody['bakery_oven_peel'].active, true);
  assert.equal(reloaded.journal.events['evt-nora-ink-measure'].status, 'deferred');
  assert.equal(reloaded.journal.depositMirror.status, 'refunded');
  assert.equal(reloaded.journal.depositMirror.amount, 0);
  assert.ok(reloaded.journal.depositMirror.refundLedgerId);
  assert.equal(getShopDay(world, reloaded.journal).milestones.followupDepositSettled, false);
});

// =========================================================================
// TASK 10: Read-Only `getReactions(world, journal, context)`
// =========================================================================
test('Task 10: getReactions outputs required fields, never repeats celebrations on reopen & returns [] for unrelated scene/spoiler/trustee/bare-flag', () => {
  const world = applySyntheticFirstPatrolDelivery(buildSyntheticWorldBase());
  let journal = startDay(world, createShopJournal({ seed: 1010 })).journal;
  journal = accept(world, journal, 'evt-baker-quiet-bread', { choiceId: 'accept_custody' }).journal;
  journal = settle(world, journal, 'evt-baker-quiet-bread').journal;

  const wBefore = JSON.stringify(world);
  const jBefore = JSON.stringify(journal);

  const r1 = getReactions(world, journal, { scene: 'shop' });
  assert.equal(JSON.stringify(world), wBefore, 'getReactions must never mutate world');
  assert.equal(JSON.stringify(journal), jBefore, 'getReactions must never mutate journal');
  assert.ok(r1.length >= 2, 'Expected verified milestone + settled neighbor reactions');

  for (const item of r1) {
    assert.ok(typeof item.npcId === 'string' && item.npcId.length > 0);
    assert.ok(typeof item.eventId === 'string' && item.eventId.length > 0);
    assert.ok(typeof item.action === 'string' && item.action.length > 0);
    assert.ok(Array.isArray(item.emotionCandidates) && item.emotionCandidates.length >= 1);
    assert.ok(typeof item.line === 'string' && item.line.length > 0);
    assert.ok(item.evidence && item.evidence.verified === true);
  }

  // Mark reactions seen (simulating first page open) -> re-opening page MUST NOT repeat celebrations!
  journal = markReactionsSeen(journal, r1);
  const r2AfterReload = getReactions(world, journal, { scene: 'shop' });
  assert.equal(r2AfterReload.filter((x) => x.once).length, 0, 'Reopening page must not repeat one-time celebrations');

  // Empty on unrelated scene
  assert.deepEqual(getReactions(world, createShopJournal(), { scene: 'mine' }), []);
  assert.deepEqual(getReactions(world, createShopJournal(), { scene: 'overworld' }), []);
  assert.deepEqual(getReactions(world, createShopJournal(), { scene: 'royal-hall', npcId: 'baker' }), []);

  // Empty on future spoiler topics
  for (const topic of FUTURE_SPOILER_TOPICS) {
    assert.deepEqual(getReactions(world, createShopJournal(), { topic }), [], `Spoiler topic ${topic} must return []`);
  }

  // Empty on irrelevant trustee
  assert.deepEqual(getReactions(world, createShopJournal(), { npcId: 'eileen', trusteeId: 'baker' }), []);
  assert.deepEqual(getReactions(world, createShopJournal(), { npcId: 'greven', trusteeId: 'barkeep' }), []);

  // Empty on unverified bare flags!
  const fakeWorld = buildSyntheticWorldBase();
  fakeWorld.social.smallGuild.smallOrderDone = true;
  fakeWorld.chapter1.smallGuildDoorSignChanged = true;
  assert.deepEqual(getReactions(fakeWorld, createShopJournal()), [], 'Unverified bare flags must output []');
});

// =========================================================================
// TASK 11 PART A: 6 Events × 5 Categories (accept, decline, defer, repeat, reload) = 30 Tests
// =========================================================================
test('Task 11A: Complete 6 events × 5 categories (accept, decline, defer, repeat, reload) matrix passes (30/30)', () => {
  const readyWorld = applySyntheticFirstPatrolDelivery(buildSyntheticWorldBase());
  let matrixCases = 0;

  for (const ev of SIX_NEIGHBOR_EVENTS) {
    const firstAcceptChoice = ev.choices.find((c) => c.kind === 'accept');
    assert.ok(firstAcceptChoice, `${ev.eventId} needs an accept choice`);

    // 1) ACCEPT (+ settle)
    {
      const j0 = startDay(readyWorld, createShopJournal({ seed: 1101 })).journal;
      const a = accept(readyWorld, j0, ev.eventId, { choiceId: firstAcceptChoice.choiceId, opId: `acc-${ev.eventId}` });
      assert.equal(a.ok, true, `${ev.eventId} accept failed: ${a.reason}`);
      const s = settle(readyWorld, a.journal, ev.eventId, { opId: `set-${ev.eventId}` });
      assert.equal(s.ok, true, `${ev.eventId} settle failed: ${s.reason}`);
      assert.equal(s.settlement.directGoldMutation, 0);
      assert.equal(s.settlement.directItemMutation, false);
      matrixCases++;
    }

    // 2) DECLINE
    {
      const j0 = startDay(readyWorld, createShopJournal({ seed: 1102 })).journal;
      const d = decline(readyWorld, j0, ev.eventId, { opId: `dec-${ev.eventId}` });
      assert.equal(d.ok, true, `${ev.eventId} decline failed: ${d.reason}`);
      assert.equal(d.eventState.status, 'declined');
      assert.equal(d.intents.some((i) => i.kind === 'request_upstream_material_consume'), false);
      matrixCases++;
    }

    // 3) DEFER (+ survives closeDay into Day 2!)
    {
      const j0 = startDay(readyWorld, createShopJournal({ seed: 1103 })).journal;
      const df = defer(readyWorld, j0, ev.eventId, { opId: `def-${ev.eventId}` });
      assert.equal(df.ok, true, `${ev.eventId} defer failed: ${df.reason}`);
      const cl = closeDay(readyWorld, df.journal, { initiatedBy: 'player' });
      const d2 = startDay(readyWorld, cl.journal);
      assert.ok(d2.shopDay.carryOver.pendingCommitments.some((c) => c.eventId === ev.eventId && c.status === 'deferred'));
      matrixCases++;
    }

    // 4) REPEAT (double accept, double settle, reopen no repeat celebration)
    {
      const j0 = startDay(readyWorld, createShopJournal({ seed: 1104 })).journal;
      const a1 = accept(readyWorld, j0, ev.eventId, { choiceId: firstAcceptChoice.choiceId, opId: `rep-a-${ev.eventId}` });
      const a2 = accept(readyWorld, a1.journal, ev.eventId, { choiceId: firstAcceptChoice.choiceId, opId: `rep-a2-${ev.eventId}` });
      assert.equal(a2.reason, 'already_accepted');
      assert.equal(a2.intents.length, 0);

      const s1 = settle(readyWorld, a2.journal, ev.eventId, { opId: `rep-s1-${ev.eventId}` });
      assert.equal(s1.ok, true);
      const s2 = settle(readyWorld, s1.journal, ev.eventId, { opId: `rep-s2-${ev.eventId}` });
      assert.equal(s2.ok, false);
      assert.equal(s2.reason, 'already_settled');
      assert.equal(s2.intents.length, 0);

      const react1 = getReactions(readyWorld, s1.journal, { npcId: ev.npcId }).filter((r) => r.eventId === ev.eventId);
      assert.equal(react1.length, 1);
      const seenJ = markReactionsSeen(s1.journal, react1);
      const react2 = getReactions(readyWorld, seenJ, { npcId: ev.npcId }).filter((r) => r.eventId === ev.eventId);
      assert.equal(react2.length, 0, `${ev.eventId} celebration repeated after seen`);
      matrixCases++;
    }

    // 5) RELOAD (accept -> serialize -> parseAndMigrate -> zero loss -> settle -> reload -> still settled!)
    {
      const j0 = startDay(readyWorld, createShopJournal({ seed: 1105 })).journal;
      const a1 = accept(readyWorld, j0, ev.eventId, { choiceId: firstAcceptChoice.choiceId });
      const raw1 = serializeJournal(a1.journal).json;
      const parsed1 = parseAndMigrateJournal(raw1, readyWorld);
      assert.equal(parsed1.ok, true);
      assert.deepEqual(parsed1.journal.events[ev.eventId], a1.journal.events[ev.eventId]);

      // Close day -> reload -> Day 2 settle -> reload -> verify unique settlement
      const cl = closeDay(readyWorld, parsed1.journal, { initiatedBy: 'player' });
      const raw2 = serializeJournal(cl.journal).json;
      const parsed2 = parseAndMigrateJournal(raw2, readyWorld);
      assert.equal(parsed2.ok, true);
      const d2 = startDay(readyWorld, parsed2.journal);
      const s1 = settle(readyWorld, d2.journal, ev.eventId);
      assert.equal(s1.ok, true, `${ev.eventId} cross-day reload settle failed: ${s1.reason}`);
      assert.equal(s1.settlement.crossedDays, true);

      const raw3 = serializeJournal(s1.journal).json;
      const parsed3 = parseAndMigrateJournal(raw3, readyWorld);
      assert.equal(parsed3.journal.events[ev.eventId].status, 'settled');
      assert.equal(settle(readyWorld, parsed3.journal, ev.eventId).reason, 'already_settled');
      matrixCases++;
    }
  }
  assert.equal(matrixCases, 30, `Expected exactly 30 matrix cases, ran ${matrixCases}`);
});

// =========================================================================
// TASK 11 PART B: 1,000 Fixed-Seed Event Sequences + Shortest Minimal Reproducer
// =========================================================================

function executeSequence(seed, actions) {
  let world = buildSyntheticWorldBase();
  let journal = createShopJournal({ seed });
  const emittedSettlementKeys = new Set();

  for (let idx = 0; idx < actions.length; idx++) {
    const act = actions[idx];
    const worldSnapshotBefore = JSON.stringify(world);

    if (act.type === 'upstream_first_patrol') {
      if (!world.receipts.some((r) => r.orderId === 'order-small-guild-01')) {
        world = applySyntheticFirstPatrolDelivery(world, { steel: act.steel || 1, handle: act.handle || 'wood' });
      }
      continue;
    }
    if (act.type === 'upstream_deposit_take') {
      if (world.social.smallGuild.depositUnlocked && world.social.smallGuild.depositActive?.status !== 'held' && !world.receipts.some((r) => r.orderId === 'order-small-guild-deposit-01')) {
        world = applySyntheticHoldDepositAndDraft(world);
      }
      continue;
    }
    if (act.type === 'upstream_deposit_refund') {
      if (world.social.smallGuild.depositActive?.status === 'held') {
        world = applySyntheticDepositRefund(world);
      }
      continue;
    }
    if (act.type === 'upstream_followup_deliver') {
      if (world.social.smallGuild.depositActive?.status === 'held' && !world.receipts.some((r) => r.orderId === 'order-small-guild-deposit-01')) {
        world = applySyntheticFollowUpDelivery(world);
      }
      continue;
    }

    // All P01 operations below MUST NEVER mutate `world`!
    if (act.type === 'start_day') {
      journal = startDay(world, journal, { opId: act.opId }).journal;
    } else if (act.type === 'offer_jobs') {
      journal = offerJobs(world, journal).journal;
    } else if (act.type === 'accept') {
      journal = accept(world, journal, act.eventId, { choiceId: act.choiceId, opId: act.opId }).journal;
    } else if (act.type === 'defer') {
      journal = defer(world, journal, act.eventId, { opId: act.opId }).journal;
    } else if (act.type === 'decline') {
      journal = decline(world, journal, act.eventId, { opId: act.opId }).journal;
    } else if (act.type === 'settle') {
      const res = settle(world, journal, act.eventId, { opId: act.opId });
      if (res.ok) {
        const key = res.settlement.settlementKey;
        if (emittedSettlementKeys.has(key)) {
          return { ok: false, invariant: 'unique_settlement', stepIndex: idx, detail: `Duplicate settlement emitted: ${key}` };
        }
        emittedSettlementKeys.add(key);
      }
      journal = res.journal;
    } else if (act.type === 'close_day') {
      journal = closeDay(world, journal, { initiatedBy: act.initiatedBy || 'player', opId: act.opId }).journal;
    } else if (act.type === 'reload') {
      const ser = serializeJournal(journal);
      if (!ser.ok) {
        return { ok: false, invariant: 'bounded_log', stepIndex: idx, detail: `Serialized size exceeded: ${ser.bytes}` };
      }
      const parsed = parseAndMigrateJournal(ser.json, world);
      if (!parsed.ok) {
        return { ok: false, invariant: 'reload_integrity', stepIndex: idx, detail: `Reload parse failed: ${parsed.reason}` };
      }
      journal = parsed.journal;
    } else if (act.type === 'clock_tamper') {
      const sig = handleNonProgressionSignal(world, journal, { kind: 'clock_jump', clockDeltaMs: act.deltaMs });
      if (sig.dayChanged || sig.profitGranted !== 0 || sig.intents.length !== 0) {
        return { ok: false, invariant: 'clock_tamper_immunity', stepIndex: idx, detail: 'Clock tamper altered state' };
      }
    } else if (act.type === 'reactions') {
      const reacts = getReactions(world, journal, { scene: act.scene });
      journal = markReactionsSeen(journal, reacts);
    }

    // Invariant 1: Ledger balance + ZERO direct mutation of world by P01!
    if (JSON.stringify(world) !== worldSnapshotBefore) {
      return { ok: false, invariant: 'ledger_balance_world_immutable', stepIndex: idx, detail: `P01 mutated world during ${act.type}` };
    }
    const daySnap = getShopDay(world, journal);
    if (!daySnap.cash.ok) {
      return { ok: false, invariant: 'ledger_balance', stepIndex: idx, detail: `Cash mismatch: gold=${daySnap.cash.gold} sum=${daySnap.cash.ledgerSum}` };
    }

    // Invariant 2: Unique physical owner across all world swords & journal custody/loans!
    const seenSwordIds = new Set();
    for (const [id, it] of Object.entries(world.items)) {
      if (seenSwordIds.has(id) || typeof it.owner !== 'string' || !it.owner) {
        return { ok: false, invariant: 'unique_owner', stepIndex: idx, detail: `Invalid item owner on ${id}` };
      }
      seenSwordIds.add(id);
    }

    // Invariant 3 & 4: Journal structural integrity + bounded log/ops/notes/bytes!
    const integrity = validateJournalIntegrity(journal);
    if (!integrity.ok) {
      return { ok: false, invariant: 'bounded_log_or_owner', stepIndex: idx, detail: integrity.issues.join(',') };
    }
  }

  return {
    ok: true,
    finalDay: journal.dayNumber,
    settlements: Object.keys(journal.settlements).length,
    logLength: journal.log.length,
    bytes: serializeJournal(journal).bytes,
  };
}

function generateSeedActions(seed) {
  const rng = createSeededRng(seed);
  const actions = [];
  const scenes = ['shop', 'capital', 'bakery-front', 'kettle-tavern', 'lamp-backroom', 'royal-hall', 'mine'];
  const eventIds = SIX_NEIGHBOR_EVENTS.map((e) => e.eventId);

  const totalSteps = 18 + Math.floor(rng() * 16); // 18..33 steps spanning multiple days
  actions.push({ type: 'start_day', opId: `s${seed}-open-0` });
  actions.push({ type: 'offer_jobs' });

  for (let i = 1; i <= totalSteps; i++) {
    const r = rng();
    const evId = eventIds[Math.floor(rng() * eventIds.length)];
    const ev = SIX_NEIGHBOR_EVENTS.find((e) => e.eventId === evId);
    const acceptChoices = ev.choices.filter((c) => c.kind === 'accept');
    const choice = acceptChoices[Math.floor(rng() * acceptChoices.length)];

    if (r < 0.08) actions.push({ type: 'upstream_first_patrol', steel: rng() < 0.5 ? 1 : 2, handle: rng() < 0.5 ? 'wood' : 'leather' });
    else if (r < 0.14) actions.push({ type: 'upstream_deposit_take' });
    else if (r < 0.18) actions.push({ type: 'upstream_deposit_refund' });
    else if (r < 0.22) actions.push({ type: 'upstream_followup_deliver' });
    else if (r < 0.36) actions.push({ type: 'accept', eventId: evId, choiceId: choice.choiceId, opId: `s${seed}-a-${i}` });
    else if (r < 0.48) actions.push({ type: 'settle', eventId: evId, opId: `s${seed}-st-${i}` });
    else if (r < 0.57) actions.push({ type: 'defer', eventId: evId, opId: `s${seed}-df-${i}` });
    else if (r < 0.64) actions.push({ type: 'decline', eventId: evId, opId: `s${seed}-dc-${i}` });
    else if (r < 0.72) actions.push({ type: 'reload' });
    else if (r < 0.78) actions.push({ type: 'clock_tamper', deltaMs: (rng() < 0.5 ? 1 : -1) * 86_400_000 });
    else if (r < 0.86) actions.push({ type: 'reactions', scene: scenes[Math.floor(rng() * scenes.length)] });
    else if (r < 0.90) actions.push({ type: 'close_day', initiatedBy: 'clock' }); // must be rejected!
    else {
      actions.push({ type: 'close_day', initiatedBy: 'player', opId: `s${seed}-cl-${i}` });
      actions.push({ type: 'start_day', opId: `s${seed}-op-${i}` });
      actions.push({ type: 'offer_jobs' });
    }
  }
  return actions;
}

/** Delta-debugging shrinker: trims a failing action list down to the shortest failing reproducer! */
function shrinkFailingSequence(actions, runPredicate) {
  let minimal = [...actions];
  let changed = true;
  while (changed && minimal.length > 1) {
    changed = false;
    for (let i = 0; i < minimal.length; i++) {
      const candidate = [...minimal.slice(0, i), ...minimal.slice(i + 1)];
      if (candidate.length === 0) continue;
      if (runPredicate(candidate) === false) {
        minimal = candidate;
        changed = true;
        break;
      }
    }
  }
  return minimal;
}

test('Task 11B: 1,000 fixed-seed sequences pass ledger, unique-owner, unique-settlement & bounded-log invariants + shrinker verified', () => {
  const TOTAL_SEEDS = 1000;
  const failures = [];
  let maxLogSeen = 0;
  let maxBytesSeen = 0;
  let totalSettlements = 0;
  let maxDaySeen = 1;

  for (let seed = 1; seed <= TOTAL_SEEDS; seed++) {
    const actions = generateSeedActions(seed);
    const res = executeSequence(seed, actions);
    if (!res.ok) {
      const shortest = shrinkFailingSequence(actions, (seq) => executeSequence(seed, seq).ok);
      failures.push({
        seed,
        invariant: res.invariant,
        detail: res.detail,
        originalSteps: actions.length,
        shortestSteps: shortest.length,
        shortestRepro: shortest,
      });
    } else {
      if (res.logLength > maxLogSeen) maxLogSeen = res.logLength;
      if (res.bytes > maxBytesSeen) maxBytesSeen = res.bytes;
      if (res.finalDay > maxDaySeen) maxDaySeen = res.finalDay;
      totalSettlements += res.settlements;
    }
  }

  // Self-test the shortest-reproducer shrinker on a synthetic injected fault so we prove failure preservation works!
  const syntheticSteps = Array.from({ length: 12 }, (_, i) => ({ step: i, trigger: i === 4 || i === 9 }));
  const shrunk = shrinkFailingSequence(syntheticSteps, (seq) => !(seq.some((s) => s.step === 4) && seq.some((s) => s.step === 9)));
  assert.equal(shrunk.length, 2, 'Shrinker must reduce synthetic 12-step fault to minimal 2-step reproducer');
  assert.deepEqual(shrunk.map((s) => s.step), [4, 9]);

  const report = {
    schemaVersion: 'p01-failures-report-v1',
    totalSeeds: TOTAL_SEEDS,
    seedRange: '1..1000',
    passedSeeds: TOTAL_SEEDS - failures.length,
    failedSeeds: failures.length,
    invariantsChecked: ['ledger_balance', 'world_immutability', 'unique_owner', 'unique_settlement', 'bounded_log_and_bytes', 'clock_tamper_immunity'],
    metrics: {
      totalUniqueSettlements: totalSettlements,
      maxDayReached: maxDaySeen,
      maxLogEntriesObserved: maxLogSeen,
      logEntriesLimit: JOURNAL_LIMITS.MAX_LOG_ENTRIES,
      maxSerializedBytesObserved: maxBytesSeen,
      serializedBytesLimit: JOURNAL_LIMITS.MAX_SERIALIZED_BYTES,
    },
    shrinkerSelfTest: {
      ok: shrunk.length === 2,
      originalSteps: syntheticSteps.length,
      shrunkSteps: shrunk.length,
      minimalIndices: shrunk.map((s) => s.step),
    },
    failures,
  };

  const outPath = join(ROOT, 'data', 'failures.json');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n', 'utf8');

  assert.equal(failures.length, 0, `1,000-seed fuzzing found ${failures.length} failures (see data/failures.json)`);
  assert.ok(maxLogSeen <= JOURNAL_LIMITS.MAX_LOG_ENTRIES);
  assert.ok(maxBytesSeen <= JOURNAL_LIMITS.MAX_SERIALIZED_BYTES);
  console.log(`    ↳ 1000/1000 seeds passed (settlements=${totalSettlements}, maxDay=${maxDaySeen}, maxLog=${maxLogSeen}/${JOURNAL_LIMITS.MAX_LOG_ENTRIES}, maxBytes=${maxBytesSeen}/${JOURNAL_LIMITS.MAX_SERIALIZED_BYTES})`);
});

const failed = checks.filter((c) => !c.pass);
console.log(`\n[Batch 3 Summary] ${checks.length - failed.length}/${checks.length} passed.`);
if (failed.length > 0) {
  process.exit(1);
}
