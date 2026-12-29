#!/usr/bin/env node
// Replay the two torn-write traces. Exit 1 if either tear is still present.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bootFresh,
  refresh,
  readRaw,
  crafts,
  setCraftSeed,
  giveStock,
  commitStock,
  applyItemDestination,
  startCommission,
  finishCommissionSword,
  signCommission,
  deliverCommission,
  getWorldState,
} from './harness.mjs';
import { verifyAll } from './ownership.mjs';

function failSecondWrite(store) {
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
}

export function replayConsignTear() {
  const store = bootFresh();
  giveStock();
  const made = commitStock('replay-consign', 'stock');
  refresh();
  failSecondWrite(store);
  const consign = applyItemDestination(made.itemId, 'consign:guild');
  const disk = JSON.parse(readRaw(store));
  const diskCheck = verifyAll(disk);
  refresh();
  const retry = applyItemDestination(made.itemId, 'consign:guild');
  const after = getWorldState();
  const torn = disk.gold > 80 && disk.items[made.itemId].owner === 'warehouse';
  return {
    name: 'partial-write-consign-cash-without-owner',
    reproduced: torn,
    consignOk: consign?.ok === true,
    diskGold: disk.gold,
    diskOwner: disk.items[made.itemId].owner,
    diskIssues: diskCheck.issues.map((i) => i.code),
    reloadGold: after.gold,
    reloadOwner: after.items[made.itemId].owner,
    retry,
    trace: ['commit stock sword', 'consign:guild', 'fail second setItem after recordCash', 'reload', 'retry consign'],
  };
}

export function replayCommissionTear() {
  const store = bootFresh();
  startCommission();
  finishCommissionSword(crafts().bran.c);
  signCommission(0, '莱恩');
  refresh();
  failSecondWrite(store);
  const pay = deliverCommission();
  const disk = JSON.parse(readRaw(store));
  const id = disk.bran.commission.itemId;
  const diskCheck = verifyAll(disk);
  refresh();
  const retry = deliverCommission();
  return {
    name: 'partial-write-commission-cash-without-receipt',
    reproduced: disk.gold === 95 && disk.receipts.length === 0 && disk.items[id]?.owner === 'reserved',
    payOk: pay?.ok === true,
    diskGold: disk.gold,
    diskOwner: disk.items[id]?.owner,
    diskReceipts: disk.receipts.length,
    diskIssues: diskCheck.issues.map((i) => i.code),
    retryOk: retry?.ok === true,
    afterRetryGold: getWorldState().gold,
    afterRetryReceipts: getWorldState().receipts.length,
    trace: ['finish commission sword', 'sign', 'deliverCommission', 'fail owner/receipt write', 'reload'],
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const seedArg = process.argv.indexOf('--seed');
  const seed = seedArg >= 0 ? Number(process.argv[seedArg + 1]) >>> 0 : 104729;
  setCraftSeed(seed);
  const consign = replayConsignTear();
  const commission = replayCommissionTear();
  const out = {
    group: 'D',
    kind: 'torn-write-replay',
    seed,
    consign,
    commission,
    failed: Boolean(consign.reproduced || commission.reproduced),
  };
  const here = dirname(fileURLToPath(import.meta.url));
  mkdirSync(join(here, 'results'), { recursive: true });
  writeFileSync(join(here, 'results', `tears-${seed}.json`), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out));
  process.exit(out.failed ? 1 : 0);
}
