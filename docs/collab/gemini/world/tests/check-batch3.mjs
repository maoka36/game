// Batch 3 Verification (W13–W18):
// - W13 & W17: Verify single `evaluateFeatherOrder(order, item)` matches ALL 8 cases in ../../feather.json
// - W14 & W15: Anvil forging inside shop, unformed light sword reports `unformed` (NOT tooHeavy!), 5-grade reel does NOT mutate real grade, 9 editable SVGs exported
// - W16: Immutable original makerMark preserved even if smith name changes in test fixture
// - W17 & W18: Cancel costs 0, rapid click pays once, deliver preferred forged sword -> Lea walks out with it; forge heavy w16 -> assign to Bran with exact handle & makerMark!

import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateFeatherOrder } from '../src/pricing.js';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..', '..', '..', '..');
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1';

// 1) W13 & W17: Pure unit check of single `evaluateFeatherOrder` against all 8 cases in feather.json + unformed case!
const fixture = JSON.parse(readFileSync(join(ROOT, 'docs/collab/feather.json'), 'utf8'));
for (const c of fixture.cases) {
  const actual = evaluateFeatherOrder(fixture.order, c.item);
  assert.deepEqual(actual, c.expected, `Case ${c.id} mismatch: ${JSON.stringify(actual)} vs ${JSON.stringify(c.expected)}`);
}
const unformedRes = evaluateFeatherOrder(fixture.order, { kind: 'sword', status: 'free', weight: 12, steel: 2, handle: 'leather', formed: false });
assert.equal(unformedRes.eligible, false);
assert.equal(unformedRes.reason, 'unformed', 'Unformed weight-12 sword MUST report unformed, NOT tooHeavy!');
assert.equal(unformedRes.total, 0);
console.log('  ✅ PASS  W13/W15/W17 pure evaluateFeatherOrder matches all 8 feather.json cases + unformed distinction');

// Verify all 9 SVG files exist on disk (W15)
const svgDir = join(ROOT, 'docs/collab/gemini/art/svg');
for (const f of ['feather-sword-g0-旧炉.svg', 'feather-sword-g1-初羽.svg', 'feather-sword-g2-归燕.svg', 'feather-sword-g3-长风.svg', 'feather-sword-g4-朝钟.svg', 'lea-bust.svg', 'steel-helmet.svg', 'smith-ryan.svg', 'smith-ella.svg']) {
  assert.equal(existsSync(join(svgDir, f)), true, `Missing editable SVG: ${f}`);
}

