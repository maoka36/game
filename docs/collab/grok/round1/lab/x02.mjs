#!/usr/bin/env node
/**
 * X02 十格全量搜索、订单可达性与命令行查询。
 */
import {
  PLAYABLE_MATERIAL_IDS, ORDER_SLIPS, CHARACTER_COMFORT, MATERIALS_TABLE,
  enumerateCounts, starsAndBars, multinomial, countsKey, metricsFromCounts,
  applyTechnique, makeItem, REF_TECHNIQUE, START_STOCK, STAGE_UNLOCKS,
  stockFits, materialShortfall, MAT_ORDER, evaluateCraftOrder, evaluateCharacterComfort,
  validateCounts, expandRecipeToSlots, computeBilletMetrics,
} from './lib/engine.mjs';
import { writeCsv, writeCsvGz, writeJson, writeText } from './lib/io.mjs';
import { VERSION } from './lib/paths.mjs';

const ORDER_KEYS = Object.keys(ORDER_SLIPS);

function recipeRow(counts) {
  const m = metricsFromCounts(counts);
  const tech = applyTechnique(m, REF_TECHNIQUE);
  const wood = makeItem(m, tech, 'wood');
  const leather = makeItem(m, tech, 'leather');
  const row = {
    key: countsKey(counts),
    ...Object.fromEntries(MAT_ORDER.map((id) => [id, counts[id] || 0])),
    weight: m.weight,
    sharpness: m.sharpness,
    toughness: m.toughness,
    cost: m.materialCost,
    pureSteel: m.pureSteel,
    steelTwelfths: m.steelTwelfths,
    steelEquiv: m.steelEquiv,
    composite: m.compositeBonus ? 1 : 0,
    distinct: m.distinctMaterials,
    perm: multinomial(counts),
    formed: tech.formed ? 1 : 0,
    crit: tech.craftCritRate,
    repair: tech.repairCost,
    durability: tech.durability,
  };
  for (const k of ORDER_KEYS) {
    const pref = ORDER_SLIPS[k].preferredHandle;
    const item = pref === 'leather' ? leather : wood;
    const ev = evaluateCraftOrder(ORDER_SLIPS[k], item);
    row[`${k}_ok`] = ev.eligible ? 1 : 0;
    row[`${k}_reason`] = ev.reason;
    row[`${k}_gold`] = ev.total;
  }
  return { row, metrics: m, tech, wood, leather };
}

function rejectTally(rows, orderKey) {
  const reasons = {};
  let ok = 0;
  for (const r of rows) {
    if (r[`${orderKey}_ok`]) ok += 1;
    else reasons[r[`${orderKey}_reason`]] = (reasons[r[`${orderKey}_reason`]] || 0) + 1;
  }
  const main = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0] || ['none', 0];
  return { qualified: ok, reasons, mainReason: main[0], mainCount: main[1] };
}

function filterStage(counts, unlocked) {
  return Object.keys(counts).every((id) => unlocked.includes(id) || !counts[id]);
}

export function searchAll() {
  const rows = [];
  let permSum = 0;
  let floatMismatch = 0;
  const colMin = Object.fromEntries(MAT_ORDER.map((id) => [id, 10]));
  const colMax = Object.fromEntries(MAT_ORDER.map((id) => [id, 0]));
  for (const counts of enumerateCounts()) {
    const v = validateCounts(counts);
    if (!v.ok) throw new Error('enum produced invalid counts');
    const built = recipeRow(counts);
    const rawSlots = [];
    for (const id of MAT_ORDER) for (let i = 0; i < (counts[id] || 0); i++) rawSlots.push(id);
    let w = 0;
    for (const id of rawSlots) w += MATERIALS_TABLE[id].weight;
    if (Math.abs(w - built.metrics.weight) > 1e-9 && Math.abs(Math.round(w * 100) / 100 - built.metrics.weight) > 1e-9) {
      floatMismatch += 1;
    }
    permSum += built.row.perm;
    for (const id of MAT_ORDER) {
      const n = counts[id] || 0;
      colMin[id] = Math.min(colMin[id], n);
      colMax[id] = Math.max(colMax[id], n);
    }
    rows.push(built.row);
  }
  return { rows, permSum, floatMismatch, colMin, colMax };
}

function pickThree(cands, scoreFns) {
  const used = new Set();
  const out = {};
  for (const [name, fn] of Object.entries(scoreFns)) {
    const ranked = [...cands].sort((a, b) => fn(b) - fn(a) || a.cost - b.cost);
    const pick = ranked.find((r) => !used.has(r.key)) || ranked[0] || null;
    if (pick) used.add(pick.key);
    out[name] = pick;
  }
  return out;
}

function optionView(r) {
  if (!r) return null;
  return {
    key: r.key,
    counts: Object.fromEntries(MAT_ORDER.filter((id) => r[id]).map((id) => [id, r[id]])),
    weight: r.weight, sharpness: r.sharpness, toughness: r.toughness, cost: r.cost,
    steelEquiv: r.steelEquiv, repair: r.repair,
  };
}

