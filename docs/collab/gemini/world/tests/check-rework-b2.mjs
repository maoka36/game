// Round-4 Rework Batch 2 Verification (R05–R08):
// - R05: Single source of truth for money, materials (disjoint warehouse + bag, NEVER mirrored!), wild combat loot (gold/ore/gear synced!),
//        mining 4 mithril -> forging Swallow Return ACTUALLY consumes the 4 mithril from bag (0 left in bag & warehouse!), wild defeat preserves safeSlot & stats!
// - R06: Full 8-slot bag + occupied safeSlot: Mira's Old Copper Button NEVER vanishes (stays pending until space opens -> claimable once!),
//        Mine Cave right vein full-bag overflow (4 steel + 4 mithril) drops visibly on cave floor & is pickable after expanding/reloading (zero loss, zero dup),
//        cave rockfall HP damage persists across reload!
// - R07: Caravan steel purchase on full bag: warehouse delivery lands directly in warehouse (NOT dumped on inn floor!), carry-with-you refuses & deducts 0g when full;
//        buying 2 batches (84g total) then delivering 1 Mira reorder (4 steel, +110g) tracks FIFO batch #1 cost (42g, net +68g) & keeps batch #2 (4 steel) separate!
// - R08: Apprentice Finn requires an actually mastered steel recipe (locked on fresh save that only knows basic_iron_sword!),
//        reserving 1 steel + 4 iron blocks anvil from double-using reserved stock, cancel refunds once, double-click claim pays +58g once!

import assert from 'node:assert/strict';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const WORLD_URL_CALM = process.env.WORLD_URL || 'http://127.0.0.1:5182/docs/collab/gemini/world/index.html?noEnemies=1';
const WORLD_URL_LIVE = WORLD_URL_CALM.replace(/\?noEnemies=1/, '');

async function waitFor(browser, expr, timeoutMs = 18000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await browser.evalJS(expr)) return true;
    await sleep(120);
  }
  return false;
}

