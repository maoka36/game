#!/usr/bin/env node
// Independent Group H repro: consign pays first, owner write can fail.
//   node docs/collab/p1/forge-audit/h/consign-partial-write.mjs
import * as C from '../../../gemini/world/src/craft-rules.js';
import { computeBilletMetrics } from '../../../gemini/world/src/forge-rules.js';
import { expandRecipeToSlots } from '../../../gemini/world/src/forge-data.js';
import { commitForgedSword, applyItemDestination } from '../../../gemini/world/src/forge-tx.js';
import { WORLD_STORAGE_KEY, getWorldState, loadWorldState, mutateWorld } from '../../../gemini/world/src/state.js';
import { syncMaterialsView } from '../../../gemini/world/src/inventory.js';

const values = new Map();
let writes = 0;
let failOn = 0;
globalThis.window = {
  localStorage: {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => {
      writes += 1;
      if (failOn && writes === failOn) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      values.set(k, String(v));
    },
    removeItem: (k) => values.delete(k),
  },
};

function aim(c) {
  const d = c.w.map((v, k) => v - C.FORM[c.form].T[k]);
  const k = d.indexOf(Math.max(...d));
  C.strike(c, 30, C.SEG_AT[k] * C.lengthOf(c), d[k] > 5);
}

function forgeIronSword() {
  const metrics = computeBilletMetrics(expandRecipeToSlots({ iron: 10, steel: 0 }));
  const c = C.newCraft({ metrics, profileId: 'light', seed: 7919, easy: false, handle: 'wood', luck: 0 });
  while (c.up.length) C.skim(c, 0);
  C.pour(c);
  for (let i = 0; i < 48 && C.fitOf(c) < 86; i++) {
    if (c.heat < 0.25) C.reheat(c);
    aim(c);
  }
  c.heat = Math.min(c.heat, 0.8);
  if (!C.quenchBlade(c)) throw new Error('unformed');
  const start = [...c.edge];
  for (let t = 0; t <= 1; t += 0.01) C.grindAt(c, t, start);
  C.startFit(c, metrics);
  for (const x of [0, 0, 0]) C.dropPart(c, x);
  return { c, metrics };
}

values.clear();
loadWorldState();
mutateWorld((s) => { s.warehouseMaterials.iron = 40; syncMaterialsView(s); });
const { c, metrics } = forgeIronSword();
const made = commitForgedSword({
  opId: 'h-consign-1', metrics, technique: C.shapeOf(c, metrics), profileId: 'light', handleChoice: 'wood',
});
const before = {
  gold: getWorldState().gold,
  owner: getWorldState().items[made.itemId].owner,
  consignments: getWorldState().social.guildConsignments.length,
  itemId: made.itemId,
};
writes = 0;
failOn = 2;
const consign = applyItemDestination(made.itemId, 'consign:guild');
failOn = 0;
const disk = JSON.parse(values.get(WORLD_STORAGE_KEY));
loadWorldState();
const retry = applyItemDestination(made.itemId, 'consign:guild');
const out = {
  input: { failOnNthSetItemAfterConsignStarts: 2, destination: 'consign:guild', before },
  consign,
  disk: {
    gold: disk.gold,
    owner: disk.items[made.itemId].owner,
    consignments: disk.social.guildConsignments.length,
    ledger: disk.ledger.map((e) => ({ kind: e.kind, delta: e.delta, refId: e.refId })),
  },
  reload: {
    gold: getWorldState().gold,
    owner: getWorldState().items[made.itemId].owner,
    consignments: getWorldState().social.guildConsignments.length,
  },
  retry,
};
console.log(JSON.stringify(out, null, 2));
const torn = out.disk.gold > before.gold && out.disk.owner === 'warehouse';
process.exit(torn ? 0 : 1);
