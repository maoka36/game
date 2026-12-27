// Automated verification for Batch 5 (G17–G20) against live Vite dev server.
import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp-driver.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.PROTO_URL || 'http://127.0.0.1:5179/docs/collab/gemini/index.html';
const SHOTS = join(__dir, '..', 'screenshots');

const browser = await launchBrowser(9245);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(BASE_URL);
  await browser.evalJS('localStorage.clear()');
  await browser.goto(BASE_URL);

  // First deliver preferred sword so G19/G20 ledger & map trace a real receipt!
  await browser.click('.rack-item[data-case-id="preferred"]');
  await browser.click('#btn-open-confirm');
  await browser.click('#btn-do-deliver');
  await browser.click('#btn-close-receipt');

  // Navigate to Bag / Map / Ledger scene
  await browser.click('#btn-devtools');
  await browser.click('[data-scene="bag-map-ledger"]');
  await browser.click('#btn-devtools');
  await sleep(180);

  // 1) G17: Switch 8/12/16/20, flip to page 2 at 12 slots, move slot #12 -> Safe Slot one-handed!
  for (const cap of [8, 16, 20, 12]) {
    await browser.click(`[data-bag-cap="${cap}"]`);
    assert.equal(await browser.evalJS(`Number(document.getElementById('bag-grid')?.getAttribute('data-cap'))`), cap);
  }
  await browser.click('[data-bag-page="1"]'); // Page 2 shows slots 9-12
  await browser.click('[data-slot="11"]'); // Select slot #12 (秘银原矿)
  await browser.click('#btn-move-to-safe');
  const safeName = await browser.evalJS(`document.getElementById('safe-slot-name')?.textContent || ''`);
  assert.ok(safeName.includes('秘银原矿'), `Slot #12 must move to Safe Slot (got: ${safeName})`);

  // 2) G18: Full-bag partial pickup: steel 4/5 + all 8 slots full -> pick 3 -> +1 in bag, 2 remain on ground! Free space -> pick remaining 2!
  await browser.click('#btn-preset-full8');
  await browser.click('[data-pick-drop="drop-steel-3"]');
  const afterPartial = await browser.evalJS(`(() => {
    const bd = window.FeatherUI.getState().bagDemo;
    return {
      steelCnt: bd.slots[0]?.count,
      groundCnt: bd.groundDrops[0]?.count,
      log: bd.lastPickupLog,
    };
  })()`);
  assert.equal(afterPartial.steelCnt, 5, 'Steel 4/5 must top up to 5/5');
  assert.equal(afterPartial.groundCnt, 2, 'Remaining 2 steel MUST stay on ground');
  assert.ok(afterPartial.log.includes('装入 1') && afterPartial.log.includes('余 2'), 'Log shows +1 and 2 remaining');

  // Discard slot 7 (碎兽皮) to free a slot, then pick remaining 2 steel!
  await browser.click('[data-slot="7"]');
  await browser.click('#btn-discard-slot');
  await browser.click('[data-pick-drop="drop-steel-3"]');
  assert.equal(await browser.evalJS(`window.FeatherUI.getState().bagDemo.groundDrops.length`), 0, 'Remaining 2 picked up after freeing space');

  // 3) G18: Equip swap + sell old sword #SW-01 + simulate deposit -> #SW-01 appears ONLY ONCE (0 in stock, 1 in soldHistory)!
  await browser.click('[data-slot="6"]'); // 良品初羽剑 #SW-02
  await browser.click('#btn-equip-slot');
  // Now #SW-01 is in slot 6 -> select slot 6 and sell it!
  await browser.click('[data-slot="6"]');
  await browser.click('#btn-sell-slot');
  await browser.click('#btn-sim-deposit');
  const sw01Check = await browser.evalJS(`(() => {
    const bd = window.FeatherUI.getState().bagDemo;
    const inStock = [bd.equippedWeapon, ...bd.slots, ...(bd.warehouse || [])].filter(x => x && x.uid === 'sw-01').length;
    const inSold = bd.soldHistory.filter(x => x.uid === 'sw-01').length;
    return { inStock, inSold };
  })()`);
  assert.equal(sw01Check.inStock, 0, 'Sold old sword must NOT reappear in stock/bag/warehouse');
  assert.equal(sw01Check.inSold, 1, 'Sold old sword appears exactly once in sold record');
  await browser.screenshot(join(SHOTS, 'batch5-bag-390.png'));

  // 4) G19: Parchment Map -> simulate West Bridge open -> wheel ruts appear -> click West Bridge -> ride cart back to shop!
  await browser.click('[data-bmt="map"]');
  await sleep(150);
  await browser.click('#btn-map-sim-open');
  assert.equal(await browser.evalJS(`document.querySelector('.map-canvas-wrap')?.getAttribute('data-bridge-open')`), 'true');
  await browser.screenshot(join(SHOTS, 'batch5-map-390.png'));

  // Ride cart back to shop -> lands on Ledger (G20)
  await browser.click('#btn-map-ride-home');
  await sleep(180);

  // 5) G20: Ledger traces receipt -> Lea -> preferred sword; separates actual paid (126 + 12) vs restock valuation (84 after bridge)!
  const ledgerText = await browser.evalJS(`document.getElementById('stage').innerText`);
  assert.ok(ledgerText.includes('preferred') && ledgerText.includes('莉雅'), 'Ledger traces receipt to Lea & original sword');
  assert.ok(ledgerText.includes('+126 金') && ledgerText.includes('+12 金'), 'Ledger shows base + tip separately');
  assert.ok(ledgerText.includes('非实付') && ledgerText.includes('18 金/份'), 'Ledger separates valuation from actual cash and reflects post-bridge supply drop');
  await browser.screenshot(join(SHOTS, 'batch5-ledger-390.png'));

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  assert.equal(await browser.evalJS(`document.body.innerText.includes('undefined')`), false);

  console.log('BATCH 5 PASS: G17–G20 verified (8/12/16/20 paged bag + slot 12->safe, 4/5+3 partial pickup, #SW-01 single-owner sold once, parchment map ruts & cart ride, ledger valuation vs actual, 0 errors)');
} finally {
  await browser.close();
}
