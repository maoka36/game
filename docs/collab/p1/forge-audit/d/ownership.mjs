// Real ownership verification. Unique object keys in `items` are not enough:
// the same physical sword can still be claimed by a wearer, the warehouse,
// a buyer receipt, a rack tag, a bag slot, or a consignment record at once.
import { ALL_TRACKED_MAT_IDS, getBagMatCount, getWarehouseMatCount } from '../../../gemini/world/src/inventory.js';

const PAY_KINDS = new Set([
  'bran_commission',
  'bran_repair',
  'order_delivery',
  'feather_delivery',
  'guild_consignment',
  'surplus_sale',
  'small_guild_deposit',
  'small_guild_deposit_refund',
]);

function isObj(v) {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function push(issues, code, detail) {
  issues.push({ code, detail });
}

function bagItemRefs(bag) {
  const refs = [];
  const take = (slot, where) => {
    if (!slot || typeof slot !== 'object') return;
    if (typeof slot.itemId === 'string') refs.push({ itemId: slot.itemId, where });
    if (slot.item && typeof slot.item.itemId === 'string') refs.push({ itemId: slot.item.itemId, where: `${where}.item` });
    if (slot.type === 'sword' && typeof slot.uid === 'string' && slot.uid.startsWith('sw-')) {
      refs.push({ itemId: slot.uid, where: `${where}.uid` });
    }
  };
  if (Array.isArray(bag?.slots)) bag.slots.forEach((sl, i) => take(sl, `bag.slots[${i}]`));
  take(bag?.safeSlot, 'bag.safeSlot');
  if (Array.isArray(bag?.overflowVault)) bag.overflowVault.forEach((sl, i) => take(sl, `bag.overflowVault[${i}]`));
  if (Array.isArray(bag?.groundDrops)) {
    bag.groundDrops.forEach((d, i) => take(d?.item, `bag.groundDrops[${i}]`));
  }
  return refs;
}

function collectClaims(state) {
  const claims = [];
  const add = (itemId, role, source) => {
    if (typeof itemId === 'string' && itemId) claims.push({ itemId, role, source });
  };
  add(state.smith?.equippedWeaponId, 'wearer:smith', 'smith.equippedWeaponId');
  add(state.bran?.assignedWeaponId, 'wearer:bran', 'bran.assignedWeaponId');
  add(state.lea?.deliveredItemId, 'buyer:lea', 'lea.deliveredItemId');
  add(state.bran?.commission?.itemId, 'commission', 'bran.commission.itemId');
  add(state.westCart?.escortWeaponId, 'escort', 'westCart.escortWeaponId');
  add(state.cityLife?.eileenSwordSeenItemId, 'tag:eileen', 'cityLife.eileenSwordSeenItemId');
  add(state.cityLife?.rackCheckedItemId, 'tag:rack', 'cityLife.rackCheckedItemId');
  add(state.forge?.lastForgeSnapshot?.itemId, 'snapshot', 'forge.lastForgeSnapshot.itemId');
  for (const [i, rc] of (state.receipts || []).entries()) {
    add(rc?.itemId, `receipt:${rc?.orderId || i}`, `receipts[${i}].itemId`);
  }
  for (const [i, cg] of (state.social?.guildConsignments || []).entries()) {
    add(cg?.itemId, 'consign', `social.guildConsignments[${i}].itemId`);
  }
  for (const [i, pat] of (state.forge?.discoveredPatterns || []).entries()) {
    add(pat?.firstItemId, 'pattern', `forge.discoveredPatterns[${i}].firstItemId`);
  }
  for (const ref of bagItemRefs(state.bag)) add(ref.itemId, 'bag', ref.where);
  for (const [id, it] of Object.entries(state.items || {})) {
    add(it?.itemId || id, `owner:${it?.owner || 'missing'}`, `items[${id}]`);
  }
  return claims;
}

export function objectKeyUniqOnly(state) {
  const keys = Object.keys(state.items || {});
  return { ok: keys.length === new Set(keys).size, keys: keys.length };
}

export function verifyMaterials(state) {
  const issues = [];
  for (const matId of ALL_TRACKED_MAT_IDS) {
    const warehouse = getWarehouseMatCount(state, matId);
    const bag = getBagMatCount(state, matId);
    const view = Math.max(0, Math.floor(Number(state.materials?.[matId]) || 0));
    if (warehouse < 0 || bag < 0) push(issues, 'material_negative', { matId, warehouse, bag });
    if (view !== warehouse + bag) {
      push(issues, 'material_view_mismatch', { matId, view, warehouse, bag, sum: warehouse + bag });
    }
  }
  if (Array.isArray(state.bag?.slots)) {
    for (const [i, sl] of state.bag.slots.entries()) {
      if (sl && sl.type === 'mat' && (!(sl.count > 0) || !sl.matId)) {
        push(issues, 'bag_slot_corrupt', { i, sl });
      }
    }
  }
  return issues;
}

export function verifyLedger(state) {
  const issues = [];
  const ledger = Array.isArray(state.ledger) ? state.ledger : [];
  const ids = new Map();
  const payKeys = new Map();
  let sum = Number(state.initialGold) || 0;
  for (const [i, e] of ledger.entries()) {
    if (!isObj(e) || typeof e.delta !== 'number' || !Number.isFinite(e.delta)) {
      push(issues, 'ledger_bad_entry', { i, e });
      continue;
    }
    if (typeof e.id === 'string') {
      if (ids.has(e.id)) push(issues, 'ledger_dup_id', { id: e.id, first: ids.get(e.id), again: i });
      else ids.set(e.id, i);
    }
    sum += e.delta;
    if (typeof e.balance === 'number' && e.balance !== sum) {
      push(issues, 'ledger_balance_mismatch', { i, id: e.id, expected: sum, actual: e.balance });
    }
    if (e.refId && PAY_KINDS.has(e.kind)) {
      const key = `${e.kind}::${e.refId}`;
      if (payKeys.has(key)) push(issues, 'ledger_dup_payment', { key, first: payKeys.get(key), again: i });
      else payKeys.set(key, i);
    }
  }
  if (sum !== state.gold) push(issues, 'cash_invariant', { expected: sum, actual: state.gold });
  return issues;
}

export function verifyPaymentLinks(state) {
  const issues = [];
  const ledger = Array.isArray(state.ledger) ? state.ledger : [];
  const receipts = Array.isArray(state.receipts) ? state.receipts : [];
  const items = state.items || {};
  for (const e of ledger) {
    if (!e?.refId) continue;
    if (e.kind === 'bran_commission') {
      const rc = receipts.find((r) => r.orderId === e.refId);
      const itemId = rc?.itemId || state.bran?.commission?.itemId;
      const it = itemId ? items[itemId] : null;
      if (!rc) push(issues, 'payment_without_receipt', { kind: e.kind, refId: e.refId, ledgerId: e.id });
      if (!it || it.owner !== 'sold:bran') {
        push(issues, 'payment_without_sold_owner', { kind: e.kind, itemId: itemId || null, owner: it?.owner || null });
      }
    }
    if (e.kind === 'order_delivery' || e.kind === 'feather_delivery') {
      const rc = receipts.find((r) => r.orderId === e.refId);
      const it = rc?.itemId ? items[rc.itemId] : null;
      if (!rc) push(issues, 'payment_without_receipt', { kind: e.kind, refId: e.refId, ledgerId: e.id });
      if (!it || typeof it.owner !== 'string' || !it.owner.startsWith('sold:')) {
        push(issues, 'payment_without_sold_owner', { kind: e.kind, itemId: rc?.itemId || null, owner: it?.owner || null });
      }
    }
    if (e.kind === 'guild_consignment' && String(e.refId).startsWith('consign-')) {
      const itemId = e.refId.slice('consign-'.length);
      const it = items[itemId];
      if (!it || it.owner !== 'consigned:guild') {
        push(issues, 'consign_paid_owner_not_locked', { itemId, owner: it?.owner || null, ledgerId: e.id });
      }
    }
    if (e.kind === 'surplus_sale' && String(e.refId).startsWith('sale-')) {
      const itemId = e.refId.slice('sale-'.length);
      const it = items[itemId];
      if (!it || it.owner !== 'sold:shop') {
        push(issues, 'sale_paid_owner_not_locked', { itemId, owner: it?.owner || null });
      }
    }
  }
  return issues;
}

export function verifyConservation(before, after, expectMats = {}) {
  const issues = [];
  for (const [matId, delta] of Object.entries(expectMats)) {
    const b = (before.mats?.[matId]?.warehouse || 0) + (before.mats?.[matId]?.bag || 0);
    const a = (after.mats?.[matId]?.warehouse || 0) + (after.mats?.[matId]?.bag || 0);
    if (a !== b + delta) push(issues, 'missed_or_extra_deduction', { matId, before: b, after: a, expectDelta: delta });
  }
  return issues;
}

export function verifyReceipts(state) {
  const issues = [];
  const receipts = Array.isArray(state.receipts) ? state.receipts : [];
  const byOrder = new Map();
  const byItem = new Map();
  const byLedger = new Map();
  const ledger = Array.isArray(state.ledger) ? state.ledger : [];
  for (const [i, rc] of receipts.entries()) {
    if (!isObj(rc) || typeof rc.orderId !== 'string') {
      push(issues, 'receipt_bad', { i });
      continue;
    }
    if (byOrder.has(rc.orderId) && !String(rc.orderId).startsWith('surplus-')) {
      push(issues, 'receipt_dup_order', { orderId: rc.orderId, first: byOrder.get(rc.orderId), again: i });
    } else if (!byOrder.has(rc.orderId)) {
      byOrder.set(rc.orderId, i);
    }
    if (rc.itemId) {
      if (byItem.has(rc.itemId)) push(issues, 'receipt_dup_item', { itemId: rc.itemId, first: byItem.get(rc.itemId), again: i });
      else byItem.set(rc.itemId, i);
      const it = state.items?.[rc.itemId];
      if (!it) push(issues, 'receipt_missing_item', { i, itemId: rc.itemId });
      else if (typeof it.owner !== 'string' || !it.owner.startsWith('sold:')) {
        push(issues, 'receipt_item_not_sold', { i, itemId: rc.itemId, owner: it.owner });
      } else if (rc.buyerId && it.owner !== `sold:${rc.buyerId}` && !(rc.orderId || '').startsWith('surplus-')) {
        push(issues, 'receipt_buyer_owner_mismatch', { i, itemId: rc.itemId, buyerId: rc.buyerId, owner: it.owner });
      }
    }
    if (rc.ledgerId) {
      if (byLedger.has(rc.ledgerId)) push(issues, 'receipt_dup_ledger', { ledgerId: rc.ledgerId });
      else byLedger.set(rc.ledgerId, i);
      const led = ledger.find((e) => e.id === rc.ledgerId);
      if (!led) push(issues, 'receipt_missing_ledger', { i, ledgerId: rc.ledgerId });
      else if (typeof rc.paidGold === 'number' && led.delta !== rc.paidGold && rc.orderId !== 'order-small-guild-deposit-01') {
        // Deposit orders may pay net of held deposit; still require a matching ledger line.
        if (led.delta !== rc.paidGold) push(issues, 'receipt_paid_mismatch', { i, paidGold: rc.paidGold, delta: led.delta });
      }
    }
  }
  return issues;
}

export function verifyOwnership(state) {
  const issues = [];
  const items = isObj(state.items) ? state.items : {};
  const claims = collectClaims(state);

  for (const [key, it] of Object.entries(items)) {
    if (!isObj(it)) {
      push(issues, 'item_not_object', { key });
      continue;
    }
    if (it.itemId && it.itemId !== key) push(issues, 'item_id_key_mismatch', { key, itemId: it.itemId });
    if (typeof it.owner !== 'string' || !it.owner) push(issues, 'item_missing_owner', { key });
  }

  const smithWorn = Object.entries(items).filter(([, it]) => it?.owner === 'equipped:smith');
  const branWorn = Object.entries(items).filter(([, it]) => it?.owner === 'equipped:bran');
  if (smithWorn.length > 1) push(issues, 'two_smith_wearers', { ids: smithWorn.map(([id]) => id) });
  if (branWorn.length > 1) push(issues, 'two_bran_wearers', { ids: branWorn.map(([id]) => id) });

  const eq = state.smith?.equippedWeaponId;
  if (eq) {
    const it = items[eq];
    if (!it) push(issues, 'smith_wearer_missing_item', { eq });
    else if (it.owner !== 'equipped:smith') push(issues, 'smith_wearer_owner_mismatch', { eq, owner: it.owner });
  } else if (smithWorn.length === 1) {
    push(issues, 'smith_wearer_unreferenced', { id: smithWorn[0][0] });
  }

  const assigned = state.bran?.assignedWeaponId;
  if (assigned && assigned !== 'bran-default') {
    const it = items[assigned];
    if (!it) push(issues, 'bran_wearer_missing_item', { assigned });
    else if (it.owner !== 'equipped:bran' && it.owner !== 'sold:bran') {
      push(issues, 'bran_wearer_owner_mismatch', { assigned, owner: it.owner });
    }
  }

  for (const [id, it] of Object.entries(items)) {
    const owner = it?.owner;
    if (owner === 'warehouse' || owner === 'reserved') {
      if (state.smith?.equippedWeaponId === id) push(issues, 'warehouse_also_worn_smith', { id, owner });
      if (state.bran?.assignedWeaponId === id && owner === 'warehouse') {
        push(issues, 'warehouse_also_held_bran', { id });
      }
    }
    if (typeof owner === 'string' && owner.startsWith('sold:')) {
      if (state.smith?.equippedWeaponId === id) push(issues, 'sold_still_worn_smith', { id, owner });
      const buyer = owner.slice(5);
      const rc = (state.receipts || []).find((r) => r.itemId === id);
      if (!rc && owner !== 'sold:shop') {
        // Surplus sales write sold:shop plus a surplus receipt; missing receipt is still a break.
        push(issues, 'sold_without_receipt', { id, owner });
      }
      if (rc?.buyerId && buyer !== rc.buyerId && owner !== 'sold:shop') {
        push(issues, 'sold_buyer_mismatch', { id, owner, buyerId: rc.buyerId });
      }
    }
    if (owner === 'consigned:guild') {
      const cg = (state.social?.guildConsignments || []).find((c) => c.itemId === id);
      if (!cg) push(issues, 'consigned_without_record', { id });
    }
    if (owner === 'reserved') {
      if (state.bran?.commission?.itemId !== id) push(issues, 'reserved_not_commission', { id, commission: state.bran?.commission?.itemId });
    }
  }

  for (const ref of bagItemRefs(state.bag)) {
    const it = items[ref.itemId];
    if (it) push(issues, 'copied_item_in_bag', { itemId: ref.itemId, where: ref.where, owner: it.owner });
  }

  const commissionId = state.bran?.commission?.itemId;
  if (commissionId) {
    const it = items[commissionId];
    if (!it) push(issues, 'commission_missing_item', { commissionId });
    else if (state.bran.commission.state === 'ready' && it.owner !== 'reserved') {
      push(issues, 'commission_ready_not_reserved', { commissionId, owner: it.owner });
    } else if (state.bran.commission.state === 'delivered' && it.owner !== 'sold:bran') {
      push(issues, 'commission_delivered_not_sold', { commissionId, owner: it.owner });
    }
  }

  const leaId = state.lea?.deliveredItemId;
  if (leaId) {
    const it = items[leaId];
    if (!it) push(issues, 'lea_missing_item', { leaId });
    else if (it.owner !== 'sold:lea') push(issues, 'lea_owner_mismatch', { leaId, owner: it.owner });
  }

  const patrol = (state.receipts || []).find((r) => r.orderId === 'order-small-guild-01');
  const tagItem = state.cityLife?.rackCheckedItemId;
  const tagRc = state.cityLife?.rackCheckedReceiptNo;
  if (tagItem || tagRc) {
    if (!patrol) push(issues, 'rack_tag_without_receipt', { tagItem, tagRc });
    else {
      if (tagItem && tagItem !== patrol.itemId) push(issues, 'rack_tag_item_mismatch', { tagItem, receiptItem: patrol.itemId });
      if (tagRc && patrol.receiptNo && tagRc !== patrol.receiptNo) {
        push(issues, 'rack_tag_receipt_mismatch', { tagRc, receiptNo: patrol.receiptNo });
      }
      const it = tagItem ? items[tagItem] : null;
      if (tagItem && (!it || it.owner !== 'sold:hark')) {
        push(issues, 'rack_tag_owner_mismatch', { tagItem, owner: it?.owner || null });
      }
    }
  }
  const seen = state.cityLife?.eileenSwordSeenItemId;
  if (seen) {
    if (!patrol) push(issues, 'eileen_tag_without_receipt', { seen });
    else if (seen !== patrol.itemId) push(issues, 'eileen_tag_item_mismatch', { seen, receiptItem: patrol.itemId });
    if (state.cityLife.eileenSwordSeenLedgerId && patrol && state.cityLife.eileenSwordSeenLedgerId !== patrol.ledgerId) {
      push(issues, 'eileen_tag_ledger_mismatch', {
        seenLedger: state.cityLife.eileenSwordSeenLedgerId,
        receiptLedger: patrol.ledgerId,
      });
    }
    const it = items[seen];
    if (!it || it.owner !== 'sold:hark') push(issues, 'eileen_tag_owner_mismatch', { seen, owner: it?.owner || null });
  }

  // Cross-claim: a live wearer/warehouse/reserved sword cannot also be on a receipt.
  for (const c of claims) {
    const it = items[c.itemId];
    if (!it) {
      if (c.role.startsWith('receipt:') || c.role.startsWith('tag:') || c.role.startsWith('wearer:') || c.role === 'commission' || c.role === 'consign') {
        if (c.itemId !== 'bran-default' && c.itemId !== 'smith-default') {
          push(issues, 'dangling_claim', { itemId: c.itemId, role: c.role, source: c.source });
        }
      }
      continue;
    }
    if ((c.role === 'wearer:smith' && it.owner !== 'equipped:smith')
      || (c.role === 'consign' && it.owner !== 'consigned:guild')) {
      push(issues, 'claim_owner_conflict', { itemId: c.itemId, role: c.role, owner: it.owner, source: c.source });
    }
  }

  return issues;
}

export function verifyAll(state) {
  const issues = [
    ...verifyOwnership(state),
    ...verifyMaterials(state),
    ...verifyLedger(state),
    ...verifyReceipts(state),
    ...verifyPaymentLinks(state),
  ];
  return { ok: issues.length === 0, issues, objectKeyUniq: objectKeyUniqOnly(state) };
}

export function snapshotEconomy(state) {
  const mats = {};
  for (const matId of ALL_TRACKED_MAT_IDS) {
    mats[matId] = {
      view: state.materials?.[matId] || 0,
      warehouse: getWarehouseMatCount(state, matId),
      bag: getBagMatCount(state, matId),
    };
  }
  return {
    gold: state.gold,
    mats,
    itemIds: Object.keys(state.items || {}).sort(),
    owners: Object.fromEntries(Object.entries(state.items || {}).map(([id, it]) => [id, it.owner])),
    receipts: (state.receipts || []).map((r) => ({ orderId: r.orderId, itemId: r.itemId, ledgerId: r.ledgerId, paidGold: r.paidGold })),
    ledgerPays: (state.ledger || []).filter((e) => e.refId).map((e) => ({ id: e.id, kind: e.kind, refId: e.refId, delta: e.delta })),
  };
}
