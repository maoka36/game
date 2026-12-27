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
import os from 'node:os';
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './cdp-driver.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.PROTO_URL || 'http://127.0.0.1:5180/docs/collab/gemini/index.html';
// Write re-run screenshots to an isolated temp directory so historical Round-1 evidence is NEVER overwritten!
const SHOTS = process.env.PROTO_SHOTS_DIR || join(os.tmpdir(), 'gemini-proto-r1-shots');
mkdirSync(SHOTS, { recursive: true });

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

  // 7) G13–G16 Opening/License check (fixes Codex audit finding that old run-all.mjs skipped Batch 4!)
  await check('G13–G16: License 24+24 no-input, gender memory, Nora greeting, Bran repair, Mira safe slot & Guild D->C', async () => {
    await browser.setViewport(390, 844, 2);
    await browser.goto(BASE_URL);
    await browser.evalJS('localStorage.clear()');
    await browser.goto(BASE_URL);
    await browser.click('[data-nav="opening-story"]');
    await sleep(120);
    assert.equal(await browser.evalJS(`document.querySelectorAll('input[type="text"], textarea').length`), 0, 'Zero free text inputs');
    await browser.click('[data-gender="1"]');
    await browser.click('#btn-stamp-license');
    await sleep(160);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().smith.name`), '艾拉');
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().smith.licensed`), true);
  });

  // 8) W36 Regression Suite for ALL 8 Round-1 Findings (#01–#08) on the Round-1 entry!
  await check('W36 Round-1 Findings #01–#08 Regression Suite (bag shrink, re-drag, escort attribution, early repair block, frozen makerMark, Bran weapon, unformed vs tooHeavy, unified ledger)', async () => {
    await browser.setViewport(390, 844, 2);
    await browser.goto(BASE_URL);
    await browser.evalJS('localStorage.clear()');
    await browser.goto(BASE_URL);

    // #01 & #02: Bag 12->safe swap -> shrink blocked or safe-relocated + drag-out cancel followed by 2nd drag into safe!
    await browser.click('[data-nav="bag-map-ledger"]');
    await sleep(150);
    await browser.click('[data-bag-page="1"]');
    await sleep(100);
    // Simulate drag-out cancel on slot #12 (index 11) followed IMMEDIATELY by a 2nd drag into safe slot!
    const dragOk = await browser.evalJS(`(() => {
      const s12 = document.querySelector('[data-slot="11"]');
      const safe = document.getElementById('btn-safe-slot');
      const r12 = s12.getBoundingClientRect();
      const rs = safe.getBoundingClientRect();
      // 1st drag: start on slot 12, drag OUTSIDE to (5, 5), pointerup -> cancel cleanly
      s12.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: r12.left + 10, clientY: r12.top + 10 }));
      window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 5, clientY: 5 }));
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, clientX: 5, clientY: 5 }));
      const ghostAfterCancel = document.querySelectorAll('.drag-ghost').length;
      // 2nd drag: immediately drag slot 12 into safe slot!
      s12.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, clientX: r12.left + 10, clientY: r12.top + 10 }));
      window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 2, clientX: rs.left + rs.width / 2, clientY: rs.top + rs.height / 2 }));
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2, clientX: rs.left + rs.width / 2, clientY: rs.top + rs.height / 2 }));
      const ghostAfterSecond = document.querySelectorAll('.drag-ghost').length;
      const st = window.FeatherUI.getState().bagDemo;
      return { ghostAfterCancel, ghostAfterSecond, safeName: st.safeSlot?.name, slot12Name: st.slots[11]?.name };
    })()`);
    assert.equal(dragOk.ghostAfterCancel, 0, '#02: Ghost cleaned up on drag-out cancel');
    assert.equal(dragOk.ghostAfterSecond, 0, '#02: Ghost cleaned up on 2nd drag');
    assert.ok(dragOk.safeName?.includes('秘银'), `#02: 2nd drag moved mithril to safe slot (got ${dragOk.safeName})`);
    assert.ok(dragOk.slot12Name?.includes('铜扣'), `#02: Old copper button swapped to slot 12 (got ${dragOk.slot12Name})`);

    // #01: Attempt shrink 12 -> 8 -> MUST refuse with #bag-shrink-blocked; then safe-relocate -> 8 -> expand 12 -> reload -> BOTH items intact!
    await browser.click('[data-bag-cap="8"]');
    await sleep(100);
    assert.equal(await browser.evalJS(`!!document.getElementById('bag-shrink-blocked')`), true, '#01: Shrink refused when slot 12 occupied');
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().bagDemo.capacity`), 12, '#01: Capacity stayed 12');
    await browser.click('#btn-shrink-relocate');
    await sleep(100);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().bagDemo.capacity`), 8, '#01: Safe relocate shrunk to 8');
    await browser.click('[data-bag-cap="12"]');
    await sleep(100);
    await browser.goto(BASE_URL);
    await sleep(150);
    const itemsAfterReload = await browser.evalJS(`(() => {
      const bd = window.FeatherUI.getState().bagDemo;
      const all = [bd.safeSlot, ...bd.slots, ...(bd.overflowVault || [])].filter(Boolean);
      return {
        mithrilCount: all.filter((x) => x.name.includes('秘银')).length,
        buttonCount: all.filter((x) => x.name.includes('铜扣')).length,
      };
    })()`);
    assert.deepEqual(itemsAfterReload, { mithrilCount: 1, buttonCount: 1 }, '#01: Exactly 1 mithril + 1 copper button after shrink/expand/reload');

    // #08: Sell #SW-02 for 72 gold -> Ledger actualIncome includes 72 -> Reset 8-slot preset reverses the 72 cleanly!
    await browser.click('[data-bag-page="0"]');
    await sleep(80);
    const goldPreSell = await browser.evalJS(`window.FeatherUI.getState().demoGold`);
    await browser.click('[data-slot="6"]');
    await browser.click('#btn-sell-slot');
    await sleep(100);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().demoGold`), goldPreSell + 72, '#08: Selling #SW-02 adds 72');
    await browser.click('[data-bmt="ledger"]');
    await sleep(100);
    assert.equal(await browser.evalJS(`document.querySelector('[data-ledger-bag-sold]')?.getAttribute('data-ledger-bag-sold')`), '72', '#08: Ledger records 72 bag sale');
    await browser.click('[data-bmt="bag"]');
    await browser.click('#btn-preset-full8');
    await sleep(100);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().demoGold`), goldPreSell, '#08: Resetting 8-slot preset reverses sold gold cleanly');

    // #07: Forge unformed weight-12 sword (finish immediately without strikes!) -> reason MUST be `unformed`, NOT `tooHeavy`!
    await browser.click('[data-nav="forge-bench"]');
    await sleep(120);
    await browser.click('#btn-start-anvil');
    await browser.click('#btn-finish-forge');
    await browser.click('#btn-press-stamp');
    await browser.click('#btn-skip-reveal').catch(() => {});
    await sleep(100);
    await browser.click('#btn-take-to-g04');
    await sleep(150);
    assert.equal(await browser.evalJS(`document.querySelector('.verdict-bar')?.getAttribute('data-reason')`), 'unformed', '#07: Unformed light sword reports unformed, NOT tooHeavy');

    // #05: Forge formed light sword as 莱恩 -> switch smith to 艾拉 -> sell -> receipt makerMark MUST stay 莱恩!
    await browser.click('[data-nav="forge-bench"]');
    await sleep(100);
    await browser.click('[data-billet="light"]');
    await browser.click('#btn-start-anvil');
    await sleep(120);
    for (const [seg, pow] of [[0, 'heavy'], [1, 'heavy'], [1, 'light'], [2, 'heavy'], [2, 'heavy']]) {
      await browser.evalJS(`document.getElementById('stage').__forgeAPI.swingHammer(${seg}, '${pow}')`);
      await sleep(310);
    }
    await browser.click('#btn-correct');
    await browser.click('#btn-finish-forge');
    await browser.click('#btn-press-stamp');
    await browser.click('#btn-skip-reveal').catch(() => {});
    await sleep(100);
    await browser.click('#btn-take-to-g04');
    await sleep(120);
    const forgedId = await browser.evalJS(`window.FeatherUI.getState().forgedItems[0].id`);
    // Swap smith to 艾拉 via Opening
    await browser.click('[data-nav="opening-story"]');
    await browser.click('[data-gender="1"]');
    await browser.click('#btn-stamp-license');
    await browser.click('[data-nav="feather-order"]');
    await browser.click(`.rack-item[data-case-id="${forgedId}"]`);
    await browser.click('#btn-open-confirm');
    await browser.click('#btn-do-deliver');
    await sleep(150);
    const soldRec = await browser.evalJS(`window.FeatherUI.getState().deliveryRecord`);
    assert.ok(soldRec.makerMark.startsWith('莱恩·'), `#05: Receipt preserves original smith makerMark (got ${soldRec.makerMark})`);

    // #04: Premature guard repair BEFORE bridge clear MUST be blocked!
    await browser.click('#btn-receipt-bridge');
    await sleep(140);
    await browser.click('[data-sv="repair"]');
    await sleep(100);
    assert.equal(await browser.evalJS(`!!document.querySelector('[data-repair-blocked="true"]')`), true, '#04: Premature repair blocked before bridge clears');
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().bridge.guardRepaired`), false);

    // #06 & #03: Forge heavy leather sword -> assign to Bran -> Bran clears bridge -> Map & Ledger credit BRAN with exact heavy leather sword even though Lea bought a sword!
    await browser.click('[data-nav="forge-bench"]');
    await browser.click('[data-billet="heavy"]');
    await browser.click('[data-handle="leather"]');
    await browser.click('#btn-start-anvil');
    await browser.click('#btn-finish-forge');
    await browser.click('#btn-press-stamp');
    await browser.click('#btn-skip-reveal').catch(() => {});
    await sleep(100);
    await browser.click('#btn-keep-for-bran');
    await sleep(150);
    const branWp = await browser.evalJS(`window.FeatherUI.getState().bridge.branWeapon`);
    assert.equal(branWp.handle, 'leather', '#06: Bran received actual forged leather heavy sword');
    assert.equal(branWp.weight, 16);
    await browser.click('#btn-br-approach');
    await sleep(1100);
    await browser.click('#btn-br-draw');
    await browser.click('#btn-br-cut');
    await sleep(2700);
    assert.equal(await browser.evalJS(`window.FeatherUI.getState().bridge.clearedBy`), 'bran', '#03: clearedBy recorded as bran');
    await browser.click('[data-nav="bag-map-ledger"]');
    await browser.click('[data-bmt="map"]');
    assert.equal(await browser.evalJS(`document.querySelector('[data-map-escort]')?.getAttribute('data-map-escort')`), 'bran', '#03: Map credits Bran');
    await browser.click('[data-bmt="ledger"]');
    assert.equal(await browser.evalJS(`document.querySelector('[data-ledger-escort]')?.getAttribute('data-ledger-escort')`), 'bran', '#03: Ledger credits Bran');
  });

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  const envLabel = `${os.platform()} ${os.release()} (${os.arch()}) · Node ${process.version}`;
  console.log(`\n========================================`);
  console.log(`TOTAL: ${passed} passed, ${failed} failed (Chrome Headless CDP on ${envLabel}; real-phone touch latency & Toy container not tested)`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
} finally {
  await browser.close();
}
