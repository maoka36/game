#!/usr/bin/env node
// Group D targeted restore/ledger/ownership checks. Run from repo root:
//   node docs/collab/p1/forge-audit/d/targeted.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bootFresh,
  refresh,
  persistRaw,
  readRaw,
  crafts,
  setCraftSeed,
  giveStock,
  commitStock,
  takeSlip,
  returnSlip,
  deliverCounter,
  markEileenSeen,
  withRefreshRepeat,
  oldSaveRepaired,
  oldSaveUnfixed,
  oldSaveDrafted,
  BRAN_FIRST_ORDER,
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
  STORAGE_KEY,
} from './harness.mjs';
import { verifyAll, objectKeyUniqOnly, snapshotEconomy, verifyConservation } from './ownership.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const resultsDir = join(here, 'results');
mkdirSync(resultsDir, { recursive: true });

const cases = [];
let quietLog = false;
function record(name, ok, detail) {
  const pass = Boolean(ok);
  cases.push({ name, ok: pass, detail });
  const mark = pass ? 'PASS' : 'FAIL';
  if (!quietLog) console.log(`${mark} ${name}${detail?.reason ? ` :: ${detail.reason}` : ''}`);
}

function liveOk(label) {
  const v = verifyAll(getWorldState());
  if (!v.ok) record(label, false, { reason: v.issues[0]?.code, issues: v.issues.slice(0, 8) });
  return v;
}

function runCommissionPath() {
  const store = bootFresh();
  const trail = [];
  const startGold = getWorldState().gold;
  withRefreshRepeat('start', () => startCommission(), trail);
  withRefreshRepeat('save-craft', () => saveCommissionCraft(crafts().bran.c), trail);
  withRefreshRepeat('finish', () => finishCommissionSword(crafts().bran.c), trail);
  withRefreshRepeat('sign', () => signCommission(1, '艾拉'), trail);
  const pay = withRefreshRepeat('deliver', () => deliverCommission(), trail);
  withRefreshRepeat('epilogue', () => closeEpilogue(), trail);
  const s = getWorldState();
  const v = liveOk('commission-invariants');
  const receipts = s.receipts.filter((r) => r.orderId === BRAN_FIRST_ORDER.orderId);
  const pays = s.ledger.filter((e) => e.kind === 'bran_commission' && e.refId === BRAN_FIRST_ORDER.orderId);
  const sword = s.items[s.bran.commission.itemId];
  const ok = v.ok
    && startGold === 80
    && s.gold === 95
    && receipts.length === 1
    && pays.length === 1
    && pay.first?.ok === true
    && pay.second?.ok === false
    && sword?.owner === 'sold:bran'
    && s.bran.assignedWeaponId === sword.itemId
    && s.materials.iron === 18
    && s.materials.steel === 4;
  record('first-order-80-to-95-refresh-repeat', ok, {
    gold: s.gold,
    receipts: receipts.length,
    pays: pays.length,
    owner: sword?.owner,
    firstPay: pay.first,
    secondPay: pay.second,
    trail,
    issues: v.issues,
  });
  return { store, trail };
}

function runCounterPath() {
  bootFresh();
  giveStock();
  const trail = [];
  withRefreshRepeat('claim-slip', () => takeSlip('smallGuildBatch'), trail);
  withRefreshRepeat('return-slip', () => returnSlip('smallGuildBatch'), trail);
  withRefreshRepeat('reclaim-slip', () => takeSlip('smallGuildBatch'), trail);
  const made = commitStock('patrol-1', 'patrol');
  refresh();
  const before = getWorldState().gold;
  const pay = withRefreshRepeat('counter-deliver', () => deliverCounter(made.itemId, 'smallGuildBatch'), trail);
  withRefreshRepeat('rack-tag', () => inspectPatrolRack(), trail);
  withRefreshRepeat('eileen-tag', () => markEileenSeen(), trail);
  const s = getWorldState();
  const v = liveOk('counter-invariants');
  const receipts = s.receipts.filter((r) => r.orderId === 'order-small-guild-01');
  const pays = s.ledger.filter((e) => e.kind === 'order_delivery' && e.refId === 'order-small-guild-01');
  const sword = s.items[made.itemId];
  const ok = v.ok
    && receipts.length === 1
    && pays.length === 1
    && pay.first?.ok === true
    && pay.second?.ok === false
    && s.gold === before + (pay.first?.paid || 0)
    && sword?.owner === 'sold:hark'
    && s.cityLife.rackCheckedItemId === made.itemId
    && s.cityLife.eileenSwordSeenItemId === made.itemId
    && receipts[0].buyerId === 'hark'
    && receipts[0].wielderId === 'eileen';
  record('counter-one-payment-tags', ok, {
    goldBefore: before,
    goldAfter: s.gold,
    paid: pay.first?.paid,
    receipts: receipts.length,
    pays: pays.length,
    owner: sword?.owner,
    rack: s.cityLife.rackCheckedItemId,
    eileen: s.cityLife.eileenSwordSeenItemId,
    issues: v.issues,
    trail,
  });
}

