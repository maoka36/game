#!/usr/bin/env node
import { join } from 'node:path';
import {
  PLAYABLE_MATERIAL_IDS, ORDER_SLIPS, MATERIALS_TABLE, ALLOY_RESEARCH_TABLE,
  visitTenSlot, computeBilletMetrics, evaluateCraftOrder, formedItem,
  metricsFromCounts, consignPrice, START_STOCK, stockFits, smeltAlloyPure,
  HANDLES, countsKey, expandRecipeToSlots,
} from '../../lib/engine.mjs';
import { writeJson, writeCsv, writeText, parseArgs } from '../../lib/io.mjs';
import { GROUPS, RESULTS } from '../../lib/paths.mjs';
import { round2 } from '../../lib/stats.mjs';

const GROUP = 'B';

function quoteBoth(metrics, order) {
  const out = {};
  for (const handle of HANDLES) {
    const ev = evaluateCraftOrder(order, formedItem(metrics, { handle }));
    out[handle] = {
      eligible: ev.eligible,
      reason: ev.reason,
      total: ev.total,
      lessCost: ev.eligible ? round2(ev.total - metrics.materialCost) : null,
    };
  }
  return out;
}

function dominates(a, b) {
  // lower cost, higher sharp/tough, closer? Pareto on cost min, sharp max, tough max, weight unused
  const betterOrEq = a.cost <= b.cost && a.sharpness >= b.sharpness && a.toughness >= b.toughness;
  const strictly = a.cost < b.cost || a.sharpness > b.sharpness || a.toughness > b.toughness;
  return betterOrEq && strictly;
}

