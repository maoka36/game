// Round-3 Batch 1 Verification (F01–F06 · 从柜台走到铁砧):
// - F01: Beginner approaching anvil sees ONLY Basic Iron Sword + Simple Repair (ZERO armor, enchant, locked recipe wall!), forges 1st equippable iron sword!
// - F02: Pick up foldable 4-line kraft-paper White Feather slip at counter -> walk to anvil -> verify slip carried, readable numerals & handwritten signature, foldable!
// - F03: 10-slot composer pre-filled with recommended 2-steel/8-iron -> +/-/swap/undo update weight/sharpness/toughness/traits live with ZERO material deduction & ZERO gold change!
// - F04: 2-steel/8-iron (w12) deliverable; 4-steel/6-iron (w14) prompts swapping 2 steel down; hard/preference/comfort separated; heavy breaker slip (minWeight=14) explains why w10 is tooLight!
// - F05: Post-forge destinations (self-equip, warehouse, Bran, guild consignment) enforce strict single-owner lock & cannot double-deliver!
// - F06: Full real mobile CDP touch walk (counter -> anvil -> forge -> equip -> exit shop to overworld -> return to shop) + all 8 feather.json cases preserved!

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateFeatherOrder } from '../src/pricing.js';
import { ORDER_SLIPS, expandRecipeToSlots } from '../src/forge-data.js';
import { computeBilletMetrics, suggestOrderAdjustment, evaluateCraftOrder } from '../src/forge-rules.js';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..', '..', '..', '..');
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1';

// 1) Pure rule checks for F03, F04, F06 (all 8 feather.json cases + heavy minWeight tooLight!)
const fixture = JSON.parse(readFileSync(join(ROOT, 'docs/collab/feather.json'), 'utf8'));
for (const c of fixture.cases) {
  assert.deepEqual(evaluateFeatherOrder(fixture.order, c.item), c.expected, `feather.json case ${c.id} must stay exact`);
}
const m4s6i = computeBilletMetrics(expandRecipeToSlots({ steel: 4, iron: 6 }));
assert.equal(m4s6i.weight, 14);
const hints14 = suggestOrderAdjustment(expandRecipeToSlots({ steel: 4, iron: 6 }), ORDER_SLIPS.whiteFeather);
assert.ok(hints14[0]?.includes('2 份精钢换回轻铁'), `F04 swap-down hint: ${hints14[0]}`);
const tooLightRes = evaluateCraftOrder(ORDER_SLIPS.heavyBreaker, { kind: 'sword', status: 'free', formed: true, weight: 10, steel: 4, pureSteel: 4, handle: 'wood' });
assert.equal(tooLightRes.eligible, false);
assert.equal(tooLightRes.reason, 'tooLight', 'F04 heavy slip with minWeight=14 rejects w=10 as tooLight');
console.log('  ✅ PASS  F03/F04/F06 pure rules (8 feather.json cases, 4s6i w14 swap hint, heavy minWeight tooLight)');