function runConsignAndPersonal() {
  bootFresh();
  giveStock();
  const trail = [];
  const a = commitStock('stock-a', 'stock');
  const b = commitStock('stock-b', 'patrol');
  refresh();
  const gold0 = getWorldState().gold;
  const consign = withRefreshRepeat('consign', () => applyItemDestination(a.itemId, 'consign:guild'), trail);
  const wear = withRefreshRepeat('personal-use', () => applyItemDestination(b.itemId, 'equip:smith'), trail);
  const s = getWorldState();
  const v = liveOk('consign-personal-invariants');
  const pays = s.ledger.filter((e) => e.kind === 'guild_consignment' && e.refId === `consign-${a.itemId}`);
  const ok = v.ok
    && consign.first?.ok === true
    && consign.second?.ok === false
    && wear.first?.ok === true
    && wear.second?.ok === false
    && s.items[a.itemId].owner === 'consigned:guild'
    && s.items[b.itemId].owner === 'equipped:smith'
    && s.smith.equippedWeaponId === b.itemId
    && s.items['sw-starter-01'].owner === 'warehouse'
    && pays.length === 1
    && s.gold === gold0 + (consign.first?.paid || 0);
  record('consign-and-personal-use', ok, {
    consign: consign.first,
    wear: wear.first,
    gold: s.gold,
    pays: pays.length,
    issues: v.issues,
    trail,
  });
}

function runClaimReturnSketch() {
  bootFresh();
  const trail = [];
  const gold0 = getWorldState().gold;
  withRefreshRepeat('claim-returned-slip', () => mutateWorld(keepLanternSketch), trail);
  withRefreshRepeat('decline-nora', () => mutateWorld((st) => { st.chapter1.noraDeclined = true; }), trail);
  const s = getWorldState();
  const v = liveOk('slip-invariants');
  record('claim-return-slip-no-gold', v.ok && s.gold === gold0 && s.chapter1.noraDrawnMap === true, {
    gold: s.gold,
    drawn: s.chapter1.noraDrawnMap,
    issues: v.issues,
    trail,
  });
}

function runOldSaves() {
  const store = bootFresh();
  persistRaw(store, oldSaveRepaired());
  refresh();
  let s = getWorldState();
  let v = verifyAll(s);
  startCommission();
  finishCommissionSword(crafts().bran.c);
  deliverCommission();
  refresh();
  s = getWorldState();
  record('old-save-repaired-closed', v.ok && s.bran.repaired === true && s.gold === 95
    && s.ledger.filter((e) => e.kind === 'bran_commission').length === 0
    && s.receipts.length === 0, {
    gold: s.gold,
    commission: s.bran.commission,
    repaired: s.bran.repaired,
    issues: v.issues,
  });

  persistRaw(store, oldSaveUnfixed());
  refresh();
  s = getWorldState();
  v = verifyAll(s);
  startCommission();
  saveCommissionCraft(crafts().bran.c);
  refresh();
  const finished = finishCommissionSword(crafts().bran.c);
  signCommission(0, '莱恩');
  const paid = deliverCommission();
  refresh();
  s = getWorldState();
  const v2 = verifyAll(s);
  record('old-save-unfixed-can-take-new-order', v.ok && v2.ok && finished.ok && paid.ok && s.gold === 95, {
    gold: s.gold,
    finished,
    paid,
    issues: [...v.issues, ...v2.issues],
  });

  persistRaw(store, oldSaveDrafted());
  refresh();
  s = getWorldState();
  v = verifyAll(s);
  const kept = s.forge.draftState?.phase === 'anvil' && Array.isArray(s.forge.draftSlots) && s.forge.draftSlots.length === 10;
  startCommission();
  finishCommissionSword(crafts().bran.c);
  refresh();
  s = getWorldState();
  record('old-save-draft-kept-through-commission', v.ok && kept && s.forge.draftState?.phase === 'anvil', {
    kept,
    draftAfter: s.forge.draftState,
    issues: v.issues,
  });
}

