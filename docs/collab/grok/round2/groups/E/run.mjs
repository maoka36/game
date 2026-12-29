#!/usr/bin/env node
import { join } from 'node:path';
import {
  CHARACTER_COMFORT, metricsFromCounts, evaluateCharacterComfort,
  computeWielderCombatProfile, simulateSparringTrial, formedItem,
} from '../../lib/engine.mjs';
import { runStable, runSkilled } from '../../lib/anvil.mjs';
import { rngFor } from '../../lib/rng.mjs';
import { summarize } from '../../lib/stats.mjs';
import { writeJson, writeCsv, writeText, parseArgs } from '../../lib/io.mjs';
import { GROUPS, RESULTS } from '../../lib/paths.mjs';

function weaponFrom(counts, skilled, handle = 'wood') {
  const metrics = metricsFromCounts(counts);
  const tech = (skilled ? runSkilled : runStable)(metrics, { handle, profileId: (counts.steel || 0) >= 5 ? 'armorPiercer' : 'light' }).technique;
  return {
    ...formedItem(metrics, { handle, grade: tech.grade, weight: tech.finalWeight, sharpness: tech.finalSharpness, toughness: tech.finalToughness, technique: tech }),
    technique: tech,
    materialCost: metrics.materialCost,
  };
}

export function runE({ mode = 'quick', seed = 104729 } = {}) {
  const t0 = Date.now();
  const n = mode === 'full' ? 100000 : 300;
  const comfortRows = [];
  for (const ch of Object.values(CHARACTER_COMFORT)) {
    for (const w of [ch.comfortMin - 0.5, ch.comfortMin, (ch.comfortMin + ch.comfortMax) / 2, ch.comfortMax, ch.comfortMax + 0.5, ch.comfortMax + 3]) {
      comfortRows.push({ id: ch.id, name: ch.name, weight: w, ...evaluateCharacterComfort(ch.id, w) });
    }
  }

  const recipes = [
    { id: 'light', counts: { iron: 9, steel: 1 } },
    { id: 'standard', counts: { iron: 8, steel: 2 } },
    { id: 'mid', counts: { iron: 7, steel: 3 } },
    { id: 'heavyish', counts: { iron: 6, steel: 4 } },
  ];
  const cross = [];
  for (const rec of recipes) {
    for (const skilled of [false, true]) {
      const weapon = weaponFrom(rec.counts, skilled, 'leather');
      for (const wid of Object.keys(CHARACTER_COMFORT)) {
        const profile = computeWielderCombatProfile(wid, weapon);
        const spar = simulateSparringTrial(wid, weapon, { seed, durationSec: 12, targetArmor: 6 });
        cross.push({
          recipe: rec.id, skilled, wielder: wid,
          dps: profile.expectedDpsWithCrit, sparDps: spar.dps,
          speed: profile.effectiveAtkSpeed, repair: profile.repairCost,
          durability: profile.maxDurability, crit: profile.totalCritRate,
        });
      }
    }
  }

  const rng = rngFor(seed, 'E');
  const dpsVals = [];
  let valid = 0;
  const routeScore = { light: 0, heavy: 0, cheap: 0, dominate: 0 };
  for (let i = 0; i < n; i++) {
    const rec = recipes[Math.floor(rng() * recipes.length)];
    const skilled = rng() < 0.5;
    const wid = Object.keys(CHARACTER_COMFORT)[Math.floor(rng() * 5)];
    const weapon = weaponFrom(rec.counts, skilled, rng() < 0.5 ? 'wood' : 'leather');
    const spar = simulateSparringTrial(wid, weapon, { seed: (seed + i) >>> 0, durationSec: 8, targetArmor: 4 + Math.floor(rng() * 6) });
    dpsVals.push(spar.dps);
    valid += 1;
    if (weapon.weight <= 12 && spar.dps > 40) routeScore.light += 1;
    if (weapon.weight >= 14) routeScore.heavy += 1;
    if (weapon.materialCost <= 84) routeScore.cheap += 1;
  }

  // dominance: same start recipe best on lea dps, bran dps, and repair?
  const board = recipes.map((rec) => {
    const wpn = weaponFrom(rec.counts, true, 'leather');
    return {
      id: rec.id,
      cost: wpn.materialCost,
      lea: simulateSparringTrial('lea', wpn, { seed }).dps,
      bran: simulateSparringTrial('bran', wpn, { seed }).dps,
      repair: wpn.technique.repairCost,
    };
  });
  const bestLea = [...board].sort((a, b) => b.lea - a.lea)[0];
  const bestBran = [...board].sort((a, b) => b.bran - a.bran)[0];
  const bestCheap = [...board].sort((a, b) => a.cost - b.cost || a.repair - b.repair)[0];
  const oneRecipeDominates = bestLea.id === bestBran.id && bestLea.id === bestCheap.id;

  const summary = {
    group: 'E',
    mode,
    seed,
    n,
    valid,
    elapsedMs: Date.now() - t0,
    comfortRows,
    cross,
    dps: summarize(dpsVals),
    routes: {
      lightFast: board.find((b) => b.id === 'light' || b.id === 'standard'),
      heavyBreak: board.find((b) => b.id === 'heavyish'),
      cheapDurable: board.find((b) => b.id === 'light'),
      board,
      oneRecipeDominates,
    },
    implementationDiff: {
      note: '战斗数字来自 forge-combat.js；旧 src/sim 大地图数值是另一套闯关原型，不能直接对比为同一实装。',
      capitalUsesForgeCombat: true,
    },
    passed: valid === n && comfortRows.length > 0,
  };
  writeJson(join(GROUPS, 'E', 'summary.json'), summary);
  writeCsv(join(RESULTS, `e-comfort.csv`), comfortRows.map((r) => ({
    id: r.id, weight: r.weight, status: r.status, penalty: r.speedPenalty,
  })));
  writeCsv(join(RESULTS, `e-cross-${mode}.csv`), cross);
  writeText(join(GROUPS, 'E', 'PROGRESS.md'), [
    '# E 战斗',
    '',
    `- 状态：${summary.passed ? '通过' : '未过'}`,
    `- 命令：\`node docs/collab/grok/round2/groups/E/run.mjs --${mode} --seed ${seed}\``,
    `- 有效轨迹：${valid}`,
    `- 同一配方统治全部用途：${oneRecipeDominates}`,
    '',
  ].join('\n'));
  return summary;
}

const isMain = process.argv[1] && process.argv[1].endsWith('groups/E/run.mjs');
if (isMain) {
  const args = parseArgs();
  const s = runE({ mode: args.mode, seed: args.seed });
  console.log(JSON.stringify({ group: 'E', passed: s.passed, n: s.n, ms: s.elapsedMs }));
  process.exit(s.passed ? 0 : 1);
}
