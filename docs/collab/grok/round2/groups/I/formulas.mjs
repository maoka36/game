/**
 * Independent arithmetic. Does not import group A–H summaries or helpers.
 * Material numbers copied from the published table for cross-check only.
 */
export const MAT = {
  iron: { w: 1, s: 2, t: 2, c: 6, tw: 0 },
  steel: { w: 2, s: 4, t: 3, c: 18, tw: 12 },
  copper: { w: 1.5, s: 1, t: 3, c: 10, tw: 0 },
  silver: { w: 1.5, s: 2, t: 1, c: 26, tw: 0 },
  gold: { w: 3, s: 1, t: 1, c: 45, tw: 0 },
  mithril: { w: 0.5, s: 3, t: 1, c: 38, tw: 0 },
  redCopperSteel: { w: (2 * 3 + 1.5) / 4, s: (4 * 3 + 1) / 4, t: (3 * 3 + 3) / 4, c: (18 * 3 + 10) / 4, tw: 9 },
  featherSteel: { w: (2 * 2 + 0.5) / 3, s: (4 * 2 + 3) / 3, t: (3 * 2 + 1) / 3, c: (18 * 2 + 38) / 3, tw: 8 },
  goldGleamSteel: { w: (2 * 3 + 3) / 4, s: (4 * 3 + 1) / 4, t: (3 * 3 + 1) / 4, c: (18 * 3 + 45) / 4, tw: 9 },
};

export function billet(counts) {
  let weight = 0, sharpness = 0, toughness = 0, cost = 0, tw = 0, pure = 0, n = 0;
  const ids = Object.keys(counts);
  for (const id of ids) {
    const k = counts[id] || 0;
    const m = MAT[id];
    if (!m || !k) continue;
    n += k;
    weight += m.w * k;
    sharpness += m.s * k;
    toughness += m.t * k;
    cost += m.c * k;
    tw += m.tw * k;
    if (id === 'steel') pure += k;
  }
  if ((counts.iron || 0) >= 4 && (counts.copper || 0) >= 2) toughness += 2;
  return {
    n,
    weight: Math.round(weight * 100) / 100,
    sharpness: Math.round(sharpness * 100) / 100,
    toughness: Math.round(toughness * 100) / 100,
    cost: Math.round(cost * 100) / 100,
    pureSteel: pure,
    steelEquiv: Math.round((tw / 12) * 100) / 100,
  };
}

export function consign(cost, grade) {
  return Math.max(48, Math.round(cost * 1.15 + grade * 14));
}

export const ORDERS = {
  whiteFeather: { maxW: 12, minW: 0, minSteel: 2, alloy: true, base: 126, tip: 12, handle: 'leather' },
  heavyBreaker: { maxW: 18, minW: 14, minSteel: 4, alloy: false, base: 168, tip: 16, handle: 'leather' },
  goldCollector: { pureGold: true, maxW: 32, minW: 24, minSteel: 0, alloy: true, base: 540, tip: 40, handle: 'leather' },
  smallGuildBatch: { maxW: 15, minW: 9, minSteel: 1, alloy: true, base: 98, tip: 10, handle: 'wood' },
  smallGuildDeposit: { maxW: 15, minW: 10, minSteel: 2, alloy: true, base: 130, tip: 14, handle: 'leather', deposit: 35 },
  bigGuildCoop: { maxW: 15, minW: 11, minSteel: 3, alloy: true, base: 186, tip: 22, handle: 'leather' },
};

export function evalOrder(order, item) {
  const o = ORDERS[order];
  if (item.formed === false) return { eligible: false, total: 0 };
  if (o.pureGold && (item.counts.gold || 0) < 10) return { eligible: false, total: 0 };
  if (item.weight > o.maxW) return { eligible: false, total: 0 };
  if (o.minW && item.weight < o.minW) return { eligible: false, total: 0 };
  const steel = o.alloy ? item.steelEquiv : item.pureSteel;
  if (steel < o.minSteel) return { eligible: false, total: 0 };
  const tip = item.handle === o.handle ? o.tip : 0;
  return { eligible: true, total: o.base + tip, base: o.base, tip };
}
