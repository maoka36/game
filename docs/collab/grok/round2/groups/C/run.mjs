#!/usr/bin/env node
import { join } from 'node:path';
import {
  ORDER_SLIPS, metricsFromCounts, evaluateCraftOrder, formedItem, consignPrice,
  visitTenSlot, computeBilletMetrics, HANDLES, START_STOCK, stockFits,
} from '../../lib/engine.mjs';
import {
  freshWorld, repairBran, takeSlip, forgeSword, deliver, consign, surplus,
  cashOk, persistReload,
} from '../../lib/world.mjs';
import { writeJson, writeCsv, writeText, parseArgs } from '../../lib/io.mjs';
import { GROUPS, RESULTS, REPLAY } from '../../lib/paths.mjs';
import { round2 } from '../../lib/stats.mjs';

function channelsFor(metrics, grade) {
  const itemBase = formedItem(metrics, { grade, handle: 'wood' });
  const orders = {};
  for (const order of Object.values(ORDER_SLIPS)) {
    orders[order.slipKey] = {};
    for (const handle of HANDLES) {
      const ev = evaluateCraftOrder(order, { ...itemBase, handle });
      orders[order.slipKey][handle] = { eligible: ev.eligible, total: ev.total, reason: ev.reason };
    }
  }
  return {
    consign: consignPrice(metrics.materialCost, grade),
    surplusDefault: 72,
    orders,
  };
}

