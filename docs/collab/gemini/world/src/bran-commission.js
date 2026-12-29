// Bran's opening commission: his metal, a two-handed sword, fifteen gold for the work.
// Everything is keyed to one order id. Repeating any step returns the first result.
import { appendCashMut, commitAtomicWorldTx, getWorldState, mutateWorld } from './state.js';
import { BRAN_FIRST_ORDER, expandRecipeToSlots } from './forge-data.js';
import { computeBilletMetrics, evaluateCraftOrder } from './forge-rules.js';
import { commitForgedSword } from './forge-tx.js';
import { lookOf, historyOf, shapeOf } from './craft-rules.js';

const ORDER = BRAN_FIRST_ORDER;
export const commissionMetrics = () => computeBilletMetrics(expandRecipeToSlots(ORDER.suppliedCounts));

// 'closed' covers saves where Bran already paid for the old repair. That story is not replayed.
export function commissionStage(s) {
  const c = s.bran.commission;
  if (c.state === 'delivered') return c.epilogue ? 'done' : 'epilogue';
  if (s.bran.repaired) return 'closed';
  return c.state;
}
export const commissionOpen = s => ['none', 'forging', 'ready', 'epilogue'].includes(commissionStage(s));

export function startCommission() {
  if (commissionStage(getWorldState()) !== 'none') return;
  mutateWorld(st => {
    st.bran.commission.state = 'forging';
    st.bran.commission.opId = `bran-first-${Date.now().toString(36)}`;
  });
}
export function saveCommissionCraft(craft) {
  if (commissionStage(getWorldState()) !== 'forging') return;
  mutateWorld(st => { st.bran.commission.craft = craft && structuredClone(craft); });
}
export function finishCommissionSword(craft) {
  const s = getWorldState(), stage = commissionStage(s);
  if (stage === 'ready') return { ok: true, itemId: s.bran.commission.itemId };
  if (stage !== 'forging') return { ok: false, reason: 'not_open' };
  const metrics = commissionMetrics();
  return commitForgedSword({
    opId: s.bran.commission.opId, metrics, technique: shapeOf(craft, metrics), profileId: craft.profileId,
    handleChoice: craft.handle, look: lookOf(craft), history: historyOf(craft), commission: ORDER,
  });
}
// The first mark. A new player's name and looks are chosen here. A smith who already has a name keeps it.
export function signCommission(gender, name) {
  const s = getWorldState(); if (commissionStage(s) !== 'ready') return;
  mutateWorld(st => {
    const known = st.smith.licensed;
    if (known) name = st.smith.name;
    else Object.assign(st.smith, { gender, name, [gender ? 'femaleName' : 'maleName']: name, smithId: `smith-${gender}-${name}`, licensed: true });
    const mark = { creatorId: st.smith.smithId, creatorName: name, makerMark: `${name}·${st.smith.makerMark}` };
    Object.assign(st.items[st.bran.commission.itemId], mark);
    if (!known) for (const id of ['sw-shelf-plain', 'sw-shelf-pref']) if (st.items[id]) Object.assign(st.items[id], { creatorName: name, makerMark: mark.makerMark });
  });
}
// Payment, receipt and ownership in one go. A second click finds the receipt and stops.
export function deliverCommission() {
  return commitAtomicWorldTx(st => {
    const it = st.items[st.bran.commission.itemId];
    if (commissionStage(st) !== 'ready' || !it) return { ok: false, reason: 'already_settled' };
    const verdict = evaluateCraftOrder(ORDER, { ...it, status: 'free' });
    if (!verdict.eligible) return { ok: false, reason: verdict.reason };
    const existingCash = st.ledger.find(e => e.kind === 'bran_commission' && e.refId === ORDER.orderId);
    const recoveredFromHalfWrite = Boolean(existingCash);
    if (existingCash && existingCash.delta !== verdict.total) {
      return { ok: false, reason: 'legacy_ledger_mismatch', ledgerId: existingCash.id };
    }
    const cash = existingCash || appendCashMut(st, ORDER.baseGold, 'bran_commission', `布兰首单加工费：${it.label}`, ORDER.orderId);
    if (!cash) return { ok: false, reason: 'duplicate_op' };
    const receiptNo = `BL-${String(Date.now()).slice(-4)}`;
    const sword = st.items[it.itemId];
    sword.owner = `sold:${ORDER.buyerId}`;
    sword.firstWielder ||= ORDER.wielderName;
    const lent = st.items[st.bran.assignedWeaponId];
    if (lent?.owner === 'equipped:bran') lent.owner = 'warehouse';
    Object.assign(st.bran, { repaired: true, assignedWeaponId: sword.itemId });
    Object.assign(st.bran.commission, { state: 'delivered', craft: null, ledgerId: cash.id, receiptNo });
    st.forge.orderStates[ORDER.orderId] = 'settled';
    st.receipts.push({
      receiptNo, orderId: ORDER.orderId, itemId: sword.itemId, itemLabel: sword.customName || sword.label,
      creatorId: sword.creatorId, creatorName: sword.creatorName, makerMark: sword.makerMark, grip: sword.grip,
      buyerId: ORDER.buyerId, buyerName: ORDER.buyerName, buyerOrg: ORDER.buyerOrg,
      wielderId: ORDER.wielderId, wielderName: ORDER.wielderName,
      baseGold: verdict.base, tipGold: 0, grossTotal: verdict.total, depositDeducted: 0, depositLedgerId: null,
      paidGold: verdict.total, suppliedByClient: { ...ORDER.suppliedCounts }, ledgerId: cash.id,
    });
    if (!st.notebook.memories.some(m => m.id === 'mem-bran-first')) {
      st.notebook.memories.push({ id: 'mem-bran-first', who: '布兰', text: `带着驮队的料来订了一把双手重剑。${sword.makerMark}的第一单。` });
    }
    if (!st.notebook.contributions.some(c => c.id === 'contrib-bran-01')) {
      st.notebook.contributions.push({ id: 'contrib-bran-01', org: ORDER.buyerOrg, text: `为护卫布兰新打双手重剑（加工费 ${verdict.total} 金，收据 ${receiptNo}）` });
    }
    return {
      ok: true,
      paid: recoveredFromHalfWrite ? 0 : verdict.total,
      ...(recoveredFromHalfWrite ? { alreadyPaidGold: verdict.total, recoveredFromHalfWrite: true } : {}),
      receiptNo,
      ledgerId: cash.id,
    };
  });
}
export function closeEpilogue() {
  if (commissionStage(getWorldState()) !== 'epilogue') return;
  mutateWorld(st => {
    st.bran.commission.epilogue = true;
    st.smith.signboardHung = true;
    Object.assign(st.bran, { state: 'atSquare', x: 968, y: 3435 });
  });
}
