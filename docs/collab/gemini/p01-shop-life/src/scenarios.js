// Task 4: Fixed-Seed 3-Day Standalone Scenarios Generator.
// Demonstrates:
//   1. `standard_first_work_and_trade` (seed 1001): Day 1 Bran repair + first patrol sword -> voluntary close ->
//      Day 2 quiet morning + 35g deposit held + unfinished draft + custody carried overnight -> Day 3 settle & decline Big Guild.
//   2. `patrol_before_greven` (seed 2002): Player finishes Small Guild patrol sword BEFORE ever meeting Greven ->
//      Day 2 meets Greven (grounded order-independent progression) -> Day 3 cross-verified revisit & rest.
//   3. `quiet_shop_no_tasks` (seed 3003): Operating all 3 days with zero accepted tasks / deferring & resting freely.
//   4. `carryover_and_clock_tamper` (seed 4004): Verifies held deposit, unfinished draft, notebook, commitments across
//      reload, tab background, +72h/-48h system clock jumps, auto-close rejection, and deposit refund reconciliation.
//
// NOTE: All world states built here are SYNTHETIC FIXTURES for isolated simulation; real game storage is NEVER touched.

import { createDefaultWorldState } from '../../world/src/state.js';
import { ORDER_SLIPS } from '../../world/src/forge-data.js';
import { createShopJournal } from './journal.js';
import { getShopDay } from './shop-facts.js';
import {
  startDay,
  offerJobs,
  accept,
  defer,
  decline,
  settle,
  closeDay,
  handleNonProgressionSignal,
} from './shop-day.js';
import { deepClone } from './utils.js';

export function buildSyntheticWorldBase(overrides = {}) {
  const w = createDefaultWorldState();
  w.smith.licensed = true;
  w.smith.gender = 1;
  w.smith.name = '艾拉';
  w.smith.makerMark = '燕羽炉印';
  return { ...w, ...overrides };
}

/** Pure helper applying a simulated upstream ledger + cash change on a synthetic fixture copy ONLY. */
export function applySyntheticBranRepair(world) {
  const w = deepClone(world);
  const id = `led-bran-${w.nextSeq++}`;
  w.gold += 15;
  w.ledger.push({ id, seq: w.nextSeq - 1, delta: 15, balance: w.gold, kind: 'bran_repair', label: '布兰断剑首单修补（合成场景）', refId: 'bran-repair-once' });
  w.bran.repaired = true;
  w.bran.repairFeePaid = true;
  w.bran.repairLedgerId = id;
  w.bran.state = 'atSquare';
  w.smith.signboardHung = true;
  return w;
}

