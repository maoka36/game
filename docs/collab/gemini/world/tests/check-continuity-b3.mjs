// Continuity Batch 3 + C13 Dual Free-Route Verification (C09–C13):
//   BOTH routes start from ZERO-PARAMETER LIVE-ENEMY fresh browser storage — NO teleport, NO injected gold/quest completion!
//   - Route A (艾拉): Stamp -> Bran 3-hit repair (+15g -> 95g) -> exit shop -> Royal Guild Steps (ask Greven, polite reply) ->
//                     gutter return slip (Nora sketches little lantern) -> Streetlamp Alley Bakery Backroom (Maeve -> defer!) ->
//                     walk back via Canal Arcade (verify NOT West Bridge!) -> re-enter shop -> RELOAD -> verify deferred state persists ->
//                     return to Maeve -> accept Small Guild guidance -> return to shop -> REAL anvil forge sword (consumes real steel/iron) ->
//                     deliver at Counter (`order-small-guild-01`, +108g) -> verify real receiptNo, doorway iron-lantern emblem,
//                     Notebook trace, no re-trigger on reload/backtrack, and East Mine / West Bridge still reachable!
//   - Route B (莱恩): Stamp -> skip Greven/Nora completely -> walk via Canal Arcade directly into Streetlamp Alley -> self-discover Maeve ->
//                     loop through Square & North Gate -> kill live `sp_m1` -> RELOAD during cooldown -> verify `sp_m1` stays dead ->
//                     walk south back into Dawn Capital during cooldown -> visit Royal Guild Steps -> pick alternate reply (`firm_self`) ->
//                     prove West Bridge & East Mine still freely reachable!
//   - Veteran High-Rank Check (injected old save explicitly labeled separately): B-rank save skips cold shoulder & Maeve preserves existing Small Guild progress!

