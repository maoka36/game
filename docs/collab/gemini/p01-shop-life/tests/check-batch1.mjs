// Batch 1 Automated Verification (Tasks 1–4):
//   1. `getShopDay(world, journal)` pure read-only derivation & strict rejection of bare-flag fabrication
//   2. Pure serializable `startDay`, `offerJobs`, `accept`, `defer`, `decline`, `settle`, `closeDay` with zero direct world/gold/item mutation
//   3. Player-initiated closing only, Day 1 never forced, cross-day preservation (deposit, draft, notebook, commitments), reload/background/clock-tamper zero profit
//   4. Fixed-seed 3-day standalone scenarios (first work, trade, patrol-before-Greven, quiet no-task business) + JSON artifact generation

import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createShopJournal } from '../src/journal.js';
import { getShopDay } from '../src/shop-facts.js';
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
  buildSyntheticWorldBase,
  applySyntheticFirstPatrolDelivery,
  applySyntheticHoldDepositAndDraft,
  runThreeDayScenarios,
} from '../src/scenarios.js';
import { assertSerializable, deepClone } from '../src/utils.js';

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

console.log('\n[Batch 1] Running P01 Shop-Day Core Verification (Tasks 1–4)...\n');

// Task 1: Read-only purity & bare-flag anti-fabrication
test('Task 1: getShopDay rejects bare boolean flags without real receipt + item + ledger proof', () => {
  const fakeWorld = buildSyntheticWorldBase();
  // Set EVERY bare flag without real receipt, ledger, or sold item!
  fakeWorld.social.smallGuild.smallOrderDone = true;
  fakeWorld.social.smallGuild.depositOrdersCompleted = 2;
  fakeWorld.social.smallGuild.bigGuildCoopDone = true;
  fakeWorld.social.smallGuild.depositActive = { orderId: 'order-small-guild-deposit-01', amount: 35, ledgerId: 'fake-missing', status: 'held' };
  fakeWorld.chapter1.smallGuildDoorSignChanged = true;
  fakeWorld.bran.repaired = true;
  fakeWorld.bran.repairFeePaid = true;
  fakeWorld.westCart.cleared = true;
  fakeWorld.village.windmillFixed = true;
  fakeWorld.cityLife.eileenSwordSeenItemId = 'sw-starter-01';
  fakeWorld.cityLife.rackCheckedItemId = 'sw-starter-01';
  fakeWorld.forge.forgeCount = 3;

  const journal = createShopJournal({ seed: 77 });
  const beforeWorld = JSON.stringify(fakeWorld);
  const beforeJournal = JSON.stringify(journal);

  const snap = getShopDay(fakeWorld, journal);
  assert.equal(JSON.stringify(fakeWorld), beforeWorld, 'getShopDay must NEVER mutate world');
  assert.equal(JSON.stringify(journal), beforeJournal, 'getShopDay must NEVER mutate journal');
  assertSerializable(snap, 'getShopDay snapshot');

  assert.equal(snap.milestones.firstPatrolVerified, false, 'Bare smallOrderDone flag must not verify first patrol sword');
  assert.equal(snap.milestones.followupDepositSettled, false, 'Bare depositOrdersCompleted must not verify follow-up');
  assert.equal(snap.milestones.bigGuildSettled, false, 'Bare bigGuildCoopDone must not verify Big Guild coop');
  assert.equal(snap.heldDeposit.active, false, 'depositActive without matching ledger must not verify held deposit');
  assert.equal(snap.ledgerMilestones.branRepair.verified, false, 'Bare bran.repaired without ledger must not verify');
  assert.equal(snap.ledgerMilestones.westBridgeCleared.verified, false, 'Bare westCart.cleared without ledger must not verify');
  assert.equal(snap.roomDisplays.rackState, 'empty', 'Rack must stay empty without verified proof');
  assert.equal(snap.roomDisplays.eileenSeenMatches, false);
  assert.equal(snap.forgeHistory.forgeCount, 0, 'forgeCount without forged item must not fabricate work');
  assert.ok(snap.hasUnverifiedFlags && snap.unverifiedFlags.length >= 6, `Expected >=6 unverified flags, got ${snap.unverifiedFlags}`);
});

