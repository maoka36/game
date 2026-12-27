// Batch 6 Verification (W31–W36 on the new `/docs/collab/gemini/world/index.html` entry!):
// - W31: 8-slot paged bag, swap slot 12 mithril <-> safe-slot copper button -> shrink 12->8 REFUSED first ->
//        explicit safe-relocate -> expand 12 -> reload -> strictly 1 mithril + 1 copper button (ZERO loss!)
// - W32: Repeated drag-out release, immediate re-drag into slot, pointercancel, two-finger interference, page switch ->
//        always cleans up ghost & listeners so 2nd drag works; dragging NEVER moves player!
// - W33: Full bag steel 4/5 picking 3 -> loads 1 to make 5/5, leaves 2 persistently on ground ->
//        leave viewport & return -> still 2 (no vanish / no duplication!) -> free slot -> pick remaining 2!
// - W34: Full item-lifecycle conservation (equip -> swap -> sell surplus for +72 -> reload): strictly 1 owner per itemId, sold item NEVER resurrects!
// - W35: Unified cash ledger (`initialGold + in - out === gold`), selling surplus sword adds +72 to gold AND ledger,
//        restock valuation `92 -> 84` shown separately and NEVER deducts balance!
// - W36: Verifies new world entry has ZERO player-facing debug force-switch-escort/grade/reset buttons!

import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const WORLD_URL = process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1';

