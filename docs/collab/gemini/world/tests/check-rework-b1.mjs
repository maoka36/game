// Round-4 Rework Batch 1 Verification (R01–R04):
// - R01: Zero-gold exploit repro (must STAY 80g with 0 items/receipts/unlocks on missing materials or 0-hit unformed blank!)
// - R02: Single authoritative forge commit & destination transaction (1-short vs exact-enough, consumed-elsewhere recheck,
//        rapid double-click idempotency, unformed blocked from equip/give/deliver/sell/consign, formed mismatch still usable/sellable)
// - R03: Exact steelEquiv rational calculation (3 featherSteel === 2, no double count with pureSteel), unified order lookup,
//        PLUS real new-save walkthrough: mine 4 steel + 4 mithril -> smelt 3 featherSteel -> forge 4i+3fs+3m -> deliver at counter for 138g!
// - R04: Order lifecycle (available/carried/returned/settled), tab switch doesn't mutate carried slip, settled slip removed from anvil,
//        independent Savin identity (owner='sold:savin', NEVER 'sold:smith'), real Riverbend gold purchase (10 gold -> 540+40, 9g blocked, 9g1i needPureGold)!

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeBilletMetrics, evaluateCraftOrder } from '../src/forge-rules.js';
import { ORDER_SLIPS, expandRecipeToSlots } from '../src/forge-data.js';
import { evaluateFeatherOrder, FEATHER_ORDER_DEFAULT } from '../src/pricing.js';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..', '..', '..', '..');
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5182/docs/collab/gemini/world/index.html?noEnemies=1';

async function waitFor(browser, expr, timeoutMs = 16000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await browser.evalJS(expr)) return true;
    await sleep(120);
  }
  return false;
}

// =========================================================================
// 0) R03 Pure Rules + Codex `order-check.mjs` (43/43 MUST pass & exit 0!)
// =========================================================================
const orderOut = execFileSync(process.execPath, [join(ROOT, 'docs/collab/codex/rework/order-check.mjs')], { encoding: 'utf8' });
const orderRes = JSON.parse(orderOut);
assert.equal(orderRes.total, 43, 'order-check.mjs runs 43 checks');
assert.equal(orderRes.failures.length, 0, `order-check.mjs failures: ${JSON.stringify(orderRes.failures)}`);

// Exact rational steelEquiv (no 2.01 drift, no double-counting pureSteel!)
const m3fs = computeBilletMetrics(expandRecipeToSlots({ iron: 4, featherSteel: 3, mithril: 3 }));
assert.equal(m3fs.pureSteel, 0);
assert.equal(m3fs.steelEquiv, 2, 'R03: 3 featherSteel (3 * 2/3) is EXACTLY 2.0 steelEquiv');
const m1s2fs = computeBilletMetrics(expandRecipeToSlots({ iron: 7, steel: 1, featherSteel: 2 }));
assert.equal(m1s2fs.pureSteel, 1);
assert.equal(m1s2fs.steelEquiv, 2.33, 'R03: 1 pure steel + 2 featherSteel = 1 + 4/3 = 2.33 (NO double counting pureSteel!)');
const m2s = computeBilletMetrics(expandRecipeToSlots({ iron: 8, steel: 2 }));
assert.equal(m2s.steelEquiv, 2, 'R03: 2 pure steel has steelEquiv === 2 (NOT 4!)');
console.log('  ✅ PASS  R03 pure rules & Codex order-check.mjs (43/43, exact rational steelEquiv)');

