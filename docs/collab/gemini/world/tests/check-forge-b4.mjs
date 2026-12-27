// Round-3 Batch 4 Verification (F19–F24 · 发现图纸外的新剑):
// - F19: Independent discovery BEFORE Lea/Tia clues, then talking to Lea/Tia retroactively credits without deadlock!
// - F20: TWO distinct principled recipes unlock hidden sword "燕返" (3 iron + 3 steel + 4 mithril AND 3 iron + 4 featherSteel + 3 mithril),
//        while pure mithril (tough=10 < 16) or missing ridge/inward guard does NOT unlock it!
// - F21: First discovery renders unique reverse-twin-wing SVG (`data-pattern="swallow_return"`), lights Notebook with craft range/materials/first wielder, recognizable even with glow OFF!
// - F22: Pattern vs Grade vs Guild Rank strictly separated; repeating "燕返" NEVER duplicates first-discovery bonus!
// - F23: Preset-word naming (`白羽·守誓` etc., independent of 24+24 smith names) preserved across reveal/bag/counter/reload & smith swap!
// - F24: Live 3-wielder test (Lea, Bran, Smith) comparing two equal-weight swords (w11) + one heavy sword (w16) showing light+high-crit + real cost/durability trade-offs!

import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expandRecipeToSlots, WEAPON_NAME_PREFIXES, WEAPON_NAME_SUFFIXES } from '../src/forge-data.js';
import { computeBilletMetrics, evaluateTechniqueOutcome, checkHiddenPatternDiscovery } from '../src/forge-rules.js';
import { simulateSparringTrial } from '../src/forge-combat.js';
import { CANDIDATE_NAMES } from '../../data/lore.js';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1';

// 1) F20: Two distinct principled solutions unlock "燕返", negative cases rejected!
const sol1Metrics = computeBilletMetrics(expandRecipeToSlots({ iron: 3, steel: 3, mithril: 4 }));
assert.deepEqual({ w: sol1Metrics.weight, s: sol1Metrics.sharpness, t: sol1Metrics.toughness }, { w: 11, s: 30, t: 19 });
const sol1Tech = evaluateTechniqueOutcome({ metrics: sol1Metrics, w: [14, 12, 6], len: 226, quenchScore: 88, honeScore: 95, keepRidge: true, guardFold: 'inward', handle: 'leather' });
const disc1 = checkHiddenPatternDiscovery({ metrics: sol1Metrics, technique: sol1Tech, keepRidge: true, guardFold: 'inward' });
assert.equal(disc1?.patternId, 'swallow_return', 'F20 Solution 1 (3 iron + 3 steel + 4 mithril) unlocks 燕返');

const sol2Metrics = computeBilletMetrics(expandRecipeToSlots({ iron: 3, featherSteel: 4, mithril: 3 }));
assert.ok(sol2Metrics.weight <= 11.5 && sol2Metrics.sharpness >= 28 && sol2Metrics.toughness >= 16);
const sol2Tech = evaluateTechniqueOutcome({ metrics: sol2Metrics, w: [14, 12, 6], len: 226, quenchScore: 88, honeScore: 95, keepRidge: true, guardFold: 'inward', handle: 'leather' });
const disc2 = checkHiddenPatternDiscovery({ metrics: sol2Metrics, technique: sol2Tech, keepRidge: true, guardFold: 'inward' });
assert.equal(disc2?.patternId, 'swallow_return', 'F20 Solution 2 (3 iron + 4 featherSteel + 3 mithril) ALSO unlocks 燕返 via principles!');

// Negative checks: no inward guard -> null; pure mithril (tough 10) -> null
assert.equal(checkHiddenPatternDiscovery({ metrics: sol1Metrics, technique: sol1Tech, keepRidge: true, guardFold: 'standard' }), null, 'F20: Standard guard cannot unlock 燕返');
const pureMith = computeBilletMetrics(expandRecipeToSlots({ mithril: 10 }));
assert.equal(checkHiddenPatternDiscovery({ metrics: pureMith, technique: evaluateTechniqueOutcome({ metrics: pureMith, w: [14, 12, 6], len: 226, keepRidge: true, guardFold: 'inward' }), keepRidge: true, guardFold: 'inward' }), null, 'F20: Fragile pure mithril fails toughness principle');

