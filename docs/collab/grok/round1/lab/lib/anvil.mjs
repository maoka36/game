/**
 * 复现 forge-overlay.js 的可执行锤击、纠偏、回炉、淬火与开刃。
 * 温度按界面 tick 冷却 3.6°/s；帮助/隐藏页会暂停冷却。
 */
import { FORGE_PROFILES, evaluateTechniqueOutcome } from './engine.mjs';

export function createAnvil(profileId = 'light') {
  const p = FORGE_PROFILES[profileId] || FORGE_PROFILES.light;
  return {
    profileId,
    w: [...p.initW],
    len: p.initLen,
    temp: 98,
    strikes: 0,
    lightStrikes: 0,
    heavyStrikes: 0,
    reheats: 0,
    corrections: 0,
    quenchScore: 0,
    honeScore: 0,
    log: [],
  };
}

export function cool(sim, seconds) {
  sim.temp = Math.max(22, sim.temp - 3.6 * seconds);
  return sim;
}

export function applyStrike(sim, seg, power) {
  const p = FORGE_PROFILES[sim.profileId] || FORGE_PROFILES.light;
  const isHeavy = power === 'heavy';
  const heatF = sim.temp >= 55 ? 1 : sim.temp >= 35 ? 0.62 : 0.35;
  const diff = sim.w[seg] - p.targetW[seg];
  const delta = isHeavy
    ? -6.8 * heatF
    : (diff >= 0 ? -Math.min(2.6 * heatF, Math.max(1.0, diff * 0.55)) : Math.min(2.0 * heatF, Math.abs(diff) * 0.5));
  sim.w[seg] = Math.max(3.5, Math.min(34, sim.w[seg] + delta));
  const bleed = (isHeavy ? -1.2 : -0.3) * heatF;
  if (seg - 1 >= 0) sim.w[seg - 1] = Math.max(3.5, Math.min(34, sim.w[seg - 1] + bleed));
  if (seg + 1 <= 2) sim.w[seg + 1] = Math.max(3.5, Math.min(34, sim.w[seg + 1] + bleed));
  sim.len = Math.max(p.initLen, Math.min(p.targetLen + 14, sim.len + (isHeavy ? 14 : 4.2) * heatF));
  sim.strikes += 1;
  if (isHeavy) sim.heavyStrikes += 1;
  else sim.lightStrikes += 1;
  sim.log.push({ op: 'strike', seg, power, w: sim.w.map((x) => Number(x.toFixed(3))), len: Number(sim.len.toFixed(3)), temp: Number(sim.temp.toFixed(2)) });
  return sim;
}

export function applyCorrect(sim) {
  const p = FORGE_PROFILES[sim.profileId] || FORGE_PROFILES.light;
  for (let i = 0; i < 3; i++) {
    const d = sim.w[i] - p.targetW[i];
    if (d < -1.2) sim.w[i] = Math.min(p.targetW[i], sim.w[i] + Math.max(3.2, Math.abs(d) * 0.75));
    else if (d > 3.2) sim.w[i] = Math.max(p.targetW[i], sim.w[i] - 2.6);
  }
  sim.corrections += 1;
  sim.log.push({ op: 'correct', w: sim.w.map((x) => Number(x.toFixed(3))), len: Number(sim.len.toFixed(3)) });
  return sim;
}

export function reheat(sim) {
  sim.temp = 100;
  sim.reheats += 1;
  sim.log.push({ op: 'reheat', temp: 100 });
  return sim;
}

export function quench(sim) {
  const distFromIdeal = Math.abs(sim.temp - 78);
  sim.quenchScore = Math.max(55, Math.min(98, Math.round(98 - distFromIdeal * 0.85)));
  sim.log.push({ op: 'quench', temp: Number(sim.temp.toFixed(2)), quenchScore: sim.quenchScore });
  return sim;
}

export function hone(sim, metrics, extras = {}) {
  const techNow = evaluateTechniqueOutcome({
    metrics,
    profileId: sim.profileId,
    w: sim.w,
    len: sim.len,
    quenchScore: sim.quenchScore,
    honeScore: 0,
    ...extras,
  });
  sim.honeScore = Math.max(60, Math.min(98, Math.round(58 + techNow.fit * 0.4)));
  sim.log.push({ op: 'hone', fit: techNow.fit, honeScore: sim.honeScore });
  return sim;
}

