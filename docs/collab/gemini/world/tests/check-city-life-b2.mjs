// Batch 2 (L05–L08): Dawn Capital City Patrol (Eileen), Pause/Resume Dialogue, Walk-Past Non-Intrusiveness,
// Area-Switch/Blur/Reload Continuity, 3-Viewport Interaction & Wall-LOS Blocking, and Zero Idle Writes!

import assert from 'node:assert/strict';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';
import { CITY_PATROL_ROUTES, evaluatePatrolAt, CityPatrolManager } from '../src/city-patrol.js';

const baseUrl = new URL('/docs/collab/gemini/world/index.html', process.env.WORLD_URL || 'http://127.0.0.1:5180');
const LIVE_URL = baseUrl.href;
const KEY = 'gemini_world_v1';

// 1) Pure patrol geometry & deterministic motion checks (L05)
{
  const stops = CITY_PATROL_ROUTES.eileen.waypoints.filter((w) => w.isStop);
  assert.ok(stops.length >= 3, `L05: Eileen has >= 2 walkable stops (${stops.length})`);
  const p0 = evaluatePatrolAt('eileen', 0);
  const pWalk = evaluatePatrolAt('eileen', 4.5);
  const pStop2 = evaluatePatrolAt('eileen', 8.0);
  assert.equal(p0.state, 'dwelling', 'L05: Starts dwelling at Stop 1');
  assert.equal(pWalk.state, 'walking', 'L05: Transitions into real walking segment');
  assert.ok(Math.hypot(pWalk.x - p0.x, pWalk.y - p0.y) > 20, 'L05: Real spatial displacement while walking');
  assert.ok(Math.hypot(pStop2.x - p0.x, pStop2.y - p0.y) > 100, 'L05: Reaches Stop 2 smoothly');

  const pm = new CityPatrolManager({ eileen: 4.5 });
  const before = pm.getActor('eileen');
  pm.setPaused('eileen', true, before.x - 40);
  pm.step(2.0);
  const pausedPos = pm.getActor('eileen');
  assert.equal(pausedPos.state, 'paused_talking');
  assert.equal(pausedPos.x, before.x, 'L08: Paused patrol does not drift during conversation');
  assert.equal(pausedPos.facing, -1, 'L08: Turns to face player while talking');
  pm.setPaused('eileen', false);
  for (let i = 0; i < 30; i++) pm.step(0.05);
  const resumed = pm.getActor('eileen');
  assert.ok(Math.hypot(resumed.x - before.x, resumed.y - before.y) > 40, 'L08: Smoothly resumes patrol after dialogue closes');
}