function runSplitStores() {
  bootFresh();
  mutateWorld((st) => {
    st.warehouseMaterials.iron = 3;
    st.warehouseMaterials.steel = 0;
    // bag already has iron 5 + steel 2
  });
  refresh();
  const before = snapshotEconomy(getWorldState());
  const made = commitStock('split-1', 'patrol');
  refresh();
  const s = getWorldState();
  const v = verifyAll(s);
  const ironUsed = (before.mats.iron.warehouse + before.mats.iron.bag) - (s.warehouseMaterials.iron + 0);
  // Recheck bag+warehouse totals dropped by recipe 8 iron / 2 steel.
  const ironNow = s.materials.iron;
  const steelNow = s.materials.steel;
  const ironBefore = before.mats.iron.view;
  const steelBefore = before.mats.steel.view;
  record('split-store-deduction', v.ok && made.ok && ironNow === ironBefore - 8 && steelNow === steelBefore - 2, {
    made,
    ironBefore,
    ironNow,
    steelBefore,
    steelNow,
    warehouse: s.warehouseMaterials,
    bag: s.bag.slots.filter(Boolean),
    issues: v.issues,
    ironUsed,
  });

  const totBefore = s.materials.iron + s.materials.steel;
  mutateWorld((st) => { depositBagMaterialsToWarehouseMut(st); });
  refresh();
  const after = getWorldState();
  record('split-store-deposit-conserves', verifyAll(after).ok && after.materials.iron + after.materials.steel === totBefore, {
    totBefore,
    totAfter: after.materials.iron + after.materials.steel,
    warehouse: after.warehouseMaterials,
  });
}

function runPartialWrite() {
  const store = bootFresh();
  giveStock();
  const made = commitStock('partial-1', 'stock');
  refresh();
  const orig = store.setItem.bind(store);
  let n = 0;
  store.setItem = (k, v) => {
    n += 1;
    if (n === 2) {
      const err = new Error('quota');
      err.name = 'QuotaExceededError';
      throw err;
    }
    return orig(k, v);
  };
  const consign = applyItemDestination(made.itemId, 'consign:guild');
  const disk = JSON.parse(readRaw(store));
  const diskCheck = verifyAll(disk);
  refresh();
  const again = applyItemDestination(made.itemId, 'consign:guild');
  const after = getWorldState();
  const torn = disk.gold > 80 && disk.items[made.itemId].owner === 'warehouse';
  record('partial-write-consign-cash-without-owner', !torn && diskCheck.ok && after.items[made.itemId].owner === 'consigned:guild', {
    reason: torn ? 'consign_paid_owner_not_locked' : null,
    consign,
    diskGold: disk.gold,
    diskOwner: disk.items[made.itemId].owner,
    diskIssues: diskCheck.issues.slice(0, 6),
    reloadOwner: after.items[made.itemId].owner,
    reloadGold: after.gold,
    retry: again,
    trace: ['commit stock sword', 'consign:guild', 'fail second setItem after recordCash', 'reload', 'retry consign'],
  });

  const store2 = bootFresh();
  startCommission();
  finishCommissionSword(crafts().bran.c);
  signCommission(0, '莱恩');
  refresh();
  const orig2 = store2.setItem.bind(store2);
  let n2 = 0;
  store2.setItem = (k, v) => {
    n2 += 1;
    if (n2 === 2) {
      const err = new Error('quota');
      err.name = 'QuotaExceededError';
      throw err;
    }
    return orig2(k, v);
  };
  const pay = deliverCommission();
  const disk2 = JSON.parse(readRaw(store2));
  const id = disk2.bran.commission.itemId;
  const disk2Check = verifyAll(disk2);
  refresh();
  const retry = deliverCommission();
  record('partial-write-commission-cash-without-receipt', disk2Check.ok && getWorldState().receipts.length === 1, {
    reason: disk2Check.ok ? null : disk2Check.issues[0]?.code,
    pay,
    diskGold: disk2.gold,
    diskOwner: disk2.items[id]?.owner,
    diskReceipts: disk2.receipts.length,
    diskIssues: disk2Check.issues.slice(0, 6),
    retry,
    afterRetryReceipts: getWorldState().receipts.length,
    trace: ['finish commission sword', 'sign', 'deliverCommission', 'fail owner/receipt write', 'reload'],
  });

  const store3 = bootFresh();
  const snap = JSON.stringify(getWorldState());
  store3.setItem(STORAGE_KEY, snap.slice(0, 40));
  refresh();
  const noticeBlocked = getWorldState().gold === 80;
  record('partial-json-load-keeps-raw', noticeBlocked && readRaw(store3) === snap.slice(0, 40), {
    raw: readRaw(store3),
    gold: getWorldState().gold,
  });
}

