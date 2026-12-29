// Batch 2 Automated Verification (Tasks 5–8):
//   5. Six neighbor events covering Maeve, Baker, Bran, Nora, Eileen, Barkeep; >=2 zero-forging; 1 quiet morning;
//      each has concrete object, motivation, aftermath, and short dialogues (<=2 lines/node)
//   6. Four verifiable conditions: borrow, repair, specific_sword, custody; obtainable materials only; narrative fallback
//   7. Strict first patrol sword check (receipt + ledger + item + buyer + wielder); explicitly rejects old starter sword,
//      consigned sword, equipped sword, unformed training blank, follow-up sword, and bare flags; shortage allows defer/decline
//   8. >=2 choices + distinct revisit dialogue variants per event; guards Streetlamp / Golden Lion / White Feather boundaries
//      without forcing romance, combat, guild joining, or world-lore conclusions.

import assert from 'node:assert/strict';
import { SIX_NEIGHBOR_EVENTS } from '../src/events-catalog.js';
import {
  verifyBorrowCondition,
  verifyCustodyCondition,
  verifyRepairCondition,
  verifyFirstPatrolSword,
  OBTAINABLE_MATERIAL_IDS,
  DEFERRED_UNKNOWN_MATERIAL_IDS,
} from '../src/conditions.js';
import { getEventRevisitDialogue, MAX_LINES_PER_NODE } from '../src/revisit.js';
import { createShopJournal } from '../src/journal.js';
import { getShopDay } from '../src/shop-facts.js';
import { startDay, accept, defer, decline, settle, closeDay } from '../src/shop-day.js';
import {
  buildSyntheticWorldBase,
  applySyntheticFirstPatrolDelivery,
  applySyntheticHoldDepositAndDraft,
  applySyntheticFollowUpDelivery,
} from '../src/scenarios.js';
import { deepClone } from '../src/utils.js';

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

console.log('\n[Batch 2] Running Six Neighbor Events & Verifiable Conditions Verification (Tasks 5–8)...\n');

// Task 5: 6 events, 6 required NPCs, >=2 no-forging, quiet morning, object + motivation + aftermath + short dialogue
test('Task 5: 6 neighbor events cover all 6 NPCs, >=2 non-forging, quiet morning, concrete object/motivation/aftermath & short lines', () => {
  assert.equal(SIX_NEIGHBOR_EVENTS.length, 6, 'Must define exactly 6 neighbor events');
  const npcIds = new Set(SIX_NEIGHBOR_EVENTS.map((e) => e.npcId));
  for (const requiredNpc of ['maeve', 'baker', 'bran', 'nora', 'eileen', 'barkeep']) {
    assert.ok(npcIds.has(requiredNpc), `Missing required NPC event for ${requiredNpc}`);
  }

  const nonForgingCount = SIX_NEIGHBOR_EVENTS.filter((e) => e.requiresForging === false).length;
  assert.ok(nonForgingCount >= 2, `Expected >=2 non-forging events, got ${nonForgingCount}`);

  const quietMorningCount = SIX_NEIGHBOR_EVENTS.filter((e) => e.isQuietMorning === true).length;
  assert.ok(quietMorningCount >= 1, 'Must preserve at least one quiet morning beat');

  const categories = new Set(SIX_NEIGHBOR_EVENTS.map((e) => e.category));
  for (const cat of ['borrow', 'repair', 'specific_sword', 'custody']) {
    assert.ok(categories.has(cat), `Missing verifiable condition category: ${cat}`);
  }

  for (const ev of SIX_NEIGHBOR_EVENTS) {
    assert.ok(ev.concreteObject?.id && ev.concreteObject?.name, `${ev.eventId} missing concreteObject`);
    assert.ok(typeof ev.motivation === 'string' && ev.motivation.length >= 10, `${ev.eventId} missing motivation`);
    assert.ok(typeof ev.aftermath === 'string' && ev.aftermath.length >= 10, `${ev.eventId} missing aftermath`);
    assert.ok(typeof ev.narrativeFallback === 'string' && ev.narrativeFallback.length > 0, `${ev.eventId} missing narrativeFallback`);
    assert.ok(ev.dialogue.opening.length >= 1 && ev.dialogue.opening.length <= MAX_LINES_PER_NODE, `${ev.eventId} opening exceeds 2 lines`);
    for (const [k, lines] of Object.entries(ev.dialogue.revisitByChoice || {})) {
      assert.ok(lines.length >= 1 && lines.length <= MAX_LINES_PER_NODE, `${ev.eventId} revisit[${k}] exceeds 2 lines`);
      for (const line of lines) {
        assert.ok(line.length <= 68, `${ev.eventId} line too long (${line.length} chars): ${line}`);
      }
    }
  }
});

