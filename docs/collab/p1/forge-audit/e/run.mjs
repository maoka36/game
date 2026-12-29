#!/usr/bin/env node
/**
 * Group E runner entry.
 *   node docs/collab/p1/forge-audit/e/run.mjs --quick --seed 104729 --samples 8
 *   node docs/collab/p1/forge-audit/run.mjs --quick --group E --seed 104729
 *
 * Verdicts come from live forge-rules / forge-data / craft-rules. No self-scored formulas.
 */
import { createHash } from 'node:crypto';
import {
  BRAN_FIRST_ORDER,
  GRIPS,
  HANDLES,
  MAX_LOSS,
  MIX_COUNT,
  ORDER_SLIPS,
  REAL_ORDERS,
  chapter1CityStock,
  deliveryOf,
  finishedItem,
  fitsStock,
  metricsOf,
  previewItem,
  slotsFromCounts,
  visitMixes,
} from './lib.mjs';

function parseArgs(argv) {
  const out = {
    mode: argv.includes('--full') ? 'full' : 'quick',
    seed: 104729,
    samples: null,
    jobs: 1,
    chunk: 0,
    chunks: 1,
    strategyVersion: 'four-process-v1',
    strategyParams: {},
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--seed') out.seed = Number(argv[++i]) >>> 0;
    else if (a === '--samples') out.samples = Number(argv[++i]);
    else if (a === '--jobs') out.jobs = Math.max(1, Number(argv[++i]) || 1);
    else if (a === '--chunk') out.chunk = Number(argv[++i]) || 0;
    else if (a === '--chunks') out.chunks = Math.max(1, Number(argv[++i]) || 1);
    else if (a === '--strategy-version') out.strategyVersion = String(argv[++i] ?? 'four-process-v1');
    else if (a === '--strategy-params') out.strategyParams = JSON.parse(argv[++i] || '{}');
    else if (a === '--group') i += 1;
  }
  if (out.samples == null || !Number.isFinite(out.samples)) {
    out.samples = out.mode === 'full' ? 64 : 8;
  }
  return out;
}

