// Isolated in-memory storage and real rule-entry helpers for group D.
import * as C from '../../../gemini/world/src/craft-rules.js';
import { computeBilletMetrics, evaluateCraftOrder } from '../../../gemini/world/src/forge-rules.js';
import { BRAN_FIRST_ORDER, ORDER_SLIPS, expandRecipeToSlots, getOrderSpecById } from '../../../gemini/world/src/forge-data.js';
import { commitForgedSword, applyItemDestination } from '../../../gemini/world/src/forge-tx.js';
import {
  WORLD_STORAGE_KEY,
  configureWorldProfile,
  createDefaultWorldState,
  getWorldState,
  loadWorldState,
  mutateWorld,
  recordCash,
  saveWorldState,
} from '../../../gemini/world/src/state.js';
import {
  closeEpilogue,
  deliverCommission,
  finishCommissionSword,
  saveCommissionCraft,
  signCommission,
  startCommission,
} from '../../../gemini/world/src/bran-commission.js';
import { keepLanternSketch } from '../../../gemini/world/src/returned-slip.js';
import { inspectPatrolRack } from '../../../gemini/world/src/chapter1-overlays.js';
import { depositBagMaterialsToWarehouseMut } from '../../../gemini/world/src/inventory.js';
import { verifyAll } from './ownership.mjs';

configureWorldProfile({
  storageKey: 'forge_world_v01',
  areas: ['capital', 'shop', 'overworld', 'guild', 'mine', 'lamp-backroom'],
  shopSpawn: { x: 236, y: 462 },
});

export const STORAGE_KEY = WORLD_STORAGE_KEY;

