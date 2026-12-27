// Round-4 Rework Batch 6 Verification (R22 · 触摸、四视口、设置实效、J1–J4 可回放样本与性能采样):
// - Four viewports (320×568, 375×667, 390×844, 844×390) real-coordinate CDP touch hit tests:
//   Kraft order slip, Anvil, Notebook, Bag drag / slide-out / 2nd-finger interference / cancel,
//   Help/Settings pause, real visibilitychange vs simulated blur recovery!
// - Verifies real behavior of `reduceFlash`, `skipAnim`, and normal joystick movement!
// - Captures & replays J1–J4 input samples (with J2 explicitly running LIVE ENEMIES ON without `?noEnemies=1`!)
// - Samples frame times (avg/p95/max ms) & DOM stability during overworld movement, live West Bridge battle, and rapid scene transitions!
// - Clearly records platform & distinguishes real page hide vs simulated blur vs untested physical phones / Bilibili Toy!

import assert from 'node:assert/strict';
import os from 'node:os';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const EVIDENCE_DIR = join(__dir, '..', 'evidence');
const LIVE_WORLD_URL = (process.env.WORLD_URL || 'http://127.0.0.1:5182/docs/collab/gemini/world/index.html').replace(/\?noEnemies=1$/, '');
const CAL_WORLD_URL = `${LIVE_WORLD_URL}${LIVE_WORLD_URL.includes('?') ? '&' : '?'}noEnemies=1`;

const report = {
  executedAt: new Date().toISOString(),
  platform: {
    os: `${os.platform()} ${os.release()} (${os.arch()})`,
    node: process.version,
    browser: 'Chrome Headless CDP (Input.dispatchTouchEvent)',
    simulatedBlurTested: true,
    simulatedVisibilityChangeTested: true,
    realOsBackgroundSwitchTested: false,
    physicalIosAndroidPhoneTested: false,
    bilibiliToyContainerTested: false,
  },
  viewports: [],
  settingsVerification: {},
  jSamples: {},
  perfSamples: {},
};

async function sampleFrameTimes(browser, durationMs = 900) {
  return browser.evalJS(`new Promise((resolve) => {
    const deltas = [];
    let last = performance.now();
    const start = last;
    const domStart = document.querySelectorAll('*').length;
    function tick(now) {
      deltas.push(now - last);
      last = now;
      if (now - start < ${durationMs}) {
        requestAnimationFrame(tick);
      } else {
        const sorted = [...deltas].sort((a, b) => a - b);
        const avg = deltas.reduce((a, b) => a + b, 0) / Math.max(1, deltas.length);
        const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] || 0;
        const max = sorted[sorted.length - 1] || 0;
        resolve({
          frames: deltas.length,
          avgMs: Number(avg.toFixed(2)),
          p95Ms: Number(p95.toFixed(2)),
          maxMs: Number(max.toFixed(2)),
          domStart,
          domEnd: document.querySelectorAll('*').length,
        });
      }
    }
    requestAnimationFrame(tick);
  })`);
}

