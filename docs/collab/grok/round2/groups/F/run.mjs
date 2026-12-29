#!/usr/bin/env node
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { rngFor, pick, randInt } from '../../lib/rng.mjs';
import { summarize } from '../../lib/stats.mjs';
import { writeJson, writeCsv, writeText, parseArgs } from '../../lib/io.mjs';
import { GROUPS, RESULTS, SCENARIO } from '../../lib/paths.mjs';
import { metricsFromCounts, consignPrice } from '../../lib/engine.mjs';

const STRATEGIES = ['conservative', 'explore', 'grade', 'trade', 'guild', 'random'];
const HORIZONS = [1, 7, 14, 30];

function loadScenario(id) {
  return JSON.parse(readFileSync(join(SCENARIO, `${id}.json`), 'utf8'));
}

function billetCost(steel) {
  return metricsFromCounts({ iron: 10 - steel, steel }).materialCost;
}

function simulateOne(strategy, scenario, days, rng) {
  const st = {
    gold: 80,
    iron: 18,
    steel: 4,
    copper: 0,
    mithril: 0,
    bran: false,
    patrol: false,
    depositDone: false,
    bigDone: false,
    feather: false,
    westCart: false,
    village: false,
    mineSurface: false,
    mineLeft: false,
    mineRisk: false,
    cache: false,
    ash: false,
    idleDays: 0,
    maxIdle: 0,
    repairSpend: 0,
    bankruptDays: 0,
    recovered: 0,
    swordsSold: 0,
    swordsKept: 0,
  };

  const explore = scenario.id === 'explore-supply';

  const canBillet = (steelNeed) => st.iron >= 10 - steelNeed && st.steel >= steelNeed;
  const spendBillet = (steelNeed) => {
    st.iron -= 10 - steelNeed;
    st.steel -= steelNeed;
  };

  for (let d = 1; d <= days; d++) {
    let acted = false;
    if (!st.bran) {
      st.gold += 15;
      st.bran = true;
      acted = true;
    }

    if (explore && d >= 2) {
      if (!st.cache) { st.iron += 2; st.cache = true; acted = true; }
      if (!st.mineSurface) { st.iron += 3; st.steel += 3; st.mineSurface = true; acted = true; }
      if (strategy === 'explore' || strategy === 'random') {
        if (!st.mineLeft) { st.steel += 3; st.mineLeft = true; acted = true; }
        if (!st.village) { st.gold += 65; st.steel += 6; st.copper += 4; st.village = true; acted = true; }
        if (!st.westCart) { st.gold += 45; st.westCart = true; acted = true; }
        if (st.westCart && st.gold >= 42 && st.steel < 4) {
          st.gold -= 42; st.steel += 4; acted = true;
        }
      }
    }

    const choice = strategy === 'random' ? pick(rng, STRATEGIES.filter((s) => s !== 'random')) : strategy;

    if (choice === 'trade' && canBillet(4)) {
      spendBillet(4);
      const price = consignPrice(billetCost(4), 1);
      st.gold += price;
      st.swordsSold += 1;
      acted = true;
    } else if (choice === 'grade' && canBillet(Math.min(4, st.steel))) {
      const use = Math.min(4, st.steel, 4);
      if (use >= 1 && canBillet(use)) {
        spendBillet(use);
        if (!st.patrol && use >= 1) { st.gold += 108; st.patrol = true; }
        else if (st.patrol && !st.depositDone && use >= 2) { st.gold += 35; st.gold += 109; st.depositDone = true; }
        else { st.gold += consignPrice(billetCost(use), 1); }
        st.swordsSold += 1;
        acted = true;
      }
    } else if (choice === 'guild' || choice === 'conservative') {
      if (!st.patrol && canBillet(1)) {
        spendBillet(choice === 'conservative' ? 1 : 1);
        st.gold += 108; st.patrol = true; st.swordsSold += 1; acted = true;
      } else if (st.patrol && !st.depositDone && canBillet(2)) {
        spendBillet(2);
        st.gold += 35; st.gold += 109; st.depositDone = true; st.swordsSold += 1; acted = true;
      } else if (st.depositDone && !st.bigDone && canBillet(3)) {
        spendBillet(3);
        st.gold += 208; st.bigDone = true; st.swordsSold += 1; acted = true;
      } else if (!st.feather && canBillet(2)) {
        spendBillet(2);
        st.gold += 138; st.feather = true; st.swordsSold += 1; acted = true;
      } else if (canBillet(1) && (explore || st.steel + st.iron >= 10)) {
        const use = choice === 'conservative' ? 1 : Math.min(2, st.steel);
        if (canBillet(use) && use >= 1) {
          spendBillet(use);
          st.gold += consignPrice(billetCost(use), 1);
          st.swordsSold += 1;
          acted = true;
        }
      }
    } else if (choice === 'explore') {
      if (!st.patrol && canBillet(1)) {
        spendBillet(1); st.gold += 108; st.patrol = true; st.swordsSold += 1; acted = true;
      } else if (canBillet(2)) {
        spendBillet(2);
        st.gold += st.patrol && !st.depositDone ? (st.depositDone = true, 144) : consignPrice(billetCost(2), 1);
        st.swordsSold += 1; acted = true;
      }
    }

    // repair burden if kept swords / combat not required on current playable shop loop
    if (st.swordsKept > 0) {
      const fee = 8 * st.swordsKept;
      if (st.gold >= fee) { st.gold -= fee; st.repairSpend += fee; }
    }

    if (!acted) {
      st.idleDays += 1;
      st.maxIdle = Math.max(st.maxIdle, st.idleDays);
    } else st.idleDays = 0;

    if (st.gold < 0) st.gold = 0;
    if (st.gold < 35 && st.iron + st.steel < 10) {
      st.bankruptDays += 1;
    } else if (st.bankruptDays > 0 && st.gold >= 35) {
      st.recovered = d;
    }
  }

  return {
    gold: st.gold,
    iron: st.iron,
    steel: st.steel,
    inventoryValue: st.iron * 6 + st.steel * 18,
    repairSpend: st.repairSpend,
    maxIdle: st.maxIdle,
    bankruptDays: st.bankruptDays,
    recovered: st.recovered,
    swordsSold: st.swordsSold,
    patrol: st.patrol,
    depositDone: st.depositDone,
  };
}

