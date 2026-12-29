#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PLAYABLE_MATERIAL_IDS, ORDER_SLIPS, START_STOCK, START_GOLD,
  metricsFromCounts, evaluateCraftOrder, formedItem, consignPrice,
} from './lib/engine.mjs';
import { REPO } from './lib/paths.mjs';

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

const node = process.version;
const eco = spawnSync(process.execPath, ['capital/tests/order-economy.mjs'], {
  cwd: REPO, encoding: 'utf8',
});
if (eco.status !== 0) fail(`order-economy failed: ${eco.stderr || eco.stdout}`);
const got = JSON.parse(eco.stdout);
const ref = JSON.parse(readFileSync(join(REPO, 'docs/collab/p01/reference/order-economy.json'), 'utf8'));
if (JSON.stringify(got) !== JSON.stringify(ref)) fail('order-economy JSON differs from reference');

if (PLAYABLE_MATERIAL_IDS.length !== 9) fail('need 9 playable materials');
if (got.checked !== 43758) fail('need 43758');
if (START_STOCK.iron !== 18 || START_STOCK.steel !== 4) fail('start stock');
if (START_GOLD !== 80) fail('start gold');

const patrol = ORDER_SLIPS.smallGuildBatch;
const std = metricsFromCounts({ iron: 8, steel: 2 });
const wood = evaluateCraftOrder(patrol, formedItem(std, { handle: 'wood' }));
const leather = evaluateCraftOrder(patrol, formedItem(std, { handle: 'leather' }));
if (wood.total !== 108 || leather.total !== 98) fail(`patrol quote ${wood.total}/${leather.total}`);

const dep = ORDER_SLIPS.smallGuildDeposit;
if (dep.depositGold !== 35) fail('deposit 35');
const depTip = evaluateCraftOrder(dep, formedItem(std, { handle: 'leather' }));
if (depTip.total !== 144) fail(`followup total ${depTip.total}`);
if (depTip.total - dep.depositGold !== 109) fail('remainder 109');

const four = metricsFromCounts({ iron: 6, steel: 4 });
const consign4 = consignPrice(four.materialCost, 0);
if (four.materialCost !== 108 || consign4 !== 124) fail(`4-steel consign ${consign4}`);

const out = {
  passed: true,
  node,
  baselineSha: '0fd0a2a',
  runtimeSha: '9ab0700',
  materials: PLAYABLE_MATERIAL_IDS.length,
  checked: got.checked,
  start: { gold: START_GOLD, iron: 18, steel: 4 },
  patrol: { leather: 98, wood: 108 },
  deposit: 35,
  followup: { total: 144, remainder: 109 },
  consign4steelGrade0: 124,
  orderEconomyMatch: true,
};
console.log(JSON.stringify(out, null, 2));
