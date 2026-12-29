/**
 * Node harness around the live world state + forge transactions.
 * Does not modify production modules. Each process owns one singleton world.
 */
import { pathToFileURL } from 'node:url';
import { WORLD_SRC } from './paths.mjs';

function srcUrl(name) {
  return pathToFileURL(`${WORLD_SRC}/${name}`).href;
}
import { metricsFromCounts, evaluateCraftOrder, ORDER_SLIPS } from './engine.mjs';
import { runStable, runSkilled } from './anvil.mjs';

function installStorage() {
  if (globalThis.__round2Storage) return globalThis.__round2Storage;
  const store = {
    data: Object.create(null),
    getItem(k) { return Object.prototype.hasOwnProperty.call(this.data, k) ? this.data[k] : null; },
    setItem(k, v) { this.data[k] = String(v); },
    removeItem(k) { delete this.data[k]; },
    dump() { return { ...this.data }; },
    load(obj) { this.data = { ...obj }; },
    clear() { this.data = Object.create(null); },
  };
  globalThis.localStorage = store;
  globalThis.window = globalThis;
  globalThis.__round2Storage = store;
  return store;
}

let mods = null;

export async function loadWorldModules() {
  installStorage();
  if (mods) return mods;
  const state = await import(srcUrl('state.js'));
  const tx = await import(srcUrl('forge-tx.js'));
  const inventory = await import(srcUrl('inventory.js'));
  mods = { state, tx, inventory, storage: globalThis.__round2Storage };
  return mods;
}

export async function freshWorld() {
  const m = await loadWorldModules();
  m.storage.clear();
  m.state.resetWorldOnly();
  m.state.loadWorldState();
  return m;
}

export function snapshotState(m) {
  const s = m.state.getWorldState();
  return JSON.parse(JSON.stringify({
    gold: s.gold,
    materials: s.materials,
    warehouseMaterials: s.warehouseMaterials,
    bag: s.bag,
    items: s.items,
    receipts: s.receipts,
    ledger: s.ledger,
    bran: { repaired: s.bran.repaired, assignedWeaponId: s.bran.assignedWeaponId },
    lea: { deliveredItemId: s.lea.deliveredItemId, orderAccepted: s.lea.orderAccepted },
    forge: {
      firstIronDone: s.forge.firstIronDone,
      forgeCount: s.forge.forgeCount,
      quenchUnlocked: s.forge.quenchUnlocked,
      honeUnlocked: s.forge.honeUnlocked,
      orderStates: s.forge.orderStates,
      activeOrderSlip: s.forge.activeOrderSlip,
      committedOps: s.forge.committedOps,
    },
    social: s.social,
    smith: { equippedWeaponId: s.smith.equippedWeaponId },
    westCart: { cleared: s.westCart.cleared },
  }));
}

export function persistReload(m) {
  m.state.saveWorldState();
  const dumped = m.storage.dump();
  m.state.resetWorldOnly();
  m.storage.load(dumped);
  return m.state.loadWorldState();
}

export function extraOrdersVisible(s) {
  return Boolean(
    s.forge.firstIronDone || s.bran.repaired || s.lea.orderAccepted || s.forge.activeOrderSlip
    || Object.keys(s.forge.orderStates || {}).length > 0
    || s.chapter1?.maeveDecision === 'guided_small_guild'
    || s.social?.smallGuild?.smallOrderAccepted,
  );
}

export function beginnerAnvil(s) {
  const activeSlip = s.forge.activeOrderSlip && s.forge.orderStates?.[s.forge.activeOrderSlip.orderId] !== 'settled';
  return !s.forge.firstIronDone && !activeSlip && !s.bran.repaired;
}

