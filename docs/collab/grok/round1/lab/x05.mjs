#!/usr/bin/env node
/**
 * X05 暴击、暴伤、攻速与战斗口径。解析期望与逐击模拟交叉核对。
 */
import {
  craftFromCounts, REF_TECHNIQUE, computeWielderCombatProfile, computeLiveStrikeDamage,
  simulateSparringTrial, createSeededRng, COMBAT_COEFFS, evaluateCharacterComfort,
} from './lib/engine.mjs';
import { runMasterSequence, runSkilledSequence } from './lib/anvil.mjs';
import { writeCsv, writeJson, writeText } from './lib/io.mjs';
import { ci95, mean } from './lib/stats.mjs';
import { SEEDS } from './lib/paths.mjs';

function paperDps(profile) {
  return profile.expectedDpsWithCrit;
}

function analyticHit(profile, armor, scale = 1) {
  const p = profile.totalCritRate;
  const m = profile.totalCritMult;
  const rawN = Math.max(1, profile.baseHitDamage - armor * (1 - profile.armorPen));
  const rawC = Math.max(1, rawN * m);
  const unrounded = ((1 - p) * rawN + p * rawC) * scale;
  const rounded = (1 - p) * Math.max(1, Math.round(rawN * scale)) + p * Math.max(1, Math.round(rawC * scale));
  return { unrounded, rounded, rawN, rawC };
}

function pairedSpar(role, item, { duration, armor, seed, n }) {
  const damages = [];
  for (let i = 0; i < n; i++) {
    const trial = simulateSparringTrial(role, item, { durationSec: duration, seed: seed + i * 17, targetArmor: armor });
    damages.push(trial.totalDamage);
  }
  return { damages, ci: ci95(damages) };
}

function makeSword(counts, techPatch = {}) {
  return craftFromCounts(counts, { ...REF_TECHNIQUE, ...techPatch });
}

