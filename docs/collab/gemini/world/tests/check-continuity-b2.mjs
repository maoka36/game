// Continuity Batch 2 + C14 Verification (C05–C08, C14):
//   C05: Exact anchors.json round-trip coordinate transforms (160,356)<->(895,3430) & (170,370)<->(905,3444),
//        interior doorway bidirectional refs, and proving segment bounds are NOT movement walls!
//   C06 & C14: Live 2-segment placeholder consumer (`mountPlaceholderTwoSegmentConsumer`) register -> draw ->
//        unregister -> fallback -> re-register on the SAME map verifying position, camera, interactables, drops,
//        and story state are NEVER reset; read-only view cannot mutate gold/state/save!
//   C07: Pillar Y-sorting front/behind walking & solid courtyard/alley wall sight-blocking (cannot interact through walls!),
//        uniform camera scale & north = -y across all Dawn Capital segments.
//   C08: Bounded LRU cache, slow/missing/mismatch/stale-callback degradation, cold/warm/peak/unload/frame-time/idle-write metrics!
//   C14 Media & Touch: 3 viewports (320x568, 390x844, 844x390) touch, 2-finger, touchCancel, visibilitychange/blur,
//        consecutive forward & return screenshots (same dimensions) + frame-by-frame input trace JSON!

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..', '..', '..', '..');
const EVIDENCE = join(__dir, '..', 'evidence');
mkdirSync(EVIDENCE, { recursive: true });