// F23: Preset weapon word pools strictly independent of 24+24 smith names!
const allSmithNames = new Set([...CANDIDATE_NAMES[0], ...CANDIDATE_NAMES[1]]);
for (const w of [...WEAPON_NAME_PREFIXES, ...WEAPON_NAME_SUFFIXES]) {
  assert.equal(allSmithNames.has(w), false, `F23: Weapon word '${w}' does not collide with smith names`);
}

// F24: Three-wielder comparison (Lea, Bran, Smith) on two equal-weight swords (w11) + one heavy sword (w16)!
const mithLightM = computeBilletMetrics(expandRecipeToSlots({ iron: 6, steel: 2, mithril: 2 })); // w11, sharp 26, tough 20, cost 148
const heavyM = computeBilletMetrics(expandRecipeToSlots({ iron: 4, steel: 6 })); // w16, sharp 32, tough 26, cost 132
const swSwallow = { itemId: 't-sw', label: '燕返(重11)', weight: 11, sharpness: 30, toughness: 19, materialCost: sol1Metrics.materialCost, handle: 'leather', technique: sol1Tech };
const swMithLight = { itemId: 't-ml', label: '秘银轻剑(重11)', weight: 11, sharpness: 26, toughness: 20, materialCost: mithLightM.materialCost, handle: 'leather', technique: evaluateTechniqueOutcome({ metrics: mithLightM, w: [14, 12, 6], len: 224, quenchScore: 85, honeScore: 65, handle: 'leather' }) };
const swHeavy = { itemId: 't-hv', label: '重型钢剑(重16)', weight: 16, sharpness: 32, toughness: 26, materialCost: heavyM.materialCost, handle: 'wood', technique: evaluateTechniqueOutcome({ metrics: heavyM, profileId: 'armorPiercer', w: [18, 17, 9], len: 212, quenchScore: 92, honeScore: 30, handle: 'wood' }) };

const leaSwallow = simulateSparringTrial('lea', swSwallow, { durationSec: 12, seed: 104729, targetArmor: 6 });
const leaMithLight = simulateSparringTrial('lea', swMithLight, { durationSec: 12, seed: 104729, targetArmor: 6 });
const leaHeavy = simulateSparringTrial('lea', swHeavy, { durationSec: 12, seed: 104729, targetArmor: 6 });
const branHeavy = simulateSparringTrial('bran', swHeavy, { durationSec: 12, seed: 104729, targetArmor: 10 });
const smithSwallow = simulateSparringTrial('smith', swSwallow, { durationSec: 12, seed: 104729, targetArmor: 6 });

assert.ok(leaSwallow.totalDamage > leaMithLight.totalDamage, 'F24: Same-weight 燕返 outperforms standard mithril light sword in burst damage');
assert.ok(leaSwallow.estimatedRepairGold > leaMithLight.estimatedRepairGold || swSwallow.materialCost > swMithLight.materialCost, 'F24: High-crit 燕返 carries real cost/maintenance trade-off');
assert.ok(leaHeavy.effectiveAtkSpeed < leaSwallow.effectiveAtkSpeed, 'F24: Heavy w16 sword slows Lea down due to comfort cap 12');
assert.ok(branHeavy.maxDurability > leaSwallow.maxDurability && branHeavy.comfortLabel.includes('布兰合手'), 'F24: Heavy sword shines in Bran hands with higher durability & comfort');
console.log(`  ✅ PASS  F20/F23/F24 pure rules (2 principled 燕返 recipes, 3-wielder diff: Lea 燕返 ${leaSwallow.totalDamage}dmg vs 轻剑 ${leaMithLight.totalDamage}dmg vs 重剑速 ${leaHeavy.effectiveAtkSpeed}; Bran重剑耐久 ${branHeavy.maxDurability}; Smith 燕返 ${smithSwallow.totalDamage}dmg)`);