// Task 2: Pure serializable day loop with strict intent separation
test('Task 2: startDay/offerJobs/accept/defer/decline/settle/closeDay are pure, serializable and never mutate world gold/items', () => {
  const world = applySyntheticFirstPatrolDelivery(buildSyntheticWorldBase());
  const worldBefore = JSON.stringify(world);
  let journal = createShopJournal({ seed: 888 });

  const s1 = startDay(world, journal, { opId: 't2-open' });
  assert.equal(s1.ok, true);
  assertSerializable(s1, 'startDay output');
  journal = s1.journal;

  const o1 = offerJobs(world, journal);
  assert.equal(o1.ok, true);
  assert.ok(o1.offers.length >= 2);
  assertSerializable(o1, 'offerJobs output');
  journal = o1.journal;

  // Accept material-using repair (Bran) -> settle -> must emit intent ONLY, zero direct material/gold mutation!
  const repairOffer = o1.offers.find((o) => o.category === 'repair');
  assert.ok(repairOffer, 'Expected repair offer');
  const a1 = accept(world, journal, repairOffer.eventId, { choiceId: 'repair_with_iron', opId: 't2-acc' });
  assert.equal(a1.ok, true);
  assertSerializable(a1, 'accept output');
  journal = a1.journal;

  const st1 = settle(world, journal, repairOffer.eventId, { opId: 't2-settle' });
  assert.equal(st1.ok, true);
  assert.equal(st1.settlement.directGoldMutation, 0);
  assert.equal(st1.settlement.directItemMutation, false);
  assert.ok(st1.intents.some((i) => i.kind === 'request_upstream_material_consume' && i.matId === 'iron' && i.qty === 1));
  assertSerializable(st1, 'settle output');
  journal = st1.journal;

  // Duplicate settle must fail cleanly with zero extra intents
  const stDup = settle(world, journal, repairOffer.eventId, { opId: 't2-settle-2' });
  assert.equal(stDup.ok, false);
  assert.equal(stDup.reason, 'already_settled');
  assert.equal(stDup.intents.length, 0);

  // Defer another offer & decline another
  const otherOffers = o1.offers.filter((o) => o.eventId !== repairOffer.eventId);
  if (otherOffers[0]) {
    const df = defer(world, journal, otherOffers[0].eventId, { opId: 't2-defer' });
    assert.equal(df.ok, true);
    assertSerializable(df, 'defer output');
    journal = df.journal;
  }
  if (otherOffers[1]) {
    const dc = decline(world, journal, otherOffers[1].eventId, { opId: 't2-decline' });
    assert.equal(dc.ok, true);
    assertSerializable(dc, 'decline output');
    journal = dc.journal;
  }

  const cl = closeDay(world, journal, { initiatedBy: 'player', opId: 't2-close' });
  assert.equal(cl.ok, true);
  assert.equal(cl.closedDay, 1);
  assert.equal(cl.nextDay, 2);
  assertSerializable(cl, 'closeDay output');

  // World MUST be byte-for-byte untouched!
  assert.equal(JSON.stringify(world), worldBefore, 'World object must remain 100% immutable across all shop-day operations');
});

