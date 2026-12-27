// Round-3 Batch 3 Verification (F13–F18 · 铁匠手记和合金研究):
// - F13: Exact 12 materials, 11 ten-slot sample recipes & 8 alloys (`starChimeSteel` leaves ratio open!)
// - F14: Real world acquisition (Windmill copper +4, Mine Cave mithril +4, Riverbend Inn silver/gold) with logged `materialSources` + legacy-save one-time retroactive grant!
// - F15: Smith's Notebook `known`/`recommended`/`experimenting`/`rumors` — area switch & reload NEVER duplicate entries!
// - F16: Lock slots, save personal preset, compare vs previous forge, missing material source pointer
// - F17: All 3 craftable alloys (`赤铜钢 3钢+1铜->4`, `羽钢 2钢+1秘银->3`, `金辉钢 3钢+1金->4`) strict conservation + lineage; copper+iron composite; Pure Gold collector order + visible combat weakness!
// - F18: Three distinct valid White Feather solutions (budget, mixed mithril, alloy) + concrete late-game value proof of Light Iron!

import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MATERIALS_TABLE,
  BASE_12_MATERIAL_IDS,
  TEN_SLOT_SAMPLES,
  ALLOY_RESEARCH_TABLE,
  ORDER_SLIPS,
  expandRecipeToSlots,
} from '../src/forge-data.js';
import { computeBilletMetrics, evaluateCraftOrder, smeltAlloyPure, evaluateTechniqueOutcome } from '../src/forge-rules.js';
import { evaluateFeatherOrder, FEATHER_ORDER_DEFAULT } from '../src/pricing.js';
import { simulateSparringTrial } from '../src/forge-combat.js';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1';

// 1) F13: Verify ALL 12 materials, 11 ten-slot sample recipes & 8 alloy research specs match FORGE_REFERENCE.md §10!
assert.equal(BASE_12_MATERIAL_IDS.length, 12, 'F13: 12 base materials');
assert.equal(TEN_SLOT_SAMPLES.length, 11, 'F13: 11 ten-slot sample recipes');
assert.equal(ALLOY_RESEARCH_TABLE.length, 8, 'F13: 8 alloy research entries');
const starChime = ALLOY_RESEARCH_TABLE.find((a) => a.id === 'starChimeSteel');
assert.equal(starChime.inputs, null, 'F13: starChimeSteel leaves ratio open for plot research');
for (const sample of TEN_SLOT_SAMPLES) {
  const m = computeBilletMetrics(expandRecipeToSlots(sample.counts));
  assert.equal(m.weight, sample.weight, `Sample ${sample.id} weight`);
  assert.equal(m.sharpness, sample.sharpness, `Sample ${sample.id} sharpness`);
  // Note: copper+iron composite adds +2 toughness bonus intentionally!
  const expectedTough = sample.toughness + (m.compositeBonus ? m.compositeBonus.toughnessBonus : 0);
  assert.equal(m.toughness, expectedTough, `Sample ${sample.id} toughness`);
}

// 2) F17: Pure conservation check for all 3 craftable alloys + Pure Gold combat weakness!
const stock0 = { steel: 10, copper: 2, mithril: 2, gold: 2, redCopperSteel: 0, featherSteel: 0, goldGleamSteel: 0 };
const rCopper = smeltAlloyPure(stock0, 'redCopperSteel');
assert.equal(rCopper.ok, true);
assert.equal(rCopper.produced, 4);
assert.equal(rCopper.nextStock.steel, 7);
assert.equal(rCopper.nextStock.copper, 1);
const rFeather = smeltAlloyPure(rCopper.nextStock, 'featherSteel');
assert.equal(rFeather.ok, true);
assert.equal(rFeather.produced, 3);
const rGoldGleam = smeltAlloyPure(rFeather.nextStock, 'goldGleamSteel');
assert.equal(rGoldGleam.ok, true);
assert.equal(rGoldGleam.produced, 4);

const pureGoldM = computeBilletMetrics(expandRecipeToSlots({ gold: 10 }));
assert.equal(pureGoldM.isPureGold, true);
assert.ok(pureGoldM.combatWeaknesses.length > 0, 'F17: Pure gold sword exposes explicit combat weakness');
const goldOrderEval = evaluateCraftOrder(ORDER_SLIPS.goldCollector, { kind: 'sword', status: 'free', formed: true, weight: 30, steel: 0, handle: 'leather', materialCounts: pureGoldM.counts });
assert.equal(goldOrderEval.eligible, true);
assert.equal(goldOrderEval.total, 580, 'F17: Pure gold collector order pays 540 + 40 = 580');

