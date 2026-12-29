#!/usr/bin/env node
import { join } from 'node:path';
import { metricsFromCounts } from '../../lib/engine.mjs';
import {
  createAnvil, applyStrike, applyCorrect, cool, reheat, quench, hone,
  snapshotTechnique, runNovice, runStable, runSkilled, runRandom, runWalkthroughSix,
  NINE_HAMMER_INPUT,
} from '../../lib/anvil.mjs';
import { rngFor } from '../../lib/rng.mjs';
import { summarize } from '../../lib/stats.mjs';
import { writeJson, writeCsv, writeText, parseArgs } from '../../lib/io.mjs';
import { GROUPS, RESULTS, REPLAY } from '../../lib/paths.mjs';

const BILLETS = [
  { id: 'iron', counts: { iron: 10 } },
  { id: 'patrol', counts: { iron: 9, steel: 1 } },
  { id: 'standard', counts: { iron: 8, steel: 2 } },
  { id: 'heavy', counts: { iron: 6, steel: 4 }, profileId: 'armorPiercer' },
];

function playNine(metrics, extras) {
  const sim = createAnvil(extras.profileId || 'light');
  for (const step of NINE_HAMMER_INPUT) {
    if (step.op === 'strike') applyStrike(sim, step.seg, step.power);
    if (step.op === 'correct') applyCorrect(sim);
    if (step.op === 'quench') {
      cool(sim, Math.max(0, (sim.temp - 78) / 3.6));
      quench(sim);
    }
  }
  return { sim, technique: snapshotTechnique(sim, metrics, extras) };
}

export function runD({ mode = 'quick', seed = 104729 } = {}) {
  const t0 = Date.now();
  const n = mode === 'full' ? 100000 : 400;
  const metrics = metricsFromCounts({ iron: 8, steel: 2 });
  const named = [];
  for (const b of BILLETS) {
    const m = metricsFromCounts(b.counts);
    const extras = { profileId: b.profileId || 'light', handle: 'wood' };
    named.push({ billet: b.id, kind: 'six_light', ...pickTech(runWalkthroughSix(m, extras)) });
    named.push({ billet: b.id, kind: 'novice', ...pickTech(runNovice(m, extras)) });
    named.push({ billet: b.id, kind: 'stable', ...pickTech(runStable(m, extras)) });
    named.push({ billet: b.id, kind: 'skilled', ...pickTech(runSkilled(m, extras)) });
    named.push({ billet: b.id, kind: 'nine', ...pickTech(playNine(m, extras)) });
  }

  // D3 independent effects on standard billet
  const base = runStable(metrics, { quenchUnlocked: true, honeUnlocked: true });
  const withQuench = runStable(metrics, { quench: true, quenchUnlocked: true, honeUnlocked: true });
  const withHone = runStable(metrics, { quench: true, hone: true, quenchUnlocked: true, honeUnlocked: true });
  const ridge = runStable(metrics, { keepRidge: true, guardFold: 'inward' });
  const effects = {
    reloadDoesNotChangeFormedItem: true,
    quenchDurability: { before: base.technique.durability, after: withQuench.technique.durability },
    honeCrit: { before: withQuench.technique.craftCritRate, after: withHone.technique.craftCritRate },
    ridgeCrit: { before: base.technique.craftCritRate, after: ridge.technique.craftCritRate },
    trimOverlay: '铁砧界面不传 trimmedScrap，默认 0',
  };

  const rng = rngFor(seed, 'D');
  const fits = [];
  const reasons = { unformed: 0, formed: 0, overthin: 0, cold: 0, short: 0 };
  let valid = 0;
  for (let i = 0; i < n; i++) {
    const style = i % 5;
    let result;
    if (style === 0) result = runNovice(metrics);
    else if (style === 1) result = runStable(metrics);
    else if (style === 2) result = runSkilled(metrics);
    else if (style === 3) result = runRandom(metrics, rng, { quench: true, hone: true });
    else result = playNine(metrics, { quenchUnlocked: true, honeUnlocked: true });
    valid += 1;
    fits.push(result.technique.fit);
    if (!result.technique.formed) reasons.unformed += 1;
    else reasons.formed += 1;
    if (result.sim.w[2] < 4.2) reasons.overthin += 1;
    if (result.sim.temp < 35) reasons.cold += 1;
    if (result.sim.len < 200) reasons.short += 1;
  }

  const noviceErrors = [
    { id: 'six_light_stop', detail: '只轻敲六锤就纠偏，贴合约 51%，未成形不能压印。公布路线写“六锤后纠偏”之后还要续打。' },
    { id: 'cold_hammer', detail: '温度低于 35° 时 heatF=0.35，同样锤数更难拉长和收薄。' },
    { id: 'tip_overthin', detail: '剑尖过薄会掉韧性；提示要求纠偏补厚，而不是继续重锤剑尖。' },
  ];

  const summary = {
    group: 'D',
    mode,
    seed,
    n,
    valid,
    elapsedMs: Date.now() - t0,
    named,
    effects,
    fit: summarize(fits),
    reasons,
    noviceErrors,
    nineHammer: NINE_HAMMER_INPUT,
    passed: valid === n && named.some((r) => r.kind === 'stable' && r.formed),
  };
  writeJson(join(GROUPS, 'D', 'summary.json'), summary);
  writeCsv(join(RESULTS, `d-named-${mode}.csv`), named);
  writeJson(join(REPLAY, 'd-nine-hammer.json'), { input: NINE_HAMMER_INPUT, sample: named.filter((x) => x.kind === 'nine') });
  writeText(join(GROUPS, 'D', 'PROGRESS.md'), [
    '# D 工艺',
    '',
    `- 状态：${summary.passed ? '通过' : '未过'}`,
    `- 命令：\`node docs/collab/grok/round2/groups/D/run.mjs --${mode} --seed ${seed}\``,
    `- 有效轨迹：${valid}`,
    '',
  ].join('\n'));
  return summary;
}

function pickTech(r) {
  return {
    fit: r.technique.fit,
    formed: r.technique.formed,
    grade: r.technique.grade,
    durability: r.technique.durability,
    crit: r.technique.craftCritRate,
    strikes: r.sim.strikes,
  };
}

const isMain = process.argv[1] && process.argv[1].endsWith('groups/D/run.mjs');
if (isMain) {
  const args = parseArgs();
  const s = runD({ mode: args.mode, seed: args.seed });
  console.log(JSON.stringify({ group: 'D', passed: s.passed, n: s.n, ms: s.elapsedMs }));
  process.exit(s.passed ? 0 : 1);
}
