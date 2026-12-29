/**
 * Reproduce forge-overlay.js hammer, correct, reheat, quench, hone.
 * Cooling 3.6°/s matches the overlay tick. Help/hidden pause is not modeled unless asked.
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
  sim.log.push({
    op: 'strike', seg, power,
    w: sim.w.map((x) => Number(x.toFixed(3))),
    len: Number(sim.len.toFixed(3)),
    temp: Number(sim.temp.toFixed(2)),
  });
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
    quenchUnlocked: extras.quenchUnlocked !== false,
    honeUnlocked: extras.honeUnlocked !== false,
    keepRidge: extras.keepRidge,
    guardFold: extras.guardFold,
    handle: extras.handle || 'wood',
  });
  sim.honeScore = Math.max(60, Math.min(98, Math.round(58 + techNow.fit * 0.4)));
  sim.log.push({ op: 'hone', honeScore: sim.honeScore, fit: techNow.fit });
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
    quenchUnlocked: extras.quenchUnlocked !== false,
    honeUnlocked: extras.honeUnlocked !== false,
    keepRidge: extras.keepRidge,
    guardFold: extras.guardFold,
    handle: extras.handle || 'wood',
    trimmedScrap: extras.trimmedScrap || 0,
  });
}

/** Six light taps then correct. On the live overlay this stays unformed (fit ~51). */
export function runWalkthroughSix(metrics, extras = {}) {
  const sim = createAnvil(extras.profileId || 'light');
  applyStrike(sim, 0, 'light');
  applyStrike(sim, 1, 'light');
  applyStrike(sim, 2, 'light');
  applyStrike(sim, 0, 'light');
  applyStrike(sim, 1, 'light');
  applyStrike(sim, 2, 'light');
  if (extras.correct !== false) applyCorrect(sim);
  if (extras.quench) quench(sim);
  if (extras.hone) hone(sim, metrics, extras);
  return { sim, technique: snapshotTechnique(sim, metrics, extras) };
}

export function runNovice(metrics, extras = {}) {
  const sim = createAnvil(extras.profileId || 'light');
  for (let i = 0; i < 6; i++) applyStrike(sim, i % 3, 'light');
  applyCorrect(sim);
  return { sim, technique: snapshotTechnique(sim, metrics, { ...extras, quenchUnlocked: false, honeUnlocked: false }) };
}

/** Twelve light taps + correct. Forms a grade-0/1 blade without quench. */
export function runStable(metrics, extras = {}) {
  const sim = createAnvil(extras.profileId || 'light');
  for (let i = 0; i < 12; i++) applyStrike(sim, i % 3, 'light');
  applyCorrect(sim);
  if (extras.quench) {
    cool(sim, 5.5);
    quench(sim);
  }
  if (extras.hone) hone(sim, metrics, extras);
  return { sim, technique: snapshotTechnique(sim, metrics, extras) };
}

export function runSkilled(metrics, extras = {}) {
  const sim = createAnvil(extras.profileId || 'light');
  applyStrike(sim, 0, 'heavy');
  applyStrike(sim, 1, 'heavy');
  applyStrike(sim, 2, 'heavy');
  applyStrike(sim, 0, 'light');
  applyStrike(sim, 1, 'light');
  applyStrike(sim, 2, 'light');
  applyStrike(sim, 2, 'light');
  applyCorrect(sim);
  cool(sim, Math.max(0, (sim.temp - 78) / 3.6));
  quench(sim);
  hone(sim, metrics, extras);
  return { sim, technique: snapshotTechnique(sim, metrics, extras) };
}

export function runNearPerfect(metrics, extras = {}) {
  return runSkilled(metrics, extras);
}

export function runRandom(metrics, rng, extras = {}) {
  const sim = createAnvil(extras.profileId || 'light');
  const n = 4 + Math.floor(rng() * 10);
  for (let i = 0; i < n; i++) {
    if (sim.temp < 40 && rng() < 0.5) reheat(sim);
    cool(sim, rng() * 1.2);
    applyStrike(sim, Math.floor(rng() * 3), rng() < 0.35 ? 'heavy' : 'light');
    if (rng() < 0.2) applyCorrect(sim);
  }
  if (extras.quench && rng() < 0.7) quench(sim);
  if (extras.hone && rng() < 0.6) hone(sim, metrics, extras);
  return { sim, technique: snapshotTechnique(sim, metrics, extras) };
}

export const NINE_HAMMER_INPUT = [
  { op: 'strike', seg: 0, power: 'heavy' },
  { op: 'strike', seg: 1, power: 'heavy' },
  { op: 'strike', seg: 2, power: 'heavy' },
  { op: 'strike', seg: 0, power: 'light' },
  { op: 'strike', seg: 1, power: 'light' },
  { op: 'strike', seg: 2, power: 'light' },
  { op: 'strike', seg: 2, power: 'light' },
  { op: 'correct' },
  { op: 'quench' },
];