export async function runC({ mode = 'quick' } = {}) {
  const t0 = Date.now();

  // C1 grade 0-4 formed works: sample iron/steel + census consign vs patrol
  const gradeRows = [];
  for (let steel = 0; steel <= 4; steel++) {
    const m = metricsFromCounts({ iron: 10 - steel, steel });
    for (let grade = 0; grade <= 4; grade++) {
      gradeRows.push({
        iron: 10 - steel, steel, grade,
        cost: m.materialCost,
        consign: consignPrice(m.materialCost, grade),
        patrolWood: evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, formedItem(m, { handle: 'wood', grade })).total,
        patrolOk: evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, formedItem(m, { handle: 'wood', grade })).eligible,
      });
    }
  }

  // reachable grades: skilled first blade grade 1; grade 3 needs fit>=94 and hone/quench>=75; grade 4 exists in GRADE_META but technique formula caps at 3
  const reachableGrades = {
    formulaMax: 3,
    gradeMetaHas4: true,
    firstBladeTypical: 1,
    note: 'evaluateTechniqueOutcome 最高 grade 3；GRADE_META 含 4 但当前工艺函数不会给出 4。',
  };

  // C2 refund loop on live transactions
  const m = await freshWorld();
  repairBran(m);
  takeSlip(m, 'smallGuildBatch');
  const f1 = forgeSword(m, { iron: 9, steel: 1 }, { handle: 'wood', skilled: false });
  const d1 = deliver(m, f1.itemId, 'smallGuildBatch');
  const goldAfterPatrol = m.state.getWorldState().gold;
  const take1 = m.tx.takeSmallGuildDeposit();
  const goldHeld = m.state.getWorldState().gold;
  const refund1 = m.tx.refundSmallGuildDeposit();
  const goldRefund = m.state.getWorldState().gold;
  const take2 = m.tx.takeSmallGuildDeposit();
  const refund2 = m.tx.refundSmallGuildDeposit();
  const take3 = m.tx.takeSmallGuildDeposit();
  const refund3 = m.tx.refundSmallGuildDeposit();
  const goldAfterLoop = m.state.getWorldState().gold;
  persistReload(m);
  const afterReload = {
    gold: m.state.getWorldState().gold,
    deposit: m.state.getWorldState().social.smallGuild.depositActive,
    seq: m.state.getWorldState().social.smallGuild.depositSeq,
  };
  const takeAfterReload = m.tx.takeSmallGuildDeposit();

  const refundLoop = {
    goldAfterPatrol,
    take1, goldHeld, refund1, goldRefund,
    take2ok: take2.ok, refund2ok: refund2.ok, take3ok: take3.ok, refund3ok: refund3.ok,
    goldAfterLoop,
    conserved: goldAfterLoop === goldAfterPatrol,
    repeatable: take2.ok && refund2.ok && take3.ok && refund3.ok,
    afterReload,
    takeAfterReloadOk: takeAfterReload.ok,
    cash: cashOk(m),
    exploitNote: '循环本身不增发金币，但可无限重复预收/退还；退款要求手头仍有 35 金。若预收后花掉订金，退款会被 insufficient_gold 挡住。',
  };

  // remainder recalculation: take deposit, deliver leather followup
  const m2 = await freshWorld();
  repairBran(m2);
  takeSlip(m2, 'smallGuildBatch');
  const p = forgeSword(m2, { iron: 9, steel: 1 }, { handle: 'wood', skilled: false });
  deliver(m2, p.itemId, 'smallGuildBatch');
  m2.tx.takeSmallGuildDeposit();
  const held = m2.state.getWorldState().social.smallGuild.depositActive;
  const f2 = forgeSword(m2, { iron: 8, steel: 2 }, { handle: 'leather', skilled: false });
  const d2 = deliver(m2, f2.itemId, 'smallGuildDeposit');
  const remainderCase = {
    deposit: held,
    delivery: d2,
    gold: m2.state.getWorldState().gold,
    expectedRemainder: 144 - 35,
    receipt: m2.state.getWorldState().receipts.at(-1),
  };

  // resale: consign then try deliver / consign again
  const m3 = await freshWorld();
  repairBran(m3);
  const sword = forgeSword(m3, { iron: 6, steel: 4 }, { handle: 'wood', skilled: false });
  const cns = consign(m3, sword.itemId);
  const cns2 = consign(m3, sword.itemId);
  const delAfter = deliver(m3, sword.itemId, 'smallGuildBatch');
  const resale = { first: cns, second: cns2, deliverAfter: delAfter, gold: m3.state.getWorldState().gold };

  // surplus then consign
  const m4 = await freshWorld();
  repairBran(m4);
  const sld = forgeSword(m4, { iron: 8, steel: 2 }, { handle: 'wood', skilled: false });
  const sale = surplus(m4, sld.itemId, 72);
  const sale2 = surplus(m4, sld.itemId, 72);
  const surplusCase = { sale, sale2 };

  // C3 candidate prices — report only
  const candidates = [];
  for (let steel = 1; steel <= 4; steel++) {
    const met = metricsFromCounts({ iron: 10 - steel, steel });
    const consign0 = consignPrice(met.materialCost, 0);
    const consign1 = consignPrice(met.materialCost, 1);
    const patrol = 108;
    candidates.push({
      steel,
      cost: met.materialCost,
      currentConsignG0: consign0,
      currentConsignG1: consign1,
      patrolWood: patrol,
      qualityPremium8: patrol + Math.max(0, steel - 1) * 8,
      diminishingConsign: Math.max(48, Math.round(met.materialCost * 1.08 + 0 * 6)),
      consignBeatsPatrolG0: consign0 > patrol,
    });
  }

  // C4 motives
  const motives = {
    hoardSteel: '4 钢凡品寄售 124 > 巡防木柄 108，存在把钢剑拿去寄售、巡防改用 1 钢的动机。',
    abandonFollowup: '续单含小费 144，3 钢寄售凡品 110、良品 124，交续单仍高于寄售；4 钢良品寄售 138 仍低于 144。',
    skipGuild: '寄售即时到账且不推进互助会阶段；大公会单 208 更高，但要先完成巡防+续单。',
  };

  // loss-making min counterexample among start-stock
  const lossExamples = [];
  for (let steel = 1; steel <= 4; steel++) {
    const met = metricsFromCounts({ iron: 10 - steel, steel });
    for (const handle of HANDLES) {
      const ev = evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, formedItem(met, { handle }));
      if (!ev.eligible) continue;
      const gap = round2(ev.total - met.materialCost);
      if (gap < 0) lossExamples.push({ steel, handle, cost: met.materialCost, revenue: ev.total, gap });
    }
  }
  lossExamples.sort((a, b) => a.steel - b.steel || a.gap - b.gap);

  // theoretical min loss over 43758: highest cost eligible below pay? min counterexample = smallest recipe that loses
  let minLoss = null;
  visitTenSlot((slots) => {
    const met = computeBilletMetrics(slots);
    for (const order of Object.values(ORDER_SLIPS)) {
      for (const handle of HANDLES) {
        const ev = evaluateCraftOrder(order, formedItem(met, { handle }));
        if (!ev.eligible) continue;
        const gap = ev.total - met.materialCost;
        if (gap >= 0) continue;
        const rec = {
          order: order.slipKey, handle, counts: met.counts, cost: met.materialCost,
          revenue: ev.total, gap: round2(gap),
          startReachable: stockFits(START_STOCK, met.counts),
        };
        if (!minLoss
          || rec.cost < minLoss.cost
          || (rec.cost === minLoss.cost && rec.gap < minLoss.gap)) minLoss = rec;
      }
    }
  });

  const startMinLoss = lossExamples[0] || null;

  const summary = {
    group: 'C',
    mode,
    elapsedMs: Date.now() - t0,
    reachableGrades,
    refundLoop,
    remainderCase,
    resale,
    surplusCase,
    candidates,
    motives,
    startMinLoss,
    theoreticalMinLoss: minLoss,
    gradeRows,
    passed: Boolean(
      refundLoop.repeatable && refundLoop.conserved
      && remainderCase.delivery?.ok
      && remainderCase.delivery.paid === 109
      && resale.second?.ok === false
      && startMinLoss,
    ),
  };

  writeJson(join(GROUPS, 'C', 'summary.json'), summary);
  writeCsv(join(RESULTS, 'c-grades.csv'), gradeRows);
  writeCsv(join(RESULTS, 'c-candidates.csv'), candidates);
  writeJson(join(REPLAY, 'c-refund-loop.json'), refundLoop);
  writeJson(join(RESULTS, 'c-loss-min.json'), { startMinLoss, theoreticalMinLoss: minLoss, lossExamples });
  writeText(join(GROUPS, 'C', 'PROGRESS.md'), [
    '# C 报价',
    '',
    `- 状态：${summary.passed ? '通过' : '未过'}`,
    `- 命令：\`node docs/collab/grok/round2/groups/C/run.mjs --${mode}\``,
    `- 开局亏料最小反例：${JSON.stringify(startMinLoss)}`,
    `- 退款循环可重复：${refundLoop.repeatable}，金币守恒：${refundLoop.conserved}`,
    '',
  ].join('\n'));
  return summary;
}

const isMain = process.argv[1] && process.argv[1].endsWith('groups/C/run.mjs');
if (isMain) {
  const args = parseArgs();
  const s = await runC({ mode: args.mode });
  console.log(JSON.stringify({
    group: 'C', passed: s.passed, ms: s.elapsedMs,
    startMinLoss: s.startMinLoss, refundRepeatable: s.refundLoop.repeatable,
  }));
  process.exit(s.passed ? 0 : 1);
}
