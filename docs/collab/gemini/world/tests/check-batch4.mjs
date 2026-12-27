// Batch 4 Verification (W19–W24):
// - Session A (Lea Route): Deliver sword -> confirm premature repair blocked (#04) -> follow Lea to West Bridge ->
//   Checkpoint 1 reload (before cut) -> start live wolf combat -> test mid-event leave & return (W24) ->
//   defeat wolves -> blade-contact rope cut -> Checkpoint 2 reload (mid-crossing) -> cart finishes clearing (+45g once) ->
//   Checkpoint 3 reload (post-clear) -> return to shop -> 3-hammer guard repair -> reload cannot repeat (W23)!
// - Session B (Bran Route even after Lea bought a sword!): Repair Bran -> forge & assign heavy leather sword (#06) ->
//   ALSO sell sword to Lea -> bring Bran to West Bridge -> Bran clears bridge ->
//   verify `escortActual === 'bran'` (#03), exact heavy leather weaponId/makerMark recorded (#06), and Lea repair NOT triggered (#04)!

import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1';

async function waitForCondition(browser, jsExpr, timeoutMs = 15000, stepMs = 120) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await browser.evalJS(jsExpr);
    if (ok) return true;
    await sleep(stepMs);
  }
  return false;
}

// =========================================================================
// SESSION A: Order-first + Lea Escort + 3 Reload Checkpoints + Guard Repair
// =========================================================================
{
  const browser = await launchTouchBrowser(9264);
  try {
    await browser.setViewport(390, 844, 2);
    await browser.goto(WORLD_URL);

    // Stamp as female 艾拉
    await browser.tapSelector('[data-g="1"]');
    await browser.tapSelector('#wlic-stamp');
    await sleep(160);

    // Walk to counter & sell sw-shelf-pref (138g) to Lea
    await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'counterA' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('[data-pick-item="sw-shelf-pref"]');
    await browser.tapSelector('#cnt-open-confirm');
    await browser.tapSelector('#cnt-do-deliver');
    await sleep(140);

    // W23 & #04: Premature guard repair MUST NOT exist before West Bridge clears!
    const hasEarlyRepair = await browser.evalJS(`!!document.getElementById('cnt-repair-guard')`);
    assert.equal(hasEarlyRepair, false, 'W23/#04: Guard repair MUST NOT unlock before bridge clears');
    await browser.tapSelector('#cnt-dismiss');

    // Walk out of shop -> invite Lea to follow -> walk out North Gate to West Bridge!
    await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'exitShopA', stopOnAreaChange: true });
    await sleep(160);
    // Walk up to Lea's current position and invite her to follow (W11/W20)
    let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    await browser.walkByTouchTo(snap.lea.x, snap.lea.y, { tol: 44, maxMs: 6000, label: 'catchLea' });
    if (await browser.evalJS(`document.getElementById('btn-ctx-primary')?.getAttribute('data-action') === 'talk-lea-world'`)) {
      await browser.tapSelector('#btn-ctx-primary');
      await browser.tapSelector('#lea-toggle-follow');
      await sleep(120);
    }

    // Walk via real touch to West Bridge Cart (550, 2340)
    for (const [wx, wy, lbl] of [[1100, 3350, 'sq'], [1100, 3090, 'gi'], [1100, 2990, 'go'], [1100, 2740, 'fk'], [720, 2560, 'wb'], [550, 2350, 'cart']]) {
      await browser.walkByTouchTo(wx, wy, { tol: 26, maxMs: 9000, label: lbl });
    }
    // R16/R21: Wait naturally until Lea physically arrives at West Bridge (`atBridge`) — no 280px teleport!
    await waitForCondition(browser, `window.__WORLD_TEST__.getSnapshot().lea.state === 'atBridge'`, 22000);

    // W24 Checkpoint 1: Reload BEFORE rope cut -> same cart, unchanged gold
    await browser.goto(WORLD_URL);
    await sleep(220);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.westCart.tripNo, 1);
    assert.equal(snap.westCart.ropeCut, false);
    assert.equal(snap.westCart.cleared, false);
    assert.equal(snap.gold, 218);

    // Open cart panel & start live wolf combat with Lea
    await browser.walkByTouchTo(550, 2345, { tol: 26, maxMs: 4000, label: 'nearCart1' });
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(120);
    await browser.tapSelector('[data-start-escort="lea"]');
    await sleep(220);

    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.cartEvent.active, true, 'Live bridge wolf battle active');
    assert.ok(snap.cartEvent.wolvesAlive > 0, 'Wolves spawned near cart');
    await browser.screenshot(join(__dir, '..', 'evidence', 'b4-west-bridge-battle.png'));

    // W24: Test leaving mid-event without camera lock -> battle pauses cleanly!
    await browser.walkByTouchTo(780, 2560, { tol: 30, maxMs: 7000, label: 'leaveMidEvent' });
    await sleep(160);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.cartEvent.active, false, 'W24: Leaving mid-event pauses encounter safely');

    // Return to SAME cart -> start battle again -> help Lea finish wolves & cut rope!
    await browser.walkByTouchTo(550, 2345, { tol: 26, maxMs: 8000, label: 'returnCart' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('[data-start-escort="lea"]');
    await sleep(120);
    // Step slightly north toward wolves so smith proximity auto-combat helps Lea!
    await browser.walkByTouchTo(550, 2295, { tol: 24, maxMs: 3000, label: 'fightWolves' });

    // Wait for blade-contact rope cut!
    const cutOk = await waitForCondition(browser, `window.__WORLD_TEST__.getSnapshot().westCart.ropeCut === true`, 12000, 100);
    assert.equal(cutOk, true, 'W21: Rope snapped after wolves defeated & blade contact');

    // W24 Checkpoint 2: Reload IMMEDIATELY after ropeCut (mid-crossing!) -> cart resumes rolling & clears!
    await browser.goto(WORLD_URL);
    await sleep(180);
    const clearedOk = await waitForCondition(browser, `window.__WORLD_TEST__.getSnapshot().westCart.cleared === true`, 10000, 120);
    assert.equal(clearedOk, true, 'W21/W24: Cart resumed after mid-crossing reload and cleared West Bridge!');

    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.westCart.escortActual, 'lea');
    assert.equal(snap.westCart.escortWeaponId, 'sw-shelf-pref');
    assert.equal(snap.gold, 263, 'First-clear reward +45 gold paid ONCE (218 -> 263)');
    assert.equal(snap.cashCheck.ok, true);
    assert.equal(snap.lea.state, 'atShopRepair', 'Lea returned to shop waiting for guard repair');

    // W24 Checkpoint 3: Reload AFTER clear -> gold stays 263 (idempotent reward!)
    await browser.goto(WORLD_URL);
    await sleep(200);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.gold, 263, 'Post-clear reload does NOT duplicate +45 reward');

    // Walk back to shop & perform Lea's 3-hammer guard repair (W23)
    for (const [wx, wy, lbl] of [[720, 2560, 'r1'], [1100, 2740, 'r2'], [1100, 2990, 'r3'], [1100, 3090, 'r4'], [1100, 3350, 'r5'], [895, 3430, 'r6']]) {
      await browser.walkByTouchTo(wx, wy, { tol: 26, maxMs: 9000, label: lbl });
    }
    await browser.tapSelector('#btn-ctx-primary'); // enter shop
    await sleep(160);
    await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'counterRepair' });
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(100);
    for (let h = 0; h < 3; h++) {
      await browser.tapSelector('#cnt-repair-guard');
      await sleep(80);
    }
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.westCart.guardRepaired, true, 'W23: 3-hammer guard repair completed');
    await browser.tapSelector('#cnt-dismiss');

    // Reload -> repair MUST NOT repeat!
    await browser.goto(WORLD_URL);
    await sleep(180);
    await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'counterRepairCheck' });
    await browser.tapSelector('#btn-ctx-primary');
    assert.equal(await browser.evalJS(`!!document.getElementById('cnt-repair-guard')`), false, 'W23: Reload does NOT allow repeating repair');
    assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold, 263);

    const errs = browser.getErrors();
    assert.equal(errs.consoleErrors.length, 0, `Session A console errors: ${errs.consoleErrors.join('; ')}`);
    assert.equal(errs.pageErrors.length, 0, `Session A page errors: ${errs.pageErrors.join('; ')}`);
    console.log('  ✅ PASS  W19–W24 Session A (Lea escort, mid-event leave, 3 reload checkpoints, +45g once, 3-hammer guard repair)');
  } finally {
    await browser.close();
  }
}

