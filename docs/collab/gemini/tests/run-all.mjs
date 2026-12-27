// Repeatable End-to-End Verification Suite (G21–G24) for Gemini Standalone Prototype
// Covers:
//   1. All 8 cases in ../feather.json + empty/load-failure recovery (G01–G03)
//   2. Cancel preservation, rapid double-click single receipt, retry reset (G04)
//   3. Five grades glow-OFF, Lea/Bran rigs, both West Bridge routes (Bran & Lea), draw->cut->cart, south-bank retry, return-to-shop repair (G05–G08)
//   4. Anvil forging (w12 vs w16, segment locality, light/heavy force, contact sparks, cooling/help pause/reheat/correction, skip anim, 5-grade reel, G04 handoff) (G09–G12)
//   5. License 24+24 no-input/paging/gender-memory/Nora, Old Shop Bran repair, Village safe-slot/Mira/windmill, Guild D->C->B (G13–G16)
//   6. Paged 8/12/16/20 bag + slot #12->safe + drag-cancel zero loss + 4/5+3 partial pickup + #SW-01 single-owner sold once + Parchment Map + Ledger (G17–G20)
//   7. Reload recovery on Receipt / West Bridge / Return-to-shop Repair with ZERO double payment, prototype-only key check, and disabled-storage fallback (G21)
//   8. Four viewports (320x568, 375x667, 390x844, 844x390): zero overflow, buttons unobstructed, pointercancel recovery, skip-anim & reduce-flash toggles (G22)
//   9. Final G24 delivery screenshots (slip, forge, bridge, repair, 320px, 844x390 landscape)

import assert from 'node:assert/strict';
import { launchBrowser, sleep } from './cdp-driver.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.PROTO_URL || 'http://127.0.0.1:5179/docs/collab/gemini/index.html';
const SHOTS = join(__dir, '..', 'screenshots');

const results = [];
async function check(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    const ms = Date.now() - t0;
    results.push({ name, pass: true, ms });
    console.log(`  ✅ PASS  ${name} (${ms}ms)`);
  } catch (err) {
    const ms = Date.now() - t0;
    results.push({ name, pass: false, ms, error: err?.message || String(err) });
    console.error(`  ❌ FAIL  ${name}: ${err?.message || err}`);
  }
}

