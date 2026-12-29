#!/usr/bin/env node
/**
 * Group F · 手感与成长：同料同型固定起点的单因素对照与留出复验
 *
 * 仓库根目录：
 *   node docs/collab/p1/forge-audit/f/run.mjs --quick --seed 104729
 *   node docs/collab/p1/forge-audit/run.mjs --quick --group F --seed 104729
 *
 * 只用 craft-rules / forge-rules / forge-data 的真实入口。
 * 假设策略的过关率不是真人留存。本轮先交现状数值的留出检查。
 */
import { createHash } from 'node:crypto';
import * as C from '../../../../collab/gemini/world/src/craft-rules.js';
import { computeBilletMetrics, evaluateCraftOrder, FORGE_PROFILES } from '../../../../collab/gemini/world/src/forge-rules.js';
import { BRAN_FIRST_ORDER, expandRecipeToSlots } from '../../../../collab/gemini/world/src/forge-data.js';
import { HOLDOUT_SEED, parseArgs } from '../lib/cli.mjs';

const TUNE_SEEDS = Object.freeze([104729, 196613]);
const START = Object.freeze({
  iron: 4,
  steel: 6,
  profileId: 'armorPiercer',
  easy: true,
  luck: 0,
  handle: 'leather',
});

const FACTORS = Object.freeze([
  'skilled',
  'pour_dirty',
  'scoop_all',
  'always_light',
  'always_heavy',
  'quench_cool',
  'quench_hot',
  'quench_boil',
  'grind_none',
  'grind_thin',
  'grind_curl',
  'hilt_skip',
]);

function mixSeed(seed, i) {
  return (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) + i * 0xc2b2ae35) >>> 0;
}

function metricsOf() {
  return computeBilletMetrics(expandRecipeToSlots(BRAN_FIRST_ORDER.suppliedCounts));
}

function startCraft(seed) {
  const metrics = metricsOf();
  const craft = C.newCraft({
    metrics,
    profileId: START.profileId,
    seed,
    easy: START.easy,
    luck: START.luck,
    handle: START.handle,
  });
  return { metrics, craft };
}

function skimBlack(craft) {
  let guard = 0;
  while (C.slagLeft(craft) && guard++ < 40) {
    const i = craft.up.findIndex((k) => k === 0);
    if (i >= 0) {
      C.skim(craft, i);
      continue;
    }
    if (craft.deep.includes(0)) {
      C.blow(craft);
      continue;
    }
    break;
  }
}

function scoopAll(craft) {
  let guard = 0;
  while (C.slagLeft(craft) && guard++ < 40) {
    if (craft.up.length) C.skim(craft, 0);
    else C.blow(craft);
  }
}

function aim(craft, heavy) {
  const d = craft.w.map((v, k) => v - C.FORM[craft.form].T[k]);
  const k = d.indexOf(Math.max(...d));
  const useHeavy = heavy == null ? d[k] > 5 : heavy;
  C.strike(craft, 30, C.SEG_AT[k] * C.lengthOf(craft), useHeavy);
}

function hammerToFit(craft, { until = 86, lightOnly = false, heavyOnly = false, max = 48 } = {}) {
  for (let i = 0; i < max && C.fitOf(craft) < until; i++) {
    if (craft.heat < 0.25) {
      if (!C.reheat(craft)) break;
    }
    aim(craft, heavyOnly ? true : lightOnly ? false : null);
  }
}

function grindPasses(craft, passes) {
  for (let p = 0; p < passes; p++) {
    const start = [...craft.edge];
    for (let t = 0; t <= 1; t += 0.02) C.grindAt(craft, t, start);
  }
}

function snapshot(craft, metrics) {
  const formed = C.formed(craft);
  const quenched = craft.stage === 'grind' || craft.stage === 'fit';
  const shape = quenched ? C.shapeOf(craft, metrics) : null;
  const marks = quenched ? C.marksOf(craft) : null;
  const item = shape
    ? {
        kind: 'sword',
        grip: FORGE_PROFILES[craft.profileId].grip,
        formed: shape.formed,
        status: 'free',
        handle: craft.handle,
        weight: shape.finalWeight,
        steel: metrics.pureSteel,
        pureSteel: metrics.pureSteel,
        steelEquiv: metrics.steelEquiv,
        materialCounts: metrics.counts,
      }
    : null;
  const order = item ? evaluateCraftOrder(BRAN_FIRST_ORDER, item) : { eligible: false, reason: 'unformed', total: 0 };
  const wishes = shape ? C.wishStatus(craft, metrics, C.wishesOf(metrics, BRAN_FIRST_ORDER, craft.profileId)) : [];
  return {
    stage: craft.stage,
    fit: C.fitOf(craft),
    formed,
    grade: shape?.grade ?? 0,
    sharp: shape?.finalSharpness ?? null,
    tough: shape?.finalToughness ?? null,
    weight: shape?.finalWeight ?? C.weightOf(craft),
    durability: shape?.durability ?? null,
    repairCost: shape?.repairCost ?? null,
    loss: craft.loss,
    light: craft.light,
    heavy: craft.heavy,
    reheats: craft.reheats,
    folds: craft.folds,
    spots: craft.spots.length,
    cracks: craft.cracks.length,
    quenchHeat: craft.quench?.heat ?? null,
    boil: !!craft.quench?.boil,
    cap: marks?.cap ?? null,
    marks,
    edge: craft.edge ? C.edgeOf(craft) : null,
    eligible: order.eligible === true,
    orderReason: order.reason,
    pay: order.total,
    wishes: wishes.map((w) => ({ key: w.key, now: w.now, goal: w.goal, ok: w.ok })),
    hammers: craft.light + craft.heavy,
  };
}