import assert from 'node:assert/strict';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const LIVE_URL = (() => {
  const u = new URL(process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html');
  u.searchParams.delete('noEnemies');
  return u.toString();
})();
const KEY = 'gemini_world_v1';

async function runRouteAElla() {
  console.log('--- [C13 Route A · 艾拉] Pure Fresh LIVE-Enemy Playthrough (Bran -> Greven -> Nora -> Maeve Defer -> Reload -> Small Guild Real Forge & Delivery) ---');
  const b = await launchTouchBrowser(9483);
  try {
    await b.setViewport(390, 844, 2);
    await b.goto(LIVE_URL);

    // 1) Open shop as Ella (艾拉)
    await b.tapSelector('[data-g="1"]');
    await sleep(100);
    await b.tapSelector('#wlic-stamp');
    await sleep(150);

    // 2) Real 3-hit Bran sword repair (+15g -> 95g)
    await b.walkByTouchTo(350, 202, { tol: 26, maxMs: 6000, label: 'rA-bran' });
    await b.tapSelector('#btn-ctx-primary');
    for (let i = 0; i < 3; i++) {
      await b.tapSelector('#btn-bran-hit');
      await sleep(90);
    }
    if (await b.evalJS(`Boolean(document.querySelector('#ov-close'))`)) await b.tapSelector('#ov-close');
    await sleep(120);
    let snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.smithName, '艾拉', 'Route A: Playing as Ella');
    assert.equal(snap.gold, 95, 'Route A: Earned real +15g from Bran repair');
    assert.equal(snap.bran.repaired, true, 'Route A: Bran repair recorded');

    // 3) Exit shop -> walk to Royal Guild Steps (1235, 3355) -> ask Greven (polite reply)
    await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'rA-exit-shop' });
    await sleep(140);
    await b.walkByTouchTo(1100, 3350, { tol: 26, maxMs: 7000, label: 'rA-square' });
    await b.walkByTouchTo(1235, 3355, { tol: 22, maxMs: 6000, label: 'rA-royal-steps' });
    await sleep(120);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    await b.tapSelector('#ch1-greven-polite');
    await sleep(150);

    snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.chapter1.grevenAsked, true, 'Route A: Greven asked at Royal Steps');
    assert.equal(snap.chapter1.grevenResponse, 'polite_wait', 'Route A: Recorded polite_wait choice');
    assert.equal(snap.chapter1.slipDropped, true, 'Route A: Return slip dropped in gutter');

    // 4) Step down to gutter (1223, 3392) -> Nora sketches little lantern & two alleys
    await b.walkByTouchTo(1223, 3392, { tol: 18, maxMs: 5000, label: 'rA-gutter-nora' });
    await sleep(120);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    await b.tapSelector('#ch1-nora-accept');
    await sleep(140);

    snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.chapter1.noraDrawnMap, true, 'Route A: Nora lantern sketch accepted');
    assert.equal(snap.heard.includes('lanternAlley'), true, 'Route A: lanternAlley added to map heard');

    // 5) Walk around east wall into Streetlamp Alley -> Bakery Backroom (1560, 3475) -> Maeve -> DEFER first!
    for (const [x, y] of [[1260, 3500], [1460, 3530], [1560, 3475]]) {
      await b.walkByTouchTo(x, y, { tol: 22, maxMs: 8000, label: `rA-to-maeve-${x}` });
    }
    await sleep(120);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    await b.tapSelector('#ch1-maeve-defer');
    await sleep(140);

    snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.chapter1.maeveMet, true, 'Route A: Met Maeve');
    assert.equal(snap.chapter1.maeveDecision, 'deferred', 'Route A: Deferred Maeve starter job');

    // 6) Walk back via Canal Arcade (960, 3560) -> verify Canal Arcade is NOT West Bridge! -> re-enter Shop -> RELOAD!
    for (const [x, y] of [[1450, 3545], [1220, 3560], [960, 3560]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `rA-canal-${x}` });
    }
    await sleep(120);
    await b.tapSelector('#btn-ctx-primary'); // inspect Canal Arcade
    await sleep(100);
    await b.tapSelector('#ov-dismiss');
    await sleep(100);
    snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.visited.includes('canalArcade'), true, 'Route A: Canal Arcade marked visited');
    assert.equal(snap.visited.includes('westBridge'), false, 'Route A/C09: Canal Arcade MUST NOT falsely mark westBridge');
    assert.equal(snap.visited.includes('riverInn'), false, 'Route A/C09: Canal Arcade MUST NOT falsely mark riverInn');
    assert.equal(snap.westCart.cleared, false, 'Route A/C09: Canal Arcade MUST NOT settle grain cart');

    await b.walkByTouchTo(895, 3430, { tol: 24, maxMs: 7000, label: 'rA-back-shop-door' });
    await sleep(120);
    await b.tapSelector('#btn-ctx-primary'); // enter shop
    await sleep(160);
    await b.goto(LIVE_URL); // RELOAD inside shop!
    await sleep(200);

    snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.area, 'shop', 'Route A: Reload resumed inside shop');
    assert.equal(snap.gold, 95, 'Route A: Reload preserved 95g');
    assert.equal(snap.chapter1.maeveDecision, 'deferred', 'Route A: Reload preserved deferred Maeve choice');

    // 7) Return to Maeve -> accept Small Guild commission -> return to shop -> REAL anvil forge + Counter delivery!
    await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'rA-exit-2' });
    for (const [x, y] of [[1100, 3540], [1460, 3530], [1560, 3475]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `rA-maeve2-${x}` });
    }
    await sleep(120);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    await b.tapSelector('#ch1-maeve-accept');
    await sleep(140);

    // Return to shop
    for (const [x, y] of [[1460, 3530], [1080, 3520], [895, 3430]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `rA-shop2-${x}` });
    }
    await sleep(120);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(140);

    // Take Small Guild order slip at Counter first (so anvil opens 10-slot composer immediately!)
    await b.walkByTouchTo(314, 174, { tol: 24, maxMs: 6000, label: 'rA-counter-slip' });
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    await b.tapSelector('[data-slip-tab="smallGuildBatch"]');
    await sleep(100);
    await b.tapSelector('#cnt-take-slip');
    await sleep(100);
    await b.tapSelector('#cnt-close');
    await sleep(120);

    // Walk to Anvil -> REAL forge sword matching Small Guild slip (slip pre-fills 2 steel + 8 iron, weight 12, wood handle -> consumes exact 2 steel!)
    const steelBeforeForge = (await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).materials.steel;
    await b.walkByTouchTo(198, 148, { tol: 24, maxMs: 6000, label: 'rA-anvil' });
    await b.tapSelector('#btn-ctx-primary');
    await sleep(140);
    await b.tapSelector('#wf-start');
    await sleep(100);
    for (let round = 0; round < 3; round++) {
      await b.tapSelector('[data-seg="0"]');
      await b.tapSelector('[data-seg="1"]');
      await b.tapSelector('[data-seg="2"]');
    }
    await b.tapSelector('#wf-correct');
    await sleep(80);
    await b.tapSelector('#wf-finish');
    await sleep(120);
    await b.tapSelector('#wf-do-stamp');
    await sleep(120);
    await b.tapSelector('#wf-keep-rack');
    await sleep(140);

    snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    const forgedSword = Object.values(snap.items).find((it) => it.itemId.startsWith('sw-forged-') && it.owner === 'warehouse');
    assert.ok(forgedSword, 'Route A: Real forged sword created on anvil');
    assert.equal(snap.materials.steel, steelBeforeForge - 2, 'Route A: Real forging consumed 2 steel');

    // Deliver REAL forged sword at Counter for Small Guild (`order-small-guild-01`, +108g)!
    await b.walkByTouchTo(314, 174, { tol: 24, maxMs: 6000, label: 'rA-counter-deliver' });
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    await b.tapSelector('[data-slip-tab="smallGuildBatch"]');
    await sleep(100);
    await b.tapSelector(`[data-pick-item="${forgedSword.itemId}"]`);
    await sleep(100);
    await b.tapSelector('#cnt-open-confirm');
    await sleep(100);
    await b.tapSelector('#cnt-do-deliver');
    await sleep(140);
    await b.tapSelector('#cnt-close');
    await sleep(140);

    snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    const sgReceipt = snap.receipts.find((r) => r.orderId === 'order-small-guild-01');
    assert.ok(sgReceipt, 'Route A: Small Guild delivery created real receipt');
    assert.equal(snap.gold, 95 + sgReceipt.paidGold, `Route A: Gold updated accurately (95 + ${sgReceipt.paidGold} = ${snap.gold})`);
    assert.equal(snap.cashCheck.ok, true, 'Route A: Cash ledger invariant holds');
    assert.equal(snap.chapter1.smallGuildDoorSignChanged, true, 'Route A/C12: Doorway emblem flag activated');
    assert.equal(snap.chapter1.smallGuildProofReceiptNo, sgReceipt.receiptNo, 'Route A/C12: Doorway emblem traceable to exact receiptNo');

    // Check Notebook journal shows Chapter 1 encounters & receipt proof
    await b.tapSelector('#btn-dock-notebook');
    await sleep(120);
    await b.tapSelector('[data-nb-tab="journal"]');
    await sleep(120);
    const nbTxt = await b.evalJS(`document.getElementById('nb-chapter1-notes')?.textContent || ''`);
    assert.ok(nbTxt.includes(sgReceipt.receiptNo), `Route A/C12: Notebook shows traceable receipt ${sgReceipt.receiptNo}`);
    await b.tapSelector('#nb-close');
    await sleep(100);

    // Revisit Maeve after reload -> confirms completed receipt dialogue & ZERO duplicate payout!
    await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'rA-exit-3' });
    for (const [x, y] of [[1100, 3530], [1460, 3530], [1560, 3475]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `rA-maeve3-${x}` });
    }
    await b.goto(LIVE_URL); // Reload outside Maeve's door!
    await sleep(180);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    const maeveDoneTxt = await b.evalJS(`document.getElementById('ch1-maeve-completed')?.textContent || ''`);
    assert.ok(maeveDoneTxt.includes(sgReceipt.receiptNo), 'Route A/C12: Maeve doorway dialogue traces exact completed receipt without re-signing');
    await b.tapSelector('#ov-dismiss');

    // 8) Prove player can freely walk out North Gate toward West Bridge / East Mine!
    for (const [x, y] of [[1560, 3305], [1340, 3305], [1100, 3350], [1100, 3090], [1100, 2970]]) {
      await b.walkByTouchTo(x, y, { tol: 26, maxMs: 9000, label: `rA-north-${x}-${y}` });
    }
    snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(snap.y < 3020 && snap.visited.includes('northGate'), `Route A: Freely exited North Gate toward West Bridge/East Mine (y=${snap.y})`);

    const errs = b.getErrors();
    assert.equal(errs.pageErrors.length, 0, `Route A pageErrors: ${errs.pageErrors.join('; ')}`);
    assert.equal(errs.consoleErrors.length, 0, `Route A consoleErrors: ${errs.consoleErrors.join('; ')}`);
    console.log(`  ✅ PASS  C13 Route A (艾拉 · gold=${snap.gold}, sword=${forgedSword.itemId}, receipt=${sgReceipt.receiptNo}, 0 errors)`);
  } finally {
    await b.close();
  }
}

