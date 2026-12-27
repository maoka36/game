// Single authoritative Feather Order evaluation interface (W13, W15, W17).
// Ready for direct cross-verification with Claude's independent `evaluate(order, item)`.
// Evaluation order: status -> kind -> formed (unformed shape!) -> weight -> steel -> ok.
// Pure function: never mutates `order` or `item`!

export const FEATHER_ORDER_DEFAULT = {
  customer: '莉雅',
  squad: '白羽游侠队',
  purpose: '西桥护运',
  kind: 'sword',
  maxWeight: 12,
  minSteel: 2,
  preferredHandle: 'leather',
  baseGold: 126,
  tipGold: 12,
};

export const WORLD_REASON_TEXT = {
  ok: '达标可交付',
  worn: '不可交付：此剑正由队员穿戴中',
  reserved: '不可交付：已为另一位客人预留',
  sold: '不可交付：此剑已售出，仅留档',
  wrongKind: '种类不符：莉雅只收单手剑',
  unformed: '轮廓尚未修形合格（需回铁砧继续修形）',
  tooHeavy: '超重拒收：成品重量超过单手拔剑上限（≤12）',
  needSteel: '精钢不足：至少需要 2 份精钢',
};

/**
 * Pure single-entry evaluator for both ../../feather.json fixtures AND player-forged items.
 * Fixes Round-1 #07: an unformed light sword (weight 12, formed===false) returns `reason: 'unformed'`,
 * NEVER misreporting `tooHeavy`!
 */
export function evaluateFeatherOrder(order, item) {
  const ord = order || FEATHER_ORDER_DEFAULT;
  if (!item || typeof item !== 'object') {
    return { eligible: false, reason: 'wrongKind', base: 0, tip: 0, total: 0 };
  }

  // 1) Status check (supports both fixture `status` and world `owner`!)
  let status = item.status;
  if (!status && item.owner) {
    if (item.owner === 'warehouse' || item.owner === 'bag' || item.owner === 'safe') status = 'free';
    else if (item.owner.startsWith('equipped:')) status = 'worn';
    else if (item.owner === 'reserved') status = 'reserved';
    else if (item.owner.startsWith('sold:')) status = 'sold';
  }
  if (status === 'worn') return { eligible: false, reason: 'worn', base: 0, tip: 0, total: 0 };
  if (status === 'reserved') return { eligible: false, reason: 'reserved', base: 0, tip: 0, total: 0 };
  if (status === 'sold') return { eligible: false, reason: 'sold', base: 0, tip: 0, total: 0 };
  if (status !== 'free') return { eligible: false, reason: 'reserved', base: 0, tip: 0, total: 0 };

  // 2) Kind check
  if (item.kind !== ord.kind) {
    return { eligible: false, reason: 'wrongKind', base: 0, tip: 0, total: 0 };
  }

  // 3) Shape formed check (W15, Round-1 #07: distinct from tooHeavy!)
  if (item.formed === false) {
    return { eligible: false, reason: 'unformed', base: 0, tip: 0, total: 0 };
  }

  // 4) Weight check
  if (typeof item.weight !== 'number' || item.weight > ord.maxWeight) {
    return { eligible: false, reason: 'tooHeavy', base: 0, tip: 0, total: 0 };
  }

  // 5) Steel check
  if (typeof item.steel !== 'number' || item.steel < ord.minSteel) {
    return { eligible: false, reason: 'needSteel', base: 0, tip: 0, total: 0 };
  }

  // 6) Qualified! Base + optional preferred handle tip
  const base = Number(ord.baseGold) || 0;
  const tip = item.handle === ord.preferredHandle ? (Number(ord.tipGold) || 0) : 0;
  return { eligible: true, reason: 'ok', base, tip, total: base + tip };
}

export async function loadSharedFeatherFixture() {
  const res = await fetch('../../feather.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
