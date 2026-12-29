#!/usr/bin/env node
import { join } from 'node:path';
import {
  visitTenSlot, computeBilletMetrics, checkHiddenPatternDiscovery,
  PLAYABLE_MATERIAL_IDS, expandRecipeToSlots,
} from '../../lib/engine.mjs';
import { runSkilled } from '../../lib/anvil.mjs';
import { writeJson, writeCsv, writeText, parseArgs } from '../../lib/io.mjs';
import { GROUPS, RESULTS } from '../../lib/paths.mjs';
import { rngFor } from '../../lib/rng.mjs';

export function runG({ mode = 'quick', seed = 104729 } = {}) {
  const t0 = Date.now();
  const swallow = [];
  const orderSensitive = [];
  let checked = 0;
  visitTenSlot((slots) => {
    checked += 1;
    const m = computeBilletMetrics(slots);
    const reversed = [...slots].reverse();
    const m2 = computeBilletMetrics(reversed);
    if (m.weight !== m2.weight || m.materialCost !== m2.materialCost || m.steelTwelfths !== m2.steelTwelfths) {
      orderSensitive.push({ slots, reversed });
    }
    const tech = runSkilled(m, { keepRidge: true, guardFold: 'inward' }).technique;
    const hit = checkHiddenPatternDiscovery({
      metrics: m, technique: tech, keepRidge: true, guardFold: 'inward',
    });
    if (hit) swallow.push({ counts: m.counts, weight: m.weight, sharpness: m.sharpness, toughness: m.toughness });
  });

  // boundary rounding
  const classic = computeBilletMetrics(expandRecipeToSlots({ iron: 3, steel: 3, mithril: 4 }));
  const classicTech = runSkilled(classic, { keepRidge: true, guardFold: 'inward' }).technique;
  const classicHit = checkHiddenPatternDiscovery({
    metrics: classic, technique: classicTech, keepRidge: true, guardFold: 'inward',
  });
  const noRidge = checkHiddenPatternDiscovery({
    metrics: classic, technique: { ...classicTech, formed: true }, keepRidge: false, guardFold: 'inward',
  });

  // discovery search: random 10-slot from start+mine materials
  const rng = rngFor(seed, 'G');
  const pool = mode === 'full' ? 20000 : 800;
  let found = 0;
  let tries = 0;
  const mats = ['iron', 'steel', 'mithril'];
  while (tries < pool) {
    tries += 1;
    const counts = { iron: 0, steel: 0, mithril: 0 };
    for (let i = 0; i < 10; i++) counts[mats[Math.floor(rng() * 3)]] += 1;
    const m = computeBilletMetrics(expandRecipeToSlots(counts));
    const tech = runSkilled(m, { keepRidge: true, guardFold: 'inward' }).technique;
    if (checkHiddenPatternDiscovery({ metrics: m, technique: tech, keepRidge: true, guardFold: 'inward' })) found += 1;
  }

  const hints = {
    direct: { leaksHiddenName: true, usable: false, reason: '直接报燕返会泄露未发现剑型' },
    material: {
      leaksHiddenName: false,
      text: '若要更轻且更锋利，可留意秘银与留脊，但不要在未发现前写出剑型名。',
    },
    npc: {
      leaksHiddenName: false,
      text: '莉雅只提护手刮缰绳；矿营线索可提留脊。两者都不直接给出隐藏剑型配方。',
    },
  };

  const summary = {
    group: 'G',
    mode,
    seed,
    checked,
    elapsedMs: Date.now() - t0,
    swallowCount: swallow.length,
    swallowSample: swallow.slice(0, 12),
    orderSensitive: orderSensitive.length,
    classic: {
      metrics: { weight: classic.weight, sharpness: classic.sharpness, toughness: classic.toughness },
      skilled: { fit: classicTech.fit, formed: classicTech.formed, weight: classicTech.finalWeight },
      discovered: Boolean(classicHit),
      withoutRidge: Boolean(noRidge),
    },
    search: { tries, found, repeatRate: found / tries },
    hints,
    weightThreshold: 11.5,
    passed: checked === 43758 && orderSensitive.length === 0 && classicHit && !noRidge,
  };
  writeJson(join(GROUPS, 'G', 'summary.json'), summary);
  writeCsv(join(RESULTS, 'g-swallow.csv'), swallow.slice(0, 100).map((r) => ({
    iron: r.counts.iron || 0, steel: r.counts.steel || 0, mithril: r.counts.mithril || 0,
    featherSteel: r.counts.featherSteel || 0, weight: r.weight, sharpness: r.sharpness, toughness: r.toughness,
  })));
  writeJson(join(RESULTS, 'g-hints.json'), hints);
  writeText(join(GROUPS, 'G', 'PROGRESS.md'), [
    '# G 研发',
    '',
    `- 状态：${summary.passed ? '通过' : '未过'}`,
    `- 命令：\`node docs/collab/grok/round2/groups/G/run.mjs --${mode} --seed ${seed}\``,
    `- 燕返合格配比：${swallow.length} / ${checked}`,
    `- 排列影响：${orderSensitive.length}`,
    '',
  ].join('\n'));
  return summary;
}

const isMain = process.argv[1] && process.argv[1].endsWith('groups/G/run.mjs');
if (isMain) {
  const args = parseArgs();
  const s = runG({ mode: args.mode, seed: args.seed });
  console.log(JSON.stringify({ group: 'G', passed: s.passed, swallow: s.swallowCount, ms: s.elapsedMs }));
  process.exit(s.passed ? 0 : 1);
}