export function applySyntheticFirstPatrolDelivery(world, { steel = 1, handle = 'wood' } = {}) {
  const w = deepClone(world);
  const iron = 10 - steel;
  w.warehouseMaterials.iron = Math.max(0, w.warehouseMaterials.iron - iron);
  w.warehouseMaterials.steel = Math.max(0, w.warehouseMaterials.steel - steel);
  w.materials.iron = w.warehouseMaterials.iron + 5;
  w.materials.steel = w.warehouseMaterials.steel + 2;

  const itemId = 'sw-forged-p01-patrol-01';
  const paid = handle === 'wood' ? 108 : 98;
  const ledgerId = `led-sg1-${w.nextSeq++}`;
  w.gold += paid;
  w.ledger.push({ id: ledgerId, seq: w.nextSeq - 1, delta: paid, balance: w.gold, kind: 'order_delivery', label: '小公会巡防单成交（合成场景）', refId: 'order-small-guild-01' });
  w.items[itemId] = {
    itemId,
    kind: 'sword',
    label: `手打${steel}钢${iron}铁 · 精品${handle === 'wood' ? '木柄' : '皮缠柄'}剑`,
    creatorId: w.smith.smithId,
    creatorName: w.smith.name,
    makerMark: `${w.smith.name}·${w.smith.makerMark}`,
    grade: 2,
    handle,
    weight: 10 + steel,
    steel,
    pureSteel: steel,
    steelEquiv: steel,
    sharpness: 20 + steel * 2,
    toughness: 20 + steel,
    materialCost: 60 + steel * 12,
    materialCounts: { iron, steel },
    formed: true,
    fit: 92,
    technique: { quenchScore: 78, honeScore: 74, keepRidge: false, guardFold: 'standard' },
    owner: 'sold:hark',
    firstWielder: '艾琳（城防巡防）',
    forgeSeq: 1,
  };
  w.forge.forgeCount = 1;
  w.forge.firstIronDone = true;
  w.forge.orderStates['order-small-guild-01'] = 'settled';
  w.social.smallGuild.smallOrderAccepted = true;
  w.social.smallGuild.smallOrderDone = true;
  w.social.smallGuild.depositUnlocked = true;
  w.social.smallGuild.growthTier = 1;
  w.chapter1.maeveMet = true;
  w.chapter1.maeveDecision = 'guided_small_guild';
  w.chapter1.smallGuildDoorSignChanged = true;
  w.chapter1.smallGuildProofReceiptNo = 'OD-1001';
  w.receipts.push({
    receiptNo: 'OD-1001',
    orderId: 'order-small-guild-01',
    itemId,
    itemLabel: w.items[itemId].label,
    creatorId: w.smith.smithId,
    creatorName: w.smith.name,
    makerMark: w.items[itemId].makerMark,
    buyerId: 'hark',
    buyerName: '巡防队长·哈克',
    buyerOrg: '铁炉互助会',
    wielderId: 'eileen',
    wielderName: '艾琳（城防巡防）',
    baseGold: 98,
    tipGold: handle === 'wood' ? 10 : 0,
    grossTotal: paid,
    depositDeducted: 0,
    depositLedgerId: null,
    paidGold: paid,
    ledgerId,
  });
  w.notebook.memories.push({
    id: 'mem-hark-first',
    who: '巡防队长·哈克',
    text: `签收首批巡防剑「${w.items[itemId].label}」，开通订金续单资格。`,
  });
  return w;
}

export function applySyntheticHoldDepositAndDraft(world) {
  const w = deepClone(world);
  const depLedId = `led-dep-${w.nextSeq++}`;
  w.gold += 35;
  w.ledger.push({ id: depLedId, seq: w.nextSeq - 1, delta: 35, balance: w.gold, kind: 'small_guild_deposit', label: '互助会续单订金预收（合成场景）', refId: 'sg-deposit-take-1' });
  w.social.smallGuild.depositSeq = 1;
  w.social.smallGuild.depositActive = {
    orderId: 'order-small-guild-deposit-01',
    seq: 1,
    amount: 35,
    ledgerId: depLedId,
    status: 'held',
  };
  w.forge.activeOrderSlip = { ...ORDER_SLIPS.smallGuildDeposit, slipKey: 'smallGuildDeposit', accepted: true };
  w.forge.orderStates['order-small-guild-deposit-01'] = 'carried';
  w.forge.draftSlots = ['steel', 'steel', 'iron', 'iron', 'iron', 'iron', 'iron', 'iron', 'iron', 'iron'];
  w.forge.draftState = { phase: 'hammer', hits: 4, handle: 'leather' };
  return w;
}

export function applySyntheticDepositRefund(world) {
  const w = deepClone(world);
  const dep = w.social.smallGuild.depositActive;
  const refLedId = `led-depref-${w.nextSeq++}`;
  w.gold -= 35;
  w.ledger.push({ id: refLedId, seq: w.nextSeq - 1, delta: -35, balance: w.gold, kind: 'small_guild_deposit_refund', label: '互助会续单取消退订金（合成场景）', refId: 'sg-deposit-refund-1' });
  w.social.smallGuild.depositActive = { ...dep, status: 'refunded', refundLedgerId: refLedId };
  w.forge.activeOrderSlip = null;
  w.forge.orderStates['order-small-guild-deposit-01'] = 'returned';
  return w;
}

