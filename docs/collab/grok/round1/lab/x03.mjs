#!/usr/bin/env node
/**
 * X03 重量、锋利度、韧性：角色合手、帕累托前沿、短战/护送对照。
 */
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import {
  CHARACTER_COMFORT, ORDER_SLIPS, MATERIALS_TABLE, MAT_ORDER, REF_TECHNIQUE,
  evaluateCharacterComfort, computeWielderCombatProfile, simulateSparringTrial,
  craftFromCounts, metricsFromCounts, applyTechnique, makeItem, START_STOCK,
} from './lib/engine.mjs';
import { RESULTS } from './lib/paths.mjs';
import { writeCsv, writeJson, writeText } from './lib/io.mjs';
import { runX02 } from './x02.mjs';

function loadRecipes() {
  const gz = `${RESULTS}/recipes.csv.gz`;
  if (!existsSync(gz)) runX02({ writeRecipes: true });
  const text = gunzipSync(readFileSync(gz)).toString('utf8').trim().split('\n');
  const cols = text[0].split(',');
  return text.slice(1).map((line) => {
    const cells = line.split(',');
    const row = {};
    cols.forEach((c, i) => {
      const v = cells[i];
      row[c] = v !== '' && !Number.isNaN(Number(v)) && c !== 'key' && !c.endsWith('_reason') ? Number(v) : v;
    });
    return row;
  });
}

function countsOf(r) {
  return Object.fromEntries(MAT_ORDER.map((id) => [id, r[id] || 0]).filter(([, n]) => n));
}

function weaponFromRecipe(r, handle = 'wood') {
  const crafted = craftFromCounts(countsOf(r), { ...REF_TECHNIQUE, handle });
  return crafted.item;
}

function dominates(a, b) {
  const betterOrEq = a.cost <= b.cost && a.repair <= b.repair && a.output >= b.output && a.life >= b.life;
  const strictly = a.cost < b.cost || a.repair < b.repair || a.output > b.output || a.life > b.life;
  return betterOrEq && strictly;
}

function pareto(items) {
  const sorted = [...items].sort((a, b) => b.output - a.output || b.life - a.life || a.cost - b.cost);
  const front = [];
  for (const x of sorted) {
    if (!front.some((y) => dominates(y, x))) front.push(x);
  }
  return front;
}