// Task 6: All 4 condition types verified + obtainable materials only + unknown materials deferred + narrative fallback
test('Task 6: Borrow, custody, repair, specific_sword verifiable conditions + obtainable-only materials & narrative fallback', () => {
  const world = applySyntheticFirstPatrolDelivery(buildSyntheticWorldBase());
  let journal = startDay(world, createShopJournal({ seed: 601 })).journal;
  const shopDay = getShopDay(world, journal);

  // Borrow: single-copy guard
  assert.equal(verifyBorrowCondition(world, journal, { phase: 'accept', objectId: 'shop_brass_ruler', borrowerNpcId: 'nora' }).ok, true);
  assert.equal(verifyBorrowCondition(world, journal, { phase: 'settle', objectId: 'shop_brass_ruler', borrowerNpcId: 'nora' }).reason, 'no_active_loan');
  const lendRes = accept(world, journal, 'evt-nora-ink-measure', { choiceId: 'lend_ruler' });
  assert.equal(lendRes.ok, true);
  assert.equal(verifyBorrowCondition(world, lendRes.journal, { phase: 'accept', objectId: 'shop_brass_ruler', borrowerNpcId: 'nora' }).reason, 'object_already_loaned');
  assert.equal(verifyBorrowCondition(world, lendRes.journal, { phase: 'settle', objectId: 'shop_brass_ruler', borrowerNpcId: 'bran' }).reason, 'borrower_mismatch');
  assert.equal(verifyBorrowCondition(world, lendRes.journal, { phase: 'settle', objectId: 'shop_brass_ruler', borrowerNpcId: 'nora' }).ok, true);

  // Custody: single-owner guard
  assert.equal(verifyCustodyCondition(world, journal, { phase: 'accept', objectId: 'bakery_oven_peel', ownerNpcId: 'baker' }).ok, true);
  const custRes = accept(world, journal, 'evt-baker-quiet-bread', { choiceId: 'accept_custody' });
  assert.equal(custRes.ok, true);
  assert.equal(verifyCustodyCondition(world, custRes.journal, { phase: 'accept', objectId: 'bakery_oven_peel', ownerNpcId: 'baker' }).reason, 'object_already_in_custody');
  assert.equal(verifyCustodyCondition(world, custRes.journal, { phase: 'settle', objectId: 'bakery_oven_peel', ownerNpcId: 'maeve' }).reason, 'custody_owner_mismatch');
  assert.equal(verifyCustodyCondition(world, custRes.journal, { phase: 'settle', objectId: 'bakery_oven_peel', ownerNpcId: 'baker' }).ok, true);

  // Repair: obtainable materials OK, unknown Stage 4-6 materials deferred, shortage allows defer/decline/narrative fallback
  for (const ev of SIX_NEIGHBOR_EVENTS) {
    if (ev.materialCost) {
      for (const matId of Object.keys(ev.materialCost)) {
        assert.ok(OBTAINABLE_MATERIAL_IDS.includes(matId), `Event ${ev.eventId} uses non-obtainable material ${matId}`);
      }
    }
  }
  for (const unknownMat of ['starChimeSteel', 'dragonHeart', 'obsidian']) {
    assert.ok(DEFERRED_UNKNOWN_MATERIAL_IDS.includes(unknownMat));
    const chk = verifyRepairCondition(world, journal, shopDay, { requiredMaterials: { [unknownMat]: 1 } });
    assert.equal(chk.ok, false);
    assert.equal(chk.reason, 'unobtainable_material_deferred');
  }
  const narrativeChk = verifyRepairCondition(world, journal, shopDay, { narrativeOnly: true });
  assert.equal(narrativeChk.ok, true);
  assert.equal(narrativeChk.reason, 'narrative_fallback_ok');
});