export function applySyntheticFollowUpDelivery(world) {
  const w = deepClone(world);
  const dep = w.social.smallGuild.depositActive;
  const itemId = 'sw-forged-p01-followup-02';
  const netPaid = 109;
  const ledgerId = `led-sg2-${w.nextSeq++}`;
  w.gold += netPaid;
  w.ledger.push({ id: ledgerId, seq: w.nextSeq - 1, delta: netPaid, balance: w.gold, kind: 'order_delivery', label: '互助会订金续单余款结清（合成场景）', refId: 'order-small-guild-deposit-01' });
  w.items[itemId] = {
    itemId,
    kind: 'sword',
    label: '手打2钢8铁 · 精品皮缠柄剑',
    creatorId: w.smith.smithId,
    creatorName: w.smith.name,
    makerMark: `${w.smith.name}·${w.smith.makerMark}`,
    grade: 2,
    handle: 'leather',
    weight: 12,
    steel: 2,
    pureSteel: 2,
    steelEquiv: 2,
    materialCost: 84,
    materialCounts: { iron: 8, steel: 2 },
    formed: true,
    fit: 94,
    owner: 'sold:hark',
    firstWielder: '艾琳（城防巡防）',
    forgeSeq: 2,
  };
  w.forge.forgeCount = 2;
  w.forge.activeOrderSlip = null;
  w.forge.draftSlots = null;
  w.forge.draftState = null;
  w.forge.orderStates['order-small-guild-deposit-01'] = 'settled';
  w.social.smallGuild.depositActive = { ...dep, status: 'settled', settledReceiptNo: 'OD-2002' };
  w.social.smallGuild.depositOrdersCompleted = 1;
  w.social.smallGuild.bigGuildInvited = true;
  w.social.smallGuild.bigGuildCoopDeclined = true;
  w.social.smallGuild.growthTier = 2;
  w.receipts.push({
    receiptNo: 'OD-2002',
    orderId: 'order-small-guild-deposit-01',
    itemId,
    itemLabel: w.items[itemId].label,
    creatorId: w.smith.smithId,
    creatorName: w.smith.name,
    makerMark: w.items[itemId].makerMark,
    buyerId: 'hark',
    buyerName: '巡防队长·哈克',
    buyerOrg: '铁炉互助会',
    wielderId: 'eileen',
    wielderName: '艾琳（城防巡防）',
    baseGold: 130,
    tipGold: 14,
    grossTotal: 144,
    depositDeducted: 35,
    depositLedgerId: dep?.ledgerId || null,
    paidGold: netPaid,
    ledgerId,
  });
  return w;
}

function snapSummary(label, world, journal, extra = {}) {
  const s = getShopDay(world, journal);
  return {
    step: label,
    dayNumber: s.dayNumber,
    phase: s.phase,
    isQuietMorning: s.isQuietMorning,
    operatingWithoutTasks: s.operatingWithoutTasks,
    gold: s.cash.gold,
    cashConserved: s.cash.ok,
    milestones: {
      hasFirstWork: s.milestones.hasFirstWork,
      firstPatrolVerified: s.milestones.firstPatrolVerified,
      patrolBeforeGreven: s.milestones.patrolBeforeGreven,
      followupDepositHeld: s.milestones.followupDepositHeld,
      followupDepositRefunded: s.milestones.followupDepositRefunded,
      followupDepositSettled: s.milestones.followupDepositSettled,
      bigGuildDeclined: s.milestones.bigGuildDeclined,
      crossVerifiedPatrol: s.milestones.crossVerifiedPatrol,
    },
    roomDisplays: {
      registerState: s.roomDisplays.registerState,
      rackState: s.roomDisplays.rackState,
      rackItemId: s.roomDisplays.rackItemId,
    },
    carryOver: {
      depositHeld: s.carryOver.heldDeposit.active,
      depositAmount: s.carryOver.heldDeposit.amount,
      hasDraft: s.carryOver.unfinishedDraft.hasDraft,
      pendingCommitments: s.carryOver.pendingCommitments.map((c) => `${c.eventId}:${c.status}`),
      activeCustody: s.carryOver.activeCustody.map((c) => c.objectId),
      activeLoans: s.carryOver.activeLoans.map((l) => l.objectId),
      journalNotes: s.carryOver.notebook.journalNoteCount,
      worldMemories: s.carryOver.notebook.worldMemoryCount,
    },
    unverifiedFlags: [...s.unverifiedFlags],
    ...extra,
  };
}

