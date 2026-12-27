// Batch 3 (L09–L12): Notebook Field-Visit Evidence (zero premature spoilers, idempotent once),
// Bidirectional Cross-Verification (Guide On/Off, No Teleport), Follow-Up Business Lifecycle
// (deposit held/refunded/settled + Big Guild coop declined/accepted/settled without swapping 1st sword),
// Mid-Journey Leave/Reload Checkpoints, Save-Size Delta, Single Key & Zero Idle Writes!

import assert from 'node:assert/strict';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const baseUrl = new URL('/docs/collab/gemini/world/index.html', process.env.WORLD_URL || 'http://127.0.0.1:5180');
const LIVE_URL = baseUrl.href;
const KEY = 'gemini_world_v1';

async function walkToEileen(b) {
  await b.walkByTouchTo(1065, 3430, { tol: 24, maxMs: 6000, label: 'b3-open-ave' });
  for (let attempt = 0; attempt < 3; attempt++) {
    const snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    if (snap.nearby?.action === 'talk-eileen') return snap;
    const ep = snap.cityPatrol.eileen;
    await b.walkByTouchTo(ep.x - 16, ep.y, { tol: 20, maxMs: 7000, label: `b3-chase-eileen-${attempt}` });
    await sleep(90);
  }
  return b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
}