// Task 7: Strict first patrol sword rejection of ALL impostors + shortage defer/decline
test('Task 7: Strict first patrol sword validation rejects old sword, consigned, equipped, training blank, follow-up & bare flag; shortage allows defer/decline', () => {
  // Build rich world with EVERY impostor sword class + real first patrol sword + real follow-up sword
  let world = buildSyntheticWorldBase();
  world = applySyntheticFirstPatrolDelivery(world, { steel: 1, handle: 'wood' });
  world = applySyntheticHoldDepositAndDraft(world);
  world = applySyntheticFollowUpDelivery(world);

  // Add consigned sword, equipped:bran sword, unformed training blank, and warehouse sword
  world.items['sw-impostor-consigned'] = {
    itemId: 'sw-impostor-consigned', kind: 'sword', label: '寄售剑', formed: true, owner: 'consigned:guild', weight: 12, handle: 'wood',
  };
  world.items['sw-impostor-equipped-bran'] = {
    itemId: 'sw-impostor-equipped-bran', kind: 'sword', label: '布兰佩戴剑', formed: true, owner: 'equipped:bran', weight: 14, handle: 'leather',
  };
  world.items['sw-impostor-training'] = {
    itemId: 'sw-impostor-training', kind: 'sword', label: '训练坯', formed: false, isTrainingBlank: true, owner: 'sold:hark', weight: 11, handle: 'wood',
  };
  world.items['sw-impostor-warehouse'] = {
    itemId: 'sw-impostor-warehouse', kind: 'sword', label: '现货剑', formed: true, owner: 'warehouse', weight: 12, handle: 'wood',
  };

  // Real first patrol sword passes all 5 checks
  const okRes = verifyFirstPatrolSword(world, 'sw-forged-p01-patrol-01');
  assert.equal(okRes.ok, true);
  assert.equal(okRes.orderId, 'order-small-guild-01');
  assert.equal(okRes.buyerId, 'hark');
  assert.equal(okRes.wielderId, 'eileen');
  assert.ok(okRes.receiptNo && okRes.ledgerId);

  // Every impostor MUST fail with exact reason!
  assert.equal(verifyFirstPatrolSword(world, 'sw-starter-01').reason, 'old_starter_sword');
  assert.equal(verifyFirstPatrolSword(world, 'sw-impostor-consigned').reason, 'consigned_sword');
  assert.equal(verifyFirstPatrolSword(world, 'sw-impostor-equipped-bran').reason, 'equipped_sword');
  assert.equal(verifyFirstPatrolSword(world, 'sw-impostor-training').reason, 'unformed_training_blank');
  assert.equal(verifyFirstPatrolSword(world, 'sw-forged-p01-followup-02').reason, 'followup_order_not_first');
  assert.equal(verifyFirstPatrolSword(world, 'sw-impostor-warehouse').reason, 'warehouse_unsold_sword');

  // Bare flag world without real receipt/ledger fails!
  const flagWorld = buildSyntheticWorldBase();
  flagWorld.social.smallGuild.smallOrderDone = true;
  flagWorld.chapter1.smallGuildDoorSignChanged = true;
  assert.equal(verifyFirstPatrolSword(flagWorld).ok, false);
  assert.equal(verifyFirstPatrolSword(flagWorld).reason, 'unverified_flag_only');

  // Shortage test: zero iron world -> accepting iron repair fails cleanly & allows defer OR decline OR narrative fallback!
  const dryWorld = buildSyntheticWorldBase();
  dryWorld.warehouseMaterials.iron = 0;
  dryWorld.bag.slots = dryWorld.bag.slots.map(() => null);
  dryWorld.materials.iron = 0;
  const j0 = startDay(dryWorld, createShopJournal({ seed: 707 })).journal;

  const failAcc = accept(dryWorld, j0, 'evt-bran-cart-buckle', { choiceId: 'repair_buckle_iron' });
  assert.equal(failAcc.ok, false);
  assert.equal(failAcc.reason, 'insufficient_materials');
  assert.equal(failAcc.canDeferOrDecline, true);
  assert.deepEqual(failAcc.missing, [{ matId: 'iron', need: 2, have: 0, lack: 2 }]);

  const defRes = defer(dryWorld, j0, 'evt-bran-cart-buckle', { reason: 'short_on_iron' });
  assert.equal(defRes.ok, true);
  assert.equal(defRes.eventState.status, 'deferred');

  const decRes = decline(dryWorld, j0, 'evt-bran-cart-buckle', { reason: 'short_on_iron' });
  assert.equal(decRes.ok, true);
  assert.equal(decRes.eventState.status, 'declined');

  const narRes = accept(dryWorld, j0, 'evt-bran-cart-buckle', { choiceId: 'repair_buckle_narrative' });
  assert.equal(narRes.ok, true);
  const narSet = settle(dryWorld, narRes.journal, 'evt-bran-cart-buckle');
  assert.equal(narSet.ok, true);
  assert.equal(narSet.intents.some((i) => i.kind === 'request_upstream_material_consume'), false);
});

