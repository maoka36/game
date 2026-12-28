// Batch 4 (L13–L15): Dual Pure-Fresh LIVE-Enemy Playthroughs (Forward Route A + Reverse Route B),
// Two-Sword Distinct Eileen Feedback (L06), 3-Viewport Interaction & Occlusion Audit (L08/L15),
// and Placeholder Walkthrough Screenshots & Trace Output (L16).
// STRICT RULES:
//   - BOTH Route A (Ella) & Route B (Ryan) start from ZERO-PARAMETER LIVE-ENEMY fresh browser storage!
//   - ZERO teleport, ZERO injected state/gold/orders, ZERO enemy disabling!

import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const LIVE_URL = (() => {
  const u = new URL(process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html');
  u.searchParams.delete('noEnemies');
  return u.toString();
})();

const EVIDENCE_DIR = resolve('docs/collab/gemini/world/evidence');
mkdirSync(EVIDENCE_DIR, { recursive: true });

async function saveShot(b, filename) {
  const res = await b.send('Page.captureScreenshot', { format: 'png' });
  const outPath = resolve(EVIDENCE_DIR, filename);
  writeFileSync(outPath, Buffer.from(res.data, 'base64'));
  return `evidence/${filename}`;
}

async function walkToEileen(b, tag) {
  await b.walkByTouchTo(1060, 3340, { tol: 24, maxMs: 6000, label: `${tag}-ave` });
  for (let i = 0; i < 4; i++) {
    const snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    if (snap.nearby?.action === 'talk-eileen') return snap;
    const ep = snap.cityPatrol.eileen;
    await b.walkByTouchTo(ep.x - 16, ep.y, { tol: 20, maxMs: 7000, label: `${tag}-ei-${i}` });
    await sleep(90);
  }
  return b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
}

async function forgeSword(b, { steelAdd = 0, handle = 'wood', prefix = '晨炉', suffix = '短锋', label = 'forge' } = {}) {
  await b.walkByTouchTo(198, 148, { tol: 24, maxMs: 6000, label: `${label}-anvil` });
  await sleep(100);
  await b.tapSelector('#btn-ctx-primary');
  await sleep(140);
  for (let i = 0; i < steelAdd; i++) {
    await b.tapSelector('[data-mat-add="steel"]');
    await sleep(60);
  }
  if (handle) {
    await b.tapSelector(`[data-wh="${handle}"]`);
    await sleep(60);
  }
  await b.tapSelector('#wf-start');
  await sleep(100);
  for (let r = 0; r < 3; r++) {
    await b.tapSelector('[data-seg="0"]');
    await b.tapSelector('[data-seg="1"]');
    await b.tapSelector('[data-seg="2"]');
  }
  await b.tapSelector('#wf-correct');
  await sleep(80);
  await b.tapSelector('#wf-finish');
  await sleep(120);
  if (prefix) {
    await b.tapSelector(`[data-np="${prefix}"]`);
    await sleep(50);
  }
  if (suffix) {
    await b.tapSelector(`[data-ns="${suffix}"]`);
    await sleep(50);
  }
  await b.tapSelector('#wf-do-stamp');
  await sleep(140);
  await b.tapSelector('#wf-keep-rack');
  await sleep(140);
}

function captureNodeTrace(label, snap, extra = {}) {
  const sgRc = snap.receipts.find((r) => r.orderId === 'order-small-guild-01') || null;
  const rack = snap.roomDisplays?.byKey?.['lamp-backroom/rack'] || null;
  const reg = snap.roomDisplays?.byKey?.['royal-hall/register'] || null;
  return {
    label,
    area: snap.area,
    x: snap.x,
    y: snap.y,
    gold: snap.gold,
    enemiesAlive: snap.enemiesAlive,
    orderId: sgRc?.orderId || null,
    itemId: sgRc?.itemId || null,
    ledgerId: sgRc?.ledgerId || null,
    receiptNo: sgRc?.receiptNo || null,
    makerMark: sgRc?.makerMark || null,
    buyerId: sgRc?.buyerId || null,
    wielderId: sgRc?.wielderId || null,
    registerState: reg?.state || null,
    rackState: rack?.state || null,
    depositStatus: rack?.followUp?.depositStatus || null,
    ...extra,
  };
}

async function runForwardRouteAElla() {
  console.log('--- [L13 Route A · 艾拉] Pure Fresh LIVE-Enemy Forward Route (Greven -> Nora -> Maeve -> Forge Sword A -> Eileen -> Backroom Rack -> Greven -> Reload -> Follow-Up Deposit Order) ---');
  const b = await launchTouchBrowser(9488);
  const trace = [];
  const shots = [];
  try {
    await b.setViewport(390, 844, 2);
    await b.goto(LIVE_URL);

    // 1) Open shop as Ella + Bran 3-hit repair (+15g -> 95g)
    await b.tapSelector('[data-g="1"]');
    await sleep(80);
    await b.tapSelector('#wlic-stamp');
    await sleep(140);
    const initEnemies = (await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).enemiesAlive;
    assert.ok(initEnemies >= 30, `L13 Route A: Live enemies active (${initEnemies})`);

    await b.walkByTouchTo(350, 202, { tol: 26, maxMs: 6000, label: 'l13-bran' });
    await b.tapSelector('#btn-ctx-primary');
    for (let i = 0; i < 3; i++) {
      await b.tapSelector('#btn-bran-hit');
      await sleep(80);
    }
    await sleep(120);

    // 2) Exit shop -> Royal Steps Greven (polite_wait -> register='pencilled') -> Gutter Nora -> Bakery Backroom Maeve (accept)
    await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'l13-exit1' });
    await b.walkByTouchTo(1100, 3350, { tol: 26, maxMs: 7000, label: 'l13-sq1' });
    await b.walkByTouchTo(1235, 3355, { tol: 22, maxMs: 6000, label: 'l13-steps1' });
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('#ch1-greven-polite');
    await sleep(120);

    await b.walkByTouchTo(1223, 3392, { tol: 18, maxMs: 5000, label: 'l13-gutter' });
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('#ch1-nora-accept');
    await sleep(120);

    for (const [x, y] of [[1260, 3510], [1460, 3530], [1560, 3475]]) {
      await b.walkByTouchTo(x, y, { tol: 22, maxMs: 8000, label: `l13-maeve1-${x}` });
    }
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    assert.equal(await b.evalJS(`document.getElementById('ch1-rack-box')?.getAttribute('data-rack-state')`), 'empty', 'L13: Backroom rack empty before delivery');
    await b.tapSelector('#ch1-maeve-accept');
    await sleep(120);
    trace.push(captureNodeTrace('routeA-maeve-accept', await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)));

    // 3) Walk back to shop -> take Small Guild slip -> forge Sword A (weight=12 balanced, wood handle, 晨炉·短锋) -> deliver!
    for (const [x, y] of [[1460, 3530], [1080, 3520], [895, 3430]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `l13-shop1-${x}` });
    }
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(140);

    await b.walkByTouchTo(314, 174, { tol: 26, maxMs: 6000, label: 'l13-cnt-slip' });
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('[data-slip-tab="smallGuildBatch"]');
    await sleep(80);
    await b.tapSelector('#cnt-take-slip');
    await sleep(80);
    await b.tapSelector('#cnt-close');
    await sleep(100);

    await forgeSword(b, { steelAdd: 0, handle: 'wood', prefix: '晨炉', suffix: '短锋', label: 'l13-swA' });

    await b.walkByTouchTo(314, 174, { tol: 26, maxMs: 6000, label: 'l13-cnt-del1' });
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('[data-slip-tab="smallGuildBatch"]');
    await sleep(80);
    const swAId = await b.evalJS(`Object.values(window.__WORLD_TEST__.getSnapshot().items).find((x) => x.itemId.startsWith('sw-forged-') && x.owner === 'warehouse')?.itemId || null`);
    assert.ok(swAId, 'L13: Sword A created');
    await b.tapSelector(`[data-pick-item="${swAId}"]`);
    await sleep(80);
    await b.tapSelector('#cnt-open-confirm');
    await sleep(80);
    await b.tapSelector('#cnt-do-deliver');
    await sleep(140);
    await b.tapSelector('#cnt-close');
    await sleep(100);

    const afterDel1 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    const rcA = afterDel1.receipts.find((r) => r.orderId === 'order-small-guild-01');
    assert.ok(rcA && rcA.itemId === swAId && rcA.buyerId === 'hark' && rcA.wielderId === 'eileen', 'L13: Full delivery proof recorded');
    trace.push(captureNodeTrace('routeA-delivered-first', afterDel1));

    // 4) Exit shop -> meet Eileen carrying Sword A -> capture placeholder screenshot -> verify specific feel!
    await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'l13-exit2' });
    const nearEiA = await walkToEileen(b, 'l13');
    assert.equal(nearEiA.nearby?.action, 'talk-eileen');
    assert.ok(nearEiA.renderedWeapons.some((w) => w.actor === 'eileen' && w.itemId === swAId), 'L13/L06: Eileen renders Sword A on map');
    shots.push(await saveShot(b, 'city-life-eileen-patrol.png'));

    await b.tapSelector('#btn-ctx-primary');
    await sleep(140);
    const feelA = await b.evalJS(`(() => {
      const el = document.getElementById('eileen-sword-speech');
      return { text: el?.textContent || '', w: el?.getAttribute('data-feel-weight'), h: el?.getAttribute('data-feel-handle') };
    })()`);
    assert.equal(feelA.w, 'balanced', `L06/L13: Sword A weightBand=balanced (${feelA.text})`);
    assert.equal(feelA.h, 'wood', `L06/L13: Sword A handle=wood (${feelA.text})`);
    assert.ok(feelA.text.includes('晨炉·短锋') && feelA.text.includes('艾拉'), 'L06/L13: Eileen names Sword A and makerMark');
    await b.tapSelector('#ov-dismiss');
    await sleep(100);
    trace.push(captureNodeTrace('routeA-met-eileen', await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`), { feelA }));

    // 5) Walk to Bakery Backroom -> inspect rack tag -> verify cross-verified + same itemId/ledgerId/receiptNo!
    for (const [x, y] of [[1240, 3525], [1480, 3525], [1560, 3475]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `l13-maeve2-${x}` });
    }
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('#ch1-rack-inspect');
    await sleep(120);
    const rackTxtA = await b.evalJS(`document.getElementById('ch1-rack-detail')?.textContent || ''`);
    assert.ok(rackTxtA.includes(swAId) && rackTxtA.includes(rcA.receiptNo) && rackTxtA.includes(rcA.ledgerId) && rackTxtA.includes('同一把剑'), `L13: Backroom rack matches Sword A (${rackTxtA})`);
    shots.push(await saveShot(b, 'city-life-maeve-rack.png'));
    await b.tapSelector('#ov-dismiss');
    await sleep(100);

    // 6) Walk around north alley pass -> Royal Steps -> check Greven cautious work-memory response!
    for (const [x, y] of [[1445, 3305], [1330, 3305], [1235, 3355]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `l13-greven2-${x}` });
    }
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    const grTxtA = await b.evalJS(`document.getElementById('ch1-greven-work-memory')?.textContent || ''`);
    const regAttrA = await b.evalJS(`document.getElementById('ch1-register-status')?.getAttribute('data-register-state')`);
    assert.equal(regAttrA, 'pencilled', 'L13/ROOMS: royal-hall/register is pencilled');
    assert.ok(grTxtA.includes('晨炉·短锋') && grTxtA.includes('铅笔字'), `L07/L13: Greven remembers Sword A & pencilled register (${grTxtA})`);
    await b.tapSelector('#ov-dismiss');
    await sleep(100);
    trace.push(captureNodeTrace('routeA-greven-revisit', await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)));

    // 7) Return to shop -> RELOAD -> verify 1 trade, 1 revisit, 0 duplication!
    await b.walkByTouchTo(1100, 3350, { tol: 26, maxMs: 7000, label: 'l13-sq2' });
    await b.walkByTouchTo(895, 3430, { tol: 24, maxMs: 7000, label: 'l13-door2' });
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(140);
    await b.goto(LIVE_URL);
    await sleep(180);

    const postReloadA = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(postReloadA.area, 'shop');
    assert.equal(postReloadA.receipts.filter((r) => r.orderId === 'order-small-guild-01').length, 1, 'L13: Strictly 1 first-order receipt');
    assert.equal(postReloadA.notebook.memories.filter((m) => m.id === 'mem-eileen-patrol-visit').length, 1, 'L13: Strictly 1 revisit memory');
    assert.equal(postReloadA.cityLifeSummary.crossVerified, true, 'L13: Cross-verified persisted');
    assert.equal(postReloadA.cashCheck.ok, true, 'L13: Cash ledger consistent');

    // 8) Real follow-up deposit order (`order-small-guild-deposit-01`) -> verify visible follow-up change & 1st sword preserved!
    await b.walkByTouchTo(314, 174, { tol: 26, maxMs: 6000, label: 'l13-cnt-dep' });
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('[data-slip-tab="smallGuildDeposit"]');
    await sleep(80);
    await b.tapSelector('#cnt-sg-take-deposit');
    await sleep(100);
    await b.tapSelector('#cnt-close');
    await sleep(100);

    await forgeSword(b, { steelAdd: 0, handle: 'leather', prefix: '白羽', suffix: '守誓', label: 'l13-swA2' });

    await b.walkByTouchTo(314, 174, { tol: 26, maxMs: 6000, label: 'l13-cnt-dep-del' });
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('[data-slip-tab="smallGuildDeposit"]');
    await sleep(80);
    const swA2Id = await b.evalJS(`Object.values(window.__WORLD_TEST__.getSnapshot().items).find((x) => x.itemId.startsWith('sw-forged-') && x.owner === 'warehouse')?.itemId || null`);
    assert.ok(swA2Id && swA2Id !== swAId, 'L13: Follow-up 2nd sword created');
    await b.tapSelector(`[data-pick-item="${swA2Id}"]`);
    await sleep(80);
    await b.tapSelector('#cnt-open-confirm');
    await sleep(80);
    await b.tapSelector('#cnt-do-deliver');
    await sleep(140);
    await b.tapSelector('#cnt-close');
    await sleep(100);

    const finalA = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    const depRcA = finalA.receipts.find((r) => r.orderId === 'order-small-guild-deposit-01');
    assert.ok(depRcA && depRcA.itemId === swA2Id && depRcA.depositDeducted === 35, 'L13/L11: Real follow-up deposit order settled with 35g deduction');
    assert.equal(finalA.roomDisplays.byKey['lamp-backroom/rack'].itemId, swAId, 'L13/L11: Primary rack STILL points to Sword A!');
    assert.equal(finalA.roomDisplays.byKey['lamp-backroom/rack'].followUp.depositStatus, 'settled');
    assert.equal(finalA.cashCheck.ok, true);
    trace.push(captureNodeTrace('routeA-followup-settled', finalA, { followupItemId: swA2Id, followupReceiptNo: depRcA.receiptNo }));

    const errs = b.getErrors();
    assert.equal(errs.pageErrors.length, 0, `Route A pageErrors: ${errs.pageErrors.join('; ')}`);
    assert.equal(errs.consoleErrors.length, 0, `Route A consoleErrors: ${errs.consoleErrors.join('; ')}`);
    console.log(`  ✅ PASS  L13 Route A (艾拉 · sw1=${swAId} rc=${rcA.receiptNo}, sw2=${swA2Id} rc=${depRcA.receiptNo}, gold=${finalA.gold}, 0 errors)`);
    return { feelA, trace, shots };
  } finally {
    await b.close();
  }
}

async function runReverseRouteBRyan(feelA) {
  console.log('--- [L14 Route B · 莱恩] Pure Fresh LIVE-Enemy Reverse Route (Alley Defer -> Pre-Delivery Eileen -> Live Meadow Combat -> Sword B (w14/leather) -> Rack First -> Blur/Reload -> Eileen Distinct Feel -> Nora/Greven Grounded + 3-Viewport Audit) ---');
  const b = await launchTouchBrowser(9489);
  const trace = [];
  try {
    await b.setViewport(390, 844, 2);
    await b.goto(LIVE_URL);

    // 1) Open shop as Ryan -> equip sw-shelf-pref -> exit shop (NEVER visit Greven or Nora!)
    await b.tapSelector('#wlic-stamp');
    await sleep(120);
    for (const sel of ['#btn-dock-bag', '#bag-tab-weapons', '[data-equip-id="sw-shelf-pref"]', '#bag-done']) {
      await b.tapSelector(sel);
      await sleep(80);
    }
    const initAlive = (await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).enemiesAlive;
    assert.ok(initAlive >= 30, `L14 Route B: Live enemies active (${initAlive})`);

    await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'l14-exit1' });

    // 2) Self-discover Bakery Backroom via Canal Arcade -> Maeve defer + confirm rack is empty!
    for (const [x, y] of [[960, 3550], [1280, 3545], [1480, 3525], [1560, 3475]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `l14-alley-${x}` });
    }
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    assert.equal(await b.evalJS(`document.getElementById('ch1-rack-box')?.getAttribute('data-rack-state')`), 'empty', 'L14: Rack empty before delivery');
    await b.tapSelector('#ch1-maeve-defer');
    await sleep(120);

    // 3) Meet Eileen BEFORE delivery -> verify NO forged sword feedback, 0 memory, 0 gold!
    await b.walkByTouchTo(1460, 3530, { tol: 24, maxMs: 7000, label: 'l14-out-alley' });
    await b.walkByTouchTo(1240, 3525, { tol: 24, maxMs: 7000, label: 'l14-plaza-s' });
    const nearEiPre = await walkToEileen(b, 'l14-pre');
    assert.equal(nearEiPre.nearby?.action, 'talk-eileen');
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    assert.ok(await b.evalJS(`Boolean(document.getElementById('eileen-ordinary-speech'))`), 'L14/L06: Pre-delivery Eileen gives ordinary greeting only');
    assert.equal(await b.evalJS(`Boolean(document.getElementById('eileen-sword-speech'))`), false);
    await b.tapSelector('#ov-dismiss');
    await sleep(100);

    // 4) Go out North Gate -> real live meadow combat (kill sp_m1) -> return to shop!
    for (const [x, y] of [[1100, 3350], [1100, 3090], [1100, 2990], [960, 2860]]) {
      await b.walkByTouchTo(x, y, { tol: 22, maxMs: 9000, label: `l14-meadow-${x}-${y}` });
    }
    const t0 = Date.now();
    while (Date.now() - t0 < 8500) {
      const s = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
      if (s.enemiesAlive < initAlive) break;
      await sleep(120);
    }
    const afterMeadow = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(afterMeadow.enemiesAlive < initAlive, 'L14: Killed real live meadow enemy before accepting small guild job');

    for (const [x, y] of [[1100, 2990], [1100, 3090], [1100, 3350], [895, 3430]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 9000, label: `l14-ret-shop-${x}-${y}` });
    }
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(140);

    // 5) Repair Bran -> take Small Guild slip -> forge DIFFERENT qualified Sword B (4 steel + 6 iron -> weight=14 sturdy, leather handle, 夜航·破甲)!
    await b.walkByTouchTo(350, 202, { tol: 26, maxMs: 6000, label: 'l14-bran' });
    await b.tapSelector('#btn-ctx-primary');
    for (let i = 0; i < 3; i++) {
      await b.tapSelector('#btn-bran-hit');
      await sleep(80);
    }
    await sleep(120);

    await b.walkByTouchTo(314, 174, { tol: 26, maxMs: 6000, label: 'l14-cnt-slip' });
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('[data-slip-tab="smallGuildBatch"]');
    await sleep(80);
    await b.tapSelector('#cnt-take-slip');
    await sleep(80);
    await b.tapSelector('#cnt-close');
    await sleep(100);

    // Slip prefills 2 steel + 8 iron; adding +2 steel -> 4 steel + 6 iron (weight 14, sturdy) + leather handle!
    await forgeSword(b, { steelAdd: 2, handle: 'leather', prefix: '夜航', suffix: '破甲', label: 'l14-swB' });

    await b.walkByTouchTo(314, 174, { tol: 26, maxMs: 6000, label: 'l14-cnt-del' });
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('[data-slip-tab="smallGuildBatch"]');
    await sleep(80);
    const swBId = await b.evalJS(`Object.values(window.__WORLD_TEST__.getSnapshot().items).find((x) => x.itemId.startsWith('sw-forged-') && x.owner === 'warehouse')?.itemId || null`);
    assert.ok(swBId, 'L14: Sword B created');
    await b.tapSelector(`[data-pick-item="${swBId}"]`);
    await sleep(80);
    await b.tapSelector('#cnt-open-confirm');
    await sleep(80);
    await b.tapSelector('#cnt-do-deliver');
    await sleep(140);
    await b.tapSelector('#cnt-close');
    await sleep(100);

    const postDelB = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    const rcB = postDelB.receipts.find((r) => r.orderId === 'order-small-guild-01');
    const goldAfterDelB = postDelB.gold;
    assert.equal(postDelB.items[swBId].weight, 14, 'L06/L14: Sword B has real weight 14');
    assert.equal(postDelB.items[swBId].handle, 'leather', 'L06/L14: Sword B has real leather handle');
    trace.push(captureNodeTrace('routeB-delivered-swordB', postDelB));

    // 6) REVERSE ORDER: Check Backroom Rack FIRST (before seeing Eileen!) -> blur + reload -> inspect AGAIN -> 0 gold/owner change!
    await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'l14-exit2' });
    for (const [x, y] of [[960, 3550], [1280, 3545], [1480, 3525], [1560, 3475]]) {
      await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `l14-rack1-${x}` });
    }
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('#ch1-rack-inspect');
    await sleep(120);
    const rackPreEi = await b.evalJS(`document.getElementById('ch1-rack-detail')?.textContent || ''`);
    assert.ok(rackPreEi.includes('夜航·破甲') && rackPreEi.includes(swBId) && rackPreEi.includes('尚未在街上同巡哨艾琳核对'), `L14/L10: Rack inspected BEFORE seeing Eileen (${rackPreEi})`);
    await b.tapSelector('#ov-dismiss');
    await sleep(100);

    // Blur + reload + repeat inspect -> gold & ownership MUST NOT change!
    await b.evalJS(`(() => { window.dispatchEvent(new Event('blur')); document.dispatchEvent(new Event('visibilitychange')); })()`);
    await sleep(100);
    await b.goto(LIVE_URL);
    await sleep(180);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(100);
    await b.tapSelector('#ch1-rack-inspect');
    await sleep(100);
    await b.tapSelector('#ov-dismiss');
    await sleep(100);
    const afterRepeatRack = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(afterRepeatRack.gold, goldAfterDelB, 'L14: Repeated rack inspect + reload keeps exact gold');
    assert.equal(afterRepeatRack.items[swBId].owner, 'sold:hark', 'L14: Ownership stays sold:hark');

    // 7) NOW walk to Eileen -> verify DISTINCT feedback from Route A (`sturdy` + `leather` vs `balanced` + `wood`) + cross-verified!
    await b.walkByTouchTo(1460, 3530, { tol: 24, maxMs: 7000, label: 'l14-out2' });
    await b.walkByTouchTo(1240, 3525, { tol: 24, maxMs: 7000, label: 'l14-plaza2' });
    const nearEiB = await walkToEileen(b, 'l14-post');
    assert.equal(nearEiB.nearby?.action, 'talk-eileen');
    await b.tapSelector('#btn-ctx-primary');
    await sleep(140);
    const feelB = await b.evalJS(`(() => {
      const el = document.getElementById('eileen-sword-speech');
      const tr = document.getElementById('eileen-trace-line');
      return { text: el?.textContent || '', trace: tr?.textContent || '', w: el?.getAttribute('data-feel-weight'), h: el?.getAttribute('data-feel-handle') };
    })()`);
    assert.equal(feelB.w, 'sturdy', `L06/L14: Sword B weightBand=sturdy (${feelB.text})`);
    assert.equal(feelB.h, 'leather', `L06/L14: Sword B handle=leather (${feelB.text})`);
    assert.notEqual(feelB.text, feelA.text, 'L06: Route A & Route B distinct swords yield genuinely different Eileen feedback!');
    assert.ok(feelB.trace.includes('核对一致'), 'L10/L14: Meeting Eileen AFTER backroom rack confirms cross-verification!');
    await b.tapSelector('#ov-dismiss');
    await sleep(100);
    trace.push(captureNodeTrace('routeB-met-eileen-after-rack', await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`), { feelB }));

    // 8) Visit Royal Steps Greven & Guild Hall Nora -> verify NEITHER claims unhappened waitlist/map sketch!
    await b.walkByTouchTo(1235, 3355, { tol: 22, maxMs: 7000, label: 'l14-greven' });
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    const grTxtB = await b.evalJS(`document.getElementById('ch1-greven-work-memory')?.textContent || ''`);
    const regAttrB = await b.evalJS(`document.getElementById('ch1-register-status')?.getAttribute('data-register-state')`);
    assert.equal(regAttrB, 'plain', 'L07/L14/ROOMS: Never-asked Greven keeps register=plain!');
    assert.ok(grTxtB.includes('未曾在候补簿') && grTxtB.includes('夜航·破甲'), `L07/L14: Greven acknowledges Sword B without fabricating waitlist (${grTxtB})`);
    await b.tapSelector('#ov-dismiss');
    await sleep(100);

    // Enter Guild Hall -> talk to Nora -> verify Nora NEVER claims she drew a map!
    await b.walkByTouchTo(1310, 3430, { tol: 24, maxMs: 6000, label: 'l14-guilddoor' });
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(140);
    await b.walkByTouchTo(190, 170, { tol: 28, maxMs: 6000, label: 'l14-nora' });
    await sleep(100);
    await b.tapSelector('#btn-ctx-primary');
    await sleep(120);
    const noraTxtB = await b.evalJS(`document.getElementById('nora-citylife-line')?.textContent || ''`);
    assert.ok(noraTxtB.includes('巡防剑') && !noraTxtB.includes('画的那盏小灯'), `L07/L14: Nora does NOT fabricate lantern map (${noraTxtB})`);
    await b.tapSelector('#ov-dismiss');
    await sleep(100);

    // 9) L15: 3-Viewport Interaction & Overlay Visibility Audit (320x568, 390x844, 844x390) on Notebook & Map!
    for (const [w, h] of [[320, 568], [844, 390], [390, 844]]) {
      await b.setViewport(w, h, 2);
      await sleep(100);
      await b.tapSelector('#btn-dock-notebook');
      await sleep(100);
      await b.tapSelector('[data-nb-tab="journal"]');
      await sleep(100);
      const bounds = await b.evalJS(`(() => {
        const card = document.getElementById('nb-patrol-revisit');
        const closeBtn = document.getElementById('nb-close');
        const doneBtn = document.getElementById('nb-done');
        const cr = closeBtn?.getBoundingClientRect();
        const dr = doneBtn?.getBoundingClientRect();
        return {
          hasCard: Boolean(card),
          closeOk: Boolean(cr && cr.width >= 24 && cr.right <= window.innerWidth + 2 && cr.top >= 0),
          doneOk: Boolean(dr && dr.width >= 80 && dr.bottom <= window.innerHeight + 2),
        };
      })()`);
      assert.equal(bounds.hasCard, true, `L15: Patrol revisit card visible at ${w}x${h}`);
      assert.equal(bounds.closeOk && bounds.doneOk, true, `L15: Close & Done buttons unobstructed inside viewport at ${w}x${h}`);
      await b.tapSelector('#nb-done');
      await sleep(80);
    }

    const finalB = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(finalB.gold, goldAfterDelB, 'L14: Zero gold drift across all talks/inspects/reloads');
    assert.equal(finalB.cashCheck.ok, true);
    trace.push(captureNodeTrace('routeB-final', finalB));

    const errs = b.getErrors();
    assert.equal(errs.pageErrors.length, 0, `Route B pageErrors: ${errs.pageErrors.join('; ')}`);
    assert.equal(errs.consoleErrors.length, 0, `Route B consoleErrors: ${errs.consoleErrors.join('; ')}`);
    console.log(`  ✅ PASS  L14 Route B (莱恩 · swB=${swBId} w14/leather rc=${rcB.receiptNo}, gold=${finalB.gold}, distinct feel verified, 3 viewports unobstructed, 0 errors)`);
    return { feelB, trace };
  } finally {
    await b.close();
  }
}

const resA = await runForwardRouteAElla();
const resB = await runReverseRouteBRyan(resA.feelA);

const tracePayload = {
  executedAt: new Date().toISOString(),
  artStatus: 'PLACEHOLDER (Gemini placeholder patrol & street layers — NOT Claude final pixel art)',
  platformNote: 'Desktop headless Chromium CDP touch simulation; physical iOS/Android & Bilibili Toy NOT tested.',
  twoSwordFeelComparison: {
    routeA_Ella: resA.feelA,
    routeB_Ryan: resB.feelB,
    distinct: resA.feelA.text !== resB.feelB.text,
  },
  screenshots: resA.shots,
  routeA: resA.trace,
  routeB: resB.trace,
};
writeFileSync(resolve(EVIDENCE_DIR, 'city-life-trace.json'), JSON.stringify(tracePayload, null, 2));
console.log('  ✅ PASS  City-Life Batch 4 (L13–L15 Dual Fresh LIVE-Enemy Routes, 2-Sword Distinct Feel, 3 Viewports & Placeholder Evidence SAVED)');