// =========================================================================
// SESSION B: Bran Escort EVEN AFTER Lea Bought a Sword (W22, #03, #04, #06)
// =========================================================================
{
  const browser = await launchTouchBrowser(9265);
  try {
    await browser.setViewport(390, 844, 2);
    await browser.goto(WORLD_URL);

    // Stamp as male 莱恩
    await browser.tapSelector('#wlic-stamp');
    await sleep(160);

    // Repair Bran's sword (+15g) & auto-hang signboard (closes on 3rd hit!)
    await browser.walkByTouchTo(352, 200, { tol: 28, maxMs: 5000, label: 'branShop' });
    await browser.tapSelector('#btn-ctx-primary');
    for (let i = 0; i < 3; i++) await browser.tapSelector('#btn-bran-hit');
    await sleep(160);

    // R02/R21: Ensure legitimate warehouse steel (>= 6) before forging the 6-steel heavy sword for Bran (no negative clamping!)
    await browser.evalJS(`(() => {
      const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
      raw.warehouseMaterials = { ...(raw.warehouseMaterials || {}), steel: Math.max(8, raw.warehouseMaterials?.steel || 0) };
      localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
    })()`);
    await browser.goto(WORLD_URL);
    await sleep(160);

    // Forge heavy 6-steel/4-iron leather sword and assign directly to Bran (#06!)
    await browser.walkByTouchTo(198, 146, { tol: 26, maxMs: 5000, label: 'anvilBran' });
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
    await browser.tapSelector('#wf-give-bran');
    await sleep(120);

    // ALSO sell `sw-shelf-pref` to Lea (+138g) so Lea HAS bought a sword (tests #03 conflict!)
    await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'sellLeaConflict' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('[data-pick-item="sw-shelf-pref"]');
    await browser.tapSelector('#cnt-open-confirm');
    await browser.tapSelector('#cnt-do-deliver');
    await browser.tapSelector('#cnt-dismiss');

    // Exit shop, invite Bran at square (968, 3435), and rush with Bran to West Bridge!
    await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'exitShopB', stopOnAreaChange: true });
    await sleep(220);
    // Wait until Bran reaches square if still walking out
    await waitForCondition(browser, `window.__WORLD_TEST__.getSnapshot().bran.state === 'atSquare'`, 6000);
    await browser.walkByTouchTo(968, 3435, { tol: 34, maxMs: 5000, label: 'meetBranSq' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('#btn-bran-follow');
    await sleep(120);

    for (const [wx, wy, lbl] of [[1100, 3350, 'b1'], [1100, 3090, 'b2'], [1100, 2990, 'b3'], [1100, 2740, 'b4'], [720, 2560, 'b5'], [550, 2350, 'b6']]) {
      await browser.walkByTouchTo(wx, wy, { tol: 26, maxMs: 9000, label: lbl });
    }

    // Start West Bridge encounter with BRAN!
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('[data-start-escort="bran"]');
    await browser.walkByTouchTo(550, 2295, { tol: 24, maxMs: 3000, label: 'fightWithBran' });

    const clearedB = await waitForCondition(browser, `window.__WORLD_TEST__.getSnapshot().westCart.cleared === true`, 16000, 120);
    assert.equal(clearedB, true, 'Bran cleared West Bridge');

    const snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.westCart.escortActual, 'bran', 'W22/#03: Even after Lea bought a sword, Bran escort records BRAN!');
    assert.equal(snap.westCart.escortWeaponId, snap.bran.assignedWeaponId, 'W22/#06: Exact heavy leather sword assigned to Bran recorded on bridge!');
    assert.equal(snap.westCart.tradeRecord.handle, '皮缠柄');
    assert.equal(snap.westCart.tradeRecord.makerMark, '莱恩·燕羽炉印');
    assert.notEqual(snap.lea.state, 'atShopRepair', 'W23/#04: Bran clear MUST NOT unlock Lea guard repair!');
    assert.equal(snap.gold, 80 + 15 + 138 + 45, 'Exact cash conservation: 80 + 15 (Bran) + 138 (Lea) + 45 (West Bridge) = 278');
    assert.equal(snap.cashCheck.ok, true);

    const errs = browser.getErrors();
    assert.equal(errs.consoleErrors.length, 0, `Session B console errors: ${errs.consoleErrors.join('; ')}`);
    assert.equal(errs.pageErrors.length, 0, `Session B page errors: ${errs.pageErrors.join('; ')}`);
    console.log('  ✅ PASS  W22/W23 Session B (Bran escort overrides Lea purchase cleanly, exact heavy leather sword, no false Lea repair, 278g ledger exact)');
  } finally {
    await browser.close();
  }
}