// 2) Live browser verification of W14–W18
const browser = await launchTouchBrowser(9263);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(WORLD_URL);

  // Stamp as male 莱恩
  await browser.tapSelector('#wlic-stamp');
  await sleep(160);

  // Walk to anvil inside shop (198, 128)
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'shopAnvil' });
  const preAnvil = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(120);

  // W15 & R02/R21: 0-hit unformed blank MUST be blocked from stamping at anvil (no unformed counter item created!)
  // (Pure `evaluateFeatherOrder` unit test above already verifies `formed:false` -> `reason:'unformed'` vs `tooHeavy`!)
  await browser.tapSelector('#wf-start');
  await sleep(80);
  await browser.screenshot(join(__dir, '..', 'evidence', 'b3-forge-anvil.png'));
  await browser.tapSelector('#wf-finish');
  assert.equal(await browser.evalJS(`document.getElementById('wf-do-stamp')?.disabled === true`), true, 'R02: Unformed 0-hit blank cannot be stamped into a sellable sword');
  await browser.tapSelector('#wf-back-anvil');
  await browser.tapSelector('#wf-anvil-abandon');
  await sleep(100);

  // W14/W16: Forge a formed wood-handle 2-steel 8-iron light sword as 莱恩, verify 5-grade showcase reel does NOT mutate real grade,
  // then swap smith to 艾拉 via storage fixture (no player swap menu) and deliver!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.forge.firstIronDone = true;
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(160);
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'shopAnvilFormed' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-wb="light"]');
  await browser.tapSelector('[data-wh="wood"]');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-reheat');
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  // Test 5-grade showcase reel click (grade 4) -> MUST NOT mutate real item's grade!
  const realGradeBeforeReel = await browser.evalJS(`Object.values(window.__WORLD_TEST__.getSnapshot().items).find(x => x.itemId.startsWith('sw-forged-'))?.grade`);
  await browser.tapSelector('[data-reel-g="4"]');
  await browser.tapSelector('#wf-keep-rack');
  await sleep(140);

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.ok(Math.hypot(snap.x - preAnvil.x, snap.y - preAnvil.y) < 3, 'Exiting forge keeps player beside anvil');
  const ryanForgedLight = Object.values(snap.items).find((x) => x.itemId.startsWith('sw-forged-') && x.formed === true);
  assert.ok(ryanForgedLight && ryanForgedLight.weight === 12 && ryanForgedLight.steel === 2, 'Hand-forged formed light sword created');
  assert.equal(ryanForgedLight.grade, realGradeBeforeReel, 'Showcase reel MUST NOT mutate real item grade');
  assert.equal(ryanForgedLight.makerMark, '莱恩·燕羽炉印', 'Original makerMark frozen at forge time');

  // Fixture-only smith change (莱恩 -> 艾拉) + legitimate warehouse steel prep (for W18 6-steel heavy sword per R02/R21!)
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.smith = { ...raw.smith, smithId: 'smith-1', gender: 1, name: '艾拉', makerMark: '燕羽炉印' };
    raw.warehouseMaterials = { ...(raw.warehouseMaterials || {}), iron: Math.max(10, raw.warehouseMaterials?.iron || 0), steel: Math.max(8, raw.warehouseMaterials?.steel || 0) };
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(180);

  // Walk to counter (314, 158) -> test cancel preserves stock & gold, then deliver Ryan's hand-forged wood light sword (126 gold) as Ella with rapid double-tap -> pays ONCE and keeps 莱恩·燕羽炉印!
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'shopCounter' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector(`[data-pick-item="${ryanForgedLight.itemId}"]`);
  await browser.tapSelector('#cnt-open-confirm');
  await browser.tapSelector('#cnt-cancel-confirm');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold, 80, 'Cancel pays 0');

  await browser.tapSelector('#cnt-open-confirm');
  await browser.evalJS(`(() => { const b = document.getElementById('cnt-do-deliver'); b.click(); b.click(); })()`);
  await sleep(180);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, 206, 'Delivering hand-forged wood light sword adds 126 ONCE (80 -> 206)');
  assert.equal(snap.items[ryanForgedLight.itemId].owner, 'sold:lea', 'Ownership transferred strictly to sold:lea');
  assert.equal(snap.items[ryanForgedLight.itemId].makerMark, '莱恩·燕羽炉印', 'W16: MakerMark stays 莱恩·燕羽炉印 when sold by 艾拉');
  assert.equal(snap.receipts[0].makerMark, '莱恩·燕羽炉印', 'W16: Receipt keeps original makerMark');
  assert.equal(snap.lea.state, 'walkingToBridge', 'Lea begins walking to West Bridge with exact sword');
  assert.equal(snap.receipts.length, 1);
  assert.equal(snap.cashCheck.ok, true);
  await browser.tapSelector('#cnt-dismiss');

  // Reload check: gold stays 206, no duplicate payment
  await browser.goto(WORLD_URL);
  await sleep(160);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, 206, 'Reload keeps exact 206 gold without duplicate payment');

  // W18: Forge heavy 6-steel/4-iron leather sword as Ella (hammered to formed>=65%!) -> assign to Bran -> verify Bran carries THAT EXACT itemId/handle/makerMark!
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'anvilHeavy' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-wb="heavy"]');
  await browser.tapSelector('[data-wh="leather"]');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-give-bran');
  await sleep(160);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const branSword = snap.items[snap.bran.assignedWeaponId];
  assert.ok(branSword && branSword.weight === 16 && branSword.handle === 'leather', 'Bran received exact heavy leather sword');
  assert.equal(branSword.owner, 'equipped:bran', 'Strict single owner equipped:bran');
  assert.equal(branSword.makerMark, '艾拉·燕羽炉印', 'Bran sword keeps Ella makerMark');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);

  console.log('  ✅ PASS  W13–W18 verified (8 cases, unformed vs tooHeavy, reel non-mutating, immutable makerMark, rapid-tap idempotency, Bran heavy sword assignment, 0 errors)');
} finally {
  await browser.close();
}