function play(factor, seed) {
  const { metrics, craft } = startCraft(seed);
  if (factor === 'pour_dirty') {
    C.pour(craft);
  } else if (factor === 'scoop_all') {
    scoopAll(craft);
    C.pour(craft);
  } else {
    skimBlack(craft);
    C.pour(craft);
  }

  hammerToFit(craft, {
    lightOnly: factor === 'always_light',
    heavyOnly: factor === 'always_heavy',
  });

  if (!C.formed(craft)) return { factor, seed, ...snapshot(craft, metrics) };

  if (factor === 'quench_cool') craft.heat = 0.3;
  else if (factor === 'quench_hot') craft.heat = 0.8;
  else if (factor === 'quench_boil') craft.heat = 0.9;
  else if (factor === 'skilled' || factor === 'pour_dirty' || factor === 'scoop_all'
    || factor === 'always_light' || factor === 'always_heavy' || factor === 'grind_none'
    || factor === 'grind_thin' || factor === 'grind_curl' || factor === 'hilt_skip') {
    /* keep remaining heat */
  }

  if (!C.quenchBlade(craft)) return { factor, seed, ...snapshot(craft, metrics) };

  const passes = factor === 'grind_none' ? 0 : factor === 'grind_thin' ? 2 : factor === 'grind_curl' ? 4 : 1;
  grindPasses(craft, passes);
  C.startFit(craft, metrics);
  if (factor !== 'hilt_skip') {
    for (const x of [1, -2, 0]) C.dropPart(craft, x);
  }
  return { factor, seed, ...snapshot(craft, metrics) };
}

function digestOf(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function mean(xs) {
  if (!xs.length) return null;
  return Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(4));
}

function qualityDist(rows) {
  const grades = {};
  const eligible = rows.filter((r) => r.eligible).length;
  for (const r of rows) grades[r.grade] = (grades[r.grade] || 0) + 1;
  return {
    n: rows.length,
    grades,
    eligible,
    formed: rows.filter((r) => r.formed).length,
    fitMean: mean(rows.map((r) => r.fit)),
    sharpMean: mean(rows.filter((r) => r.sharp != null).map((r) => r.sharp)),
    toughMean: mean(rows.filter((r) => r.tough != null).map((r) => r.tough)),
    weightMean: mean(rows.map((r) => r.weight)),
    lossMean: mean(rows.map((r) => r.loss)),
    hammerMean: mean(rows.map((r) => r.hammers)),
  };
}

function identityCheck() {
  const metrics = metricsOf();
  return {
    supplied: { ...BRAN_FIRST_ORDER.suppliedCounts },
    profileId: BRAN_FIRST_ORDER.profileId,
    grip: BRAN_FIRST_ORDER.grip,
    minWeight: BRAN_FIRST_ORDER.minWeight,
    maxWeight: BRAN_FIRST_ORDER.maxWeight,
    minSteel: BRAN_FIRST_ORDER.minSteel,
    pay: BRAN_FIRST_ORDER.baseGold,
    metricsWeight: metrics.weight,
    pureSteel: metrics.pureSteel,
    easy: START.easy,
    luck: START.luck,
    handle: START.handle,
    ok: BRAN_FIRST_ORDER.suppliedCounts.iron === 4
      && BRAN_FIRST_ORDER.suppliedCounts.steel === 6
      && BRAN_FIRST_ORDER.profileId === 'armorPiercer'
      && BRAN_FIRST_ORDER.grip === 'two'
      && metrics.weight === 16
      && metrics.pureSteel === 6
      && BRAN_FIRST_ORDER.minWeight === 14
      && BRAN_FIRST_ORDER.maxWeight === 18
      && BRAN_FIRST_ORDER.baseGold === 15,
  };
}