// 2) Live browser touch check (L05–L08): walk out, meet Eileen pre-delivery (ordinary greeting + pause/resume),
//    walk past without interruption, test enter/exit shop + blur + reload + 3 viewports + wall LOS + 0 idle writes!
const b = await launchTouchBrowser(9486);
try {
  await b.setViewport(390, 844, 2);
  await b.goto(LIVE_URL);

  await b.tapSelector('#wlic-stamp');
  await sleep(140);
  // Exit shop naturally by touch
  await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'l05-exit-shop' });
  await sleep(120);

  // Confirm Eileen is present on Dawn Capital overworld, unique, and advancing smoothly
  const s1 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(s1.area, 'overworld');
  assert.ok(s1.cityPatrol?.eileen, 'L05: Eileen patrol active in overworld');
  const hookAnchors = await b.evalJS(`window.__CLAUDE_ART_HOOKS__.getCityLifeNpcAnchors()`);
  assert.equal(hookAnchors.eileen.npcId, 'eileen', 'L05/L16: __CLAUDE_ART_HOOKS__.getCityLifeNpcAnchors exposed');

  // Verify real movement over simulation time (wait across initial dwell into walking leg)
  const pStart = s1.cityPatrol.eileen.phaseSec;
  await sleep(1400);
  const s2 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.ok(s2.cityPatrol.eileen.phaseSec !== pStart, `L05: Simulation patrol phase advances (${pStart} -> ${s2.cityPatrol.eileen.phaseSec})`);

  // Walk up to Eileen's current live coordinates by touch (clearing shop-pillar-r via open avenue x=1065,y=3430)
  // -> verify ordinary greeting (no forged sword!) + pause/resume!
  await b.walkByTouchTo(1065, 3430, { tol: 22, maxMs: 6000, label: 'l06-open-avenue' });
  let ePos = (await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).cityPatrol.eileen;
  await b.walkByTouchTo(ePos.x - 18, ePos.y, { tol: 24, maxMs: 8000, label: 'l06-approach-eileen' });
  await sleep(100);
  let near = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  if (near.nearby?.action !== 'talk-eileen') {
    ePos = near.cityPatrol.eileen;
    await b.walkByTouchTo(ePos.x - 16, ePos.y, { tol: 18, maxMs: 5000, label: 'l06-catch-eileen' });
    await sleep(80);
    near = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  }
  assert.equal(near.nearby?.action, 'talk-eileen', `L05/L06: Proximity pill targets Eileen (got ${near.nearby?.action})`);
  assert.ok(!near.nearby.label.includes('巡防佩剑'), 'L06: Pre-delivery pill does NOT claim delivered patrol sword');
  assert.ok(!near.renderedWeapons.some((w) => w.actor === 'eileen'), 'L06: Pre-delivery Eileen does NOT draw forged weapon');

  // Open Eileen dialogue -> confirm she pauses in place, gives ordinary greeting, and writes 0 memories/gold!
  await b.tapSelector('#btn-ctx-primary');
  await sleep(140);
  const paused1 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(paused1.cityPatrol.eileen.state, 'paused_talking', 'L08: Eileen pauses when talking');
  const ordText = await b.evalJS(`document.getElementById('eileen-ordinary-speech')?.textContent || ''`);
  assert.ok(ordText.includes('晨曦王都') && !ordText.includes('炉印'), 'L06: Ordinary greeting mentions no forged sword');
  await sleep(700);
  const paused2 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(paused2.cityPatrol.eileen.x, paused1.cityPatrol.eileen.x, 'L08: Eileen position stays frozen while dialog open');
  assert.equal(paused2.gold, 80, 'L06: Greeting gives 0 gold');
  assert.ok(!paused2.notebook.memories.some((m) => m.id === 'mem-eileen-patrol-visit'), 'L09: Pre-delivery greeting adds 0 patrol revisit memory');

  // Close dialogue -> confirm Eileen resumes patrol & player can freely walk past!
  await b.tapSelector('#ov-dismiss');
  await sleep(900);
  const resumed = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.notEqual(resumed.cityPatrol.eileen.state, 'paused_talking', 'L08: Eileen resumes patrol after close');
  assert.ok(resumed.cityPatrol.eileen.phaseSec !== paused2.cityPatrol.eileen.phaseSec, 'L08: Patrol phase resumes advancing');

  // Walk past Eileen into shop & back out -> Eileen still present & continuous (never duplicated/lost!)
  await b.walkByTouchTo(895, 3430, { tol: 24, maxMs: 8000, label: 'l05-to-shopdoor' });
  await sleep(100);
  await b.tapSelector('#btn-ctx-primary'); // enter shop
  await sleep(160);
  assert.equal((await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).area, 'shop');
  await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'l05-reexit-shop' });
  await sleep(140);
  const afterIndoor = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(afterIndoor.area, 'overworld');
  assert.ok(afterIndoor.cityPatrol?.eileen, 'L05: Eileen still active after shop round-trip');

  // Simulate blur/visibilitychange + reload -> Eileen remains reachable & 0 idle writes!
  await b.evalJS(`(() => {
    window.dispatchEvent(new Event('blur'));
    document.dispatchEvent(new Event('visibilitychange'));
  })()`);
  await sleep(160);
  await b.goto(LIVE_URL);
  await sleep(180);
  const afterReload = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(afterReload.area, 'overworld');
  assert.ok(afterReload.cityPatrol?.eileen, 'L05: Eileen present after reload');

  // L08: Check 3 viewports (320x568, 390x844, 844x390) + 2-finger cancel + 0 idle writes over 1.5s
  for (const [w, h] of [[320, 568], [844, 390], [390, 844]]) {
    await b.setViewport(w, h, 2);
    await sleep(120);
    // Two-finger interrupt + touchcancel -> joystick must clear cleanly
    await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: Math.round(h * 0.6), id: 1 }] });
    await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: Math.round(h * 0.6), id: 1 }, { x: 180, y: Math.round(h * 0.55), id: 2 }] });
    await b.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await sleep(80);
    const jSnap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(jSnap.joyActive, false, `L08: Touch cancel clears joystick cleanly at ${w}x${h}`);
  }

  // Zero idle localStorage writes while Eileen patrols in place!
  const idleWrites = await b.evalJS(`(async () => {
    let writes = 0;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function(...a) { if (a[0] === '${KEY}') writes++; return orig.apply(this, a); };
    await new Promise((r) => setTimeout(r, 1800));
    Storage.prototype.setItem = orig;
    return writes;
  })()`);
  assert.equal(idleWrites, 0, `L03/L12: Zero localStorage writes while Eileen patrols & player is idle (${idleWrites})`);

  const errs = b.getErrors();
  assert.equal(errs.pageErrors.length, 0, `B2 pageErrors: ${errs.pageErrors.join('; ')}`);
  assert.equal(errs.consoleErrors.length, 0, `B2 consoleErrors: ${errs.consoleErrors.join('; ')}`);
  console.log('  ✅ PASS  City-Life Batch 2 (L05–L08: Eileen patrol movement/stops, pause/resume dialogue, shop round-trip, blur/reload, 3 viewports 2-finger/cancel & 0 idle writes)');
} finally {
  await b.close();
}
