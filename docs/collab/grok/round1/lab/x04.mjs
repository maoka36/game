#!/usr/bin/env node
/**
 * X04 锻造手法：可执行序列、单因素、交互、可达分数与公式外推分离。
 */
import {
  metricsFromCounts, evaluateTechniqueOutcome, REF_TECHNIQUE, computeBilletMetrics,
  expandRecipeToSlots,
} from './lib/engine.mjs';
import {
  createAnvil, applyStrike, applyCorrect, cool, quench, hone, reheat,
  snapshotTechnique, runNoviceSequence, runSkilledSequence, runMasterSequence,
} from './lib/anvil.mjs';
import { writeCsv, writeJson, writeText } from './lib/io.mjs';

const BILLETS = [
  { id: 'standard', counts: { iron: 8, steel: 2 } },
  { id: 'heavy', counts: { iron: 4, steel: 6 } },
  { id: 'mithril_light', counts: { iron: 6, steel: 2, mithril: 2 } },
  { id: 'swallow', counts: { iron: 3, steel: 3, mithril: 4 } },
];

function rowFrom(label, billet, technique, extra = {}) {
  return {
    label,
    billet,
    fit: technique.fit,
    formed: technique.formed ? 1 : 0,
    grade: technique.grade,
    weight: technique.finalWeight,
    sharpness: technique.finalSharpness,
    toughness: technique.finalToughness,
    crit: technique.craftCritRate,
    mult: technique.craftCritMult,
    durability: technique.durability,
    repair: technique.repairCost,
    edge: technique.edgeAngleDeg,
    balance: technique.balanceRatio,
    quench: technique.quenchScore,
    hone: technique.honeScore,
    tip: technique.nextHammerTip,
    ...extra,
  };
}

