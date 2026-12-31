// Independent Unified Combat & Seeded Sparring Trial Table (F11, F12, F24).
// All coefficients live in `COMBAT_COEFFS` — single crit provenance so NOTHING multiplies twice!
// Aligned directly with `docs/collab/FORGE_REFERENCE.md` §11:
//   - Early first sword: ~3% crit / 1.50x mult => +1.5% average crit gain
//   - Mid honed sword:   ~12% crit / 1.65x mult => +7.8% average crit gain
//   - Late precision:    ~24% crit / 1.80x mult => +19.2% average crit gain

import { CHARACTER_COMFORT } from './forge-data.js';
import { evaluateCharacterComfort } from './forge-rules.js';

export const COMBAT_COEFFS = {
  sharpnessToRawDmg: 1.15,
  weightMomentumFactor: 0.45,
  armorPiercingWeightThreshold: 14,
  armorPiercingBonus: 0.25,
  overweightAtkSpdStep: 0.05,
  maxOverweightPenalty: 0.45,
  pureGoldDurabilityDrainMult: 2.2,
  thinEdgeDurabilityDrainMult: 1.25,
  baseDurabilityDrainPerHit: 1.4,
  maxTotalCritRate: 0.30,
  maxTotalCritMult: 1.85,
  // R13: Explicit traceable scaling factors mapping the single profile onto Overworld WorldSim & West Bridge wolves!
  overworldAtkScale: 4.5,
  bridgeDmgScale: 0.42,
};

// The bridge has distinct armor and hit timing. Ordinary roaming enemies still
// use WorldSim's own damage units, variable shell and terrain wear.
export const BRIDGE = { armor: 4, smithWindup: 0.12, escortWindup: 0.25 };

/** Deterministic Mulberry32 PRNG for reproducible same-billet sparring comparisons (F12, F24). */
export function createSeededRng(seed = 104729) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Unified combat profile calculation from actual wielder + encumbrance + weapon + technique + armor (F11, R13).
 * Used identically across Sparring Dummy, Guild Trial, Overworld `WorldSim`, and West Bridge live wolves!
 * Tracks every crit source explicitly in `critBreakdown` to prevent double multiplication!
 */
export function computeWielderCombatProfile(wielderId, weapon, { armorDef = 0 } = {}) {
  const ch = CHARACTER_COMFORT[wielderId] || CHARACTER_COMFORT.smith;
  const weight = weapon?.weight ?? 12;
  const sharpness = weapon?.sharpness ?? (weapon?.steel >= 6 ? 32 : 24);
  const toughness = weapon?.toughness ?? 20;
  const comfort = evaluateCharacterComfort(wielderId, weight);

  // Encumbrance penalty affects attack speed; lighter weapons swing slightly brisker up to +12%
  const lightSpdBonus = weight < ch.comfortMin ? Math.min(0.12, (ch.comfortMin - weight) * 0.025) : 0;
  const leatherSpdBonus = weapon?.handle === 'leather' ? 0.05 : 0;
  const effectiveAtkSpeed = Number(Math.max(0.45, ch.baseSpd * (1 - comfort.speedPenalty + lightSpdBonus + leatherSpdBonus)).toFixed(3));
  const effectiveInterval = Number((1 / Math.max(0.2, effectiveAtkSpeed)).toFixed(3));

  // Single non-stacking crit aggregation (F11, R13: craft drives crit rate & crit mult — NEVER double-stacked!)
  const tech = weapon?.technique || {};
  const baseCraftCrit = tech.craftCritRate ?? 0.03;
  const wielderSkillBonus = 0; // Explicitly 0 so character + weapon + craft NEVER stack hidden multipliers!
  const totalCritRate = Number(Math.min(COMBAT_COEFFS.maxTotalCritRate, baseCraftCrit + wielderSkillBonus).toFixed(4));
  const totalCritMult = Number(Math.min(COMBAT_COEFFS.maxTotalCritMult, tech.craftCritMult ?? 1.50).toFixed(2));
  const avgCritGainPct = Number((totalCritRate * (totalCritMult - 1) * 100).toFixed(2));

  // Base hit damage from wielder strength + material sharpness + momentum (pure gold severely penalized!)
  const isPureGold = Boolean(weapon?.isPureGold || (weapon?.materialCounts?.gold === 10));
  const goldDmgPenalty = isPureGold ? 0.42 : 1.0;
  const balanceDmgBonus = (tech.balanceRatio ?? 0.25) <= 0.16 ? 1.08 : 1.0;
  const baseHitDamage = Number(
    ((ch.baseAtk * 0.28 + sharpness * COMBAT_COEFFS.sharpnessToRawDmg + weight * COMBAT_COEFFS.weightMomentumFactor) * balanceDmgBonus * goldDmgPenalty).toFixed(1)
  );

  // Armor mitigation efficiency & wielder defense
  const armorPen = weight >= COMBAT_COEFFS.armorPiercingWeightThreshold ? COMBAT_COEFFS.armorPiercingBonus : 0;
  const armorDefense = Math.max(0, Number(armorDef) || 0);

  // Durability & maintenance
  const maxDurability = tech.durability ?? Math.max(15, Math.round(toughness * 3.4));
  const currentDurability = Number.isFinite(weapon?.currentDurability)
    ? Math.max(0, Math.min(maxDurability, weapon.currentDurability)) : maxDurability;
  const repairCost = tech.repairCost ?? Math.max(4, Math.round(4 + (weapon?.materialCost || 90) * 0.09));
  const drainPerHit = Number((
    COMBAT_COEFFS.baseDurabilityDrainPerHit *
    (isPureGold ? COMBAT_COEFFS.pureGoldDurabilityDrainMult : 1) *
    ((tech.edgeAngleDeg ?? 22) <= 18 ? COMBAT_COEFFS.thinEdgeDurabilityDrainMult : 1)
  ).toFixed(2));

  const sustainedBaseDps = Number((baseHitDamage * effectiveAtkSpeed).toFixed(2));
  const expectedDpsWithCrit = Number((sustainedBaseDps * (1 + totalCritRate * (totalCritMult - 1))).toFixed(2));
  const overworldAtk = Math.round(baseHitDamage * COMBAT_COEFFS.overworldAtkScale);

  return {
    wielderId: ch.id,
    wielderName: ch.name,
    weaponId: weapon?.itemId || null,
    weaponLabel: weapon?.customName || weapon?.label || '无剑',
    sharpness,
    comfort,
    effectiveAtkSpeed,
    effectiveInterval,
    baseHitDamage,
    overworldAtk,
    armorPen,
    armorDefense,
    totalCritRate,
    totalCritMult,
    avgCritGainPct,
    sustainedBaseDps,
    expectedDpsWithCrit,
    maxDurability,
    currentDurability,
    drainPerHit,
    repairCost,
    isPureGold,
    critBreakdown: {
      source: 'craft_single_entry',
      craftCritRate: baseCraftCrit,
      wielderSkillBonus,
      totalCritRate,
      craftCritMult: totalCritMult,
      avgCritGainPct,
      note: '暴击率与暴伤倍率由单一工艺表统一结算，角色/武器/配件不重复相乘',
    },
  };
}

