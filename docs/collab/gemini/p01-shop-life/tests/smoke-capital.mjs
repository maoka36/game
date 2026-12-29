// Task 15: Read-only main-package (/capital/) smoke verifier via headless Chrome CDP (zero external deps).
// Mirrors `capital/tests/journey.py --route tip --steel 1 --followup --standalone`:
//   - Serves built `dist/capital/index.html` over local ephemeral read-only HTTP server
//   - Checks standalone loading (zero extra HTTP requests) and zero dev teleport hooks in formal bundle
//   - Uses real CDP touch drag + taps in isolated temp profile (NEVER modifies real saves or formal code)
//   - Verifies: Bran repair -> First patrol sword (1 steel 9 iron wood, 108g) -> 35g deposit ->
//     35g refund -> 35g re-take -> Follow-up sword (2 steel 8 iron leather, 144g gross / 109g net) ->
//     First sword preserved on rack -> Decline Big Guild coop invitation -> Mid-forge & post-pay reloads.

import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep, HOST_ENV } from '../../world/tests/cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const P01_ROOT = dirname(__dir);
const DEFAULT_REPO_ROOT = resolve(P01_ROOT, '..', '..', '..', '..');

const REPO_ROOT = resolve(process.argv[2] || DEFAULT_REPO_ROOT);
const PHASE = process.argv[3] || 'after';
const OUT_JSON = process.argv[4] || join(P01_ROOT, 'reports', `smoke-${PHASE}.json`);
const DIST_CAPITAL = join(REPO_ROOT, 'dist', 'capital', 'index.html');
const DIST_ZIP = join(REPO_ROOT, 'dist', 'forge-v01.zip');

function sha256File(p) {
  return createHash('sha256').update(readFileSync(p)).digest('hex');
}

const htmlBytes = readFileSync(DIST_CAPITAL);
const htmlText = htmlBytes.toString('utf8');
const bundleInfo = {
  htmlPath: 'dist/capital/index.html',
  htmlBytes: statSync(DIST_CAPITAL).size,
  htmlSha256: sha256File(DIST_CAPITAL),
  zipPath: 'dist/forge-v01.zip',
  zipBytes: statSync(DIST_ZIP).size,
  zipSha256: sha256File(DIST_ZIP),
};

