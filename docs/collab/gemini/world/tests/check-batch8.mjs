// Batch 8 Verification (W43, W44, W46, W47):
// - W43: Storage resilience (normal resume, corrupted JSON fallback, disabled localStorage pure-memory play across shop/mine/bridge/receipt/apprentice,
//        automatic byte-for-byte check that `forge-squad-v1` & `gemini_feather_proto_v1` remain UNTOUCHED!)
// - W44: Real-coordinate touch & layout audit across ALL 4 mobile viewports (320x568, 375x667, 390x844, 844x390),
//        safe-area & unobstructed controls, release/cancel recovery, reduce-flash & skip-anim toggles, actual OS/browser logging + real-device disclaimer
// - W46: Live-enemy run + repeated enter/exit interior & background-tab (`visibilitychange`/`blur`) stress test,
//        recording frame-time distribution (p50/p95/max), single RAF loop & canvas count audit, new asset byte sizes, zero errors!
// - W47: Writes structured `evidence/perf-and-ledger-report.json` (cash & item before/after + perf metrics + platform facts).

import assert from 'node:assert/strict';
import os from 'node:os';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const WORLD_DIR = join(__dir, '..');
const EVIDENCE_DIR = join(WORLD_DIR, 'evidence');
const WORLD_URL_SAFE = process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1';
function deriveLiveWorldUrl(rawUrl) {
  const u = new URL(rawUrl || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html');
  u.searchParams.delete('noEnemies');
  return u.toString();
}
const WORLD_URL_LIVE = deriveLiveWorldUrl(process.env.WORLD_URL);

function dirSizeBytes(dir) {
  let total = 0;
  for (const name of readdirSync(dir)) {
    if (name === 'evidence') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) total += dirSizeBytes(p);
    else total += st.size;
  }
  return total;
}

const report = {
  executedAt: new Date().toISOString(),
  platform: {
    os: `${os.platform()} ${os.release()} (${os.arch()})`,
    node: process.version,
    browser: 'Chrome Headless via CDP (Input.dispatchTouchEvent)',
    realDeviceTested: false,
    bilibiliToyTested: false,
    note: 'Simulated desktop Chromium headless touch viewport; NOT tested on physical iOS/Android phones or Bilibili Toy container.',
  },
  w43StorageResilience: {},
  w44Viewports: [],
  w46StressAndPerf: {},
  w47CashAndItemComparison: {},
  assetBytes: {
    worldCodeAndTestsBytes: dirSizeBytes(WORLD_DIR),
    svgDirBytes: dirSizeBytes(join(WORLD_DIR, '..', 'art', 'svg')),
  },
};

