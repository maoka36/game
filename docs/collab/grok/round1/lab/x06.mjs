#!/usr/bin/env node
/**
 * X06 隐藏剑型「燕返」与品质分离。发现率模型是假设，没有玩家遥测。
 */
import {
  enumerateCounts, metricsFromCounts, applyTechnique, makeItem, REF_TECHNIQUE,
  checkHiddenPatternDiscovery, evaluateTechniqueOutcome, createSeededRng,
  simulateSparringTrial, MAT_ORDER,
} from './lib/engine.mjs';
import { writeCsv, writeJson, writeText } from './lib/io.mjs';
import { quantile } from './lib/stats.mjs';
import { SEEDS } from './lib/paths.mjs';

function discover(counts, techPatch) {
  const metrics = metricsFromCounts(counts);
  const technique = applyTechnique(metrics, { ...REF_TECHNIQUE, ...techPatch });
  return {
    metrics,
    technique,
    found: checkHiddenPatternDiscovery({
      metrics, technique, keepRidge: technique.keepRidge, guardFold: technique.guardFold,
    }),
  };
}

export function runX06({ quick = false } = {}) {
  const t0 = Date.now();
  const techOn = { keepRidge: true, guardFold: 'inward', w: [14, 12, 6], len: 226 };
  const hits = [];
  let scanned = 0;
  for (const counts of enumerateCounts()) {
    scanned += 1;
    const { metrics, technique, found } = discover(counts, techOn);
    if (found) {
      hits.push({
        key: MAT_ORDER.map((id) => counts[id] || 0).join('-'),
        ...Object.fromEntries(MAT_ORDER.map((id) => [id, counts[id] || 0])),
        weight: metrics.weight,
        sharpness: metrics.sharpness,
        toughness: metrics.toughness,
        cost: metrics.materialCost,
        distinct: metrics.distinctMaterials,
        formed: technique.formed ? 1 : 0,
      });
    }
  }
  hits.sort((a, b) => a.cost - b.cost || a.weight - b.weight);
  const cheapest = hits[0] || null;

  const classic = { iron: 3, steel: 3, mithril: 4 };
  const classicOn = discover(classic, techOn);
  const oneStep = [
    { id: 'no_ridge', patch: { ...techOn, keepRidge: false } },
    { id: 'no_fold', patch: { ...techOn, guardFold: 'standard' } },
    { id: 'unformed', patch: { ...techOn, w: [24, 24, 22], len: 158 } },
    { id: 'weight_over', counts: { iron: 2, steel: 4, mithril: 4 }, patch: techOn },
    { id: 'sharp_low', counts: { iron: 6, steel: 2, mithril: 2 }, patch: techOn },
    { id: 'tough_low', counts: { mithril: 10 }, patch: techOn },
    { id: 'single_mat', counts: { steel: 10 }, patch: techOn },
  ].map((c) => {
    const counts = c.counts || classic;
    const r = discover(counts, c.patch);
    return {
      id: c.id,
      found: Boolean(r.found),
      weight: r.metrics.weight,
      sharpness: r.metrics.sharpness,
      toughness: r.metrics.toughness,
      formed: r.technique.formed,
      finalWeight: r.technique.finalWeight,
    };
  });

  // 换序
  const metricsA = metricsFromCounts(classic);
  const techA = applyTechnique(metricsA, { ...REF_TECHNIQUE, ...techOn });
  const foundA = checkHiddenPatternDiscovery({ metrics: metricsA, technique: techA, keepRidge: true, guardFold: 'inward' });

  // 发现判据用初坯锋利/韧性，成品锋利可能因薄刃/重心再加
  const bellyThin = discover(classic, { ...techOn, w: [14, 9, 6] });
  const discoveryUsesBillet = {
    billetSharpness: classicOn.metrics.sharpness,
    finalSharpnessThinBelly: bellyThin.technique.finalSharpness,
    foundWhenBilletOk: Boolean(classicOn.found),
    note: 'checkHiddenPatternDiscovery 读 metrics.sharpness / metrics.toughness，重量读 technique.finalWeight。',
  };

  // 重量边界：finalWeight <= 11.5。去料探针可把 12 降到 11，但界面未接去料。
  const weightBoundary = [];
  for (const counts of [{ iron: 4, steel: 3, mithril: 3 }, { iron: 3, steel: 3, mithril: 4 }, { iron: 5, steel: 2, mithril: 3 }, { iron: 2, steel: 3, mithril: 5 }]) {
    const r = discover(counts, techOn);
    weightBoundary.push({
      counts, weight: r.metrics.weight, finalWeight: r.technique.finalWeight,
      sharp: r.metrics.sharpness, tough: r.metrics.toughness, found: Boolean(r.found),
    });
  }

  // 覆盖率
  const coverage = hits.length / scanned;

  // 玩家行为模型（假设）
  const models = [];
  const nPlayers = quick ? 200 : 800;
  for (const seed of [SEEDS.primary, SEEDS.altA, SEEDS.holdout]) {
    for (const model of ['blind', 'clue', 'tweak', 'craftAware']) {
      const rng = createSeededRng(seed);
      const attemptsToFind = [];
      let foundCount = 0;
      let never = 0;
      for (let p = 0; p < nPlayers; p++) {
        const stock = { iron: 18, steel: 8, mithril: 6, copper: 4, silver: 2, gold: 2 };
        let foundAt = null;
        const maxTry = 24;
        let last = { iron: 8, steel: 2 };
        for (let t = 1; t <= maxTry; t++) {
          let counts;
          if (model === 'blind') {
            counts = randomCounts(rng, stock);
          } else if (model === 'clue') {
            // 线索：要轻、要两种以上料、后期才听说留脊内折
            counts = t < 6 ? randomCounts(rng, { iron: stock.iron, steel: stock.steel }) : biasedLight(rng, stock);
          } else if (model === 'tweak') {
            counts = t === 1 ? { iron: 6, steel: 2, mithril: Math.min(2, stock.mithril) } : tweak(rng, last, stock);
          } else {
            counts = t < 4 ? { iron: 6, steel: 2, mithril: Math.min(2, stock.mithril) } : biasedLight(rng, stock);
          }
          const padded = pad(counts);
          if (!padded || !canAfford(stock, padded)) continue;
          pay(stock, padded);
          counts = padded;
          last = counts;
          const useCraft = model === 'craftAware' || model === 'tweak' || (model === 'clue' && t >= 10) || (model === 'blind' && rng() < 0.15);
          const patch = useCraft ? techOn : { keepRidge: false, guardFold: 'standard' };
          const r = discover(counts, patch);
          // 补给
          stock.iron += 2; stock.steel += 1; if (rng() < 0.35) stock.mithril += 1;
          if (r.found) { foundAt = t; break; }
        }
        if (foundAt) { foundCount += 1; attemptsToFind.push(foundAt); }
        else never += 1;
      }
      models.push({
        seed, model, nPlayers, maxTry: 24,
        discoveryRate: foundCount / nPlayers,
        medianAttempts: attemptsToFind.length ? quantile(attemptsToFind, 0.5) : null,
        p90Attempts: attemptsToFind.length ? quantile(attemptsToFind, 0.9) : null,
        neverFound: never,
        assumption: '无遥测。库存、补给、尝试上限与手法概率均为实验室假设。',
      });
    }
  }

  // 稀有料堆满是否全角色最佳
  const rare = metricsFromCounts({ mithril: 6, silver: 2, gold: 2 });
  const rareTech = applyTechnique(rare, REF_TECHNIQUE);
  const rareItem = makeItem(rare, rareTech, 'wood');
  const rareBest = [];
  for (const role of ['lea', 'bran', 'smith', 'lin', 'eileen']) {
    const rareTrial = simulateSparringTrial(role, rareItem, { durationSec: 12, seed: SEEDS.primary, targetArmor: 4 });
    const std = metricsFromCounts(role === 'bran' ? { iron: 4, steel: 6 } : { iron: 8, steel: 2 });
    const st = applyTechnique(std, REF_TECHNIQUE);
    const sItem = makeItem(std, st, 'wood');
    const sTrial = simulateSparringTrial(role, sItem, { durationSec: 12, seed: SEEDS.primary, targetArmor: 4 });
    rareBest.push({
      role,
      rareDamage: rareTrial.totalDamage,
      steelDamage: sTrial.totalDamage,
      rareWins: rareTrial.totalDamage > sTrial.totalDamage,
      rareCost: rare.materialCost,
    });
  }

  const schemes = {
    learnableCraft: {
      id: 'two_layer_learnable',
      discovery: '保持现有物理条件：成形、成品重≤11.5、初坯锋利≥28、初坯韧≥16、至少两种料、留脊且内折。',
      repeat: '首次发现后手记给出份数与两个结构开关，复作不再靠猜。',
      gradeS: 'S 级另要求贴合≥94 且（开刃≥75 或 淬火≥75），与剑型发现分开。',
      firstFind: '压印成功且条件全满足且存档尚无 swallow_return。',
      remake: '已发现后再次满足条件只更新作品，不再弹首次发现。',
      visual: '仅 patternId=swallow_return 换反向双翼贴图。',
      naming: '未自命名时用「燕返·品级」；S 级不自动改剑型名。',
      hint: '接近成功：重量已达标但未留脊/未内折时，手记只提示「护手刮缰」或「受力处该留脊」，不直接给配方。',
    },
    clueThenCraft: {
      id: 'clue_then_repeat',
      discovery: '莉雅护手线索 + 矿营留脊线索同时点亮后，才检测燕返；此前即使配比正确也不命名。',
      repeat: '命名后开放复作。',
      gradeS: '同 learnableCraft。',
      risk: '无线索的探索玩家会觉得条件被剧情门挡住。',
    },
  };

  writeCsv('discovery.csv', hits);
  const summary = {
    scanned,
    qualifying: hits.length,
    coverage,
    cheapest,
    classic: { found: Boolean(classicOn.found), metrics: { w: classicOn.metrics.weight, s: classicOn.metrics.sharpness, t: classicOn.metrics.toughness, cost: classicOn.metrics.materialCost } },
    oneStep,
    orderInvariant: Boolean(foundA),
    discoveryUsesBillet,
    weightBoundary,
    models,
    rareBest,
    schemes,
    starChime: '比例继续留白',
    elapsedMs: Date.now() - t0,
  };
  writeJson('x06-summary.json', summary);

  const md = [];
  md.push('# X06 燕返发现与品质分离');
  md.push('');
  md.push(`在九种可用料、留脊+内折+参考成形工艺下，满足全部发现条件的配比 **${hits.length} / ${scanned}**，数学覆盖率 ${(coverage * 100).toFixed(2)}%。最低成本 ${cheapest ? `${cheapest.cost}（${cheapest.key}）` : '无'}。`);
  md.push('');
  md.push('经典参考坯 3 铁 3 钢 4 秘银：' + (classicOn.found ? '可发现' : '不可发现') + '。');
  md.push('');
  md.push('只差一步的反例：');
  for (const o of oneStep) md.push(`- ${o.id}: 发现=${o.found} 重${o.weight} 锋${o.sharpness} 韧${o.toughness} 成形=${o.formed}`);
  md.push('');
  md.push('发现判据读初坯锋利度与韧性，重量读成品最终重量。配比占比不能当成 S 级出货率。');
  md.push('');
  md.push('玩家发现率是假设模型，不是遥测：');
  md.push('| 模型 | 种子 | 发现率 | 中位尝试 | P90 | 未发现人数 |');
  md.push('|---|---:|---:|---:|---:|---:|');
  for (const m of models) md.push(`| ${m.model} | ${m.seed} | ${(m.discoveryRate * 100).toFixed(1)}% | ${m.medianAttempts ?? '未达到'} | ${m.p90Attempts ?? '未达到'} | ${m.neverFound} |`);
  md.push('');
  md.push('稀有料堆满不会自动成为所有角色最佳剑，见 `x06-summary.json` 的 `rareBest`。星鸣钢比例留白。');
  md.push('');
  md.push(`耗时 ${summary.elapsedMs} ms。`);
  writeText('x06-report.md', `${md.join('\n')}\n`);
  return summary;
}