const devTeleportChecks = {
  hasDemoSpotId: /["']demo-[a-z0-9_-]+["']/i.test(htmlText),
  hasDebugTeleportParam: /searchParams\.get\(["'](?:teleport|warp|gotoArea)["']\)/.test(htmlText),
  hasP01ShopLifeBundled: /p01-shop-life|gemini_p01_shop_journal/.test(htmlText),
};
assert.equal(devTeleportChecks.hasDemoSpotId, false, 'Formal bundle must not contain demo-* spots');
assert.equal(devTeleportChecks.hasDebugTeleportParam, false, 'Formal bundle must not contain dev teleport URL params');
assert.equal(devTeleportChecks.hasP01ShopLifeBundled, false, 'Formal bundle must not bundle isolated P01 modules');

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/capital/' || urlPath === '/capital/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(htmlBytes);
    return;
  }
  res.writeHead(404);
  res.end('Not Found');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const URL = `http://127.0.0.1:${port}/capital/`;

const width = 390;
const height = 844;
const browser = await launchTouchBrowser(9288 + (PHASE === 'after' ? 2 : 0));
const unexpectedRequests = [];
const documentLoads = [];

try {
  await browser.setViewport(width, height, 2);

  async function waitForFn(expr, timeoutMs = 12000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const ok = await browser.evalJS(`Boolean(${expr})`);
      if (ok) return true;
      await sleep(70);
    }
    throw new Error(`Timeout waiting for: ${expr}`);
  }

  async function ready() {
    await waitForFn(`window.__WORLD_TEST__ && !document.getElementById('load')`, 15000);
    await sleep(360);
    const key = await browser.evalJS(`window.__WORLD_TEST__.getStorageKey()`);
    assert.equal(key, 'forge_world_v01');
    const resList = await browser.evalJS(`performance.getEntriesByType('resource').map(r => r.name).filter(n => !n.startsWith('data:') && !n.startsWith('blob:'))`);
    if (resList.length > 0) unexpectedRequests.push(...resList);
    documentLoads.push(URL);
  }

  async function snap() {
    return browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  }

  async function reload() {
    await sleep(240);
    const before = await snap();
    await browser.send('Page.reload', { ignoreCache: false });
    await sleep(400);
    await ready();
    const after = await snap();
    for (const k of ['area', 'smithName', 'smithGender', 'licensed', 'gold', 'chapter1', 'decor']) {
      assert.deepEqual(after[k], before[k], `Reload mismatch on ${k}`);
    }
    if (after.area !== 'overworld') {
      assert.ok(Math.abs(before.x - after.x) + Math.abs(before.y - after.y) < 3, 'Reload position drifted');
    }
    assert.ok(after.cashCheck?.ok);
    return after;
  }

  async function tap(selector) {
    await waitForFn(`Boolean(document.querySelector(${JSON.stringify(selector)}))`, 8000);
    await browser.tapSelector(selector);
    await sleep(125);
  }

  async function act(expectedAction) {
    if (expectedAction) {
      await waitForFn(`(window.__WORLD_TEST__.getSnapshot().nearby || {}).action === ${JSON.stringify(expectedAction)}`, 8000);
    }
    await tap('#btn-ctx-primary');
    await sleep(580);
  }

  async function point(tx, ty, tol = 12) {
    const px = Math.round(width * 0.4);
    const py = Math.round(height * 0.52);
    const finger = async (type, dx = 0, dy = 0) => {
      const touchPoints = type === 'touchEnd' ? [] : [{ x: px + dx, y: py + dy, id: 0 }];
      await browser.send('Input.dispatchTouchEvent', { type, touchPoints });
    };
    const deadline = Date.now() + 9000;
    await finger('touchStart');
    try {
      let last = null;
      while (Date.now() < deadline) {
        const s = await snap();
        last = s;
        const dx = tx - s.x;
        const dy = ty - s.y;
        const d = Math.hypot(dx, dy);
        if (d < tol) return s;
        const len = Math.min(55, 1.7 * d);
        await finger('touchMove', Math.round((dx / d) * len), Math.round((dy / d) * len));
        await sleep(42);
      }
      throw new Error(`point(${tx},${ty}) timed out at (${last?.x},${last?.y}) in ${last?.area}`);
    } finally {
      await finger('touchEnd');
      await sleep(225);
    }
  }

  async function counter() {
    await point(256, 446);
    await act('open-counter');
  }

  async function forgeSword() {
    await tap('#wf-start');
    for (let i = 0; i < 9; i++) {
      await tap(`[data-seg="${i % 3}"]`);
      if (i === 5) {
        await tap('#wf-correct');
        await reload();
        await act('open-forge');
      }
    }
    await tap('#wf-finish');
    await tap('#wf-do-stamp');
    const s = await snap();
    const sw = Object.values(s.items).find((it) => it.itemId.startsWith('sw-forged-') && it.owner === 'warehouse');
    assert.ok(sw);
    return { s, sw };
  }

  await browser.goto(URL);
  await ready();
  await tap('[data-g="1"]');
  await tap('#wlic-stamp');
  await sleep(490);
  const startSnap = await snap();
  assert.equal(startSnap.area, 'shop');
  assert.equal(startSnap.gold, 80);

  await point(213, 373);
  await point(158, 321);
  await point(200, 273);
  await point(220, 281);
  await act('talk-bran');
  for (let i = 0; i < 3; i++) await tap('#btn-bran-hit');
  if ((await snap()).modalOpen) await tap('#ov-close');
  await point(160, 321);
  await point(210, 370);
  await point(212, 420);
  const afterBran = await snap();
  assert.equal(afterBran.gold, 95);

  await counter();
  await tap('[data-slip-tab="smallGuildBatch"]');
  await tap('#cnt-take-slip');
  await tap('#cnt-close');
  await point(212, 416);
  await point(206, 369);
  await act('open-forge');
  await tap('[data-mat-sub="steel"]');
  const firstCost = await browser.evalJS(`Number(document.querySelector('[data-prev-cost]')?.getAttribute('data-prev-cost'))`);
  assert.equal(firstCost, 72);
  await tap('[data-page="craft"]');
  await tap('[data-wh="wood"]');
  const firstRes = await forgeSword();
  assert.equal(firstRes.sw.pureSteel, 1);
  assert.equal(firstRes.sw.weight, 11);
  assert.equal(firstRes.sw.handle, 'wood');
  await tap('#wf-keep-rack');

  await point(218, 420);
  await counter();
  await tap('[data-slip-tab="smallGuildBatch"]');
  await tap(`[data-pick-item="${firstRes.sw.itemId}"]`);
  await tap('#cnt-open-confirm');
  await tap('#cnt-do-deliver');
  await sleep(450);
  await tap('#cnt-close');
  const afterFirstPaid = await reload();
  const firstRack = afterFirstPaid.roomDisplays.byKey['lamp-backroom/rack'];
  assert.equal(firstRack.state, 'delivered');
  assert.equal(firstRack.itemId, firstRes.sw.itemId);
  assert.equal(afterFirstPaid.gold, afterBran.gold + 108);

  await counter();
  assert.equal(await browser.evalJS(`document.querySelectorAll('[data-slip-tab="bigGuildCoop"]').length`), 0);
  await tap('[data-slip-tab="smallGuildDeposit"]');
  await tap('#cnt-sg-take-deposit');
  assert.equal((await snap()).gold, afterFirstPaid.gold + 35);
  await tap('#cnt-sg-refund-deposit');
  assert.equal((await snap()).gold, afterFirstPaid.gold);
  await tap('#cnt-sg-take-deposit');
  const heldSnap = await snap();
  const heldDep = heldSnap.social.smallGuild.depositActive;
  assert.equal(heldDep.status, 'held');
  assert.equal(heldDep.amount, 35);
  await tap('#cnt-close');
  await reload();

  await point(212, 416);
  await point(206, 369);
  await act('open-forge');
  await tap('[data-page="presets"]');
  await tap('[data-wb="light"]');
  await tap('[data-page="craft"]');
  await tap('[data-wh="leather"]');
  await tap('[data-page="info"]');
  const balanceText = await browser.evalJS(`document.querySelector('[data-deposit-balance="109"]')?.innerText || ''`);
  assert.ok(balanceText.includes('交件收余款 109 金'));
  const secondRes = await forgeSword();
  assert.equal(secondRes.sw.materialCost, 84);
  assert.equal(secondRes.sw.handle, 'leather');
  await tap('#wf-keep-rack');

  await point(218, 420);
  await counter();
  await tap('[data-slip-tab="smallGuildDeposit"]');
  await tap(`[data-pick-item="${secondRes.sw.itemId}"]`);
  await tap('#cnt-open-confirm');
  assert.ok((await browser.evalJS(`document.querySelector('#cnt-do-deliver')?.innerText || ''`)).includes('+109 金'));
  await tap('#cnt-do-deliver');
  await sleep(450);
  await tap('#cnt-close');
  const afterSecondPaid = await reload();
  assert.equal(afterSecondPaid.gold, afterFirstPaid.gold + 144);
  const followupDeltas = afterSecondPaid.ledger.slice(afterFirstPaid.ledger.length).map((e) => e.delta);
  assert.deepEqual(followupDeltas, [35, -35, 35, 109]);
  const secondReceipt = afterSecondPaid.receipts.find((r) => r.itemId === secondRes.sw.itemId);
  assert.equal(secondReceipt.depositLedgerId, heldDep.ledgerId);
  assert.equal(secondReceipt.grossTotal, 144);
  assert.equal(secondReceipt.paidGold, 109);
  assert.equal(afterSecondPaid.social.smallGuild.bigGuildInvited, true);
  assert.equal(afterSecondPaid.roomDisplays.byKey['lamp-backroom/rack'].itemId, firstRack.itemId);

  await counter();
  await tap('[data-slip-tab="bigGuildCoop"]');
  await tap('#cnt-bg-decline');
  const finalSnap = await snap();
  assert.equal(finalSnap.social.smallGuild.bigGuildCoopDeclined, true);
  assert.equal(finalSnap.gold, afterSecondPaid.gold);
  assert.equal(finalSnap.cashCheck.ok, true);

  const errs = browser.getErrors();
  assert.deepEqual(errs.consoleErrors, []);
  assert.deepEqual(errs.pageErrors, []);
  assert.deepEqual(unexpectedRequests, []);

  const report = {
    phase: PHASE,
    status: 'PASS',
    testedAt: new Date().toISOString(),
    environment: HOST_ENV,
    viewport: `${width}x${height} (dpr=2, touch=true)`,
    storageKeyVerified: 'forge_world_v01',
    standaloneDocumentLoads: documentLoads.length,
    bundleInfo,
    devTeleportChecks,
    observations: {
      startGold: startSnap.gold,
      afterBranGold: afterBran.gold,
      firstOrder: {
        itemId: firstRes.sw.itemId,
        materialCost: firstRes.sw.materialCost,
        handle: firstRes.sw.handle,
        paidGold: 108,
        goldAfter: afterFirstPaid.gold,
        rackState: firstRack.state,
        receiptNo: firstRack.receiptNo,
        ledgerId: firstRack.ledgerId,
      },
      depositCycle: {
        deltas: followupDeltas,
        heldDepositLedgerId: heldDep.ledgerId,
      },
      followupOrder: {
        itemId: secondRes.sw.itemId,
        materialCost: secondRes.sw.materialCost,
        handle: secondRes.sw.handle,
        grossTotal: secondReceipt.grossTotal,
        depositDeducted: secondReceipt.depositDeducted,
        paidGold: secondReceipt.paidGold,
        goldAfter: afterSecondPaid.gold,
        firstRackItemPreserved: afterSecondPaid.roomDisplays.byKey['lamp-backroom/rack'].itemId === firstRack.itemId,
      },
      bigGuildInvite: {
        invited: afterSecondPaid.social.smallGuild.bigGuildInvited,
        declined: finalSnap.social.smallGuild.bigGuildCoopDeclined,
        goldUnchanged: finalSnap.gold === afterSecondPaid.gold,
      },
      finalCashCheckOk: finalSnap.cashCheck.ok,
      consoleErrors: errs.consoleErrors.length,
      pageErrors: errs.pageErrors.length,
    },
  };

  mkdirSync(dirname(OUT_JSON), { recursive: true });
  writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(`PASS capital-smoke (${PHASE}) ${width}x${height} sha=${bundleInfo.htmlSha256.slice(0, 12)}`);
} finally {
  await browser.close();
  server.close();
}