function runFailingControls() {
  bootFresh();
  giveStock();
  const made = commitStock('ctrl-1', 'stock');
  refresh();

  // Copied references: bag holds the same itemId while the registry still owns it.
  mutateWorld((st) => {
    st.bag.slots[3] = { uid: made.itemId, type: 'sword', itemId: made.itemId, name: '复制剑', count: 1, maxStack: 1 };
  });
  const copied = getWorldState();
  const keyOnly = objectKeyUniqOnly(copied);
  const real = verifyAll(copied);
  record('control-copied-references-detected', keyOnly.ok && !real.ok && real.issues.some((i) => i.code === 'copied_item_in_bag'), {
    objectKeyUniqWouldPass: keyOnly.ok,
    issues: real.issues.filter((i) => i.code.includes('copied') || i.code.includes('claim')),
  });

  bootFresh();
  giveStock();
  const before = snapshotEconomy(getWorldState());
  const forged = commitStock('ctrl-2', 'patrol');
  mutateWorld((st) => {
    // Missed deduction: put the consumed metal back while keeping the new sword.
    st.warehouseMaterials.iron = before.mats.iron.warehouse;
    st.warehouseMaterials.steel = before.mats.steel.warehouse;
    for (let i = 0; i < st.bag.slots.length; i++) {
      const sl = st.bag.slots[i];
      if (sl?.type === 'mat' && sl.matId === 'iron') sl.count = 5;
      if (sl?.type === 'mat' && sl.matId === 'steel') sl.count = 2;
    }
  });
  const missed = getWorldState();
  const missedCheck = verifyAll(missed);
  const afterSnap = snapshotEconomy(missed);
  const delta = verifyConservation(before, afterSnap, { iron: -8, steel: -2 });
  record('control-missed-deduction-detected', Boolean(forged.ok) && delta.length > 0 && missedCheck.objectKeyUniq.ok, {
    conservationIssues: delta,
    viewStillBalanced: missedCheck.issues.filter((i) => i.code.startsWith('material')).length === 0,
    objectKeyUniqWouldPass: missedCheck.objectKeyUniq.ok,
    note: 'Single-state view sync cannot see a missed deduction if both containers were restored; before/after conservation can.',
  });

  bootFresh();
  const paid = recordCash(15, 'bran_commission', 'first', BRAN_FIRST_ORDER.orderId);
  mutateWorld((st) => {
    st.ledger.push({
      id: 'led-dup', seq: st.ledger.length, delta: 15, balance: st.gold + 15,
      kind: 'bran_commission', label: 'double', refId: BRAN_FIRST_ORDER.orderId,
    });
    st.gold += 15;
    st.receipts.push({
      receiptNo: 'BL-0001', orderId: BRAN_FIRST_ORDER.orderId, itemId: 'sw-shelf-plain',
      buyerId: 'bran', paidGold: 15, ledgerId: paid.id,
    });
    st.receipts.push({
      receiptNo: 'BL-0002', orderId: BRAN_FIRST_ORDER.orderId, itemId: 'sw-shelf-pref',
      buyerId: 'bran', paidGold: 15, ledgerId: 'led-dup',
    });
    st.items['sw-shelf-plain'].owner = 'sold:bran';
    st.items['sw-shelf-pref'].owner = 'sold:bran';
  });
  const doubled = verifyAll(getWorldState());
  record('control-double-payment-detected', !doubled.ok && doubled.issues.some((i) => i.code === 'ledger_dup_payment' || i.code === 'receipt_dup_order'), {
    issues: doubled.issues.slice(0, 10),
  });
}

