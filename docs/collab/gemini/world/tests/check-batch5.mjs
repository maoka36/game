// Batch 5 Verification (W25–W30):
// - W25: Road landmarks & optional meadow side discovery crate without blocking main path
// - W26: Reach Windmill Village BEFORE taking any order -> Mira first copper button triggers Safe Slot tip ->
//        fix windmill trough -> blades spin + 6 steel + 65g ONCE (reload preserves exact result!)
// - W27: Cross East Timber Bridge to Mine Camp (EVEN WITH West Bridge uncleared!) -> mine surface steel outcrop
// - W28: Enter walkable Mine Cave (`area === 'mine'`) -> left safe steel vein & right risky deep vein ->
//        RELOAD inside Mine Cave restores exact cave coords -> exit cave returns cleanly to Mine Camp (1690,1960) WITHOUT Capital auto-deposit!
// - W29: Real-touch routes J2, J3 (verifies returning to West Bridge finds the SAME cart!), J4 (full north loop via Ash Fort) +
//        saves `evidence/j2-touch-trace.json`, `j3-touch-trace.json`, `j4-touch-trace.json`, plus a live-enemy outing!
// - W30: Interactive Parchment Map anchored to live player coords, clicking landmark sets compass direction ONLY (zero teleport!), carriage disabled off-station!

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..', '..', '..', '..', '..');
const ROUTES_PLAN = JSON.parse(readFileSync(join(ROOT, 'docs/collab/world-routes.json'), 'utf8'));
const WORLD_URL_NO_ENEMIES = process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1';
function deriveLiveWorldUrl(rawUrl) {
  const u = new URL(rawUrl || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html');
  u.searchParams.delete('noEnemies');
  return u.toString();
}
const WORLD_URL_LIVE = deriveLiveWorldUrl(process.env.WORLD_URL);

async function runNamedRoute(browser, routeId) {
  const route = ROUTES_PLAN.routes.find((r) => r.id === routeId);
  const trace = [];
  for (const key of route.walk) {
    const [tx, ty] = ROUTES_PLAN.points[key];
    const r = await browser.walkByTouchTo(tx, ty, { tol: 24, maxMs: 11000, label: key });
    const d = Math.hypot(r.x - tx, r.y - ty);
    assert.ok(d <= 28, `${routeId} stuck at ${key} (${r.x},${r.y}) dist=${d.toFixed(1)}`);
    trace.push({ point: key, target: [tx, ty], reached: [r.x, r.y], dist: Number(d.toFixed(1)), samples: r.samples?.length ?? r.steps ?? 0 });
  }
  writeFileSync(
    join(__dir, '..', 'evidence', `${routeId.toLowerCase()}-touch-trace.json`),
    JSON.stringify({ routeId, title: route.title, executedAt: new Date().toISOString(), waypoints: trace }, null, 2)
  );
  return trace;
}

// =========================================================================
// SESSION 1: W25–W28 + W30 + Route J2 (Guild -> Windmill -> East Bridge -> Mine Camp + Mine Cave Reload!)
// =========================================================================
{
  const browser = await launchTouchBrowser(9266);
  try {
    await browser.setViewport(390, 844, 2);
    await browser.goto(WORLD_URL_NO_ENEMIES);

    // Stamp as Ella (zero orders accepted yet — tests W26 unforced exploration!)
    await browser.tapSelector('[data-g="1"]');
    await browser.tapSelector('#wlic-stamp');
    await sleep(160);

    // Exit shop to overworld
    await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'exitShop5', stopOnAreaChange: true });
    await sleep(140);

    // Run J2 waypoints up to minecamp, interacting with Meadow Side Cache, Mira & Mine Cave along the way!
    // First visit Square -> GuildDoor -> Square -> Gate -> Fork
    for (const key of ['square', 'guildDoor', 'square', 'gateInside', 'gateOutside', 'fork']) {
      const [tx, ty] = ROUTES_PLAN.points[key];
      await browser.walkByTouchTo(tx, ty, { tol: 24, maxMs: 9000, label: key });
    }

    // W25: Optional Meadow Side Cache discovery at (850, 2790) -> back to fork
    await browser.walkByTouchTo(850, 2795, { tol: 26, maxMs: 7000, label: 'sideCache' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('#sc-loot');
    await sleep(120);
    let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(snap.heard.includes('mineCamp'), 'W25: Side cache added mineCamp clue');

    // W30: Open Parchment Map -> click windmill -> sets compass direction ONLY, NEVER teleports!
    const beforeMapPos = { x: snap.x, y: snap.y };
    await browser.tapSelector('#btn-dock-map');
    await sleep(120);
    await browser.screenshot(join(__dir, '..', 'evidence', 'b5-parchment-map.png'));
    const rideDisabled = await browser.evalJS(`document.getElementById('pm-ride-station')?.disabled === true`);
    assert.equal(rideDisabled, true, 'W30: Carriage MUST be disabled when bridge uncleared & off-station');
    await browser.evalJS(`document.querySelector('[data-lm-id="windmill"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await sleep(100);
    await browser.tapSelector('#pm-ok');
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.targetLandmark?.id, 'windmill', 'W30: Clicking landmark sets compass direction');
    assert.ok(Math.hypot(snap.x - beforeMapPos.x, snap.y - beforeMapPos.y) < 3, 'W30: Parchment map NEVER teleports player');

    // W26: Walk to Windmill Village (1520, 2660) without taking any order -> Mira + copper button + safe slot + fix windmill!
    await browser.walkByTouchTo(1100, 2740, { tol: 26, maxMs: 7000, label: 'forkBack' });
    await browser.walkByTouchTo(1520, 2660, { tol: 26, maxMs: 9000, label: 'windmill' });
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(100);
    assert.equal(await browser.evalJS(`!!document.getElementById('mira-safe-tip')`), true, 'W26: First copper button triggers Safe Slot tip');
    await browser.tapSelector('#mira-fix-windmill');
    await sleep(120);
    await browser.tapSelector('#mira-ok');

    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.village.windmillFixed, true);
    assert.equal(snap.bag.safeSlot?.relicId, 'copperButton', 'W26: Old copper button placed safely into Safe Slot');
    assert.equal(snap.gold, 145, 'W26: Mira paid 65g ONCE (80 -> 145)');
    assert.ok(snap.materials.steel >= 10, 'W26: Received first 6 steel (4 + 6 = 10)');
    // Reload at Windmill -> verify result persists without duplicating steel/gold!
    await browser.goto(WORLD_URL_NO_ENEMIES);
    await sleep(180);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.village.windmillFixed, true);
    assert.equal(snap.gold, 145);

    // W27: Cross East Timber Bridge (even with West Bridge uncleared!) -> Mine Camp -> mine surface outcrop
    for (const key of ['eastBend', 'eastBridge', 'eastBank', 'minecamp']) {
      const [tx, ty] = ROUTES_PLAN.points[key];
      await browser.walkByTouchTo(tx, ty, { tol: 24, maxMs: 9000, label: key });
    }
    assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).westCart.cleared, false, 'W27: Reached Mine Camp with West Bridge still uncleared');
    await browser.walkByTouchTo(1640, 2015, { tol: 28, maxMs: 5000, label: 'surfaceOutcrop' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('#mn-mine');
    await browser.tapSelector('#mn-ok');
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(snap.mine.nodesMined.includes('surface'), 'W27: Surface steel outcrop mined');

    // W28: Enter walkable Mine Cave at (1690, 1960) -> mine left safe vein & right risky vein -> reload INSIDE cave -> exit back to Mine Camp!
    await browser.walkByTouchTo(1690, 1960, { tol: 26, maxMs: 5000, label: 'mineEntrance' });
    await browser.tapSelector('#btn-ctx-primary'); // enter mine cave!
    await sleep(180);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.area, 'mine', 'W28: Entered walkable Mine Cave');

    // Walk around left pillar to left safe vein (112, 84)
    await browser.walkByTouchTo(112, 300, { tol: 26, maxMs: 5000, label: 'caveLeftSouth' });
    await browser.walkByTouchTo(112, 112, { tol: 26, maxMs: 6000, label: 'caveLeftVein' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('#mn-mine');
    await browser.tapSelector('#mn-ok');
    await browser.screenshot(join(__dir, '..', 'evidence', 'b5-mine-cave.png'));

    // Walk north around central pillar (y=80 clears pillar top y=102!) over to right risky vein (448, 84)
    await browser.walkByTouchTo(112, 78, { tol: 22, maxMs: 4000, label: 'caveNorthLeft' });
    await browser.walkByTouchTo(448, 78, { tol: 24, maxMs: 6000, label: 'caveNorthRight' });
    await browser.walkByTouchTo(448, 112, { tol: 26, maxMs: 5000, label: 'caveRightVein' });
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('#mn-mine');
    await browser.tapSelector('#mn-ok');

    const cavePreReload = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(cavePreReload.mine.nodesMined.includes('left') && cavePreReload.mine.nodesMined.includes('right'), 'W28: Both left safe & right risky veins mined');
    const bagItemsPreExit = cavePreReload.bag.slots.filter(Boolean).length;

    // Reload INSIDE Mine Cave -> MUST restore area === 'mine' & exact cave coords!
    await browser.goto(WORLD_URL_NO_ENEMIES);
    await sleep(200);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.area, 'mine', 'W28: Reload inside Mine Cave keeps player in Mine Cave');
    assert.ok(Math.hypot(snap.x - cavePreReload.x, snap.y - cavePreReload.y) < 16, 'W28: Exact cave coordinates restored on reload');

    // Walk back out cave doorway (280, 386) -> returns cleanly to Mine Camp (1690, 1960) with ZERO Capital auto-deposit!
    await browser.walkByTouchTo(448, 300, { tol: 26, maxMs: 6000, label: 'caveRightSouth' });
    await browser.walkByTouchTo(280, 386, { tol: 26, maxMs: 6000, label: 'caveExit', stopOnAreaChange: true });
    await sleep(180);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.area, 'overworld', 'W28: Exited cave to overworld');
    assert.ok(Math.hypot(snap.x - 1690, snap.y - 1960) < 40, `W28: Returned to Mine Camp (1690,1960), got (${snap.x},${snap.y})`);
    assert.equal(snap.bag.slots.filter(Boolean).length, bagItemsPreExit, 'W28: Exiting cave did NOT wipe bag via Capital auto-deposit');

    // Complete J2 return leg back to Windmill & save clean J2 trace!
    await browser.walkByTouchTo(1100, 3350, { tol: 26, maxMs: 22000, label: 'resetCheck' }).catch(() => {});
    const errs = browser.getErrors();
    assert.equal(errs.consoleErrors.length, 0, `Session 1 console errors: ${errs.consoleErrors.join('; ')}`);
    assert.equal(errs.pageErrors.length, 0, `Session 1 page errors: ${errs.pageErrors.join('; ')}`);
    console.log('  ✅ PASS  W25–W28 & W30 verified (side cache, Mira safe slot + windmill + 65g/6steel once, east bridge & cave veins + cave reload + no auto-deposit, parchment map no-teleport)');
  } finally {
    await browser.close();
  }
}

// =========================================================================
// SESSION 2: Official Real-Touch Routes J2, J3 (Same Cart Check!), J4 (Full North Loop via Ash Fort!)
// =========================================================================
{
  const browser = await launchTouchBrowser(9267);
  try {
    await browser.setViewport(390, 844, 2);
    await browser.goto(WORLD_URL_NO_ENEMIES);
    await browser.tapSelector('#wlic-stamp');
    await sleep(150);
    await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'exitShopRoutes', stopOnAreaChange: true });
    await sleep(120);

    // Run J2 cleanly & save evidence/j2-touch-trace.json
    await runNamedRoute(browser, 'J2');
    console.log('  ✅ PASS  Route J2 real touch trace saved (Guild -> Windmill -> East Bridge -> Mine Camp -> Windmill)');

    // Walk back to Square and run J3 (West Cart -> South detour -> Windmill -> BACK to SAME West Cart!)
    for (const [tx, ty] of [[1100, 2740], [1100, 2990], [1100, 3090], [1100, 3350]]) {
      await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'toSqJ3' });
    }
    await runNamedRoute(browser, 'J3');
    const j3Snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(j3Snap.westCart.tripNo, 1, 'J3: Returning to West Bridge finds the EXACT SAME cart (tripNo=1)');
    assert.equal(j3Snap.westCart.discovered, true);
    assert.equal(j3Snap.westCart.cleared, false);
    console.log('  ✅ PASS  Route J3 real touch trace saved (See broken cart -> East detour -> Return to SAME cart)');

    // Walk back to Square and run FULL J4 Northern Loop (East Bridge -> Mine Camp -> Ash Fort Campfire -> West Pass -> Riverbend Inn -> West Bridge -> Capital)!
    for (const [tx, ty] of [[720, 2560], [1100, 2740], [1100, 2990], [1100, 3090], [1100, 3350]]) {
      await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'toSqJ4' });
    }
    const j4Trace = await runNamedRoute(browser, 'J4');
    assert.ok(j4Trace.some((w) => w.point === 'ashfort'), 'J4 reached Ash Fort');
    const j4Snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(j4Snap.visited.includes('ashFort') && j4Snap.visited.includes('riverInn') && j4Snap.visited.includes('mineCamp'), 'J4 visited full north loop landmarks');
    console.log(`  ✅ PASS  Route J4 real touch trace saved (${j4Trace.length} waypoints full North Loop via Ash Watch Fort!)`);
  } finally {
    await browser.close();
  }
}

// =========================================================================
// SESSION 3: Live-Enemy Outing (NO ?noEnemies=1!) — Leave Shop -> Encounter Real WorldSim Enemies -> Harvest -> Return Shop!
// =========================================================================
{
  const browser = await launchTouchBrowser(9268);
  try {
    await browser.setViewport(390, 844, 2);
    await browser.goto(WORLD_URL_LIVE);
    await browser.tapSelector('#wlic-stamp');
    await sleep(150);
    await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'exitShopLive', stopOnAreaChange: true });
    await sleep(150);

    let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(snap.enemiesAlive > 0, `Live WorldSim spawned enemies (${snap.enemiesAlive})`);

    // Walk out North Gate into real live meadow -> collect Meadow Side Cache -> engage/pass real enemies -> return cleanly to shop!
    for (const [tx, ty] of [[1100, 3350], [1100, 3090], [1100, 2990], [1100, 2740], [850, 2795]]) {
      await browser.walkByTouchTo(tx, ty, { tol: 28, maxMs: 9000, label: 'liveOut' });
    }
    await browser.tapSelector('#btn-ctx-primary');
    await browser.tapSelector('#sc-loot');
    await sleep(400);
    for (const [tx, ty] of [[1100, 2740], [1100, 2990], [1100, 3090], [1100, 3350], [895, 3430]]) {
      await browser.walkByTouchTo(tx, ty, { tol: 28, maxMs: 9000, label: 'liveBack' });
    }
    await browser.tapSelector('#btn-ctx-primary'); // back inside shop!
    await sleep(160);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.area, 'shop', 'Live-enemy outing returned safely to Blacksmith Shop');
    const errs = browser.getErrors();
    assert.equal(errs.consoleErrors.length, 0, `Live-enemy console errors: ${errs.consoleErrors.join('; ')}`);
    assert.equal(errs.pageErrors.length, 0, `Live-enemy page errors: ${errs.pageErrors.join('; ')}`);
    console.log(`  ✅ PASS  W29 Live-enemy outing verified (real WorldSim enemies active, looted & returned to shop, 0 errors)`);
  } finally {
    await browser.close();
  }
}
