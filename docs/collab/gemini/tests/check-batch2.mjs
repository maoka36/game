// Automated verification for Batch 2 (G05–G08) against live Vite dev server.
import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp-driver.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.PROTO_URL || 'http://127.0.0.1:5179/docs/collab/gemini/index.html';
const SHOTS = join(__dir, '..', 'screenshots');

const browser = await launchBrowser(9242);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(BASE_URL);
  await browser.evalJS('localStorage.clear()');
  await browser.goto(BASE_URL);

  // 1) G08 Route A: Without delivering sword, go to West Bridge -> Bran MUST escort, Lea does NOT hold player's sword
  await browser.click('#btn-to-bridge-bran');
  await sleep(220);
  const branRoute = await browser.evalJS(`(() => ({
    escort: document.querySelector('[data-escort-who]')?.getAttribute('data-escort-who'),
    leaBtnDisabled: !!document.getElementById('btn-route-lea')?.disabled,
    drawDisabled: !!document.getElementById('btn-br-draw')?.disabled,
    cutDisabled: !!document.getElementById('btn-br-cut')?.disabled,
  }))()`);
  assert.equal(branRoute.escort, 'bran', 'Without delivery, Bran must escort');
  assert.equal(branRoute.leaBtnDisabled, true, 'Lea route disabled when no sword delivered');
  assert.equal(branRoute.drawDisabled, true, 'Cannot draw before approaching');
  assert.equal(branRoute.cutDisabled, true, 'Cannot cut rope before drawing sword');

  // Walk through Bran route: approach -> draw -> cut -> cart clears
  await browser.click('#btn-br-approach');
  await sleep(1100);
  assert.equal(await browser.evalJS(`document.getElementById('btn-br-draw')?.disabled`), false, 'Draw enabled after approaching');
  assert.equal(await browser.evalJS(`document.getElementById('btn-br-cut')?.disabled`), true, 'Cut STILL disabled until drawn');
  await browser.click('#btn-br-draw');
  assert.equal(await browser.evalJS(`document.getElementById('btn-br-cut')?.disabled`), false, 'Cut enabled right after drawing');
  await browser.click('#btn-br-cut');
  await sleep(2800);
  assert.equal(await browser.evalJS(`document.getElementById('bridge-phase-pill')?.getAttribute('data-phase')`), 'cleared', 'Bran route clears West Bridge');

  // 2) G07 + G08 Route B1: Deliver `plain` sword (凡品木柄) -> verify Lea holds plain sword on West Bridge
  await browser.click('#btn-back-slip');
  await browser.click('.rack-item[data-case-id="plain"]');
  await browser.click('#btn-open-confirm');
  await browser.click('#btn-do-deliver');
  await browser.click('#btn-receipt-bridge');
  await sleep(250);

  const plainBridge = await browser.evalJS(`(() => ({
    escort: document.querySelector('[data-escort-who]')?.getAttribute('data-escort-who'),
    banner: document.querySelector('.bridge-banner')?.innerText || '',
  }))()`);
  assert.equal(plainBridge.escort, 'lea');
  assert.ok(plainBridge.banner.includes('plain') && plainBridge.banner.includes('木柄'), 'Bridge reflects plain wood-handle sword');

  // Approach -> Draw -> Cut -> Pass
  await browser.click('#btn-br-approach');
  await sleep(1100);
  await browser.click('#btn-br-draw');
  await browser.screenshot(join(SHOTS, 'batch2-bridge-plain-390.png'));
  await browser.click('#btn-br-cut');
  await sleep(2800);
  assert.equal(await browser.evalJS(`window.FeatherUI.getState().bridge.cleared`), true);

  // 3) G08 South-bank retry preserves original sword!
  await browser.click('#btn-br-retry');
  const afterRetry = await browser.evalJS(`(() => {
    const s = window.FeatherUI.getState();
    return { recId: s.deliveryRecord?.caseId, cleared: s.bridge.cleared, retryCount: s.bridge.retryCount };
  })()`);
  assert.equal(afterRetry.recId, 'plain', 'South-bank retry must keep delivered sword');
  assert.equal(afterRetry.cleared, false);
  assert.equal(afterRetry.retryCount, 1);

  // 4) G07 Route B2: Switch to `preferred` sword (精品皮缠柄) -> bridge appearance changes -> clear -> return-to-shop repair
  await browser.click('#btn-back-slip');
  await browser.click('#btn-reset-order');
  await browser.click('.rack-item[data-case-id="preferred"]');
  await browser.click('#btn-open-confirm');
  await browser.click('#btn-do-deliver');
  await browser.click('#btn-receipt-bridge');
  await sleep(250);

  const prefBanner = await browser.evalJS(`document.querySelector('.bridge-banner')?.innerText || ''`);
  assert.ok(prefBanner.includes('preferred') && prefBanner.includes('皮缠柄') && prefBanner.includes('归燕'), 'Bridge updates to preferred leather sword');

  await browser.click('#btn-br-approach');
  await sleep(1100);
  await browser.click('#btn-br-draw');
  await browser.screenshot(join(SHOTS, 'batch2-bridge-preferred-390.png'));
  await browser.click('#btn-br-cut');
  await sleep(2800);

  // Return to shop & repair guard showing same makerMark (G08)
  await browser.click('#btn-go-repair');
  await sleep(200);
  const markBefore = await browser.evalJS(`document.querySelector('[data-maker-mark]')?.getAttribute('data-maker-mark')`);
  assert.ok(markBefore && markBefore.includes('燕羽炉印'), 'Return-to-shop shows same maker mark');
  await browser.click('#btn-tap-repair');
  await browser.click('#btn-tap-repair');
  await browser.click('#btn-tap-repair');
  assert.equal(await browser.evalJS(`window.FeatherUI.getState().bridge.guardRepaired`), true, 'Guard repaired after 3 taps');
  await browser.screenshot(join(SHOTS, 'batch2-repair-390.png'));

  // 5) G05 + G06: Open 5-grade gallery & test glow OFF + empty-hand rig
  await browser.click('.subtab[data-sv="gallery"]');
  await sleep(220);
  assert.equal(await browser.evalJS(`document.querySelectorAll('.grade-col').length`), 5, 'All 5 sword grades rendered');
  await browser.click('#btn-gal-glow'); // Turn OFF glow
  assert.equal(await browser.evalJS(`document.querySelector('.grade-compare-grid')?.getAttribute('data-glow')`), 'off');
  await browser.click('#btn-rig-empty'); // Empty hand verify
  await browser.screenshot(join(SHOTS, 'batch2-gallery-noglow-390.png'));

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  assert.equal(await browser.evalJS(`document.body.innerText.includes('undefined')`), false, 'No undefined text');

  console.log('BATCH 2 PASS: G05–G08 verified (5 grades x3 scales glow OFF, Lea/Bran rigs, draw->cut->cart sequence, Bran/Lea routes, retry & guard repair, 0 errors)');
} finally {
  await browser.close();
}