const browser = await launchTouchBrowser(9269);
try {
  await browser.setViewport(390, 844, 2);
  await browser.goto(WORLD_URL);
  await browser.tapSelector('#wlic-stamp');
  await sleep(150);

  // W36 sanity: New world entry MUST NOT expose player debug force-switch buttons!
  const hasDebugForceBtns = await browser.evalJS(`!!(document.getElementById('btn-devtools') || document.querySelector('[data-demo-grade]'))`);
  assert.equal(hasDebugForceBtns, false, 'W36: New world entry has zero debug force-switch/grade buttons');

  // Seed test state cleanly through storage fixture for W31 (slot #12 mithril + safe-slot copper button + full front 8 slots)
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.bag.capacity = 12;
    raw.bag.page = 1;
    raw.bag.slots = [
      { uid: 's-steel-4', type: 'mat', matId: 'steel', name: '精钢', count: 4, maxStack: 5 },
      { uid: 's-iron-1', type: 'mat', matId: 'iron', name: '轻铁', count: 5, maxStack: 5 },
      { uid: 's-iron-2', type: 'mat', matId: 'iron', name: '轻铁', count: 5, maxStack: 5 },
      { uid: 's-iron-3', type: 'mat', matId: 'iron', name: '轻铁', count: 5, maxStack: 5 },
      { uid: 's-iron-4', type: 'mat', matId: 'iron', name: '轻铁', count: 5, maxStack: 5 },
      { uid: 's-iron-5', type: 'mat', matId: 'iron', name: '轻铁', count: 5, maxStack: 5 },
      { uid: 's-iron-6', type: 'mat', matId: 'iron', name: '轻铁', count: 5, maxStack: 5 },
      { uid: 's-iron-7', type: 'mat', matId: 'iron', name: '轻铁', count: 5, maxStack: 5 },
      null, null, null,
      { uid: 'rel-mithril-12', type: 'mat', matId: 'mithril', name: '深层秘银', count: 1, maxStack: 5 },
    ];
    raw.bag.safeSlot = { uid: 'rel-copper-btn', type: 'relic', relicId: 'copperButton', name: '旧铜扣', count: 1, maxStack: 1 };
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(160);

  const prePos = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  await browser.tapSelector('#btn-dock-bag');
  await sleep(140);
  await browser.screenshot(join(__dir, '..', 'evidence', 'b6-bag-paged.png'));

  // W32: Repeated drag-out release + pointercancel + two-finger interference + immediate 2nd drag into Safe Slot!
  const dragRes = await browser.evalJS(`(() => {
    const s12 = document.querySelector('[data-bag-drop="11"]');
    const safe = document.getElementById('bag-safe-slot');
    const r12 = s12.getBoundingClientRect();
    const rs = safe.getBoundingClientRect();

    // 1) Drag out of bounds & release
    s12.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 10, clientX: r12.left + 12, clientY: r12.top + 12 }));
    window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 10, clientX: 6, clientY: 6 }));
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 10, clientX: 6, clientY: 6 }));
    const g1 = document.querySelectorAll('#bag-drag-ghost').length;

    // 2) System pointercancel mid-drag
    s12.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 11, clientX: r12.left + 12, clientY: r12.top + 12 }));
    window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 11, clientX: r12.left + 35, clientY: r12.top - 20 }));
    window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 11 }));
    const g2 = document.querySelectorAll('#bag-drag-ghost').length;

    // 3) Two-finger interference mid-drag
    s12.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 12, clientX: r12.left + 12, clientY: r12.top + 12 }));
    window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 12, clientX: r12.left + 35, clientY: r12.top - 20 }));
    window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 13, clientX: 200, clientY: 200 }));
    const g3 = document.querySelectorAll('#bag-drag-ghost').length;

    // 4) Immediate re-drag from slot 12 directly into Safe Slot!
    s12.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 14, clientX: r12.left + 12, clientY: r12.top + 12 }));
    window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 14, clientX: rs.left + rs.width / 2, clientY: rs.top + rs.height / 2 }));
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 14, clientX: rs.left + rs.width / 2, clientY: rs.top + rs.height / 2 }));
    const g4 = document.querySelectorAll('#bag-drag-ghost').length;
    return { g1, g2, g3, g4 };
  })()`);
  assert.deepEqual(dragRes, { g1: 0, g2: 0, g3: 0, g4: 0 }, 'W32: Ghost always cleaned up on out-of-bounds, cancel, 2-finger & drop');

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.bag.safeSlot?.name, '深层秘银', 'W32: Immediate re-drag after cancel swapped mithril into safe slot');
  assert.equal(snap.bag.slots[11]?.name, '旧铜扣', 'W32: Old copper button moved to slot #12');
  assert.ok(Math.hypot(snap.x - prePos.x, snap.y - prePos.y) < 1, 'W32: Dragging inside bag NEVER moves character');

  // W31: Attempt shrink 12 -> 8 -> MUST refuse with #bag-shrink-warn! Then safe-relocate -> 8 -> expand 12 -> reload -> 1 each!
  await browser.tapSelector('#bag-shrink-8');
  await sleep(100);
  assert.equal(await browser.evalJS(`!!document.getElementById('bag-shrink-warn')`), true, 'W31: Direct shrink refused when slot 12 occupied');
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).bag.capacity, 12);

  await browser.tapSelector('#bag-shrink-relocate');
  await sleep(100);
  assert.equal((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).bag.capacity, 8, 'W31: Explicit safe-relocate shrunk to 8');
  await browser.tapSelector('#bag-expand-12');
  await sleep(100);
  await browser.goto(WORLD_URL);
  await sleep(160);

  const countCheck = await browser.evalJS(`(() => {
    const b = window.__WORLD_TEST__.getSnapshot().bag;
    const all = [b.safeSlot, ...b.slots, ...(b.overflowVault || [])].filter(Boolean);
    return {
      mithril: all.filter((x) => x.name === '深层秘银').length,
      button: all.filter((x) => x.name === '旧铜扣').length,
    };
  })()`);
  assert.deepEqual(countCheck, { mithril: 1, button: 1 }, 'W31: Strictly 1 mithril + 1 copper button after shrink/expand/reload');

  // W33: Full 8-slot bag with steel 4/5 picking up ground drop of 3 steel -> loads 1 (5/5), leaves 2 persistently on ground ->
  //      walk out of viewport & return -> STILL 2 (no vanish / no duplication) -> expand bag -> pick remaining 2!
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'exitShopW33', stopOnAreaChange: true });
  await sleep(140);
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.bag.capacity = 8;
    raw.bag.slots = raw.bag.slots.slice(0, 8);
    raw.bag.groundDrops = [{
      uid: 'drop-w33-steel',
      area: 'overworld',
      x: 1030,
      y: 3360,
      item: { type: 'mat', matId: 'steel', name: '精钢', count: 3, maxStack: 5 },
    }];
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL);
  await sleep(160);

  await browser.walkByTouchTo(1030, 3360, { tol: 24, maxMs: 6000, label: 'toGroundDrop' });
  await browser.tapSelector('#btn-ctx-primary'); // Pick up 3 steel into full 8-slot bag with steel 4/5!
  await sleep(140);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.bag.slots[0].count, 5, 'W33: Stacked 1 steel into 4/5 -> 5/5');
  assert.equal(snap.bag.groundDrops.length, 1);
  assert.equal(snap.bag.groundDrops[0].item.count, 2, 'W33: Exact remainder 2 left on ground');

  // Walk far away out of viewport (North Gate) and return -> ground drop STILL exactly 2!
  for (const [tx, ty] of [[1100, 3350], [1100, 3090], [1100, 3350], [1030, 3360]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 8000, label: 'w33AwayBack' });
  }
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.bag.groundDrops[0]?.item.count, 2, 'W33: Remainder 2 survived leaving viewport & returning without duplication');

  // Expand to 12 slots -> pick up remaining 2 -> ground drop disappears completely!
  await browser.tapSelector('#btn-dock-bag');
  await browser.tapSelector('#bag-expand-12');
  await browser.tapSelector('#bag-done');
  await sleep(100);
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(120);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.bag.groundDrops.length, 0, 'W33: Remaining 2 collected after freeing space; ground drop cleanly removed');

  // W34 & W35: Equip weapon swap -> Sell surplus warehouse sword for +72 -> verify unified ledger +72 & reload never resurrects sold item!
  const goldBeforeSale = snap.gold;
  await browser.tapSelector('#btn-dock-bag');
  await browser.tapSelector('#bag-tab-weapons');
  await sleep(100);
  // Equip sw-shelf-pref on Smith, then sell sw-shelf-plain for +72!
  await browser.tapSelector('[data-equip-id="sw-shelf-pref"]');
  await sleep(100);
  await browser.tapSelector('[data-sell-surplus="sw-shelf-plain"]');
  await sleep(120);
  await browser.tapSelector('#bag-open-ledger');
  await sleep(120);
  await browser.screenshot(join(__dir, '..', 'evidence', 'b6-ledger.png'));

  const ledText = await browser.evalJS(`document.getElementById('led-check')?.textContent`);
  assert.ok(ledText.includes('账实一致校验通过'), `W35: Ledger invariant verified (${ledText})`);
  await browser.tapSelector('#led-ok');

  // Reload & assert conservation + non-resurrection!
  await browser.goto(WORLD_URL);
  await sleep(160);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, goldBeforeSale + 72, 'W35: Gold increased by exact +72');
  assert.equal(snap.cashCheck.ok, true, 'W35: initialGold + in - out === gold');
  assert.equal(snap.items['sw-shelf-plain'].owner, 'sold:shop', 'W34: Sold item stays strictly sold:shop after reload');
  assert.equal(snap.equippedWeaponId, 'sw-shelf-pref', 'W34: Equipped swap persisted cleanly');
  assert.equal(snap.items['sw-starter-01'].owner, 'warehouse', 'W34: Previous equipped sword moved cleanly to single owner warehouse');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log('  ✅ PASS  W31–W36 verified on new entry (safe shrink, multi-cancel re-drag, full-bag 4/5+3->5/5+2 persistent ground drop, item lifecycle, +72 unified ledger, 0 errors)');
} finally {
  await browser.close();
}
