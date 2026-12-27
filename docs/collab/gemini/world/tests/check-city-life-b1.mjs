// Batch 1 (L01–L04): Pure Read-Only Single-Source-of-Truth Queries & P00 Two-Room Display State Regression.
// Runs directly in Node (zero DOM/localStorage needed) to verify ALL L01–L04 invariants & edge cases:
//   1. Never met -> royal-hall/register='plain', lamp-backroom/rack='empty'
//   2. Greven both replies ('polite_wait' & 'firm_self') -> 'pencilled'; leave early -> 'plain'
//   3. Self-discovered alley / Nora declined -> Nora never claims she drew a map!
//   4. Deferred Maeve / accepted slip not delivered / deposit held / boolean-only flag -> rack stays 'empty'
//   5. Real verified order-small-guild-01 -> rack='delivered', signer=hark, wielder=eileen, exact orderId+itemId+ledgerId
//   6. Two different qualified swords -> distinctly different grounded Eileen usage feels; missing fields -> conservative fallback
//   7. Veteran high-rank save skipping cold shoulder -> register='plain', veteranSkipped=true
//   8. Colliding receiptNo across different swords/orders -> resolves strictly by orderId+itemId+ledgerId!
//   9. Broken links (missing item, missing ledger, owner mismatch) & conflicting duplicate receipts -> conservative empty/plain
//  10. Follow-up deposit order (held / refunded / settled) & Big Guild coop (invited / declined / accepted / settled) NEVER swap first sword!
//  11. Repeated queries NEVER mutate input state (deep JSON byte-identical)!

import assert from 'node:assert/strict';
import {
  ROOMS_SCHEMA_VERSION,
  ROOM_DISPLAY_FIELD_SPEC,
  ROOM_DISPLAY_SAMPLES,
  verifyOrderDelivery,
  querySmallGuildFollowUpFacts,
  queryGuildRoomDisplays,
  describePatrolSwordFeel,
  queryAcquaintanceDialogues,
  queryCityLifeSummary,
} from '../src/city-life-facts.js';
import { createDefaultWorldState, sanitizeWorldState } from '../src/state.js';

function makeDeliveredSmallGuildState({
  itemId = 'sw-patrol-a',
  ledgerId = 'led-10',
  receiptNo = 'OD-4242',
  weight = 11,
  handle = 'wood',
  grade = 2,
  customName = '晨炉·巡风',
  makerMark = '艾拉·燕羽炉印',
  quenchScore = 82,
  honeScore = 0,
  materialCounts = { iron: 8, steel: 2 },
  grevenAsked = true,
  grevenResponse = 'polite_wait',
  noraDrawnMap = true,
  noraDeclined = false,
} = {}) {
  const s = createDefaultWorldState();
  s.smith.name = '艾拉';
  s.smith.licensed = true;
  s.chapter1.grevenAsked = grevenAsked;
  s.chapter1.grevenResponse = grevenResponse;
  s.chapter1.noraDrawnMap = noraDrawnMap;
  s.chapter1.noraDeclined = noraDeclined;
  s.chapter1.maeveMet = true;
  s.chapter1.smallGuildDoorSignChanged = true;
  s.chapter1.smallGuildProofReceiptNo = receiptNo;
  s.social.smallGuild.smallOrderAccepted = true;
  s.social.smallGuild.smallOrderDone = true;
  s.social.smallGuild.depositUnlocked = true;
  s.social.smallGuild.growthTier = 1;
  s.items[itemId] = {
    itemId,
    kind: 'sword',
    patternId: 'standard',
    customName,
    label: `手打${materialCounts.steel || 2}钢${materialCounts.iron || 8}铁 · 精品剑`,
    creatorId: 'smith-1',
    creatorName: '艾拉',
    makerMark,
    grade,
    handle,
    weight,
    steel: materialCounts.steel || 2,
    formed: true,
    owner: 'sold:hark',
    firstWielder: '艾琳（城防巡防）',
    materialCounts,
    technique: { quenchScore, honeScore },
  };
  s.ledger.push({
    id: ledgerId,
    seq: s.ledger.length,
    delta: 108,
    balance: s.gold + 108,
    kind: 'order_delivery',
    label: '小公会巡防单成交',
    refId: 'order-small-guild-01',
  });
  s.gold += 108;
  s.receipts.push({
    receiptNo,
    orderId: 'order-small-guild-01',
    itemId,
    itemLabel: customName,
    makerMark,
    buyerId: 'hark',
    buyerName: '巡防队长·哈克',
    buyerOrg: '铁炉互助会',
    wielderId: 'eileen',
    wielderName: '艾琳（城防巡防）',
    baseGold: 98,
    tipGold: 10,
    grossTotal: 108,
    depositDeducted: 0,
    paidGold: 108,
    ledgerId,
  });
  return s;
}

