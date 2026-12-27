// Automated verification for Batch 1 (G01–G04) against live Vite dev server.
import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp-driver.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.PROTO_URL || 'http://127.0.0.1:5179/docs/collab/gemini/index.html';
const SHOTS = join(__dir, '..', 'screenshots');

const browser = await launchBrowser(9241);
try {
  // 1) Check 320x568 viewport readability & overflow (G01)
  await browser.setViewport(320, 568, 2);
  await browser.goto(BASE_URL);
  await browser.evalJS('localStorage.clear()');
  await browser.goto(BASE_URL);

  const layout320 = await browser.evalJS(`(() => {
    const slip = document.querySelector('.order-slip');
    const txt = slip ? slip.innerText : '';
    const shell = document.getElementById('shell');
    return {
      hasSlip: !!slip,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      shellW: shell ? shell.getBoundingClientRect().width : 0,
      hasCustomer: txt.includes('莉雅'),
      hasWeight: txt.includes('12'),
      hasSteel: txt.includes('2'),
      hasBase: txt.includes('126'),
      hasTip: txt.includes('12'),
    };
  })()`);
  assert.equal(layout320.hasSlip, true, 'Order slip must render');
  assert.equal(layout320.overflowX, false, 'No horizontal overflow at 320px');
  assert.equal(layout320.hasCustomer && layout320.hasWeight && layout320.hasSteel && layout320.hasBase && layout320.hasTip, true, 'All 4-line slip facts visible at 320px');

  await browser.screenshot(join(SHOTS, 'batch1-slip-320.png'));

  // 2) Switch to 390x844 and verify all 8 cases (G02 + G03)
  await browser.setViewport(390, 844, 2);
  await sleep(150);

  const expectedMap = [
    ['plain', true, 'ok', '126 金'],
    ['preferred', true, 'ok', '138 金'],
    ['heavy', false, 'tooHeavy', '0 金'],
    ['tooLittleSteel', false, 'needSteel', '0 金'],
    ['wrongKind', false, 'wrongKind', '0 金'],
    ['worn', false, 'worn', '0 金'],
    ['reserved', false, 'reserved', '0 金'],
    ['sold', false, 'sold', '0 金'],
  ];

  for (const [id, elig, reason, totalText] of expectedMap) {
    await browser.click(`.rack-item[data-case-id="${id}"]`);
    const snap = await browser.evalJS(`(() => {
      const vb = document.querySelector('.verdict-bar');
      const total = document.querySelector('.quote-box .total')?.textContent?.trim();
      const btn = document.getElementById('btn-open-confirm');
      return {
        eligible: vb?.getAttribute('data-eligible') === 'true',
        reason: vb?.getAttribute('data-reason'),
        total,
        btnDisabled: !!btn?.disabled,
      };
    })()`);
    assert.equal(snap.eligible, elig, `Case ${id} eligible mismatch`);
    assert.equal(snap.reason, reason, `Case ${id} reason mismatch`);
    assert.equal(snap.total, totalText, `Case ${id} quote mismatch`);
    assert.equal(snap.btnDisabled, !elig, `Case ${id} confirm button state mismatch`);
  }

  // Capture preferred sword close-up at 390x844
  await browser.click('.rack-item[data-case-id="preferred"]');
  await browser.screenshot(join(SHOTS, 'batch1-slip-390.png'));

  // 3) Test cancel preserves selection (G04)
  await browser.click('#btn-open-confirm');
  await browser.click('#btn-cancel-confirm');
  const afterCancel = await browser.evalJS(`window.FeatherUI.getState().feather.selectedCaseId`);
  assert.equal(afterCancel, 'preferred', 'Cancel must preserve selected sword');

  // 4) Test rapid double-click produces only ONE receipt & single gold addition (G04)
  await browser.click('#btn-open-confirm');
  const beforeGold = await browser.evalJS(`window.FeatherUI.getState().demoGold`);
  await browser.evalJS(`(() => {
    const btn = document.getElementById('btn-do-deliver');
    btn.click();
    btn.click();
    btn.click();
  })()`);
  await sleep(220);
  const afterDeal = await browser.evalJS(`(() => {
    const s = window.FeatherUI.getState();
    const modals = document.querySelectorAll('[data-receipt-no]').length;
    return { gold: s.demoGold, rec: s.deliveryRecord, modals };
  })()`);
  assert.equal(afterDeal.gold, beforeGold + 138, 'Gold must only increase once (+138)');
  assert.equal(afterDeal.rec?.caseId, 'preferred');
  assert.equal(afterDeal.rec?.paidGold, 138);
  assert.equal(afterDeal.modals, 1, 'Exactly one receipt shown');

  await browser.screenshot(join(SHOTS, 'batch1-receipt-390.png'));

  // 5) Test retry returns to initial state (G04)
  await browser.click('#btn-receipt-retry');
  const afterReset = await browser.evalJS(`(() => {
    const s = window.FeatherUI.getState();
    return { gold: s.demoGold, rec: s.deliveryRecord, sel: s.feather.selectedCaseId };
  })()`);
  assert.equal(afterReset.rec, null, 'Delivery record must be null after retry');
  assert.equal(afterReset.gold, 80, 'Demo gold restored after retry');
  assert.equal(afterReset.sel, 'plain', 'Selection reset to plain');

  // 6) Test empty & load failure recovery (G03)
  await browser.click('#btn-devtools');
  await browser.click('#dt-sim-empty');
  assert.equal(await browser.evalJS(`!!document.getElementById('btn-restore-empty')`), true, 'Empty state recovery button present');
  await browser.click('#btn-restore-empty');
  assert.equal(await browser.evalJS(`document.querySelectorAll('.rack-item').length`), 8, 'Restored 8 cases from empty');

  await browser.click('#dt-sim-error');
  assert.equal(await browser.evalJS(`!!document.getElementById('btn-retry-load')`), true, 'Error recovery button present');
  await browser.click('#btn-retry-load');
  await sleep(200);
  assert.equal(await browser.evalJS(`document.querySelectorAll('.rack-item').length`), 8, 'Restored 8 cases from error');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  const hasUndef = await browser.evalJS(`document.body.innerText.includes('undefined') || document.body.innerText.includes('NaN')`);
  assert.equal(hasUndef, false, 'UI must never display undefined or NaN');

  console.log('BATCH 1 PASS: G01–G04 verified (320px/390px, 8 cases, cancel, rapid click, retry, empty/error recovery, 0 errors)');
} finally {
  await browser.close();
}