export function runX05({ quick = false } = {}) {
  const t0 = Date.now();
  const n = quick ? 80 : 400;
  const combatRows = [];
  const recipes = [
    { id: 'patrol', counts: { iron: 8, steel: 2 }, tech: {} },
    { id: 'heavy_lowcrit', counts: { iron: 4, steel: 6 }, tech: { profileId: 'armorPiercer', w: [18, 17, 9], len: 212 } },
    { id: 'mithril_light', counts: { iron: 6, steel: 2, mithril: 2 }, tech: {} },
    { id: 'swallow', counts: { iron: 3, steel: 3, mithril: 4 }, tech: { keepRidge: true, guardFold: 'inward' } },
    { id: 'pure_gold', counts: { gold: 10 }, tech: {} },
  ];

  const masterSwallow = runMasterSequence(
    craftFromCounts({ iron: 3, steel: 3, mithril: 4 }).metrics,
    { handle: 'leather', keepRidge: true, guardFold: 'inward', quenchUnlocked: true, honeUnlocked: true },
  );
  const skilledLight = runSkilledSequence(
    craftFromCounts({ iron: 6, steel: 2, mithril: 2 }).metrics,
    { handle: 'leather', quenchUnlocked: true, honeUnlocked: true },
  );

  for (const rec of recipes) {
    const crafted = makeSword(rec.counts, rec.tech);
    for (const role of ['lea', 'bran', 'smith', 'eileen', 'lin']) {
      const profile = computeWielderCombatProfile(role, crafted.item);
      const paper = paperDps(profile);
      const dummy = simulateSparringTrial(role, crafted.item, { durationSec: 12, seed: SEEDS.primary, targetArmor: 6 });
      const bridge = analyticHit(profile, 4, COMBAT_COEFFS.bridgeDmgScale);
      const overworld = {
        atk: profile.overworldAtk,
        note: '大世界映射 atk = round(baseHitDamage * 4.5)，根目录 world.ts 另有 0.94–1.06 波动与 0.5 卷刃，口径不可相加。',
      };
      const dummyAnalytic = analyticHit(profile, 6, 1);
      combatRows.push({
        recipe: rec.id,
        role,
        weight: crafted.item.weight,
        sharpness: crafted.item.sharpness,
        comfort: profile.comfort.status,
        atkSpeed: profile.effectiveAtkSpeed,
        baseHit: profile.baseHitDamage,
        critRate: profile.totalCritRate,
        critMult: profile.totalCritMult,
        paperDps: paper,
        dummy12: dummy.totalDamage,
        dummyDps: dummy.dps,
        dummyAnalyticHit: Number(dummyAnalytic.unrounded.toFixed(3)),
        dummyRoundedHit: Number(dummyAnalytic.rounded.toFixed(3)),
        bridgeUnrounded: Number(bridge.unrounded.toFixed(3)),
        bridgeRounded: Number(bridge.rounded.toFixed(3)),
        overworldAtk: overworld.atk,
        armorPen: profile.armorPen,
        dur: profile.maxDurability,
        drain: profile.drainPerHit,
        repair: profile.repairCost,
        simulated: 1,
        engineNote: '训练场走 simulateSparringTrial；西桥走 computeLiveStrikeDamage；未开浏览器实机。',
      });
    }
  }

  // 同手法对照：参考工艺（函数样本）下的同重秘银轻剑 vs 燕返
  const lightItem = makeSword({ iron: 6, steel: 2, mithril: 2 }).item;
  const swallowItem = makeSword({ iron: 3, steel: 3, mithril: 4 }, { keepRidge: true, guardFold: 'inward' }).item;
  const patrolItem = makeSword({ iron: 8, steel: 2 }).item;
  const heavyItem = makeSword({ iron: 4, steel: 6 }, { profileId: 'armorPiercer', w: [18, 17, 9], len: 212 }).item;
  const skilledLightItem = {
    ...craftFromCounts({ iron: 6, steel: 2, mithril: 2 }).item,
    technique: skilledLight.technique,
    weight: skilledLight.technique.finalWeight,
    sharpness: skilledLight.technique.finalSharpness,
    toughness: skilledLight.technique.finalToughness,
    handle: 'leather',
  };
  const masterSwallowItem = {
    ...craftFromCounts({ iron: 3, steel: 3, mithril: 4 }).item,
    technique: masterSwallow.technique,
    weight: masterSwallow.technique.finalWeight,
    sharpness: masterSwallow.technique.finalSharpness,
    toughness: masterSwallow.technique.finalToughness,
    handle: 'leather',
  };

  const comparisons = [];
  for (const seed of [SEEDS.primary, SEEDS.altA, SEEDS.altB, SEEDS.holdout]) {
    for (const role of ['lea', 'bran', 'smith']) {
      for (const scene of [{ id: 'short12', d: 12, a: 4 }, { id: 'escort120', d: 120, a: 4 }]) {
        const pack = {};
        for (const [name, item] of [['mithril_light', lightItem], ['swallow', swallowItem], ['patrol', patrolItem], ['heavy', heavyItem]]) {
          pack[name] = pairedSpar(role, item, { duration: scene.d, armor: scene.a, seed, n });
        }
        const rank = Object.entries(pack).sort((a, b) => b[1].ci.mean - a[1].ci.mean).map(([k]) => k);
        comparisons.push({
          seed, role, scene: scene.id, n,
          means: Object.fromEntries(Object.entries(pack).map(([k, v]) => [k, Number(v.ci.mean.toFixed(2))])),
          ci: Object.fromEntries(Object.entries(pack).map(([k, v]) => [k, { lo: Number(v.ci.lo.toFixed(2)), hi: Number(v.ci.hi.toFixed(2)) }])),
          rank,
          swallowMinusLight: Number((pack.swallow.ci.mean - pack.mithril_light.ci.mean).toFixed(2)),
          tailSwallowP10: pack.swallow.damages.slice().sort((a, b) => a - b)[Math.floor(0.1 * (n - 1))],
        });
      }
    }
  }

  // 收敛：主种子下样本量增大
  const converge = [];
  for (const nTry of quick ? [20, 80] : [40, 120, 400]) {
    const a = pairedSpar('lea', swallowItem, { duration: 12, armor: 4, seed: SEEDS.primary, n: nTry });
    converge.push({ n: nTry, mean: a.ci.mean, lo: a.ci.lo, hi: a.ci.hi, width: a.ci.hi - a.ci.lo });
  }

  // 敏感性：一次改一个战斗系数（只在实验室重算，不改源码）
  const sensitivity = [];
  const baseProfile = computeWielderCombatProfile('lea', swallowItem);
  const levers = [
    { id: 'critRate', values: [0.03, 0.055, 0.12, 0.18, 0.24] },
    { id: 'critMult', values: [1.5, 1.65, 1.72, 1.8] },
    { id: 'atkSpeed', values: [baseProfile.effectiveAtkSpeed * 0.9, baseProfile.effectiveAtkSpeed, baseProfile.effectiveAtkSpeed * 1.1] },
    { id: 'armor', values: [0, 4, 12] },
  ];
  for (const lev of levers) {
    for (const v of lev.values) {
      const fake = { ...swallowItem, technique: { ...swallowItem.technique } };
      let profile;
      if (lev.id === 'critRate') {
        fake.technique.craftCritRate = v;
        profile = computeWielderCombatProfile('lea', fake);
      } else if (lev.id === 'critMult') {
        fake.technique.craftCritMult = v;
        profile = computeWielderCombatProfile('lea', fake);
      } else if (lev.id === 'atkSpeed') {
        profile = { ...computeWielderCombatProfile('lea', swallowItem), effectiveAtkSpeed: v };
        profile.expectedDpsWithCrit = profile.baseHitDamage * v * (1 + profile.totalCritRate * (profile.totalCritMult - 1));
      } else {
        profile = computeWielderCombatProfile('lea', swallowItem);
      }
      const armor = lev.id === 'armor' ? v : 4;
      const hit = analyticHit(profile, armor, 1);
      sensitivity.push({
        lever: lev.id, value: v, paperDps: Number((profile.baseHitDamage * profile.effectiveAtkSpeed * (1 + profile.totalCritRate * (profile.totalCritMult - 1))).toFixed(3)),
        expectedHit: Number(hit.unrounded.toFixed(3)),
        roundedHit: Number(hit.rounded.toFixed(3)),
      });
    }
  }
  writeCsv('sensitivity.csv', sensitivity);
  writeCsv('combat.csv', combatRows);

  const proposals = {
    baseline: {
      id: 'keep',
      change: '不改当前战斗系数',
      why: '同重燕返相对秘银轻剑有锋利度优势，但成本 224 对 148，韧性 19 对 20。短战领先、护送维修更贵，尚未出现全场景唯一最优。',
      rollback: '无需回退',
    },
    minimal: {
      id: 'repair_visibility',
      changes: [
        { param: 'technique.repairCost 展示', from: '仅成品页/试刀', to: '交货前同时显示长途预估修费', unit: '金', affect: '追求薄刃高暴击的玩家', ordersHurt: '无直接拒收变化', rollback: '只改展示' },
        { param: 'featherSteel 表列小数', from: '3.67/2.33/24.67', to: '按原料均值精确分数入炉', unit: '份', affect: '羽钢配方', ordersHurt: '白羽当量仍按十二分之一，不受影响', rollback: '恢复表列四舍五入' },
      ],
    },
    styleSplit: {
      id: 'escort_maintenance',
      changes: [
        { param: 'thinEdgeDurabilityDrainMult', from: 1.25, to: 1.4, unit: '倍率', affect: '刃角≤18 的高暴击剑', ordersHurt: '不改变订单硬条件，但护送净收益下降', rollback: '恢复 1.25' },
        { param: '燕返发现与 S 级评价', from: '发现即命名燕返·品级', to: '发现只解锁剑型，S 级另看贴合/开刃/淬火', unit: '规则', affect: '首次发现者', ordersHurt: '无', rollback: '恢复发现时按 technique.grade 命名' },
      ],
    },
    holdoutSeed: SEEDS.holdout,
    note: '若主创认为基线已够好，允许采用 keep。所有候选只在实验室复算。',
  };
  writeJson('proposals.json', proposals);

  const rankFlips = [];
  const byScene = {};
  for (const c of comparisons) {
    const k = `${c.role}:${c.scene}`;
    byScene[k] = byScene[k] || [];
    byScene[k].push(c.rank[0]);
  }
  for (const [k, ranks] of Object.entries(byScene)) {
    rankFlips.push({ scene: k, uniqueWinners: [...new Set(ranks)], flipped: new Set(ranks).size > 1 });
  }

  const craftGap = [];
  for (const role of ['lea', 'bran', 'smith']) {
    const a = simulateSparringTrial(role, skilledLightItem, { durationSec: 12, seed: SEEDS.primary, targetArmor: 4 });
    const b = simulateSparringTrial(role, masterSwallowItem, { durationSec: 12, seed: SEEDS.primary, targetArmor: 4 });
    craftGap.push({
      role,
      skilledLight: a.totalDamage,
      masterSwallow: b.totalDamage,
      note: '精工燕返同时打开留脊内折，熟练轻剑没有，差额含手法与材料两部分。',
    });
  }

  const summary = {
    n,
    seeds: SEEDS,
    comparisons,
    converge,
    rankFlips,
    craftGap,
    fairNote: 'comparisons 使用同一参考工艺；燕返额外打开留脊与内折，因为这是该剑型的发现条件。',
    masterSwallow: { crit: masterSwallow.technique.craftCritRate, mult: masterSwallow.technique.craftCritMult, sharp: masterSwallow.technique.finalSharpness },
    skilledLight: { crit: skilledLight.technique.craftCritRate, sharp: skilledLight.technique.finalSharpness },
    elapsedMs: Date.now() - t0,
  };
  writeJson('x05-summary.json', summary);

  const md = [];
  md.push('# X05 战斗口径与随机对照');
  md.push('');
  md.push('纸面 DPS、训练场 12 秒、西桥单击、大世界 atk 分列，不相加。暴击只从工艺进入一次。');
  md.push('');
  md.push(`配对仿真样本量 ${n}，种子 ${SEEDS.primary}/${SEEDS.altA}/${SEEDS.altB}，检验样本 ${SEEDS.holdout}。`);
  md.push('');
  md.push('| 角色 | 场景 | 种子 | 第一名 | 燕返-轻剑均值差 |');
  md.push('|---|---|---:|---|---:|');
  for (const c of comparisons.filter((x) => x.seed === SEEDS.primary || x.seed === SEEDS.holdout)) {
    md.push(`| ${c.role} | ${c.scene} | ${c.seed} | ${c.rank[0]} | ${c.swallowMinusLight} |`);
  }
  md.push('');
  md.push('名次是否随种子翻转：');
  for (const f of rankFlips) md.push(`- ${f.scene}: ${f.uniqueWinners.join(', ')}${f.flipped ? '（翻转）' : ''}`);
  md.push('');
  md.push('建议默认保留基线；最小改动先修羽钢小数与维修可见性。详见 `proposals.json`。');
  md.push('');
  md.push(`耗时 ${summary.elapsedMs} ms。`);
  writeText('x05-report.md', `${md.join('\n')}\n`);
  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const quick = process.argv.includes('--quick');
  const r = runX05({ quick });
  console.log(JSON.stringify({ ok: true, n: r.n, elapsedMs: r.elapsedMs }));
}
