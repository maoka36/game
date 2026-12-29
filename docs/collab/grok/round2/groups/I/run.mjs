#!/usr/bin/env node
/**
 * Independent audit. Recomputes from published tables and live modules.
 * Does not read A–H summary rankings.
 */
import { join } from 'node:path';
import {
  PLAYABLE_MATERIAL_IDS, visitTenSlot, computeBilletMetrics, evaluateCraftOrder,
  ORDER_SLIPS, formedItem, consignPrice, metricsFromCounts,
} from '../../lib/engine.mjs';
import { freshWorld, repairBran, takeSlip, forgeSword, deliver } from '../../lib/world.mjs';
import { billet, consign, evalOrder, ORDERS } from './formulas.mjs';
import { writeJson, writeCsv, writeText, parseArgs } from '../../lib/io.mjs';
import { GROUPS, RESULTS, REPLAY } from '../../lib/paths.mjs';
import { rngFor } from '../../lib/rng.mjs';
import { runStable } from '../../lib/anvil.mjs';

function liveItem(counts, handle) {
  const m = metricsFromCounts(counts);
  return { metrics: m, item: formedItem(m, { handle }) };
}

export async function runI({ mode = 'quick', seed = 104729 } = {}) {
  const t0 = Date.now();
  const diffs = [];
  let checked = 0;
  const scored = [];

  visitTenSlot((slots) => {
    checked += 1;
    const live = computeBilletMetrics(slots);
    const ind = billet(live.counts);
    if (live.materialCost !== ind.cost || live.weight !== ind.weight || live.steelEquiv !== ind.steelEquiv) {
      diffs.push({ counts: live.counts, live: { cost: live.materialCost, w: live.weight, se: live.steelEquiv }, ind });
    }
    for (const key of Object.keys(ORDERS)) {
      for (const handle of ['wood', 'leather']) {
        const liveEv = evaluateCraftOrder(ORDER_SLIPS[key], formedItem(live, { handle }));
        const indEv = evalOrder(key, { ...ind, counts: live.counts, handle, formed: true, weight: live.weight });
        if (Boolean(liveEv.eligible) !== Boolean(indEv.eligible) || (liveEv.eligible && liveEv.total !== indEv.total)) {
          diffs.push({ kind: 'order', key, handle, counts: live.counts, liveEv, indEv });
        }
        if (liveEv.eligible) {
          scored.push({
            order: key, handle, counts: live.counts, cost: live.materialCost,
            revenue: liveEv.total, gap: Math.round((liveEv.total - live.materialCost) * 100) / 100,
          });
        }
      }
    }
    const c0 = consignPrice(live.materialCost, 0);
    if (c0 !== consign(ind.cost, 0)) diffs.push({ kind: 'consign', counts: live.counts, c0, ind: consign(ind.cost, 0) });
  });

  scored.sort((a, b) => b.gap - a.gap);
  const best = scored.slice(0, 10);
  const worst = scored.slice(-10).reverse();
  const critical = scored.filter((x) => Math.abs(x.gap) <= 2).slice(0, 10);

  // fixed samples
  const samples = [
    { iron: 9, steel: 1 },
    { iron: 8, steel: 2 },
    { iron: 7, steel: 3 },
    { iron: 6, steel: 4 },
    { iron: 10 },
    { gold: 10 },
    { iron: 4, steel: 6 },
    { iron: 3, steel: 3, mithril: 4 },
    { iron: 8, copper: 2 },
    { iron: 6, steel: 2, mithril: 2 },
  ].map((counts) => {
    const live = metricsFromCounts(counts);
    const ind = billet(live.counts.gold === 10 ? { gold: 10 } : counts);
    const patrol = evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, formedItem(live, { handle: 'wood' }));
    return {
      counts, liveCost: live.materialCost, indCost: ind.cost,
      match: live.materialCost === ind.cost && live.weight === ind.weight,
      patrolWood: patrol.eligible ? patrol.total : null,
      consign0: consignPrice(live.materialCost, 0),
    };
  });

  // live refund / remainder independent of C writeup
  const w = await freshWorld();
  repairBran(w);
  takeSlip(w, 'smallGuildBatch');
  const f = forgeSword(w, { iron: 9, steel: 1 }, { handle: 'wood', skilled: false });
  deliver(w, f.itemId, 'smallGuildBatch');
  const g1 = w.state.getWorldState().gold;
  w.tx.takeSmallGuildDeposit();
  w.tx.refundSmallGuildDeposit();
  w.tx.takeSmallGuildDeposit();
  w.tx.refundSmallGuildDeposit();
  const g2 = w.state.getWorldState().gold;
  w.tx.takeSmallGuildDeposit();
  const f2 = forgeSword(w, { iron: 8, steel: 2 }, { handle: 'leather', skilled: false });
  const d2 = deliver(w, f2.itemId, 'smallGuildDeposit');

  // holdout seed: technique fit distribution, not used to tune
  const hold = 196613;
  const rng = rngFor(hold, 'I-holdout');
  const fits = [];
  for (let i = 0; i < (mode === 'full' ? 2000 : 80); i++) {
    const steel = Math.floor(rng() * 5);
    const m = metricsFromCounts({ iron: 10 - steel, steel });
    fits.push(runStable(m, {}).technique.fit);
  }

  const acceptance = [
    {
      id: 'ACC-1',
      title: '开局 4 钢皮缠柄巡防不得在无提示下成交为亏料',
      steps: ['新档', '修布兰', '领巡防票', '6 铁 4 钢皮缠柄成形', '查看价差', '交单'],
      expect: '料值 108，皮缠柄收入 98，价差 -10；界面必须显示低于料值。',
    },
    {
      id: 'ACC-2',
      title: '订金退还后可再预收，但金币回到退还前',
      steps: ['完成巡防', '预收 35', '退还 35', '再预收 35', '再退还'],
      expect: '每次循环后金币与循环前相同；流水 seq 递增；不得增发。',
    },
    {
      id: 'ACC-3',
      title: '续单有订金时只收余款 109',
      steps: ['巡防后预收 35', '8 铁 2 钢皮缠柄', '交续单'],
      expect: '总额 144，实收 109，收据 depositDeducted=35。',
    },
    {
      id: 'ACC-4',
      title: '六次轻敲加纠偏不得压印',
      steps: ['任意开局铁钢坯', '轻敲根腹尖各两次', '纠偏', '尝试压印'],
      expect: '贴合低于 65%，不扣料，不生成成品。',
    },
    {
      id: 'ACC-5',
      title: '已交巡防与续单后次日柜台不再出现同一张票',
      steps: ['完成巡防与续单', '推进营业日或重进柜台'],
      expect: '同一 orderId 显示已结清；不得再次发 108/144。长期无新单时允许空窗，但必须让玩家看见下一步材料来源。',
    },
  ];

  const summary = {
    group: 'I',
    mode,
    seed,
    holdoutSeed: hold,
    checked,
    elapsedMs: Date.now() - t0,
    independentDiffs: diffs.length,
    diffSample: diffs.slice(0, 8),
    samples,
    best,
    worst,
    critical,
    liveLoop: {
      goldAfterPatrol: g1,
      goldAfterTwoRefundCycles: g2,
      conserved: g1 === g2,
      followupPaid: d2.paid,
      followupOk: d2.ok,
    },
    holdoutFitMean: fits.reduce((s, x) => s + x, 0) / fits.length,
    acceptance,
    deepseekCrosscheck: 'deepseek/p01-checks 目前只有任务单与参考 JSON，没有可对照的计算结果。',
    passed: diffs.length === 0 && samples.every((s) => s.match) && g1 === g2 && d2.paid === 109
      && best.length === 10 && worst.length === 10 && critical.length >= 10,
  };

  writeJson(join(GROUPS, 'I', 'summary.json'), summary);
  const flat = (rows) => rows.map((r) => ({
    order: r.order, handle: r.handle, counts: JSON.stringify(r.counts),
    cost: r.cost, revenue: r.revenue, gap: r.gap,
  }));
  writeCsv(join(RESULTS, 'i-best.csv'), flat(best));
  writeCsv(join(RESULTS, 'i-worst.csv'), flat(worst));
  writeCsv(join(RESULTS, 'i-critical.csv'), flat(critical));
  writeJson(join(REPLAY, 'i-acceptance.json'), acceptance);
  writeText(join(GROUPS, 'I', 'PROGRESS.md'), [
    '# I 独立审计',
    '',
    `- 状态：${summary.passed ? '通过' : '未过'}`,
    `- 命令：\`node docs/collab/grok/round2/groups/I/run.mjs --${mode} --seed ${seed}\``,
    `- 独立公式差异：${diffs.length}`,
    `- 留出种子：${hold}`,
    '',
  ].join('\n'));
  return summary;
}

const isMain = process.argv[1] && process.argv[1].endsWith('groups/I/run.mjs');
if (isMain) {
  const args = parseArgs();
  const s = await runI({ mode: args.mode, seed: args.seed });
  console.log(JSON.stringify({
    group: 'I', passed: s.passed, diffs: s.independentDiffs, ms: s.elapsedMs,
    followupPaid: s.liveLoop.followupPaid,
  }));
  process.exit(s.passed ? 0 : 1);
}