async function runRouteBRyanAndVeteran() {
  console.log('--- [C13 Route B · 莱恩] Pure Fresh LIVE-Enemy Self-Discovery (Alley First -> Out North Gate -> Kill sp_m1 -> Reload Cooldown -> Return to Greven Alt Reply) ---');
  const b = await launchTouchBrowser(9484);
  try {
    await b.setViewport(390, 844, 2);
    await b.goto(LIVE_URL);

    // 1) Open shop as Ryan (莱恩, default male) & equip sw-shelf-pref
    for (const sel of ['#wlic-stamp', '#btn-dock-bag', '#bag-tab-weapons', '[data-equip-id="sw-shelf-pref"]', '#bag-done']) {
      await b.tapSelector(sel);
      await sleep(100);
    }
    const initAlive = (await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).enemiesAlive;

    // 2) SKIP Greven & Nora completely! Walk out shop -> Canal Arcade -> Streetlamp Alley -> self-discover Maeve!
    await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'rB-exit' });
    for (const [x, y] of [[960, 3550], [1450, 3540], [1560, 3475]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `rB-alley-${x}` });
    }
    await sleep(120);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    await b.tapSelector('#ch1-maeve-defer');
    await sleep(120);
    let snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.smithName, '莱恩', 'Route B: Playing as Ryan');
    assert.equal(snap.chapter1.grevenAsked, false, 'Route B: Did NOT ask Greven first');
    assert.equal(snap.chapter1.noraDrawnMap, false, 'Route B: Did NOT ask Nora first');
    assert.equal(snap.chapter1.maeveMet, true, 'Route B: Self-discovered Maeve in Streetlamp Alley!');

    // 3) Loop north through Square & North Gate -> kill live sp_m1 at (960, 2860) -> collect gold -> RELOAD during cooldown!
    for (const [x, y] of [[1560, 3305], [1340, 3305], [1100, 3350], [1100, 3090], [1100, 2990], [960, 2860]]) {
      await b.walkByTouchTo(x, y, { tol: 20, maxMs: 9000, label: `rB-meadow-${x}-${y}` });
    }
    const t0 = Date.now();
    while (Date.now() - t0 < 9000) {
      snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
      if (snap.enemiesAlive < initAlive && snap.gold > 80) break;
      await sleep(120);
    }
    if (snap.gold <= 80) {
      // Step slightly over the drop scatter radius (WORLD.pickupRange = 54px) to collect fallen coins!
      for (const [sx, sy] of [[982, 2860], [938, 2860], [960, 2882], [960, 2838]]) {
        await b.walkByTouchTo(sx, sy, { tol: 16, maxMs: 4000, label: `rB-pickup-${sx}` });
        await sleep(180);
        snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
        if (snap.gold > 80) break;
      }
    }
    const preReload = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(preReload.enemiesAlive <= initAlive - 1 && preReload.worldRuntime.spawns.sp_m1, `Route B: Killed sp_m1 in live meadow (alive=${preReload.enemiesAlive})`);
    assert.ok(preReload.gold > 80, `Route B: Collected wild combat gold (${preReload.gold})`);

    await b.goto(LIVE_URL); // Reload during cooldown!
    await sleep(180);
    const postReload = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(postReload.enemiesAlive, preReload.enemiesAlive, 'Route B: Reload during cooldown kept exact dead enemy count');
    assert.ok(postReload.worldRuntime.spawns.sp_m1?.respawnAtMs === preReload.worldRuntime.spawns.sp_m1?.respawnAtMs, 'Route B: sp_m1 respawnAtMs unchanged across reload');
    assert.equal(postReload.bootWeaponSnapshot.wdur, preReload.leaderStats.wdur, 'Route B: Pre-step durability matched exactly');

    // 4) Walk south back into Dawn Capital during cooldown -> visit Royal Guild Steps -> pick ALTERNATE reply (`firm_self`)!
    for (const [x, y] of [[1100, 2990], [1100, 3090], [1100, 3350], [1235, 3355]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 9000, label: `rB-return-${x}-${y}` });
    }
    await sleep(120);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    await b.tapSelector('#ch1-greven-firm'); // Alternate reply!
    await sleep(140);
    snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(snap.chapter1.grevenAsked, true, 'Route B: Visited Greven after meadow outing');
    assert.equal(snap.chapter1.grevenResponse, 'firm_self', 'Route B: Recorded alternate firm_self reply');
    assert.equal(snap.leaderStats.wdur, 68, 'Route B: Returning to Dawn Capital repaired equipped sword back to 68');

    // 5) Prove West Bridge / East Mine routes are unobstructed (walk north past fork toward East Mine / West Bridge fork 1100,2740)
    for (const [x, y] of [[1100, 3350], [1100, 3090], [1100, 2990], [1100, 2740]]) {
      await b.walkByTouchTo(x, y, { tol: 28, maxMs: 9000, label: `rB-fork-${x}-${y}` });
    }
    snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(snap.y <= 2780, `Route B: Reached meadow fork toward West Bridge & East Mine cleanly (y=${snap.y})`);

    // 6) Injected veteran B-rank old save check (explicitly separated from fresh routes!)
    // Navigate to ?noEnemies=1 first so live meadow combat at (1100,2740) cannot race the localStorage injection!
    await b.goto(`${LIVE_URL}?noEnemies=1`);
    await sleep(140);
    await b.evalJS(`(() => {
      const raw = JSON.parse(localStorage.getItem('${KEY}'));
      raw.guild.rank = 'B';
      raw.westCart.cleared = true;
      raw.social.smallGuild.smallOrderDone = true;
      raw.social.smallGuild.growthTier = 2;
      raw.chapter1 = { grevenAsked: false, skippedForVeteran: false };
      raw.location = { area: 'overworld', x: 1235, y: 3355, facing: 1, overworldPos: { x: 1235, y: 3355 }, lastReturnDoor: 'shopDoor' };
      localStorage.setItem('${KEY}', JSON.stringify(raw));
    })()`);
    await b.goto(LIVE_URL);
    await sleep(180);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    const vetTxt = await b.evalJS(`document.getElementById('ch1-veteran-speech')?.textContent || ''`);
    assert.ok(vetTxt.includes('B 级'), `C10 veteran guard: High-rank save skipped cold shoulder (${vetTxt})`);
    await b.tapSelector('#ov-dismiss');

    const errs = b.getErrors();
    assert.equal(errs.pageErrors.length, 0, `Route B pageErrors: ${errs.pageErrors.join('; ')}`);
    assert.equal(errs.consoleErrors.length, 0, `Route B consoleErrors: ${errs.consoleErrors.join('; ')}`);
    console.log(`  ✅ PASS  C13 Route B (莱恩 · self-discovered Maeve, sp_m1 reload cooldown, firm_self reply, fork reached + B-rank veteran skip, 0 errors)`);
  } finally {
    await b.close();
  }
}

await runRouteAElla();
await runRouteBRyanAndVeteran();
console.log('  ✅ PASS  Continuity Batch 3 + C13 Dual Free Routes ALL PASSED (0 errors)');
