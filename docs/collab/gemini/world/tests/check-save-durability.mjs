// Independent S1 & S2 Regression Suite (Save Protection + Overworld Weapon Durability Persistence).
// Covers EVERY boundary case in `docs/collab/GEMINI_SAVE_DURABILITY.md`:
//   S1-A: Incompatible version (`{"version":123,"gold":711,"named":"test"}`) -> boot, license stamp, walk past autosave,
//         real economic action (Bran +15g), Settings status check, reload -> raw key verbatim + sentinel keys untouched;
//         explicit manual reset ("重开新进度") cleanly restores normal saveability.
//   S1-B: Corrupted JSON (`"{bad_json!!!"`) -> same full protection across actions & reload.
//   S1-C: Blocked localStorage (SecurityError) & failing setItem (QuotaExceededError) -> graceful in-memory play, 0 errors.
//   S1-D: Normal fresh save, normal v1 save, and repairable v1 save (`bag.slots: null`) -> still save & persist normally.
//   S2-A: NORMAL FRESH PLAYER REAL-TOUCH WALK (no teleport!) -> equip `sw-shelf-pref` -> walk out of shop through North Gate
//         into live meadow enemies -> stand still & wear blade -> immediate reload -> exact worn durability persists in state,
//         leaderStats & Bag UI -> walk south back into Dawn Capital safe zone -> legitimate repair to 68/68!
//   S2-B: Two-sword swap without cross-transfer, durability-0 dull blade (never refills on reload/swap/mine/guild),
//         unarmed (`Infinity`, no item mutated), volcano 2x wear, Bran escort (Lea sword 0 wear),
//         and Patch 77b1393 idle-write guard (6.2s idle after West Bridge clear => 0 localStorage writes, walking resumes writes).