// 0) Schema & samples sanity (L03)
assert.equal(ROOMS_SCHEMA_VERSION, 'p00-rooms-v1');
assert.equal(ROOM_DISPLAY_FIELD_SPEC.rooms['royal-hall'].doorKey, 'guild');
assert.equal(ROOM_DISPLAY_FIELD_SPEC.rooms['lamp-backroom'].doorKey, 'lamp-guild');
assert.equal(ROOM_DISPLAY_SAMPLES.blank.byKey['royal-hall/register'].state, 'plain');
assert.equal(ROOM_DISPLAY_SAMPLES.blank.byKey['lamp-backroom/rack'].state, 'empty');
assert.equal(ROOM_DISPLAY_SAMPLES.delivered.byKey['royal-hall/register'].state, 'pencilled');
assert.equal(ROOM_DISPLAY_SAMPLES.delivered.byKey['lamp-backroom/rack'].state, 'delivered');
assert.equal(ROOM_DISPLAY_SAMPLES.delivered.byKey['lamp-backroom/rack'].itemId, 'sw-sample-patrol-01');

// 1) Never met
{
  const s = createDefaultWorldState();
  const rooms = queryGuildRoomDisplays(s);
  const dlg = queryAcquaintanceDialogues(s);
  assert.equal(rooms.byKey['royal-hall/register'].state, 'plain', 'L04: Never met -> register plain');
  assert.equal(rooms.byKey['lamp-backroom/rack'].state, 'empty', 'L04: Never met -> rack empty');
  assert.equal(dlg.eileen.hasDeliveredSword, false, 'L04: Never met -> Eileen no forged sword');
  assert.equal(dlg.greven.hasWorkMemory, false, 'L04: Never met -> Greven no fabricated work memory');
  assert.equal(dlg.nora.line, null, 'L04: Never met -> Nora no fabricated line');
}

// 2) Greven both replies + leave early
{
  for (const resp of ['polite_wait', 'firm_self']) {
    const s = createDefaultWorldState();
    s.chapter1.grevenAsked = true;
    s.chapter1.grevenResponse = resp;
    const reg = queryGuildRoomDisplays(s).byKey['royal-hall/register'];
    assert.equal(reg.state, 'pencilled', `L04: Greven reply ${resp} -> pencilled`);
    assert.equal(reg.responseKind, resp);
  }
  const sLeft = createDefaultWorldState();
  sLeft.chapter1.grevenAsked = false;
  sLeft.chapter1.grevenResponse = 'left_early';
  assert.equal(queryGuildRoomDisplays(sLeft).byKey['royal-hall/register'].state, 'plain', 'L04: Leave early -> plain');
}

// 3) Self-discovered alley / Nora declined / never met Greven
{
  const sSelf = makeDeliveredSmallGuildState({ grevenAsked: false, grevenResponse: null, noraDrawnMap: false, noraDeclined: false });
  const dlgSelf = queryAcquaintanceDialogues(sSelf);
  const roomsSelf = queryGuildRoomDisplays(sSelf);
  assert.equal(roomsSelf.byKey['royal-hall/register'].state, 'plain', 'L04: Self-discovery without Greven -> register plain');
  assert.equal(roomsSelf.byKey['lamp-backroom/rack'].state, 'delivered', 'L04: Self-discovery real delivery -> rack delivered');
  assert.ok(dlgSelf.greven.line.includes('未曾在候补簿'), 'L07: Greven does not invent waitlist entry when never asked');
  assert.equal(dlgSelf.nora.participatedInLampSketch, false, 'L07: Nora does not claim drawing lantern sketch');
  assert.ok(!dlgSelf.nora.line.includes('画的那盏小灯'), 'L07: Nora speech omits sketch she never drew');

  const sDecl = makeDeliveredSmallGuildState({ grevenAsked: true, grevenResponse: 'firm_self', noraDrawnMap: false, noraDeclined: true });
  const dlgDecl = queryAcquaintanceDialogues(sDecl);
  assert.equal(dlgDecl.nora.declinedByPlayer, true);
  assert.ok(dlgDecl.nora.line.includes('自己逛逛') && !dlgDecl.nora.line.includes('画的那盏小灯'), 'L07: Nora respects declined directions');
}