export function snapshotTechnique(sim, metrics, extras = {}) {
  return evaluateTechniqueOutcome({
    metrics,
    profileId: sim.profileId,
    w: sim.w,
    len: sim.len,
    quenchScore: sim.quenchScore,
    honeScore: sim.honeScore,
    ...extras,
  });
}

/** 熟练工：按目标差贪心锤到贴合，再按给定冷却后淬火开刃。 */
export function runSkilledSequence(metrics, {
  profileId = 'light',
  handle = 'leather',
  keepRidge = false,
  guardFold = 'standard',
  quenchUnlocked = true,
  honeUnlocked = true,
  coolBeforeQuenchSec = 5.6,
  maxStrikes = 24,
} = {}) {
  const sim = createAnvil(profileId);
  const p = FORGE_PROFILES[profileId];
  for (let i = 0; i < maxStrikes; i++) {
    const tech = snapshotTechnique(sim, metrics, { handle, keepRidge, guardFold, quenchUnlocked, honeUnlocked });
    if (tech.fit >= 96 && Math.abs(sim.len - p.targetLen) <= 4) break;
    let best = 0;
    let bestD = -999;
    for (let s = 0; s < 3; s++) {
      const d = sim.w[s] - p.targetW[s];
      if (d > bestD) { bestD = d; best = s; }
    }
    if (bestD < 0.35) {
      if (sim.len < p.targetLen - 1.5) applyStrike(sim, 1, 'heavy');
      else break;
    } else {
      applyStrike(sim, best, bestD > 5 ? 'heavy' : 'light');
    }
    cool(sim, 0.35);
  }
  if (quenchUnlocked) {
    cool(sim, coolBeforeQuenchSec);
    quench(sim);
  }
  if (honeUnlocked) hone(sim, metrics, { handle, keepRidge, guardFold, quenchUnlocked, honeUnlocked });
  const technique = snapshotTechnique(sim, metrics, { handle, keepRidge, guardFold, quenchUnlocked, honeUnlocked });
  return { sim, technique };
}

export function runNoviceSequence(metrics, extras = {}) {
  const sim = createAnvil(extras.profileId || 'light');
  // 新手：每段各重锤一次，长度往往不够，贴合刚过成形线附近。
  applyStrike(sim, 2, 'heavy');
  cool(sim, 0.4);
  applyStrike(sim, 1, 'heavy');
  cool(sim, 0.4);
  applyStrike(sim, 0, 'heavy');
  cool(sim, 0.4);
  applyStrike(sim, 2, 'light');
  const technique = snapshotTechnique(sim, metrics, {
    handle: extras.handle || 'wood',
    keepRidge: false,
    guardFold: 'standard',
    quenchUnlocked: extras.quenchUnlocked ?? false,
    honeUnlocked: extras.honeUnlocked ?? false,
  });
  return { sim, technique };
}

export function runMasterSequence(metrics, extras = {}) {
  const skilled = runSkilledSequence(metrics, {
    ...extras,
    coolBeforeQuenchSec: extras.coolBeforeQuenchSec ?? 5.55,
  });
  // 精工再轻修一次最偏段，并尽量把淬火温度贴近 78。
  const p = FORGE_PROFILES[skilled.sim.profileId];
  let worst = 0;
  let worstAbs = -1;
  for (let i = 0; i < 3; i++) {
    const a = Math.abs(skilled.sim.w[i] - p.targetW[i]);
    if (a > worstAbs) { worstAbs = a; worst = i; }
  }
  if (worstAbs > 0.15) {
    reheat(skilled.sim);
    applyStrike(skilled.sim, worst, 'light');
  }
  skilled.sim.temp = 78;
  if (extras.quenchUnlocked !== false) quench(skilled.sim);
  if (extras.honeUnlocked !== false) hone(skilled.sim, metrics, extras);
  skilled.technique = snapshotTechnique(skilled.sim, metrics, extras);
  return skilled;
}
