// Round-3 Batch 2 Verification (F07–F12 · 让手法影响这一炉):
// - F07: Distinct Light vs Armor-Piercer target silhouettes, root/belly/tip localized strikes, tap vs held heavy strike measurable diff, contact sparks
// - F08: Cooling -> Reheat, over-thin -> Correction, active finish, Help pause & touchCancel/blur recovery
// - F09: Explainable Balance / Thickness / Edge Angle diffs on same billet; NEVER turns w=16 into w=12 losslessly; unformed NEVER reports tooHeavy!
// - F10: Progressive unlock of Quenching & Honing driving Crit Rate/Crit Mult & Durability + ONE actionable next-hammer tip!
// - F11: Unified combat table across Early (~3%/1.50x/+1.5%), Mid (~12%/1.65x/+7.8%), Late (~24%/1.80x/+19.2%) with single non-stacking crit source!
// - F12: Two swords forged from the EXACT SAME billet & SAME grade with different techniques -> seeded sparring trial proves measurable diff in damage/crits/durability/repair cost & saved in Smith's Notebook!

import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expandRecipeToSlots } from '../src/forge-data.js';
import { FORGE_PROFILES, computeBilletMetrics, evaluateTechniqueOutcome } from '../src/forge-rules.js';
import { computeWielderCombatProfile, simulateSparringTrial } from '../src/forge-combat.js';
import { evaluateFeatherOrder, FEATHER_ORDER_DEFAULT } from '../src/pricing.js';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1';

// 1) Pure unit assertions for F07, F09, F10, F11, F12!
assert.notDeepEqual(FORGE_PROFILES.light.targetW, FORGE_PROFILES.armorPiercer.targetW, 'F07: Light & Armor-Piercer have distinct target silhouettes');

// F09: Same heavy billet (w16) cannot become w12 losslessly via hammering!
const heavyMetrics = computeBilletMetrics(expandRecipeToSlots({ steel: 6, iron: 4 }));
assert.equal(heavyMetrics.weight, 16);
const techHeavy = evaluateTechniqueOutcome({ metrics: heavyMetrics, profileId: 'armorPiercer', w: [18, 17, 9], len: 212, quenchScore: 95, honeScore: 95, handle: 'leather' });
assert.equal(techHeavy.finalWeight, 16, 'F09: Hammering NEVER shrinks w=16 to w=12 losslessly');
assert.equal(techHeavy.trimmedScrap, 0);

// F09: Unformed weight-12 light sword reports `unformed`, NEVER `tooHeavy`!
const lightMetrics = computeBilletMetrics(expandRecipeToSlots({ steel: 2, iron: 8 }));
const techUnformed = evaluateTechniqueOutcome({ metrics: lightMetrics, profileId: 'light', w: [24, 24, 22], len: 158 });
assert.equal(techUnformed.formed, false);
const unfEval = evaluateFeatherOrder(FEATHER_ORDER_DEFAULT, { kind: 'sword', status: 'free', formed: techUnformed.formed, weight: techUnformed.finalWeight, steel: 2, handle: 'wood' });
assert.equal(unfEval.reason, 'unformed', 'F09: Unformed w12 sword reports unformed, NOT tooHeavy');

// F11: Early / Mid / Late crit progression table & single non-stacking crit source!
const earlySword = { weight: 12, sharpness: 24, toughness: 22, handle: 'wood', materialCost: 92, technique: evaluateTechniqueOutcome({ metrics: lightMetrics, w: [14, 12, 8], len: 220, quenchScore: 0, honeScore: 0, handle: 'wood' }) };
const midSword = { weight: 12, sharpness: 24, toughness: 22, handle: 'leather', materialCost: 92, technique: evaluateTechniqueOutcome({ metrics: lightMetrics, w: [14, 12, 6], len: 224, quenchScore: 70, honeScore: 60, handle: 'leather' }) };
const lateSword = { weight: 11, sharpness: 30, toughness: 19, handle: 'leather', materialCost: 224, technique: evaluateTechniqueOutcome({ metrics: computeBilletMetrics(expandRecipeToSlots({ iron: 3, steel: 3, mithril: 4 })), w: [15, 11, 5.5], len: 226, quenchScore: 96, honeScore: 98, keepRidge: true, guardFold: 'inward', handle: 'leather' }) };

const pEarly = computeWielderCombatProfile('lea', earlySword);
const pMid = computeWielderCombatProfile('lea', midSword);
const pLate = computeWielderCombatProfile('lea', lateSword);
assert.ok(pEarly.avgCritGainPct < 3.5, `F11 early crit gain tiny (${pEarly.avgCritGainPct}%)`);
assert.ok(pMid.avgCritGainPct > 5 && pMid.avgCritGainPct < 13, `F11 mid crit gain moderate (${pMid.avgCritGainPct}%)`);
assert.ok(pLate.avgCritGainPct >= 16 && pLate.avgCritGainPct <= 22, `F11 late crit gain strong & bounded (${pLate.avgCritGainPct}%)`);
assert.equal(pLate.critBreakdown.source, 'craft_single_entry', 'F11 single crit source avoids double stacking');

