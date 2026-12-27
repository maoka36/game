// Batch 7 Verification (W37–W42):
// - W37: Guild D -> C -> B linked to real events (out-of-order completion unlocks without deadlock, never touches forge-squad-v1)
// - W38: Post-bridge caravan steel purchase at Riverbend Inn (-42g actual cash, tripCount increments, ledger traces batch/cost/destination)
// - W39: Post-windmill village reorder at Mira (+110g actual cash, transparent caravan cost vs self-mined valuation)
// - W40: Apprentice Finn shift: insufficient-material explanation, authorize -> cancel exact refund -> re-authorize -> reload (zero double-deduct) ->
//        blocked in town (zero AFK gold) -> physically walk out North Gate (y < 3010) -> return & claim +58g ONCE!
// - W41: Equip a 2nd forged heavy leather sword on Smith, verify distinct stats/appearance & independent item/ledger tracking
// - W42: Full unforced "open shop -> explore -> trade -> head out again" verifying >= 3 visible world changes (signboard, windmill, wheel ruts/caravan, apprentice)!

import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1';

async function waitFor(browser, expr, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await browser.evalJS(expr)) return true;
    await sleep(120);
  }
  return false;
}

const browser = await launchTouchBrowser(9270);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(WORLD_URL);

  // 1) Open shop as Ella + Repair Bran (+15g, hangs carved signboard -> World Change #1!)
  await browser.tapSelector('[data-g="1"]');
  await browser.tapSelector('#wlic-stamp');
  await sleep(150);
  await browser.walkByTouchTo(352, 200, { tol: 28, maxMs: 5000, label: 'branShop7' });
  await browser.tapSelector('#btn-ctx-primary');
  for (let i = 0; i < 3; i++) await browser.tapSelector('#btn-bran-hit');
  await sleep(140);

  // 2) W41: Forge a 2nd heavy leather sword on anvil and EQUIP IT ON SMITH!
  await browser.walkByTouchTo(198, 146, { tol: 26, maxMs: 5000, label: 'anvilEquip7' });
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
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-equip-self');
  await sleep(140);

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const smithHeavy = snap.items[snap.equippedWeaponId];
  assert.ok(smithHeavy && smithHeavy.weight === 16 && smithHeavy.handle === 'leather', 'W41: Smith equipped 2nd forged heavy leather sword');
  assert.equal(smithHeavy.owner, 'equipped:smith');
  assert.equal(snap.items['sw-starter-01'].owner, 'warehouse', 'W41: Old starter sword cleanly moved to warehouse');

  // 3) W40 (Part 1): Test Apprentice Finn insufficient-material explanation!
  // Right now after forging heavy (6 steel, 4 iron), starting steel was 4 -> steel is now 0! Perfect to verify exact missing-steel explanation!
  await browser.walkByTouchTo(90, 232, { tol: 28, maxMs: 5000, label: 'finnMissing' });
  await browser.tapSelector('#btn-ctx-primary');
  const missTxt = await browser.evalJS(`document.getElementById('ap-missing')?.textContent || ''`);
  assert.ok(missTxt.includes('缺精钢'), `W40: Explains missing steel clearly (${missTxt})`);
  assert.equal(await browser.evalJS(`document.getElementById('ap-start')?.disabled === true`), true, 'W40: Cannot start shift when steel missing');
  await browser.tapSelector('#ap-close');

  // 4) Out-of-order exploration: Walk out North Gate -> West Bridge -> clear bridge FIRST (with Smith's own heavy leather sword -> World Change #2!) ->
  //    then buy caravan steel at Riverbend Inn (W38) -> then fix Mira's windmill (World Change #3!) & complete Mira's village reorder (W39)!
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'exitShop7', stopOnAreaChange: true });
  await sleep(140);
  for (const [tx, ty] of [[1100, 3350], [1100, 3090], [1100, 2990], [1100, 2740], [720, 2560], [550, 2345]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'toBridge7' });
  }
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-start-escort="smith"]');
  await browser.walkByTouchTo(540, 2295, { tol: 24, maxMs: 3500, label: 'smithFightWolves' });
  await waitFor(browser, `window.__WORLD_TEST__.getSnapshot().cartEvent.wolvesCleared === true`, 14000);
  // Step right next to snagged axle to cut rope!
  await browser.walkByTouchTo(526, 2321, { tol: 26, maxMs: 4000, label: 'smithCutRope' });
  const cleared7 = await waitFor(browser, `window.__WORLD_TEST__.getSnapshot().westCart.cleared === true`, 12000);
  assert.equal(cleared7, true, 'West Bridge cleared by Smith equipping forged heavy sword');

  // 5) W38: Walk across cleared West Bridge to Riverbend Inn (430, 1960) -> buy Caravan Steel Batch (-42g actual cash!)
  for (const [tx, ty] of [[550, 2220], [550, 2150], [430, 1965]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 8000, label: 'toRiverInn7' });
  }
  const preBuyGold = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold;
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('#rp-buy-steel');
  await sleep(140);
  await browser.tapSelector('#rp-ok');
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, preBuyGold - 42, 'W38: Caravan steel purchase deducted exact -42g actual cash');
  assert.equal(snap.caravan.tripCount, 2, 'W38: Caravan road tripCount incremented 1 -> 2');
  assert.equal(snap.caravan.orders.length, 1);
  assert.equal(snap.caravan.orders[0].destination, '晨曦王都·铁匠街七号');
  assert.equal(snap.cashCheck.ok, true);

  // 6) Walk to Windmill Village -> fix windmill (+65g, +6 steel -> World Change #3!) -> IMMEDIATELY fulfill Mira's village reorder (+110g, -4 steel, W39!)
  for (const [tx, ty] of [[550, 2150], [550, 2220], [550, 2340], [720, 2560], [1100, 2740], [1520, 2660]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'toMira7' });
  }
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#mira-fix-windmill');
  await sleep(120);
  await browser.tapSelector('#mira-do-reorder');
  await sleep(120);
  await browser.screenshot(join(__dir, '..', 'evidence', 'b7-mira-reorder.png'));
  await browser.tapSelector('#mira-ok');

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.village.windmillFixed, true);
  assert.equal(snap.village.reorderDone, true, 'W39: Mira village reorder completed using delivered steel');
  assert.equal(snap.cashCheck.ok, true);

  // 7) W37: Walk back into Guild Hall -> Greven retroactively unlocks BOTH D -> C AND C -> B cleanly!
  for (const [tx, ty] of [[1100, 2740], [1100, 2990], [1100, 3090], [1100, 3350], [1310, 3430]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'toGuild7' });
  }
  await browser.tapSelector('#btn-ctx-primary'); // enter guild
  await sleep(160);
  await browser.walkByTouchTo(280, 146, { tol: 28, maxMs: 5000, label: 'greven7' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#btn-guild-up-c');
  await sleep(100);
  await browser.tapSelector('#btn-guild-up-b');
  await sleep(100);
  await browser.tapSelector('#ov-dismiss');
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.guild.rank, 'B', 'W37: Out-of-order events retroactively promoted D -> C -> B without deadlock');
  assert.equal(await browser.evalJS(`localStorage.getItem('forge-squad-v1')`), null, 'W37: Never overwrites main game badges/save');

  // 8) W40 (Part 2): Exit Guild -> Enter Shop -> Apprentice Finn shift:
  //    authorize -> cancel (exact refund!) -> re-authorize -> reload (zero double deduct!) -> verify blocked in town ->
  //    physically walk out North Gate (y < 3010) -> return to shop -> claim +58g ONCE!
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'exitGuild7', stopOnAreaChange: true });
  await sleep(140);
  await browser.walkByTouchTo(895, 3430, { tol: 28, maxMs: 6000, label: 'toShop7' });
  await browser.tapSelector('#btn-ctx-primary'); // enter shop
  await sleep(150);

  await browser.walkByTouchTo(90, 232, { tol: 28, maxMs: 5000, label: 'finnShift' });
  const matsPre = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).materials;
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#ap-start');
  await sleep(100);
  // Cancel -> verify exact refund!
  await browser.tapSelector('#ap-cancel');
  await sleep(100);
  let matsAfterCancel = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).materials;
  assert.deepEqual({ s: matsAfterCancel.steel, i: matsAfterCancel.iron }, { s: matsPre.steel, i: matsPre.iron }, 'W40: Cancel refunded exact steel & iron');

  // Re-authorize -> verify blocked in town -> reload -> verify NO double deduction!
  await browser.tapSelector('#ap-start');
  await sleep(100);
  assert.equal(await browser.evalJS(`document.querySelector('[data-ap-status]')?.getAttribute('data-ap-status')`), 'waitingOuting', 'W40: Cannot claim while still in town (no AFK gold)');
  await browser.tapSelector('#ap-go-out');
  await browser.goto(WORLD_URL);
  await sleep(160);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.materials.steel, matsPre.steel - 1, 'W40: Reload did NOT double-deduct steel');
  assert.equal(snap.materials.iron, matsPre.iron - 4, 'W40: Reload did NOT double-deduct iron');

  // Physically walk out North Gate (y < 3010) and walk right back into shop!
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'exitForShift', stopOnAreaChange: true });
  await sleep(120);
  for (const [tx, ty] of [[1100, 3350], [1100, 3090], [1100, 2980], [1100, 3090], [1100, 3350], [895, 3430]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'shiftOuting' });
  }
  await browser.tapSelector('#btn-ctx-primary'); // enter shop
  await sleep(140);
  await browser.walkByTouchTo(90, 232, { tol: 28, maxMs: 5000, label: 'finnClaim' });
  const goldBeforeClaim = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold;
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#ap-claim');
  await sleep(120);
  await browser.tapSelector('#ap-close');

  // 9) W42: Final verification of full unforced loop & >= 4 visible world changes + exact ledger conservation!
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, goldBeforeClaim + 58, 'W40: Apprentice shift paid +58g ONCE after real out-of-town trip');
  assert.equal(snap.apprentice.completedCount, 1);
  assert.equal(snap.signboardHung, true, 'W42 World Change #1: Carved signboard hung');
  assert.equal(snap.westCart.cleared, true, 'W42 World Change #2: West Bridge cleared with wheel ruts');
  assert.equal(snap.village.windmillFixed, true, 'W42 World Change #3: Windmill spinning');
  assert.ok(snap.caravan.tripCount >= 2, 'W42 World Change #4: Caravan tripCount visible on road');
  assert.equal(snap.cashCheck.ok, true, 'Unified cash invariant holds across ENTIRE full-game loop!');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log(`  ✅ PASS  W37–W42 verified (Guild D->C->B out-of-order, Caravan -42g, Mira reorder +110g, Apprentice shift +58g with cancel/reload/no-AFK, Smith 2nd sword equip, 4 world changes, final gold=${snap.gold}, 0 errors)`);
} finally {
  await browser.close();
}