function mulberry32(a) {
  let n = a >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function digestOf(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function evaluateMix(slots) {
  const metrics = metricsOf(slots);
  const orders = {};
  for (const order of REAL_ORDERS) {
    const row = {};
    for (const g of GRIPS) {
      const wood = deliveryOf(order, previewItem({ metrics, grip: g.grip, handle: 'wood' }));
      const leather = deliveryOf(order, previewItem({ metrics, grip: g.grip, handle: 'leather' }));
      const fin0 = finishedItem({
        metrics,
        profileId: g.key === 'two' ? 'armorPiercer' : 'light',
        grip: g.grip,
        handle: 'leather',
        trimmedScrap: 0,
      });
      const finMax = finishedItem({
        metrics,
        profileId: g.key === 'two' ? 'armorPiercer' : 'light',
        grip: g.grip,
        handle: 'leather',
        trimmedScrap: MAX_LOSS,
      });
      row[g.key] = {
        previewWood: wood.reason,
        previewLeather: leather.reason,
        previewOk: leather.eligible,
        handleSame: wood.eligible === leather.eligible,
        finish0: deliveryOf(order, fin0.item).reason,
        finishMax: deliveryOf(order, finMax.item).reason,
        finish0Weight: fin0.item.weight,
        finishMaxWeight: finMax.item.weight,
      };
    }
    orders[order.slipKey] = row;
  }
  return {
    counts: metrics.counts,
    weight: metrics.weight,
    pureSteel: metrics.pureSteel,
    steelEquiv: metrics.steelEquiv,
    cityFits: fitsStock(chapter1CityStock(), metrics.counts),
    orders,
  };
}

function smoke() {
  const heavy = metricsOf(slotsFromCounts({ iron: 4, steel: 6 }));
  const patrol = metricsOf(slotsFromCounts({ iron: 8, steel: 2 }));
  const atMin = metricsOf(slotsFromCounts({ iron: 6, steel: 4 }));
  const alloy = metricsOf(slotsFromCounts({ iron: 2, featherSteel: 8 }));
  const heavyTwo = deliveryOf(ORDER_SLIPS.heavyBreaker, previewItem({
    metrics: heavy, grip: 'two', handle: 'leather',
  }));
  const heavyOne = deliveryOf(ORDER_SLIPS.heavyBreaker, previewItem({
    metrics: heavy, grip: 'one', handle: 'leather',
  }));
  const heavyNone = deliveryOf(ORDER_SLIPS.heavyBreaker, previewItem({
    metrics: heavy, grip: undefined, handle: 'leather',
  }));
  const patrolOne = deliveryOf(ORDER_SLIPS.smallGuildBatch, previewItem({
    metrics: patrol, grip: 'one', handle: 'wood',
  }));
  const patrolTwo = deliveryOf(ORDER_SLIPS.smallGuildBatch, previewItem({
    metrics: patrol, grip: 'two', handle: 'wood',
  }));
  const patrolNone = deliveryOf(ORDER_SLIPS.smallGuildBatch, previewItem({
    metrics: patrol, grip: undefined, handle: 'wood',
  }));
  const branTwo = deliveryOf(BRAN_FIRST_ORDER, previewItem({
    metrics: heavy, grip: 'two', handle: 'leather',
  }));
  const minPreview = deliveryOf(ORDER_SLIPS.heavyBreaker, previewItem({
    metrics: atMin, grip: 'two', handle: 'leather',
  }));
  const minTrim = finishedItem({
    metrics: atMin, profileId: 'armorPiercer', grip: 'two', handle: 'leather', trimmedScrap: 0.4,
  });
  const minTrimVerdict = deliveryOf(ORDER_SLIPS.heavyBreaker, minTrim.item);
  const alloyHeavy = deliveryOf(ORDER_SLIPS.heavyBreaker, previewItem({
    metrics: alloy, grip: 'two', handle: 'leather',
  }));
  const cityHeavySix = fitsStock(chapter1CityStock(), { iron: 4, steel: 6 });
  const mixChecked = visitMixes(() => {});
  const checks = {
    mixChecked,
    mixCountOk: mixChecked === MIX_COUNT,
    heavyTwoOk: heavyTwo.eligible === true,
    heavyOneRefused: heavyOne.reason === 'needTwoHand',
    heavyNoneRefused: heavyNone.reason === 'needTwoHand',
    patrolOneOk: patrolOne.eligible === true,
    patrolTwoRefused: patrolTwo.reason === 'needOneHand',
    patrolNoneOk: patrolNone.eligible === true,
    branTwoOk: branTwo.eligible === true && branTwo.total === 15,
    minPreviewOk: minPreview.eligible === true,
    minTrimTooLight: minTrimVerdict.reason === 'tooLight' && minTrim.item.weight === 13.6,
    alloyNeedSteel: alloy.pureSteel === 0 && alloy.steelEquiv >= 4 && alloyHeavy.reason === 'needSteel',
    cityCannotForgeSixSteel: cityHeavySix === false,
  };
  const passed = Object.entries(checks).every(([k, v]) => (k === 'mixChecked' ? v === MIX_COUNT : v === true));
  return { passed, checks };
}

function loadAllMixes() {
  const mixes = [];
  visitMixes((slots) => { mixes.push([...slots]); });
  return mixes;
}

function sampleTrace(mixes, seed, i) {
  const rng = mulberry32((seed ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0);
  const idx = Math.floor(rng() * mixes.length);
  const evaluated = evaluateMix(mixes[idx]);
  return { i, mixIndex: idx, ...evaluated };
}

function fullCensus(chunk, chunks) {
  const theory = {};
  const city = {};
  for (const order of REAL_ORDERS) {
    theory[order.slipKey] = 0;
    city[order.slipKey] = 0;
  }
  let checked = 0;
  let seen = 0;
  const cityStock = chapter1CityStock();
  visitMixes((slots) => {
    const mixIndex = seen++;
    if (mixIndex % chunks !== chunk) return;
    checked += 1;
    const metrics = metricsOf(slots);
    const cityFits = fitsStock(cityStock, metrics.counts);
    for (const order of REAL_ORDERS) {
      const grip = order.grip || 'one';
      const preview = deliveryOf(order, previewItem({
        metrics, grip, handle: order.preferredHandle || 'leather',
      }));
      if (!preview.eligible) continue;
      theory[order.slipKey] += 1;
      if (cityFits) city[order.slipKey] += 1;
    }
  });
  return { checked, theoryMatchingGripTrim0: theory, cityMatchingGripTrim0: city };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const smokeResult = smoke();
  const mixes = loadAllMixes();
  const traces = [];
  for (let i = 0; i < args.samples; i++) {
    if (i % args.chunks !== args.chunk) continue;
    traces.push(sampleTrace(mixes, args.seed, i));
  }
  const handleStable = traces.every((t) => REAL_ORDERS.every((o) => GRIPS.every((g) => t.orders[o.slipKey][g.key].handleSame)));
  const previewMatchesFinish0 = traces.every((t) => REAL_ORDERS.every((o) => GRIPS.every((g) => {
    const cell = t.orders[o.slipKey][g.key];
    const previewReason = cell.previewLeather;
    return previewReason === cell.finish0;
  })));
  const census = args.mode === 'full' ? fullCensus(args.chunk, args.chunks) : null;
  const summary = {
    smoke: smokeResult.checks,
    traces,
    digest: digestOf(traces),
    n: traces.length,
    handleStable,
    previewMatchesFinish0,
    census,
    notes: [
      '理论合格按对口握法、偏好柄、损耗 0；城内可获得只用新档铁 18 / 钢 4。',
      '预览用坯重；成品交货用 evaluateTechniqueOutcome 的 finalWeight。',
    ],
  };
  const passed = smokeResult.passed && handleStable && previewMatchesFinish0
    && traces.length === Math.ceil(Math.max(0, args.samples - args.chunk) / args.chunks)
    && (args.mode !== 'full' || (census && census.checked === Math.ceil((MIX_COUNT - args.chunk) / args.chunks)));
  const out = {
    group: 'E',
    mode: args.mode,
    seed: args.seed,
    samples: args.samples,
    strategyVersion: args.strategyVersion,
    strategyParams: args.strategyParams ?? {},
    chunk: args.chunk,
    chunks: args.chunks,
    passed,
    summary,
  };
  const code = passed ? 0 : 1;
  process.stdout.write(`${JSON.stringify(out)}\n`, () => process.exit(code));
}

try {
  main();
} catch (err) {
  process.stdout.write(`${JSON.stringify({
    group: 'E',
    mode: 'quick',
    seed: 104729,
    samples: 0,
    strategyVersion: 'four-process-v1',
    strategyParams: {},
    chunk: 0,
    chunks: 1,
    passed: false,
    summary: { error: String(err) },
  })}\n`, () => process.exit(1));
}
