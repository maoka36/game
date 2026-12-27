// Single Source of Truth for Physical Material Inventory (R05, R06, R07, R08).
// STRICT CONSERVATION INVARIANT:
//   - Physical materials live in EXACTLY TWO disjoint containers:
//       1) `st.warehouseMaterials[matId]` (Shop Hearth Warehouse)
//       2) `st.bag.slots` + `st.bag.safeSlot` + `st.bag.overflowVault` (Carried on Smith)
//   - Overflow in the field drops into `st.bag.groundDrops` (NOT counted in `st.materials` until picked up!).
//   - `st.materials[matId]` is ALWAYS kept synchronized to `warehouse + bag` — NEVER independently incremented or mirrored!
//   - Every consumption deducts from real physical containers (NEVER leaves spent ore lingering in bag slots!).

export const MATERIAL_NAMES = {
  iron: '轻铁',
  steel: '精钢',
  copper: '铜',
  silver: '银',
  gold: '黄金',
  mithril: '秘银',
  redCopperSteel: '赤铜钢',
  featherSteel: '羽钢',
  goldGleamSteel: '金辉钢',
  scrap: '废铁',
};

export const ALL_TRACKED_MAT_IDS = Object.keys(MATERIAL_NAMES);

export function createDefaultWarehouseMaterials() {
  // Starting bag already carries iron x5 + steel x2 -> total = iron 18, steel 4 (disjoint, zero double count!)
  return {
    iron: 13,
    steel: 2,
    copper: 0,
    silver: 0,
    gold: 0,
    mithril: 0,
    redCopperSteel: 0,
    featherSteel: 0,
    goldGleamSteel: 0,
    scrap: 0,
  };
}

export function getBagMatCount(st, matId) {
  let sum = 0;
  const bag = st?.bag;
  if (!bag) return 0;
  if (Array.isArray(bag.slots)) {
    for (const sl of bag.slots) {
      if (sl && sl.type === 'mat' && sl.matId === matId) sum += Math.max(0, Number(sl.count) || 0);
    }
  }
  if (bag.safeSlot && bag.safeSlot.type === 'mat' && bag.safeSlot.matId === matId) {
    sum += Math.max(0, Number(bag.safeSlot.count) || 0);
  }
  if (Array.isArray(bag.overflowVault)) {
    for (const sl of bag.overflowVault) {
      if (sl && sl.type === 'mat' && sl.matId === matId) sum += Math.max(0, Number(sl.count) || 0);
    }
  }
  return sum;
}

export function getWarehouseMatCount(st, matId) {
  return Math.max(0, Number(st?.warehouseMaterials?.[matId]) || 0);
}

export function getTotalAvailableMat(st, matId) {
  return getWarehouseMatCount(st, matId) + getBagMatCount(st, matId);
}

/** Recomputes `st.materials[m] === warehouse[m] + bag[m]` for every tracked material! */
export function syncMaterialsView(st) {
  if (!st) return;
  if (!st.warehouseMaterials || typeof st.warehouseMaterials !== 'object') {
    st.warehouseMaterials = createDefaultWarehouseMaterials();
  }
  if (!st.materials || typeof st.materials !== 'object') {
    st.materials = {};
  }
  for (const mId of ALL_TRACKED_MAT_IDS) {
    const wh = Math.max(0, Math.floor(Number(st.warehouseMaterials[mId]) || 0));
    st.warehouseMaterials[mId] = wh;
    st.materials[mId] = wh + getBagMatCount(st, mId);
  }
}

/**
 * Migrates a legacy save (which stored only `st.materials` + mirrored `st.bag.slots`)
 * into disjoint `warehouseMaterials` + `bag` WITHOUT double-counting or losing a single unit!
 */
export function reconcileLegacyWarehouse(st, hadExplicitWarehouse) {
  if (!st) return;
  if (!hadExplicitWarehouse) {
    const nextWh = {};
    for (const mId of ALL_TRACKED_MAT_IDS) {
      const legacyTotal = Math.max(0, Math.floor(Number(st.materials?.[mId]) || 0));
      const inBag = getBagMatCount(st, mId);
      nextWh[mId] = Math.max(0, legacyTotal - inBag);
    }
    st.warehouseMaterials = nextWh;
  }
  syncMaterialsView(st);
}