// Task 3: Voluntary close, Day 1 freedom, carryover, and reload/background/clock-tamper zero exploit
test('Task 3: Player-only closeDay, Day 1 non-forced, cross-day carryover & reload/background/clock-tamper immunity', () => {
  const world = applySyntheticHoldDepositAndDraft(applySyntheticFirstPatrolDelivery(buildSyntheticWorldBase()));
  let journal = createShopJournal({ seed: 999 });

  const open1 = startDay(world, journal);
  journal = open1.journal;
  assert.equal(open1.shopDay.forceCloseDay1, false);
  assert.equal(open1.shopDay.dayNumber, 1);

  const offA = offerJobs(world, journal);
  journal = offA.journal;

  // Calling startDay & offerJobs again after simulated reload must NOT change day or reroll offers!
  const openReload = startDay(world, journal);
  assert.equal(openReload.reason, 'already_open');
  assert.equal(openReload.intents.length, 0);
  const offB = offerJobs(world, openReload.journal);
  assert.deepEqual(offA.offers.map((o) => o.eventId), offB.offers.map((o) => o.eventId));

  // Auto/clock/background closeDay attempts MUST be rejected!
  for (const badInitiator of ['auto', 'clock', 'background', 'reload']) {
    const bad = closeDay(world, journal, { initiatedBy: badInitiator });
    assert.equal(bad.ok, false, `Expected closeDay(${badInitiator}) to fail`);
    assert.equal(bad.reason, 'player_close_required');
    assert.equal(bad.journal.dayNumber, 1);
  }

  // Non-progression signals (reload, background, +72h / -48h clock jump) grant ZERO profit or day change
  for (const sig of [
    { kind: 'reload' },
    { kind: 'background', backgroundMs: 86_400_000 },
    { kind: 'clock_jump', clockDeltaMs: 72 * 3600_000 },
    { kind: 'clock_jump', clockDeltaMs: -48 * 3600_000 },
  ]) {
    const res = handleNonProgressionSignal(world, journal, sig);
    assert.equal(res.dayChanged, false);
    assert.equal(res.profitGranted, 0);
    assert.equal(res.intents.length, 0);
    assert.equal(res.journal.dayNumber, 1);
  }

  // Accept custody item on Day 1 -> voluntarily close Day 1 -> verify ALL 4 carry-overs on Day 2!
  const custodyOffer = offA.offers.find((o) => o.category === 'custody');
  assert.ok(custodyOffer);
  journal = accept(world, journal, custodyOffer.eventId).journal;
  const closed = closeDay(world, journal, { initiatedBy: 'player' });
  assert.equal(closed.ok, true);
  assert.equal(closed.nextDay, 2);

  const day2 = startDay(world, closed.journal);
  assert.equal(day2.shopDay.dayNumber, 2);
  assert.equal(day2.shopDay.carryOver.heldDeposit.active, true, '35g deposit must carry over to Day 2');
  assert.equal(day2.shopDay.carryOver.heldDeposit.amount, 35);
  assert.equal(day2.shopDay.carryOver.unfinishedDraft.hasDraft, true, 'Unfinished draft must carry over to Day 2');
  assert.equal(day2.shopDay.carryOver.unfinishedDraft.draftSlotsCount, 10);
  assert.ok(day2.shopDay.carryOver.notebook.worldMemoryCount >= 1, 'Notebook must carry over to Day 2');
  assert.ok(day2.shopDay.carryOver.pendingCommitments.some((c) => c.eventId === custodyOffer.eventId), 'Unfulfilled commitment must carry over to Day 2');
  assert.ok(day2.shopDay.carryOver.activeCustody.length === 1, 'Custody item must carry over to Day 2');
});

// Task 4: Fixed-seed 3-day standalone scenarios deterministic & complete
test('Task 4: Fixed-seed 3-day scenarios are 100% deterministic and cover rest, trade, first work, patrol-before-Greven & no-task play', () => {
  const run1 = runThreeDayScenarios();
  const run2 = runThreeDayScenarios();
  assert.equal(JSON.stringify(run1), JSON.stringify(run2), 'Fixed-seed scenarios must be byte-for-byte deterministic');
  assert.equal(run1.scenarioCount, 4);

  const byId = Object.fromEntries(run1.scenarios.map((s) => [s.scenarioId, s]));
  assert.ok(byId.standard_first_work_and_trade.trace.some((t) => t.milestones.firstPatrolVerified));
  assert.ok(byId.standard_first_work_and_trade.trace.some((t) => t.carryOver.depositHeld && t.carryOver.hasDraft));
  assert.ok(byId.standard_first_work_and_trade.trace.some((t) => t.milestones.followupDepositSettled && t.milestones.bigGuildDeclined));

  assert.ok(byId.patrol_before_greven.trace[0].milestones.patrolBeforeGreven === true);
  assert.ok(byId.patrol_before_greven.trace[0].roomDisplays.registerState === 'plain');
  assert.ok(byId.patrol_before_greven.trace[1].roomDisplays.registerState === 'pencilled');
  assert.ok(byId.patrol_before_greven.trace[2].milestones.crossVerifiedPatrol === true);

  assert.ok(byId.quiet_shop_no_tasks.trace[0].operatingWithoutTasks === true);
  assert.ok(byId.quiet_shop_no_tasks.trace.every((t) => t.cashConserved === true));

  const tamperStep = byId.carryover_and_clock_tamper.trace[0];
  assert.equal(tamperStep.offersIdenticalAfterReload, true);
  assert.equal(tamperStep.autoCloseBlocked, true);
  assert.equal(tamperStep.profitGranted, 0);
  assert.ok(byId.carryover_and_clock_tamper.trace.some((t) => t.milestones.followupDepositRefunded));
  assert.ok(byId.carryover_and_clock_tamper.trace.some((t) => t.repeatSettleBlocked === true));

  // Emit reproducible 3-day scenarios JSON artifact
  const outPath = join(ROOT, 'data', 'scenarios-3day.json');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(run1, null, 2) + '\n', 'utf8');
});

const failed = checks.filter((c) => !c.pass);
console.log(`\n[Batch 1 Summary] ${checks.length - failed.length}/${checks.length} passed.`);
if (failed.length > 0) {
  process.exit(1);
}