function directionalClaims(rowsByFactor) {
  const skilled = rowsByFactor.skilled;
  const dirty = rowsByFactor.pour_dirty;
  const scoop = rowsByFactor.scoop_all;
  const light = rowsByFactor.always_light;
  const heavy = rowsByFactor.always_heavy;
  const cool = rowsByFactor.quench_cool;
  const hot = rowsByFactor.quench_hot;
  const boil = rowsByFactor.quench_boil;
  const none = rowsByFactor.grind_none;
  const thin = rowsByFactor.grind_thin;
  const curl = rowsByFactor.grind_curl;
  const skip = rowsByFactor.hilt_skip;
  return [
    {
      id: 'skilled_forms_and_pays',
      ok: skilled.formed && skilled.eligible && skilled.pay === 15 && skilled.weight >= 14 && skilled.weight <= 18,
      actual: { formed: skilled.formed, eligible: skilled.eligible, pay: skilled.pay, weight: skilled.weight },
    },
    {
      id: 'dirty_leaves_more_spots',
      ok: dirty.spots > skilled.spots,
      actual: { dirtySpots: dirty.spots, skilledSpots: skilled.spots },
    },
    {
      id: 'scoop_all_costs_metal',
      ok: scoop.loss > skilled.loss && scoop.spots === 0,
      actual: { scoopLoss: scoop.loss, skilledLoss: skilled.loss, scoopSpots: scoop.spots },
    },
    {
      id: 'light_vs_heavy_tradeoff',
      ok: light.formed && heavy.formed && light.sharp < heavy.sharp && light.tough > heavy.tough,
      actual: { lightSharp: light.sharp, heavySharp: heavy.sharp, lightTough: light.tough, heavyTough: heavy.tough },
    },
    {
      id: 'hot_sharper_than_cool',
      ok: hot.sharp > cool.sharp && cool.tough > hot.tough,
      actual: { hotSharp: hot.sharp, coolSharp: cool.sharp, hotTough: hot.tough, coolTough: cool.tough },
    },
    {
      id: 'boil_caps_grade',
      ok: boil.boil === true && boil.cap === 1 && boil.tough < cool.tough,
      actual: { boil: boil.boil, cap: boil.cap, boilTough: boil.tough, coolTough: cool.tough },
    },
    {
      id: 'one_grind_beats_none',
      ok: skilled.sharp > none.sharp,
      actual: { skilledSharp: skilled.sharp, noneSharp: none.sharp },
    },
    {
      id: 'thin_grind_raises_sharp_cuts_tough',
      ok: thin.sharp > skilled.sharp && thin.tough < skilled.tough,
      actual: { thinSharp: thin.sharp, skilledSharp: skilled.sharp, thinTough: thin.tough, skilledTough: skilled.tough },
    },
    {
      id: 'curl_caps_or_hurts',
      ok: (curl.edge?.burr ?? 0) > 0 && curl.cap <= 2 && curl.tough < skilled.tough,
      actual: { burr: curl.edge?.burr ?? null, cap: curl.cap, curlTough: curl.tough, skilledTough: skilled.tough },
    },
    {
      id: 'skipped_hilt_still_order_ok',
      ok: skip.formed && skip.eligible && skip.tough < skilled.tough,
      actual: { skipEligible: skip.eligible, skipTough: skip.tough, skilledTough: skilled.tough },
    },
    {
      id: 'weight_stays_in_order_band',
      ok: [skilled, dirty, scoop, light, heavy].every((r) => r.weight >= 14 && r.weight <= 18),
      actual: {
        skilled: skilled.weight, dirty: dirty.weight, scoop: scoop.weight, light: light.weight, heavy: heavy.weight,
      },
    },
  ];
}

function runFactorSet(seed) {
  const rows = {};
  for (const factor of FACTORS) rows[factor] = play(factor, seed);
  return rows;
}

