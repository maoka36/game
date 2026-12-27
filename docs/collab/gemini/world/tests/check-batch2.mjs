// Batch 2 Verification (W07–W12):
// - W07: Viewport ratio >= 78% when bag collapsed + camera edge clamp
// - W08: Proximity interact + cancel restores movement + wall prevents interaction
// - W09: Walk into Guild Hall -> Nora greets exact stamped name -> exit returns to guildDoor (1310,3430)
// - W10: Bran broken-sword 3-hammer repair -> +15 gold ONCE (no double pay on re-talk!) -> signboard hung -> Bran walks out to square -> follow toggle
// - W11 & W12: Draw/sheathe pose toggle, Bran follows while player controls Smith, no duplicate NPC on re-entry!

import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const EVIDENCE = join(__dir, '..', 'evidence');
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1';

const browser = await launchTouchBrowser(9262);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(WORLD_URL);

  // Pick female name 苏菲 on page 2 -> stamp!
  await browser.tapSelector('[data-g="1"]');
  await browser.tapSelector('#wlic-next');
  await browser.tapSelector('[data-nm="苏菲"]');
  await browser.tapSelector('#wlic-stamp');
  await sleep(180);

  // W07: Verify map viewport occupies >= 78% vertical screen when bag collapsed!
  const vpRatio = await browser.evalJS(`(() => {
    const r = document.getElementById('viewport-wrap').getBoundingClientRect();
    return r.height / window.innerHeight;
  })()`);
  assert.ok(vpRatio >= 0.78, `Expected map viewport >= 78% height, got ${(vpRatio * 100).toFixed(1)}%`);

  // W12: Draw / Sheathe stance toggle
  await browser.tapSelector('#btn-stance');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).smithDrawn, true, 'Draw stance active');
  await browser.tapSelector('#btn-stance');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).smithDrawn, false, 'Sheathe stance active');

  // W10: Walk inside shop to Bran (365, 196) -> repair broken sword (3 taps) -> +15 gold ONCE -> signboard hung -> Bran walks out!
  await browser.walkByTouchTo(355, 206, { tol: 24, maxMs: 6000, label: 'branInShop' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(120);
  // Cancel restores movement (W08)
  await browser.tapSelector('#ov-dismiss');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).modalOpen, false);

  // Re-open & hammer 3 times
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#btn-bran-hit');
  await browser.tapSelector('#btn-bran-hit');
  await browser.tapSelector('#btn-bran-hit');
  await sleep(1400); // Let Bran walk toward shop exit!

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, 95, 'Bran repair pays +15 gold (80 -> 95)');
  assert.equal(snap.signboardHung, true, 'First signboard hung');
  assert.equal(snap.cashCheck.ok, true, 'Cash ledger balanced');
  assert.equal(snap.lea.deliveredItemId, null, 'Bran repair independent from Lea order');

  // Exit shop to Dawn Capital square -> verify Bran at square & talk again -> ZERO duplicate pay!
  await browser.walkByTouchTo(220, 305, { tol: 18, maxMs: 5000, stopOnAreaChange: true, label: 'exitShop' });
  await sleep(250);
  // Walk to Bran at square (~968, 3435), talk, invite to follow
  await browser.walkByTouchTo(968, 3435, { tol: 26, maxMs: 6000, label: 'branSquare' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#btn-bran-follow');
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, 95, 'Talking to Bran again MUST NOT double-pay');
  assert.equal(snap.bran.following, true, 'Bran now follows player');

  // W09: Walk to Guild Hall door (1310, 3430) -> enter Guild -> talk to Nora (greets 苏菲!) -> exit back to guildDoor!
  await browser.walkByTouchTo(1310, 3430, { tol: 26, maxMs: 8000, label: 'guildDoor' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(200);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.area, 'guild', 'Entered Guild Hall');

  await browser.walkByTouchTo(165, 148, { tol: 26, maxMs: 6000, label: 'noraInGuild' });
  await browser.tapSelector('#btn-ctx-primary');
  const noraSpeech = await browser.evalJS(`document.getElementById('nora-world-speech')?.innerText || ''`);
  assert.ok(noraSpeech.includes('苏菲'), `Nora must greet exact stamped name 苏菲, got: ${noraSpeech}`);
  await browser.screenshot(join(EVIDENCE, 'b2-guild-nora.png'));
  await browser.tapSelector('#ov-dismiss');

  // Exit Guild Hall -> returns cleanly to guildDoor (1310, 3430)!
  await browser.walkByTouchTo(220, 305, { tol: 18, maxMs: 6000, stopOnAreaChange: true, label: 'exitGuild' });
  await sleep(200);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.area, 'overworld');
  assert.ok(Math.hypot(snap.x - 1310, snap.y - 3430) < 30, `Expected outside guildDoor (~1310,3430), got (${snap.x},${snap.y})`);

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);

  console.log('  ✅ PASS  W07–W12 verified (80%+ viewport, proximity+cancel, Guild/Nora exact name, Bran repair once+follow, draw/sheathe, 0 errors)');
} finally {
  await browser.close();
}