/** R13: Single shared live strike resolver used by West Bridge wolves & live combat probes! */
export function computeLiveStrikeDamage(profile, targetArmor = BRIDGE.armor, rngFn = Math.random, scale = COMBAT_COEFFS.bridgeDmgScale) {
  const isCrit = rngFn() < profile.totalCritRate;
  const effArmor = Math.max(0, targetArmor * (1 - profile.armorPen));
  const remaining = profile.currentDurability ?? profile.maxDurability;
  const dull = remaining <= 0;
  const raw = Math.max(1, (profile.baseHitDamage - effArmor) * (isCrit ? profile.totalCritMult : 1) * (dull ? .5 : 1));
  return {
    damage: Math.max(1, Math.round(raw * scale)),
    isCrit,
    dull,
    durabilityAfter: Math.max(0, +(remaining - profile.drainPerHit).toFixed(2)),
    effectiveArmor: Number(effArmor.toFixed(2)),
  };
}

/**
 * Runs a deterministic seeded sparring trial against a dummy/armored target (F12, F24).
 * Same material + same grade + different techniques yield measurable, reproducible differences in
 * hits, total damage, crits, remaining durability, and estimated repair fee!
 */
export function simulateSparringTrial(wielderId, weapon, { durationSec = 12, seed = 104729, targetArmor = BRIDGE.armor } = {}) {
  const prof = computeWielderCombatProfile(wielderId, weapon);
  const rng = createSeededRng(seed);
  // A stationary, always-in-reach target with unlimited HP at 60 Hz. Use
  // the live cooldown, individual hit rounding and per-hit wear. Only this
  // local profile changes, so trying a blade never writes to the inventory.
  const dt = 1 / 60;
  let cooldown = wielderId === 'smith' ? BRIDGE.smithWindup : BRIDGE.escortWindup;
  const initialDurability = prof.currentDurability;
  let hits = 0, crits = 0, totalDamage = 0, dullHits = 0;
  const frames = Number.isFinite(durationSec) ? Math.floor(durationSec * 60) : 0;
  for (let i = 0; i < frames; i++) {
    cooldown -= dt;
    if (cooldown > 0) continue;
    cooldown = prof.effectiveInterval;
    const strike = computeLiveStrikeDamage(prof, targetArmor, rng);
    hits++;
    if (strike.isCrit) crits++;
    if (strike.dull) dullHits++;
    totalDamage += strike.damage;
    prof.currentDurability = strike.durabilityAfter;
  }

  const durabilityUsed = +(initialDurability - prof.currentDurability).toFixed(2);
  // The shop bills one full-service fee, not a surcharge per point of wear.
  const estimatedRepairGold = prof.currentDurability < prof.maxDurability ? prof.repairCost : 0;

  return {
    wielderId: prof.wielderId,
    wielderName: prof.wielderName,
    weaponId: weapon?.itemId || 'preview',
    weaponLabel: weapon?.customName || weapon?.label || '试刀样剑',
    seed,
    durationSec,
    targetArmor,
    hits,
    crits,
    totalDamage: Math.round(totalDamage),
    dps: Number((totalDamage / Math.max(1, durationSec)).toFixed(1)),
    effectiveAtkSpeed: prof.effectiveAtkSpeed,
    totalCritRate: prof.totalCritRate,
    totalCritMult: prof.totalCritMult,
    avgCritGainPct: prof.avgCritGainPct,
    maxDurability: prof.maxDurability,
    sharpness: prof.sharpness,
    drainPerHit: prof.drainPerHit,
    initialDurability,
    remainingDurability: prof.currentDurability,
    repairCost: prof.repairCost,
    effectiveInterval: prof.effectiveInterval,
    durabilityUsed,
    dullHits,
    estimatedRepairGold,
    comfortLabel: prof.comfort.label,
    critBreakdown: prof.critBreakdown,
  };
}