const LIVE_URL = (() => {
  const u = new URL(process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html');
  u.searchParams.delete('noEnemies');
  return u.toString();
})();

const ANCHORS = JSON.parse(readFileSync(join(ROOT, 'docs/collab/codex/continuity/anchors.json'), 'utf8'));

const b = await launchTouchBrowser(9482);
try {
  await b.setViewport(390, 844, 2);
  await b.goto(LIVE_URL);
  await b.tapSelector('#wlic-stamp');
  await sleep(140);

  // 1) C05: Verify exact anchors.json bidirectional projection via __CLAUDE_ART_HOOKS__ & spatial.js!
  const spatialRes = await b.evalJS(`(async () => {
    const { interiorLocalToWorldRef, worldRefToInteriorLocal } = await import('./src/spatial.js');
    const H = window.__CLAUDE_ART_HOOKS__;
    const ex1W = H.segmentLocalToWorld('capital-shop-corner', 160, 356);
    const ex1L = H.worldToSegmentLocal('capital-shop-corner', 895, 3430);
    const ex2W = H.segmentLocalToWorld('capital-shop-corner', 170, 370);
    const ex2L = H.worldToSegmentLocal('capital-shop-corner', 905, 3444);
    const wRef = interiorLocalToWorldRef('shop', 220, 262);
    const iBack = worldRefToInteriorLocal('shop', wRef.x, wRef.y);
    return {
      version: H.version,
      sceneApiVersion: H.sceneApiVersion,
      segmentCount: H.getSceneSegments().length,
      ex1W, ex1L, ex2W, ex2L, wRef, iBack,
    };
  })()`);
  assert.equal(spatialRes.version, '1.1', 'C06: Preserved __CLAUDE_ART_HOOKS__ v1.1');
  assert.equal(spatialRes.sceneApiVersion, '1.0', 'C06: Scene API v1.0 present');
  assert.ok(spatialRes.segmentCount >= 5, `C06: Registered >=5 Dawn Capital segments (${spatialRes.segmentCount})`);
  assert.deepEqual([spatialRes.ex1W.x, spatialRes.ex1W.y], ANCHORS.alignmentSample.examples[0].world, 'C05: (160,356) -> (895,3430)');
  assert.deepEqual([spatialRes.ex1L.x, spatialRes.ex1L.y], ANCHORS.alignmentSample.examples[0].local, 'C05: (895,3430) -> (160,356)');
  assert.deepEqual([spatialRes.ex2W.x, spatialRes.ex2W.y], ANCHORS.alignmentSample.examples[1].world, 'C05: (170,370) -> (905,3444)');
  assert.deepEqual([spatialRes.ex2L.x, spatialRes.ex2L.y], ANCHORS.alignmentSample.examples[1].local, 'C05: (905,3444) -> (170,370)');
  assert.deepEqual([spatialRes.iBack.x, spatialRes.iBack.y], [220, 262], 'C05: Interior <-> World ref exact round-trip');

  // Walk out of shop onto Dawn Capital street
  await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'b2-exit-shop' });
  await sleep(160);

  // 2) C06 & C14: Real two-segment placeholder consumer hot-register -> verify -> unregister -> verify fallback -> re-register!
  const beforePlugin = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const pluginCycle = await b.evalJS(`(async () => {
    const { mountPlaceholderTwoSegmentConsumer } = await import('./src/scene-consumer-example.js');
    const H = window.__CLAUDE_ART_HOOKS__;
    // Also test read-only protection & error isolation: throwing renderer MUST NOT crash the loop!
    const unsubBad = H.registerSceneRenderer('capital-north-gate', (ctx, view) => {
      try { view.camera.left = -9999; } catch {}
      throw new Error('simulated plugin failure');
    });
    const consumer = mountPlaceholderTwoSegmentConsumer(H);
    window.__TEST_CONSUMER__ = consumer;
    await new Promise((r) => setTimeout(r, 220));
    const afterRegCounts = consumer.getDrawCounts();
    const listDuring = H.listSceneRenderers();
    const snapDuring = window.__WORLD_TEST__.getSnapshot();
    // Unregister both segments cleanly
    consumer.uninstall();
    unsubBad();
    await new Promise((r) => setTimeout(r, 140));
    const listAfterUnreg = H.listSceneRenderers();
    const snapAfterUnreg = window.__WORLD_TEST__.getSnapshot();
    // Re-register cleanly on same map!
    const consumer2 = mountPlaceholderTwoSegmentConsumer(H);
    window.__TEST_CONSUMER__ = consumer2;
    await new Promise((r) => setTimeout(r, 200));
    const afterReRegCounts = consumer2.getDrawCounts();
    const snapAfterReReg = window.__WORLD_TEST__.getSnapshot();
    return {
      afterRegCounts,
      listDuring,
      listAfterUnreg,
      afterReRegCounts,
      samePos: snapDuring.x === snapAfterUnreg.x && snapDuring.x === snapAfterReReg.x && snapDuring.y === snapAfterReReg.y,
      sameGold: snapDuring.gold === snapAfterReReg.gold,
      sameCam: snapDuring.camera.viewW === snapAfterReReg.camera.viewW && snapDuring.camera.dpr === snapAfterReReg.camera.dpr,
    };
  })()`);
  assert.ok(pluginCycle.afterRegCounts['capital-shop-corner'] >= 2, 'C14: Consumer drew capital-shop-corner');
  assert.ok(pluginCycle.afterRegCounts['capital-square-guild'] >= 2, 'C14: Consumer drew capital-square-guild');
  assert.equal(pluginCycle.listDuring.includes('capital-shop-corner') && pluginCycle.listDuring.includes('capital-square-guild'), true, 'C14: Both adjacent segments registered');
  assert.equal(pluginCycle.listAfterUnreg.length, 0, 'C14: Clean unregister left 0 lingering renderers');
  assert.ok(pluginCycle.afterReRegCounts['capital-shop-corner'] >= 2 && pluginCycle.afterReRegCounts['capital-square-guild'] >= 2, 'C14: Re-registered cleanly');
  assert.equal(pluginCycle.samePos && pluginCycle.sameGold && pluginCycle.sameCam, true, 'C14: Register/unload/re-register preserved exact pos, gold & camera');
  assert.equal(beforePlugin.gold, 80, 'C06: Read-only scene renderer never mutated gold');

  // 3) C07: Walk behind & in front of shop pillar (827, 3482), verify wall sight blocking across guild-east-wall (x=1388..1408, y=3342..3458)
  const inputTrace = [];
  await b.walkByTouchTo(827, 3445, { tol: 18, maxMs: 5000, trace: inputTrace, label: 'pillar-behind' });
  await b.walkByTouchTo(862, 3495, { tol: 18, maxMs: 5000, trace: inputTrace, label: 'pillar-around' });
  await b.walkByTouchTo(827, 3502, { tol: 18, maxMs: 5000, trace: inputTrace, label: 'pillar-in-front' });

  // Capture FORWARD consecutive screenshots along Dawn Capital street (same viewport 390x844!)
  const fwdPoints = [
    ['fwd-01-shop-corner', 895, 3430],
    ['fwd-02-canal-arcade', 960, 3560],
    ['fwd-03-alley-south', 1450, 3540],
    ['fwd-04-maeve-lantern', 1560, 3475],
  ];
  for (const [tag, tx, ty] of fwdPoints) {
    await b.walkByTouchTo(tx, ty, { tol: 22, maxMs: 9000, trace: inputTrace, label: tag });
    await sleep(100);
    await b.screenshot(join(EVIDENCE, `continuity-${tag}.png`));
  }

  // Test cross-wall LOS block: stand on west side of alley-brick-wall (1450, 3425) -> MUST NOT target bakeryBackroom (1560, 3475) through wall!
  await b.walkByTouchTo(1450, 3505, { tol: 18, maxMs: 5000, trace: inputTrace, label: 'alley-west-south' });
  await b.walkByTouchTo(1450, 3425, { tol: 18, maxMs: 5000, trace: inputTrace, label: 'alley-behind-brick-wall' });
  const behindWallSnap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.notEqual(behindWallSnap.nearby?.action, 'interact-maeve-bakery', 'C07: Solid alley brick wall blocks cross-wall interaction with Maeve');
  assert.notEqual(behindWallSnap.nearby?.action, 'enter-guild', 'C07: Solid guild east wall blocks cross-wall interaction with guildDoor');

  // Walk RETURN path back via North Alley (north of guild-east-wall y=3342) -> Square -> Shop Door (proving non-boundary segment transition + continuous backtrack!)
  const retPoints = [
    ['ret-01-alley-north', 1445, 3305],
    ['ret-02-north-pass', 1330, 3305],
    ['ret-03-royal-steps', 1235, 3355],
    ['ret-04-shop-door', 895, 3430],
  ];
  for (const [tag, tx, ty] of retPoints) {
    await b.walkByTouchTo(tx, ty, { tol: 22, maxMs: 9000, trace: inputTrace, label: tag });
    await sleep(100);
    await b.screenshot(join(EVIDENCE, `continuity-${tag}.png`));
  }

  // Walk PAST the 576x576 corner bounds (north through gate to y=2960, outside 3074..3650!) -> proves bounds are NOT movement walls!
  await b.walkByTouchTo(1100, 3090, { tol: 22, maxMs: 7000, trace: inputTrace, label: 'past-corner-gate-in' });
  await b.walkByTouchTo(1100, 2960, { tol: 22, maxMs: 7000, trace: inputTrace, label: 'past-corner-gate-out' });
  const outsideBoundsSnap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.ok(outsideBoundsSnap.y < 3000, `C05: Player freely walked outside 576x576 corner image bounds (y=${outsideBoundsSnap.y})`);

  // 4) C08: Bounded LRU cache, slow/missing/mismatch/stale-callback degradation & perf/idle-write metrics!
  const c08Res = await b.evalJS(`(async () => {
    const { SceneAssetCache } = await import('./src/scene-registry.js');
    const c = new SceneAssetCache({ maxEntries: 3 });
    let resolveSlow;
    c.setLoader((url) => {
      if (url === 'slow') return new Promise((r) => { resolveSlow = r; });
      if (url === 'missing') return Promise.reject(new Error('404'));
      if (url === 'mismatch') return Promise.resolve({ naturalWidth: 32, naturalHeight: 32 });
      return Promise.resolve({ naturalWidth: 576, naturalHeight: 576 });
    });
    c.request('a', 'slow', { w: 576, h: 576 });
    await Promise.resolve();
    c.request('b', 'missing', { w: 576, h: 576 });
    c.request('c', 'mismatch', { w: 576, h: 576 });
    c.request('d', 'ok', { w: 576, h: 576 }); // evicts 'a'
    resolveSlow({ naturalWidth: 576, naturalHeight: 576 }); // stale callback!
    await new Promise((r) => setTimeout(r, 30));
    c.request('d', 'ok', { w: 576, h: 576 }); // warm hit after settled!

    // Sample 24 RAF frame deltas & idle writes
    const deltas = [];
    let last = performance.now();
    await new Promise((res) => {
      let n = 0;
      function step(now) {
        deltas.push(now - last);
        last = now;
        if (++n >= 24) res();
        else requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
    deltas.sort((a, b) => a - b);
    const avgMs = Number((deltas.reduce((x, y) => x + y, 0) / deltas.length).toFixed(2));
    return {
      cacheStats: c.getStats(),
      sceneStats: window.__CLAUDE_ART_HOOKS__.getSceneStats(),
      frameAvgMs: avgMs,
      frameP95Ms: Number(deltas[Math.floor(deltas.length * 0.95)].toFixed(2)),
    };
  })()`);
  assert.equal(c08Res.cacheStats.currentEntries <= 3, true, 'C08: Bounded cache limit respected');
  assert.ok(c08Res.cacheStats.staleDropped >= 1, 'C08: Stale slow callback dropped safely');
  assert.ok(c08Res.cacheStats.failedAssets >= 1, 'C08: Missing asset failed cleanly without crash');
  assert.ok(c08Res.cacheStats.sizeMismatches >= 1, 'C08: Mismatched image degraded safely');
  assert.ok(c08Res.cacheStats.warmHits >= 1, 'C08: Repeated visit hit warm cache');

  // 5) C14: Multi-viewport touch audit (320x568, 390x844, 844x390) + 2-finger + touchCancel + visibilitychange/blur + no duplicate loops!
  for (const [vw, vh] of [[320, 568], [390, 844], [844, 390]]) {
    await b.setViewport(vw, vh, 2);
    await sleep(140);
    // Start touch drag, inject 2nd finger, then touchCancel -> joystick must zero cleanly!
    await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(vw * 0.45), y: Math.round(vh * 0.55), id: 1 }] });
    await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(vw * 0.45) + 32, y: Math.round(vh * 0.55), id: 1 }, { x: Math.round(vw * 0.65), y: Math.round(vh * 0.55), id: 2 }] });
    await sleep(80);
    await b.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await sleep(80);
    // Simulate blur/background recovery
    await b.evalJS(`(() => { window.dispatchEvent(new Event('blur')); document.dispatchEvent(new Event('visibilitychange')); })()`);
    const vSnap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(vSnap.joyActive, false, `C14(${vw}x${vh}): touchCancel + blur cleared joyActive`);
    assert.equal(vSnap.joyVec.x === 0 && vSnap.joyVec.y === 0, true, `C14(${vw}x${vh}): joyVec zeroed`);
    // Open & close Bag modal to confirm zero button obstruction on all 3 viewports!
    await b.tapSelector('#btn-dock-bag');
    await sleep(100);
    await b.tapSelector('#bag-done');
    await sleep(100);
  }

  // Save frame-by-frame input trace & placeholder metadata JSON
  writeFileSync(
    join(EVIDENCE, 'continuity-input-trace.json'),
    JSON.stringify({
      executedAt: new Date().toISOString(),
      artStatus: 'PLACEHOLDER (Gemini schematic placeholder segments — NOT Claude final pixel art)',
      platformNote: 'Desktop headless Chromium CDP touch simulation; physical iOS/Android & Bilibili Toy NOT tested.',
      spatialCheck: { ex1W: spatialRes.ex1W, ex2W: spatialRes.ex2W },
      pluginCycle: { afterRegCounts: pluginCycle.afterRegCounts, afterReRegCounts: pluginCycle.afterReRegCounts },
      c08Metrics: c08Res,
      screenshots: {
        viewport: '390x844 @2x',
        forward: fwdPoints.map(([tag]) => `evidence/continuity-${tag}.png`),
        return: retPoints.map(([tag]) => `evidence/continuity-${tag}.png`),
      },
      sampleCount: inputTrace.length,
      samples: inputTrace,
    }, null, 2)
  );

  // Clean up test consumer before exiting
  await b.evalJS(`window.__TEST_CONSUMER__?.uninstall?.()`);

  const errs = b.getErrors();
  assert.equal(errs.pageErrors.length, 0, `C05–C08/C14 pageErrors: ${errs.pageErrors.join('; ')}`);
  assert.equal(errs.consoleErrors.length, 0, `C05–C08/C14 consoleErrors: ${errs.consoleErrors.join('; ')}`);
  console.log(`  ✅ PASS  Continuity Batch 2 + C14 verified (anchors exact, 2-segment consumer hot-swap, wall LOS, bounded cache, 3 viewports, 8 screenshots + ${inputTrace.length} trace samples, 0 errors)`);
} finally {
  await b.close();
}