// 4) Deferred Maeve, accepted slip not delivered, deposit held without first delivery, boolean-only flag -> ALL stay empty!
{
  const sDefer = createDefaultWorldState();
  sDefer.chapter1.maeveMet = true;
  sDefer.chapter1.maeveDecision = 'deferred';
  assert.equal(queryGuildRoomDisplays(sDefer).byKey['lamp-backroom/rack'].state, 'empty', 'L04: Deferred -> rack empty');

  const sAccepted = createDefaultWorldState();
  sAccepted.social.smallGuild.smallOrderAccepted = true;
  sAccepted.forge.orderStates['order-small-guild-01'] = 'carried';
  assert.equal(queryGuildRoomDisplays(sAccepted).byKey['lamp-backroom/rack'].state, 'empty', 'L04: Accepted undelivered -> rack empty');

  const sBoolOnly = createDefaultWorldState();
  sBoolOnly.social.smallGuild.smallOrderDone = true;
  sBoolOnly.chapter1.smallGuildDoorSignChanged = true;
  sBoolOnly.chapter1.smallGuildProofReceiptNo = 'OD-9999';
  const rBool = queryGuildRoomDisplays(sBoolOnly).byKey['lamp-backroom/rack'];
  assert.equal(rBool.state, 'empty', 'L04/ROOMS: Bare boolean flags WITHOUT receipt+item+ledger MUST NOT show delivered!');
  assert.equal(rBool.reason, 'unverified_flag_only');
}

// 5 & 6) Verified real delivery + two distinct qualified swords + missing optional fields conservative fallback
{
  const sA = makeDeliveredSmallGuildState({
    itemId: 'sw-light-wood',
    weight: 10.5,
    handle: 'wood',
    quenchScore: 84,
    honeScore: 0,
    customName: '青岚·巡风',
  });
  const sB = makeDeliveredSmallGuildState({
    itemId: 'sw-sturdy-leather',
    weight: 14,
    handle: 'leather',
    quenchScore: 40,
    honeScore: 86,
    materialCounts: { iron: 6, steel: 4 },
    customName: '铁壁·守誓',
  });
  const fA = verifyOrderDelivery(sA, 'order-small-guild-01');
  const fB = verifyOrderDelivery(sB, 'order-small-guild-01');
  assert.equal(fA.verified, true);
  assert.equal(fA.buyerId, 'hark', 'L01: Signer is hark');
  assert.equal(fA.wielderId, 'eileen', 'L01: Wielder is eileen');
  const feelA = describePatrolSwordFeel(fA);
  const feelB = describePatrolSwordFeel(fB);
  assert.equal(feelA.weightBand, 'light');
  assert.equal(feelA.handleKey, 'wood');
  assert.equal(feelB.weightBand, 'sturdy');
  assert.equal(feelB.handleKey, 'leather');
  assert.notEqual(feelA.summary, feelB.summary, 'L06: Two different qualified swords yield distinctly different feedback!');

  // Missing optional fields -> conservative feedback without fabricating weight/handle
  const sSparse = makeDeliveredSmallGuildState({ itemId: 'sw-sparse' });
  delete sSparse.items['sw-sparse'].weight;
  delete sSparse.items['sw-sparse'].handle;
  delete sSparse.items['sw-sparse'].technique;
  delete sSparse.items['sw-sparse'].materialCounts;
  const fSparse = verifyOrderDelivery(sSparse, 'order-small-guild-01');
  assert.equal(fSparse.verified, true);
  assert.equal(fSparse.weight, null);
  assert.equal(fSparse.handle, null);
  const feelSparse = describePatrolSwordFeel(fSparse);
  assert.equal(feelSparse.hasSpecificFeel, false);
  assert.ok(!feelSparse.summary.includes('null') && !feelSparse.summary.includes('undefined'), 'L02/L06: No fabricated values on sparse item');
}

// 7) Veteran high-rank save skipping cold shoulder
{
  const sVet = createDefaultWorldState();
  sVet.guild.rank = 'B';
  sVet.westCart.cleared = true;
  sVet.chapter1.skippedForVeteran = true;
  sVet.chapter1.grevenAsked = false;
  const reg = queryGuildRoomDisplays(sVet).byKey['royal-hall/register'];
  assert.equal(reg.state, 'plain', 'L04/ROOMS: Veteran skip stays plain (no fabricated encounter)');
  assert.equal(reg.veteranSkipped, true);
}