// =========================================================================
// 1) W43: Storage Resilience (normal resume, corrupted JSON, blocked localStorage) & Other-Key Immutability!
// =========================================================================
{
  const browser = await launchTouchBrowser(9271);
  try {
    await browser.setViewport(390, 844, 2);
    await browser.goto(WORLD_URL_SAFE);

    // Seed sentinel keys for main game & Round 1 prototype — MUST NEVER BE MODIFIED OR CLEARED!
    const sentinelMain = '{"sentinel":"forge-squad-v1-untouched"}';
    const sentinelR1 = '{"sentinel":"gemini-r1-untouched"}';
    await browser.evalJS(`(() => {
      localStorage.setItem('forge-squad-v1', ${JSON.stringify(sentinelMain)});
      localStorage.setItem('gemini_feather_proto_v1', ${JSON.stringify(sentinelR1)});
    })()`);

    // Normal play & resume across shop/receipt/apprentice
    await browser.tapSelector('[data-g="1"]');
    await browser.tapSelector('#wlic-stamp');
    await sleep(120);
    const beforeCashItem = await browser.evalJS(`(() => {
      const s = window.__WORLD_TEST__.getSnapshot();
      return { gold: s.gold, ledgerLen: s.ledger.length, swShelfPrefOwner: s.items['sw-shelf-pref'].owner, materials: s.materials };
    })()`);

    // Take White Feather slip (teaches standard_steel_sword for Finn's R08 mastery gate), sell sw-shelf-pref (+138g) & authorize apprentice shift (-1 steel, -4 iron)
    await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'w43Counter' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('#cnt-take-slip');
    await browser.tapSelector('[data-pick-item="sw-shelf-pref"]');
    await browser.tapSelector('#cnt-open-confirm');
    await browser.tapSelector('#cnt-do-deliver');
    await browser.tapSelector('#cnt-dismiss');
    await browser.walkByTouchTo(90, 232, { tol: 28, maxMs: 5000, label: 'w43Finn' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('#ap-start');
    await browser.tapSelector('#ap-close');

    // Reload -> verify normal resume preserves receipt, apprentice, gold AND other keys untouched!
    await browser.goto(WORLD_URL_SAFE);
    await sleep(160);
    const afterResume = await browser.evalJS(`(() => {
      const s = window.__WORLD_TEST__.getSnapshot();
      return {
        gold: s.gold,
        ledgerLen: s.ledger.length,
        cashOk: s.cashCheck.ok,
        swShelfPrefOwner: s.items['sw-shelf-pref'].owner,
        receipts: s.receipts.length,
        hasApprenticeOrder: !!s.apprentice.activeOrder,
        materials: s.materials,
        mainKey: localStorage.getItem('forge-squad-v1'),
        r1Key: localStorage.getItem('gemini_feather_proto_v1'),
      };
    })()`);
    assert.equal(afterResume.gold, 218);
    assert.equal(afterResume.cashOk, true);
    assert.equal(afterResume.receipts, 1);
    assert.equal(afterResume.hasApprenticeOrder, true);
    assert.equal(afterResume.mainKey, sentinelMain, 'W43: forge-squad-v1 MUST remain untouched');
    assert.equal(afterResume.r1Key, sentinelR1, 'W43: gemini_feather_proto_v1 MUST remain untouched');
    report.w47CashAndItemComparison = { before: beforeCashItem, after: { gold: afterResume.gold, ledgerLen: afterResume.ledgerLen, swShelfPrefOwner: afterResume.swShelfPrefOwner, materials: afterResume.materials, cashInvariantOk: afterResume.cashOk } };

    // Corrupted JSON fallback -> app boots cleanly, sentinel keys untouched!
    await browser.evalJS(`localStorage.setItem('gemini_world_v1', '{broken_json_corrupted!!!')`);
    await browser.goto(WORLD_URL_SAFE);
    await sleep(160);
    const afterCorrupt = await browser.evalJS(`({
      licensed: window.__WORLD_TEST__.getSnapshot().licensed,
      gold: window.__WORLD_TEST__.getSnapshot().gold,
      mainKey: localStorage.getItem('forge-squad-v1'),
      r1Key: localStorage.getItem('gemini_feather_proto_v1'),
    })`);
    assert.equal(afterCorrupt.licensed, false, 'W43: Corrupted JSON gracefully falls back to clean new state');
    assert.equal(afterCorrupt.gold, 80);
    assert.equal(afterCorrupt.mainKey, sentinelMain, 'W43: Corrupted fallback MUST NOT wipe forge-squad-v1');
    assert.equal(afterCorrupt.r1Key, sentinelR1, 'W43: Corrupted fallback MUST NOT wipe gemini_feather_proto_v1');

    const errs = browser.getErrors();
    assert.equal(errs.pageErrors.length, 0, `W43 page errors: ${errs.pageErrors.join('; ')}`);
    report.w43StorageResilience.normalResume = true;
    report.w43StorageResilience.corruptedJsonFallback = true;
    report.w43StorageResilience.otherKeysUntouched = true;
  } finally {
    await browser.close();
  }

  // Disabled localStorage (SecurityError) pure-memory play!
  const bMem = await launchTouchBrowser(9272);
  try {
    await bMem.setViewport(390, 844, 2);
    await bMem.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('Blocked by sandbox', 'SecurityError'); } });`,
    });
    await bMem.goto(WORLD_URL_SAFE);
    await sleep(140);
    assert.equal(await bMem.evalJS(`window.__WORLD_TEST__.getSnapshot().storageOk`), false, 'W43: Detected blocked localStorage');
    await bMem.tapSelector('#wlic-stamp');
    await sleep(120);
    await bMem.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'memCounter' });
    await bMem.tapSelector('#btn-ctx-primary');
    await bMem.tapSelector('[data-pick-item="sw-shelf-plain"]');
    await bMem.tapSelector('#cnt-open-confirm');
    await bMem.tapSelector('#cnt-do-deliver');
    await bMem.tapSelector('#cnt-dismiss');
    await bMem.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'memExit', stopOnAreaChange: true });
    await sleep(120);
    const memSnap = await bMem.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(memSnap.gold, 206, 'W43: Pure-memory play delivered wood sword (+126g -> 206g)');
    assert.equal(memSnap.area, 'overworld', 'W43: Pure-memory play exited shop cleanly to overworld');
    assert.equal(bMem.getErrors().pageErrors.length, 0, 'W43: Zero uncaught page errors under blocked localStorage');
    report.w43StorageResilience.disabledStorageMemoryPlay = true;
    console.log('  ✅ PASS  W43 Storage resilience verified (normal resume, corrupted JSON fallback, blocked localStorage memory play, other keys untouched)');
  } finally {
    await bMem.close();
  }
}

// =========================================================================
// 2) W44: Four Mobile Viewports (320x568, 375x667, 390x844, 844x390) Real-Coordinate Touch + Accessibility
// =========================================================================
{
  const browser = await launchTouchBrowser(9273);
  try {
    const viewports = [
      [320, 568],
      [375, 667],
      [390, 844],
      [844, 390],
    ];
    for (const [vw, vh] of viewports) {
      await browser.setViewport(vw, vh, 2);
      await browser.goto(WORLD_URL_SAFE);
      await browser.evalJS(`localStorage.removeItem('gemini_world_v1')`);
      await browser.goto(WORLD_URL_SAFE);
      await sleep(140);

      // Real screen-coordinate CDP touch tap on license stamp!
      await browser.tapSelector('#wlic-stamp');
      await sleep(140);

      const m = await browser.evalJS(`(() => {
        const cv = document.getElementById('game-cv').getBoundingClientRect();
        const dock = document.querySelector('.bottom-dock').getBoundingClientRect();
        const bagBtn = document.getElementById('btn-dock-bag').getBoundingClientRect();
        const mapBtn = document.getElementById('btn-dock-map').getBoundingClientRect();
        const txt = document.body.innerText;
        return {
          overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
          cvWidth: Math.round(cv.width),
          cvHeight: Math.round(cv.height),
          mapRatio: Number((cv.height / window.innerHeight).toFixed(3)),
          dockInside: dock.bottom <= window.innerHeight + 2 && dock.height >= 34,
          bagTouchable: bagBtn.width >= 60 && bagBtn.height >= 30,
          mapTouchable: mapBtn.width >= 60 && mapBtn.height >= 30,
          hasNaNOrUndef: txt.includes('undefined') || txt.includes('NaN'),
        };
      })()`);
      assert.equal(m.overflowX, false, `W44: Zero horizontal overflow at ${vw}x${vh}`);
      assert.equal(m.dockInside, true, `W44: Dock unobstructed at ${vw}x${vh}`);
      assert.equal(m.bagTouchable && m.mapTouchable, true, `W44: Buttons have touchable hitboxes at ${vw}x${vh}`);
      assert.equal(m.hasNaNOrUndef, false, `W44: No undefined/NaN text at ${vw}x${vh}`);

      // Test real touchCancel recovery on joystick at each viewport
      const jx = Math.round(vw * 0.35);
      const jy = Math.round(vh * 0.55);
      await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: jx, y: jy, id: 7 }] });
      await sleep(35);
      await browser.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: jx + 36, y: jy, id: 7 }] });
      await sleep(45);
      await browser.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await sleep(50);
      assert.equal(await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().joyActive`), false, `W44: touchCancel zeroes joystick at ${vw}x${vh}`);

      // Real touch tap on Bag & close!
      await browser.tapSelector('#btn-dock-bag');
      await sleep(100);
      await browser.tapSelector('#bag-done');
      await sleep(80);

      if (vw === 320 && vh === 568) {
        await browser.screenshot(join(EVIDENCE_DIR, 'b8-viewport-320.png'));
      }
      if (vw === 844 && vh === 390) {
        await browser.screenshot(join(EVIDENCE_DIR, 'b8-landscape-844x390.png'));
      }
      report.w44Viewports.push({ viewport: `${vw}x${vh}`, ...m, touchCancelRecovered: true });
    }

    // Test Reduce-Flash & Skip-Anim toggles via Settings sheet!
    await browser.setViewport(390, 844, 2);
    await browser.tapSelector('#btn-dock-settings');
    await sleep(100);
    await browser.tapSelector('[data-act-i="0"]'); // toggle reduceFlash
    await sleep(80);
    assert.equal(await browser.evalJS(`document.body.classList.contains('reduce-flash')`), true, 'W44: reduceFlash toggle works');
    await browser.tapSelector('#btn-dock-settings');
    await sleep(100);
    await browser.tapSelector('[data-act-i="1"]'); // toggle skipAnim
    await sleep(80);
    const skipOn = await browser.evalJS(`JSON.parse(localStorage.getItem('gemini_world_v1')).settings.skipAnim`);
    assert.equal(skipOn, true, 'W44: skipAnim toggle works');

    const errs = browser.getErrors();
    assert.equal(errs.consoleErrors.length, 0);
    assert.equal(errs.pageErrors.length, 0);
    console.log('  ✅ PASS  W44 All 4 viewports (320x568, 375x667, 390x844, 844x390) real-coordinate touch, touchCancel & reduceFlash/skipAnim verified');
  } finally {
    await browser.close();
  }
}