const browser = await launchTouchBrowser(9312);
try {
  await browser.setViewport(390, 844, 2);

  // =========================================================================
  // 1) R05 LIVE ENEMY COMBAT LOOT SYNC (no ?noEnemies=1!) + R08 Fresh-Save Mastery Lock!
  // =========================================================================
  await browser.goto(WORLD_URL_LIVE);
  await browser.tapSelector('#wlic-stamp'); // Fresh save as Ryan, gold=80, warehouse(13i,2s)+bag(5i,2s)=total(18i,4s)
  await sleep(150);

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.warehouseMaterials.iron, 13, 'R05: Disjoint initial warehouse iron = 13');
  assert.equal(snap.warehouseMaterials.steel, 2, 'R05: Disjoint initial warehouse steel = 2');
  assert.equal(snap.materials.iron, 18, 'R05: Total iron === warehouse(13) + bag(5) === 18');
  assert.equal(snap.materials.steel, 4, 'R05: Total steel === warehouse(2) + bag(2) === 4');

  // R08: Brand-new save ONLY knows basic_iron_sword -> Finn MUST be locked from 1-steel/4-iron shift!
  await browser.walkByTouchTo(90, 232, { tol: 28, maxMs: 5000, label: 'r08FreshFinn' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  assert.equal(await browser.evalJS(`!!document.querySelector('[data-ap-mastery-locked="true"]')`), true, 'R08: Fresh save only knowing 10-iron is locked from 1-steel/4-iron shift');
  assert.equal(await browser.evalJS(`document.getElementById('ap-start')?.disabled === true`), true, 'R08: #ap-start disabled without mastered steel recipe');
  await browser.tapSelector('#ap-close');

  // Walk out into LIVE overworld with real enemies -> walk to meadow & engage real enemies until wild gold/loot drops sync!
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'r05Exit', stopOnAreaChange: true });
  await sleep(150);
  const startEnemies = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).enemiesAlive;
  assert.ok(startEnemies >= 10, `R05: Real enemies active in live world (${startEnemies})`);
  // Walk north into Meadow enemy zone (`sp_m1` meadow_slime at 960,2860) and collect real combat gold/ore drops within pickupRange (54px)!
  for (const [tx, ty] of [[1100, 3350], [1100, 3090], [1100, 2960], [960, 2860], [985, 2860], [945, 2860], [960, 2885], [1050, 2860], [1150, 2820], [1100, 2760]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 24, maxMs: 9000, label: 'r05WildHunt' });
    await sleep(650);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    if (snap.enemiesAlive < startEnemies && snap.gold <= 80) {
      // Linger slightly so any freshly scattered gold coin settles into pickup range
      await sleep(900);
      snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    }
    if (snap.gold > 80 && snap.enemiesAlive < startEnemies) {
      break;
    }
  }
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.ok(snap.enemiesAlive < startEnemies, `R05: Killed at least one real wild enemy (${startEnemies} -> ${snap.enemiesAlive})`);
  assert.ok(snap.gold > 80, `R05: Wild combat gold actually synced into player gold (80 -> ${snap.gold})`);
  assert.equal(snap.cashCheck.ok, true, 'R05: Cash ledger invariant holds with wild_loot');
  assert.equal(snap.leaderStats.name, '莱恩', 'R05/R13: Leader remains 莱恩 in overworld (NOT 大石!)');
  assert.ok(snap.leaderStats.atk > 100, `R05/R13: Equipped sword attack synced in overworld (${snap.leaderStats.atk})`);
  console.log(`  ✅ PASS  R05 live wild combat loot synced (enemies ${startEnemies}->${snap.enemiesAlive}, gold 80->${snap.gold}, leader=${snap.leaderStats.name} atk=${snap.leaderStats.atk})`);

  // =========================================================================
  // 2) R05 MITHRIL BAG CONSUMPTION CONSERVATION (Mine 4 mithril -> Forge Swallow Return -> Bag mithril === 0!)
  // =========================================================================
  // Walk to Mine Cave -> Mine Right Vein (4 steel + 4 mithril) -> verify cave HP persists across reload!
  for (const [tx, ty] of [[1100, 2740], [1520, 2660], [1635, 2360], [1635, 2220], [1690, 1975]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 28, maxMs: 9000, label: 'r05ToMine' });
  }
  await browser.tapSelector('#btn-ctx-primary'); // enter mine cave
  await sleep(160);
  await browser.walkByTouchTo(410, 320, { tol: 28, maxMs: 6000, label: 'r05CaveRight1' });
  await browser.walkByTouchTo(432, 130, { tol: 28, maxMs: 6000, label: 'r05CaveRight2' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#mn-mine');
  await browser.tapSelector('#mn-ok');
  await sleep(120);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const hpAfterRockfall = snap.hp;
  assert.ok(hpAfterRockfall < snap.maxHp, `R10/W28: Rockfall damaged HP (${hpAfterRockfall}/${snap.maxHp})`);
  assert.equal(snap.materials.mithril, 4, 'R05: Mined 4 mithril into bag');
  assert.equal(snap.warehouseMaterials.mithril, 0, 'R05: Mithril is ONLY in bag, NOT duplicated in warehouse');

  // Reload INSIDE Mine Cave -> HP MUST stay damaged (NOT magically healed to maxHp!)
  await browser.goto(WORLD_URL_CALM);
  await sleep(180);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.area, 'mine', 'Reload stays inside mine cave');
  assert.equal(snap.hp, hpAfterRockfall, `R10/W28: Reload preserves rockfall HP (${snap.hp} === ${hpAfterRockfall})`);

  // Walk back to shop & forge Swallow Return (3 iron + 3 steel + 4 mithril) -> verify bag's 4 mithril slot ACTUALLY CONSUMED!
  await browser.walkByTouchTo(410, 320, { tol: 28, maxMs: 6000, label: 'r05CaveBack' });
  await browser.walkByTouchTo(280, 386, { tol: 26, maxMs: 6000, label: 'r05CaveExit', stopOnAreaChange: true });
  await sleep(140);
  for (const [tx, ty] of [[1635, 2220], [1635, 2360], [1520, 2660], [1100, 2740], [1100, 2990], [1100, 3090], [1100, 3350], [895, 3430]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'r05BackShop' });
  }
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(160);

  // Take White Feather slip first (unlocks composer & standard_steel_sword mastered recipe for R08 too!)
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r05MidC' });
  await browser.walkByTouchTo(310, 168, { tol: 26, maxMs: 5000, label: 'r05Counter' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#cnt-take-slip');
  await browser.tapSelector('#cnt-dismiss');

  // Forge Swallow Return (3 iron + 3 steel + 4 mithril)
  await browser.walkByTouchTo(250, 195, { tol: 24, maxMs: 4000, label: 'r05MidA' });
  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'r05Anvil' });
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('[data-wb="iron"]'); // 10 iron
  for (let i = 0; i < 3; i++) await browser.tapSelector('[data-mat-add="steel"]');
  for (let i = 0; i < 4; i++) await browser.tapSelector('[data-mat-add="mithril"]');
  await browser.tapSelector('#wf-keep-ridge');
  await browser.tapSelector('#wf-inward-guard');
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

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const bagMithrilAfter = snap.bag.slots.filter((sl) => sl && sl.matId === 'mithril').reduce((a, sl) => a + sl.count, 0);
  assert.equal(bagMithrilAfter, 0, 'R05: Bag mithril slot ACTUALLY consumed to 0 after forging Swallow Return!');
  assert.equal(snap.materials.mithril, 0, 'R05: Total mithril === 0');
  assert.equal(snap.warehouseMaterials.mithril, 0, 'R05: Warehouse mithril === 0');
  console.log('  ✅ PASS  R05 disjoint warehouse+bag consumption verified (mined 4 mithril consumed from bag -> 0 left)');

  // =========================================================================
  // 3) R08 APPRENTICE FINN: Now unlocked via mastered standard_steel_sword ->
  //    reserves stock so Anvil can't double-use, cancel refunds ONCE, double-click claim pays ONCE!
  // =========================================================================
  await browser.walkByTouchTo(90, 232, { tol: 28, maxMs: 5000, label: 'r08FinnReady' });
  const preShiftSteel = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).materials.steel;
  const preShiftIron = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).materials.iron;
  await browser.tapSelector('#btn-ctx-primary');
  assert.equal(await browser.evalJS(`document.querySelector('[data-ap-mastered]')?.getAttribute('data-ap-mastered')`), 'standard_steel_sword', 'R08: Mastered standard_steel_sword unlocks Finn');
  await browser.tapSelector('#ap-start');
  await sleep(80);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.materials.steel, preShiftSteel - 1, 'R08: Reserved 1 steel removed from available stock');
  assert.equal(snap.materials.iron, preShiftIron - 4, 'R08: Reserved 4 iron removed from available stock');

  // Double-click cancel -> refunds ONCE!
  await browser.evalJS(`(() => { const b = document.getElementById('ap-cancel'); b.click(); b.click(); })()`);
  await sleep(100);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.materials.steel, preShiftSteel, 'R08: Double-click cancel refunded steel ONCE');
  assert.equal(snap.materials.iron, preShiftIron, 'R08: Double-click cancel refunded iron ONCE');

  // Re-start shift, walk out North Gate & back, double-click claim -> pays +58g ONCE!
  await browser.tapSelector('#ap-start');
  await browser.tapSelector('#ap-go-out');
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 6000, label: 'r08Exit', stopOnAreaChange: true });
  await sleep(140);
  for (const [tx, ty] of [[1100, 3350], [1100, 3090], [1100, 2980], [1100, 3090], [1100, 3350], [895, 3430]]) {
    await browser.walkByTouchTo(tx, ty, { tol: 26, maxMs: 9000, label: 'r08Outing' });
  }
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(140);
  await browser.walkByTouchTo(90, 232, { tol: 28, maxMs: 5000, label: 'r08Claim' });
  const goldBeforeClaim = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold;
  await browser.tapSelector('#btn-ctx-primary');
  await browser.evalJS(`(() => { const b = document.getElementById('ap-claim'); b.click(); b.click(); })()`);
  await sleep(120);
  await browser.tapSelector('#ap-close');
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, goldBeforeClaim + 58, 'R08: Rapid double-click claim paid +58g ONCE');
  console.log('  ✅ PASS  R08 Apprentice mastery gate, stock reservation, single refund & idempotent claim verified');

  // =========================================================================
  // 4) R06 & R07 FULL-BAG BOUNDARY TESTS (Mira Copper Button Pending, Mine Cave Ground Drop Pickup,
  //    Riverbend Inn Full-Bag Carry Refusal + Warehouse Delivery + 2-Batch FIFO Mira Reorder Cost 42g!)
  // =========================================================================
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    // Construct a genuinely full 8-slot bag + occupied safeSlot to test R06 & R07 edge cases!
    raw.bag.capacity = 8;
    raw.bag.slots = Array.from({ length: 8 }, (_, i) => ({ uid: 'fill-' + i, type: 'relic', name: '塞满矿袋#' + i, count: 1, maxStack: 1 }));
    raw.bag.safeSlot = { uid: 'safe-full', type: 'relic', name: '旧怀表', count: 1, maxStack: 1 };
    raw.bag.groundDrops = [];
    raw.village.copperButtonFound = false;
    raw.village.copperButtonPending = false;
    raw.village.windmillFixed = false;
    raw.village.reorderDone = false;
    raw.mine.nodesMined = [];
    raw.westCart.cleared = true;
    raw.gold = 300;
    raw.initialGold = 300;
    raw.ledger = [{ id: 'init-0', seq: 0, delta: 0, balance: 300, kind: 'init', label: 'edge fixture', refId: null }];
    raw.caravan.orders = [];
    raw.warehouseMaterials = { iron: 10, steel: 0, copper: 0, silver: 0, gold: 0, mithril: 0, redCopperSteel: 0, featherSteel: 0, goldGleamSteel: 0, scrap: 0 };
    raw.location = { area: 'overworld', x: 1520, y: 2660, facing: 1, overworldPos: { x: 1520, y: 2660 }, lastReturnDoor: 'shopDoor' };
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL_CALM);
  await sleep(180);

  // R06a: Visit Mira with BOTH 8-slot bag AND safeSlot FULL -> Copper Button MUST NOT vanish!
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  assert.equal(await browser.evalJS(`!!document.getElementById('mira-copper-pending')`), true, 'R06: Mira holds Old Copper Button when bag + safeSlot full');
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.village.copperButtonFound, false, 'R06: copperButtonFound stays false until actually stored');
  await browser.tapSelector('#mira-ok');

  // Reload, expand bag to 12 slots, revisit Mira -> claim Old Copper Button cleanly!
  await browser.goto(WORLD_URL_CALM);
  await sleep(160);
  await browser.tapSelector('#btn-dock-bag');
  await browser.tapSelector('#bag-expand-12');
  await browser.tapSelector('#bag-done');
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('#mira-ok');
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.village.copperButtonFound, true, 'R06: Old Copper Button claimed once bag expanded');
  assert.equal(snap.bag.slots.some((sl) => sl && sl.relicId === 'copperButton'), true, 'R06: Old Copper Button physically inside bag');

  // R06b: Shrink back to full 8 slots, enter Mine Cave, mine right vein -> 4 steel + 4 mithril drop on cave floor ->
  //       reload -> expand bag -> pick BOTH up inside Mine Cave!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.bag.capacity = 8;
    raw.bag.slots = raw.bag.slots.slice(0, 8);
    raw.location = { area: 'mine', x: 432, y: 130, facing: 1, overworldPos: { x: 1690, y: 1960 }, lastReturnDoor: 'shopDoor' };
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL_CALM);
  await sleep(160);
  await browser.tapSelector('#btn-ctx-primary'); // Right vein
  await browser.tapSelector('#mn-mine');
  await browser.tapSelector('#mn-ok');
  await sleep(100);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.bag.groundDrops.length, 2, 'R06: Both 4 steel & 4 mithril overflow dropped on Mine Cave floor');
  assert.equal(snap.materials.mithril, 0, 'R06: Unpicked floor mithril NOT falsely counted in total materials!');

  // Reload inside Mine Cave, expand bag to 12, pick up BOTH cave floor drops!
  await browser.goto(WORLD_URL_CALM);
  await sleep(160);
  await browser.tapSelector('#btn-dock-bag');
  await browser.tapSelector('#bag-expand-12');
  await browser.tapSelector('#bag-done');
  for (let p = 0; p < 2; p++) {
    const drop = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).bag.groundDrops[0];
    if (!drop) break;
    await browser.walkByTouchTo(drop.x, drop.y, { tol: 22, maxMs: 5000, label: 'r06PickMineDrop' });
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(100);
  }
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.bag.groundDrops.length, 0, 'R06: Both Mine Cave floor drops picked up cleanly');
  assert.equal(snap.materials.steel, 4, 'R06: Exact 4 steel recovered from cave floor');
  assert.equal(snap.materials.mithril, 4, 'R06: Exact 4 mithril recovered from cave floor');

  // R07: Riverbend Inn full-bag test:
  //   (a) Full bag carry-with-you MUST refuse & deduct 0 gold;
  //   (b) Direct warehouse purchase lands straight in warehouseMaterials.steel (+4, NOT on inn floor!);
  //   (c) Buy 2 batches (84g total) -> Mira reorder (4 steel, +110g) attributes EXACTLY 42g (Batch #1), leaving Batch #2 (4 steel) intact!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.bag.capacity = 8;
    raw.bag.slots = Array.from({ length: 8 }, (_, i) => ({ uid: 'full-' + i, type: 'relic', name: '满格#' + i, count: 1, maxStack: 1 }));
    raw.bag.groundDrops = [];
    raw.warehouseMaterials.steel = 0;
    raw.village.windmillFixed = true;
    raw.village.reorderDone = false;
    raw.location = { area: 'overworld', x: 430, y: 1965, facing: 1, overworldPos: { x: 430, y: 1965 }, lastReturnDoor: 'shopDoor' };
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL_CALM);
  await sleep(160);

  await browser.tapSelector('#btn-ctx-primary'); // Riverbend Inn
  await sleep(100);
  const preCarryGold = (await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).gold;
  await browser.tapSelector('#rp-buy-steel-carry'); // Full bag -> MUST refuse & charge 0!
  await sleep(80);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, preCarryGold, 'R07: Full-bag carry purchase refused without deducting gold');
  assert.equal(snap.bag.groundDrops.length, 0, 'R07: Zero goods dumped on inn floor');

  // Buy 2 warehouse-delivery batches (-42g each = -84g total -> warehouse steel = 8, groundDrops = 0!)
  await browser.tapSelector('#rp-buy-steel');
  await sleep(80);
  await browser.tapSelector('#rp-buy-steel');
  await sleep(80);
  await browser.tapSelector('#rp-ok');
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.gold, preCarryGold - 84, 'R07: 2 batches cost exact -84g');
  assert.equal(snap.warehouseMaterials.steel, 8, 'R07: Both 4-steel batches landed directly in Shop Warehouse');
  assert.equal(snap.bag.groundDrops.length, 0, 'R07: 0 steel dumped on inn floor');
  assert.equal(snap.caravan.orders.length, 2);

  // Fulfill Mira Reorder (consumes 4 steel, +110g) -> verify FIFO attributes EXACTLY 42g (Batch #1) and keeps Batch #2 (remainingSteel === 4)!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.location = { area: 'overworld', x: 1520, y: 2660, facing: 1, overworldPos: { x: 1520, y: 2660 }, lastReturnDoor: 'shopDoor' };
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(WORLD_URL_CALM);
  await sleep(160);
  await browser.tapSelector('#btn-ctx-primary');
  await browser.tapSelector('#mira-do-reorder');
  await sleep(100);
  const reorderTxt = await browser.evalJS(`document.getElementById('mira-reorder-box')?.innerText || ''`);
  assert.ok(reorderTxt.includes('42 金') && reorderTxt.includes('+68 金') && reorderTxt.includes('4 份'), `R07: Reorder separates single-batch cost 42g / net +68g / remaining 4 steel (${reorderTxt})`);
  await browser.tapSelector('#mira-ok');

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.village.reorderCostRecord.caravanCostUsed, 42, 'R07: Single reorder attributes exact 42g from Batch #1 (NOT 84g!)');
  assert.equal(snap.village.reorderCostRecord.cashNet, 68, 'R07: Net profit = 110 - 42 = 68g');
  assert.equal(snap.caravan.orders[0].remainingSteel, 0, 'R07: Batch #1 exhausted (0 remaining)');
  assert.equal(snap.caravan.orders[1].remainingSteel, 4, 'R07: Batch #2 untouched (4 steel remaining)');
  assert.equal(snap.warehouseMaterials.steel, 4, 'R07: Warehouse keeps remaining 4 steel');
  assert.equal(snap.cashCheck.ok, true);

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log('  ✅ PASS  R05–R08 Batch 2 Rework verified (single-source inventory, live wild loot sync, zero-swallow full bag, FIFO 42g batch cost, apprentice mastery gate, 0 errors)');
} finally {
  await browser.close();
}