// 8) Colliding receiptNo across DIFFERENT swords/orders!
{
  const sCol = makeDeliveredSmallGuildState({ itemId: 'sw-real-eileen', ledgerId: 'led-sg1', receiptNo: 'OD-7777', customName: '晨炉·巡风' });
  // Add an earlier order with the EXACT SAME display receiptNo 'OD-7777' and a DIFFERENT sword!
  sCol.items['sw-other-heavy'] = {
    itemId: 'sw-other-heavy',
    kind: 'sword',
    label: '重型破壳剑',
    customName: '破石·重锋',
    makerMark: '艾拉·燕羽炉印',
    formed: true,
    owner: 'sold:bran',
    weight: 16,
    handle: 'leather',
  };
  sCol.ledger.unshift({ id: 'led-hb1', seq: 1, delta: 184, balance: 264, kind: 'order_delivery', refId: 'order-heavy-breaker-01' });
  sCol.receipts.unshift({
    receiptNo: 'OD-7777',
    orderId: 'order-heavy-breaker-01',
    itemId: 'sw-other-heavy',
    itemLabel: '破石·重锋',
    makerMark: '艾拉·燕羽炉印',
    buyerId: 'bran',
    buyerName: '布兰',
    wielderId: 'bran',
    wielderName: '布兰',
    paidGold: 184,
    ledgerId: 'led-hb1',
  });
  const sgFact = verifyOrderDelivery(sCol, 'order-small-guild-01');
  assert.equal(sgFact.verified, true, 'L02/L04: Same receiptNo on another order does NOT confuse order-small-guild-01');
  assert.equal(sgFact.itemId, 'sw-real-eileen', 'Resolves exact Eileen patrol sword by orderId+itemId+ledgerId');
  assert.equal(sgFact.ledgerId, 'led-sg1');
  assert.equal(sgFact.itemName, '晨炉·巡风');
}

// 9) Broken links & conflicting records -> conservative empty + zero state mutation!
{
  // 9a: Missing item
  const sNoItem = makeDeliveredSmallGuildState({ itemId: 'sw-gone' });
  delete sNoItem.items['sw-gone'];
  assert.equal(verifyOrderDelivery(sNoItem, 'order-small-guild-01').verified, false);
  assert.equal(verifyOrderDelivery(sNoItem, 'order-small-guild-01').reason, 'missing_item');
  assert.equal(queryGuildRoomDisplays(sNoItem).byKey['lamp-backroom/rack'].state, 'empty');

  // 9b: Missing ledger
  const sNoLed = makeDeliveredSmallGuildState({ ledgerId: 'led-missing' });
  sNoLed.ledger = sNoLed.ledger.filter((e) => e.id !== 'led-missing');
  assert.equal(verifyOrderDelivery(sNoLed, 'order-small-guild-01').reason, 'missing_ledger');
  assert.equal(queryGuildRoomDisplays(sNoLed).byKey['lamp-backroom/rack'].state, 'empty');

  // 9c: Owner mismatch (item still in warehouse or sold to someone else)
  const sBadOwner = makeDeliveredSmallGuildState({ itemId: 'sw-wrong-owner' });
  sBadOwner.items['sw-wrong-owner'].owner = 'warehouse';
  assert.equal(verifyOrderDelivery(sBadOwner, 'order-small-guild-01').reason, 'owner_mismatch');
  assert.equal(queryGuildRoomDisplays(sBadOwner).byKey['lamp-backroom/rack'].state, 'empty');

  // 9d: Conflicting duplicate receipts for same orderId pointing to different swords
  const sDup = makeDeliveredSmallGuildState({ itemId: 'sw-1', ledgerId: 'led-1' });
  sDup.receipts.push({ ...sDup.receipts[0], itemId: 'sw-2', ledgerId: 'led-2' });
  assert.equal(verifyOrderDelivery(sDup, 'order-small-guild-01').status, 'conflict');
  assert.equal(queryGuildRoomDisplays(sDup).byKey['lamp-backroom/rack'].state, 'empty');

  // 9e: Ledger refId points to a different order
  const sBadLedRef = makeDeliveredSmallGuildState({ ledgerId: 'led-ref-bad' });
  sBadLedRef.ledger.find((e) => e.id === 'led-ref-bad').refId = 'order-white-feather-01';
  assert.equal(verifyOrderDelivery(sBadLedRef, 'order-small-guild-01').reason, 'ledger_order_mismatch');
  assert.equal(queryGuildRoomDisplays(sBadLedRef).byKey['lamp-backroom/rack'].state, 'empty');
}