export function runX03() {
  const t0 = Date.now();
  const recipes = loadRecipes();
  const roles = Object.keys(CHARACTER_COMFORT);

  const fitRows = [];
  const probeWeights = [];
  for (const id of roles) {
    const ch = CHARACTER_COMFORT[id];
    const probes = [
      ch.comfortMin - 0.01, ch.comfortMin, ch.comfortMin + 0.01,
      ch.comfortMax - 0.01, ch.comfortMax, ch.comfortMax + 0.01,
      13.99, 14, 14.01,
    ];
    for (const w of probes) {
      const c = evaluateCharacterComfort(id, w);
      const dummy = {
        weight: w, sharpness: 24, toughness: 22, handle: 'wood',
        technique: { craftCritRate: 0.055, craftCritMult: 1.5, durability: 75, repairCost: 12, edgeAngleDeg: 25, balanceRatio: 0.4 },
      };
      const p = computeWielderCombatProfile(id, dummy);
      const reachable = recipes.some((r) => Math.abs(r.weight - w) < 1e-9);
      probeWeights.push({
        role: id, weight: w, status: c.status, speedPenalty: c.speedPenalty,
        atkSpeed: p.effectiveAtkSpeed, armorPen: p.armorPen, impulse: Number((w * 0.45).toFixed(3)),
        reachableExact: reachable, kind: reachable ? 'actual_or_possible' : 'function_probe_only',
      });
    }
  }

  for (const r of recipes) {
    for (const id of roles) {
      const c = evaluateCharacterComfort(id, r.weight);
      fitRows.push({
        key: r.key, role: id, weight: r.weight, status: c.status,
        speedPenalty: c.speedPenalty, sharpness: r.sharpness, toughness: r.toughness, cost: r.cost,
      });
    }
  }
  writeCsv('character-fit.csv', fitRows);

  const frontierRows = [];
  const winners = {};
  for (const role of ['lea', 'bran', 'smith', 'lin', 'eileen']) {
    for (const scene of [
      { id: 'short_armor0', duration: 12, armor: 0 },
      { id: 'short_armor4', duration: 12, armor: 4 },
      { id: 'short_armor12', duration: 12, armor: 12 },
      { id: 'escort120_armor4', duration: 120, armor: 4 },
    ]) {
      const scored = [];
      const ch = CHARACTER_COMFORT[role];
      for (const r of recipes) {
        if (r.cost > 260) continue;
        const comfort = evaluateCharacterComfort(role, r.weight).status;
        const namedKeep = (r.iron === 8 && r.steel === 2 && !r.copper && !r.mithril)
          || (r.iron === 4 && r.steel === 6)
          || (r.gold === 10)
          || (r.mithril === 10)
          || (r.iron === 3 && r.steel === 3 && r.mithril === 4);
        if (comfort === 'heavy' && !namedKeep && r.weight > ch.comfortMax + 2) continue;
        const item = weaponFromRecipe(r, 'wood');
        const trial = simulateSparringTrial(role, item, { durationSec: scene.duration, seed: 104729, targetArmor: scene.armor });
        const rec = {
          key: r.key, role, scene: scene.id, cost: r.cost, repair: trial.estimatedRepairGold,
          output: trial.totalDamage, life: trial.remainingDurability, dps: trial.dps,
          weight: r.weight, sharpness: r.sharpness, toughness: r.toughness,
          comfort,
        };
        scored.push(rec);
      }
      const front = pareto(scored);
      const best = [...scored].sort((a, b) => b.output - a.output || a.cost - b.cost)[0];
      winners[`${role}:${scene.id}`] = best;
      for (const f of front.slice(0, 80)) frontierRows.push({ ...f, pareto: 1 });
    }
  }
  writeCsv('frontier.csv', frontierRows);

  const named = [
    { id: 'standard_steel', counts: { iron: 8, steel: 2 } },
    { id: 'heavy_steel', counts: { iron: 4, steel: 6 } },
    { id: 'mithril_light', counts: { iron: 6, steel: 2, mithril: 2 } },
    { id: 'swallow_blank', counts: { iron: 3, steel: 3, mithril: 4 } },
    { id: 'pure_gold', counts: { gold: 10 } },
    { id: 'all_rare_playable', counts: { silver: 2, gold: 2, mithril: 6 } },
  ];
  const reservedTrial = [
    { id: 'obsidian_probe', counts: null, note: '预留黑曜钢不进入当前九料最优解，只作试验组。当前 computeBilletMetrics 能读表，但 PLAYABLE 未开放。' },
  ];

  const namedCompare = [];
  for (const n of named) {
    const m = metricsFromCounts(n.counts);
    const tech = applyTechnique(m, REF_TECHNIQUE);
    const item = makeItem(m, tech, 'wood');
    for (const role of ['lea', 'bran', 'smith']) {
      for (const scene of [{ id: 'short12', d: 12, a: 4 }, { id: 'escort120', d: 120, a: 4 }]) {
        const trial = simulateSparringTrial(role, item, { durationSec: scene.d, seed: 104729, targetArmor: scene.a });
        namedCompare.push({
          recipe: n.id, role, scene: scene.id, weight: m.weight, sharpness: tech.finalSharpness,
          toughness: tech.finalToughness, cost: m.materialCost, damage: trial.totalDamage, dps: trial.dps,
          remainDur: trial.remainingDurability, repair: trial.estimatedRepairGold,
          comfort: evaluateCharacterComfort(role, m.weight).status,
        });
      }
    }
  }

  // 材料支配：同份数替换
  const perSlot = {};
  for (const id of MAT_ORDER) {
    const m = MATERIALS_TABLE[id];
    perSlot[id] = { weight: m.weight, sharpness: m.sharpness, toughness: m.toughness, cost: m.unitCost };
  }
  const dominatedMats = [];
  for (const a of MAT_ORDER) {
    for (const b of MAT_ORDER) {
      if (a === b) continue;
      const A = perSlot[a], B = perSlot[b];
      if (B.weight <= A.weight && B.sharpness >= A.sharpness && B.toughness >= A.toughness && B.cost <= A.cost
        && (B.weight < A.weight || B.sharpness > A.sharpness || B.toughness > A.toughness || B.cost < A.cost)) {
        dominatedMats.push({ loser: a, winner: b, note: '单份四项全面不优于对方，但仍可能因订单、复合或阶段不可替代' });
      }
    }
  }

  const ban = {};
  for (const banned of MAT_ORDER) {
    const pool = recipes.filter((r) => !r[banned]);
    const leaOk = pool.filter((r) => r.whiteFeather_ok);
    ban[banned] = {
      remaining: pool.length,
      whiteFeather: leaOk.length,
      cheapestFeather: leaOk.sort((a, b) => a.cost - b.cost)[0]?.key || null,
    };
  }

  const unlimitedBest = {};
  for (const role of roles) {
    unlimitedBest[role] = winners[`${role}:short_armor4`];
  }

  const startPool = recipes.filter((r) => (r.steel || 0) <= START_STOCK.steel && (r.iron || 0) <= START_STOCK.iron && MAT_ORDER.every((id) => (r[id] || 0) === 0 || id === 'iron' || id === 'steel'));

  const summary = {
    probes: probeWeights,
    namedCompare,
    reservedTrial,
    dominatedMats,
    banOneMaterial: ban,
    winners,
    startPool: startPool.map((r) => r.key),
    elapsedMs: Date.now() - t0,
  };
  writeJson('x03-summary.json', summary);

  const md = [];
  md.push('# X03 重量、合手与帕累托前沿');
  md.push('');
  md.push('订单硬限制与角色舒适区间分开计算。舒适边界 ±0.01 用函数探测；十格实际重量是材料重量的离散和，许多探针重量做不出来。');
  md.push('');
  md.push('莉雅在 12 合手、12.01 立即超重并带 0.10 起的攻速惩罚。破甲阈值是重量 ≥ 14，与舒适上限独立。轻于舒适下限会获得最多 +12% 攻速，但冲量下降。');
  md.push('');
  md.push('## 同剑换人 / 换场景');
  md.push('');
  md.push('| 配方 | 角色 | 场景 | 伤害 | DPS | 余耐久 | 合手 |');
  md.push('|---|---|---|---:|---:|---:|---|');
  for (const n of namedCompare) md.push(`| ${n.recipe} | ${n.role} | ${n.scene} | ${n.damage} | ${n.dps} | ${n.remainDur} | ${n.comfort} |`);
  md.push('');
  md.push('预留高阶料只放试验组，不混进当前九料最优解。最低重量不是一律最好：琳吃轻剑，布兰破壳单要 14–18。');
  md.push('');
  md.push(`耗时 ${summary.elapsedMs} ms。`);
  writeText('x03-report.md', `${md.join('\n')}\n`);
  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = runX03();
  console.log(JSON.stringify({ ok: true, elapsedMs: r.elapsedMs, named: r.namedCompare.length }));
}