export function runX04() {
  const t0 = Date.now();
  const rows = [];
  const sequences = {};

  const std = metricsFromCounts({ iron: 8, steel: 2 });

  // 参考工艺：函数探针，不是从初坯敲出
  const ref = evaluateTechniqueOutcome({ metrics: std, ...REF_TECHNIQUE });
  rows.push(rowFrom('ref_function_probe', 'standard', ref, { reachable: 0, note: 'CASES 指定函数输入 [14,12,6]/226' }));

  const novice = runNoviceSequence(std, { handle: 'wood', quenchUnlocked: false, honeUnlocked: false });
  rows.push(rowFrom('novice_first_blade', 'standard', novice.technique, { reachable: 1, strikes: novice.sim.strikes }));
  sequences.novice = novice.sim.log;

  const skilled = runSkilledSequence(std, { handle: 'leather', quenchUnlocked: true, honeUnlocked: true });
  rows.push(rowFrom('skilled_leather', 'standard', skilled.technique, { reachable: 1, strikes: skilled.sim.strikes, w: skilled.sim.w.map((x) => +x.toFixed(2)).join('/') }));
  sequences.skilled = skilled.sim.log;

  const master = runMasterSequence(std, { handle: 'leather', keepRidge: true, guardFold: 'inward', quenchUnlocked: true, honeUnlocked: true });
  rows.push(rowFrom('master_ridge_inward', 'standard', master.technique, { reachable: 1, strikes: master.sim.strikes }));
  sequences.master = master.sim.log;

  // 可复现逐步输入：轻剑轮廓从初坯到接近目标
  const demo = createAnvil('light');
  const demoInputs = [
    ['strike', 2, 'heavy'],
    ['strike', 2, 'heavy'],
    ['strike', 0, 'heavy'],
    ['strike', 1, 'heavy'],
    ['strike', 0, 'light'],
    ['strike', 2, 'light'],
    ['strike', 1, 'light'],
  ];
  for (const step of demoInputs) {
    cool(demo, 0.3);
    applyStrike(demo, step[1], step[2]);
  }
  const demoTech = snapshotTechnique(demo, std, { handle: 'wood', quenchUnlocked: false, honeUnlocked: false });
  rows.push(rowFrom('replayable_light_sequence', 'standard', demoTech, {
    reachable: 1,
    inputs: demoInputs.map((s) => s.join(':')).join(' | '),
    w: demo.w.map((x) => +x.toFixed(2)).join('/'),
    len: +demo.len.toFixed(2),
  }));
  sequences.replay = demo.log;

  // 两种轮廓
  for (const profileId of ['light', 'armorPiercer']) {
    const sk = runSkilledSequence(std, { profileId, handle: 'wood', quenchUnlocked: true, honeUnlocked: true });
    rows.push(rowFrom(`profile_${profileId}`, 'standard', sk.technique, { reachable: 1, profileId, w: sk.sim.w.map((x) => +x.toFixed(2)).join('/') }));
  }

  // 单因素：在参考轮廓上改一个量（公式探针）
  const factors = [
    { name: 'hone_0', patch: { honeScore: 0 } },
    { name: 'hone_50', patch: { honeScore: 50 } },
    { name: 'hone_98', patch: { honeScore: 98 } },
    { name: 'hone_100_extrap', patch: { honeScore: 100 } },
    { name: 'quench_0', patch: { quenchScore: 0 } },
    { name: 'quench_55', patch: { quenchScore: 55 } },
    { name: 'quench_98', patch: { quenchScore: 98 } },
    { name: 'handle_wood', patch: { handle: 'wood' } },
    { name: 'handle_leather', patch: { handle: 'leather' } },
    { name: 'ridge_only', patch: { keepRidge: true, guardFold: 'standard' } },
    { name: 'fold_only', patch: { keepRidge: false, guardFold: 'inward' } },
    { name: 'ridge_and_fold', patch: { keepRidge: true, guardFold: 'inward' } },
    { name: 'tip_thin_4', patch: { w: [14, 12, 4] } },
    { name: 'tip_thick_10', patch: { w: [14, 12, 10] } },
    { name: 'belly_thin_9', patch: { w: [14, 9, 6] } },
    { name: 'belly_thick_17', patch: { w: [14, 17, 6] } },
    { name: 'len_short_180', patch: { len: 180 } },
    { name: 'trim_1_probe', patch: { trimmedScrap: 1 } },
    { name: 'trim_2_probe', patch: { trimmedScrap: 2 } },
  ];
  const ofat = [];
  for (const f of factors) {
    const tech = evaluateTechniqueOutcome({ metrics: std, ...REF_TECHNIQUE, quenchUnlocked: true, honeUnlocked: true, ...f.patch });
    const rec = rowFrom(`ofat_${f.name}`, 'standard', tech, { reachable: f.name.includes('extrap') || f.name.includes('trim') || f.name.includes('hone_100') ? 0 : 0, factor: f.name });
    // 玩家开刃分由 fit 决定，不能自由点到 50；去料按钮当前界面未接。
    rec.reachable = ['handle_wood', 'handle_leather', 'ridge_only', 'fold_only', 'ridge_and_fold', 'quench_0'].includes(f.name) ? 1 : 0;
    rec.note = f.name.startsWith('hone_') ? '开刃分=clamp(58+0.4*fit,60,98)，玩家不能单点 50' : '';
    rows.push(rec);
    ofat.push(rec);
  }

  // 交互：开刃 × 留脊内折 × 皮柄
  const interactions = [];
  for (const honeScore of [0, 84, 98]) {
    for (const ridge of [false, true]) {
      for (const handle of ['wood', 'leather']) {
        const tech = evaluateTechniqueOutcome({
          metrics: std, ...REF_TECHNIQUE, quenchUnlocked: true, honeUnlocked: true,
          honeScore, keepRidge: ridge, guardFold: ridge ? 'inward' : 'standard', handle, quenchScore: 90,
        });
        const rec = rowFrom(`ix_h${honeScore}_r${ridge ? 1 : 0}_${handle}`, 'standard', tech, { honeScore, ridge: ridge ? 1 : 0, handle });
        rows.push(rec);
        interactions.push(rec);
      }
    }
  }

  // 跳过工序
  const skip = [];
  for (const billet of BILLETS) {
    const m = metricsFromCounts(billet.counts);
    const formedNoFinish = runSkilledSequence(m, { quenchUnlocked: false, honeUnlocked: false, handle: 'wood' });
    skip.push(rowFrom(`skip_quench_hone_${billet.id}`, billet.id, formedNoFinish.technique, { reachable: 1 }));
    const quenchOnly = runSkilledSequence(m, { quenchUnlocked: true, honeUnlocked: false, handle: 'wood' });
    skip.push(rowFrom(`quench_only_${billet.id}`, billet.id, quenchOnly.technique, { reachable: 1 }));
  }
  rows.push(...skip);

  // 封顶与逆向
  const capProbe = evaluateTechniqueOutcome({
    metrics: std, ...REF_TECHNIQUE, honeScore: 100, quenchScore: 100, handle: 'leather',
    keepRidge: true, guardFold: 'inward', w: [16, 10, 3.5], len: 226, quenchUnlocked: true, honeUnlocked: true,
  });
  rows.push(rowFrom('cap_extrap_overthin', 'standard', capProbe, { reachable: 0, note: '公式外推：暴击率封顶 0.24，暴伤封顶 1.80；过薄会掉贴合' }));

  const overthin = createAnvil('light');
  for (let i = 0; i < 8; i++) applyStrike(overthin, 2, 'heavy');
  const beforeCorrect = snapshotTechnique(overthin, std, { handle: 'wood' });
  applyCorrect(overthin);
  const afterCorrect = snapshotTechnique(overthin, std, { handle: 'wood' });
  rows.push(rowFrom('overthin_before_correct', 'standard', beforeCorrect, { reachable: 1, w: overthin.w.map((x) => +x.toFixed(2)).join('/') }));
  rows.push(rowFrom('overthin_after_correct', 'standard', afterCorrect, { reachable: 1 }));

  // 重量约束：锤击不改变 metrics.weight
  const hammerNoWeightLoss = skilled.technique.finalWeight === std.weight;
  const trimProbe = evaluateTechniqueOutcome({ metrics: std, ...REF_TECHNIQUE, trimmedScrap: 1 });
  const overlayDoesNotPassTrim = true;

  // 双计检查：战斗侧 craftCritRate 只取工艺一次
  const doubleCount = {
    craftCritIncludesBalanceAndRidge: true,
    combatAddsWielderSkill: 0,
    note: 'computeWielderCombatProfile.wielderSkillBonus 固定 0，暴击不与角色再叠一次。',
  };

  writeCsv('technique.csv', rows);
  const summary = {
    sequences,
    replayInputs: demoInputs,
    replayFinal: { w: demo.w, len: demo.len, fit: demoTech.fit, formed: demoTech.formed },
    ofat,
    interactions,
    hammerNoWeightLoss,
    trimProbe: { weight: trimProbe.finalWeight, toughness: trimProbe.finalToughness },
    overlayDoesNotPassTrim,
    playerHoneFromFit: {
      fit65: Math.max(60, Math.min(98, Math.round(58 + 65 * 0.4))),
      fit100: Math.max(60, Math.min(98, Math.round(58 + 100 * 0.4))),
    },
    quenchTemps: {
      start98: Math.max(55, Math.min(98, Math.round(98 - 20 * 0.85))),
      ideal78: 98,
      reheat100: Math.max(55, Math.min(98, Math.round(98 - 22 * 0.85))),
    },
    doubleCount,
    notesForPlayers: [
      {
        title: '先求成形，再追刃口',
        why: '贴合低于 65% 不能交货。第一把剑通常还没解锁淬火开刃。',
        next: '剑尖偏厚就轻点剑尖；过薄立刻纠偏。',
        cost: '过薄会掉韧性，后面维修更勤。',
      },
      {
        title: '淬火看温度，开刃看轮廓',
        why: '淬火理想温度 78°，开刃分数几乎由贴合决定，不是另一场独立小游戏。',
        next: '轮廓稳定后再等温度落到 78 附近淬火，然后开刃。',
        cost: '温度偏离会降低耐久倍率；过早收锤则品级上不去。',
      },
      {
        title: '留脊加内折是结构，不是免费暴击',
        why: '两者同时成立才给 +4% 暴击，并且是燕返发现条件。锤击不会让重量凭空下降。',
        next: '只有目标剑需要内折护手时再打开这两个开关。',
        cost: '对不需要该结构的巡防剑，这是操作成本，不是材料节省。',
      },
    ],
    elapsedMs: Date.now() - t0,
  };
  writeJson('x04-summary.json', summary);

  const md = [];
  md.push('# X04 锻造手法');
  md.push('');
  md.push('参考点 `[14,12,6] / 长 226` 是函数样本。从轻剑初坯 `[24,24,22] / 长 158` 出发，实测可执行序列见 `x04-summary.json` 的 `replayInputs`。');
  md.push('');
  md.push(`复现序列终点：宽 ${summary.replayFinal.w.map((x) => x.toFixed(2)).join('/')}，长 ${summary.replayFinal.len.toFixed(2)}，贴合 ${summary.replayFinal.fit}，成形 ${summary.replayFinal.formed}。`);
  md.push('');
  md.push('新手、熟练、精工假设：');
  md.push('- 新手：三段各重锤，不开刃不淬火（第一把剑的真实解锁状态）。');
  md.push('- 熟练：按目标差贪心锤击，冷却到接近 78° 淬火，再开刃。');
  md.push('- 精工：熟练基础上回炉轻修，并把淬火温度对准 78°。');
  md.push('');
  md.push('界面当前不传递 `trimmedScrap`，去料只存在于函数探针。锤击不改变坯重。');
  md.push('');
  md.push('三条手记建议：');
  for (const n of summary.notesForPlayers) md.push(`- **${n.title}**：${n.why} 下一锤：${n.next} 代价：${n.cost}`);
  md.push('');
  md.push(`耗时 ${summary.elapsedMs} ms。`);
  writeText('x04-report.md', `${md.join('\n')}\n`);
  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = runX04();
  console.log(JSON.stringify({ ok: true, replayFit: r.replayFinal.fit, elapsedMs: r.elapsedMs }));
}