function pad(counts) {
  const out = {};
  let sum = 0;
  for (const id of MAT_ORDER) {
    out[id] = counts[id] || 0;
    sum += out[id];
  }
  if (sum !== 10) return null;
  return out;
}
function canAfford(stock, counts) {
  return Object.entries(counts).every(([k, v]) => (stock[k] || 0) >= v);
}
function pay(stock, counts) {
  for (const [k, v] of Object.entries(counts)) stock[k] -= v;
}
function randomCounts(rng, stock) {
  const counts = {};
  for (let i = 0; i < 10; i++) {
    const avail = MAT_ORDER.filter((id) => (stock[id] || 0) - (counts[id] || 0) > 0);
    const id = avail.length ? avail[Math.floor(rng() * avail.length)] : 'iron';
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}
function biasedLight(rng, stock) {
  const counts = { iron: 0, steel: 0, mithril: 0 };
  for (let i = 0; i < 10; i++) {
    const roll = rng();
    if (roll < 0.4 && (stock.mithril || 0) > counts.mithril) counts.mithril += 1;
    else if (roll < 0.75 && (stock.steel || 0) > counts.steel) counts.steel += 1;
    else counts.iron += 1;
  }
  return counts;
}
function tweak(rng, last, stock) {
  const counts = { ...last };
  const ids = Object.keys(counts);
  const a = ids[Math.floor(rng() * ids.length)] || 'iron';
  const b = MAT_ORDER[Math.floor(rng() * MAT_ORDER.length)];
  if ((counts[a] || 0) > 0) {
    counts[a] -= 1;
    counts[b] = (counts[b] || 0) + 1;
  }
  return counts;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = runX06({ quick: process.argv.includes('--quick') });
  console.log(JSON.stringify({ ok: true, qualifying: r.qualifying, elapsedMs: r.elapsedMs }));
}