/** Pure space check BEFORE taking cash for carry-with-you purchases (R07). */
export function checkBagSpaceForMaterial(st, matId, qty, maxStack = 5) {
  const bag = st?.bag;
  if (!bag) return { fits: false, capacityForMat: 0 };
  const cap = Math.max(8, Number(bag.capacity) || 12);
  const slots = Array.isArray(bag.slots) ? bag.slots : [];
  let room = 0;
  for (let i = 0; i < cap; i++) {
    const sl = slots[i];
    if (!sl) room += maxStack;
    else if (sl.type === 'mat' && sl.matId === matId && sl.count < (sl.maxStack || maxStack)) {
      room += (sl.maxStack || maxStack) - sl.count;
    }
  }
  return { fits: room >= qty, capacityForMat: room };
}

/**
 * Adds a field-acquired material strictly into `st.bag.slots` (up to `bag.capacity`).
 * Any overflow drops into `st.bag.groundDrops` at `(area, x, y)` — NOT added to `st.materials` until picked up!
 */
export function addMaterialToBagMut(st, matId, name, qty, { area = 'overworld', x = 0, y = 0, source = '', detail = '' } = {}) {
  const matLabel = name || MATERIAL_NAMES[matId] || matId;
  let rem = Math.max(0, Math.floor(Number(qty) || 0));
  let added = 0;
  const cap = Math.max(8, Number(st.bag.capacity) || 12);
  if (!Array.isArray(st.bag.slots)) st.bag.slots = [];
  while (st.bag.slots.length < cap) st.bag.slots.push(null);

  for (let i = 0; i < cap && rem > 0; i++) {
    const sl = st.bag.slots[i];
    if (sl && sl.type === 'mat' && sl.matId === matId && sl.count < (sl.maxStack || 5)) {
      const take = Math.min(rem, (sl.maxStack || 5) - sl.count);
      sl.count += take;
      rem -= take;
      added += take;
    }
  }
  for (let i = 0; i < cap && rem > 0; i++) {
    if (!st.bag.slots[i]) {
      const take = Math.min(rem, 5);
      st.bag.slots[i] = {
        uid: `stack-${matId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'mat',
        matId,
        name: matLabel,
        count: take,
        maxStack: 5,
      };
      rem -= take;
      added += take;
    }
  }

  let dropUid = null;
  if (rem > 0) {
    if (!Array.isArray(st.bag.groundDrops)) st.bag.groundDrops = [];
    dropUid = `drop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    st.bag.groundDrops.push({
      uid: dropUid,
      area,
      x: Math.round(x),
      y: Math.round(y),
      item: { type: 'mat', matId, name: matLabel, count: rem, maxStack: 5 },
    });
  }

  if (added > 0 && source) {
    if (!Array.isArray(st.materialSources)) st.materialSources = [];
    st.materialSources.push({ matId, qty: added, source, detail: detail || `${matLabel} 入行囊` });
  }
  syncMaterialsView(st);
  return { added, overflow: rem, dropUid };
}

/** Adds materials explicitly to Shop Warehouse (`st.warehouseMaterials`), logging transfer & syncing totals! */
export function addMaterialToWarehouseMut(st, matId, qty, { source = '', detail = '' } = {}) {
  const n = Math.max(0, Math.floor(Number(qty) || 0));
  if (n <= 0) return { added: 0 };
  if (!st.warehouseMaterials || typeof st.warehouseMaterials !== 'object') {
    st.warehouseMaterials = createDefaultWarehouseMaterials();
  }
  st.warehouseMaterials[matId] = (Number(st.warehouseMaterials[matId]) || 0) + n;
  if (source) {
    if (!Array.isArray(st.materialSources)) st.materialSources = [];
    st.materialSources.push({ matId, qty: n, source, detail: detail || `${MATERIAL_NAMES[matId] || matId} 入炉房仓` });
  }
  if (!Array.isArray(st.materialTransfers)) st.materialTransfers = [];
  st.materialTransfers.push({ at: Date.now(), dir: 'in_warehouse', matId, qty: n, detail: detail || source });
  if (st.materialTransfers.length > 60) st.materialTransfers.shift();
  syncMaterialsView(st);
  return { added: n };
}

/**
 * R05: Single authoritative consumption from disjoint `warehouseMaterials` + `bag.slots` (+ safeSlot last).
 * NEVER clamps negative! Guarantees that ore mined into bag is ACTUALLY removed from bag slots when forged!
 */
export function consumeMaterialUnifiedMut(st, matId, qty, { prefer = 'warehouse', reason = '' } = {}) {
  const need = Math.max(0, Math.floor(Number(qty) || 0));
  if (need === 0) return { ok: true, fromWarehouse: 0, fromBag: 0 };
  syncMaterialsView(st);
  const avail = getTotalAvailableMat(st, matId);
  if (avail < need) {
    return { ok: false, have: avail, need, lack: need - avail };
  }

  let rem = need;
  let fromWarehouse = 0;
  let fromBag = 0;

  const takeWarehouse = () => {
    const wh = getWarehouseMatCount(st, matId);
    const take = Math.min(rem, wh);
    if (take > 0) {
      st.warehouseMaterials[matId] = wh - take;
      rem -= take;
      fromWarehouse += take;
    }
  };

  const takeBag = () => {
    if (Array.isArray(st.bag.slots)) {
      for (let i = 0; i < st.bag.slots.length && rem > 0; i++) {
        const sl = st.bag.slots[i];
        if (sl && sl.type === 'mat' && sl.matId === matId && sl.count > 0) {
          const take = Math.min(rem, sl.count);
          sl.count -= take;
          rem -= take;
          fromBag += take;
          if (sl.count <= 0) st.bag.slots[i] = null;
        }
      }
    }
    if (rem > 0 && Array.isArray(st.bag.overflowVault)) {
      for (let i = st.bag.overflowVault.length - 1; i >= 0 && rem > 0; i--) {
        const sl = st.bag.overflowVault[i];
        if (sl && sl.type === 'mat' && sl.matId === matId && sl.count > 0) {
          const take = Math.min(rem, sl.count);
          sl.count -= take;
          rem -= take;
          fromBag += take;
          if (sl.count <= 0) st.bag.overflowVault.splice(i, 1);
        }
      }
    }
    if (rem > 0 && st.bag.safeSlot && st.bag.safeSlot.type === 'mat' && st.bag.safeSlot.matId === matId) {
      const take = Math.min(rem, st.bag.safeSlot.count);
      st.bag.safeSlot.count -= take;
      rem -= take;
      fromBag += take;
      if (st.bag.safeSlot.count <= 0) st.bag.safeSlot = null;
    }
  };

  if (prefer === 'bag') {
    takeBag();
    if (rem > 0) takeWarehouse();
  } else {
    takeWarehouse();
    if (rem > 0) takeBag();
  }

  if (!Array.isArray(st.materialTransfers)) st.materialTransfers = [];
  st.materialTransfers.push({ at: Date.now(), dir: 'consume', matId, qty: need, fromWarehouse, fromBag, reason });
  if (st.materialTransfers.length > 60) st.materialTransfers.shift();
  syncMaterialsView(st);
  return { ok: true, fromWarehouse, fromBag };
}

/** Moves all material stacks from bag slots into Shop Warehouse with zero total change (R05). */
export function depositBagMaterialsToWarehouseMut(st) {
  let movedTotal = 0;
  const movedByMat = {};
  if (Array.isArray(st.bag?.slots)) {
    for (let i = 0; i < st.bag.slots.length; i++) {
      const sl = st.bag.slots[i];
      if (sl && sl.type === 'mat' && sl.matId && sl.count > 0) {
        st.warehouseMaterials[sl.matId] = (Number(st.warehouseMaterials[sl.matId]) || 0) + sl.count;
        movedByMat[sl.matId] = (movedByMat[sl.matId] || 0) + sl.count;
        movedTotal += sl.count;
        st.bag.slots[i] = null;
      }
    }
  }
  if (movedTotal > 0) {
    if (!Array.isArray(st.materialTransfers)) st.materialTransfers = [];
    st.materialTransfers.push({ at: Date.now(), dir: 'bag_to_warehouse', movedByMat, total: movedTotal });
    if (st.materialTransfers.length > 60) st.materialTransfers.shift();
  }
  syncMaterialsView(st);
  return { movedTotal, movedByMat };
}