export function runThreeDayScenarios(opts = {}) {
  const catalog = opts.catalog;
  const scenarios = [];

  // Scenario A: First work + trade + overnight deposit/draft/custody carry-over + Day 3 settle
  {
    const seed = 1001;
    let world = buildSyntheticWorldBase();
    let journal = createShopJournal({ seed });
    const trace = [];

    let r = startDay(world, journal, { opId: 'a-d1-open' });
    journal = r.journal;
    trace.push(snapSummary('Day1 开铺', world, journal));

    world = applySyntheticBranRepair(world);
    world = applySyntheticFirstPatrolDelivery(world, { steel: 1, handle: 'wood' });
    const off1 = offerJobs(world, journal, { catalog });
    journal = off1.journal;
    trace.push(snapSummary('Day1 完成首作与首把巡防剑', world, journal, { offeredIds: off1.offers.map((o) => o.eventId) }));

    const c1 = closeDay(world, journal, { initiatedBy: 'player', opId: 'a-d1-close' });
    journal = c1.journal;
    trace.push(snapSummary('Day1 主动收铺', world, journal, { closedDay: c1.closedDay, nextDay: c1.nextDay }));

    // Day 2: quiet morning -> take 35g deposit & leave unfinished draft + accept custody -> close
    r = startDay(world, journal, { opId: 'a-d2-open' });
    journal = r.journal;
    const off2 = offerJobs(world, journal, { catalog });
    journal = off2.journal;
    trace.push(snapSummary('Day2 安静的早晨开铺', world, journal, { offeredIds: off2.offers.map((o) => o.eventId) }));

    const firstCustodyOffer = off2.offers.find((o) => o.category === 'custody') || off2.offers[0];
    if (firstCustodyOffer) {
      const acc = accept(world, journal, firstCustodyOffer.eventId, { catalog, opId: 'a-d2-accept' });
      journal = acc.journal;
    }
    world = applySyntheticHoldDepositAndDraft(world);
    const c2 = closeDay(world, journal, { initiatedBy: 'player', opId: 'a-d2-close' });
    journal = c2.journal;
    trace.push(snapSummary('Day2 携带订金/半成品/暂存主动收铺', world, journal, { carriedOverKeys: Object.keys(c2.carriedOver) }));

    // Day 3: verify carryover intact -> settle custody & follow-up order -> decline Big Guild -> close
    r = startDay(world, journal, { opId: 'a-d3-open' });
    journal = r.journal;
    const off3 = offerJobs(world, journal, { catalog });
    journal = off3.journal;
    trace.push(snapSummary('Day3 开铺核验跨日留存', world, journal));

    if (firstCustodyOffer) {
      const st = settle(world, journal, firstCustodyOffer.eventId, { catalog, opId: 'a-d3-settle' });
      journal = st.journal;
    }
    world = applySyntheticFollowUpDelivery(world);
    const c3 = closeDay(world, journal, { initiatedBy: 'player', opId: 'a-d3-close' });
    journal = c3.journal;
    trace.push(snapSummary('Day3 结清续单与暂存并收铺', world, journal));

    scenarios.push({
      scenarioId: 'standard_first_work_and_trade',
      title: '场景 A：首作、交易与跨日留存（三日）',
      seed,
      sourceTag: 'synthetic_fixture',
      daysCovered: [1, 2, 3],
      trace,
    });
  }

  // Scenario B: Patrol sword delivered BEFORE meeting Greven -> Day 2 meets Greven -> Day 3 revisit
  {
    const seed = 2002;
    let world = buildSyntheticWorldBase();
    let journal = createShopJournal({ seed });
    const trace = [];

    journal = startDay(world, journal, { opId: 'b-d1-open' }).journal;
    world = applySyntheticFirstPatrolDelivery(world, { steel: 2, handle: 'wood' });
    trace.push(snapSummary('Day1 未见格雷文先完成巡防剑', world, journal));
    journal = closeDay(world, journal, { initiatedBy: 'player', opId: 'b-d1-close' }).journal;

    // Day 2: meet Greven AFTER patrol delivery
    journal = startDay(world, journal, { opId: 'b-d2-open' }).journal;
    world = deepClone(world);
    world.chapter1.grevenAsked = true;
    world.chapter1.grevenResponse = 'firm_self';
    const off2 = offerJobs(world, journal, { catalog });
    journal = off2.journal;
    trace.push(snapSummary('Day2 先巡防后再见格雷文', world, journal, { offeredIds: off2.offers.map((o) => o.eventId) }));
    journal = closeDay(world, journal, { initiatedBy: 'player', opId: 'b-d2-close' }).journal;

    // Day 3: cross-verify Eileen patrol & Maeve rack
    journal = startDay(world, journal, { opId: 'b-d3-open' }).journal;
    world = deepClone(world);
    world.cityLife.eileenMet = true;
    world.cityLife.eileenSwordSeenItemId = 'sw-forged-p01-patrol-01';
    world.cityLife.rackCheckedItemId = 'sw-forged-p01-patrol-01';
    trace.push(snapSummary('Day3 双端核验艾琳巡哨与后屋剑架', world, journal));
    journal = closeDay(world, journal, { initiatedBy: 'player', opId: 'b-d3-close' }).journal;

    scenarios.push({
      scenarioId: 'patrol_before_greven',
      title: '场景 B：先完成巡防再见格雷文（非固定顺序三日）',
      seed,
      sourceTag: 'synthetic_fixture',
      daysCovered: [1, 2, 3],
      trace,
    });
  }

  // Scenario C: Quiet shop with ZERO tasks accepted (rest & free operation across 3 days)
  {
    const seed = 3003;
    const world = buildSyntheticWorldBase();
    let journal = createShopJournal({ seed });
    const trace = [];

    journal = startDay(world, journal, { opId: 'c-d1-open' }).journal;
    const off1 = offerJobs(world, journal, { catalog });
    journal = off1.journal;
    trace.push(snapSummary('Day1 无任务照常营业与休息', world, journal, { offeredIds: off1.offers.map((o) => o.eventId) }));
    journal = closeDay(world, journal, { initiatedBy: 'player', opId: 'c-d1-close' }).journal;

    journal = startDay(world, journal, { opId: 'c-d2-open' }).journal;
    const off2 = offerJobs(world, journal, { catalog });
    journal = off2.journal;
    if (off2.offers[0]) {
      journal = defer(world, journal, off2.offers[0].eventId, { catalog, opId: 'c-d2-defer' }).journal;
    }
    trace.push(snapSummary('Day2 安静早晨仅暂缓不接急活', world, journal));
    journal = closeDay(world, journal, { initiatedBy: 'player', opId: 'c-d2-close' }).journal;

    journal = startDay(world, journal, { opId: 'c-d3-open' }).journal;
    const off3 = offerJobs(world, journal, { catalog });
    journal = off3.journal;
    if (off2.offers[0]) {
      journal = decline(world, journal, off2.offers[0].eventId, { catalog, opId: 'c-d3-decline' }).journal;
    }
    trace.push(snapSummary('Day3 婉拒后仍无惩罚照常营业', world, journal));
    journal = closeDay(world, journal, { initiatedBy: 'player', opId: 'c-d3-close' }).journal;

    scenarios.push({
      scenarioId: 'quiet_shop_no_tasks',
      title: '场景 C：无任务也能营业与休息（三日）',
      seed,
      sourceTag: 'synthetic_fixture',
      daysCovered: [1, 2, 3],
      trace,
    });
  }

  // Scenario D: Carryover + Reload / Background / Clock Tamper Immunity + Deposit Refund
  {
    const seed = 4004;
    let world = applySyntheticHoldDepositAndDraft(applySyntheticFirstPatrolDelivery(buildSyntheticWorldBase()));
    let journal = createShopJournal({ seed });
    const trace = [];

    journal = startDay(world, journal, { opId: 'd-d1-open' }).journal;
    const off1a = offerJobs(world, journal, { catalog });
    journal = off1a.journal;

    // Simulate reload, background, +72h & -48h system clock jumps, and unauthorized auto-close!
    const sigReload = handleNonProgressionSignal(world, journal, { kind: 'reload' });
    const sigBg = handleNonProgressionSignal(world, sigReload.journal, { kind: 'background', backgroundMs: 3600_000 });
    const sigClockFwd = handleNonProgressionSignal(world, sigBg.journal, { kind: 'clock_jump', clockDeltaMs: 72 * 3600_000 });
    const sigClockBwd = handleNonProgressionSignal(world, sigClockFwd.journal, { kind: 'clock_jump', clockDeltaMs: -48 * 3600_000 });
    const autoCloseAttempt = closeDay(world, sigClockBwd.journal, { initiatedBy: 'clock' });
    const off1b = offerJobs(world, sigClockBwd.journal, { catalog });
    journal = off1b.journal;

    const picked = off1a.offers[0];
    if (picked) {
      journal = accept(world, journal, picked.eventId, { catalog, opId: 'd-d1-accept' }).journal;
    }
    trace.push(snapSummary('Day1 刷新/切后台/改系统时间零获利核验', world, journal, {
      offersIdenticalAfterReload: JSON.stringify(off1a.offers.map((o) => o.eventId)) === JSON.stringify(off1b.offers.map((o) => o.eventId)),
      autoCloseBlocked: autoCloseAttempt.ok === false && autoCloseAttempt.reason === 'player_close_required',
      profitGranted: sigReload.profitGranted + sigBg.profitGranted + sigClockFwd.profitGranted + sigClockBwd.profitGranted,
    }));

    journal = closeDay(world, journal, { initiatedBy: 'player', opId: 'd-d1-close' }).journal;

    // Day 2: deposit + draft + commitment carried over; then deposit refunded in upstream world
    journal = startDay(world, journal, { opId: 'd-d2-open' }).journal;
    trace.push(snapSummary('Day2 跨日保留订金与半成品', world, journal));
    world = applySyntheticDepositRefund(world);
    journal = startDay(world, journal).journal; // idempotent reconciliation while open
    trace.push(snapSummary('Day2 订金退款对账无误', world, journal));
    journal = closeDay(world, journal, { initiatedBy: 'player', opId: 'd-d2-close' }).journal;

    // Day 3: settle carried commitment once, verify repeat settle blocked
    journal = startDay(world, journal, { opId: 'd-d3-open' }).journal;
    let repeatBlocked = false;
    if (picked) {
      const s1 = settle(world, journal, picked.eventId, { catalog, opId: 'd-d3-settle-1' });
      journal = s1.journal;
      const s2 = settle(world, journal, picked.eventId, { catalog, opId: 'd-d3-settle-2' });
      repeatBlocked = s2.ok === false && s2.reason === 'already_settled';
    }
    trace.push(snapSummary('Day3 跨日承诺唯一结算与防重', world, journal, { repeatSettleBlocked: repeatBlocked }));
    journal = closeDay(world, journal, { initiatedBy: 'player', opId: 'd-d3-close' }).journal;

    scenarios.push({
      scenarioId: 'carryover_and_clock_tamper',
      title: '场景 D：跨日保留、防篡改时钟与订金退款（三日）',
      seed,
      sourceTag: 'synthetic_fixture',
      daysCovered: [1, 2, 3],
      trace,
    });
  }

  return {
    schemaVersion: 'p01-scenarios-3day-v1',
    note: '所有场景均为固定种子合成存档独立推演，未写入任何正式存档键。',
    scenarioCount: scenarios.length,
    scenarios,
  };
}