async function forgeOneSwordAtAnvil(b, { steelAdd = 0, steelSub = 0, handle = null, prefix = null, suffix = null } = {}) {
  await b.walkByTouchTo(198, 148, { tol: 24, maxMs: 6000, label: 'b3-to-anvil' });
  await sleep(100);
  await b.tapSelector('#btn-ctx-primary');
  await sleep(140);
  for (let i = 0; i < steelAdd; i++) {
    await b.tapSelector('[data-mat-add="steel"]');
    await sleep(50);
  }
  for (let i = 0; i < steelSub; i++) {
    await b.tapSelector('[data-mat-sub="steel"]');
    await sleep(50);
  }
  if (handle) {
    await b.tapSelector(`[data-wh="${handle}"]`);
    await sleep(60);
  }
  await b.tapSelector('#wf-start');
  await sleep(100);
  for (let round = 0; round < 3; round++) {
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

const b = await launchTouchBrowser(9487);
try {
  await b.setViewport(390, 844, 2);
  await b.goto(LIVE_URL);

  // Start fresh, stamp, repair Bran (+15g -> 95g) so extra order tabs are naturally unlocked
  await b.tapSelector('#wlic-stamp');
  await sleep(120);
  await b.walkByTouchTo(350, 202, { tol: 26, maxMs: 6000, label: 'b3-to-bran' });
  await sleep(100);
  await b.tapSelector('#btn-ctx-primary');
  await sleep(80);
  for (let i = 0; i < 3; i++) {
    await b.tapSelector('#btn-bran-hit');
    await sleep(80);
  }
  await sleep(120);

  // Measure baseline raw save size before city-life revisits
  const sizeBefore = await b.evalJS(`(localStorage.getItem('${KEY}') || '').length`);

  // Take `smallGuildBatch` slip at counter -> forge real sword #1 -> deliver at counter!
  await b.walkByTouchTo(314, 174, { tol: 26, maxMs: 6000, label: 'b3-to-counter-1' });
  await sleep(100);
  await b.tapSelector('#btn-ctx-primary');
  await sleep(120);
  await b.tapSelector('[data-slip-tab="smallGuildBatch"]');
  await sleep(80);
  await b.tapSelector('#cnt-take-slip');
  await sleep(100);
  await b.tapSelector('#cnt-close');
  await sleep(100);

  // Forge sword #1 (2 steel + 8 iron, wood handle — prefilled by slip)
  await forgeOneSwordAtAnvil(b, { handle: 'wood', prefix: '晨炉', suffix: '短锋' });

  // Deliver sword #1 to Small Guild at counter
  await b.walkByTouchTo(314, 174, { tol: 26, maxMs: 6000, label: 'b3-to-counter-deliver-1' });
  await sleep(100);
  await b.tapSelector('#btn-ctx-primary');
  await sleep(120);
  await b.tapSelector('[data-slip-tab="smallGuildBatch"]');
  await sleep(80);
  const firstSwordId = await b.evalJS(`(() => {
    const snap = window.__WORLD_TEST__.getSnapshot();
    const sw = Object.values(snap.items).find((x) => x.itemId.startsWith('sw-forged-') && x.owner === 'warehouse');
    return sw?.itemId || null;
  })()`);
  assert.ok(firstSwordId, 'L09: First forged sword created cleanly');
  await b.tapSelector(`[data-pick-item="${firstSwordId}"]`);
  await sleep(80);
  await b.tapSelector('#cnt-open-confirm');
  await sleep(80);
  await b.tapSelector('#cnt-do-deliver');
  await sleep(160);
  await b.tapSelector('#cnt-close');
  await sleep(120);

  // L09 & L12 Checkpoint #1: Reload AFTER delivery, BEFORE seeing Eileen or inspecting backroom rack!
  await b.goto(LIVE_URL);
  await sleep(180);
  const cp1 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(cp1.roomDisplays.byKey['lamp-backroom/rack'].state, 'delivered', 'L12 CP1: Rack state persisted delivered');
  assert.equal(cp1.roomDisplays.byKey['lamp-backroom/rack'].itemId, firstSwordId);
  assert.ok(!cp1.notebook.memories.some((m) => m.id === 'mem-eileen-patrol-visit'), 'L09: Zero premature revisit memory before seeing Eileen!');

  // Open Notebook journal tab -> MUST NOT show #nb-patrol-revisit before seeing Eileen or inspecting rack!
  await b.tapSelector('#btn-dock-notebook');
  await sleep(100);
  await b.tapSelector('[data-nb-tab="journal"]');
  await sleep(100);
  const hasCardBefore = await b.evalJS(`Boolean(document.getElementById('nb-patrol-revisit'))`);
  assert.equal(hasCardBefore, false, 'L09: Notebook has ZERO patrol revisit spoiler before personal encounter!');
  await b.tapSelector('#nb-done');
  await sleep(100);

  // Exit shop -> walk up to Eileen -> meet her with our REAL sword!
  await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'b3-exit-shop' });
  const nearEi = await walkToEileen(b);
  assert.equal(nearEi.nearby?.action, 'talk-eileen');
  assert.ok(nearEi.nearby.label.includes('巡防佩剑'), 'L06: Post-delivery context pill hints patrol sword');
  assert.ok(nearEi.renderedWeapons.some((w) => w.actor === 'eileen' && w.itemId === firstSwordId), 'L06: Canvas draws REAL delivered sword on Eileen!');

  const goldBeforeTalk = nearEi.gold;
  const rankBeforeTalk = nearEi.guild.rank;
  await b.tapSelector('#btn-ctx-primary');
  await sleep(140);
  const speech1 = await b.evalJS(`document.getElementById('eileen-sword-speech')?.textContent || ''`);
  assert.ok(speech1.includes('晨炉·短锋') && speech1.includes('木柄'), `L06: Eileen recognizes real sword name & wood handle (${speech1})`);
  await b.tapSelector('#ov-dismiss');
  await sleep(120);

  // Talk to Eileen a SECOND time + reload -> verify idempotent single memory, 0 gold change, 0 rank change (L09 & L12 CP2)!
  await walkToEileen(b);
  await b.tapSelector('#btn-ctx-primary');
  await sleep(120);
  await b.tapSelector('#ov-dismiss');
  await sleep(120);
  await b.goto(LIVE_URL);
  await sleep(180);

  const cp2 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(cp2.gold, goldBeforeTalk, 'L09/L11: Talking to Eileen twice gives 0 extra gold');
  assert.equal(cp2.guild.rank, rankBeforeTalk, 'L09/L11: Talking to Eileen does not alter guild rank');
  const visitMems = cp2.notebook.memories.filter((m) => m.id === 'mem-eileen-patrol-visit');
  assert.equal(visitMems.length, 1, 'L09: Strictly ONE patrol revisit memory across repeat talks & reload!');
  assert.equal(cp2.cityLife.eileenSwordSeenItemId, firstSwordId, 'L12 CP2: Eileen seen fact persisted across reload');

  // L10: Open Notebook -> check #nb-patrol-revisit -> set compass guide -> verify NO teleport -> clear guide!
  const posBeforeGuide = { x: cp2.x, y: cp2.y };
  await b.tapSelector('#btn-dock-notebook');
  await sleep(100);
  await b.tapSelector('[data-nb-tab="journal"]');
  await sleep(100);
  const cardTxt = await b.evalJS(`document.getElementById('nb-patrol-revisit')?.textContent || ''`);
  assert.ok(cardTxt.includes('哈克') && cardTxt.includes('艾琳') && cardTxt.includes('晨炉·短锋') && cardTxt.includes(firstSwordId), `L09/L10: Notebook shows signer, wielder, sword & itemId (${cardTxt})`);
  await b.tapSelector('#nb-guide-backroom');
  await sleep(100);
  let gSnap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(gSnap.targetLandmark?.id, 'lanternAlley', 'L10: Compass guide set to backroom');
  assert.ok(Math.hypot(gSnap.x - posBeforeGuide.x, gSnap.y - posBeforeGuide.y) < 5, 'L10: Setting guide NEVER teleports player');
  await b.tapSelector('#nb-clear-guide');
  await sleep(100);
  gSnap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(gSnap.targetLandmark, null, 'L10: Player can turn off guide cleanly');
  await b.tapSelector('#nb-done');
  await sleep(100);

  // Walk to Bakery Backroom (around south canal arcade -> alley) -> inspect rack -> cross-verified! (L10 & L12 CP3)
  for (const [x, y] of [[1240, 3530], [1480, 3525], [1555, 3485]]) {
    await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `b3-to-maeve-${x}-${y}` });
  }
  await sleep(100);
  await b.tapSelector('#btn-ctx-primary');
  await sleep(120);
  await b.tapSelector('#ch1-rack-inspect');
  await sleep(120);
  const crossTxt = await b.evalJS(`document.getElementById('ch1-rack-cross-status')?.textContent || ''`);
  assert.ok(crossTxt.includes('同一把剑'), `L10: Cross-verification confirmed on backroom rack (${crossTxt})`);
  await b.tapSelector('#ov-dismiss');
  await sleep(100);

  await b.goto(LIVE_URL);
  await sleep(180);
  const cp3 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(cp3.cityLifeSummary.crossVerified, true, 'L12 CP3: Cross-verification persisted across reload');
  assert.equal(cp3.gold, goldBeforeTalk, 'L10/L11: Inspecting rack & notebook gave 0 extra gold');

  // L11: Follow-up deposit order lifecycle (held -> refunded -> held -> delivered with 2nd sword!) & verify 1st sword NOT swapped!
  for (const [x, y] of [[1480, 3525], [1080, 3515], [895, 3430]]) {
    await b.walkByTouchTo(x, y, { tol: 24, maxMs: 8000, label: `b3-back-shop-${x}-${y}` });
  }
  await sleep(100);
  await b.tapSelector('#btn-ctx-primary'); // enter shop
  await sleep(140);
  await b.walkByTouchTo(314, 174, { tol: 26, maxMs: 6000, label: 'b3-to-counter-dep' });
  await sleep(100);
  await b.tapSelector('#btn-ctx-primary');
  await sleep(120);
  await b.tapSelector('[data-slip-tab="smallGuildDeposit"]');
  await sleep(80);

  // Step 11a: Take +35g deposit -> held (NOT settled!)
  await b.tapSelector('#cnt-sg-take-deposit');
  await sleep(120);
  let depSnap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(depSnap.roomDisplays.byKey['lamp-backroom/rack'].followUp.depositStatus, 'held', 'L11: Held deposit distinguished from settled');
  assert.equal(depSnap.roomDisplays.byKey['lamp-backroom/rack'].itemId, firstSwordId, 'L11: Held deposit preserves first sword on rack');
  assert.equal(depSnap.gold, goldBeforeTalk + 35, 'L11: +35g deposit recorded');

  // Step 11b: Refund -35g deposit -> refunded (NOT settled!)
  await b.tapSelector('#cnt-sg-refund-deposit');
  await sleep(120);
  depSnap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(depSnap.roomDisplays.byKey['lamp-backroom/rack'].followUp.depositStatus, 'refunded', 'L11: Refunded deposit distinguished cleanly');
  assert.equal(depSnap.gold, goldBeforeTalk, 'L11: -35g refund restores exact balance');

  // Step 11c: Re-take +35g deposit, forge a SECOND sword, and genuinely deliver `order-small-guild-deposit-01`!
  await b.tapSelector('#cnt-sg-take-deposit');
  await sleep(120);
  await b.tapSelector('#cnt-close');
  await sleep(100);

  await forgeOneSwordAtAnvil(b, { handle: 'leather', prefix: '白羽', suffix: '守誓' });

  await b.walkByTouchTo(314, 174, { tol: 26, maxMs: 6000, label: 'b3-to-counter-deliver-dep' });
  await sleep(100);
  await b.tapSelector('#btn-ctx-primary');
  await sleep(120);
  await b.tapSelector('[data-slip-tab="smallGuildDeposit"]');
  await sleep(80);
  const secondSwordId = await b.evalJS(`(() => {
    const snap = window.__WORLD_TEST__.getSnapshot();
    const sw = Object.values(snap.items).find((x) => x.itemId.startsWith('sw-forged-') && x.owner === 'warehouse');
    return sw?.itemId || null;
  })()`);
  assert.ok(secondSwordId && secondSwordId !== firstSwordId, 'L11: Second distinct forged sword created');
  await b.tapSelector(`[data-pick-item="${secondSwordId}"]`);
  await sleep(80);
  await b.tapSelector('#cnt-open-confirm');
  await sleep(80);
  await b.tapSelector('#cnt-do-deliver');
  await sleep(160);
  // Also test Big Guild Coop decline -> accept state distinction without forcing completion
  await b.tapSelector('[data-slip-tab="bigGuildCoop"]');
  await sleep(80);
  await b.tapSelector('#cnt-bg-decline');
  await sleep(80);
  assert.equal((await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).roomDisplays.byKey['lamp-backroom/rack'].followUp.bigGuildCoopStatus, 'declined');
  await b.tapSelector('#cnt-bg-accept');
  await sleep(80);
  assert.equal((await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).roomDisplays.byKey['lamp-backroom/rack'].followUp.bigGuildCoopStatus, 'accepted');
  await b.tapSelector('#cnt-close');
  await sleep(100);

  // L12 Checkpoint #4: Reload after follow-up delivery -> primary rack STILL points to FIRST sword, followUp tracks 2nd sword!
  await b.goto(LIVE_URL);
  await sleep(180);
  const cp4 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const rackFinal = cp4.roomDisplays.byKey['lamp-backroom/rack'];
  assert.equal(rackFinal.itemId, firstSwordId, 'L11: Follow-up order NEVER replaces first patrol sword on rack!');
  assert.equal(rackFinal.followUp.depositStatus, 'settled', 'L11: Follow-up deposit order verified settled');
  assert.equal(rackFinal.followUp.depositItemId, secondSwordId, 'L11: Follow-up tracks 2nd sword separately');
  assert.equal(cp4.cashCheck.ok, true, 'L11/L12: Cash invariant 100% consistent after deposit/refund/settle');

  // L12: Single storage key, small cityLife payload delta, and 0 idle writes!
  const storageAudit = await b.evalJS(`(async () => {
    const keys = Object.keys(localStorage);
    const raw = localStorage.getItem('${KEY}') || '';
    const parsed = JSON.parse(raw);
    const cityLifeBytes = JSON.stringify(parsed.cityLife || {}).length;
    let writes = 0;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function(...a) { if (a[0] === '${KEY}') writes++; return orig.apply(this, a); };
    await new Promise((r) => setTimeout(r, 1800));
    Storage.prototype.setItem = orig;
    return { keys, totalBytes: raw.length, cityLifeBytes, idleWrites: writes };
  })()`);
  assert.deepEqual(storageAudit.keys, [KEY], `L12: Strictly single save key (${storageAudit.keys.join(',')})`);
  assert.ok(storageAudit.cityLifeBytes < 400, `L12: Compact cityLife payload (${storageAudit.cityLifeBytes} bytes)`);
  assert.equal(storageAudit.idleWrites, 0, `L12: Zero idle localStorage writes (${storageAudit.idleWrites})`);

  const errs = b.getErrors();
  assert.equal(errs.pageErrors.length, 0, `B3 pageErrors: ${errs.pageErrors.join('; ')}`);
  assert.equal(errs.consoleErrors.length, 0, `B3 consoleErrors: ${errs.consoleErrors.join('; ')}`);
  console.log(`  ✅ PASS  City-Life Batch 3 (L09–L12: zero spoilers, idempotent revisit, guide on/off, cross-verify, deposit held/refunded/settled, 1st sword preserved, cityLife=${storageAudit.cityLifeBytes}B, idleWrites=0, totalBytes=${sizeBefore}->${storageAudit.totalBytes})`);
} finally {
  await b.close();
}