// Task 8: >=2 choices + distinct revisit dialogue diffs + <=2 short lines + relationship boundaries guarded
test('Task 8: Each event offers >=2 choices with distinct revisit dialogues, <=2 lines/node & respects guild/relationship boundaries', () => {
  const world = applySyntheticFirstPatrolDelivery(buildSyntheticWorldBase());
  const forbiddenTerms = ['结婚', '告白', '恋爱', '必须加入街灯', '打倒金狮', '星鸣钢配方', '强行出战'];

  for (const ev of SIX_NEIGHBOR_EVENTS) {
    const acceptChoices = ev.choices.filter((c) => c.kind === 'accept');
    assert.ok(acceptChoices.length >= 2, `${ev.eventId} must offer >=2 distinct accept/action choices`);
    assert.ok(ev.choices.some((c) => c.kind === 'defer'), `${ev.eventId} must offer defer`);
    assert.ok(ev.choices.some((c) => c.kind === 'decline'), `${ev.eventId} must offer decline`);

    // Test choice A vs choice B vs decline revisit differences
    const baseJ = startDay(world, createShopJournal({ seed: 808 })).journal;
    const jA = settle(world, accept(world, baseJ, ev.eventId, { choiceId: acceptChoices[0].choiceId }).journal, ev.eventId).journal;
    const jB = settle(world, accept(world, baseJ, ev.eventId, { choiceId: acceptChoices[1].choiceId }).journal, ev.eventId).journal;
    const jD = decline(world, baseJ, ev.eventId).journal;

    const revA = getEventRevisitDialogue(world, jA, ev.eventId);
    const revB = getEventRevisitDialogue(world, jB, ev.eventId);
    const revD = getEventRevisitDialogue(world, jD, ev.eventId);

    assert.ok(revA.lineCount >= 1 && revA.lineCount <= MAX_LINES_PER_NODE);
    assert.ok(revB.lineCount >= 1 && revB.lineCount <= MAX_LINES_PER_NODE);
    assert.ok(revD.lineCount >= 1 && revD.lineCount <= MAX_LINES_PER_NODE);
    assert.notEqual(revA.lines.join('|'), revB.lines.join('|'), `${ev.eventId} choice A and B must yield distinct revisit lines`);
    assert.notEqual(revA.lines.join('|'), revD.lines.join('|'), `${ev.eventId} accept and decline must yield distinct revisit lines`);

    // Check forbidden boundary violations across all texts
    const allText = [ev.motivation, ev.aftermath, ...revA.lines, ...revB.lines, ...revD.lines].join(' ');
    for (const bad of forbiddenTerms) {
      assert.ok(!allText.includes(bad), `${ev.eventId} violated relationship boundary with "${bad}"`);
    }
  }

  // Nora MUST NOT mention lamp sketch if noraDrawnMap !== true!
  const noMapWorld = deepClone(world);
  noMapWorld.chapter1.noraDrawnMap = false;
  const jNoMap = settle(noMapWorld, accept(noMapWorld, startDay(noMapWorld, createShopJournal()).journal, 'evt-nora-ink-measure', { choiceId: 'lend_ruler' }).journal, 'evt-nora-ink-measure').journal;
  const noraNoMapRev = getEventRevisitDialogue(noMapWorld, jNoMap, 'evt-nora-ink-measure');
  assert.ok(!noraNoMapRev.lines.join('').includes('小灯'), 'Nora must not fabricate lamp sketch when noraDrawnMap is false');
});

const failed = checks.filter((c) => !c.pass);
console.log(`\n[Batch 2 Summary] ${checks.length - failed.length}/${checks.length} passed.`);
if (failed.length > 0) {
  process.exit(1);
}
