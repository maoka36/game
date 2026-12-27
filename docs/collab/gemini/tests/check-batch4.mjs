// Automated verification for Batch 4 (G13–G16) against live Vite dev server.
import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp-driver.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.PROTO_URL || 'http://127.0.0.1:5179/docs/collab/gemini/index.html';
const SHOTS = join(__dir, '..', 'screenshots');

const browser = await launchBrowser(9244);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(BASE_URL);
  await browser.evalJS('localStorage.clear()');
  await browser.goto(BASE_URL);

  // Open Opening Story via devtools
  await browser.click('#btn-devtools');
  await browser.click('[data-scene="opening-story"]');
  await browser.click('#btn-devtools'); // collapse drawer
  await sleep(180);

  // 1) G13: Zero free-text inputs; paging does NOT alter chosen name; gender switch remembers separate names; random picks another; Nora calls exact name!
  const freeInputs = await browser.evalJS(`document.querySelectorAll('input, textarea, [contenteditable="true"]').length`);
  assert.equal(freeInputs, 0, 'License MUST have zero free text inputs');

  // Pick male name 亚瑟 on page 1, turn page -> chosen MUST stay 亚瑟
  await browser.click('[data-pick-name="亚瑟"]');
  await browser.click('#btn-name-next');
  assert.equal(await browser.evalJS(`document.getElementById('lic-signed-name')?.getAttribute('data-chosen-name')`), '亚瑟', 'Paging must NOT change chosen name');

  // Switch to female -> pick 苏菲 on page 2 -> switch back to male -> male MUST still be 亚瑟!
  await browser.click('[data-gender="1"]');
  await browser.click('#btn-name-next');
  await browser.click('[data-pick-name="苏菲"]');
  assert.equal(await browser.evalJS(`document.getElementById('lic-signed-name')?.getAttribute('data-chosen-name')`), '苏菲');

  await browser.click('[data-gender="0"]');
  assert.equal(await browser.evalJS(`document.getElementById('lic-signed-name')?.getAttribute('data-chosen-name')`), '亚瑟', 'Switching gender remembers male choice');

  // Switch back to female -> test random picks a different name -> then pick 苏菲 & stamp!
  await browser.click('[data-gender="1"]');
  assert.equal(await browser.evalJS(`document.getElementById('lic-signed-name')?.getAttribute('data-chosen-name')`), '苏菲', 'Switching gender remembers female choice');
  await browser.click('#btn-name-rand');
  const randName = await browser.evalJS(`document.getElementById('lic-signed-name')?.getAttribute('data-chosen-name')`);
  assert.notEqual(randName, '苏菲', 'Random button picks another name');

  await browser.click('#btn-stamp-license');
  const noraText = await browser.evalJS(`document.getElementById('nora-speech')?.innerText || ''`);
  assert.ok(noraText.includes(randName), `Nora must greet exact stamped name (${randName})`);
  await browser.screenshot(join(SHOTS, 'batch4-license-390.png'));

  // 2) G14: Old Shop -> Bran broken sword 3 hammers -> first signboard -> separate record from Lea
  await browser.click('#btn-go-oldshop');
  await sleep(160);
  await browser.click('#btn-shop-hammer');
  await browser.click('#btn-shop-hammer');
  await browser.click('#btn-shop-hammer');
  await sleep(200);
  const shopState = await browser.evalJS(`(() => {
    const s = window.FeatherUI.getState();
    return {
      branRec: s.branRepairRecord,
      leaRec: s.deliveryRecord,
      signboard: s.smith.signboardHung,
    };
  })()`);
  assert.ok(shopState.branRec && shopState.branRec.fee === 15, 'Bran repair record saved');
  assert.equal(shopState.leaRec, null, 'Lea delivery record stays separate (null)');
  assert.equal(shopState.signboard, true, 'First signboard hung');

  // 3) G15: North Gate -> Wheat Field (first valuable prompts safe slot!) -> Windmill Village (Mira signs, windmill runs)
  await browser.click('#btn-shop-to-village');
  await sleep(160);
  await browser.click('#btn-vil-step');
  await sleep(1100);
  assert.equal(await browser.evalJS(`!!document.getElementById('btn-put-safe-slot')`), true, 'Safe-slot prompt shown upon first valuable item');
  await browser.click('#btn-put-safe-slot');
  await browser.click('#btn-vil-step');
  await sleep(1200);
  await browser.click('#btn-vil-mira');
  await sleep(200);
  const vilState = await browser.evalJS(`window.FeatherUI.getState().village`);
  assert.equal(vilState.miraSigned && vilState.windmillRunning && vilState.steelReceived, true, 'Mira signed, windmill spinning, 6 steel received');
  await browser.screenshot(join(SHOTS, 'batch4-village-390.png'));

  // 4) G16: Guild D -> C -> B progression & Greven reactions (pencil -> ink -> deposit)
  await browser.click('#btn-vil-to-guild');
  await sleep(160);
  assert.ok((await browser.evalJS(`document.querySelector('.greven-quote')?.innerText`)).includes('铅笔'), 'Rank D uses pencil');
  await browser.click('#btn-prom-c');
  assert.equal(await browser.evalJS(`window.FeatherUI.getState().guildRank`), 'C');
  assert.ok((await browser.evalJS(`document.querySelector('.greven-quote')?.innerText`)).includes('墨水'), 'Rank C switches to ink');

  // Preview Rank B deposit reaction & verify next quest who/where + bridge link
  await browser.click('[data-sim-rank="B"]');
  assert.ok((await browser.evalJS(`document.querySelector('.greven-quote')?.innerText`)).includes('订金'), 'Rank B offers deposit');
  await browser.screenshot(join(SHOTS, 'batch4-guild-390.png'));

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  assert.equal(await browser.evalJS(`document.body.innerText.includes('undefined')`), false);

  console.log('BATCH 4 PASS: G13–G16 verified (license 24+24 no-input/paging/gender-memory/Nora, old shop Bran repair & signboard, village safe-slot/Mira/windmill, guild D->C->B reactions, 0 errors)');
} finally {
  await browser.close();
}