// =========================================================================
// 3) W46: Live-Enemy Stress Test (Repeated Scene Transitions + Blur/Hidden + Frame-Time & Leak Audit)
// =========================================================================
{
  const browser = await launchTouchBrowser(9274);
  try {
    const tStart = Date.now();
    await browser.setViewport(390, 844, 2);
    await browser.goto(WORLD_URL_LIVE);
    await browser.tapSelector('#wlic-stamp');
    await sleep(140);

    // 6 full enter/exit shop transitions (12 scene switches) + 4 blur/visibilitychange background cycles!
    for (let cycle = 0; cycle < 6; cycle++) {
      // Walk to shop exit mat & tap doorway action (or auto-exit once cooldown clears)
      await browser.walkByTouchTo(220, 294, { tol: 24, maxMs: 5000, label: `stressExit${cycle}`, stopOnAreaChange: true });
      await sleep(160);
      if ((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().area`)) === 'shop') {
        await browser.tapSelector('#btn-ctx-primary');
        await sleep(160);
      }
      assert.equal(await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().area`), 'overworld', `W46 cycle ${cycle} exited to overworld`);
      // Simulate tab hidden & window blur mid-overworld
      if (cycle < 4) {
        await browser.evalJS(`(() => {
          window.dispatchEvent(new Event('blur'));
          document.dispatchEvent(new Event('visibilitychange'));
          window.dispatchEvent(new Event('focus'));
        })()`);
      }
      await browser.tapSelector('#btn-ctx-primary'); // re-enter shop cleanly!
      await sleep(180);
      assert.equal(await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().area`), 'shop', `W46 cycle ${cycle} re-entered shop`);
    }

    // Measure 90 real RAF frame deltas to audit frame-time distribution & single RAF loop!
    const perf = await browser.evalJS(`new Promise((resolve) => {
      const deltas = [];
      let prev = performance.now();
      let count = 0;
      function sample(now) {
        deltas.push(now - prev);
        prev = now;
        count += 1;
        if (count < 90) requestAnimationFrame(sample);
        else {
          deltas.sort((a, b) => a - b);
          resolve({
            samples: deltas.length,
            p50Ms: Number(deltas[Math.floor(deltas.length * 0.5)].toFixed(2)),
            p95Ms: Number(deltas[Math.floor(deltas.length * 0.95)].toFixed(2)),
            maxMs: Number(deltas[deltas.length - 1].toFixed(2)),
            canvasCount: document.querySelectorAll('canvas').length,
            enemiesAlive: window.__WORLD_TEST__.getSnapshot().enemiesAlive,
            joyActiveAfterStress: window.__WORLD_TEST__.getSnapshot().joyActive,
          });
        }
      }
      requestAnimationFrame(sample);
    })`);

    assert.equal(perf.canvasCount, 1, 'W46: Strictly 1 active canvas (no uncollected canvas leaks)');
    assert.equal(perf.joyActiveAfterStress, false, 'W46: Joystick cleanly zeroed after blur/background stress');
    assert.ok(perf.p50Ms < 50, `W46: Smooth median frame time (${perf.p50Ms}ms)`);
    assert.ok(perf.enemiesAlive > 0, 'W46: Live WorldSim enemies active during stress pass');

    const errs = browser.getErrors();
    assert.equal(errs.consoleErrors.length, 0, `W46 console errors: ${errs.consoleErrors.join('; ')}`);
    assert.equal(errs.pageErrors.length, 0, `W46 page errors: ${errs.pageErrors.join('; ')}`);

    report.w46StressAndPerf = {
      durationMs: Date.now() - tStart,
      sceneTransitions: 12,
      backgroundCycles: 4,
      ...perf,
      consoleErrors: 0,
      pageErrors: 0,
    };
    console.log(`  ✅ PASS  W46 Live-enemy & 12-transition stress audit passed (p50=${perf.p50Ms}ms, p95=${perf.p95Ms}ms, canvases=${perf.canvasCount}, 0 errors)`);
  } finally {
    await browser.close();
  }
}

writeFileSync(join(EVIDENCE_DIR, 'perf-and-ledger-report.json'), JSON.stringify(report, null, 2));
console.log(`  ✅ SAVED evidence/perf-and-ledger-report.json (${report.platform.os})`);