// 10) Follow-up deposit order (held -> refunded -> settled) & Big Guild coop NEVER overwrite first patrol sword!
{
  const s = makeDeliveredSmallGuildState({ itemId: 'sw-first-patrol', ledgerId: 'led-first', receiptNo: 'OD-1001', customName: '首单·守城' });
  // Held deposit (+35g)
  s.ledger.push({ id: 'led-dep-take', seq: 2, delta: 35, balance: s.gold + 35, kind: 'small_guild_deposit', refId: 'sg-deposit-take-1' });
  s.social.smallGuild.depositActive = { orderId: 'order-small-guild-deposit-01', seq: 1, amount: 35, ledgerId: 'led-dep-take', status: 'held' };
  let rack = queryGuildRoomDisplays(s).byKey['lamp-backroom/rack'];
  assert.equal(rack.state, 'delivered');
  assert.equal(rack.itemId, 'sw-first-patrol');
  assert.equal(rack.followUp.depositStatus, 'held');
  assert.equal(rack.followUp.depositItemId, null, 'L11: Held deposit is NOT settled yet');

  // Refunded deposit (-35g)
  s.ledger.push({ id: 'led-dep-ref', seq: 3, delta: -35, balance: s.gold, kind: 'small_guild_deposit_refund', refId: 'sg-deposit-refund-1' });
  s.social.smallGuild.depositActive = { ...s.social.smallGuild.depositActive, status: 'refunded', refundLedgerId: 'led-dep-ref' };
  rack = queryGuildRoomDisplays(s).byKey['lamp-backroom/rack'];
  assert.equal(rack.followUp.depositStatus, 'refunded');
  assert.equal(rack.itemId, 'sw-first-patrol', 'L11: Refund keeps first sword intact');

  // Settled follow-up deposit order with a SECOND sword -> primary rack STILL points to FIRST sword!
  s.items['sw-second-followup'] = {
    itemId: 'sw-second-followup',
    kind: 'sword',
    customName: '续单·精钢',
    label: '手打2钢8铁 · 精品皮柄剑',
    makerMark: '艾拉·燕羽炉印',
    formed: true,
    owner: 'sold:hark',
    weight: 12,
    handle: 'leather',
    grade: 2,
  };
  s.ledger.push({ id: 'led-dep-clear', seq: 4, delta: 109, balance: s.gold + 109, kind: 'order_delivery', refId: 'order-small-guild-deposit-01' });
  s.receipts.push({
    receiptNo: 'OD-2002',
    orderId: 'order-small-guild-deposit-01',
    itemId: 'sw-second-followup',
    itemLabel: '续单·精钢',
    makerMark: '艾拉·燕羽炉印',
    buyerId: 'hark',
    buyerName: '巡防队长·哈克',
    wielderId: 'eileen',
    wielderName: '艾琳（城防巡防）',
    paidGold: 109,
    depositDeducted: 35,
    ledgerId: 'led-dep-clear',
  });
  s.social.smallGuild.depositOrdersCompleted = 1;
  s.social.smallGuild.bigGuildInvited = true;
  s.social.smallGuild.growthTier = 2;

  rack = queryGuildRoomDisplays(s).byKey['lamp-backroom/rack'];
  assert.equal(rack.itemId, 'sw-first-patrol', 'L11: Settled follow-up NEVER swaps primary first-order sword!');
  assert.equal(rack.ledgerId, 'led-first');
  assert.equal(rack.followUp.depositStatus, 'settled');
  assert.equal(rack.followUp.depositItemId, 'sw-second-followup');
  assert.equal(rack.followUp.bigGuildCoopStatus, 'invited');
}

// 11) Repeated reads NEVER mutate original state + sanitizeWorldState preserves legacy v1 saves
{
  const s = makeDeliveredSmallGuildState();
  const before = JSON.stringify(s);
  for (let i = 0; i < 10; i++) {
    verifyOrderDelivery(s, 'order-small-guild-01');
    querySmallGuildFollowUpFacts(s);
    queryGuildRoomDisplays(s);
    queryAcquaintanceDialogues(s);
    queryCityLifeSummary(s);
  }
  assert.equal(JSON.stringify(s), before, 'L04: Repeated read-only queries left state 100% byte-identical!');

  // Legacy v1 save without `cityLife` sanitizes cleanly while preserving existing gold, receipts & items
  const legacy = JSON.parse(before);
  delete legacy.cityLife;
  const { state: clean, unrecoverableConflict } = sanitizeWorldState(legacy);
  assert.equal(unrecoverableConflict, null);
  assert.equal(clean.gold, s.gold);
  assert.equal(clean.cityLife.eileenMet, false);
  assert.equal(queryGuildRoomDisplays(clean).byKey['lamp-backroom/rack'].state, 'delivered');
}

console.log('  ✅ PASS  City-Life Batch 1 (L01–L04: read-only facts, ROOMS.md two-room states, colliding receiptNo, broken/conflicting guards, follow-up preservation & immutability)');
