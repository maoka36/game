// Batch 1 Verification (W01–W06):
// - Real WorldSim B1–B3 wall/river/ridge blocking checks
// - Real CDP touch license flow (choose Ella, stamp) + reload skips license
// - Walk inside Blacksmith Shop -> exit door -> Dawn Capital (895,3430) with ZERO bounce-back
// - Touch-cancel & blur zeroing verification
// - Walk FULL Route J1 by real CDP Input.dispatchTouchEvent touch joystick, saving trace evidence & screenshots!

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { launchTouchBrowser, sleep, HOST_ENV } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..', '..', '..', '..');
const EVIDENCE = join(__dir, '..', 'evidence');
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1';

mkdirSync(EVIDENCE, { recursive: true });

// Part A: Verify B1–B3 & J1–J4 terrain math on real WorldSim
const plan = JSON.parse(readFileSync(join(ROOT, 'docs/collab/world-routes.json'), 'utf8'));
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' });
try {
  const { WorldSim } = await vite.ssrLoadModule('/src/sim/world.ts');
  const { Forge, newSave } = await vite.ssrLoadModule('/src/sim/state.ts');
  for (const b of plan.blocks) {
    const s = newSave();
    s.worldPos = { x: b.start[0], y: b.start[1] };
    const sim = new WorldSim(new Forge(s));
    sim.ents = [];
    sim.moveX = b.vector[0];
    sim.moveY = b.vector[1];
    for (let i = 0; i < b.steps60Hz; i++) sim.step(1 / 60);
    const v = sim.leader[b.axis];
    assert.ok(Math.abs(v - (b.min ?? b.max)) < 0.01, `${b.id} failed boundary: ${v}`);
  }
  console.log('  ✅ PASS  W05 WorldSim B1 (wall) / B2 (river) / B3 (ridge) blocking verified');
} finally {
  await vite.close();
}

// Part B: Real headless Chrome touch verification of W01–W06 + Route J1
const browser = await launchTouchBrowser(9261);
const j1Trace = [];
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(WORLD_URL);

  // W01–W02: New progress opens short license picker; ZERO free inputs; tap Female (Ella) & stamp!
  const freeInputs = await browser.evalJS(`document.querySelectorAll('input,textarea,[contenteditable]').length`);
  assert.equal(freeInputs, 0, 'License must have zero free-text inputs');
  await browser.tapSelector('[data-g="1"]');
  await browser.tapSelector('[data-nm="艾拉"]');
  await browser.tapSelector('#wlic-stamp');
  await sleep(220);

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.licensed, true);
  assert.equal(snap.smithName, '艾拉');
  assert.equal(snap.smithGender, 1);
  assert.equal(snap.area, 'shop', 'Starts walkable inside blacksmith shop');
  await browser.screenshot(join(EVIDENCE, 'b1-shop-ella.png'));

  // W01: Reload MUST resume directly in shop without showing license modal again!
  await browser.goto(WORLD_URL);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.licensed, true);
  assert.equal(snap.modalOpen, false, 'Second load resumes playable immediately');
  assert.equal(snap.area, 'shop');

  // W04: Touch drag inside shop + touchCancel zeroes velocity cleanly!
  await browser.touchDrag(195, 460, 145, 430, 260, true);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.joyActive, false, 'touchCancel must release joystick');
  assert.equal(snap.joyVec.x === 0 && snap.joyVec.y === 0, true, 'touchCancel must zero velocity');

  // W03: Walk south inside shop to door -> exit onto Dawn Capital shopDoor (895,3430), ZERO bounce-back!
  await browser.walkByTouchTo(220, 305, { tol: 18, maxMs: 5000, trace: j1Trace, label: 'shopDoorInside', stopOnAreaChange: true });
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  if (snap.area === 'shop') {
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(200);
  }
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.area, 'overworld', 'Exited shop onto Dawn Capital');
  assert.ok(Math.hypot(snap.x - 895, snap.y - 3430) < 30, `Expected outside shopDoor (~895,3430), got (${snap.x},${snap.y})`);

  // Wait 600ms to confirm ZERO bounce-back into shop!
  await sleep(600);
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).area, 'overworld', 'Must not bounce back into shop');

  // W05 & W06: Walk FULL Route J1 by real CDP Input.dispatchTouchEvent!
  const j1 = plan.routes.find((r) => r.id === 'J1');
  // Start from shopDoor -> walk all remaining waypoints of J1!
  const walkKeys = j1.walk.slice(2); // starts at square -> gateInside -> ... -> riverpost -> ... -> shopDoor
  let capturedCart = false;
  for (const key of walkKeys) {
    const [tx, ty] = plan.points[key];
    const reached = await browser.walkByTouchTo(tx, ty, {
      tol: 28,
      maxMs: 14000,
      trace: j1Trace,
      label: key,
    });
    if (key === 'westCart' && !capturedCart) {
      capturedCart = true;
      await browser.screenshot(join(EVIDENCE, 'b1-west-cart.png'));
    }
    if (key === 'riverpost') {
      assert.ok(reached.visited.includes('westBridge'), 'Visited westBridge recorded after crossing');
    }
  }

  // Re-enter shop cleanly from shopDoor and confirm indoor door placement without bounce-back!
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.nearby?.action, 'enter-shop', `Expected enter-shop prompt at shopDoor, got ${snap.nearby?.action}`);
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(300);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.area, 'shop', 'Re-entered blacksmith shop cleanly');
  assert.ok(snap.y < 280, 'Landed safely inside doorway margin');

  // Verify ONLY gemini_world_v1 written
  const storageKeys = await browser.evalJS(`Object.keys(localStorage)`);
  assert.deepEqual(storageKeys, ['gemini_world_v1'], `Must only write gemini_world_v1, found: ${storageKeys}`);

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);

  writeFileSync(join(EVIDENCE, 'j1-touch-trace.json'), JSON.stringify({
    env: HOST_ENV,
    route: 'J1',
    waypoints: walkKeys.length,
    samples: j1Trace.length,
    trace: j1Trace,
  }, null, 2));

  console.log(`  ✅ PASS  W01–W06 full touch J1 (${walkKeys.length} waypoints, ${j1Trace.length} touch samples, 0 errors, env=${HOST_ENV})`);
} finally {
  await browser.close();
}