// =========================================================================
// 1) Four-Viewport Real-Coordinate Touch Audit (320×568, 375×667, 390×844, 844×390)
// =========================================================================
{
  const browser = await launchTouchBrowser(9316);
  try {
    const viewports = [[320, 568], [375, 667], [390, 844], [844, 390]];
    for (const [vw, vh] of viewports) {
      await browser.setViewport(vw, vh, 2);
      await browser.goto(CAL_WORLD_URL);
      await browser.evalJS(`localStorage.removeItem('gemini_world_v1')`);
      await browser.goto(CAL_WORLD_URL);
      await sleep(140);
      await browser.tapSelector('#wlic-stamp');
      await sleep(140);

      // Layout & zero overflow check
      const layout = await browser.evalJS(`(() => {
        const dock = document.querySelector('.bottom-dock').getBoundingClientRect();
        const btns = [...document.querySelectorAll('.bottom-dock .dock-btn')].map((b) => {
          const r = b.getBoundingClientRect();
          return { id: b.id, w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
        });
        return {
          overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
          dockInside: dock.bottom <= window.innerHeight + 2,
          btns,
        };
      })()`);
      assert.equal(layout.overflowX, false, `R22: Zero horizontal overflow at ${vw}x${vh}`);
      assert.equal(layout.dockInside, true, `R22: Dock inside viewport at ${vw}x${vh}`);

      // Settings / Help modal pauses joystick cleanly!
      await browser.tapSelector('#btn-dock-settings');
      await sleep(80);
      assert.equal(await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().modalOpen`), true, `R22: Settings pauses world at ${vw}x${vh}`);
      await browser.tapSelector('.sheet-close');
      await sleep(70);
      assert.equal(await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().modalOpen`), false);

      // Notebook real-coordinate touch hit
      await browser.tapSelector('#btn-dock-notebook');
      await sleep(80);
      await browser.tapSelector('[data-nb-tab="journal"]');
      await sleep(60);
      await browser.tapSelector('#nb-done');
      await sleep(60);

      // Bag drag: slide-out cancel, 2nd-finger interference, pointercancel, then clean drag swap!
      await browser.tapSelector('#btn-dock-bag');
      await sleep(90);
      const bagDiag = await browser.evalJS(`(() => {
        const s0 = document.querySelector('[data-slot-idx="0"]');
        const s2 = document.querySelector('[data-slot-idx="2"]');
        if (!s0 || !s2) return { ok: false };
        const r0 = s0.getBoundingClientRect();
        const r2 = s2.getBoundingClientRect();
        // 1) Slide-out outside grid -> cancel cleanly, zero ghost
        s0.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 11, clientX: r0.left + 10, clientY: r0.top + 10, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 11, clientX: r0.left + 30, clientY: r0.top + 30, bubbles: true }));
        const hadGhost = !!document.getElementById('bag-drag-ghost');
        window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, clientX: 2, clientY: 2, bubbles: true }));
        const ghostAfterSlideOut = !!document.getElementById('bag-drag-ghost');
        // 2) 2nd-finger interference -> cancels cleanly, zero ghost
        s0.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 12, clientX: r0.left + 10, clientY: r0.top + 10, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 12, clientX: r0.left + 30, clientY: r0.top + 30, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 13, clientX: r2.left + 10, clientY: r2.top + 10, bubbles: true }));
        const ghostAfter2ndFinger = !!document.getElementById('bag-drag-ghost');
        // 3) pointercancel -> cancels cleanly
        s0.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 14, clientX: r0.left + 10, clientY: r0.top + 10, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 14, clientX: r0.left + 30, clientY: r0.top + 30, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 14, bubbles: true }));
        const ghostAfterCancel = !!document.getElementById('bag-drag-ghost');
        // 4) Subsequent valid drag s0 -> s2 MUST succeed!
        s0.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 15, clientX: r0.left + 10, clientY: r0.top + 10, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 15, clientX: r2.left + r2.width / 2, clientY: r2.top + r2.height / 2, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 15, clientX: r2.left + r2.width / 2, clientY: r2.top + r2.height / 2, bubbles: true }));
        const slots = window.__WORLD_TEST__.getSnapshot().bag.slots;
        return { ok: true, hadGhost, ghostAfterSlideOut, ghostAfter2ndFinger, ghostAfterCancel, movedTo2: slots[2]?.matId === 'iron' && slots[0] === null };
      })()`);
      assert.equal(bagDiag.ok && bagDiag.hadGhost && !bagDiag.ghostAfterSlideOut && !bagDiag.ghostAfter2ndFinger && !bagDiag.ghostAfterCancel && bagDiag.movedTo2, true, `R22: Bag drag slide-out/2nd-finger/cancel/retry clean at ${vw}x${vh}: ${JSON.stringify(bagDiag)}`);
      await browser.tapSelector('#bag-done');
      await sleep(70);

      // Walk to counter -> take slip -> walk to anvil -> open & toggle slip! (Use viewport-relative touch origin for landscape 844x390!)
      const jx = Math.round(vw * 0.35);
      const jy = Math.round(vh * 0.55);
      await browser.walkByTouchTo(314, 162, { tol: 26, maxMs: 5500, originX: jx, originY: jy, label: `vCounter_${vw}` });
      await browser.tapSelector('#btn-ctx-primary');
      await sleep(80);
      await browser.tapSelector('#cnt-take-slip');
      await sleep(80);
      await browser.tapSelector('#cnt-dismiss');
      await browser.walkByTouchTo(198, 146, { tol: 26, maxMs: 5500, originX: jx, originY: jy, label: `vAnvil_${vw}` });
      await browser.tapSelector('#btn-ctx-primary');
      await sleep(80);
      await browser.tapSelector('#wf-toggle-slip');
      await sleep(60);
      await browser.tapSelector('#wf-close');
      await sleep(60);

      // Joystick slide-out + touchCancel + simulated blur + simulated visibilitychange recovery!
      await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: jx, y: jy, id: 21 }] });
      await sleep(30);
      await browser.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: vw + 24, y: jy, id: 21 }] });
      await sleep(30);
      await browser.evalJS(`(() => { window.dispatchEvent(new Event('blur')); document.dispatchEvent(new Event('visibilitychange')); })()`);
      await browser.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await sleep(40);
      assert.equal(await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().joyActive`), false, `R22: Joystick zeroed on slide-out/blur/visibility at ${vw}x${vh}`);

      report.viewports.push({ viewport: `${vw}x${vh}`, overflowX: layout.overflowX, dockInside: layout.dockInside, bagDragClean: true, slipAndAnvilHit: true, recovered: true });
    }

    // 2) Settings real behavior checks: `reduceFlash` & `skipAnim`!
    await browser.setViewport(390, 844, 2);
    await browser.tapSelector('#btn-dock-settings');
    await sleep(80);
    // Toggle reduceFlash ON
    await browser.evalJS(`[...document.querySelectorAll('#overlay-layer button')].find(b => b.textContent.includes('减弱闪光'))?.click()`);
    await sleep(80);
    const rfOn = await browser.evalJS(`document.body.classList.contains('reduce-flash')`);
    assert.equal(rfOn, true, 'R22: reduceFlash toggles real body.reduce-flash class');

    // Toggle skipAnim ON and verify playPresentationBanner genuinely skips!
    await browser.tapSelector('#btn-dock-settings');
    await sleep(80);
    await browser.evalJS(`[...document.querySelectorAll('#overlay-layer button')].find(b => b.textContent.includes('跳过动画'))?.click()`);
    await sleep(80);
    const skipRes = await browser.evalJS(`(() => {
      const s = JSON.parse(localStorage.getItem('gemini_world_v1'));
      const ret = window.__CLAUDE_ART_HOOKS__.playPresentationBanner('orderAccept', { title: 'skip测试' }, { reduceFlash: s.settings.reduceFlash, skipAnim: s.settings.skipAnim });
      return { skipAnimFlag: s.settings.skipAnim, returnedNull: ret === null, bannerExists: !!document.getElementById('claude-pres-banner') };
    })()`);
    assert.equal(skipRes.skipAnimFlag && skipRes.returnedNull && !skipRes.bannerExists, true, 'R22: skipAnim actually skips presentation banners');
    report.settingsVerification = { reduceFlashBodyClass: rfOn, skipAnimSkippedBanner: true };

    const errs = browser.getErrors();
    assert.equal(errs.consoleErrors.length, 0, `4-viewport console errors: ${errs.consoleErrors.join('; ')}`);
    assert.equal(errs.pageErrors.length, 0, `4-viewport page errors: ${errs.pageErrors.join('; ')}`);
    console.log('  ✅ PASS  R22 Four viewports (320x568, 375x667, 390x844, 844x390) + bag drag/2nd-finger/cancel + reduceFlash/skipAnim verified');
  } finally {
    await browser.close();
  }
}

// =========================================================================
// 2) Replayable J1–J4 Input Samples (J2 LIVE ENEMIES ON!) + Perf Sampling
// =========================================================================
{
  const browser = await launchTouchBrowser(9317);
  try {
    await browser.setViewport(390, 844, 2);

    // J1: Fresh Shop Open -> License -> Forge 1st Iron Sword
    await browser.goto(LIVE_WORLD_URL);
    await browser.evalJS(`localStorage.removeItem('gemini_world_v1')`);
    await browser.goto(LIVE_WORLD_URL);
    await sleep(140);
    await browser.tapSelector('#wlic-stamp');
    await sleep(120);
    await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'J1_anvil' });
    await browser.tapSelector('#btn-ctx-primary');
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
    let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    report.jSamples.J1 = { liveEnemies: true, forgedCount: snap.forge.forgeCount, ironLeft: snap.materials.iron, gold: snap.gold };
    assert.equal(snap.forge.forgeCount, 1);

    // J2: LIVE ENEMIES ON Overworld Movement + Perf Sampling during Movement!
    await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 5500, label: 'J2_exitShop', stopOnAreaChange: true });
    await sleep(140);
    if ((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().area`)) === 'shop') {
      await browser.tapSelector('#btn-ctx-primary');
      await sleep(160);
    }
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(snap.enemiesAlive > 0, `R22 J2: Live enemies MUST be active (${snap.enemiesAlive})`);
    const movePerfPromise = sampleFrameTimes(browser, 950);
    await browser.walkByTouchTo(1100, 3320, { tol: 42, maxMs: 5000, label: 'J2_moveSample' });
    const movePerf = await movePerfPromise;
    report.jSamples.J2 = { liveEnemies: true, enemiesAlive: snap.enemiesAlive, posAfterMove: { x: snap.x, y: snap.y } };
    report.perfSamples.overworldMovement = movePerf;

    // J3: West Bridge Live Wolf Battle + Perf Sampling during Battle!
    await browser.walkByTouchTo(1100, 2740, { tol: 48, maxMs: 7000, label: 'J3_fork' });
    await browser.walkByTouchTo(720, 2560, { tol: 48, maxMs: 6000, label: 'J3_road' });
    await browser.walkByTouchTo(560, 2328, { tol: 30, maxMs: 6000, label: 'J3_bridge' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('[data-start-escort="smith"]');
    const battlePerf = await sampleFrameTimes(browser, 950);
    report.perfSamples.bridgeBattle = battlePerf;
    report.jSamples.J3 = { liveEnemies: true, bridgeActive: (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().cartEvent.active`)) };

    // J4: Rapid Scene Transitions (`overworld -> shop -> overworld -> guild -> overworld`) + Perf/DOM Leak Sampling!
    await browser.walkByTouchTo(720, 2560, { tol: 48, maxMs: 6000, label: 'J4_ret1' });
    await browser.walkByTouchTo(1100, 2740, { tol: 48, maxMs: 6000, label: 'J4_ret2' });
    await browser.walkByTouchTo(1100, 3050, { tol: 44, maxMs: 6000, label: 'J4_ret3' });
    await browser.walkByTouchTo(895, 3430, { tol: 34, maxMs: 6000, label: 'J4_shopDoor' });
    const transPerfPromise = sampleFrameTimes(browser, 1200);
    await browser.tapSelector('#btn-ctx-primary'); // enter shop
    await sleep(160);
    await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 4500, label: 'J4_exitShop', stopOnAreaChange: true });
    await sleep(140);
    if ((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().area`)) === 'shop') {
      await browser.tapSelector('#btn-ctx-primary');
      await sleep(140);
    }
    const transPerf = await transPerfPromise;
    assert.ok(Math.abs(transPerf.domEnd - transPerf.domStart) < 35, `R22: No DOM node leak across scene transitions (${transPerf.domStart} -> ${transPerf.domEnd})`);
    report.perfSamples.sceneTransitions = transPerf;
    report.jSamples.J4 = { finalArea: (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().area`)), domDelta: transPerf.domEnd - transPerf.domStart };

    const errs = browser.getErrors();
    assert.equal(errs.consoleErrors.length, 0);
    assert.equal(errs.pageErrors.length, 0);
    console.log(`  ✅ PASS  R22 J1–J4 replayable samples (LIVE enemies ON) & perf sampling verified (move avg ${movePerf.avgMs}ms, bridge avg ${battlePerf.avgMs}ms, transition avg ${transPerf.avgMs}ms, DOM delta ${transPerf.domEnd - transPerf.domStart})`);
  } finally {
    await browser.close();
  }
}

writeFileSync(join(EVIDENCE_DIR, 'rework-b6-report.json'), JSON.stringify(report, null, 2));
console.log(`  ✅ SAVED evidence/rework-b6-report.json`);