export function queryRecipes(rows, q) {
  const unlocked = q.unlocks || STAGE_UNLOCKS.allPlayable;
  const stock = q.stock || null;
  const budget = q.budget ?? Infinity;
  let pool = rows.filter((r) => {
    const counts = Object.fromEntries(MAT_ORDER.map((id) => [id, r[id]]));
    if (!filterStage(counts, unlocked)) return false;
    if (stock && !stockFits(stock, counts)) return false;
    if (r.cost > budget) return false;
    return true;
  });
  if (q.order) pool = pool.filter((r) => r[`${q.order}_ok`]);
  if (q.role) {
    const ch = CHARACTER_COMFORT[q.role];
    if (ch) pool = pool.filter((r) => r.weight >= ch.comfortMin && r.weight <= ch.comfortMax);
  }
  return pool;
}

export function runX02({ writeRecipes = true } = {}) {
  const t0 = Date.now();
  const expected = starsAndBars(10, 9);
  if (expected !== 43758) throw new Error(`stars and bars ${expected}`);
  const { rows, permSum, floatMismatch, colMin, colMax } = searchAll();
  if (rows.length !== 43758) throw new Error(`recipe count ${rows.length}`);
  if (permSum !== 9 ** 10) throw new Error(`perm sum ${permSum}`);
  for (const id of MAT_ORDER) {
    if (colMin[id] !== 0 || colMax[id] !== 10) throw new Error(`col range ${id}`);
  }
  const keys = new Set(rows.map((r) => r.key));
  if (keys.size !== rows.length) throw new Error('duplicate keys');

  // 换序等价：同一计数的两种展开必须同指标
  const a = computeBilletMetrics(expandRecipeToSlots({ iron: 3, steel: 3, mithril: 4 }));
  const b = computeBilletMetrics(['mithril', 'steel', 'iron', 'mithril', 'steel', 'iron', 'mithril', 'steel', 'mithril', 'iron']);
  const orderInvariant = a.weight === b.weight && a.sharpness === b.sharpness && a.toughness === b.toughness;

  const startRows = rows.filter((r) => stockFits(START_STOCK, Object.fromEntries(MAT_ORDER.map((id) => [id, r[id]]))));
  const stage1 = rows.filter((r) => filterStage(Object.fromEntries(MAT_ORDER.map((id) => [id, r[id]])), STAGE_UNLOCKS.stage1));
  const stage2 = rows.filter((r) => filterStage(Object.fromEntries(MAT_ORDER.map((id) => [id, r[id]])), STAGE_UNLOCKS.stage2));

  const orderSummaries = [];
  for (const k of ORDER_KEYS) {
    const spec = ORDER_SLIPS[k];
    const unlimited = rejectTally(rows, k);
    const inv = rejectTally(startRows, k);
    const s1 = rejectTally(stage1, k);
    const s2 = rejectTally(stage2, k);
    const okRows = rows.filter((r) => r[`${k}_ok`]);
    const cheapest = [...okRows].sort((a, b) => a.cost - b.cost)[0] || null;
    orderSummaries.push({
      order: k,
      title: spec.title,
      buyer: spec.buyerName,
      wielder: spec.wielderName,
      collectionOnly: spec.requirePureMaterial === 'gold',
      preferredHandle: spec.preferredHandle,
      depositGold: spec.depositGold || 0,
      unlimited,
      startInventory: inv,
      stage1: s1,
      stage2: s2,
      cheapest: optionView(cheapest),
      cheapestGross: cheapest ? cheapest[`${k}_gold`] : 0,
      cheapestMaterialDelta: cheapest ? cheapest[`${k}_gold`] - cheapest.cost : null,
      note: spec.depositGold
        ? '订金 35 只是预收现金流，交货时抵扣，不把合同总额再加一次订金。'
        : '合同额是交货收入，净利润还要扣材料成本。',
    });
  }
  writeCsv('orders.csv', orderSummaries.map((o) => ({
    order: o.order,
    title: o.title,
    buyer: o.buyer,
    wielder: o.wielder,
    collectionOnly: o.collectionOnly ? 1 : 0,
    preferredHandle: o.preferredHandle,
    depositGold: o.depositGold,
    unlimitedQualified: o.unlimited.qualified,
    unlimitedMainReject: o.unlimited.mainReason,
    startQualified: o.startInventory.qualified,
    stage1Qualified: o.stage1.qualified,
    stage2Qualified: o.stage2.qualified,
    cheapestKey: o.cheapest?.key || '',
    cheapestCost: o.cheapest?.cost ?? '',
    cheapestGross: o.cheapestGross,
    cheapestMaterialDelta: o.cheapestMaterialDelta ?? '',
    note: o.note,
  })));

  if (writeRecipes) writeCsvGz('recipes.csv.gz', rows);

  const uses = [
    { id: 'lea_feather', role: 'lea', order: 'whiteFeather', stock: null, unlocks: STAGE_UNLOCKS.allPlayable, budget: 9999 },
    { id: 'eileen_patrol', role: 'eileen', order: 'smallGuildBatch', stock: null, unlocks: STAGE_UNLOCKS.allPlayable, budget: 9999 },
    { id: 'bran_heavy', role: 'bran', order: 'heavyBreaker', stock: null, unlocks: STAGE_UNLOCKS.allPlayable, budget: 9999 },
    { id: 'gold_collect', role: null, order: 'goldCollector', stock: null, unlocks: STAGE_UNLOCKS.allPlayable, budget: 9999 },
    { id: 'start_stock_lea', role: 'lea', order: 'whiteFeather', stock: START_STOCK, unlocks: STAGE_UNLOCKS.stage1, budget: 9999 },
    { id: 'lin_self', role: 'lin', order: null, stock: null, unlocks: STAGE_UNLOCKS.allPlayable, budget: 120 },
  ];

  const recommendations = {};
  for (const u of uses) {
    const pool = queryRecipes(rows, u);
    if (!pool.length) {
      const probeCounts = { iron: 8, steel: 2 };
      recommendations[u.id] = {
        solvable: false,
        missing: u.stock ? materialShortfall(u.stock, probeCounts) : [],
        reason: '当前库存、阶段或预算下没有合格配方',
      };
      continue;
    }
    const combatPool = pool.filter((r) => r.sharpness >= 20 || u.order === 'goldCollector');
    const usePool = combatPool.length ? combatPool : pool;
    const three = pickThree(usePool, {
      economy: (r) => -r.cost * 1000 + (u.order ? r[`${u.order}_gold`] : 0),
      safe: (r) => r.toughness * 10 + r.durability - r.repair - Math.max(0, 22 - r.sharpness) * 8,
      performance: (r) => r.sharpness * 10 - r.weight,
    });
    const fail = rows.find((r) => u.order && !r[`${u.order}_ok`] && r.iron + r.steel === 10);
    recommendations[u.id] = {
      solvable: true,
      pool: pool.length,
      economy: optionView(three.economy),
      safe: optionView(three.safe),
      performance: optionView(three.performance),
      distinct: new Set([three.economy?.key, three.safe?.key, three.performance?.key]).size,
      failExample: fail ? { key: fail.key, reason: fail[`${u.order}_reason`], weight: fail.weight } : null,
      minReplace: three.economy && three.performance && three.economy.key !== three.performance.key
        ? `若要从经济方案改到性能方案，按计数差替换材料，而不是重开十格。`
        : '三套若重合，说明该用途约束已经把选择压成一条窄带。',
    };
  }

  const summary = {
    version: VERSION,
    uniqueRecipes: rows.length,
    expectedUnique: 43758,
    permWeighted: permSum,
    expectedPerm: 9 ** 10,
    floatMismatch,
    orderInvariant,
    startInventoryFeasible: startRows.length,
    stage1: stage1.length,
    stage2: stage2.length,
    colMin,
    colMax,
    orders: orderSummaries,
    recommendations,
    elapsedMs: Date.now() - t0,
  };
  writeJson('x02-summary.json', summary);

  const md = [];
  md.push('# X02 十格全量搜索与订单可达性');
  md.push('');
  md.push(`去重配方 **${rows.length}**，期望 43,758。排列加权 **${permSum}**，期望 9^10 = 3,486,784,401。换序等价：${orderInvariant ? '通过' : '失败'}。浮点边界异常计数：${floatMismatch}。`);
  md.push('');
  md.push(`开局库存可行满十格：${startRows.length}（仅铁钢时为 11，但钢最多 4 份，故为 5）。`);
  md.push('');
  md.push('| 订单 | 买主 | 用剑人 | 不限库存合格 | 开局合格 | 主拒因 | 最便宜成本 | 交货额 |');
  md.push('|---|---|---|---:|---:|---|---:|---:|');
  for (const o of orderSummaries) {
    md.push(`| ${o.title} | ${o.buyer} | ${o.wielder} | ${o.unlimited.qualified} | ${o.startInventory.qualified} | ${o.unlimited.mainReason} | ${o.cheapest?.cost ?? '-'} | ${o.cheapestGross} |`);
  }
  md.push('');
  md.push('巡防签收哈克、用剑艾琳；白羽买用都是莉雅；纯金是收藏。订金续单的 35 金只预收一次。');
  md.push('');
  md.push('查询例子：');
  md.push('');
  md.push('```sh');
  md.push('node docs/collab/grok/round1/lab/query.mjs --role lea --order whiteFeather --stock start --budget 200 --unlocks stage1');
  md.push('```');
  md.push('');
  md.push(`耗时 ${summary.elapsedMs} ms。完整配方见 \`recipes.csv.gz\`。`);
  writeText('x02-report.md', `${md.join('\n')}\n`);
  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = runX02();
  console.log(JSON.stringify({ ok: true, unique: r.uniqueRecipes, perm: r.permWeighted, elapsedMs: r.elapsedMs }));
}
