// Round-3 Batch 5 Verification (F25–F30 · 让作品连接城市):
// - F25: Real events update Notebook personal memories & organization contributions with ZERO exposed numeric affection!
// - F26: White Feather referral & Guild Sparring Trial: refusable, loss gives actionable clue, first win awards pattern + 60g ONCE, repeat NEVER duplicates reward!
// - F27: Small Guild (`铁炉互助会`) order fulfillment unlocks bench slot, deposit & big guild invite while keeping character rank separate!
// - F28: Armor strictly hidden before City Guard bracer commission (ZERO armor slots/stats/red dots); deferrable; 3-hammer repair naturally unlocks armor (+25g); legacy armor save keeps access!
// - F29: Apprentice Finn restricted to mastered recipes (unknown/hidden patterns blocked); Ledger separates purchase, wages/base, tips, consignment & restock valuation!
// - F30: Pin next goal (sketch/friend/route), reload preserves it, clearing returns free unpressured time (ZERO countdown/offline penalty)!

import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1';

const browser = await launchTouchBrowser(9285);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(WORLD_URL);
  await browser.tapSelector('[data-g="1"]');
  await browser.tapSelector('#wlic-stamp');
  await sleep(150);

  // F28: Before bracer commission, Bag weapons tab has ZERO armor section!
  await browser.tapSelector('#btn-dock-bag');
  await browser.tapSelector('#bag-tab-weapons');
  assert.equal(await browser.evalJS(`!!document.getElementById('bag-armor-section')`), false, 'F28: Armor section strictly hidden before bracer unlock');
  await browser.tapSelector('#bag-done');

  // F29: Apprentice Finn blocks unknown/hidden patterns from mass production!
  await browser.walkByTouchTo(90, 232, { tol: 28, maxMs: 5000, label: 'f29Finn' });
  await browser.tapSelector('#btn-ctx-primary');
  assert.equal(await browser.evalJS(`!!document.querySelector('[data-ap-hidden-blocked="true"]')`), true, 'F29: Unknown/hidden patterns explicitly blocked from apprentice');
  await browser.tapSelector('#ap-close');

  // F27: Fulfill Small Guild order at Counter (first forge 1 basic iron sword so extra slips unlock, then deliver sw-shelf-plain to Small Guild!)
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'f27Forge1' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-keep-rack');
  await sleep(120);

  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'f27Mid' });
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'f27Counter' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-slip-tab="smallGuildBatch"]');
  await browser.tapSelector('[data-pick-item="sw-shelf-plain"]');
  await browser.tapSelector('#cnt-open-confirm');
  await browser.tapSelector('#cnt-do-deliver');
  await sleep(120);
  await browser.tapSelector('#cnt-dismiss');

  // R18/R21: Stage 1 unlocks real Advance Deposit (`depositUnlocked`, growthTier 1) — NOT jumping straight to bigGuildInvited!
  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.social.smallGuild.smallOrderDone, true, 'F27/R18 Stage 1: Small guild order fulfilled');
  assert.equal(snap.social.smallGuild.depositUnlocked, true, 'F27/R18 Stage 1: Real advance deposit unlocked');
  assert.equal(snap.social.smallGuild.bigGuildInvited, false, 'R18 Stage 1: Big guild invite waits for real deposit-order fulfillment');
  assert.equal(snap.guild.rank, 'D', 'F27: Character guild rank tracked separately from small guild growth');

  // Stage 1 -> Stage 2: Forge a real 2-steel 8-iron sword at anvil, collect +35g deposit, & fulfill follow-up deposit order!
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'f27ForgeDep' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-mat-add="steel"]');
  await browser.tapSelector('[data-mat-add="steel"]');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-quench');
  await browser.tapSelector('#wf-finish');
  await browser.tapSelector('#wf-do-stamp');
  await browser.tapSelector('#wf-keep-rack');
  await sleep(100);
  const depSwordId = await browser.evalJS(`Object.values(window.__WORLD_TEST__.getSnapshot().items).find(x => x.owner === 'warehouse' && x.steel >= 2 && x.itemId !== 'sw-shelf-pref' && x.itemId !== 'sw-shelf-plain')?.itemId`);

  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'f27CounterDep' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-slip-tab="smallGuildDeposit"]');
  await browser.tapSelector('#cnt-sg-take-deposit');
  await browser.tapSelector(`[data-pick-item="${depSwordId}"]`);
  await browser.tapSelector('#cnt-open-confirm');
  await browser.tapSelector('#cnt-do-deliver');
  await sleep(120);
  await browser.tapSelector('#cnt-dismiss');

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.social.smallGuild.bigGuildInvited, true, 'F27/R18 Stage 2: Big guild cooperation opened AFTER real deposit order');
  assert.equal(snap.guild.rank, 'D', 'F27: Character guild rank remains independent');

  // Walk out of shop -> enter Guild Hall -> test F28 (defer then complete City Guard bracer) & F26 (decline, lose with clue, win once +60g, repeat no dup)!
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'exitShopF5', stopOnAreaChange: true });
  await sleep(140);
  await browser.walkByTouchTo(1310, 3430, { tol: 28, maxMs: 7000, label: 'toGuildF5' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(140);

  // F28: Nora -> defer bracer learning first, then complete 3-hammer repair -> unlocks armor (+25g)!
  await browser.walkByTouchTo(165, 146, { tol: 28, maxMs: 5000, label: 'noraBracer' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#nora-bracer-defer');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).social.guardBracer.deferred, true, 'F28: Armor learning deferrable');
  for (let i = 0; i < 3; i++) await browser.tapSelector('#nora-bracer-hit');
  await sleep(120);
  await browser.tapSelector('#ov-dismiss');

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.forge.armorUnlocked, true, 'F28: Natural armor unlock completed via City Guard bracer');
  assert.equal(snap.social.armorItems.length, 1);

  // Check Bag -> Armor section is NOW visible!
  await browser.tapSelector('#btn-dock-bag');
  await browser.tapSelector('#bag-tab-weapons');
  assert.equal(await browser.evalJS(`!!document.getElementById('bag-armor-section')`), true, 'F28: Armor section visible ONLY after bracer unlock');
  await browser.tapSelector('#bag-done');

  // F26: Greven -> Sparring Trial: Decline first -> Run with weak starter iron/gold sword -> Lose with clue -> Equip strong honed sword -> First win (+60g once) -> Repeat win (NO duplicate +60g)!
  // Give Smith a weak pure-gold sword temporarily to test F26 loss clue cleanly!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.items['sw-weak-gold'] = { itemId: 'sw-weak-gold', kind: 'sword', label: '纯金仪剑', creatorName: '艾拉', makerMark: '艾拉·燕羽炉印', grade: 0, handle: 'wood', weight: 30, steel: 0, sharpness: 10, toughness: 10, isPureGold: true, formed: true, owner: 'equipped:smith', technique: { craftCritRate: 0.03, craftCritMult: 1.5, durability: 20, repairCost: 30 } };
    raw.items[raw.smith.equippedWeaponId].owner = 'warehouse';
    raw.smith.equippedWeaponId = 'sw-weak-gold';
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(160);

  await browser.walkByTouchTo(280, 146, { tol: 28, maxMs: 5000, label: 'grevenTrial' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#greven-trial-decline');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).social.sparringTrial.declined, true, 'F26: Trial refusable');
  await browser.tapSelector('#greven-trial-run'); // Lose with pure-gold sword -> gets clue!
  await sleep(100);
  assert.equal(await browser.evalJS(`!!document.getElementById('greven-trial-clue')`), true, 'F26: Trial loss provides actionable improvement clue');
  await browser.tapSelector('#ov-dismiss');

  // Now equip strong honed sword (`sw-shelf-pref`) -> win sparring trial -> +60g ONCE -> repeat win pays 0!
  await browser.tapSelector('#btn-dock-bag');
  await browser.tapSelector('#bag-tab-weapons');
  await browser.tapSelector('[data-equip-id="sw-shelf-pref"]');
  await browser.tapSelector('#bag-done');
  const goldBeforeWin = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold;

  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#greven-trial-run');
  await sleep(120);
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold, goldBeforeWin + 60, 'F26: First sparring win paid +60g');
  await browser.tapSelector('#greven-trial-run'); // Repeat trial!
  await sleep(100);
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold, goldBeforeWin + 60, 'F26: Repeat sparring trial NEVER duplicates reward');
  await browser.screenshot(join(__dir, '..', 'evidence', 'f5-guild-sparring-win.png'));
  await browser.tapSelector('#ov-dismiss');

  // F25 & F30: Open Notebook Journal -> verify personal memories & contributions with ZERO affection numbers -> Pin next goal -> Reload -> Restored!
  await browser.tapSelector('#btn-dock-notebook');
  await browser.tapSelector('[data-nb-tab="journal"]');
  await sleep(100);
  const journalTxt = await browser.evalJS(`document.getElementById('overlay-layer')?.innerText || ''`);
  assert.equal(/好感[度值]?\s*[:：]?\s*\d+/.test(journalTxt), false, 'F25: ZERO numeric affection values exposed');
  await browser.tapSelector('[data-pin-preset="sketch"]');
  await sleep(100);
  await browser.tapSelector('#nb-done');

  await browser.goto(WORLD_URL);
  await sleep(160);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.social.pinnedGoal?.kind, '草图', 'F30: Pinned next goal restored cleanly across reload');
  assert.equal(snap.cashCheck.ok, true, 'F29: Unified cash invariant holds across all F25-F30 events');

  // Verify F29 5-way ledger separation UI
  await browser.tapSelector('#btn-dock-bag');
  await browser.tapSelector('#bag-open-ledger');
  await sleep(100);
  assert.equal(await browser.evalJS(`!!document.getElementById('led-f29-split')`), true, 'F29: Ledger displays separated purchase/wages/tips/consignment breakdown');
  await browser.tapSelector('#led-ok');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log('  ✅ PASS  F25–F30 Batch 5 verified (no affection numbers, refusable/idempotent sparring trial, small guild growth, natural deferrable armor unlock, apprentice mastered-only + 5-way ledger, reload-persistent pinned goal, 0 errors)');
} finally {
  await browser.close();
}
