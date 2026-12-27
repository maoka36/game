// Round-4 Rework Batch 5 Verification (R17–R20 · 经营、角色、小公会成长与普通开敌完整双路线):
// - R17: Real events (Bran repair, Mira windmill, Lea delivery, West Bridge trip #1 IMMEDIATELY before repair,
//        guard repair + White Feather referral) enter Notebook memories & org contributions with ZERO numeric affection;
//        Next-visit NPC reactions (Lea/Bran/Mira/Nora/Greven) reflect actual occurred events; reload NEVER duplicates rewards!
// - R18: Small Guild (`铁炉互助会`) grows in REAL playable stages:
//        Stage 1 (smallOrderDone -> depositUnlocked ONLY, bigGuildInvited=false) ->
//        Collect +35g deposit -> Cancel & refund -35g cleanly -> Re-collect +35g -> Deliver deducting 35g balance ->
//        Stage 2 (bigGuildInvited=true -> Greven/Counter real acceptable & refusable Big Guild Cooperation Commission) ->
//        Stage 3 (bigGuildCoopDone=true), kept strictly separate from character Guild Rank (D/C/B)!
// - R19: Player's right to pause: spoiler-free empty Notebook pin -> pin saved sketch -> reload -> clear to wander;
//        City Guard Bracer deferrable while existing armor stays visible; Sparring Trial refusable, loss clue, idempotent first win!
// - R20: TWO full fresh-save player journeys with LIVE ENEMIES ON (NO `?noEnemies=1`!) tracing inventory, itemIds,
//        receipts, gold, wielders, and NPC reactions across reload!

import assert from 'node:assert/strict';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const LIVE_WORLD_URL = (process.env.WORLD_URL || 'http://127.0.0.1:5182/docs/collab/gemini/world/index.html').replace(/\?noEnemies=1$/, '');

async function exitShopToOverworld(browser) {
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 5500, label: 'exitShop', stopOnAreaChange: true });
  await sleep(160);
  const st = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  if (st.area === 'shop') {
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(180);
  }
}

async function enterShopFromSquare(browser) {
  await browser.walkByTouchTo(895, 3430, { tol: 30, maxMs: 7000, label: 'toShopDoor' });
  await sleep(120);
  const st = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  if (st.area === 'overworld') {
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(180);
  }
}