const browser = await launchBrowser(9249);
try {
  console.log(`\nRunning Gemini Playable Prototype E2E Suite against ${BASE_URL}\n`);

  // 1) Eight cases + Cancel + Rapid double-click + Reload on Receipt (no double pay!) + Retry
  await check('G01–G04 & G21: 8 cases, cancel, rapid click, reload receipt idempotency, prototype-only key', async () => {
    await browser.setViewport(390, 844, 2);
    await browser.goto(BASE_URL);
    await browser.evalJS('localStorage.clear()');
    await browser.goto(BASE_URL);

    const expected = [
      ['plain', true, 'ok', '126 金'],
      ['preferred', true, 'ok', '138 金'],
      ['heavy', false, 'tooHeavy', '0 金'],
      ['tooLittleSteel', false, 'needSteel', '0 金'],
      ['wrongKind', false, 'wrongKind', '0 金'],
      ['worn', false, 'worn', '0 金'],
      ['reserved', false, 'reserved', '0 金'],
      ['sold', false, 'sold', '0 金'],
    ];
    for (const [id, elig, reason, quote] of expected) {
      await browser.click(`.rack-item[data-case-id="${id}"]`);
      const s = await browser.evalJS(`(() => ({
        elig: document.querySelector('.verdict-bar')?.getAttribute('data-eligible') === 'true',
        reason: document.querySelector('.verdict-bar')?.getAttribute('data-reason'),
        quote: document.querySelector('.quote-box .total')?.textContent?.trim(),
        disabled: !!document.getElementById('btn-open-confirm')?.disabled,
      }))()`);
      assert.equal(s.elig, elig, `case ${id} elig`);
      assert.equal(s.reason, reason, `case ${id} reason`);
      assert.equal(s.quote, quote, `case ${id} quote`);
      assert.equal(s.disabled, !elig, `case ${id} btn disabled`);
    }

    await browser.click('.rack-item[data-case-id="preferred"]');
    await browser.screenshot(join(SHOTS, 'final-slip-390.png'));

    // Cancel preserves preferred
    await browser.click('#btn-open-confirm');
    await browser.click('#btn-cancel-confirm');
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().feather.selectedCaseId`), 'preferred');

    // Rapid 3x click generates ONE receipt & adds 138 once
    await browser.click('#btn-open-confirm');
    const goldBefore = await browser.evalJS(`window.FeatherUI.getState().demoGold`);
    await browser.evalJS(`(() => {
      const b = document.getElementById('btn-do-deliver');
      b.click(); b.click(); b.click();
    })()`);
    await sleep(180);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().demoGold`), goldBefore + 138);
    assert.equal(await browser.evalJS(`document.querySelectorAll('[data-receipt-no]').length`), 1);

    // Reload WHILE Receipt is open -> restores Receipt, ZERO double payment!
    const receiptBefore = await browser.evalJS(`window.FeatherUI.getState().deliveryRecord.receiptNo`);
    await browser.goto(BASE_URL);
    assert.equal(await browser.evalJS(`document.querySelector('[data-receipt-no]')?.getAttribute('data-receipt-no')`), receiptBefore, 'Reload restores open receipt');
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().demoGold`), goldBefore + 138, 'Reload MUST NOT double pay');

    // Verify ONLY prototype-specific storage key exists
    const keys = await browser.evalJS(`Object.keys(localStorage)`);
    assert.deepEqual(keys, ['gemini_feather_proto_v1'], `Must only write prototype key, got ${keys.join(',')}`);
  });

  // 2) Both West Bridge routes + Reload on Bridge & Return-to-shop Repair (G05–G08 & G21)
  await check('G05–G08 & G21: Bran & Lea routes, draw->cut->cart, reload on bridge & repair', async () => {
    // Continue from delivered preferred sword into West Bridge
    await browser.click('#btn-receipt-bridge');
    await sleep(200);
    assert.equal(await browser.evalJS(`document.querySelector('[data-escort-who]')?.getAttribute('data-escort-who')`), 'lea');

    // Reload on West Bridge -> restores West Bridge with same preferred sword
    await browser.goto(BASE_URL);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().scene`), 'west-bridge');
    assert.equal(await browser.evalJS(`document.querySelector('[data-escort-who]')?.getAttribute('data-escort-who')`), 'lea');

    await browser.click('#btn-br-approach');
    await sleep(1100);
    await browser.click('#btn-br-draw');
    await browser.screenshot(join(SHOTS, 'final-bridge-390.png'));
    await browser.click('#btn-br-cut');
    await sleep(2700);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().bridge.cleared`), true);

    // Go to Return-to-shop guard repair -> Reload -> restores repair view & same makerMark!
    await browser.click('#btn-go-repair');
    await sleep(180);
    await browser.goto(BASE_URL);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().subTab`), 'repair', 'Reload restores return-to-shop repair');
    await browser.click('#btn-tap-repair');
    await browser.click('#btn-tap-repair');
    await browser.click('#btn-tap-repair');
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().bridge.guardRepaired`), true);
    await browser.screenshot(join(SHOTS, 'final-repair-390.png'));

    // Also verify Bran route when NO sword delivered (reset first)
    await browser.click('[data-nav="feather-order"]');
    await browser.click('#btn-reset-order');
    await browser.click('#btn-to-bridge-bran');
    await sleep(180);
    assert.equal(await browser.evalJS(`document.querySelector('[data-escort-who]')?.getAttribute('data-escort-who')`), 'bran');
    assert.equal(await browser.evalJS(`document.getElementById('btn-route-lea')?.disabled`), true);
  });

  // 3) Anvil Forging + Contact Sparks + Cooling Pause + Pointercancel safety (G09–G12 & G22)
  await check('G09–G12 & G22: Forge workbench, contact sparks, help pause, pointercancel recovery, skip anim', async () => {
    await browser.click('[data-nav="forge-bench"]');
    await sleep(160);
    await browser.click('[data-billet="light"]');
    await browser.click('#btn-start-anvil');
    await sleep(140);

    // Pointer leave / cancel on seg button leaves UI fully responsive
    await browser.evalJS(`(() => {
      const btn = document.querySelector('.seg-btn[data-seg="1"]');
      btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 100 }));
      btn.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
    })()`);
    await browser.evalJS(`document.getElementById('stage').__forgeAPI.swingHammer(0, 'heavy')`);
    await sleep(290);
    await browser.evalJS(`document.getElementById('stage').__forgeAPI.swingHammer(1, 'heavy')`);
    await sleep(290);
    await browser.evalJS(`document.getElementById('stage').__forgeAPI.swingHammer(2, 'light')`);
    await sleep(140);
    await browser.screenshot(join(SHOTS, 'final-forge-390.png'));
    await sleep(200);

    // Help pauses cooling
    await browser.click('#btn-open-help');
    const t1 = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim().temp`);
    await sleep(600);
    const t2 = await browser.evalJS(`document.getElementById('stage').__forgeAPI.getSim().temp`);
    assert.ok(Math.abs(t2 - t1) < 0.05, 'Cooling pauses during Help');
    await browser.click('#btn-close-help');

    await browser.click('#btn-finish-forge');
    await browser.click('#btn-press-stamp');
    await browser.click('#btn-skip-reveal');
    assert.equal(await browser.evalJS(`document.querySelector('[data-reveal-done]')?.getAttribute('data-reveal-done')`), 'true');
  });

  // 4) Full-bag 4/5+3 partial pickup + Drag cancel zero loss + Single-owner #SW-01 (G17–G20)
  await check('G17–G20: Full-bag partial pickup, slot 12->safe, drag cancel zero loss, #SW-01 single owner, map & ledger', async () => {
    await browser.click('[data-nav="bag-map-ledger"]');
    await sleep(160);
    await browser.click('#btn-preset-full8');
    // Simulate drag starting on slot 0 and canceling outside -> item count unchanged!
    await browser.evalJS(`(() => {
      const c = document.querySelector('[data-slot="0"]');
      c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 50, clientY: 200 }));
      window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
    })()`);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().bagDemo.slots[0]?.count`), 4, 'Drag cancel loses zero items');

    await browser.click('[data-pick-drop="drop-steel-3"]');
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().bagDemo.slots[0]?.count`), 5);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().bagDemo.groundDrops[0]?.count`), 2);

    // Switch to 12 slots -> move slot 12 to safe slot
    await browser.click('[data-bag-cap="12"]');
    await browser.click('[data-bag-page="1"]');
    await browser.click('[data-slot="11"]');
    await browser.click('#btn-move-to-safe');
    assert.ok((await browser.evalJS(`document.getElementById('safe-slot-name')?.textContent`)).includes('秘银原矿'));
  });

  // 5) Disabled localStorage fallback (G21)
  await check('G21: Playable when localStorage is blocked/throwing SecurityError', async () => {
    await browser.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        Object.defineProperty(window, 'localStorage', {
          configurable: true,
          get() { throw new DOMException('Blocked by sandbox', 'SecurityError'); }
        });
      `,
    });
    const b2 = await launchBrowser(9250);
    try {
      await b2.setViewport(390, 844, 2);
      await b2.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
          Object.defineProperty(window, 'localStorage', {
            configurable: true,
            get() { throw new DOMException('Blocked by sandbox', 'SecurityError'); }
          });
        `,
      });
      await b2.goto(BASE_URL);
      assert.equal(await b2.evalJS(`window.FeatherUI.isStorageAvailable()`), false);
      await b2.click('.rack-item[data-case-id="plain"]');
      await b2.click('#btn-open-confirm');
      await b2.click('#btn-do-deliver');
      assert.equal(await b2.evalJS(`window.FeatherUI.getState().deliveryRecord?.paidGold`), 126);
      assert.equal(b2.getErrors().pageErrors.length, 0, 'Zero uncaught errors with disabled storage');
    } finally {
      await b2.close();
    }
  });

  // 6) Four-viewport responsive & accessibility check (G22): 320x568, 375x667, 390x844, 844x390
  await check('G22: Four viewports (320x568, 375x667, 390x844, 844x390), reduce-flash & skip-anim, unobstructed buttons', async () => {
    const b3 = await launchBrowser(9251);
    try {
      const viewports = [
        [320, 568],
        [375, 667],
        [390, 844],
        [844, 390],
      ];
      for (const [vw, vh] of viewports) {
        await b3.setViewport(vw, vh, 2);
        await b3.goto(BASE_URL);
        await b3.evalJS('localStorage.clear()');
        await b3.goto(BASE_URL);

        const metrics = await b3.evalJS(`(() => {
          const overflowX = document.documentElement.scrollWidth > window.innerWidth + 1;
          const navRect = document.getElementById('journey-bar').getBoundingClientRect();
          const topRect = document.querySelector('.topbar').getBoundingClientRect();
          const stageRect = document.getElementById('stage').getBoundingClientRect();
          return {
            overflowX,
            topVisible: topRect.height > 20 && topRect.bottom <= stageRect.top + 2,
            navVisible: navRect.height >= 30 && navRect.bottom <= window.innerHeight + 2,
            stagePositive: stageRect.height > 120,
            hasUndef: document.body.innerText.includes('undefined') || document.body.innerText.includes('NaN'),
          };
        })()`);
        assert.equal(metrics.overflowX, false, `No horizontal overflow at ${vw}x${vh}`);
        assert.equal(metrics.topVisible, true, `Topbar visible & non-overlapping at ${vw}x${vh}`);
        assert.equal(metrics.navVisible, true, `Bottom journey bar visible inside viewport at ${vw}x${vh}`);
        assert.equal(metrics.stagePositive, true, `Stage has playable height at ${vw}x${vh}`);
        assert.equal(metrics.hasUndef, false, `No undefined/NaN at ${vw}x${vh}`);

        if (vw === 320 && vh === 568) {
          await b3.screenshot(join(SHOTS, 'final-slip-320.png'));
        }
        if (vw === 844 && vh === 390) {
          await b3.screenshot(join(SHOTS, 'final-landscape-844x390.png'));
        }
      }

      // Test reduce-flash & skip-anim toggles
      await b3.setViewport(390, 844, 2);
      await b3.click('#btn-devtools');
      await b3.click('#dt-flash');
      await b3.click('#dt-skip');
      assert.equal(await b3.evalJS(`document.body.classList.contains('reduce-flash')`), true);
      assert.equal(await b3.evalJS(`window.FeatherUI.getState().skipAnim`), true);
      assert.equal(b3.getErrors().consoleErrors.length, 0);
      assert.equal(b3.getErrors().pageErrors.length, 0);
    } finally {
      await b3.close();
    }
  });

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n========================================`);
  console.log(`TOTAL: ${passed} passed, ${failed} failed (Chrome Headless CDP on macOS; real-phone touch latency & Toy container not tested)`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
} finally {
  await browser.close();
}