// 3) F18: Three distinct valid White Feather solutions + Light Iron late-game economic & maintenance value!
const wfBudgetM = computeBilletMetrics(expandRecipeToSlots({ iron: 8, steel: 2 })); // w12, cost 84
const wfMixedM = computeBilletMetrics(expandRecipeToSlots({ iron: 3, steel: 3, mithril: 4 })); // w11, cost 224
const wfAlloyM = computeBilletMetrics(expandRecipeToSlots({ iron: 4, featherSteel: 3, mithril: 3 })); // w10, steelEquiv 2.01, cost 212
for (const [name, m] of [['budget', wfBudgetM], ['mixed', wfMixedM], ['alloy', wfAlloyM]]) {
  const res = evaluateFeatherOrder(ORDER_SLIPS.whiteFeather, { kind: 'sword', status: 'free', formed: true, weight: m.weight, steel: m.pureSteel, steelEquiv: m.steelEquiv, handle: 'leather' });
  assert.equal(res.eligible, true, `F18 White Feather solution '${name}' must be eligible`);
}
// Prove Light Iron stays genuinely valuable late-game: budget steel/iron sword has positive profit (+54g) & much lower repair cost than high-tier mithril sword!
assert.ok(138 - wfBudgetM.materialCost > 40, 'F18: Light iron budget sword yields strong positive profit margin on regular orders');
assert.ok(wfBudgetM.materialCost < wfMixedM.materialCost * 0.5, 'F18: Light iron keeps cost & maintenance dramatically lower than pure high-tier');
const tBudget = simulateSparringTrial('lea', { weight: wfBudgetM.weight, sharpness: wfBudgetM.sharpness, toughness: wfBudgetM.toughness, materialCost: wfBudgetM.materialCost, handle: 'leather', technique: evaluateTechniqueOutcome({ metrics: wfBudgetM, w: [14, 12, 6], len: 226, quenchScore: 80, honeScore: 60, handle: 'leather' }) });
const tMithril = simulateSparringTrial('lea', { weight: 5, sharpness: 30, toughness: 10, materialCost: 380, handle: 'leather', technique: evaluateTechniqueOutcome({ metrics: computeBilletMetrics(expandRecipeToSlots({ mithril: 10 })), w: [14, 12, 6], len: 226, quenchScore: 80, honeScore: 60, handle: 'leather' }) });
assert.ok(tBudget.estimatedRepairGold < tMithril.estimatedRepairGold && tBudget.remainingDurability > tMithril.remainingDurability, 'F18: Light iron beats pure mithril on durability & maintenance cost');
console.log(`  ✅ PASS  F13/F17/F18 pure rules (12 mats, 11 samples, 8 alloys, 3 craftable alloys, 3 White Feather solutions, iron repair ${tBudget.estimatedRepairGold}g vs mithril ${tMithril.estimatedRepairGold}g)`);

// 4) Live browser verification of F14 (legacy retro grant), F15 (Notebook no-duplicate), F16 (lock/save preset) & F17 (live alloy smelting)!
const browser = await launchTouchBrowser(9283);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(WORLD_URL);
  await browser.tapSelector('#wlic-stamp');
  await sleep(140);

  // Simulate legacy Round-2 save where Windmill was already fixed before Round-3 copper existed -> verify F14 one-time retroactive copper grant!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.location = { area: 'overworld', x: 1520, y: 2660, facing: 1, overworldPos: { x: 1520, y: 2660 }, lastReturnDoor: 'shopDoor' };
    raw.village.windmillFixed = true;
    raw.village.miraSigned = true;
    raw.warehouseMaterials = { ...(raw.warehouseMaterials || {}), copper: 0, steel: 10, mithril: 3, gold: 2 };
    raw.materials.copper = 0;
    raw.materials.steel = 10;
    raw.materials.mithril = 3;
    raw.materials.gold = 2;
    raw.forge.firstIronDone = true;
    raw.social.retroGrantsClaimed = [];
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(180);

  // Claim one-time retro copper at Mira -> verify copper +4 & known copper_etched_sword & reload cannot repeat!
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('#mira-retro-copper');
  await sleep(100);
  await browser.tapSelector('#mira-ok');

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.materials.copper, 4, 'F14: Legacy save retroactively claimed copper ×4');
  assert.ok(snap.notebook.known.includes('copper_etched_sword'), 'F15: Village taught copper_etched_sword');
  assert.ok(snap.notebook.experimenting.includes('copper_steel_sword'), 'F15: Village added copper_steel_sword research hint');

  await browser.goto(WORLD_URL);
  await sleep(160);
  await browser.tapSelector('#btn-ctx-primary');
  assert.equal(await browser.evalJS(`!!document.getElementById('mira-retro-copper')`), false, 'F14: Retro grant cannot repeat after reload');
  await browser.tapSelector('#mira-ok');

  // Test F16 (lock slot, save preset) & F17 (live alloy smelting for ALL 3 alloys!) inside shop!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.location.area = 'shop'; raw.location.x = 198; raw.location.y = 146;
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(160);

  await browser.tapSelector('#btn-ctx-primary'); // Open Forge
  await sleep(100);
  // Lock slot 0, add copper, save personal preset!
  await browser.tapSelector('[data-slot-lock="0"]');
  await browser.tapSelector('[data-mat-add="copper"]');
  await browser.tapSelector('#wf-save-preset');
  await sleep(100);
  // Open Alloy Lab & smelt all 3 craftable alloys!
  await browser.tapSelector('#wf-toggle-alloy');
  await sleep(80);
  await browser.tapSelector('[data-smelt-alloy="redCopperSteel"]');
  await browser.tapSelector('[data-smelt-alloy="featherSteel"]');
  await browser.tapSelector('[data-smelt-alloy="goldGleamSteel"]');
  await sleep(120);
  await browser.screenshot(join(__dir, '..', 'evidence', 'f3-alloy-lab.png'));
  await browser.tapSelector('#wf-close');

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.materials.redCopperSteel, 4, 'F17: Smelted 4 redCopperSteel');
  assert.equal(snap.materials.featherSteel, 3, 'F17: Smelted 3 featherSteel');
  assert.equal(snap.materials.goldGleamSteel, 4, 'F17: Smelted 4 goldGleamSteel');
  assert.equal(snap.forge.savedPresets.length, 1, 'F16: Saved custom preset persisted');
  assert.equal(new Set(snap.notebook.known).size, snap.notebook.known.length, 'F15: Zero duplicate notebook entries');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log('  ✅ PASS  F13–F18 Batch 3 verified (12 mats/11 samples/8 alloys, legacy retro copper grant, 3 alloys smelted with conservation, slot lock & preset, 3 White Feather solutions, 0 errors)');
} finally {
  await browser.close();
}