function holdoutCheck() {
  const holdoutSeed = HOLDOUT_SEED;
  const replayA = play('skilled', holdoutSeed);
  const replayB = play('skilled', holdoutSeed);
  const replayMatch = digestOf(replayA) === digestOf(replayB);

  const holdoutRows = runFactorSet(holdoutSeed);
  const claims = directionalClaims(holdoutRows);
  const failed = claims.filter((c) => !c.ok);
  const tuneLeak = TUNE_SEEDS.includes(holdoutSeed);

  const skilledHoldout = [];
  const dirtyHoldout = [];
  for (let i = 0; i < 8; i++) {
    skilledHoldout.push(play('skilled', mixSeed(holdoutSeed, i)));
    dirtyHoldout.push(play('pour_dirty', mixSeed(holdoutSeed, i)));
  }
  const spotSig = (seed) => {
    const { craft } = startCraft(seed);
    C.pour(craft);
    return craft.spots.map((s) => [s.t, s.u]);
  };
  const holdoutDigest = digestOf([0, 1, 2, 3, 4, 5, 6, 7].map((i) => spotSig(mixSeed(holdoutSeed, i))));
  const tuneDigest = digestOf([0, 1, 2, 3, 4, 5, 6, 7].map((i) => spotSig(mixSeed(TUNE_SEEDS[0], i))));

  return {
    holdoutSeed,
    tuneSeeds: [...TUNE_SEEDS],
    tuneLeak,
    replayMatch,
    independentFromTune: holdoutDigest !== tuneDigest,
    claims,
    failedClaims: failed,
    errorRate: Number((failed.length / claims.length).toFixed(4)),
    counterexamples: failed.map((c) => ({ id: c.id, actual: c.actual })),
    holdoutFactors: Object.fromEntries(FACTORS.map((f) => [f, {
      fit: holdoutRows[f].fit,
      grade: holdoutRows[f].grade,
      sharp: holdoutRows[f].sharp,
      tough: holdoutRows[f].tough,
      weight: holdoutRows[f].weight,
      loss: holdoutRows[f].loss,
      spots: holdoutRows[f].spots,
      hammers: holdoutRows[f].hammers,
      eligible: holdoutRows[f].eligible,
      boil: holdoutRows[f].boil,
      cap: holdoutRows[f].cap,
    }])),
    holdoutSkilledDist: qualityDist(skilledHoldout),
    holdoutDirtyDist: qualityDist(dirtyHoldout),
    easySlagSeedInvariant: (() => {
      const slagOf = (seed) => {
        const { craft } = startCraft(seed);
        return JSON.stringify({ up: craft.up, deep: craft.deep });
      };
      return slagOf(holdoutSeed) === slagOf(TUNE_SEEDS[0]) && slagOf(11) === slagOf(holdoutSeed);
    })(),
    note: '留出集只复验事先写死的现状方向，不拟合均值，也不把过关率叫真人留存。首炉 easy 渣序不随种子变，独立样本看脏浇后的黑点位置。',
  };
}

function sampleTrace(seed, i) {
  const factor = FACTORS[i % FACTORS.length];
  const row = play(factor, mixSeed(seed, i));
  return {
    i,
    seed: mixSeed(seed, i),
    factor,
    fit: row.fit,
    grade: row.grade,
    sharp: row.sharp,
    tough: row.tough,
    weight: row.weight,
    loss: row.loss,
    spots: row.spots,
    hammers: row.hammers,
    eligible: row.eligible,
    formed: row.formed,
  };
}

function main() {
  const args = parseArgs();
  if (args.samples < 0) {
    console.error('invalid samples');
    process.exit(2);
  }

  const identity = identityCheck();
  const holdout = args.chunk === 0 ? holdoutCheck() : null;
  const traces = [];
  for (let i = 0; i < args.samples; i++) {
    if (i % args.chunks !== args.chunk) continue;
    traces.push(sampleTrace(args.seed, i));
  }

  const digest = digestOf(traces);
  const skilledOk = traces.filter((t) => t.factor === 'skilled').every((t) => t.formed && t.eligible);
  const holdoutOk = holdout
    ? holdout.replayMatch && !holdout.tuneLeak && holdout.failedClaims.length === 0
    : true;
  const passed = identity.ok && skilledOk && holdoutOk && traces.every((t) => t.fit >= 0);

  const out = {
    group: 'F',
    mode: args.mode,
    seed: args.seed,
    samples: args.samples,
    strategyVersion: args.strategyVersion,
    strategyParams: args.strategyParams ?? {},
    chunk: args.chunk,
    chunks: args.chunks,
    passed,
    summary: {
      start: { ...START, order: 'branFirst', minWeight: 14, maxWeight: 18 },
      identity,
      holdout,
      traces,
      digest,
      n: traces.length,
      note: '同料同型固定起点。单因素一次只改一个动作。过关率是规则判定，不是真人留存。',
    },
  };
  process.stdout.write(`${JSON.stringify(out)}\n`);
  process.exit(passed ? 0 : 1);
}

try {
  main();
} catch (err) {
  console.error(err);
  process.stdout.write(`${JSON.stringify({
    group: 'F',
    mode: 'quick',
    seed: 104729,
    samples: 0,
    strategyVersion: 'four-process-v1',
    strategyParams: {},
    chunk: 0,
    chunks: 1,
    passed: false,
    summary: { error: String(err) },
  })}\n`);
  process.exit(1);
}