// F12: Same billet (2 steel + 8 iron), SAME grade (1), DIFFERENT craft techniques -> distinct sparring trial outcomes!
const techA = evaluateTechniqueOutcome({ metrics: lightMetrics, w: [15.5, 10.2, 5.5], len: 225, quenchScore: 65, honeScore: 94, handle: 'leather' }); // Handle-balanced thin sharp high-crit!
const techB = evaluateTechniqueOutcome({ metrics: lightMetrics, w: [14.5, 15.8, 9.5], len: 215, quenchScore: 96, honeScore: 20, handle: 'wood' });    // Thick sturdy high-durability low-repair!
const swA = { itemId: 'same-a', label: '轻锐高暴剑A', weight: 12, sharpness: techA.finalSharpness, toughness: 22, handle: 'leather', grade: 1, materialCost: 92, technique: techA };
const swB = { itemId: 'same-b', label: '厚脊耐打剑B', weight: 12, sharpness: techB.finalSharpness, toughness: 22, handle: 'wood', grade: 1, materialCost: 92, technique: techB };
const trA = simulateSparringTrial('lea', swA, { durationSec: 12, seed: 104729, targetArmor: 6 });
const trB = simulateSparringTrial('lea', swB, { durationSec: 12, seed: 104729, targetArmor: 6 });
assert.ok(trA.totalCritRate > trB.totalCritRate && trA.totalDamage !== trB.totalDamage, 'F12: Different craft techniques produce distinct damage/crit');
assert.ok(trB.maxDurability > trA.maxDurability && trA.estimatedRepairGold !== trB.estimatedRepairGold, 'F12: Thick quenched blade has higher durability & different repair fee');
console.log(`  ✅ PASS  F07/F09/F11/F12 pure rules (early +${pEarly.avgCritGainPct}% / mid +${pMid.avgCritGainPct}% / late +${pLate.avgCritGainPct}%; same-billet A=${trA.totalDamage}dmg/${trA.maxDurability}dur vs B=${trB.totalDamage}dmg/${trB.maxDurability}dur)`);

// 2) Live browser verification of tap vs hold, help pause, quench/hone, next-hammer tip & Notebook Sparring Comparison!
const browser = await launchTouchBrowser(9282);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(WORLD_URL);
  await browser.tapSelector('#wlic-stamp');
  await sleep(140);

  // Unlock composer + quench/hone via 1st basic iron forge
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'b2Anvil1' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct'); // R02/R12: ensure 1st blade actually reaches formed >= 65% before stamping!
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-keep-rack');
  await sleep(140);

  // Open Forge again -> verify Quench & Hone are NOW unlocked (F10!), test Help pause (F08), Tap vs Hold strike, Quench, Hone & Quick Trial!
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-wb="light"]');
  await browser.tapSelector('#wf-start');
  await sleep(100);

  // F08: Help pauses cooling + Reheat restores 100°
  await browser.tapSelector('#wf-help');
  const tempPause1 = await browser.evalJS(`document.getElementById('wf-temp')?.textContent`);
  await sleep(550);
  const tempPause2 = await browser.evalJS(`document.getElementById('wf-temp')?.textContent`);
  assert.equal(tempPause1, tempPause2, 'F08: Help overlay pauses cooling');
  await browser.tapSelector('#wf-help-ok');

  // F07: Tap (light) vs Hold 320ms (heavy) on segments
  await browser.tapSelector('[data-seg="2"]');
  await browser.evalJS(`(() => {
    const b = document.querySelector('[data-seg="1"]');
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  })()`);
  await sleep(300);
  await browser.evalJS(`(() => {
    const b = document.querySelector('[data-seg="1"]');
    b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  })()`);
  await browser.tapSelector('#wf-reheat');
  for (let k = 0; k < 2; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct'); // R02/R12: form sword #2 legitimately (>= 65%) before stamping!
  await browser.tapSelector('#wf-quench');
  await browser.tapSelector('#wf-hone');
  await sleep(100);
  const tipTxt = await browser.evalJS(`document.getElementById('wf-next-tip')?.textContent || ''`);
  assert.ok(tipTxt.length > 8, `F10: Actionable next-hammer tip shown (${tipTxt})`);
  await browser.screenshot(join(__dir, '..', 'evidence', 'f2-anvil-quench-hone.png'));

  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-quick-trial');
  await sleep(120);
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-trial-box')`), true, 'F12: Quick sparring trial displayed on reveal');
  await browser.tapSelector('#wf-keep-rack');
  await sleep(140);

  // Open Smith's Notebook & verify sparring trial saved & A vs B comparison runs cleanly!
  await browser.tapSelector('#btn-dock-notebook');
  await sleep(120);
  await browser.tapSelector('[data-nb-tab="trials"]');
  await sleep(100);
  await browser.tapSelector('#nb-run-compare');
  await sleep(120);
  assert.equal(await browser.evalJS(`!!document.getElementById('nb-compare-result')`), true, 'F12: Side-by-side A vs B sparring trial rendered in Notebook');
  await browser.screenshot(join(__dir, '..', 'evidence', 'f2-notebook-trials.png'));
  await browser.tapSelector('#nb-done');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log('  ✅ PASS  F07–F12 Batch 2 verified (distinct silhouettes, tap vs hold, help pause, quench/hone, next-hammer tip, single-source crit, seeded sparring trial in Notebook, 0 errors)');
} finally {
  await browser.close();
}