export function takeSlip(m, slipKey) {
  const slip = ORDER_SLIPS[slipKey];
  if (!slip) return { ok: false, reason: 'unknown_slip' };
  const s = m.state.getWorldState();
  if (slip.orderId === 'order-white-feather-01' && s.lea.deliveredItemId) return { ok: false, reason: 'already_settled' };
  if (slip.orderId !== 'order-white-feather-01' && s.receipts.some((r) => r.orderId === slip.orderId)) {
    return { ok: false, reason: 'already_settled' };
  }
  if (slipKey !== 'whiteFeather' && !extraOrdersVisible(s) && slipKey !== 'smallGuildDeposit' && slipKey !== 'bigGuildCoop') {
    // Counter still defaults to white feather; other tabs stay hidden until extra orders show.
    return { ok: false, reason: 'tab_hidden' };
  }
  if (slip.orderId === 'order-small-guild-deposit-01' && !s.social.smallGuild.depositUnlocked) {
    return { ok: false, reason: 'stage_locked' };
  }
  if (slip.orderId === 'order-big-guild-coop-01') {
    if (!s.social.smallGuild.bigGuildInvited) return { ok: false, reason: 'stage_locked' };
    if (s.social.smallGuild.bigGuildCoopDeclined && !s.social.smallGuild.bigGuildCoopAccepted) {
      return { ok: false, reason: 'declined' };
    }
  }
  m.state.mutateWorld((st) => {
    st.forge.orderStates = st.forge.orderStates || {};
    if (st.forge.activeOrderSlip?.orderId && st.forge.activeOrderSlip.orderId !== slip.orderId) {
      if (st.forge.orderStates[st.forge.activeOrderSlip.orderId] === 'carried') {
        st.forge.orderStates[st.forge.activeOrderSlip.orderId] = 'available';
      }
    }
    st.forge.orderStates[slip.orderId] = 'carried';
    st.forge.activeOrderSlip = { ...slip, slipKey, accepted: true };
    if (slipKey === 'smallGuildBatch') st.social.smallGuild.smallOrderAccepted = true;
  });
  return { ok: true };
}

export function returnSlip(m) {
  const s = m.state.getWorldState();
  const slip = s.forge.activeOrderSlip;
  if (!slip) return { ok: false, reason: 'no_slip' };
  m.state.mutateWorld((st) => {
    st.forge.orderStates = st.forge.orderStates || {};
    st.forge.orderStates[slip.orderId] = 'returned';
    st.forge.activeOrderSlip = null;
  });
  return { ok: true };
}

export function repairBran(m) {
  const s = m.state.getWorldState();
  if (s.bran.repaired) return { ok: false, reason: 'already' };
  const entry = m.state.recordCash(15, 'bran_repair', '布兰断剑修补工钱（首单）', 'bran-repair-once');
  m.state.mutateWorld((st) => {
    st.bran.repaired = true;
    st.bran.repairFeePaid = true;
    if (entry) st.bran.repairLedgerId = entry.id;
    st.smith.signboardHung = true;
  });
  return { ok: true, paid: 15 };
}

export function repairBracer(m) {
  const s = m.state.getWorldState();
  const gb = s.social.guardBracer;
  if (gb?.done) return { ok: false, reason: 'already' };
  if (!(s.forge.firstIronDone || s.bran.repaired || s.guild.rank !== 'D')) return { ok: false, reason: 'locked' };
  const cash = m.state.recordCash(25, 'guard_bracer_repair', '城卫铜扣护臂铆修工钱（防具入门）', 'guard-bracer-01');
  if (!cash) return { ok: false, reason: 'duplicate_op' };
  m.state.mutateWorld((st) => {
    st.forge.armorUnlocked = true;
    st.social.guardBracer.done = true;
  });
  return { ok: true, paid: 25 };
}

export function forgeSword(m, counts, { handle = 'wood', opId, skilled = true, profileId } = {}) {
  const s = m.state.getWorldState();
  if (beginnerAnvil(s)) {
    const ironOnly = (counts.iron || 0) === 10 && Object.entries(counts).every(([k, n]) => k === 'iron' || !n);
    if (!ironOnly) return { ok: false, reason: 'beginner_locked' };
  }
  const metrics = metricsFromCounts(counts);
  const profile = profileId || ((counts.steel || 0) >= 5 ? 'armorPiercer' : 'light');
  const extras = {
    profileId: profile,
    handle,
    quenchUnlocked: s.forge.quenchUnlocked,
    honeUnlocked: s.forge.honeUnlocked,
  };
  const { technique } = skilled
    ? runSkilled(metrics, { ...extras, quench: true, hone: s.forge.honeUnlocked })
    : runStable(metrics, extras);
  if (!technique.formed) return { ok: false, reason: 'unformed', technique };
  return m.tx.commitForgedSword({
    opId: opId || `forge-${s.forge.forgeCount + 1}-${Date.now().toString(36)}`,
    metrics,
    technique,
    profileId: profile,
    handleChoice: handle,
  });
}

export function deliver(m, itemId, slipKey) {
  const slip = ORDER_SLIPS[slipKey];
  const s = m.state.getWorldState();
  const item = s.items[itemId];
  const evalRes = evaluateCraftOrder(slip, item);
  return m.tx.applyItemDestination(itemId, 'deliver:order', {
    orderId: slip.orderId,
    slipKey,
    evalRes,
  });
}

export function consign(m, itemId) {
  return m.tx.applyItemDestination(itemId, 'consign:guild');
}

export function surplus(m, itemId, price = 72) {
  return m.tx.applyItemDestination(itemId, 'sell:surplus', { price });
}

export function cashOk(m) {
  return m.state.verifyCashInvariant();
}