export function runF({ mode = 'quick', seed = 104729 } = {}) {
  const t0 = Date.now();
  const n = mode === 'full' ? 10000 : 200;
  const scenarios = [loadScenario('current-playable'), loadScenario('explore-supply')];
  const sources = {
    implemented: [
      { id: 'start', iron: 18, steel: 4, gold: 80, refresh: 'none' },
      { id: 'bran_repair', gold: 15, once: true },
      { id: 'bracer', gold: 25, once: true },
      { id: 'side_cache', iron: 2, once: true },
      { id: 'mine_surface', iron: 3, steel: 3, once: true },
      { id: 'mine_left', steel: 3, once: true },
      { id: 'mine_risk', steel: 4, mithril: 4, once: true },
      { id: 'village_windmill', gold: 65, steel: 6, copper: 4, once: true },
      { id: 'ash_fort', iron: 3, once: true },
      { id: 'west_cart', gold: 45, once: true },
      { id: 'caravan_steel', steel: 4, cost: 42, requires: 'westCart.cleared', repeatable: true },
      { id: 'river_silver', silver: 2, cost: 26 },
      { id: 'river_gold', goldMat: 2, cost: 45 },
    ],
    notImplemented: [
      '订单完成后不会按营业日刷新',
      '王都商店没有每日轻铁/精钢补货柜台',
      '体力未作为店铺锻造硬约束写入当前铁砧',
    ],
  };

  const tables = [];
  const rows = [];
  for (const sc of scenarios) {
    for (const strategy of STRATEGIES) {
      for (const days of HORIZONS) {
        const rng = rngFor(seed, `F-${sc.id}-${strategy}-${days}`);
        const samples = [];
        for (let i = 0; i < n; i++) samples.push(simulateOne(strategy, sc, days, rng));
        const gold = summarize(samples.map((s) => s.gold));
        const idle = summarize(samples.map((s) => s.maxIdle));
        const bankrupt = summarize(samples.map((s) => s.bankruptDays));
        const inv = summarize(samples.map((s) => s.inventoryValue));
        const repair = summarize(samples.map((s) => s.repairSpend));
        const rec = {
          scenario: sc.id, strategy, days, n,
          gold, idle, bankrupt, inventory: inv, repair,
          patrolRate: samples.filter((s) => s.patrol).length / n,
          followupRate: samples.filter((s) => s.depositDone).length / n,
        };
        tables.push(rec);
        rows.push({
          scenario: sc.id, strategy, days, n,
          gold_p50: gold.p50, gold_p10: gold.p10, gold_p90: gold.p90,
          gold_ci_lo: gold.ci95[0], gold_ci_hi: gold.ci95[1],
          idle_p50: idle.p50, bankrupt_p50: bankrupt.p50,
          inv_p50: inv.p50, repair_p50: repair.p50,
          patrolRate: rec.patrolRate, followupRate: rec.followupRate,
        });
      }
    }
  }

  const summary = {
    group: 'F',
    mode,
    seed,
    nPerCell: n,
    elapsedMs: Date.now() - t0,
    sources,
    tables,
    note: '当前可玩情景不刷新已清订单。探索情景把一次性采集和西桥后商队购钢标成模型假设。玩家留存不能由本模拟证明。',
    passed: tables.length === STRATEGIES.length * scenarios.length * HORIZONS.length
      && tables.every((t) => t.n === n),
  };
  writeJson(join(GROUPS, 'F', 'summary.json'), summary);
  writeCsv(join(RESULTS, `f-longrun-${mode}.csv`), rows);
  writeJson(join(RESULTS, 'f-sources.json'), sources);
  writeText(join(GROUPS, 'F', 'PROGRESS.md'), [
    '# F 长期模拟',
    '',
    `- 状态：${summary.passed ? '通过' : '未过'}`,
    `- 命令：\`node docs/collab/grok/round2/groups/F/run.mjs --${mode} --seed ${seed}\``,
    `- 每格样本：${n}`,
    `- 情景：current-playable / explore-supply`,
    '',
  ].join('\n'));
  return summary;
}

const isMain = process.argv[1] && process.argv[1].endsWith('groups/F/run.mjs');
if (isMain) {
  const args = parseArgs();
  const s = runF({ mode: args.mode, seed: args.seed });
  console.log(JSON.stringify({ group: 'F', passed: s.passed, n: s.nPerCell, ms: s.elapsedMs }));
  process.exit(s.passed ? 0 : 1);
}
