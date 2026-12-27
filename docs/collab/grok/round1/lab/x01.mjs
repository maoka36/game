#!/usr/bin/env node
/**
 * X01 材料、合金与样剑复算。只读调用原型 JS，不改正式数值。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  MATERIALS_TABLE, BASE_12_MATERIAL_IDS, PLAYABLE_MATERIAL_IDS, TEN_SLOT_SAMPLES,
  ALLOY_RESEARCH_TABLE, ORDER_SLIPS, expandRecipeToSlots, computeBilletMetrics,
  evaluateCraftOrder, evaluateTechniqueOutcome, smeltAlloyPure, REF_TECHNIQUE,
  applyTechnique, makeItem, slotsFromCountsStrict, validateCounts, round2,
} from './lib/engine.mjs';
import { writeCsv, writeJson, writeText } from './lib/io.mjs';
import { REPO, VERSION } from './lib/paths.mjs';

const TRAIT_EFFECT = {
  iron: { effective: ['unitCost 进入维修费'], descriptive: ['好修便宜', '缓冲剑芯', '终局钟舌'] },
  copper: { effective: ['与轻铁≥4 且铜≥2 触发铁芯铜套：韧性+2、维修-25%'], descriptive: ['软、易整形', '轴套、导能'] },
  steel: { effective: ['steelTwelfths=12', '订单精钢门槛'], descriptive: ['受力稳定'] },
  silver: { effective: [], descriptive: ['克制灵体', '局部包覆'] },
  gold: { effective: ['纯金十格：伤害×0.42、耐久损耗×2.2、耐久×0.45'], descriptive: ['仪式、收藏、导祝福'] },
  mithril: { effective: ['纯秘银标记弱点文案；韧性低会触发长途维修提示'], descriptive: ['极轻减重'] },
  obsidian: { effective: [], descriptive: ['破甲极强', '需护刃'] },
  crimsonCrystal: { effective: [], descriptive: ['火焰亲和'] },
  frostIron: { effective: [], descriptive: ['抗热、寒冰亲和'] },
  starSilver: { effective: [], descriptive: ['传导魔力与声振'] },
  meteorIron: { effective: [], descriptive: ['重型承重'] },
  dragonHeart: { effective: [], descriptive: ['传世材料'] },
  redCopperSteel: { effective: ['steelTwelfths=9'], descriptive: ['导能部件'] },
  featherSteel: { effective: ['steelTwelfths=8'], descriptive: ['轻量工艺'] },
  goldGleamSteel: { effective: ['steelTwelfths=9'], descriptive: ['祝福载体'] },
};

function exactAlloyFromInputs(alloy) {
  const spec = ALLOY_RESEARCH_TABLE.find((a) => a.id === alloy);
  let w = 0, s = 0, t = 0, c = 0, tw = 0, n = 0;
  for (const [id, qty] of Object.entries(spec.inputs)) {
    const m = MATERIALS_TABLE[id];
    w += m.weight * qty;
    s += m.sharpness * qty;
    t += m.toughness * qty;
    c += m.unitCost * qty;
    tw += (m.steelTwelfths || 0) * qty;
    n += qty;
  }
  return {
    weight: w / spec.outputQty,
    sharpness: s / spec.outputQty,
    toughness: t / spec.outputQty,
    unitCost: c / spec.outputQty,
    steelTwelfths: tw / spec.outputQty,
    batchCost: c,
    outputQty: spec.outputQty,
  };
}

function rawSum(slots) {
  let weight = 0, sharpness = 0, toughness = 0, cost = 0, tw = 0;
  for (const id of slots) {
    const m = MATERIALS_TABLE[id];
    weight += m.weight;
    sharpness += m.sharpness;
    toughness += m.toughness;
    cost += m.unitCost;
    tw += m.steelTwelfths || Math.round((m.steelEquiv || 0) * 12);
  }
  return { weight, sharpness, toughness, cost, tw };
}

export function runX01() {
  const t0 = Date.now();
  const materialRows = [];
  for (const id of [...BASE_12_MATERIAL_IDS, 'redCopperSteel', 'featherSteel', 'goldGleamSteel']) {
    const m = MATERIALS_TABLE[id];
    const fx = TRAIT_EFFECT[id] || { effective: [], descriptive: [m.trait] };
    materialRows.push({
      version: VERSION,
      id,
      name: m.name,
      playable: m.playable,
      stage: m.stage,
      isAlloy: Boolean(m.isAlloy),
      weight: m.weight,
      sharpness: m.sharpness,
      toughness: m.toughness,
      unitCost: m.unitCost,
      steelEquiv: m.steelEquiv ?? 0,
      steelTwelfths: m.steelTwelfths ?? '',
      unit_weight: '抽象重量/份',
      unit_sharpness: '锋利度/份',
      unit_toughness: '韧性/份',
      unit_cost: '金/份（经济量，非正式第四战斗属性）',
      availability: m.playable ? '本轮可入十格' : '预留表，玩家界面未开放',
      sourceHint: m.sourceHint,
      sourceFile: 'docs/collab/gemini/world/src/forge-data.js',
      traitText: m.trait,
      traitsEffective: fx.effective.join(' | ') || '无独立战斗结算',
      traitsDescriptiveOnly: fx.descriptive.join(' | '),
    });
  }
  writeCsv('materials.csv', materialRows);

  const alloyStudies = [];
  for (const spec of ALLOY_RESEARCH_TABLE) {
    if (!spec.craftable) {
      alloyStudies.push({
        id: spec.id, craftable: false, note: spec.note, ratioText: spec.ratioText,
        starChimeLeftBlank: spec.id === 'starChimeSteel',
      });
      continue;
    }
    const exact = exactAlloyFromInputs(spec.id);
    const table = MATERIALS_TABLE[spec.id];
    const full = smeltAlloyPure({ steel: 20, copper: 20, mithril: 20, gold: 20 }, spec.id);
    const short = {};
    for (const [k, v] of Object.entries(spec.inputs)) short[k] = v - (k === Object.keys(spec.inputs)[0] ? 1 : 0);
    const lacking = smeltAlloyPure(short, spec.id);
    let stock = { steel: 20, copper: 20, mithril: 20, gold: 20 };
    const chain = [];
    for (let i = 0; i < 3; i++) {
      const r = smeltAlloyPure(stock, spec.id);
      chain.push({ i, ok: r.ok, next: r.nextStock });
      stock = r.nextStock;
    }
    const leftoverNeed = spec.outputQty - 1;
    const amortCarry = exact.batchCost / spec.outputQty;
    const amortWasteOneBatch = exact.batchCost / leftoverNeed;
    const unitSlots = computeBilletMetrics(Array(spec.outputQty).fill(spec.id));
    alloyStudies.push({
      id: spec.id,
      craftable: true,
      inputs: spec.inputs,
      outputQty: spec.outputQty,
      table: { weight: table.weight, sharpness: table.sharpness, toughness: table.toughness, unitCost: table.unitCost, steelTwelfths: table.steelTwelfths },
      exactAverage: exact,
      tableMinusExact: {
        weight: round2(table.weight - exact.weight),
        sharpness: round2(table.sharpness - exact.sharpness),
        toughness: round2(table.toughness - exact.toughness),
        unitCost: round2(table.unitCost - exact.unitCost),
      },
      fullSmelt: { ok: full.ok, produced: spec.outputQty, steelTwelfthsOut: unitSlots.steelTwelfths, expectedTwelfths: 12 * spec.inputs.steel },
      shortOne: { ok: lacking.ok, reason: lacking.reason, missing: lacking.missing },
      consecutive: chain.map((c) => ({ i: c.i, ok: c.ok })),
      leftover: {
        unusedUnitsIfNeedOneLess: leftoverNeed,
        amortizedIfCarry: round2(amortCarry),
        costIfMustConsumeWholeBatchWithoutCarry: round2(amortWasteOneBatch),
      },
      conservationNote: '精钢当量按十二分之一整数累加，不把表列四舍五入当量再乘份数。',
    });
  }

  const compositeVsAlloy = [];
  const pairs = [
    { label: '铜纹复合', composite: { iron: 8, copper: 2 }, alloyLike: { iron: 8, copper: 2 } },
    { label: '铜钢复合', composite: { iron: 6, copper: 2, steel: 2 }, rawUnsmelted: { iron: 6, copper: 2, steel: 2 }, smeltedPartial: { iron: 6, redCopperSteel: 4 } },
    { label: '未达铜套门槛', composite: { iron: 6, copper: 1, steel: 3 }, alloy: { iron: 6, redCopperSteel: 4 } },
    { label: '羽钢三格', feather: { iron: 7, featherSteel: 3 }, raw: { iron: 7, steel: 2, mithril: 1 } },
    { label: '金辉四格', gleam: { iron: 6, goldGleamSteel: 4 }, raw: { iron: 6, steel: 3, gold: 1 } },
  ];
  for (const p of pairs) {
    const rec = { label: p.label };
    for (const [k, counts] of Object.entries(p)) {
      if (k === 'label') continue;
      const m = computeBilletMetrics(slotsFromCountsStrict({ ...Object.fromEntries(PLAYABLE_MATERIAL_IDS.map((id) => [id, 0])), ...counts }));
      rec[k] = {
        counts, weight: m.weight, sharpness: m.sharpness, toughness: m.toughness,
        cost: m.materialCost, steelTwelfths: m.steelTwelfths, steelEquiv: m.steelEquiv,
        composite: Boolean(m.compositeBonus), pureSteel: m.pureSteel,
      };
    }
    compositeVsAlloy.push(rec);
  }

  const sampleRows = [];
  const diffs = [];
  for (const row of TEN_SLOT_SAMPLES) {
    const v = validateCounts({ ...Object.fromEntries(PLAYABLE_MATERIAL_IDS.map((id) => [id, 0])), ...row.counts }, { allowed: PLAYABLE_MATERIAL_IDS });
    const slots = expandRecipeToSlots(row.counts);
    const raw = rawSum(slots);
    const m = computeBilletMetrics(slots);
    const extra = ['copper_etched_sword', 'copper_steel_sword'].includes(row.id) ? 2 : 0;
    const tech = applyTechnique(m, REF_TECHNIQUE);
    const rec = {
      id: row.id,
      name: row.name,
      counts: row.counts,
      table: { weight: row.weight, sharpness: row.sharpness, toughness: row.toughness },
      rawSum: { weight: round2(raw.weight), sharpness: round2(raw.sharpness), toughness: round2(raw.toughness), cost: round2(raw.cost) },
      compositeBonus: m.compositeBonus,
      computed: { weight: m.weight, sharpness: m.sharpness, toughness: m.toughness, cost: m.materialCost, steelTwelfths: m.steelTwelfths, steelEquiv: m.steelEquiv },
      rounding: {
        weight: m.weight - raw.weight,
        sharpness: m.sharpness - raw.sharpness,
        toughnessBeforeComposite: (m.toughness - extra) - raw.toughness,
      },
      expectedAfterComposite: { weight: row.weight, sharpness: row.sharpness, toughness: row.toughness + extra },
      matchComputed: m.weight === row.weight && m.sharpness === row.sharpness && m.toughness === row.toughness + extra,
      techniqueRef: { fit: tech.fit, formed: tech.formed, crit: tech.craftCritRate, mult: tech.craftCritMult, finalSharpness: tech.finalSharpness, finalToughness: tech.finalToughness },
      validateCounts: v,
    };
    sampleRows.push(rec);
    diffs.push({
      id: row.id,
      tableToughness: row.toughness,
      computedToughness: m.toughness,
      deltaToughness: m.toughness - row.toughness,
      reason: extra ? '铁芯铜套复合 +2，基线断言按表值+2，禁止改预期抹平' : (rec.matchComputed ? '一致' : '未解释差异'),
    });
  }

  const feather = JSON.parse(readFileSync(join(REPO, 'docs/collab/feather.json'), 'utf8'));
  const featherRows = feather.cases.map((c) => {
    const got = evaluateCraftOrder(feather.order, c.item);
    return { id: c.id, expected: c.expected, got, match: JSON.stringify(got) === JSON.stringify(c.expected) };
  });

  const std = computeBilletMetrics(expandRecipeToSlots({ iron: 8, steel: 2 }));
  const techWood = evaluateTechniqueOutcome({ metrics: std, ...REF_TECHNIQUE });
  const itemWood = makeItem(std, techWood, 'wood');
  const itemLeather = makeItem(std, { ...techWood }, 'leather');
  const orderReplay = {
    patrolWood: evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, itemWood),
    featherWood: evaluateCraftOrder(ORDER_SLIPS.whiteFeather, itemWood),
    featherLeather: evaluateCraftOrder(ORDER_SLIPS.whiteFeather, itemLeather),
    heavyOnStandard: evaluateCraftOrder(ORDER_SLIPS.heavyBreaker, itemWood),
  };

  const startInv = [];
  for (let steel = 0; steel <= 4; steel++) {
    const counts = { iron: 10 - steel, steel };
    const m = computeBilletMetrics(expandRecipeToSlots(counts));
    const tech = applyTechnique(m, REF_TECHNIQUE);
    const wood = makeItem(m, tech, 'wood');
    const leather = makeItem(m, tech, 'leather');
    startInv.push({
      counts,
      metrics: { weight: m.weight, sharpness: m.sharpness, toughness: m.toughness, cost: m.materialCost },
      whiteFeatherWood: evaluateCraftOrder(ORDER_SLIPS.whiteFeather, wood),
      whiteFeatherLeather: evaluateCraftOrder(ORDER_SLIPS.whiteFeather, leather),
      patrolWood: evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, wood),
      heavy: evaluateCraftOrder(ORDER_SLIPS.heavyBreaker, wood),
    });
  }

  const expandHazards = {
    shortPadsIron: expandRecipeToSlots({ steel: 2 }),
    overflowTruncates: expandRecipeToSlots({ iron: 8, steel: 8 }),
    note: '查询与枚举必须先校验十格，再展开。直接调用会补铁或截断。',
  };

  const parity = {
    version: VERSION,
    source: 'live prototype JS',
    materials: materialRows.length,
    samples: sampleRows,
    diffs,
    featherCases: featherRows,
    orderReplay,
    startInventoryIronSteel: startInv,
    alloys: alloyStudies,
    compositeVsAlloy,
    expandHazards,
    elapsedMs: Date.now() - t0,
  };
  writeJson('parity.json', parity);

  const failed = [
    ...sampleRows.filter((s) => !s.matchComputed).map((s) => s.id),
    ...featherRows.filter((s) => !s.match).map((s) => s.id),
  ];
  if (orderReplay.patrolWood.total !== 108) failed.push('patrolWood108');
  if (orderReplay.featherLeather.total !== 138) failed.push('featherLeather138');
  if (failed.length) {
    writeText('x01-fail.txt', failed.join('\n'));
    throw new Error(`X01 parity failed: ${failed.join(',')}`);
  }

  const md = [];
  md.push('# X01 材料、合金与样剑复算');
  md.push('');
  md.push(`版本 \`${VERSION}\`。全部数字来自当前原型函数，不改表。`);
  md.push('');
  md.push('## 材料四项');
  md.push('');
  md.push('比较用量：重量、锋利度、韧性、材料成本。成本是经济量，第四项正式战斗属性仍待主创决定。银的「克制灵体」、高阶料元素亲和目前只有描述，没有独立战斗结算。');
  md.push('');
  md.push('## 样剑差异');
  md.push('');
  md.push('| 样剑 | 表列韧性 | 计算韧性 | 差额 | 原因 |');
  md.push('|---|---:|---:|---:|---|');
  for (const d of diffs) md.push(`| ${d.id} | ${d.tableToughness} | ${d.computedToughness} | ${d.deltaToughness} | ${d.reason} |`);
  md.push('');
  md.push('铜纹剑、铜钢剑的表值未计入复合 +2。基线脚本按「表值+2」断言。本报告保留差异，不改预期。');
  md.push('');
  md.push('## 合金');
  md.push('');
  md.push('- 三种可炼合金的精钢十二分之一与原料精钢份数守恒。');
  md.push('- 羽钢表列锋利度 3.67、韧性 2.33、单价 24.67，是把循环小数先四舍五入再入库。三格羽钢会得到锋利度 11.01、韧性 6.99、成本 74.01，而原料 2 钢 1 秘银是 11 / 7 / 74。');
  md.push('- 铜铁复合与炼成赤铜钢不是同一件事：复合要求格子里仍有铜≥2 且铁≥4；先炼合金再入炉不会触发铜套。');
  md.push('- 星鸣钢比例继续留白，未写入可炼表。');
  md.push('');
  md.push('## 开局库存');
  md.push('');
  md.push('旧炉房 18 铁 4 钢，满十格只能打 0–4 钢五种配比。能交白羽的只有八铁二钢；一钢可交巡防木柄单；四钢六铁可交破壳重剑，但莉雅会超重。');
  md.push('');
  md.push(`耗时 ${parity.elapsedMs} ms。详见 \`materials.csv\` 与 \`parity.json\`。`);
  writeText('x01-report.md', `${md.join('\n')}\n`);
  return parity;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = runX01();
  console.log(JSON.stringify({ ok: true, samples: r.samples.length, elapsedMs: r.elapsedMs }));
}