export function runB({ mode = 'quick' } = {}) {
  const t0 = Date.now();
  const orders = Object.values(ORDER_SLIPS);
  const matrix = Object.fromEntries(orders.map((o) => [o.slipKey, {
    eligible: 0, byHandle: { wood: 0, leather: 0 }, belowCostTip: 0, minCost: null,
  }]));
  const paretoPool = [];
  const materialUse = Object.fromEntries(PLAYABLE_MATERIAL_IDS.map((id) => [id, {
    recipes: 0, eligibleAny: 0, dominatedAlways: 0,
  }]));
  let checked = 0;
  const ironSteel = [];

  visitTenSlot((slots) => {
    checked += 1;
    const m = computeBilletMetrics(slots);
    const rec = {
      counts: m.counts, key: countsKey(m.counts),
      weight: m.weight, sharpness: m.sharpness, toughness: m.toughness,
      cost: m.materialCost, steel: m.pureSteel, steelEquiv: m.steelEquiv,
    };
    paretoPool.push(rec);
    for (const id of Object.keys(m.counts)) materialUse[id].recipes += 1;
    let any = false;
    for (const order of orders) {
      const q = quoteBoth(m, order);
      const ok = q.wood.eligible || q.leather.eligible;
      if (!ok) continue;
      any = true;
      matrix[order.slipKey].eligible += 1;
      if (q.wood.eligible) matrix[order.slipKey].byHandle.wood += 1;
      if (q.leather.eligible) matrix[order.slipKey].byHandle.leather += 1;
      const best = Math.max(q.wood.total || 0, q.leather.total || 0);
      if (best < m.materialCost) matrix[order.slipKey].belowCostTip += 1;
      if (!matrix[order.slipKey].minCost || m.materialCost < matrix[order.slipKey].minCost.cost) {
        matrix[order.slipKey].minCost = { counts: m.counts, cost: m.materialCost, best };
      }
    }
    if (any) for (const id of Object.keys(m.counts)) materialUse[id].eligibleAny += 1;
    if ((m.counts.iron || 0) + (m.counts.steel || 0) === 10) ironSteel.push(rec);
  });

  // Online Pareto front: cost min, sharpness max, toughness max.
  const nondominated = [];
  for (const a of paretoPool) {
    let dominated = false;
    for (let i = nondominated.length - 1; i >= 0; i--) {
      const b = nondominated[i];
      if (dominates(b, a)) { dominated = true; break; }
      if (dominates(a, b)) nondominated.splice(i, 1);
    }
    if (!dominated) nondominated.push(a);
  }

  // B2: start-stock deliverable vs theoretical
  const startDeliverable = {};
  for (const order of orders) {
    startDeliverable[order.slipKey] = ironSteel.filter((r) => {
      if (!stockFits(START_STOCK, r.counts)) return false;
      const m = metricsFromCounts(r.counts);
      return HANDLES.some((h) => evaluateCraftOrder(order, formedItem(m, { handle: h })).eligible);
    }).map((r) => r.counts);
  }

  // trim: rules allow trimmedScrap 0..2, overlay never passes it (always 0)
  const trimNote = {
    implementedInRules: true,
    overlayPassesTrim: false,
    effect: 'finalWeight = metrics.weight - trimmedScrap; toughness -= 2.5 * trim',
    legalTrimWouldUnlock: [],
  };
  const feather = metricsFromCounts({ iron: 8, steel: 2 });
  for (const trim of [0, 1, 2]) {
    const w = Math.round((feather.weight - trim) * 100) / 100;
    const item = formedItem(feather, { handle: 'leather', weight: w });
    trimNote.legalTrimWouldUnlock.push({
      trim, weight: w,
      whiteFeather: evaluateCraftOrder(ORDER_SLIPS.whiteFeather, item).eligible,
    });
  }

  // B3 light iron value by stage: iron vs copper vs steel replacement on start recipes
  const lightIron = {
    startIronSteel: ironSteel,
    replaceOneIronWithSteel: ironSteel.map((r) => {
      const steel = (r.counts.steel || 0) + 1;
      const iron = 10 - steel;
      if (steel > 10) return null;
      const m = metricsFromCounts({ iron, steel });
      return { from: r.counts, to: { iron, steel }, dCost: m.materialCost - r.cost, dSharp: m.sharpness - r.sharpness, dWeight: m.weight - r.weight };
    }).filter(Boolean),
  };

  // materials fully substituted: if every recipe containing X is dominated by a recipe without X on the three axes
  const substituted = [];
  for (const id of PLAYABLE_MATERIAL_IDS) {
    const withM = paretoPool.filter((r) => r.counts[id]);
    if (!withM.length) continue;
    const allDom = withM.every((a) => nondominated.some((b) => !b.counts[id] && (dominates(b, a) || (b.cost === a.cost && b.sharpness === a.sharpness && b.toughness === a.toughness))));
    if (allDom) substituted.push(id);
  }

  // B4 alloy conservation
  const alloyCases = [];
  for (const recipe of ALLOY_RESEARCH_TABLE.filter((a) => a.craftable)) {
    const start = { iron: 18, steel: 8, copper: 4, silver: 0, gold: 4, mithril: 4, redCopperSteel: 0, featherSteel: 0, goldGleamSteel: 0 };
    const sm = smeltAlloyPure(start, recipe.id);
    const batchCost = Object.entries(recipe.inputs).reduce((s, [id, n]) => s + MATERIALS_TABLE[id].unitCost * n, 0);
    const tableUnit = MATERIALS_TABLE[recipe.id].unitCost;
    const exactUnit = batchCost / recipe.outputQty;
    const displayDrift = round2(tableUnit * recipe.outputQty - batchCost);
    alloyCases.push({
      id: recipe.id,
      smeltOk: sm.ok,
      produced: sm.produced,
      batchCost,
      tableUnit,
      exactUnit,
      displayTimesQtyMinusBatch: displayDrift,
      nextStock: sm.nextStock,
    });
  }

  // split / remainder: smelt feather 2 steel + 1 mithril -> 3; use 1 in a sword with 9 iron
  const afterSmelt = smeltAlloyPure(
    { iron: 18, steel: 4, copper: 0, silver: 0, gold: 0, mithril: 3, redCopperSteel: 0, featherSteel: 0, goldGleamSteel: 0 },
    'featherSteel',
  );
  const oneFeather = metricsFromCounts({ iron: 9, featherSteel: 1 });
  const threeFeather = metricsFromCounts({ iron: 7, featherSteel: 3 });
  const roundedSum = round2(9 * 6 + 1 * MATERIALS_TABLE.featherSteel.unitCost);
  const alloyMinCounterexample = {
    title: '展示用两位小数单价累加会偏离整批成本',
    featherTableUnit: MATERIALS_TABLE.featherSteel.unitCost,
    oneSlotRoundedCost: oneFeather.materialCost,
    oneSlotIfSumDisplay: roundedSum,
    threeSlotExactBatch: 2 * 18 + 38,
    threeSlotComputed: threeFeather.materialCost,
    note: 'computeBilletMetrics 按整批 unitCost 累加后再 round 到分；展示表 24.67*3=74.01，整批 74。',
    remainderAfterUsingOne: afterSmelt.nextStock,
  };

  // repeated split: smelt then conceptually uns melt not implemented; document no uns melt API
  const noUnsmelt = { unsmeltApi: false, consequence: '合金一旦炼出不能拆回原料；余料按份留在库存。' };

  const summary = {
    group: GROUP,
    mode,
    checked,
    elapsedMs: Date.now() - t0,
    matrix,
    startDeliverable,
    nondominatedCount: nondominated.length,
    substitutedMaterials: substituted,
    lightIron,
    trimNote,
    alloyCases,
    alloyMinCounterexample,
    noUnsmelt,
    materialUse,
    passed: checked === 43758 && matrix.smallGuildBatch.minCost.cost === 72,
  };

  const dir = join(GROUPS, 'B');
  writeJson(join(dir, 'summary.json'), summary);
  writeCsv(join(RESULTS, 'b-iron-steel.csv'), ironSteel.map((r) => ({
    iron: r.counts.iron || 0, steel: r.counts.steel || 0,
    weight: r.weight, sharpness: r.sharpness, toughness: r.toughness, cost: r.cost,
  })));
  writeCsv(join(RESULTS, 'b-pareto.csv'), nondominated.slice(0, 200).map((r) => ({
    key: r.key, weight: r.weight, sharpness: r.sharpness, toughness: r.toughness, cost: r.cost,
  })));
  writeJson(join(RESULTS, 'b-start-deliverable.json'), startDeliverable);
  writeText(join(dir, 'PROGRESS.md'), [
    '# B 配方价值',
    '',
    `- 状态：${summary.passed ? '通过' : '未过'}`,
    `- 命令：\`node docs/collab/grok/round2/groups/B/run.mjs --${mode}\``,
    `- 计数：${checked}`,
    `- 开局可交巡防：${JSON.stringify(startDeliverable.smallGuildBatch)}`,
    `- 开局可交白羽：${JSON.stringify(startDeliverable.whiteFeather)}`,
    '',
  ].join('\n'));
  return summary;
}

const isMain = process.argv[1] && process.argv[1].endsWith('groups/B/run.mjs');
if (isMain) {
  const args = parseArgs();
  const s = runB({ mode: args.mode });
  console.log(JSON.stringify({ group: 'B', passed: s.passed, checked: s.checked, ms: s.elapsedMs }));
  process.exit(s.passed ? 0 : 1);
}