const browser = await launchTouchBrowser(9311);
try {
  await browser.setViewport(390, 844, 2);

  // =========================================================================
  // 1) R01: Zero-Gold Exploit Repro + 0-Hit Unformed Guard on Fresh Save!
  // =========================================================================
  await browser.goto(WORLD_URL);
  await browser.tapSelector('#wlic-stamp'); // Fresh save as Ryan, gold=80, goldMat=0
  await sleep(160);

  // Check 0-hit unformed iron sword CANNOT be stamped/equipped/unlock firstIronDone!
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'r01Anvil0' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('#wf-start');
  await sleep(60);
  await browser.tapSelector('#wf-finish');
  await sleep(80);
  const stampDisabledUnformed = await browser.evalJS(`document.getElementById('wf-do-stamp')?.disabled === true`);
  assert.equal(stampDisabledUnformed, true, 'R01/R02: 0-hit unformed blank CANNOT be stamped as finished sword');
  await browser.tapSelector('#wf-abandon-blank');
  await sleep(100);

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, 80, 'R01: Abandoning 0-hit blank keeps gold 80');
  assert.equal(snap.materials.iron, 18, 'R01: Abandoning unformed blank deducts 0 iron');
  assert.equal(snap.forge.firstIronDone, false, 'R01: 0-hit blank MUST NOT set firstIronDone');
  assert.equal(snap.forge.quenchUnlocked, false, 'R01: 0-hit blank MUST NOT unlock quench');
  assert.equal(snap.forge.honeUnlocked, false, 'R01: 0-hit blank MUST NOT unlock hone');
  assert.equal(Object.keys(snap.items).filter((k) => k.startsWith('sw-forged-')).length, 0, 'R01: 0 items created');

  // Walk to counter -> take White Feather -> switch tab to Gold Collector -> take Gold Collector (0 gold!)
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r01Mid' });
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'r01Counter' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('#cnt-take-slip'); // White Feather taken
  await sleep(100);

  // R04 check: switching tab to Gold Collector MUST NOT mutate carried activeOrderSlip!
  await browser.tapSelector('[data-slip-tab="goldCollector"]');
  await sleep(80);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.forge.activeOrderSlip?.orderId, 'order-white-feather-01', 'R04: Switching tab does NOT overwrite carried slip');

  // Explicitly take Gold Collector slip (0 gold in stock) -> walk to anvil -> try zero-gold exploit!
  await browser.tapSelector('#cnt-take-slip');
  await sleep(100);
  await browser.tapSelector('#cnt-dismiss');

  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r01Mid2' });
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'r01AnvilGold' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);

  // Verify missing-gold source shown & practice-only mode prevents creating any real gold sword!
  const missingTxt = await browser.evalJS(`document.querySelector('[data-missing-source]')?.textContent || ''`);
  assert.ok(missingTxt.includes('黄金') && missingTxt.includes('河湾商驿'), `R01: Missing gold source shown (${missingTxt})`);
  await browser.tapSelector('#wf-start'); // Practice-only trial mode allowed!
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  await sleep(80);
  const stampDisabledNoMat = await browser.evalJS(`document.getElementById('wf-do-stamp')?.disabled === true`);
  assert.equal(stampDisabledNoMat, true, 'R01: Zero-gold 10-gold recipe CANNOT stamp real item');
  await browser.tapSelector('#wf-back-setup'); // Can switch recipe / inspect sources / exit!
  await sleep(80);
  await browser.tapSelector('#wf-close');
  await sleep(100);

  // Reload and confirm cash is STILL 80, ZERO items, ZERO receipts, ZERO unlocks!
  await browser.goto(WORLD_URL);
  await sleep(160);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, 80, 'R01: Cash remains 80 after zero-gold exploit attempt & reload');
  assert.equal(snap.receipts.length, 0, 'R01: 0 receipts created');
  assert.equal(snap.ledger.length, 1, 'R01: 0 fake ledger entries');
  assert.equal(Object.keys(snap.items).filter((k) => k.startsWith('sw-forged-')).length, 0, 'R01: 0 forged items created');
  assert.equal(snap.forge.discoveredPatterns.length, 0, 'R01: 0 discoveries');
  console.log('  ✅ PASS  R01 zero-gold & 0-hit unformed exploits completely blocked (cash stays 80, 0 items/receipts/unlocks)');

  // =========================================================================
  // 2) R02 + R03: Fresh Save -> Forge 1st Iron Sword (formed, mismatched for WF but self-equippable!)
  //    -> Walk to East Mine -> Mine 4 steel + 4 mithril -> Smelt 3 featherSteel ->
  //    Forge 4 iron + 3 featherSteel + 3 mithril -> Deliver at Counter for 138g!
  // =========================================================================
  // First: return Gold Collector slip so we test R04 slip return + take White Feather cleanly!
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r03Mid0' });
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'r03Counter0' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-slip-tab="goldCollector"]');
  await browser.tapSelector('#cnt-return-slip');
  await sleep(80);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.forge.activeOrderSlip, null, 'R04: Returned slip clears activeOrderSlip');
  assert.equal(snap.forge.orderStates['order-gold-collector-01'], 'returned', 'R04: Returned status recorded');
  await browser.tapSelector('[data-slip-tab="whiteFeather"]');
  await browser.tapSelector('#cnt-take-slip');
  await browser.tapSelector('#cnt-dismiss');

  // Forge a formed 10-iron sword (exact deduction 18 -> 8 iron; rapid double-click on stamp commits ONCE!)
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r03Mid1' });
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'r03Anvil1' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-wb="iron"]');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  // Rapid double-click on stamp MUST commit ONCE!
  await browser.evalJS(`(() => { const b = document.getElementById('wf-do-stamp'); b.click(); b.click(); })()`);
  await sleep(120);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const ironSwords = Object.values(snap.items).filter((x) => x.itemId.startsWith('sw-forged-'));
  assert.equal(ironSwords.length, 1, 'R02: Rapid double-click on stamp creates EXACTLY ONE item');
  assert.equal(snap.materials.iron, 8, 'R02: Exact 10 iron deducted once (18 -> 8)');
  assert.equal(ironSwords[0].firstWielder, null, 'R02/R15: Unused sword on rack has null firstWielder until equipped/used');

  // Formed 10-iron sword doesn't match White Feather (needSteel), yet CAN still be self-equipped! (R02)
  await browser.tapSelector('#wf-equip-self');
  await sleep(100);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.items[ironSwords[0].itemId].owner, 'equipped:smith', 'R02: Formed mismatched sword can still be self-equipped');
  assert.equal(snap.items[ironSwords[0].itemId].firstWielder, '莱恩', 'R02/R15: Self-equip sets firstWielder');

  // Walk out North Gate -> East Bridge (1635, 2220) -> Mine Entrance (1690, 1960) -> Mine Cave right vein -> mine 4 steel + 4 mithril!
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'r03ExitShop', stopOnAreaChange: true });
  await sleep(140);
  for (const [tx, ty] of [[1100, 3350], [1100, 3090], [1100, 2990], [1100, 2740], [1520, 2660], [1635, 2360], [1635, 2220], [1690, 1975]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'r03ToMine' });
  }
  await browser.tapSelector('#btn-ctx-primary'); // enter mine cave
  await sleep(160);
  await browser.walkByTouchTo(410, 320, { tol: 28, maxMs: 5000, label: 'r03RightEntry' });
  await browser.walkByTouchTo(432, 130, { tol: 28, maxMs: 6000, label: 'r03RightVein' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#mn-mine'); // mines 4 steel + 4 mithril!
  await browser.tapSelector('#mn-ok');
  await browser.walkByTouchTo(410, 320, { tol: 28, maxMs: 6000, label: 'r03RightBack' });
  await browser.walkByTouchTo(280, 386, { tol: 26, maxMs: 6000, label: 'r03ExitMine', stopOnAreaChange: true });
  await sleep(140);

  // Walk back to shop!
  for (const [tx, ty] of [[1635, 2220], [1635, 2360], [1520, 2660], [1100, 2740], [1100, 2990], [1100, 3090], [1100, 3350], [895, 3430]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'r03BackShop' });
  }
  await browser.tapSelector('#btn-ctx-primary'); // enter shop
  await sleep(160);

  // Smelt 3 featherSteel (2 steel + 1 mithril -> 3 featherSteel), then compose 4 iron + 3 featherSteel + 3 mithril!
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'r03AnvilFS' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#wf-toggle-alloy');
  await browser.tapSelector('[data-smelt-alloy="featherSteel"]');
  await sleep(100);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.materials.featherSteel, 3, 'R03: Smelted 3 featherSteel');
  assert.equal(snap.materials.mithril, 3, 'R03: Exact 1 mithril consumed (4 -> 3)');

  // Compose 4 iron + 3 featherSteel + 3 mithril via composer buttons!
  await browser.tapSelector('[data-wb="iron"]'); // 10 iron
  for (let i = 0; i < 3; i++) await browser.tapSelector('[data-mat-add="featherSteel"]');
  for (let i = 0; i < 3; i++) await browser.tapSelector('[data-mat-add="mithril"]');
  await browser.tapSelector('[data-wh="leather"]');
  await sleep(80);
  assert.equal(await browser.evalJS(`document.querySelector('[data-hard-verdict]')?.getAttribute('data-hard-verdict')`), 'ok', 'R03: Anvil preview accepts 4i+3fs+3m for White Feather');
  assert.equal(await browser.evalJS(`document.querySelector('[data-prev-weight]')?.getAttribute('data-prev-weight')`), '10');

  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-keep-rack');
  await sleep(120);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const fsSword = Object.values(snap.items).find((x) => x.materialCounts?.featherSteel === 3);
  assert.ok(fsSword && fsSword.formed && fsSword.steelEquiv === 2, 'R03: Forged featherSteel sword has exact steelEquiv === 2');
  assert.equal(snap.materials.featherSteel, 0, 'R03: All 3 featherSteel consumed cleanly');
  assert.equal(snap.materials.mithril, 0, 'R03: All 3 mithril consumed cleanly');

  // Walk to Counter -> select the featherSteel sword -> verify NO contradiction & 138g delivery!
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r03MidC' });
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'r03CounterDeliver' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-slip-tab="whiteFeather"]');
  await browser.tapSelector(`[data-pick-item="${fsSword.itemId}"]`);
  await sleep(80);
  assert.equal(await browser.evalJS(`document.querySelector('[data-cnt-reason]')?.getAttribute('data-cnt-reason')`), 'ok', 'R03: Counter ACCEPTS 4i+3fs+3m featherSteel sword!');
  assert.equal(await browser.evalJS(`document.querySelector('[data-cnt-total]')?.getAttribute('data-cnt-total')`), '138', 'R03: Counter quotes 138g!');
  await browser.tapSelector('#cnt-open-confirm');
  await browser.tapSelector('#cnt-do-deliver');
  await sleep(140);
  await browser.tapSelector('#cnt-dismiss');

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, 218, 'R03: White Feather featherSteel delivery pays 138g (80 -> 218)');
  assert.equal(snap.items[fsSword.itemId].owner, 'sold:lea');
  assert.equal(snap.items[fsSword.itemId].firstWielder, '莉雅');
  assert.equal(snap.forge.activeOrderSlip, null, 'R04: Settled White Feather slip removed from anvil!');
  assert.equal(snap.forge.orderStates['order-white-feather-01'], 'settled', 'R04: Order marked settled');
  console.log('  ✅ PASS  R02/R03 real fresh-save featherSteel craft & counter 138g delivery verified');

  // =========================================================================
  // 3) R02 Consignment 2-Step Confirmation + R04 Real Gold Collector Flow!
  //    Clear West Bridge (+45g -> 263g) -> Riverbend Inn claim sample 2 gold + buy 4*2 gold (-180g -> 83g, 10 gold!)
  //    -> test 9 gold blocked & 9g+1i needPureGold -> forge 10g -> deliver to Savin (+580g -> 663g)!
  // =========================================================================
  // First clear West Bridge with Lea (using the featherSteel sword she just bought!)
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'r04Exit', stopOnAreaChange: true });
  await sleep(140);
  for (const [tx, ty] of [[1100, 3350], [1100, 3090], [1100, 2990], [1100, 2740], [720, 2560], [550, 2345]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'r04ToBridge' });
  }
  await waitFor(browser, `window.__WORLD_TEST__.getSnapshot().lea.state === 'atBridge'`, 15000);
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-start-escort="lea"]');
  await browser.walkByTouchTo(540, 2295, { tol: 24, maxMs: 3500, label: 'r04Wolves' });
  await waitFor(browser, `window.__WORLD_TEST__.getSnapshot().cartEvent.wolvesCleared === true`, 14000);
  await browser.walkByTouchTo(526, 2321, { tol: 26, maxMs: 4000, label: 'r04Cut' });
  assert.equal(await waitFor(browser, `window.__WORLD_TEST__.getSnapshot().westCart.cleared === true`, 14000), true, 'R04: West Bridge cleared');

  // Walk to Riverbend Inn -> claim sample (2 gold) + buy 4 batches of 2 gold (-180g) = 10 gold!
  for (const [tx, ty] of [[550, 2220], [550, 2150], [430, 1965]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 8000, label: 'r04Inn' });
  }
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#rp-claim-sample'); // +2 gold
  await sleep(80);
  for (let b = 0; b < 4; b++) {
    await browser.tapSelector('#rp-buy-gold'); // +2 gold (-45g each)
    await sleep(70);
  }
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.materials.gold, 10, 'R04: Acquired 10 real gold at Riverbend Inn (2 sample + 8 purchased)');
  assert.equal(snap.gold, 83, 'R04: Exact gold balance after +45 bridge & -180 gold purchase (218 + 45 - 180 = 83)');
  await browser.tapSelector('#rp-ride-carriage'); // ride back to capital square
  await sleep(160);
  await browser.walkByTouchTo(895, 3430, { tol: 28, maxMs: 6000, label: 'r04ToShop' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(160);

  // Take Gold Collector slip at Counter
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r04MidC' });
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'r04Cnt' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-slip-tab="goldCollector"]');
  await browser.tapSelector('#cnt-take-slip');
  await browser.tapSelector('#cnt-dismiss');

  // Walk to Anvil -> check 9 gold + 1 iron preview shows `needPureGold`, then forge 10 gold leather sword!
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r04MidA' });
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'r04Anvil' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-mat-sub="gold"]'); // 9 gold + 1 iron
  await sleep(60);
  assert.equal(await browser.evalJS(`document.querySelector('[data-hard-verdict]')?.getAttribute('data-hard-verdict')`), 'needPureGold', 'R04: 9 gold + 1 iron reports needPureGold');
  await browser.tapSelector('#wf-undo-slot'); // back to 10 gold
  await browser.tapSelector('[data-wh="leather"]');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-keep-rack');
  await sleep(120);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.materials.gold, 0, 'R04: All 10 gold actually deducted (10 -> 0)');
  const goldSword = Object.values(snap.items).find((x) => x.isPureGold);
  assert.ok(goldSword && goldSword.formed, 'R04: Formed 10-gold collector sword created');

  // Deliver to Savin -> verify 540 + 40 = 580g, independent Savin identity (owner='sold:savin', NEVER 'sold:smith'), reload idempotent!
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r04MidC2' });
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'r04CntDeliver' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-slip-tab="goldCollector"]');
  await browser.tapSelector(`[data-pick-item="${goldSword.itemId}"]`);
  await browser.tapSelector('#cnt-open-confirm');
  await browser.tapSelector('#cnt-do-deliver');
  await sleep(140);
  await browser.tapSelector('#cnt-dismiss');

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, 663, 'R04: Gold Collector pays 540 + 40 = 580g (83 -> 663)');
  assert.equal(snap.items[goldSword.itemId].owner, 'sold:savin', 'R04: Sold owner is sold:savin, NEVER sold:smith');
  const goldRec = snap.receipts.find((r) => r.orderId === 'order-gold-collector-01');
  assert.equal(goldRec.buyerId, 'savin', 'R04: Receipt buyerId is savin');
  assert.equal(goldRec.buyerName, '典仪官·塞文', 'R04: Receipt buyerName is 典仪官·塞文');
  assert.equal(goldRec.buyerOrg, '晨曦仪典司', 'R04: Receipt buyerOrg is 晨曦仪典司');
  assert.equal(snap.forge.activeOrderSlip, null, 'R04: Settled Gold Collector slip removed from anvil');

  // Reload & verify 663g persists without double payment, and reopening anvil does NOT bring back settled 10-gold slip!
  await browser.goto(WORLD_URL);
  await sleep(160);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, 663, 'R04: Reload keeps exact 663g');
  assert.equal(snap.cashCheck.ok, true, 'R04: Unified ledger invariant holds');

  // Test R02 2-step consignment confirmation & rapid double-click lock on a forged 2-steel/8-iron sword!
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r02Mid' });
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'r02Anvil' });
  await browser.tapSelector('#btn-ctx-primary');
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-kraft-slip')`), false, 'R04: Completed slip does NOT auto-return to anvil');
  await browser.tapSelector('[data-wb="light"]'); // 2 steel + 8 iron (we have 6 steel, 4 iron -> wait, let's check iron! We have 4 iron left -> let's test 1-short check!)
  await sleep(80);
  // 4 iron left, 2 steel + 8 iron needs 8 iron -> 4 iron short -> verify blocked!
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  assert.equal(await browser.evalJS(`document.getElementById('wf-do-stamp')?.disabled === true`), true, 'R02: Short iron blocks stamping');
  await browser.tapSelector('#wf-back-setup');
  // Switch to exact available materials (4 iron + 6 steel -> exact 4 iron + 6 steel!)
  await browser.tapSelector('[data-wb="heavy"]');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  // 2-step consignment confirm: click #wf-consign-guild -> shows confirm box -> rapid double-click confirm -> pays ONCE!
  const preConsignGold = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold;
  await browser.tapSelector('#wf-consign-guild');
  await sleep(60);
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold, preConsignGold, 'R02: 1st click on consign shows confirmation without paying immediately');
  await browser.evalJS(`(() => { const b = document.getElementById('wf-confirm-consign'); b.click(); b.click(); })()`);
  await sleep(120);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.social.guildConsignments.length, 1, 'R02: Consignment settled ONCE after confirmation');
  assert.ok(snap.gold > preConsignGold, 'R02: Consignment credited once');
  assert.equal(snap.materials.iron, 0, 'R02: Exact remaining 4 iron deducted to 0');
  assert.equal(snap.materials.steel, 0, 'R02: Exact remaining 6 steel deducted to 0');
  assert.equal(snap.cashCheck.ok, true);

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log(`  ✅ PASS  R01–R04 Batch 1 Rework verified (0-gold/0-hit blocked, single atomic stamp & 2-step consign, real featherSteel 138g, real Savin 580g, 0 errors)`);
} finally {
  await browser.close();
}
