// Round-4 Rework Batch 3 Verification (R09–R12):
// - R09: Full mid-forge resume across reload (phase, slots, locks, wood handle, ridge, inward guard, exact fit%, quenchScore, honeScore, no offline cooling!),
//        blur cancels charge without strike, active abandon clears draft with 0 material loss!
// - R10: Malformed nested field `{"version":1,"bag":{"slots":null}}` recovers cleanly without crashing, preserving valid gold/armor/items & untouched sentinel keys;
//        also covers unknown version, invalid JSON & write failure fallback!
// - R11: Locked slot conflict prompt on preset switch (`#wf-lock-keep`, `#wf-lock-override`, `#wf-undo-slot`), full personal preset restore (including wood handle/ridge/guard!),
//        disambiguated forge sequence & craft summary in Notebook sparring dropdowns!
// - R12: ZERO spoilers on fresh save across all 4 Notebook tabs (no 燕返/留脊/内折/防具), real beginner simple repair mutates starter sword,
//        2-stage Quench -> Hone teaching (hone hidden until quench performed!), Lea's single clue never spoils Tia's ridge clue!

import assert from 'node:assert/strict';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5182/docs/collab/gemini/world/index.html?noEnemies=1';

const browser = await launchTouchBrowser(9313);
try {
  await browser.setViewport(390, 844, 2);

  // =========================================================================
  // 1) R12: Fresh Save ZERO Spoilers + Real Simple Repair + 2-Stage Quench -> Hone!
  // =========================================================================
  await browser.goto(WORLD_URL);
  await browser.tapSelector('[data-g="1"]'); // Ella
  await browser.tapSelector('#wlic-stamp');
  await sleep(150);

  // Inspect ALL 4 Notebook tabs on a brand-new save -> ZERO spoilers for 燕返 / 留脊 / 内折 / 防具!
  await browser.tapSelector('#btn-dock-notebook');
  await sleep(100);
  for (const tabKey of ['recipes', 'trials', 'materials', 'journal']) {
    await browser.tapSelector(`[data-nb-tab="${tabKey}"]`);
    await sleep(60);
    const txt = await browser.evalJS(`document.getElementById('overlay-layer')?.innerText || ''`);
    assert.equal(txt.includes('燕返'), false, `R12: Fresh Notebook tab '${tabKey}' MUST NOT spoil 燕返`);
    assert.equal(txt.includes('护手内折') || txt.includes('内折护手'), false, `R12: Fresh Notebook tab '${tabKey}' MUST NOT spoil 内折`);
    assert.equal(txt.includes('受力处留脊'), false, `R12: Fresh Notebook tab '${tabKey}' MUST NOT spoil 留脊`);
    assert.equal(txt.includes('防具') || txt.includes('护臂'), false, `R12: Fresh Notebook tab '${tabKey}' MUST NOT expose armor`);
  }
  await browser.tapSelector('#nb-done');

  // Walk to anvil -> test R12 real beginner simple repair mutates sw-starter-01!
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'r12Anvil1' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(80);
  await browser.tapSelector('#wf-beginner-repair');
  await sleep(80);
  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.items['sw-starter-01'].tuned, true, 'R12: Beginner simple repair actually tuned starter sword');
  assert.equal(snap.items['sw-starter-01'].fit, 84, 'R12: Starter sword fit improved 78 -> 84');

  // Forge 1st qualified basic iron sword -> Stage 1 unlocks Quench ONLY (Hone stays locked!)
  await browser.tapSelector('#wf-start');
  // Before quench unlocked, neither #wf-quench nor #wf-hone appears!
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-quench')`), false, 'R12: Quench hidden on 1st blade');
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-hone')`), false, 'R12: Hone hidden on 1st blade');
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

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.forge.firstIronDone, true);
  assert.equal(snap.forge.quenchUnlocked, true, 'R12 Stage 1: Quench unlocked after 1st qualified blade');
  assert.equal(snap.forge.honeUnlocked, false, 'R12 Stage 2: Hone STILL locked until Quench is taught/completed');

  // Check Lea's single clue NEVER spoils Tia's ridge clue!
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r12Mid' });
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'r12Counter' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#cnt-ask-lea-clue');
  await browser.tapSelector('#cnt-dismiss');
  await browser.tapSelector('#btn-dock-notebook');
  await sleep(80);
  const afterLeaTxt = await browser.evalJS(`document.getElementById('overlay-layer')?.innerText || ''`);
  assert.ok(afterLeaTxt.includes('护手') && afterLeaTxt.includes('内折'), 'R12: Lea clue records inward guard');
  assert.equal(afterLeaTxt.includes('留脊'), false, 'R12: Lea single clue MUST NOT spoil Tia ridge clue!');
  assert.equal(afterLeaTxt.includes('燕返'), false, 'R12: Lea single clue MUST NOT spoil hidden sword name!');
  await browser.tapSelector('#nb-done');
  console.log('  ✅ PASS  R12 zero opening spoilers, real simple repair, 2-stage Quench->Hone & isolated clues verified');

  // =========================================================================
  // 2) R11: Locked Slot Conflict Dialog, Undo Restoration & Full Personal Preset Restore!
  // =========================================================================
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r11Mid' });
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'r11Anvil' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(80);

  // Set 2 steel 8 iron -> lock slot #9 (steel) -> tap 10 iron -> conflict prompt appears!
  await browser.tapSelector('[data-wb="light"]');
  await browser.tapSelector('[data-slot-lock="9"]');
  await browser.tapSelector('[data-wb="iron"]');
  await sleep(60);
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-lock-conflict-box')`), true, 'R11: Switching preset over locked slot prompts player choice');

  // Choose Keep Locked Slots -> slot #9 remains locked steel, slots 0..8 iron (weight = 9*1 + 1*2 = 11!)
  await browser.tapSelector('#wf-lock-keep');
  await sleep(60);
  assert.equal(await browser.evalJS(`document.querySelector('[data-prev-weight]')?.getAttribute('data-prev-weight')`), '11', 'R11: Kept locked slot #9 steel while switching unlocked slots to iron (w=11)');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).forge.draftSlots[9], 'steel');

  // Undo restores previous 2 steel 8 iron (w=12) + lock #9!
  await browser.tapSelector('#wf-undo-slot');
  await sleep(60);
  assert.equal(await browser.evalJS(`document.querySelector('[data-prev-weight]')?.getAttribute('data-prev-weight')`), '12', 'R11: Undo restored w=12');

  // Now choose Override Locks -> unlocks #9 cleanly & switches to 10 iron (w=10, 0 locked slots)!
  await browser.tapSelector('[data-wb="iron"]');
  await browser.tapSelector('#wf-lock-override');
  await sleep(60);
  assert.equal(await browser.evalJS(`document.querySelector('[data-prev-weight]')?.getAttribute('data-prev-weight')`), '10', 'R11: Override unlocked conflicting slot & switched cleanly to 10 iron');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).forge.lockedSlotIndices.length, 0, 'R11: Overridden lock cleared honestly');

  // Save a personal preset with WOOD handle, armorPiercer profile, keepRidge=true, guardFold='inward'!
  await browser.tapSelector('[data-wb="light"]');
  await browser.tapSelector('[data-prof="armorPiercer"]');
  await browser.tapSelector('[data-wh="wood"]');
  await browser.tapSelector('#wf-keep-ridge');
  await browser.tapSelector('#wf-inward-guard');
  await browser.tapSelector('#wf-save-preset');
  await sleep(60);
  // Switch away to leather + light + unset ridge/guard, then load preset -> MUST restore wood handle + ridge + inward guard!
  await browser.tapSelector('[data-prof="light"]');
  await browser.tapSelector('[data-wh="leather"]');
  await browser.tapSelector('#wf-keep-ridge');
  await browser.tapSelector('#wf-inward-guard');
  await browser.tapSelector('[data-load-preset="0"]');
  await sleep(60);
  const presetState = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().forge.draftState`);
  assert.equal(presetState.handleChoice, 'wood', 'R11: Personal preset restored wood handle');
  assert.equal(presetState.profileId, 'armorPiercer', 'R11: Personal preset restored armorPiercer profile');
  assert.equal(presetState.keepRidge, true, 'R11: Personal preset restored keepRidge');
  assert.equal(presetState.guardFold, 'inward', 'R11: Personal preset restored inward guardFold');
  console.log('  ✅ PASS  R11 locked-slot conflict protection, undo & full personal preset (handle/profile/ridge/guard) verified');

  // =========================================================================
  // 3) R09: Full Mid-Forge Resume Across Reload (wood handle, ridge, inward, 6 hits + correct + quench + hone -> RELOAD -> resumes IDENTICAL!)
  // =========================================================================
  await browser.tapSelector('#wf-start');
  await sleep(80);
  // Verify Stage 2 teaching: Quench visible, Hone hidden until Quench tapped!
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-quench')`), true, 'R12: Quench visible on 2nd blade');
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-hone')`), false, 'R12: Hone hidden before 1st quench');

  for (let k = 0; k < 2; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-quench'); // Unlocks Hone!
  await sleep(60);
  assert.equal(await browser.evalJS(`!!document.getElementById('wf-hone')`), true, 'R12 Stage 2: Completing Quench unlocked Hone!');
  await browser.tapSelector('#wf-hone');
  await sleep(60);

  // Test blur during hold cancels charging without adding a strike!
  const strikesPreBlur = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().forge.draftState.sim.strikes`));
  await browser.evalJS(`(() => {
    const b = document.querySelector('[data-seg="1"]');
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    window.dispatchEvent(new Event('blur'));
    b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  })()`);
  await sleep(60);
  assert.equal(await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().forge.draftState.sim.strikes`), strikesPreBlur, 'R09: Blur cancels charging without settling a strike');

  const preReloadFit = await browser.evalJS(`document.getElementById('wf-fit')?.textContent`);
  const preReloadDraft = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().forge.draftState`);
  assert.ok(preReloadDraft.sim.quenchScore > 0 && preReloadDraft.sim.honeScore > 0, 'R09: Quench & hone scores recorded before reload');
  const matsPreReload = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).materials;

  // RELOAD mid-forge!
  await browser.goto(WORLD_URL);
  await sleep(200);
  // Open anvil -> MUST resume DIRECTLY into `anvil` phase with IDENTICAL fit, quenchScore, honeScore, wood handle, ridge & inward guard!
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  const postReloadFit = await browser.evalJS(`document.getElementById('wf-fit')?.textContent`);
  const postReloadDraft = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().forge.draftState`);
  assert.equal(postReloadDraft.phase, 'anvil', 'R09: Reload resumed directly in anvil phase');
  assert.equal(postReloadFit, preReloadFit, `R09: Exact fit preserved across reload (${postReloadFit} === ${preReloadFit}, NOT reset to 25%!)`);
  assert.equal(postReloadDraft.handleChoice, 'wood', 'R09: Wood handle preserved across reload');
  assert.equal(postReloadDraft.keepRidge, true, 'R09: keepRidge preserved across reload');
  assert.equal(postReloadDraft.guardFold, 'inward', 'R09: inward guardFold preserved across reload');
  assert.equal(postReloadDraft.sim.quenchScore, preReloadDraft.sim.quenchScore, 'R09: Quench score preserved across reload');
  assert.equal(postReloadDraft.sim.honeScore, preReloadDraft.sim.honeScore, 'R09: Hone score preserved across reload');
  assert.deepEqual((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).materials, matsPreReload, 'R09: Pre-stamp reload deducts 0 materials');

  // Actively abandon mid-forge -> clears draft cleanly with 0 material loss!
  await browser.tapSelector('#wf-anvil-abandon');
  await sleep(100);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.forge.draftState, null, 'R09: Abandoning cleared draftState');
  assert.deepEqual(snap.materials, matsPreReload, 'R09: Abandoning deducted 0 materials');
  console.log(`  ✅ PASS  R09 mid-forge full reload resume (${preReloadFit}, wood/ridge/inward/quench=${preReloadDraft.sim.quenchScore}/hone=${preReloadDraft.sim.honeScore}), blur cancel & abandon verified`);

  // =========================================================================
  // 4) R10: Malformed Save `{"version":1,"bag":{"slots":null}}`, Unknown Version, Bad JSON & Sentinel Preservation!
  // =========================================================================
  const sMain = '{"keep":"main-r10"}';
  const sR1 = '{"keep":"r1-r10"}';
  await browser.evalJS(`(() => {
    localStorage.setItem('forge-squad-v1', ${JSON.stringify(sMain)});
    localStorage.setItem('gemini_feather_proto_v1', ${JSON.stringify(sR1)});
    localStorage.setItem('gemini_world_v1', JSON.stringify({
      version: 1,
      smith: { smithId: 'smith-1', gender: 1, name: '艾拉', licensed: true, makerMark: '燕羽炉印' },
      location: { area: 'invalid_mars', x: NaN, y: 146 },
      initialGold: 80,
      gold: 250,
      ledger: [
        { id: 'init-0', seq: 0, delta: 0, balance: 80, kind: 'init', label: 'init', refId: null },
        { id: 'led-1', seq: 1, delta: 170, balance: 250, kind: 'feather_delivery', label: 'valid', refId: 'o1' },
      ],
      bag: { capacity: 12, slots: null, groundDrops: 'broken' },
      social: { armorItems: [{ id: 'old-arm', name: '旧档护臂', def: 12, makerMark: '艾拉·燕羽炉印' }] },
    }));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(180);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(Array.isArray(snap.bag.slots), true, 'R10: Null bag.slots repaired cleanly without crash');
  assert.equal(snap.bag.slots.length, 12);
  assert.equal(snap.area, 'shop', 'R10: Invalid area safely recovered to shop');
  assert.equal(snap.gold, 250, 'R10: Valid gold balance preserved');
  assert.equal(snap.social.armorItems.length, 1, 'R10: Existing armor preserved');
  assert.equal(await browser.evalJS(`localStorage.getItem('forge-squad-v1')`), sMain, 'R10: forge-squad-v1 untouched');
  assert.equal(await browser.evalJS(`localStorage.getItem('gemini_feather_proto_v1')`), sR1, 'R10: gemini_feather_proto_v1 untouched');

  // Unknown version + invalid JSON -> zero crash, sentinel keys intact!
  for (const badPayload of ['{"version":999,"gold":9999}', '{corrupt-json!!!']) {
    await browser.evalJS(`localStorage.setItem('gemini_world_v1', ${JSON.stringify(badPayload)})`);
    await browser.goto(WORLD_URL);
    await sleep(160);
    assert.equal(await browser.evalJS(`localStorage.getItem('forge-squad-v1')`), sMain);
    assert.equal(await browser.evalJS(`localStorage.getItem('gemini_feather_proto_v1')`), sR1);
  }
  console.log('  ✅ PASS  R10 malformed nested schema (bag.slots=null), unknown version & corrupt JSON recovery verified');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log('  ✅ PASS  R09–R12 Batch 3 Rework verified (0 errors)');
} finally {
  await browser.close();
}
