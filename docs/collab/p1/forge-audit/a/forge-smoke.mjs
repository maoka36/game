import * as C from '../../../gemini/world/src/craft-rules.js';
import { BRAN_FIRST_ORDER, expandRecipeToSlots } from '../../../gemini/world/src/forge-data.js';
import { computeBilletMetrics, evaluateCraftOrder, FORGE_PROFILES } from '../../../gemini/world/src/forge-rules.js';
import { MATERIAL_NAMES } from '../../../gemini/world/src/inventory.js';
import { ROOMS_SCHEMA_VERSION } from '../../../gemini/world/src/city-life-facts.js';
import { commissionMetrics } from '../../../gemini/world/src/bran-commission.js';

function mixSeed(seed, i) {
  return (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) + i * 0xc2b2ae35) >>> 0;
}

function aim(c) {
  const d = c.w.map((v, k) => v - C.FORM[c.form].T[k]);
  const k = d.indexOf(Math.max(...d));
  C.strike(c, 30, C.SEG_AT[k] * C.lengthOf(c), d[k] > 5);
}

export function playFourProcess({ seed, dirty = false, handle = 'leather' }) {
  const metrics = computeBilletMetrics(expandRecipeToSlots(BRAN_FIRST_ORDER.suppliedCounts));
  const c = C.newCraft({
    metrics,
    profileId: BRAN_FIRST_ORDER.profileId,
    seed,
    easy: true,
    luck: 0,
    handle,
  });
  const stages = [c.stage];
  while (c.up.length && !dirty) C.skim(c, 0);
  C.pour(c);
  stages.push(c.stage);
  for (let i = 0; i < 30 && C.fitOf(c) < 86; i++) {
    if (c.heat < 0.25) C.reheat(c);
    aim(c);
  }
  const quenched = C.quenchBlade(c);
  stages.push(c.stage);
  const start = [...(c.edge || [])];
  for (let t = 0; t <= 1; t += 0.05) C.grindAt(c, t, start);
  C.startFit(c, metrics);
  stages.push(c.stage);
  for (const x of [1, -2, 0]) C.dropPart(c, x);
  const shape = C.shapeOf(c, metrics);
  const item = {
    kind: 'sword',
    grip: FORGE_PROFILES[c.profileId].grip,
    formed: true,
    status: 'free',
    handle: c.handle,
    weight: shape.finalWeight,
    steel: metrics.pureSteel,
    pureSteel: metrics.pureSteel,
    steelEquiv: metrics.steelEquiv,
    materialCounts: metrics.counts,
  };
  const verdict = evaluateCraftOrder(BRAN_FIRST_ORDER, item);
  return {
    stages,
    quenched,
    fit: C.fitOf(c),
    formed: C.formed(c),
    weight: shape.finalWeight,
    grade: shape.grade,
    sharp: shape.finalSharpness,
    tough: shape.finalToughness,
    grip: item.grip,
    pureSteel: metrics.pureSteel,
    materialWeight: metrics.weight,
    verdict,
    look: C.lookOf(c),
  };
}

export function smokeIdentity() {
  const metrics = commissionMetrics();
  const bran = BRAN_FIRST_ORDER;
  const play = playFourProcess({ seed: 11 });
  const oneHand = evaluateCraftOrder(bran, {
    kind: 'sword', grip: 'one', formed: true, status: 'free', handle: 'leather',
    weight: 16, steel: 6, pureSteel: 6, materialCounts: metrics.counts,
  });
  return {
    orderId: bran.orderId,
    supplied: bran.suppliedCounts,
    minWeight: bran.minWeight,
    maxWeight: bran.maxWeight,
    minSteel: bran.minSteel,
    pay: bran.baseGold,
    grip: bran.grip,
    metricsWeight: metrics.weight,
    pureSteel: metrics.pureSteel,
    ironName: MATERIAL_NAMES.iron,
    rooms: ROOMS_SCHEMA_VERSION,
    play,
    oneHandRejected: oneHand.reason,
  };
}

export function sampleTrace(seed, i) {
  const play = playFourProcess({ seed: mixSeed(seed, i), dirty: i % 5 === 0 });
  return {
    i,
    seed: mixSeed(seed, i),
    fit: play.fit,
    grade: play.grade,
    weight: play.weight,
    sharp: play.sharp,
    tough: play.tough,
    eligible: play.verdict.eligible === true,
    dirty: i % 5 === 0,
  };
}