import assert from 'node:assert/strict';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const BASE_URL = (process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html').replace(/\?noEnemies=1$/, '');
const CAL_URL = `${BASE_URL}${BASE_URL.includes('?') ? '&' : '?'}noEnemies=1`;
const KEY = 'gemini_world_v1';
const SENTINEL_MAIN = '{"v":1,"sentinel":"forge-squad-main-untouched"}';
const SENTINEL_R1 = '{"v":1,"sentinel":"feather-r1-untouched"}';

async function runS1Suite() {
  console.log('--- S1: Save Protection & Temporary Memory Session ---');
  const browser = await launchTouchBrowser(9350);
  try {
    await browser.setViewport(390, 844, 2);
    await browser.goto(BASE_URL);

    // S1-A: Incompatible version save -> preserved verbatim through boot, license stamp, walk, Bran +15g & reload!
    const incompatRaw = '{"version":123,"gold":711,"named":"test"}';
    await browser.evalJS(`(() => {
      localStorage.setItem('forge-squad-v1', ${JSON.stringify(SENTINEL_MAIN)});
      localStorage.setItem('gemini_feather_proto_v1', ${JSON.stringify(SENTINEL_R1)});
      localStorage.setItem('${KEY}', ${JSON.stringify(incompatRaw)});
    })()`);
    await browser.goto(BASE_URL);
    await sleep(200);

    let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.tempSession, true, 'S1-A: Incompatible version enters temporary memory session');
    assert.equal(snap.persistReason, 'incompatible_version', 'S1-A: Exact persistReason reported');
    assert.equal(snap.canSave, false, 'S1-A: canSave is false during temporary session');
    const noticeTxt = await browser.evalJS(`document.getElementById('wlic-temp-notice')?.textContent || ''`);
    assert.ok(noticeTxt.includes('不会保存'), `S1-A: License notice clearly tells player progress will not save (got: ${noticeTxt})`);
    assert.equal(await browser.evalJS(`localStorage.getItem('${KEY}')`), incompatRaw, 'S1-A: Boot preserved original raw save');

    // Stamp license, wait past autosave (850ms), walk to Bran, perform real economic action (+15g -> 95g), wait past autosave again!
    await browser.tapSelector('#wlic-stamp');
    await sleep(850);
    assert.equal(await browser.evalJS(`localStorage.getItem('${KEY}')`), incompatRaw, 'S1-A: After license stamp + 850ms original raw save untouched');

    await browser.walkByTouchTo(350, 202, { tol: 28, maxMs: 6000, label: 's1-walk-bran' });
    await sleep(140);
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(120);
    for (let h = 0; h < 3; h++) {
      await browser.tapSelector('#btn-bran-hit');
      await sleep(100);
    }
    if (await browser.evalJS(`Boolean(document.querySelector('#ov-close'))`)) {
      await browser.tapSelector('#ov-close');
    }
    await sleep(850);

    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.gold, 95, 'S1-A: Real economic action (+15g Bran repair) works in memory');
    assert.equal(await browser.evalJS(`localStorage.getItem('${KEY}')`), incompatRaw, 'S1-A: After walk + Bran +15g + autosave original raw save STILL verbatim');

    // Check Settings modal displays non-saving temporary session clearly
    await browser.tapSelector('#btn-dock-settings');
    await sleep(120);
    const settingsStatus = await browser.evalJS(`document.getElementById('settings-save-status')?.textContent || ''`);
    assert.ok(settingsStatus.includes('不会保存'), `S1-A: Settings clearly shows unsaved temp mode (got: ${settingsStatus})`);
    await browser.tapSelector('#ov-close');
    await sleep(100);

    // Reload -> original incompatible raw save STILL verbatim, sentinel keys untouched, app boots fresh in memory!
    await browser.goto(BASE_URL);
    await sleep(200);
    assert.equal(await browser.evalJS(`localStorage.getItem('${KEY}')`), incompatRaw, 'S1-A: After reload original raw save STILL verbatim');
    assert.equal(await browser.evalJS(`localStorage.getItem('forge-squad-v1')`), SENTINEL_MAIN, 'S1-A: forge-squad-v1 untouched');
    assert.equal(await browser.evalJS(`localStorage.getItem('gemini_feather_proto_v1')`), SENTINEL_R1, 'S1-A: gemini_feather_proto_v1 untouched');
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.licensed, false, 'S1-A: Reload returned to fresh temp session');
    assert.equal(snap.gold, 80, 'S1-A: Temp session gold did not overwrite original save');

    // S1-B: Corrupted JSON save -> preserved verbatim through actions & reload!
    const corruptRaw = '{bad_json_corrupted_payload!!!';
    await browser.evalJS(`localStorage.setItem('${KEY}', ${JSON.stringify(corruptRaw)})`);
    await browser.goto(BASE_URL);
    await sleep(200);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.tempSession, true, 'S1-B: Corrupted JSON enters temporary memory session');
    assert.equal(snap.persistReason, 'corrupted_json', 'S1-B: Exact persistReason = corrupted_json');
    await browser.tapSelector('#wlic-stamp');
    await sleep(850);
    await browser.tapSelector('#btn-dock-bag');
    await sleep(120);
    await browser.tapSelector('#bag-tab-weapons');
    await sleep(120);
    await browser.tapSelector('[data-equip-id="sw-shelf-pref"]');
    await sleep(120);
    await browser.tapSelector('#bag-done');
    await sleep(850);
    assert.equal(await browser.evalJS(`localStorage.getItem('${KEY}')`), corruptRaw, 'S1-B: Corrupted raw save untouched after actions & autosave');
    await browser.goto(BASE_URL);
    await sleep(200);
    assert.equal(await browser.evalJS(`localStorage.getItem('${KEY}')`), corruptRaw, 'S1-B: Corrupted raw save untouched after reload');
    assert.equal(await browser.evalJS(`localStorage.getItem('forge-squad-v1')`), SENTINEL_MAIN, 'S1-B: forge-squad-v1 untouched');

    // Explicit manual reset ("重开新进度") clears blocked flag & restores normal saving!
    await browser.tapSelector('#wlic-stamp');
    await sleep(120);
    await browser.tapSelector('#btn-dock-settings');
    await sleep(120);
    await browser.tapSelector('[data-act-i="2"]'); // '重开新进度'
    await sleep(160);
    await browser.tapSelector('#wlic-stamp');
    await sleep(180);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.tempSession, false, 'S1-B: Explicit user reset restores normal saveable session');
    assert.equal(snap.canSave, true, 'S1-B: canSave restored after explicit user reset');

    // S1-D: Normal fresh save + repairable v1 (`bag.slots: null`) BOTH persist normally!
    await browser.evalJS(`localStorage.removeItem('${KEY}')`);
    await browser.goto(BASE_URL);
    await sleep(180);
    await browser.tapSelector('#wlic-stamp');
    await sleep(160);
    await browser.walkByTouchTo(350, 202, { tol: 28, maxMs: 6000, label: 's1d-fresh-bran' });
    await sleep(120);
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(120);
    for (let h = 0; h < 3; h++) {
      await browser.tapSelector('#btn-bran-hit');
      await sleep(100);
    }
    if (await browser.evalJS(`Boolean(document.querySelector('#ov-close'))`)) {
      await browser.tapSelector('#ov-close');
    }
    await sleep(180);
    await browser.goto(BASE_URL);
    await sleep(200);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.licensed, true, 'S1-D: Normal fresh save persists licensed state');
    assert.equal(snap.gold, 95, 'S1-D: Normal fresh save persists +15g Bran repair');
    assert.equal(snap.canSave, true, 'S1-D: Normal v1 save remains saveable');

    // Repairable v1 (`bag.slots: null`)
    await browser.evalJS(`localStorage.setItem('${KEY}', JSON.stringify({
      version: 1,
      smith: { licensed: false, name: '艾拉', gender: 1 },
      gold: 188,
      ledger: [
        { id: 'init-0', seq: 0, delta: 0, balance: 80, kind: 'init', label: 'init', refId: null },
        { id: 'led-1', seq: 1, delta: 108, balance: 188, kind: 'test', label: 'valid', refId: 'r1' }
      ],
      bag: { capacity: 12, slots: null }
    }))`);
    await browser.goto(BASE_URL);
    await sleep(200);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.tempSession, false, 'S1-D: Repairable v1 is NOT treated as temp-only session');
    assert.equal(snap.canSave, true, 'S1-D: Repairable v1 remains saveable');
    assert.equal(Array.isArray(snap.bag.slots) && snap.bag.slots.length === 12, true, 'S1-D: bag.slots repaired');
    await browser.tapSelector('#wlic-stamp');
    await sleep(200);
    await browser.goto(BASE_URL);
    await sleep(200);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.licensed, true, 'S1-D: Repairable v1 persisted new actions cleanly');
    assert.equal(snap.gold, 188, 'S1-D: Repairable v1 preserved balance');

    // QuotaExceededError on setItem -> returns false cleanly with 0 uncaught errors!
    const quotaOk = await browser.evalJS(`(async () => {
      const { saveWorldState, isWorldStorageOk } = await import('./src/state.js');
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function() { throw new DOMException('Quota exceeded', 'QuotaExceededError'); };
      try {
        const res = saveWorldState();
        return { res, storageOk: isWorldStorageOk() };
      } finally {
        Storage.prototype.setItem = orig;
      }
    })()`);
    assert.equal(quotaOk.res, false, 'S1-C: QuotaExceededError returns false cleanly');
    assert.equal(quotaOk.storageOk, false, 'S1-C: QuotaExceededError marks storageOk false');

    const errs = browser.getErrors();
    assert.equal(errs.pageErrors.length, 0, `S1 pageErrors: ${errs.pageErrors.join('; ')}`);
    assert.equal(errs.consoleErrors.length, 0, `S1 consoleErrors: ${errs.consoleErrors.join('; ')}`);
    console.log('  ✅ PASS  S1-A/B/D + QuotaExceeded verified');
  } finally {
    await browser.close();
  }

  // S1-C (SecurityError blocked localStorage in isolated browser)
  const bSec = await launchTouchBrowser(9351);
  try {
    await bSec.setViewport(390, 844, 2);
    await bSec.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('Blocked', 'SecurityError'); } });`,
    });
    await bSec.goto(BASE_URL);
    await sleep(200);
    const snap = await bSec.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.storageOk, false, 'S1-C: SecurityError detected');
    assert.equal(snap.tempSession, true, 'S1-C: SecurityError sets tempSession true');
    assert.equal(snap.canSave, false, 'S1-C: SecurityError sets canSave false');
    await bSec.tapSelector('#wlic-stamp');
    await sleep(160);
    const errs = bSec.getErrors();
    assert.equal(errs.pageErrors.length, 0, `S1-C SecurityError pageErrors: ${errs.pageErrors.join('; ')}`);
    assert.equal(errs.consoleErrors.length, 0, `S1-C SecurityError consoleErrors: ${errs.consoleErrors.join('; ')}`);
    console.log('  ✅ PASS  S1-C blocked localStorage SecurityError verified');
  } finally {
    await bSec.close();
  }
}

async function runS2RealWalkSuite() {
  console.log('--- S2-A: Real Fresh Player Touch Walk + Live Overworld Wear + Reload + Capital Repair ---');
  const browser = await launchTouchBrowser(9352);
  try {
    await browser.setViewport(390, 844, 2);
    await browser.goto(BASE_URL); // LIVE ENEMIES (no ?noEnemies=1)!
    await sleep(180);

    // 1) Normal fresh player: stamp license, equip sw-shelf-pref (68/68)
    await browser.tapSelector('#wlic-stamp');
    await sleep(140);
    await browser.tapSelector('#btn-dock-bag');
    await sleep(120);
    await browser.tapSelector('#bag-tab-weapons');
    await sleep(120);
    await browser.tapSelector('[data-equip-id="sw-shelf-pref"]');
    await sleep(120);
    await browser.tapSelector('#bag-done');
    await sleep(120);

    let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.equippedWeaponId, 'sw-shelf-pref', 'S2-A: Equipped sw-shelf-pref');
    assert.equal(snap.leaderStats.wdur, 68, 'S2-A: Starts at 68/68 durability');

    // 2) Walk by REAL touch joystick out of shop -> North Gate -> Meadow slime pack (960, 2860)
    await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 's2a-exit-shop', stopOnAreaChange: true });
    await sleep(140);
    await browser.walkByTouchTo(1100, 3140, { tol: 38, maxMs: 8000, label: 's2a-to-gate' });
    await browser.walkByTouchTo(1100, 2940, { tol: 34, maxMs: 6000, label: 's2a-through-gate' });
    await browser.walkByTouchTo(960, 2860, { tol: 34, maxMs: 8000, label: 's2a-to-slimes' });

    // 3) Stand completely still (zero touch input!) and wait for real combat strike to wear the sword
    const tFight = Date.now();
    while (Date.now() - tFight < 12000) {
      snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
      if (snap.leaderStats.wdur < 68) break;
      await sleep(180);
    }
    const wornDur = snap.leaderStats.wdur;
    assert.ok(wornDur < 68 && wornDur >= 0, `S2-A: Real live combat wore sw-shelf-pref below 68 (got ${wornDur})`);
    assert.equal(snap.items['sw-shelf-pref'].currentDurability, wornDur, 'S2-A: Item currentDurability synced live with leader.wdur');

    // 4) IMMEDIATELY reload page (without moving after strike!) — verify exact worn durability survives!
    await browser.goto(BASE_URL);
    await sleep(220);
    const afterReload = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(afterReload.area, 'overworld', 'S2-A: Reload stayed in overworld');
    assert.equal(afterReload.equippedWeaponId, 'sw-shelf-pref', 'S2-A: Equipped sword preserved');
    // Note: enemy nearby could deal/take 1 additional hit right after reload, so reloaded dur must be <= wornDur and NEVER refilled to 68!
    assert.ok(afterReload.leaderStats.wdur <= wornDur && afterReload.leaderStats.wdur < 68, `S2-A: Reload preserved worn durability (expected <= ${wornDur}, got ${afterReload.leaderStats.wdur})`);
    assert.equal(afterReload.items['sw-shelf-pref'].currentDurability, afterReload.leaderStats.wdur, 'S2-A: Reloaded item durability matches leader.wdur');

    // Open Bag Weapons tab to confirm UI reflects worn durability (< 68, <= wornDur)
    await browser.tapSelector('#btn-dock-bag');
    await sleep(120);
    await browser.tapSelector('#bag-tab-weapons');
    await sleep(120);
    const uiCheck = await browser.evalJS(`({
      bagDurTxt: document.querySelector('[data-weapon-dur="sw-shelf-pref"]')?.textContent || '',
      curDur: window.__WORLD_TEST__.getSnapshot().items['sw-shelf-pref'].currentDurability,
    })`);
    const shownMatch = uiCheck.bagDurTxt.match(/^(\d+(?:\.\d+)?)\/68/);
    assert.ok(shownMatch, `S2-A: Bag UI displays worn durability format X/68 (got: ${uiCheck.bagDurTxt})`);
    const shownDur = Number(shownMatch[1]);
    assert.ok(shownDur < 68 && shownDur <= wornDur && uiCheck.curDur <= shownDur, `S2-A: Bag UI shows live worn durability (${shownDur}/68, live=${uiCheck.curDur}, initialWorn=${wornDur})`);
    await browser.tapSelector('#bag-done');
    await sleep(120);

    // 5) Walk south back through North Gate into Dawn Capital safe zone (y >= 3050) -> legitimate Dawn Capital repair!
    await browser.walkByTouchTo(1100, 2980, { tol: 36, maxMs: 7000, label: 's2a-back-gate' });
    await browser.walkByTouchTo(1100, 3140, { tol: 36, maxMs: 7000, label: 's2a-enter-capital' });
    await sleep(260);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.leaderStats.wdur, 68, 'S2-A: Returning to Dawn Capital safe zone legitimately repairs equipped sword to 68');
    assert.equal(snap.items['sw-shelf-pref'].currentDurability, 68, 'S2-A: Dawn Capital repair persisted to item currentDurability');

    await browser.goto(BASE_URL);
    await sleep(200);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.leaderStats.wdur, 68, 'S2-A: Repaired durability persists after reload');

    const errs = browser.getErrors();
    assert.equal(errs.pageErrors.length, 0, `S2-A pageErrors: ${errs.pageErrors.join('; ')}`);
    assert.equal(errs.consoleErrors.length, 0, `S2-A consoleErrors: ${errs.consoleErrors.join('; ')}`);
    console.log(`  ✅ PASS  S2-A real touch walk wear (68 -> ${wornDur} -> reload ${afterReload.leaderStats.wdur} -> Bag UI ${shownDur}/68 -> Dawn Capital 68) verified`);
  } finally {
    await browser.close();
  }
}

async function runS2EdgeCasesSuite() {
  console.log('--- S2-B: Edge Cases (Swap, 0-Durability, Unarmed, Non-Repair Interiors, Volcano 2x, Bran Escort + 6s Idle Write Guard) ---');
  const browser = await launchTouchBrowser(9353);
  try {
    await browser.setViewport(390, 844, 2);
    await browser.goto(BASE_URL);
    await sleep(160);

    // Prepare licensed base save
    await browser.tapSelector('#wlic-stamp');
    await sleep(140);

    // 1) Two-sword swap without cross-transfer + reload preservation (engine-positioned wild combat)
    const swapRes = await browser.evalJS(`(async () => {
      const { WorldEngine } = await import('./src/world-engine.js');
      const { getWorldState, mutateWorld, saveWorldState, loadWorldState } = await import('./src/state.js');
      const { applyItemDestination } = await import('./src/forge-tx.js');

      applyItemDestination('sw-shelf-pref', 'equip:smith');
      let e = new WorldEngine();
      e.enterArea('overworld', 960, 2860);
      // Wear Sword A (sw-shelf-pref) 2 points: 68 -> 66
      for (let i = 0; i < 1500 && e.sim.leader.wdur > 66; i++) e.step(1/60, { x: 0, y: 0 });
      const durA = getWorldState().items['sw-shelf-pref'].currentDurability;

      // Swap to Sword B (sw-starter-01) -> must start at 68, NOT 66!
      applyItemDestination('sw-starter-01', 'equip:smith');
      e.syncEquippedStats();
      const bStart = e.sim.leader.wdur;
      // Wear Sword B 1 point: 68 -> 67
      for (let i = 0; i < 1500 && e.sim.leader.wdur > 67; i++) e.step(1/60, { x: 0, y: 0 });
      const durB = getWorldState().items['sw-starter-01'].currentDurability;
      const aAfterB = getWorldState().items['sw-shelf-pref'].currentDurability;

      // Swap back to Sword A -> leader must restore durA (66), B remains durB (67)!
      applyItemDestination('sw-shelf-pref', 'equip:smith');
      e.syncEquippedStats();
      const aRestored = e.sim.leader.wdur;
      saveWorldState();
      loadWorldState();
      e = new WorldEngine();
      const s = getWorldState();
      return {
        durA, bStart, durB, aAfterB, aRestored,
        reloadedLeader: e.sim.leader.wdur,
        reloadedA: s.items['sw-shelf-pref'].currentDurability,
        reloadedB: s.items['sw-starter-01'].currentDurability,
      };
    })()`);
    assert.equal(swapRes.durA, 66, `S2-B swap: Sword A wore to 66 (got ${swapRes.durA})`);
    assert.equal(swapRes.bStart, 68, `S2-B swap: Sword B started fresh at 68 (got ${swapRes.bStart})`);
    assert.equal(swapRes.durB, 67, `S2-B swap: Sword B wore to 67 (got ${swapRes.durB})`);
    assert.equal(swapRes.aAfterB, 66, 'S2-B swap: Wearing Sword B did not alter Sword A');
    assert.equal(swapRes.aRestored, 66, 'S2-B swap: Swapping back restored Sword A exact durability 66');
    assert.equal(swapRes.reloadedLeader, 66, 'S2-B swap: Reload preserved leader wdur = 66');
    assert.equal(swapRes.reloadedA, 66, 'S2-B swap: Reload preserved Sword A = 66');
    assert.equal(swapRes.reloadedB, 67, 'S2-B swap: Reload preserved Sword B = 67');

    // 2) Durability 0 dull blade: stays 0 across reload, unequip/re-equip, and non-repair interiors (`mine`, `guild`)!
    const dullRes = await browser.evalJS(`(async () => {
      const { WorldEngine } = await import('./src/world-engine.js');
      const { getWorldState, mutateWorld, saveWorldState, loadWorldState } = await import('./src/state.js');
      const { applyItemDestination } = await import('./src/forge-tx.js');

      mutateWorld((st) => {
        st.items['sw-shelf-pref'].currentDurability = 0;
        st.items['sw-shelf-pref'].maxDurability = 68;
        st.location = { area: 'overworld', x: 960, y: 2860, facing: 1, overworldPos: { x: 960, y: 2860 }, lastReturnDoor: 'shopDoor' };
      });
      loadWorldState();
      let e = new WorldEngine();
      const wildZero = e.sim.leader.wdur;
      for (let i = 0; i < 60; i++) e.step(1/60, { x: 0, y: 0 });
      const afterWildSteps = e.sim.leader.wdur;

      // Enter mine interior & guild interior (non-repair areas) -> must stay 0!
      e.enterArea('mine');
      for (let i = 0; i < 20; i++) e.step(1/60, { x: 0, y: 0 });
      const inMineDur = getWorldState().items['sw-shelf-pref'].currentDurability;
      e.enterArea('guild');
      for (let i = 0; i < 20; i++) e.step(1/60, { x: 0, y: 0 });
      const inGuildDur = getWorldState().items['sw-shelf-pref'].currentDurability;

      // Swap away & swap back -> still 0!
      applyItemDestination('sw-starter-01', 'equip:smith');
      e.syncEquippedStats();
      applyItemDestination('sw-shelf-pref', 'equip:smith');
      e.syncEquippedStats();
      saveWorldState();
      loadWorldState();
      e = new WorldEngine();
      return {
        wildZero, afterWildSteps, inMineDur, inGuildDur,
        afterSwapAndReload: e.sim.leader.wdur,
        itemAfterReload: getWorldState().items['sw-shelf-pref'].currentDurability,
      };
    })()`);
    assert.equal(dullRes.wildZero, 0, 'S2-B dull: Loaded 0 durability sword stays 0');
    assert.equal(dullRes.afterWildSteps, 0, 'S2-B dull: Wild combat keeps dull blade at 0');
    assert.equal(dullRes.inMineDur, 0, 'S2-B dull: Entering mine does NOT magically repair');
    assert.equal(dullRes.inGuildDur, 0, 'S2-B dull: Entering guild does NOT magically repair');
    assert.equal(dullRes.afterSwapAndReload, 0, 'S2-B dull: Swap + reload keeps leader wdur = 0');
    assert.equal(dullRes.itemAfterReload, 0, 'S2-B dull: Swap + reload keeps item currentDurability = 0');

    // 3) Unarmed (`equippedWeaponId: null`): Infinity durability, zero mutation to warehouse swords!
    const unarmedRes = await browser.evalJS(`(async () => {
      const { WorldEngine } = await import('./src/world-engine.js');
      const { getWorldState, mutateWorld } = await import('./src/state.js');
      mutateWorld((st) => {
        if (st.items['sw-shelf-pref']) {
          st.items['sw-shelf-pref'].owner = 'warehouse';
          st.items['sw-shelf-pref'].currentDurability = 55;
        }
        st.smith.equippedWeaponId = null;
      });
      const e = new WorldEngine();
      e.enterArea('overworld', 960, 2860);
      for (let i = 0; i < 300; i++) e.step(1/60, { x: 0, y: 0 });
      return {
        isInf: e.sim.leader.wdur === Infinity && e.sim.leader.wmax === Infinity,
        shelfDur: getWorldState().items['sw-shelf-pref'].currentDurability,
      };
    })()`);
    assert.equal(unarmedRes.isInf, true, 'S2-B unarmed: Leader uses Infinity wdur/wmax');
    assert.equal(unarmedRes.shelfDur, 55, 'S2-B unarmed: Warehouse sword durability untouched');

    // 4) Volcano 2x wear + reload persistence (engine-positioned at volcano zone)
    const volcanoRes = await browser.evalJS(`(async () => {
      const { WorldEngine } = await import('./src/world-engine.js');
      const { getWorldState, mutateWorld, saveWorldState, loadWorldState } = await import('./src/state.js');
      const { applyItemDestination } = await import('./src/forge-tx.js');
      mutateWorld((st) => {
        st.items['sw-shelf-pref'].currentDurability = 68;
      });
      applyItemDestination('sw-shelf-pref', 'equip:smith');
      let e = new WorldEngine();
      // Place player next to the first live volcano enemy (y <= 780 is volcano zone -> heatWear = 2)
      const vMob = e.sim.ents.find((en) => !en.dead && en.y < 760);
      e.enterArea('overworld', vMob.x - 24, vMob.y);
      e.sim.leader.hp = 9999; e.sim.leader.maxHp = 9999;
      const before = e.sim.leader.wdur;
      for (let i = 0; i < 400 && e.sim.leader.wdur >= before; i++) e.step(1/60, { x: 0, y: 0 });
      const afterOneHit = e.sim.leader.wdur;
      const itemAfterHit = getWorldState().items['sw-shelf-pref'].currentDurability;
      saveWorldState();
      loadWorldState();
      e = new WorldEngine();
      return { zone: e.sim.zoneAt(vMob.x - 24, vMob.y).id, before, afterOneHit, itemAfterHit, reloaded: e.sim.leader.wdur };
    })()`);
    assert.equal(volcanoRes.zone, 'volcano', 'S2-B volcano: Confirmed inside volcano zone');
    assert.equal(volcanoRes.before - volcanoRes.afterOneHit, 2, `S2-B volcano: Single strike consumes 2x durability (${volcanoRes.before} -> ${volcanoRes.afterOneHit})`);
    assert.equal(volcanoRes.itemAfterHit, volcanoRes.afterOneHit, 'S2-B volcano: 2x wear synced to item');
    assert.equal(volcanoRes.reloaded, volcanoRes.afterOneHit, 'S2-B volcano: 2x wear survived reload');

    // 5) Bran escort West Bridge (Lea sword 0 wear) + Patch 77b1393 6s idle-write guard + move-again save!
    // Navigate to ?noEnemies=1 first so no live volcano/meadow RAF combat can save between localStorage injection and reload!
    await browser.goto(CAL_URL);
    await sleep(120);
    await browser.evalJS(`(() => {
      const raw = JSON.parse(localStorage.getItem('${KEY}'));
      raw.gold = 100;
      raw.initialGold = 80;
      raw.ledger = [
        { id: 'init-0', seq: 0, delta: 0, balance: 80, kind: 'init', label: 'init', refId: null },
        { id: 'led-1', seq: 1, delta: 20, balance: 100, kind: 'test', label: 'setup', refId: 'setup-1' },
      ];
      raw.items['sw-shelf-pref'].owner = 'sold:lea';
      raw.items['sw-shelf-pref'].currentDurability = 68;
      raw.items['sw-shelf-pref'].combatHits = 0;
      raw.lea.deliveredItemId = 'sw-shelf-pref';
      raw.lea.state = 'atShopCounter';
      raw.items['sw-starter-01'].owner = 'equipped:smith';
      raw.items['sw-starter-01'].currentDurability = 68;
      raw.smith.equippedWeaponId = 'sw-starter-01';
      raw.bran.state = 'atBridge';
      raw.bran.x = 512;
      raw.bran.y = 2328;
      raw.westCart = {
        tripNo: 1, discovered: true, escortActual: null, escortWeaponId: null,
        ropeCut: false, cleared: false, guardRepaired: false, guardRepairHits: 0,
        firstRewardLedgerId: null, cartX: 550, cartY: 2315,
      };
      raw.location = { area: 'overworld', x: 555, y: 2350, facing: 1, overworldPos: { x: 555, y: 2350 }, lastReturnDoor: 'shopDoor' };
      localStorage.setItem('${KEY}', JSON.stringify(raw));
    })()`);
    await browser.goto(CAL_URL);
    await sleep(200);
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(120);
    await browser.tapSelector('[data-start-escort="bran"]');

    const tBran = Date.now();
    let snap = null;
    while (Date.now() - tBran < 22000) {
      snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
      if (snap.westCart.cleared) break;
      await sleep(250);
    }
    assert.equal(snap.westCart.cleared, true, 'S2-B bridge: Bran cleared West Bridge');
    assert.equal(snap.westCart.escortActual, 'bran', 'S2-B bridge: Credited to Bran');
    assert.equal(snap.items['sw-shelf-pref'].currentDurability, 68, 'S2-B bridge: Lea sword durability untouched (68) during Bran escort');
    assert.equal(snap.items['sw-shelf-pref'].combatHits || 0, 0, 'S2-B bridge: Lea sword 0 combatHits during Bran escort');
    assert.equal(snap.gold, 145, 'S2-B bridge: +45g first clear bounty credited once (100 -> 145)');
    assert.equal(snap.notebook.memories.filter((m) => m.id === 'mem-bridge-trip-1').length, 1, 'S2-B bridge: Bridge memory recorded once');

    // Patch 77b1393: Spy localStorage.setItem over 6.2 full seconds of standing idle after West Bridge clears -> MUST BE 0 WRITES!
    await browser.evalJS(`(() => {
      window.__SET_COUNT__ = 0;
      window.__ORIG_SET__ = Storage.prototype.setItem;
      Storage.prototype.setItem = function(...args) {
        if (args[0] === '${KEY}') window.__SET_COUNT__ += 1;
        return window.__ORIG_SET__.apply(this, args);
      };
    })()`);
    await sleep(6200);
    const idleWrites = await browser.evalJS(`window.__SET_COUNT__`);
    assert.equal(idleWrites, 0, `S2-B idle-write guard (77b1393): Expected 0 writes during 6.2s idle after West Bridge clear (got ${idleWrites})`);

    // Now move player via touch joystick -> writes MUST resume cleanly and persist!
    await browser.walkByTouchTo(585, 2410, { tol: 22, maxMs: 5000, label: 's2b-move-after-idle' });
    await sleep(750);
    const afterMoveWrites = await browser.evalJS(`(() => {
      const c = window.__SET_COUNT__;
      Storage.prototype.setItem = window.__ORIG_SET__;
      return c;
    })()`);
    assert.ok(afterMoveWrites >= 1, `S2-B idle-write guard (77b1393): Moving again resumed saving (writes=${afterMoveWrites})`);

    // Reload -> verify position, +45g bounty (no duplicate!), and memory all persisted!
    await browser.goto(CAL_URL);
    await sleep(200);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.gold, 145, 'S2-B bridge reload: Bounty stayed 145g (no duplicate)');
    assert.equal(snap.notebook.memories.filter((m) => m.id === 'mem-bridge-trip-1').length, 1, 'S2-B bridge reload: Memory remained unique');
    assert.ok(snap.y >= 2380, `S2-B bridge reload: Moved position persisted (y=${snap.y})`);

    const errs = browser.getErrors();
    assert.equal(errs.pageErrors.length, 0, `S2-B pageErrors: ${errs.pageErrors.join('; ')}`);
    assert.equal(errs.consoleErrors.length, 0, `S2-B consoleErrors: ${errs.consoleErrors.join('; ')}`);
    console.log('  ✅ PASS  S2-B edge cases (two-sword swap, 0-durability dull blade, unarmed Infinity, mine/guild non-repair, volcano 2x wear, Bran escort, 6.2s idle-write guard) verified');
  } finally {
    await browser.close();
  }
}

await runS1Suite();
await runS2RealWalkSuite();
await runS2EdgeCasesSuite();
console.log('  ✅ PASS  ALL S1 & S2 Save-Durability Regression Checks PASSED (0 errors)');