function runWearerWarehouseBuyerCross() {
  bootFresh();
  giveStock();
  const wear = commitStock('x-wear', 'stock');
  applyItemDestination(wear.itemId, 'equip:smith');
  const sell = commitStock('x-sell', 'patrol');
  takeSlip('smallGuildBatch');
  deliverCounter(sell.itemId, 'smallGuildBatch');
  inspectPatrolRack();
  markEileenSeen();
  refresh();
  const s = getWorldState();
  const v = verifyAll(s);
  const wearer = s.items[s.smith.equippedWeaponId];
  const warehouseIds = Object.values(s.items).filter((it) => it.owner === 'warehouse').map((it) => it.itemId);
  const sold = s.items[sell.itemId];
  record('cross-ref-wearer-warehouse-buyer-receipt-tag', v.ok
    && wearer.owner === 'equipped:smith'
    && warehouseIds.includes('sw-starter-01')
    && sold.owner === 'sold:hark'
    && s.receipts.some((r) => r.itemId === sell.itemId && r.buyerId === 'hark')
    && s.cityLife.rackCheckedItemId === sell.itemId
    && s.cityLife.eileenSwordSeenItemId === sell.itemId, {
    wearer: wearer.itemId,
    warehouseIds,
    sold: sold.owner,
    issues: v.issues,
  });
}

export function runTargeted({ writeResults = false, quiet = false, seed = 104729 } = {}) {
  quietLog = quiet;
  setCraftSeed(seed);
  cases.length = 0;
  runCommissionPath();
  runCounterPath();
  runConsignAndPersonal();
  runClaimReturnSketch();
  runOldSaves();
  runSplitStores();
  runPartialWrite();
  runFailingControls();
  runWearerWarehouseBuyerCross();

  const failed = cases.filter((c) => !c.ok);
  const summary = {
    group: 'D',
    kind: 'targeted',
    baseline: '1e7dce17cdefd44d386be7da1016b1768c396344',
    seed,
    passed: cases.filter((c) => c.ok).length,
    failed: failed.length,
    cases: cases.map((c) => ({ name: c.name, ok: c.ok, reason: c.detail?.reason || null })),
    failures: failed.map((c) => ({
      name: c.name,
      reason: c.detail?.reason || c.detail?.diskIssues?.[0]?.code || null,
      trace: c.detail?.trace || null,
      diskGold: c.detail?.diskGold ?? null,
      diskOwner: c.detail?.diskOwner ?? null,
      retry: c.detail?.retry ?? c.detail?.again ?? null,
      issues: c.detail?.diskIssues || c.detail?.issues || c.detail?.conservationIssues || null,
    })),
  };
  if (writeResults) writeFileSync(join(resultsDir, 'targeted.json'), JSON.stringify(summary, null, 2));
  if (!quiet) console.log(`\n${summary.passed} passed, ${summary.failed} failed`);
  return summary;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const seedArg = process.argv.indexOf('--seed');
  const seed = seedArg >= 0 ? Number(process.argv[seedArg + 1]) >>> 0 : 104729;
  const summary = runTargeted({ writeResults: true, seed });
  if (summary.failed) process.exitCode = 1;
}