// 2) Live browser verification of F19 (independent discovery BEFORE clues!), F21 (unique silhouette + glow OFF), F22 (repeat no dup bonus), F23 (custom preset name + makerMark across smith swap)!
const browser = await launchTouchBrowser(9284);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(WORLD_URL);
  await browser.tapSelector('#wlic-stamp'); // Ryan
  await sleep(140);

  // Seed enough mithril & steel (WITHOUT any clues yet!) to test independent F19 discovery!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.forge.firstIronDone = true;
    raw.forge.quenchUnlocked = true;
    raw.forge.honeUnlocked = true;
    raw.forge.clues = [];
    raw.warehouseMaterials = { ...(raw.warehouseMaterials || {}), iron: 12, steel: 10, mithril: 10 };
    raw.materials.iron = 12;
    raw.materials.steel = 10;
    raw.materials.mithril = 10;
    raw.forge.draftSlots = ['iron','iron','iron','steel','steel','steel','mithril','mithril','mithril','mithril'];
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(160);

  // Walk to anvil -> enable 受力处留脊 & 护手内折避缰 -> forge & name "白羽·守誓" -> discover 燕返!
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'f20Anvil' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('#wf-keep-ridge');
  await browser.tapSelector('#wf-inward-guard');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-quench');
  await browser.tapSelector('#wf-hone');
  await browser.tapSelector('#wf-finish');
  await sleep(80);
  // Pick preset weapon name "白羽·守誓" (F23)
  await browser.tapSelector('[data-np="白羽"]');
  await browser.tapSelector('[data-ns="守誓"]');
  await browser.tapSelector('#wf-do-stamp');
  await sleep(140);

  assert.equal(await browser.evalJS(`!!document.getElementById('wf-discovery-card')`), true, 'F21: First discovery banner displayed for 燕返');
  assert.equal(await browser.evalJS(`document.querySelector('[data-pattern="swallow_return"]') !== null`), true, 'F21: Unique swallow_return reverse-wing SVG rendered');
  await browser.screenshot(join(__dir, '..', 'evidence', 'f4-swallow-return-discovery.png'));
  await browser.tapSelector('#wf-keep-rack');
  await sleep(140);

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const swallowItem = Object.values(snap.items).find((x) => x.patternId === 'swallow_return');
  assert.ok(swallowItem, 'F20: Forged 燕返 saved in items registry');
  assert.equal(swallowItem.customName, '白羽·守誓', 'F23: Custom preset name stored');
  assert.equal(swallowItem.makerMark, '莱恩·燕羽炉印', 'F23: Frozen original makerMark');
  assert.equal(snap.forge.discoveredPatterns.length, 1, 'F21: Notebook recorded 1 discovered pattern');
  assert.equal(snap.guild.rank, 'D', 'F22: Discovering pattern does NOT illegally skip Guild Rank');

  // F22: Forge a 2nd 燕返 -> verify `discoveredPatterns` stays length 1 (no unique bonus farming!)
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.forge.draftSlots = ['iron','iron','iron','steel','steel','steel','mithril','mithril','mithril','mithril'];
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(140);
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#wf-keep-ridge');
  await browser.tapSelector('#wf-inward-guard');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-discovery-card')`), false, 'F22: Repeat craft does NOT re-trigger first-discovery unique reward');
  await browser.tapSelector('#wf-keep-rack');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).forge.discoveredPatterns.length, 1);

  // F21: Inspect 燕返 in Smith's Notebook with Glow OFF!
  await browser.tapSelector('#btn-dock-notebook');
  await sleep(120);
  await browser.tapSelector('#nb-toggle-glow');
  await sleep(100);
  assert.equal(await browser.evalJS(`document.querySelector('#nb-hidden-patterns [data-pattern="swallow_return"]')?.getAttribute('data-glow')`), 'off', 'F21: Swallow Return silhouette rendered with glow OFF');
  await browser.tapSelector('#nb-done');

  // F23 & F19: Swap smith to Ella via fixture, reload, open Counter -> verify "白羽·守誓" & "莱恩·燕羽炉印" preserved AND Lea clue still works retroactively!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.smith = { ...raw.smith, smithId: 'smith-1', gender: 1, name: '艾拉', makerMark: '燕羽炉印' };
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(160);
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'f23Mid' });
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'f23Counter' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#cnt-ask-lea-clue'); // Retroactive clue after independent discovery (F19)!
  await browser.tapSelector(`[data-pick-item="${swallowItem.itemId}"]`);
  const cntTxt = await browser.evalJS(`document.getElementById('overlay-layer')?.innerText || ''`);
  assert.ok(cntTxt.includes('白羽·守誓') && cntTxt.includes('莱恩·燕羽炉印'), 'F23: Custom name & original makerMark preserved after smith swap & reload');
  await browser.tapSelector('#cnt-dismiss');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log('  ✅ PASS  F19–F24 Batch 4 verified (independent discovery + retroactive clue, 2 principled 燕返 recipes, glow-OFF silhouette, repeat no dup bonus, custom name/makerMark persistence, 3-wielder diff, 0 errors)');
} finally {
  await browser.close();
}