export function createStore() {
  const values = new Map();
  const store = {
    values,
    failWrites: 0,
    writes: 0,
    getItem: (k) => (values.has(k) ? values.get(k) : null),
    setItem: (k, v) => {
      store.writes += 1;
      if (store.failWrites > 0) {
        store.failWrites -= 1;
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      values.set(k, String(v));
    },
    removeItem: (k) => values.delete(k),
  };
  return store;
}

export function installStore(store) {
  globalThis.window = { localStorage: store };
}

export function bootFresh(store = createStore()) {
  installStore(store);
  store.removeItem(STORAGE_KEY);
  loadWorldState();
  return store;
}

export function refresh() {
  return loadWorldState();
}

export function persistRaw(store, obj) {
  store.setItem(STORAGE_KEY, JSON.stringify(obj));
}

export function readRaw(store) {
  return store.getItem(STORAGE_KEY);
}

const metricsOf = (counts) => computeBilletMetrics(expandRecipeToSlots(counts));

function aim(c) {
  const d = c.w.map((v, k) => v - C.FORM[c.form].T[k]);
  const k = d.indexOf(Math.max(...d));
  C.strike(c, 30, C.SEG_AT[k] * C.lengthOf(c), d[k] > 5);
}

export function forgeCraft(counts, profileId, { handle = 'leather', easy = true, seed = 11 } = {}) {
  const metrics = metricsOf(counts);
  const c = C.newCraft({ metrics, profileId, seed, easy, handle, luck: 0 });
  while (c.up.length) C.skim(c, 0);
  C.pour(c);
  for (let i = 0; i < 30 && C.fitOf(c) < 86; i++) {
    if (c.heat < 0.25) C.reheat(c);
    aim(c);
  }
  if (!C.quenchBlade(c)) throw new Error('quench failed');
  const start = [...c.edge];
  for (let t = 0; t <= 1; t += 0.01) C.grindAt(c, t, start);
  C.startFit(c, metrics);
  for (const x of [1, -2, 0]) C.dropPart(c, x);
  return { c, metrics };
}

let cached = null;
let craftSeed = 11;
export function setCraftSeed(seed) {
  craftSeed = (Number(seed) >>> 0) || 11;
  cached = null;
}
export function crafts() {
  if (!cached) {
    cached = {
      bran: forgeCraft(BRAN_FIRST_ORDER.suppliedCounts, 'armorPiercer', { handle: 'leather', easy: true, seed: craftSeed }),
      patrol: forgeCraft({ iron: 8, steel: 2 }, 'light', { handle: 'wood', easy: true, seed: craftSeed + 2 }),
      stock: forgeCraft({ iron: 8, steel: 2 }, 'light', { handle: 'leather', easy: true, seed: craftSeed + 6 }),
    };
  }
  return cached;
}

export function giveStock(iron = 80, steel = 80) {
  mutateWorld((s) => {
    s.warehouseMaterials.iron = iron;
    s.warehouseMaterials.steel = steel;
  });
}

export function commitStock(opId, which = 'stock') {
  const { c, metrics } = crafts()[which];
  return commitForgedSword({
    opId,
    metrics,
    technique: C.shapeOf(c, metrics),
    profileId: c.profileId,
    handleChoice: c.handle,
    look: C.lookOf(c),
    history: C.historyOf(c),
  });
}

export function takeSlip(slipKey) {
  const slip = getOrderSpecById(slipKey);
  mutateWorld((st) => {
    st.forge.orderStates = st.forge.orderStates || {};
    if (st.forge.activeOrderSlip?.orderId && st.forge.activeOrderSlip.orderId !== slip.orderId) {
      if (st.forge.orderStates[st.forge.activeOrderSlip.orderId] === 'carried') {
        st.forge.orderStates[st.forge.activeOrderSlip.orderId] = 'available';
      }
    }
    st.forge.orderStates[slip.orderId] = 'carried';
    st.forge.activeOrderSlip = { ...slip, slipKey, accepted: true };
    st.forge.slipCollapsed = false;
    if (slipKey === 'smallGuildBatch') st.social.smallGuild.smallOrderAccepted = true;
  });
  return slip;
}

export function returnSlip(slipKey) {
  const slip = getOrderSpecById(slipKey);
  mutateWorld((st) => {
    st.forge.orderStates = st.forge.orderStates || {};
    st.forge.orderStates[slip.orderId] = 'returned';
    if (st.forge.activeOrderSlip?.orderId === slip.orderId) {
      st.forge.activeOrderSlip = null;
      st.forge.draftSlots = null;
      st.forge.draftState = null;
    }
  });
}

export function deliverCounter(itemId, slipKey) {
  const slip = getOrderSpecById(slipKey);
  const item = getWorldState().items[itemId];
  const evalRes = evaluateCraftOrder(slip, item);
  return applyItemDestination(itemId, 'deliver:order', { orderId: slip.orderId, slipKey, evalRes });
}

export function markEileenSeen() {
  const s = getWorldState();
  const rc = (s.receipts || []).find((r) => r.orderId === 'order-small-guild-01');
  if (!rc) return false;
  mutateWorld((st) => {
    st.cityLife.eileenMet = true;
    st.cityLife.eileenSwordSeenItemId = rc.itemId;
    st.cityLife.eileenSwordSeenOrderId = rc.orderId;
    st.cityLife.eileenSwordSeenLedgerId = rc.ledgerId;
    st.cityLife.eileenSwordSeenReceiptNo = rc.receiptNo;
  });
  return true;
}

export function withRefreshRepeat(label, fn, trail) {
  const run = (tag) => {
    const result = fn();
    trail.push({ step: `${label}:${tag}`, gold: getWorldState().gold });
    return result;
  };
  const first = run('do');
  refresh();
  trail.push({ step: `${label}:refresh`, gold: getWorldState().gold });
  const second = run('repeat');
  refresh();
  trail.push({ step: `${label}:refresh2`, gold: getWorldState().gold });
  return { first, second };
}

export function assertLive(store, trail, extra = {}) {
  const live = verifyAll(getWorldState());
  const raw = readRaw(store);
  let disk = null;
  if (raw) {
    try { disk = verifyAll(JSON.parse(raw)); } catch (err) {
      disk = { ok: false, issues: [{ code: 'disk_json', detail: String(err) }] };
    }
  }
  return { live, disk, trail, ...extra };
}

export function oldSaveRepaired() {
  const s = createDefaultWorldState();
  s.smith.licensed = true;
  s.gold = 95;
  s.ledger.push({
    id: 'led-1', seq: 1, delta: 15, balance: 95, kind: 'bran_repair',
    label: '布兰断剑修补工钱（首单）', refId: 'bran-repair-once',
  });
  s.nextSeq = 2;
  s.bran.repaired = true;
  s.bran.repairFeePaid = true;
  s.bran.repairLedgerId = 'led-1';
  s.bran.state = 'atSquare';
  delete s.bran.commission;
  return s;
}

export function oldSaveUnfixed() {
  const s = createDefaultWorldState();
  s.smith.licensed = true;
  s.bran.repaired = false;
  delete s.bran.commission;
  s.forge.draftState = null;
  return s;
}

export function oldSaveDrafted() {
  const s = createDefaultWorldState();
  s.smith.licensed = true;
  delete s.bran.commission;
  s.forge.draftSlots = Array(10).fill('iron');
  s.forge.draftState = { phase: 'anvil', slots: Array(10).fill('iron'), profileId: 'light', handle: 'wood' };
  s.forge.lockedSlotIndices = [0, 1];
  return s;
}

export {
  BRAN_FIRST_ORDER,
  ORDER_SLIPS,
  applyItemDestination,
  closeEpilogue,
  deliverCommission,
  finishCommissionSword,
  saveCommissionCraft,
  signCommission,
  startCommission,
  keepLanternSketch,
  inspectPatrolRack,
  depositBagMaterialsToWarehouseMut,
  getWorldState,
  mutateWorld,
  recordCash,
  saveWorldState,
  loadWorldState,
  evaluateCraftOrder,
  getOrderSpecById,
};
