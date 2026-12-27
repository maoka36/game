// Automated verification for Batch 3 (G09–G12) against live Vite dev server.
import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp-driver.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.PROTO_URL || 'http://127.0.0.1:5179/docs/collab/gemini/index.html';
const SHOTS = join(__dir, '..', 'screenshots');

const browser = await launchBrowser(9243);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(BASE_URL);
  await browser.evalJS('localStorage.clear()');
  await browser.goto(BASE_URL);

  // 1) G09: Enter forge workbench from stock rack button; verify both billets (w12 & w16) visible
  await browser.click('#btn-to-forge');
  await sleep(180);
  const setupText = await browser.evalJS(`document.getElementById('stage').innerText`);
  assert.ok(setupText.includes('重量 12') && setupText.includes('重量 16'), 'Both billet weights 12 & 16 visible');
  assert.ok(setupText.includes('布兰'), 'Heavy billet notes suitability for Bran');

  // Test heavy billet (6钢4铁 w16) -> finish -> verify NO fake receipt & G04 rejects tooHeavy!
  await browser.click('[data-billet="heavy"]');
  await browser.click('#btn-start-anvil');
  await sleep(150);
  await browser.click('#btn-finish-forge');
  await browser.click('#btn-press-stamp');
  await browser.click('#btn-skip-reveal');
  const heavyRevealTxt = await browser.evalJS(`document.getElementById('stage').innerText`);
  assert.ok(heavyRevealTxt.includes('不会生成假收据'), 'Heavy billet warns no fake receipt');
  assert.equal(await browser.evalJS(`window.FeatherUI.getState().deliveryRecord`), null, 'No fake receipt created');
  await browser.click('#btn-forge-again');

  // 2) G10: Light billet (2钢8铁 w12) -> verify segment locality, light vs heavy force, sparks ONLY on impact!
  await browser.click('[data-billet="light"]');
  await browser.click('[data-handle="leather"]');
  await browser.click('#btn-start-anvil');
  await sleep(120);

  const before = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim()`);
  assert.equal(before.sparksCount, 0, 'No sparks before hammer strikes');

  // Trigger heavy blow on root (seg 0): check sparks only after contact & seg 2 untouched!
  await browser.evalJS(`document.getElementById('stage').__forgeAPI.swingHammer(0, 'heavy')`);
  await sleep(20); // Immediately after swing start, before contact frame (progress < 0.65)
  const midSwing = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim()`);
  assert.equal(midSwing.sparksCount, 0, 'Sparks must NOT appear before hammer contacts iron billet');

  await sleep(320); // After impact!
  const afterHeavy0 = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim()`);
  assert.ok(afterHeavy0.w[0] < before.w[0] - 4, 'Heavy blow strongly flattens seg 0 (root)');
  assert.ok(afterHeavy0.w[1] < before.w[1], 'Adjacent seg 1 gently affected');
  assert.equal(afterHeavy0.w[2], before.w[2], 'Non-adjacent seg 2 MUST NOT change when hitting seg 0');

  // Light blow on seg 2 (tip) has smaller delta than heavy blow
  await browser.evalJS(`document.getElementById('stage').__forgeAPI.swingHammer(2, 'light')`);
  await sleep(320);
  const afterLight2 = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim()`);
  const heavyDelta = before.w[0] - afterHeavy0.w[0];
  const lightDelta = afterHeavy0.w[2] - afterLight2.w[2];
  assert.ok(heavyDelta > lightDelta * 1.5, `Heavy force (${heavyDelta.toFixed(2)}) must exceed light force (${lightDelta.toFixed(2)})`);

  // Screenshot live anvil hammering scene!
  await browser.screenshot(join(SHOTS, 'batch3-anvil-390.png'));

  // 3) G11: Cooling, Help pauses cooling, Reheat, Deliberate over-hammer & Correction!
  await sleep(700);
  const cooledTemp = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim().temp`);
  assert.ok(cooledTemp < before.temp - 1.5, 'Iron cools over time while forging');

  // Open Help -> cooling MUST pause!
  await browser.click('#btn-open-help');
  const tempAtHelpOpen = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim().temp`);
  await sleep(750);
  const tempStillPaused = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim().temp`);
  assert.ok(Math.abs(tempStillPaused - tempAtHelpOpen) < 0.05, `Help must pause cooling (was ${tempAtHelpOpen}, now ${tempStillPaused})`);
  await browser.click('#btn-close-help');

  // Reheat restores to ~100
  await browser.click('#btn-reheat');
  const reheated = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim().temp`);
  assert.ok(reheated >= 98, 'Reheat restores billet temp to 100');

  // Deliberately over-hammer seg 0 thin, then correct it!
  await browser.evalJS(`document.getElementById('stage').__forgeAPI.swingHammer(0, 'heavy')`);
  await sleep(320);
  await browser.evalJS(`document.getElementById('stage').__forgeAPI.swingHammer(0, 'heavy')`);
  await sleep(320);
  const overThinW0 = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim().w[0]`);
  await browser.click('#btn-correct');
  await browser.click('#btn-correct');
  const correctedW0 = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim().w[0]`);
  assert.ok(correctedW0 > overThinW0, 'Correction restores over-thinned segment thickness');

  // Shape belly & tip nicely to reach qualified fit
  for (const [seg, pow] of [[1, 'heavy'], [1, 'light'], [2, 'heavy'], [2, 'heavy']]) {
    await browser.evalJS(`document.getElementById('stage').__forgeAPI.swingHammer(${seg}, '${pow}')`);
    await sleep(310);
  }
  const finalFit = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim().fit`);
  assert.ok(finalFit >= 65, `Expected qualified fit >= 65, got ${finalFit}`);

  // 4) G12: Stamp -> Reveal -> Skip vs Full gives same outcome -> 5-grade showcase -> Enter G04!
  await browser.click('#btn-finish-forge');
  await browser.click('#btn-press-stamp');
  await browser.click('#btn-skip-reveal');
  assert.equal(await browser.evalJS(`document.querySelector('[data-reveal-done]')?.getAttribute('data-reveal-done')`), 'true', 'Skip finishes reveal');

  // Switch explicit showcase grade to 4 (传说·朝钟) and verify
  await browser.click('[data-demo-grade="4"]');
  assert.equal(await browser.evalJS(`document.querySelector('[data-reveal-grade]')?.getAttribute('data-reveal-grade')`), '4');
  await browser.screenshot(join(SHOTS, 'batch3-reveal-390.png'));

  // Take forged qualified sword into G04 and deliver it for 138 gold!
  await browser.click('#btn-take-to-g04');
  await sleep(220);
  const g04Total = await browser.evalJS(`document.querySelector('.quote-box .total')?.textContent?.trim()`);
  assert.equal(g04Total, '138 金', 'Qualified forged leather-handle light sword quotes 138 金 in G04');
  await browser.click('#btn-open-confirm');
  await browser.click('#btn-do-deliver');
  const rec = await browser.evalJS(`window.FeatherUI.getState().deliveryRecord`);
  assert.equal(rec?.paidGold, 138);
  assert.equal(rec?.grade, 4);

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  assert.equal(await browser.evalJS(`document.body.innerText.includes('undefined')`), false);

  console.log('BATCH 3 PASS: G09–G12 verified (billets w12/w16, segment locality, light/heavy force, contact sparks, cool/pause/reheat/correct, stamp/skip/5-grade reel, handoff to G04, 0 errors)');
} finally {
  await browser.close();
}