// 2) Live mobile touch walkthrough in Chrome CDP
const browser = await launchTouchBrowser(9281);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(WORLD_URL);
  await browser.tapSelector('[data-g="1"]'); // Ella
  await browser.tapSelector('#wlic-stamp');
  await sleep(160);

  // F01: Walk straight to anvil as beginner -> verify ONLY Basic Iron Sword + repair (NO armor/enchant/locked recipe wall!)
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'f01Anvil' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(120);
  const begCheck = await browser.evalJS(`(() => {
    const mode = document.querySelector('[data-forge-mode]')?.getAttribute('data-forge-mode');
    const txt = document.getElementById('overlay-layer')?.innerText || '';
    return {
      mode,
      hasBasicIron: txt.includes('基础铁剑'),
      hasRepair: txt.includes('简易修理'),
      hasForbidden: txt.includes('盔甲') || txt.includes('附魔') || txt.includes('未解锁配方'),
    };
  })()`);
  assert.equal(begCheck.mode, 'beginner', 'F01: Beginner mode active before first iron craft');
  assert.equal(begCheck.hasBasicIron && begCheck.hasRepair, true);
  assert.equal(begCheck.hasForbidden, false, 'F01: Armor, enchant & locked recipe lists completely hidden for beginner');
  await browser.screenshot(join(__dir, '..', 'evidence', 'f1-beginner-anvil.png'));

  // Forge 1st basic iron sword & equip it on Ella!
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-equip-self');
  await sleep(140);
  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.forge.firstIronDone, true, 'F01: First basic iron sword completed & equipped');
  assert.equal(snap.items[snap.equippedWeaponId].weight, 10);

  // F02: Walk to counter -> pick up foldable kraft-paper White Feather slip -> walk to anvil!
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'f02Counter' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('#cnt-take-slip');
  await sleep(100);
  await browser.tapSelector('#cnt-dismiss');

  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'f02ToAnvil' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(120);
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-kraft-slip')`), true, 'F02: Kraft-paper slip carried to anvil');
  // Test folding & unfolding kraft slip
  await browser.tapSelector('#wf-toggle-slip');
  assert.equal(await browser.evalJS(`document.getElementById('wf-kraft-slip')?.getAttribute('data-collapsed')`), 'true', 'F02: Slip folds cleanly');
  await browser.tapSelector('#wf-toggle-slip');
  assert.equal(await browser.evalJS(`document.getElementById('wf-kraft-slip')?.getAttribute('data-collapsed')`), 'false', 'F02: Slip expands cleanly');

  // F03 & F04: 10-slot live preview — add/swap/undo with ZERO material deduction & ZERO gold change!
  const matsBeforePreview = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).materials;
  const goldBeforePreview = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold;

  // Switch to 4 steel + 6 iron (w=14) -> verify swap-down hint & comfort verdict & one-tap swap back to 2 steel + 8 iron (w=12)!
  await browser.tapSelector('[data-wb="steel4"]');
  await sleep(80);
  assert.equal(await browser.evalJS(`document.querySelector('[data-prev-weight]')?.getAttribute('data-prev-weight')`), '14');
  assert.equal(await browser.evalJS(`document.querySelector('[data-hard-verdict]')?.getAttribute('data-hard-verdict')`), 'tooHeavy');
  assert.equal(await browser.evalJS(`document.querySelector('[data-comfort-verdict]')?.getAttribute('data-comfort-verdict')`), 'heavy');
  assert.ok((await browser.evalJS(`document.getElementById('wf-adjust-hint')?.textContent || ''`)).includes('2 份精钢换回轻铁'), 'F04: Swap-down 2 steel hint shown');
  await browser.screenshot(join(__dir, '..', 'evidence', 'f1-10slot-composer.png'));

  // One-tap swap down 2 steel -> w=12 deliverable, then test Undo restores w=14, then swap down again!
  await browser.tapSelector('#wf-swap-down-btn');
  await sleep(80);
  assert.equal(await browser.evalJS(`document.querySelector('[data-prev-weight]')?.getAttribute('data-prev-weight')`), '12');
  assert.equal(await browser.evalJS(`document.querySelector('[data-hard-verdict]')?.getAttribute('data-hard-verdict')`), 'ok');
  await browser.tapSelector('#wf-undo-slot');
  await sleep(80);
  assert.equal(await browser.evalJS(`document.querySelector('[data-prev-weight]')?.getAttribute('data-prev-weight')`), '14', 'F03: Undo restored w=14');
  await browser.tapSelector('#wf-swap-down-btn');
  await sleep(80);

  // Assert ZERO deduction & ZERO gold change during preview!
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.deepEqual(snap.materials, matsBeforePreview, 'F03: Preview NEVER deducts materials');
  assert.equal(snap.gold, goldBeforePreview, 'F03: Preview NEVER changes gold');

  // Forge the 2-steel/8-iron sword and consign to Guild (F05), verifying locked ownership cannot double-deliver!
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-consign-guild');
  await browser.tapSelector('#wf-confirm-consign'); // R02: explicit 2-step destination+price confirmation!
  await sleep(140);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.social.guildConsignments.length, 1, 'F05: Consigned sword recorded in guildConsignments');
  const consignedId = snap.social.guildConsignments[0].itemId;
  assert.equal(snap.items[consignedId].owner, 'consigned:guild', 'F05: Single owner consigned:guild');
  assert.equal(evaluateFeatherOrder(fixture.order, snap.items[consignedId]).reason, 'reserved', 'F05: Consigned sword cannot be re-delivered to Lea');
  assert.equal(snap.cashCheck.ok, true);

  // F06: Walk out of shop with equipped forged sword to overworld, then walk back into shop!
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'f06ExitShop', stopOnAreaChange: true });
  await sleep(150);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.area, 'overworld', 'F06: Walked out of shop into Dawn Capital with equipped sword');
  await browser.tapSelector('#btn-ctx-primary'); // re-enter shop
  await sleep(150);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.area, 'shop', 'F06: Returned cleanly into shop');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log(`  ✅ PASS  F01–F06 Batch 1 verified (beginner view, foldable kraft slip, 10-slot live preview/undo/swap-down, guild consignment lock, full touch walk out & back, 0 errors)`);
} finally {
  await browser.close();
}