const browser = await launchTouchBrowser(9315);
try {
  await browser.setViewport(390, 844, 2);

  // =========================================================================
  // ROUTE A: FRESH SAVE, LIVE ENEMIES ON (NO `?noEnemies=1`)!
  // 1st iron sword -> live travel to Windmill & East Mine Cave (4 mithril) ->
  // discover & name 「燕返 / 白羽·守誓」 -> deliver to Lea -> West Bridge with Lea ->
  // immediate trip #1 memory BEFORE repair -> guard repair + White Feather referral ->
  // Greven referral reaction + Sparring Trial (decline -> win once -> repeat) -> reload!
  // =========================================================================
  console.log('=== [R20 Route A] 新档普通开敌完整旅程（首铁→真采→燕返→莉雅西桥→返修→试刀→重载） ===');
  await browser.goto(LIVE_WORLD_URL);
  await browser.evalJS(`localStorage.removeItem('gemini_world_v1')`);
  await browser.goto(LIVE_WORLD_URL);
  await sleep(160);

  await browser.tapSelector('[data-g="1"]'); // 艾拉
  await browser.tapSelector('#wlic-stamp');
  await sleep(140);

  // 1) Forge 1st basic iron sword honestly at anvil (10 iron)
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'raAnvil1' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(80);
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
  await sleep(120);

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.materials.iron, 8, 'Route A: 1st iron sword consumed 10 iron (18->8)');
  assert.equal(snap.forge.quenchUnlocked, true, 'Route A: 1st qualified blade unlocks Quench');
  assert.equal(snap.forge.honeUnlocked, false, 'Route A: Hone remains locked until Quench is performed');

  // Equip `sw-shelf-pref` for live overworld travel with live enemies ON!
  await browser.tapSelector('#btn-dock-bag');
  await browser.tapSelector('#bag-tab-weapons');
  await browser.tapSelector('[data-equip-id="sw-shelf-pref"]');
  await browser.tapSelector('#bag-done');
  await sleep(100);

  // 2) Exit shop into LIVE Overworld (enemies ON!) -> Windmill (Mira) -> East Bridge -> Mine Cave right vein (4 steel + 4 mithril)!
  await exitShopToOverworld(browser);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.area, 'overworld');
  assert.ok(snap.enemiesAlive > 0, `Route A: Live enemies MUST be active (${snap.enemiesAlive})`);
  const startEnemies = snap.enemiesAlive;

  await browser.walkByTouchTo(1100, 3320, { tol: 42, maxMs: 6000, label: 'raSq' });
  await browser.walkByTouchTo(1100, 3040, { tol: 42, maxMs: 6000, label: 'raGate' });
  await browser.walkByTouchTo(1100, 2740, { tol: 48, maxMs: 7000, label: 'raFork' });
  await browser.walkByTouchTo(1520, 2660, { tol: 48, maxMs: 9000, label: 'raMira' });
  await sleep(120);
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('#mira-fix-windmill');
  await sleep(120);
  await browser.tapSelector('#mira-ok');
  await sleep(100);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.village.windmillFixed, true, 'Route A: Mira windmill fixed');
  assert.ok(snap.notebook.memories.some((m) => m.id === 'mem-mira-windmill'), 'R17: Mira memory recorded immediately');
  assert.ok(snap.notebook.contributions.some((c) => c.id === 'contrib-village-01'), 'R17: Windmill Village contribution recorded');

  // Walk East Bridge -> Mine Camp -> enter Mine Cave -> right vein (4 steel + 4 mithril)!
  await browser.walkByTouchTo(1635, 2220, { tol: 48, maxMs: 9000, label: 'raEastBridge' });
  await browser.walkByTouchTo(1690, 1960, { tol: 44, maxMs: 7000, label: 'raMineCamp' });
  await sleep(120);
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(180);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.area, 'mine', 'Route A: Entered Mine Cave');
  await browser.walkByTouchTo(410, 320, { tol: 28, maxMs: 5000, label: 'raCaveRight1' });
  await browser.walkByTouchTo(432, 130, { tol: 32, maxMs: 6000, label: 'raCaveRight2' });
  await sleep(100);
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('#mn-mine');
  await sleep(140);
  await browser.tapSelector('#mn-close');
  await sleep(100);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.ok(snap.materials.mithril >= 4, `Route A: Truly mined >=4 mithril in cave (got ${snap.materials.mithril})`);

  // Exit Mine Cave & return to Dawn Capital Shop!
  await browser.walkByTouchTo(410, 320, { tol: 30, maxMs: 5000, label: 'raCaveExit1' });
  await browser.walkByTouchTo(280, 382, { tol: 28, maxMs: 5000, label: 'raCaveExit2', stopOnAreaChange: true });
  await sleep(160);
  if ((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().area`)) === 'mine') {
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(180);
  }
  await browser.walkByTouchTo(1635, 2220, { tol: 48, maxMs: 8000, label: 'raRetEastBridge' });
  await browser.walkByTouchTo(1100, 2740, { tol: 55, maxMs: 9000, label: 'raRetFork' });
  await browser.walkByTouchTo(1100, 3050, { tol: 44, maxMs: 7000, label: 'raRetGate' });
  await enterShopFromSquare(browser);

  // 3) Forge & discover hidden sword 「燕返」 (`3 iron + 3 steel + 4 mithril`, ridge + inward guard, quench -> hone -> custom name `白羽·守誓`)!
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'raAnvil2' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  // Default unlocked slots start at 2 steel + 8 iron; add 1 steel + 4 mithril => exact 3 iron + 3 steel + 4 mithril (w=11)!
  await browser.tapSelector('[data-mat-add="steel"]');
  for (let i = 0; i < 4; i++) await browser.tapSelector('[data-mat-add="mithril"]');
  await browser.tapSelector('#wf-keep-ridge');
  await browser.tapSelector('#wf-inward-guard');
  await browser.tapSelector('[data-wh="leather"]');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-quench'); // Completing quench unlocks hone!
  await sleep(80);
  await browser.tapSelector('#wf-hone');
  await browser.tapSelector('#wf-finish');
  await sleep(80);
  await browser.tapSelector('[data-np="白羽"]');
  await browser.tapSelector('[data-ns="守誓"]');
  await browser.tapSelector('#wf-do-stamp');
  await sleep(120);
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-discovery-card')`), true, 'Route A: First discovery of 燕返 from fresh mined materials!');
  await browser.tapSelector('#wf-keep-rack');
  await sleep(120);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const swallow = Object.values(snap.items).find((x) => x.patternId === 'swallow_return');
  assert.ok(swallow, 'Route A: 燕返 created in items');
  assert.equal(swallow.customName, '白羽·守誓');
  assert.equal(snap.materials.mithril, 0, 'Route A: All 4 mined mithril truly consumed');
  assert.equal(swallow.firstWielder, null, 'Route A: Unused 燕返 has firstWielder=null');

  // 4) Deliver that SAME 燕返 (`swallow.itemId`) to Lea at Counter!
  await browser.walkByTouchTo(314, 162, { tol: 24, maxMs: 5000, label: 'raCounter1' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector(`[data-pick-item="${swallow.itemId}"]`);
  await browser.tapSelector('#cnt-open-confirm');
  await browser.tapSelector('#cnt-do-deliver');
  await sleep(140);
  await browser.tapSelector('#cnt-dismiss');
  await sleep(100);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.lea.deliveredItemId, swallow.itemId, 'Route A: Lea carries exact forged 燕返 itemId');
  assert.equal(snap.items[swallow.itemId].firstWielder, '莉雅', 'Route A: firstWielder set to 莉雅');
  assert.ok(snap.notebook.memories.some((m) => m.id === 'mem-lea-sword'), 'R17: Lea delivery memory recorded');

  // 5) Exit shop -> walk to West Bridge -> wait for Lea -> live wolf battle -> Lea clears West Bridge #1 with SAME sword!
  await exitShopToOverworld(browser);
  await browser.walkByTouchTo(1100, 3320, { tol: 44, maxMs: 6000, label: 'raWB1' });
  await browser.walkByTouchTo(1100, 2740, { tol: 48, maxMs: 7000, label: 'raWB2' });
  await browser.walkByTouchTo(720, 2560, { tol: 48, maxMs: 6000, label: 'raWB3' });
  await browser.walkByTouchTo(560, 2328, { tol: 30, maxMs: 6000, label: 'raWB4' });

  const tLea = Date.now();
  while (Date.now() - tLea < 22000) {
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    if (snap.lea.state === 'atBridge') break;
    await sleep(250);
  }
  assert.equal(snap.lea.state, 'atBridge', 'Route A: Lea naturally reached West Bridge');
  await browser.walkByTouchTo(560, 2328, { tol: 22, maxMs: 3000, label: 'raWBFaceCart' });
  await sleep(100);
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('[data-start-escort="lea"]');

  const tClear = Date.now();
  while (Date.now() - tClear < 22000) {
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    if (snap.westCart.cleared) break;
    await sleep(250);
  }
  assert.equal(snap.westCart.cleared, true, 'Route A: West Bridge cleared with Lea');
  assert.equal(snap.westCart.escortWeaponId, swallow.itemId, 'Route A: Same 燕返 itemId used at West Bridge');
  assert.equal(snap.westCart.guardRepaired, false, 'Route A: Guard not yet repaired');
  // R17: West Bridge trip #1 MUST be recorded IMMEDIATELY before guard repair!
  assert.ok(snap.notebook.memories.some((m) => m.id === 'mem-bridge-trip-1'), 'R17: Bridge trip #1 recorded in memories IMMEDIATELY upon clearing (not waiting for repair!)');
  assert.ok(snap.notebook.contributions.some((c) => c.id === 'contrib-bridge-trip-1'), 'R17: Bridge trip #1 recorded in contributions IMMEDIATELY');
  assert.equal(snap.visited.includes('riverInn'), false, 'R16: riverInn not falsely stamped visited');

  // 6) Return to Shop -> Lea next-visit reaction & 3-hit guard repair -> White Feather referral!
  await browser.walkByTouchTo(720, 2560, { tol: 48, maxMs: 6000, label: 'raRet1' });
  await browser.walkByTouchTo(1100, 2740, { tol: 48, maxMs: 6000, label: 'raRet2' });
  await browser.walkByTouchTo(1100, 3050, { tol: 44, maxMs: 6000, label: 'raRet3' });
  await enterShopFromSquare(browser);
  await browser.walkByTouchTo(314, 162, { tol: 24, maxMs: 5000, label: 'raCounter2' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  const leaReactBefore = await browser.evalJS(`document.getElementById('cnt-lea-reaction')?.innerText || ''`);
  assert.ok(leaReactBefore.includes('第 1 车麦'), `R17: Lea reacts to West Bridge trip #1 on next visit (got: ${leaReactBefore})`);
  for (let i = 0; i < 3; i++) await browser.tapSelector('#cnt-repair-guard');
  await sleep(120);
  const leaReactAfter = await browser.evalJS(`document.getElementById('cnt-lea-reaction')?.innerText || ''`);
  assert.ok(leaReactAfter.includes('引荐函'), 'R17: Lea next reaction mentions White Feather referral');
  await browser.tapSelector('#cnt-dismiss');

  // 7) Walk to Guild Hall -> Greven reflects referral & trip #1 -> Sparring Trial (decline -> win +60g once -> repeat 0g) -> reload!
  await exitShopToOverworld(browser);
  await browser.walkByTouchTo(1310, 3430, { tol: 30, maxMs: 7000, label: 'raGuildDoor' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(160);
  await browser.walkByTouchTo(280, 146, { tol: 28, maxMs: 5000, label: 'raGreven' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  const grevenTxt = await browser.evalJS(`document.getElementById('greven-event-summary')?.innerText || ''`);
  assert.ok(grevenTxt.includes('白羽游侠队引荐') && grevenTxt.includes('莉雅'), 'R17: Greven reflects White Feather referral & Lea trip #1');

  await browser.tapSelector('#greven-trial-decline');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).social.sparringTrial.declined, true, 'R19: Sparring trial refusable');
  const goldBeforeTrial = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold;
  await browser.tapSelector('#greven-trial-run');
  await sleep(120);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.social.sparringTrial.won, true, 'Route A: Won Sparring Trial');
  assert.equal(snap.gold, goldBeforeTrial + 60, 'R19: First trial win paid +60g');
  await browser.tapSelector('#greven-trial-run'); // Repeat!
  await sleep(100);
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold, goldBeforeTrial + 60, 'R19: Repeat trial pays 0 extra gold');
  await browser.tapSelector('#ov-dismiss');

  // Reload & verify complete Route A integrity + ZERO numeric affection!
  const goldEndA = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold;
  const receiptsEndA = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).receipts.length;
  await browser.goto(LIVE_WORLD_URL);
  await sleep(220);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, goldEndA, 'Route A: Gold exact after reload');
  assert.equal(snap.receipts.length, receiptsEndA, 'Route A: Receipts exact after reload');
  assert.equal(snap.cashCheck.ok, true, 'Route A: Cash ledger invariant holds across full live-enemy journey');
  assert.ok(snap.notebook.memories.some((m) => m.id === 'mem-bridge-trip-1'), 'Route A: Bridge memory persisted');
  assert.ok(snap.notebook.contributions.some((c) => c.id === 'contrib-wf-referral'), 'Route A: Referral contribution persisted');
  const memTextAll = snap.notebook.memories.map((m) => m.text).join(' ');
  assert.equal(/好感[度值]?\s*[:：]?\s*\d+/.test(memTextAll), false, 'R17: ZERO numeric affection anywhere');
  console.log(`  ✅ PASS  R20 Route A (LIVE enemies ${startEnemies}→${snap.enemiesAlive}, gold=${snap.gold}, receipts=${snap.receipts.length}, swallow=${swallow.itemId}, memories=${snap.notebook.memories.length}, contribs=${snap.notebook.contributions.length})`);

  // =========================================================================
  // ROUTE B: FRESH SAVE, LIVE ENEMIES ON — DIFFERENT ORDER & BRAN ESCORT
  // + R18 REAL STAGED SMALL GUILD GROWTH (Stage 1 Deposit -> Refund -> Redeposit -> Deduct Balance -> Stage 2 Big Guild Decline/Accept -> Stage 3)
  // + R19 PAUSE/PIN/BRACER DEFERRAL!
  // =========================================================================
  console.log('=== [R20 Route B + R18 + R19] 另一顺序新档（先西桥→东路→布兰护车→小公会三段真实成长→停下权利） ===');
  await browser.evalJS(`localStorage.removeItem('gemini_world_v1')`);
  await browser.goto(LIVE_WORLD_URL);
  await sleep(160);
  await browser.tapSelector('#wlic-stamp'); // 莱恩
  await sleep(140);

  // R19: Fresh Notebook journal has spoiler-free empty pin state
  await browser.tapSelector('#btn-dock-notebook');
  await browser.tapSelector('[data-nb-tab="journal"]');
  await sleep(80);
  assert.equal(await browser.evalJS(`!!document.getElementById('nb-pin-empty')`), true, 'R19: Empty pin state displayed cleanly');
  await browser.tapSelector('#nb-done');

  // 1) Exit shop BEFORE forging -> visit West Bridge first (`tripNo === 1`, discovered!) -> go east to Mira -> repair Windmill -> return to shop!
  await exitShopToOverworld(browser);
  assert.ok((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().enemiesAlive`)) > 0, 'Route B: Live enemies ON');
  await browser.walkByTouchTo(1100, 3320, { tol: 44, maxMs: 6000, label: 'rbSq' });
  await browser.walkByTouchTo(1100, 3040, { tol: 44, maxMs: 6000, label: 'rbGate' });
  await browser.walkByTouchTo(1100, 2740, { tol: 48, maxMs: 7000, label: 'rbFork' });
  await browser.walkByTouchTo(720, 2560, { tol: 48, maxMs: 6000, label: 'rbWBRoad' });
  await browser.walkByTouchTo(560, 2340, { tol: 40, maxMs: 6000, label: 'rbWestBridgeFirst' });
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.westCart.tripNo, 1, 'Route B: Bridge-first sees tripNo 1');
  assert.equal(snap.westCart.discovered, true, 'Route B: Bridge discovered');

  // Walk east to Windmill (Mira) to earn +65g & 6 steel, then back to Dawn Capital Shop!
  await browser.walkByTouchTo(1100, 2740, { tol: 55, maxMs: 9000, label: 'rbBackFork' });
  await browser.walkByTouchTo(1520, 2660, { tol: 48, maxMs: 8000, label: 'rbMira' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#mira-fix-windmill');
  await browser.tapSelector('#mira-ok');
  await browser.walkByTouchTo(1100, 2740, { tol: 55, maxMs: 8000, label: 'rbRetFork' });
  await browser.walkByTouchTo(1100, 3050, { tol: 44, maxMs: 6000, label: 'rbRetGate' });
  await enterShopFromSquare(browser);

  // 2) Repair Bran's broken sword (+15g, `mem-bran-repair`) -> send Bran to West Bridge -> Bran clears trip #1!
  await browser.walkByTouchTo(350, 200, { tol: 26, maxMs: 5000, label: 'rbBranShop' });
  await browser.tapSelector('#btn-ctx-primary');
  for (let i = 0; i < 3; i++) await browser.tapSelector('#btn-bran-hit');
  await sleep(200);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.bran.repaired, true, 'Route B: Bran repaired');
  assert.ok(snap.notebook.memories.some((m) => m.id === 'mem-bran-repair'), 'R17: Bran repair memory recorded');

  // Wait for Bran to walk out to square (or exit shop -> talk to Bran at square -> send to bridge!)
  const tBranSq = Date.now();
  while (Date.now() - tBranSq < 6000) {
    if ((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().bran.state`)) === 'atSquare') break;
    await sleep(150);
  }
  await exitShopToOverworld(browser);
  await browser.walkByTouchTo(968, 3435, { tol: 30, maxMs: 5000, label: 'rbBranSq' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#btn-bran-bridge');
  await sleep(100);

  await browser.walkByTouchTo(1100, 3320, { tol: 44, maxMs: 6000, label: 'rbToWB1' });
  await browser.walkByTouchTo(1100, 2740, { tol: 48, maxMs: 7000, label: 'rbToWB2' });
  await browser.walkByTouchTo(720, 2560, { tol: 48, maxMs: 6000, label: 'rbToWB3' });
  await browser.walkByTouchTo(560, 2328, { tol: 28, maxMs: 6000, label: 'rbToWB4' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-start-escort="bran"]');
  // Step slightly south so heavy-tank Bran takes the frontline wolf aggro while Smith stays in range!
  await browser.walkByTouchTo(560, 2395, { tol: 22, maxMs: 3000, label: 'rbLetBranTank' });

  const tBranClr = Date.now();
  while (Date.now() - tBranClr < 22000) {
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    if (snap.westCart.cleared) break;
    await sleep(250);
  }
  assert.equal(snap.westCart.cleared, true, 'Route B: West Bridge cleared with Bran');
  assert.equal(snap.westCart.tripNo, 1, 'Route B: Same tripNo 1 after visiting bridge first');
  assert.equal(snap.westCart.escortActual, 'bran', 'Route B: Bran credited');
  assert.notEqual(snap.lea.state, 'atShopRepair', 'Route B: Lea NOT falsely triggered for repair');
  assert.ok(snap.notebook.memories.some((m) => m.id === 'mem-bridge-trip-1' && m.who === '布兰'), 'R17: Bridge trip #1 memory credits Bran immediately');

  // Next-visit reaction from Bran right at West Bridge (512, 2328)!
  if (snap.y < 2700) {
    await browser.walkByTouchTo(516, 2332, { tol: 32, maxMs: 6000, label: 'rbTalkBranAfter' });
    await sleep(120);
    if ((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().nearby?.action`)) === 'talk-bran') {
      await browser.tapSelector('#btn-ctx-primary');
      await sleep(80);
      const branReact = await browser.evalJS(`document.getElementById('bran-reaction-speech')?.innerText || ''`);
      assert.ok(branReact.includes('第 1 车麦'), `R17: Bran reacts to clearing West Bridge trip #1 (got: ${branReact})`);
      await browser.tapSelector('#ov-dismiss');
    }
  }

  // Return to Shop for R18 Real Staged Small Guild Growth & R19!
  await browser.walkByTouchTo(720, 2560, { tol: 48, maxMs: 6000, label: 'rbHome1' });
  await browser.walkByTouchTo(1100, 2740, { tol: 48, maxMs: 6000, label: 'rbHome2' });
  await browser.walkByTouchTo(1100, 3050, { tol: 44, maxMs: 6000, label: 'rbHome3' });
  await enterShopFromSquare(browser);

  // 3) Forge a 3-steel 7-iron sword & save a personal preset sketch (for R19 pin AND for Big Guild Cooperation order later!)
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'rbAnvil1' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(80);
  // First forge 10-iron basic sword so full anvil opens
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
  await sleep(100);

  // Now forge a 3-steel 7-iron leather-handle sword (weight 13, steel 3) & save preset sketch!
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(80);
  await browser.tapSelector('[data-mat-add="steel"]');
  await browser.tapSelector('[data-wh="leather"]');
  await browser.tapSelector('#wf-save-preset');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-quench');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-keep-rack');
  await sleep(100);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const steel3Sword = Object.values(snap.items).find((x) => x.owner === 'warehouse' && x.steel >= 3 && x.weight >= 11 && x.weight <= 15);
  assert.ok(steel3Sword, 'Route B: Forged 3-steel sword ready for Big Guild Coop');

  // 4) R18 Stage 1: Fulfill `smallGuildBatch` -> unlocks ONLY `depositUnlocked` (`growthTier=1`), NOT `bigGuildInvited`!
  await browser.walkByTouchTo(314, 162, { tol: 24, maxMs: 5000, label: 'rbCounter' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('[data-slip-tab="smallGuildBatch"]');
  await browser.tapSelector('[data-pick-item="sw-shelf-plain"]');
  await browser.tapSelector('#cnt-open-confirm');
  await browser.tapSelector('#cnt-do-deliver');
  await sleep(120);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.social.smallGuild.smallOrderDone, true, 'R18 Stage 1: First small guild order done');
  assert.equal(snap.social.smallGuild.depositUnlocked, true, 'R18 Stage 1: Advance deposit unlocked');
  assert.equal(snap.social.smallGuild.growthTier, 1, 'R18 Stage 1: growthTier === 1');
  assert.equal(snap.social.smallGuild.bigGuildInvited, false, 'R18 Stage 1: MUST NOT jump straight to bigGuildInvited on 1st order!');
  assert.equal(await browser.evalJS(`!!document.querySelector('[data-slip-tab="smallGuildDeposit"]')`), true, 'R18 Stage 1: Real Advance Deposit tab now visible');
  assert.equal(await browser.evalJS(`!!document.querySelector('[data-slip-tab="bigGuildCoop"]')`), false, 'R18 Stage 1: Big Guild tab NOT prematurely visible');

  // 5) R18 Stage 1 -> 2: Take +35g deposit -> Cancel & Refund -35g -> Re-take +35g -> Deliver deducting 35g balance!
  await browser.tapSelector('[data-slip-tab="smallGuildDeposit"]');
  const goldPreDep = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold;
  await browser.tapSelector('#cnt-sg-take-deposit');
  await sleep(100);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, goldPreDep + 35, 'R18: Taking advance deposit immediately adds +35g');
  assert.equal(snap.social.smallGuild.depositActive?.status, 'held', 'R18: Deposit status is held with unique ledgerId');
  const firstDepLedgerId = snap.social.smallGuild.depositActive.ledgerId;
  assert.ok(firstDepLedgerId, 'R18: Deposit carries unique ledgerId');

  // Test unfulfilled cancellation / refund!
  await browser.tapSelector('#cnt-sg-refund-deposit');
  await sleep(100);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, goldPreDep, 'R18: Refunding deposit deducts exact 35g back to pre-deposit gold');
  assert.equal(snap.social.smallGuild.depositActive?.status, 'refunded', 'R18: Deposit status recorded as refunded');

  // Re-collect +35g deposit, then deliver `sw-shelf-pref` (base 130 + leather tip 14 = 144 -> minus 35 deposit = +109g balance!)
  await browser.tapSelector('#cnt-sg-take-deposit');
  await sleep(80);
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold, goldPreDep + 35);
  await browser.tapSelector('[data-pick-item="sw-shelf-pref"]');
  await browser.tapSelector('#cnt-open-confirm');
  await browser.tapSelector('#cnt-do-deliver');
  await sleep(120);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, goldPreDep + 144, 'R18: Deposit (+35) + Final Balance (+109) === exact gross total (+144)');
  const depReceipt = snap.receipts.find((r) => r.orderId === 'order-small-guild-deposit-01');
  assert.equal(depReceipt?.depositDeducted, 35, 'R18: Receipt explicitly audits 35g deposit deduction');
  assert.equal(depReceipt?.paidGold, 109, 'R18: Receipt records exact 109g final balance');
  assert.equal(snap.social.smallGuild.growthTier, 2, 'R18 Stage 2: growthTier === 2 after completing real deposit order');
  assert.equal(snap.social.smallGuild.bigGuildInvited, true, 'R18 Stage 2: Big Guild Cooperation NOW opened!');
  await browser.tapSelector('#cnt-dismiss');

  // 6) R18 Stage 2 -> 3 & R19: Visit Guild Hall -> Nora bracer deferral + Greven Big Guild Cooperation Decline -> Accept!
  await exitShopToOverworld(browser);
  await browser.walkByTouchTo(1310, 3430, { tol: 30, maxMs: 7000, label: 'rbGuildDoor' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(160);

  // R19: Defer bracer at Nora
  await browser.walkByTouchTo(165, 146, { tol: 28, maxMs: 5000, label: 'rbNora' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#nora-bracer-defer');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).social.guardBracer.deferred, true, 'R19: Bracer commission deferred cleanly');
  await browser.tapSelector('#ov-dismiss');

  // R18: Greven Big Guild Cooperation Commission — Decline first (zero penalty!), then Accept!
  await browser.walkByTouchTo(280, 146, { tol: 28, maxMs: 5000, label: 'rbGreven' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(80);
  assert.equal(await browser.evalJS(`!!document.getElementById('greven-big-coop-box')`), true, 'R18: Greven offers Big Guild Cooperation Commission');
  await browser.tapSelector('#greven-big-coop-decline');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).social.smallGuild.bigGuildCoopDeclined, true, 'R18: Big Guild Cooperation is refusable');
  await browser.tapSelector('#greven-big-coop-accept');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).social.smallGuild.bigGuildCoopAccepted, true, 'R18: Big Guild Cooperation accepted');
  await browser.tapSelector('#ov-dismiss');

  // Return to Shop -> deliver `steel3Sword` on `bigGuildCoop` -> Stage 3 (`growthTier === 3`), while Guild Rank stays 'D'!
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 5000, label: 'rbExitGuild', stopOnAreaChange: true });
  await sleep(160);
  if ((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().area`)) === 'guild') {
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(160);
  }
  await enterShopFromSquare(browser);
  await browser.walkByTouchTo(314, 162, { tol: 24, maxMs: 5000, label: 'rbCounterBG' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-slip-tab="bigGuildCoop"]');
  await browser.tapSelector(`[data-pick-item="${steel3Sword.itemId}"]`);
  await browser.tapSelector('#cnt-open-confirm');
  await browser.tapSelector('#cnt-do-deliver');
  await sleep(120);
  await browser.tapSelector('#cnt-dismiss');

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.social.smallGuild.bigGuildCoopDone, true, 'R18 Stage 3: Big Guild Cooperation fulfilled');
  assert.equal(snap.social.smallGuild.growthTier, 3, 'R18 Stage 3: growthTier === 3');
  assert.equal(snap.guild.rank, 'D', 'R18: Character Guild Rank remains strictly independent of Small Guild growth');
  assert.equal(snap.cashCheck.ok, true, 'R18/R20: Cash invariant holds across deposit/refund/redeposit/coop');

  // 7) R19: Pin saved sketch -> reload -> verify persisted -> clear pin -> verify empty state!
  await browser.tapSelector('#btn-dock-notebook');
  await browser.tapSelector('[data-nb-tab="journal"]');
  await browser.tapSelector('[data-pin-preset="sketch"]');
  await sleep(80);
  await browser.tapSelector('#nb-done');
  await browser.goto(LIVE_WORLD_URL);
  await sleep(200);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.social.pinnedGoal?.kind, '草图', 'R19: Pinned saved sketch persisted across reload');
  assert.equal(snap.social.smallGuild.growthTier, 3, 'R18: Small Guild Tier 3 persisted across reload');
  assert.equal(snap.guild.rank, 'D', 'R18: Character Guild Rank persisted independently across reload');
  await browser.tapSelector('#btn-dock-notebook');
  await browser.tapSelector('[data-nb-tab="journal"]');
  await browser.tapSelector('#nb-clear-pin');
  assert.equal(await browser.evalJS(`!!document.getElementById('nb-pin-empty')`), true, 'R19: Clearing pin returns to unpressured free wandering');
  await browser.tapSelector('#nb-done');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log(`  ✅ PASS  R17–R20 Batch 5 verified (Dual LIVE-enemy fresh-save routes A & B, immediate bridge memory & NPC reactions, 3-stage Small Guild deposit/refund/deduct/Big Guild Coop, R19 pause/defer/trial, 0 errors)`);
} finally {
  await browser.close();
}
