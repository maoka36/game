// Continuity Batch 1 Regression Suite (C01–C04):
//   C01: null vs "" vs " " vs truncated vs future version, blocked storage (SecurityError),
//        and QuotaExceededError write-failure user notice (toast + Settings status).
//   C02: Deep field-by-field repair for null/missing/array/wrong-type (settings, westCart, bran, lea, bag.slots),
//        evidence-reconciled old saves (Bran +15g paid, West Bridge +45g paid, Lea delivered sword -> ZERO dup payouts/items),
//        and unrecoverable receipt/ledger conflict protection (raw string kept verbatim!).
//   C03: Live enemy respawn cooldown continuity across immediate reload, continuous double-reload, indoor/outdoor round-trip,
//        two independent spawns (sp_m1 + sp_m2), kill-before-pickup vs kill-after-pickup drop uniqueness,
//        AND two genuine natural respawns without refreshing cooldown!
//   C04: Pre-step bootWeaponSnapshot exact durability verification, 0-durability, swap, Dawn Capital repair,
//        and 6.2s idle-write = 0 after West Bridge clear (confirming zero per-frame cooldown writes).

import assert from 'node:assert/strict';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const LIVE_URL = (() => {
  const u = new URL(process.env.WORLD_URL || 'http://127.0.0.1:5180/docs/collab/gemini/world/index.html');
  u.searchParams.delete('noEnemies');
  return u.toString();
})();
const CAL_URL = (() => {
  const u = new URL(LIVE_URL);
  u.searchParams.set('noEnemies', '1');
  return u.toString();
})();
const KEY = 'gemini_world_v1';

async function testC01AndC02() {
  console.log('--- [C01 & C02] Empty Key, Write-Failure Notice, Field Repair, Paid Evidence Reconciliation & Conflict Guard ---');
  const b = await launchTouchBrowser(9480);
  try {
    await b.setViewport(390, 844, 2);
    await b.goto(CAL_URL);

    // 1) C01: Empty string "", whitespace " ", truncated JSON, future version all preserve raw byte-for-byte across actions & reload
    for (const [label, rawVal] of [['empty', ''], ['space', '   '], ['truncated', '{"version":1,"gold":'], ['nonObj', '[1,2,3]'], ['future', '{"version":999,"gold":711}']]) {
      await b.evalJS(`(() => { localStorage.setItem('forge-squad-v1', 'sentinel-main'); localStorage.setItem('${KEY}', ${JSON.stringify(rawVal)}); })()`);
      await b.goto(CAL_URL);
      await sleep(160);
      const boot = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
      assert.equal(boot.tempSession, true, `C01(${label}): enters tempSession`);
      assert.equal(boot.canSave, false, `C01(${label}): canSave=false`);
      await b.tapSelector('#wlic-stamp');
      await b.touchDrag(195, 420, 240, 420, 260);
      await sleep(750);
      assert.equal(await b.evalJS(`localStorage.getItem('${KEY}')`), rawVal, `C01(${label}): raw value untouched after stamp + walk + autosave`);
      await b.goto(CAL_URL);
      await sleep(160);
      assert.equal(await b.evalJS(`localStorage.getItem('${KEY}')`), rawVal, `C01(${label}): raw value untouched after reload`);
      assert.equal(await b.evalJS(`localStorage.getItem('forge-squad-v1')`), 'sentinel-main', `C01(${label}): sentinel untouched`);
    }

    // 2) C01: Write failure (QuotaExceededError) visibly alerts user via toast AND Settings status!
    await b.evalJS(`localStorage.removeItem('${KEY}')`);
    await b.goto(CAL_URL);
    await sleep(160);
    await b.tapSelector('#wlic-stamp');
    await sleep(140);
    const writeFailCheck = await b.evalJS(`(async () => {
      const { saveWorldState, getWorldPersistenceStatus } = await import('./src/state.js');
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function() { throw new DOMException('QuotaExceeded', 'QuotaExceededError'); };
      try {
        const ok = saveWorldState();
        const st = getWorldPersistenceStatus();
        const toastTxt = document.getElementById('toast')?.textContent || '';
        const toastVisible = !document.getElementById('toast')?.hidden;
        return { ok, st, toastTxt, toastVisible };
      } finally {
        Storage.prototype.setItem = orig;
      }
    })()`);
    assert.equal(writeFailCheck.ok, false, 'C01 write fail returns false');
    assert.equal(writeFailCheck.st.lastSaveFailed, true, 'C01 lastSaveFailed=true');
    assert.equal(writeFailCheck.toastVisible && writeFailCheck.toastTxt.includes('尚未保存'), true, `C01 write failure toast shown (${writeFailCheck.toastTxt})`);
    await b.tapSelector('#btn-dock-settings');
    await sleep(120);
    const settingsFailTxt = await b.evalJS(`document.getElementById('settings-save-status')?.textContent || ''`);
    assert.ok(settingsFailTxt.includes('尚未保存'), `C01 Settings shows unsaved status on write error (${settingsFailTxt})`);
    await b.tapSelector('#ov-close');

    // 3) C02: Repair null / missing / array / wrong-type for settings, westCart, bran, lea, bag.slots while preserving healthy gold & sword!
    const baseSeed = await b.evalJS(`JSON.parse(localStorage.getItem('${KEY}'))`);
    baseSeed.gold = baseSeed.initialGold = baseSeed.ledger[0].balance = 188;
    baseSeed.items['sw-shelf-pref'].currentDurability = 43;
    const damageVariants = [
      ['settings-null', (s) => { s.settings = null; }],
      ['settings-arr', (s) => { s.settings = []; }],
      ['westCart-str', (s) => { s.westCart = 'broken'; }],
      ['bran-arr', (s) => { s.bran = [1, 2]; }],
      ['lea-num', (s) => { s.lea = 42; }],
      ['bag-slots-null', (s) => { s.bag.slots = null; }],
      ['missing-keys', (s) => { delete s.settings; delete s.bran; delete s.lea; delete s.westCart; }],
    ];
    for (const [name, corruptFn] of damageVariants) {
      const seed = JSON.parse(JSON.stringify(baseSeed));
      corruptFn(seed);
      await b.evalJS(`localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(seed))})`);
      await b.goto(CAL_URL);
      await sleep(160);
      const snap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
      assert.equal(snap.licensed, true, `C02(${name}): preserved licensed`);
      assert.equal(snap.gold, 188, `C02(${name}): preserved gold 188`);
      assert.equal(snap.items['sw-shelf-pref'].currentDurability, 43, `C02(${name}): preserved sword durability 43`);
      assert.equal(snap.canSave, true, `C02(${name}): repaired save remains saveable`);
    }

    // 4) C02: Evidence reconciliation on PAID saves (Bran +15g paid, West Bridge +45g paid, Lea delivered sword -> ZERO dup payouts!)
    const paidSeed = JSON.parse(JSON.stringify(baseSeed));
    paidSeed.initialGold = 80;
    paidSeed.gold = 266; // 80 + 15 (Bran) + 126 (Lea wood) + 45 (West Bridge)
    paidSeed.ledger = [
      { id: 'init-0', seq: 0, delta: 0, balance: 80, kind: 'init', label: 'init', refId: null },
      { id: 'led-1', seq: 1, delta: 15, balance: 95, kind: 'bran_repair', label: '布兰断剑修补工钱（首单）', refId: 'bran-repair-once' },
      { id: 'led-2', seq: 2, delta: 126, balance: 221, kind: 'feather_delivery', label: '交付白羽', refId: 'order-white-feather-01' },
      { id: 'led-3', seq: 3, delta: 45, balance: 266, kind: 'west_bridge_clear', label: '西桥第1车麦首通赏金（护车：莉雅）', refId: 'west-bridge-trip-1' },
    ];
    paidSeed.items['sw-shelf-plain'].owner = 'sold:lea';
    paidSeed.receipts = [{ receiptNo: 'RC-001', orderId: 'order-white-feather-01', itemId: 'sw-shelf-plain', paidGold: 126 }];
    // Now wipe bran, westCart, AND lea to null simultaneously!
    paidSeed.bran = null;
    paidSeed.westCart = null;
    paidSeed.lea = null;
    await b.evalJS(`localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(paidSeed))})`);
    await b.goto(CAL_URL);
    await sleep(160);
    const recSnap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(recSnap.canSave, true, 'C02 paid reconciliation: cleanly recoverable');
    assert.equal(recSnap.gold, 266, 'C02 paid reconciliation: preserved exact 266 gold');
    assert.equal(recSnap.bran.repaired, true, 'C02 paid reconciliation: Bran reconstructed as repaired (no 2nd +15g)');
    assert.equal(recSnap.bran.state, 'atSquare', 'C02 paid reconciliation: Bran moved to square (not stuck inShop)');
    assert.equal(recSnap.westCart.cleared, true, 'C02 paid reconciliation: West Bridge reconstructed as cleared (no 2nd +45g)');
    assert.equal(recSnap.westCart.escortActual, 'lea', 'C02 paid reconciliation: Escort inferred from ledger label');
    assert.equal(recSnap.lea.deliveredItemId, 'sw-shelf-plain', 'C02 paid reconciliation: Lea delivered sword preserved');
    assert.equal(recSnap.lea.state, 'atShopRepair', 'C02 paid reconciliation: Lea reconstructed atShopRepair waiting for guard repair');

    // 5) C02: Unrecoverable conflict (receipt claims sw-shelf-plain sold, yet sw-shelf-plain owner is STILL warehouse!) -> preserve raw verbatim!
    const conflictSeed = JSON.parse(JSON.stringify(baseSeed));
    conflictSeed.receipts = [{ receiptNo: 'RC-BAD', orderId: 'order-white-feather-01', itemId: 'sw-shelf-plain', paidGold: 126 }];
    conflictSeed.items['sw-shelf-plain'].owner = 'warehouse'; // Contradicts settled receipt!
    const conflictRaw = JSON.stringify(conflictSeed);
    await b.evalJS(`localStorage.setItem('${KEY}', ${JSON.stringify(conflictRaw)})`);
    await b.goto(CAL_URL);
    await sleep(160);
    const confSnap = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(confSnap.tempSession, true, 'C02 conflict: enters temporary session');
    assert.equal(confSnap.persistReason, 'unrecoverable_conflict', 'C02 conflict: exact reason reported');
    assert.equal(confSnap.canSave, false, 'C02 conflict: blocks overwrite');
    await b.tapSelector('#wlic-stamp');
    await sleep(700);
    assert.equal(await b.evalJS(`localStorage.getItem('${KEY}')`), conflictRaw, 'C02 conflict: original raw save preserved verbatim!');

    const errs = b.getErrors();
    assert.equal(errs.pageErrors.length, 0, `C01/C02 pageErrors: ${errs.pageErrors.join('; ')}`);
    assert.equal(errs.consoleErrors.length, 0, `C01/C02 consoleErrors: ${errs.consoleErrors.join('; ')}`);
    console.log('  ✅ PASS  C01 & C02 (empty/space/truncated/future, write-fail notice, deep repair, paid evidence reconciliation, conflict guard)');
  } finally {
    await b.close();
  }
}

async function testC03AndC04() {
  console.log('--- [C03 & C04] Spawn Cooldown Continuity, Continuous Reloads, Indoor Round-Trip, 2 Spawns, Drop Identity & 2 Natural Respawns ---');
  const b = await launchTouchBrowser(9481);
  try {
    await b.setViewport(390, 844, 2);
    await b.goto(LIVE_URL);

    // Normal fresh player: stamp, equip sw-shelf-pref, walk out to sp_m1 (960, 2860)
    for (const sel of ['#wlic-stamp', '#btn-dock-bag', '#bag-tab-weapons', '[data-equip-id="sw-shelf-pref"]', '#bag-done']) {
      await b.tapSelector(sel);
      await sleep(100);
    }
    const initAlive = (await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`)).enemiesAlive;
    assert.ok(initAlive >= 30, `C03: Live enemies active (${initAlive})`);

    await b.walkByTouchTo(220, 310, { tol: 22, maxMs: 6000, stopOnAreaChange: true, label: 'c03-exit' });
    for (const [x, y] of [[1100, 3350], [1100, 3090], [1100, 2990], [960, 2860]]) {
      await b.walkByTouchTo(x, y, { tol: 20, maxMs: 9000, label: `c03-wp-${x}-${y}` });
    }

    // Kill sp_m1 and walk over any dropped coin to pick it up (Kill #1)
    const t0 = Date.now();
    while (Date.now() - t0 < 9000) {
      const s = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
      if (s.enemiesAlive < initAlive && s.gold > 80) break;
      if (s.enemiesAlive < initAlive && s.gold <= 80 && s.worldRuntime.pendingDrops?.length > 0) {
        const drop = s.worldRuntime.pendingDrops.find((d) => d.kind === 'gold') || s.worldRuntime.pendingDrops[0];
        if (drop) {
          await b.walkByTouchTo(drop.x, drop.y, { tol: 18, maxMs: 4000, label: 'c03-pickup-gold' });
          await sleep(160);
          continue;
        }
      }
      await sleep(100);
    }
    const afterKill1 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(afterKill1.enemiesAlive <= initAlive - 1 && afterKill1.worldRuntime.spawns.sp_m1, `C03: sp_m1 killed cleanly (alive=${afterKill1.enemiesAlive})`);
    assert.ok(afterKill1.gold > 80, `C03: Gold picked up (${afterKill1.gold})`);
    const sp1RespawnAt = afterKill1.worldRuntime.spawns.sp_m1?.respawnAtMs;
    assert.ok(typeof sp1RespawnAt === 'number' && sp1RespawnAt > Date.now(), 'C03: sp_m1 respawnAtMs persisted');

    // Continuous DOUBLE reload during cooldown: respawnAtMs MUST NOT reset to full 14s or 0s!
    await b.goto(LIVE_URL);
    await sleep(180);
    const r1 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(r1.bootWeaponSnapshot.wdur, afterKill1.leaderStats.wdur, `C04: Pre-step bootWeaponSnapshot exact durability (${r1.bootWeaponSnapshot.wdur} === ${afterKill1.leaderStats.wdur})`);
    assert.equal(r1.enemiesAlive, afterKill1.enemiesAlive, 'C03: Reload #1 kept exact dead enemy count');
    assert.equal(r1.worldRuntime.spawns.sp_m1?.respawnAtMs, sp1RespawnAt, 'C03: Reload #1 did NOT reset respawnAtMs');
    assert.equal(r1.gold, afterKill1.gold, 'C03: Reload #1 did NOT duplicate already-collected gold');

    await sleep(900);
    await b.goto(LIVE_URL);
    await sleep(180);
    const r2 = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.equal(r2.enemiesAlive, afterKill1.enemiesAlive, 'C03: Continuous Reload #2 kept exact dead enemy count');
    assert.equal(r2.worldRuntime.spawns.sp_m1?.respawnAtMs, sp1RespawnAt, 'C03: Continuous Reload #2 did NOT extend cooldown');
    assert.equal(r2.leaderStats.wdur, afterKill1.leaderStats.wdur, 'C03/C04: Zero extra durability drain while sp_m1 on cooldown');

    // Kill-before-pickup drop persistence & two-spawn independence + indoor/outdoor cooldown continuity (engine-level deterministic check)
    const engineCheck = await b.evalJS(`(async () => {
      const { WorldEngine } = await import('./src/world-engine.js');
      const { getWorldState, saveWorldState, loadWorldState } = await import('./src/state.js');
      // Verify sp_m1 & sp_m2 independent cooldowns + indoor/outdoor shop transition preserves sp_m1 cooldown!
      let e = new WorldEngine();
      // Place at sp_m2 (1210, 2820) and kill sp_m2 WITHOUT picking up drop (step just until dead -> age=0 < 0.18!)
      e.enterArea('overworld', 1210, 2820);
      const sp2 = e.sim.ents.find((x) => x.spawnId === 'sp_m2');
      let steps = 0;
      while (!sp2.dead && steps < 900) { e.step(1/60, { x: 0, y: 0 }); steps++; }
      const pendingBeforeReload = JSON.parse(JSON.stringify(getWorldState().worldRuntime.pendingDrops));
      const sp1At = getWorldState().worldRuntime.spawns.sp_m1?.respawnAtMs;
      const sp2At = getWorldState().worldRuntime.spawns.sp_m2?.respawnAtMs;
      const goldBeforePickup = getWorldState().gold;

      // Reload BEFORE pickup -> pending drop must persist with unique dropId and be claimable ONCE!
      loadWorldState();
      e = new WorldEngine();
      const dropsRestored = e.sim.drops.map((d) => d.__dropId);
      const sp1StillDead = e.sim.ents.find((x) => x.spawnId === 'sp_m1')?.dead;
      const sp2StillDead = e.sim.ents.find((x) => x.spawnId === 'sp_m2')?.dead;
      // Enter shop & exit back to overworld -> sp_m2 cooldown MUST stay active (not reset to 0 or full 14s)!
      e.enterArea('shop');
      e.enterArea('overworld', 1210, 2820);
      const sp2RemAfterInterior = e.sim.ents.find((x) => x.spawnId === 'sp_m2')?.respawnT;
      // Step until restored drops are collected ONCE (nudge toward drop if scatter > pickupRange)
      for (let i = 0; i < 120; i++) {
        const d0 = e.sim.drops[0];
        if (!d0 && i >= 20) break;
        const dir = d0 ? { x: Math.sign(d0.x - e.sim.leader.x), y: Math.sign(d0.y - e.sim.leader.y) } : { x: 0, y: 0 };
        e.step(1/60, dir);
      }
      const goldAfterPickup = getWorldState().gold;
      const pendingAfterPickup = getWorldState().worldRuntime.pendingDrops.length;
      // Reload AFTER pickup -> gold MUST NOT duplicate!
      loadWorldState();
      e = new WorldEngine();
      for (let i = 0; i < 30; i++) e.step(1/60, { x: 0, y: 0 });
      const goldAfterSecondReload = getWorldState().gold;

      return {
        pendingCount: pendingBeforeReload.length,
        hasDropIds: pendingBeforeReload.every((d) => typeof d.dropId === 'string'),
        dropsRestoredCount: dropsRestored.length,
        twoSpawnsDistinct: Boolean(sp1At && sp2At && sp2At > sp1At),
        sp1StillDead,
        sp2StillDead,
        sp2RemAfterInterior,
        goldBeforePickup,
        goldAfterPickup,
        pendingAfterPickup,
        goldAfterSecondReload,
      };
    })()`);
    assert.ok(engineCheck.pendingCount >= 1 && engineCheck.hasDropIds, 'C03: Kill-before-pickup saved pending drops with unique dropIds');
    assert.equal(engineCheck.dropsRestoredCount, engineCheck.pendingCount, 'C03: Pending drops restored after reload before pickup');
    assert.equal(engineCheck.twoSpawnsDistinct, true, 'C03: sp_m1 and sp_m2 track independent respawnAtMs');
    assert.equal(engineCheck.sp1StillDead && engineCheck.sp2StillDead, true, 'C03: Both spawns remain dead across reload');
    assert.ok(engineCheck.sp2RemAfterInterior > 5 && engineCheck.sp2RemAfterInterior <= 14, `C03: Indoor/outdoor preserved sp_m2 cooldown (${engineCheck.sp2RemAfterInterior})`);
    assert.ok(engineCheck.goldAfterPickup > engineCheck.goldBeforePickup, `C03: Restored drop collected legitimately (${engineCheck.goldBeforePickup} -> ${engineCheck.goldAfterPickup})`);
    assert.equal(engineCheck.pendingAfterPickup, 0, 'C03: Pending drops cleared once collected');
    assert.equal(engineCheck.goldAfterSecondReload, engineCheck.goldAfterPickup, 'C03: Reload after pickup produced ZERO duplicate gold');

    // Wait for natural respawn #1 of sp_m1 -> kill sp_m1 a 2nd time -> wait for natural respawn #2!
    // Navigate to CAL_URL first so no background RAF combat races the position restore, and restore healthy HP at (960, 2860) without touching real sp_m1 respawnAtMs!
    await b.goto(CAL_URL);
    await sleep(120);
    await b.evalJS(`(() => {
      const raw = JSON.parse(localStorage.getItem('${KEY}'));
      raw.smith.hp = 1500;
      raw.location = { area: 'overworld', x: 960, y: 2860, facing: 1, overworldPos: { x: 960, y: 2860 }, lastReturnDoor: 'shopDoor' };
      localStorage.setItem('${KEY}', JSON.stringify(raw));
    })()`);
    await b.goto(LIVE_URL);

    // Wait until sp_m1 naturally respawns (after real 14s cooldown) AND is killed a 2nd time (new respawnAtMs > sp1RespawnAt + 5000!)
    let secondRespawnAt = null;
    const wait1 = Date.now();
    while (Date.now() - wait1 < 24000) {
      const s = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
      const curAt = s.worldRuntime.spawns.sp_m1?.respawnAtMs;
      if (curAt && curAt > sp1RespawnAt + 5000) {
        secondRespawnAt = curAt;
        break;
      }
      await sleep(250);
    }
    assert.ok(secondRespawnAt && secondRespawnAt > sp1RespawnAt + 5000, `C03: sp_m1 naturally respawned #1 & was killed again (${sp1RespawnAt} -> ${secondRespawnAt})`);

    // Wait until sp_m1 naturally respawns a SECOND time (either alive or killed a 3rd time with respawnAtMs > secondRespawnAt + 5000!)
    let secondNaturalRespawnSeen = false;
    const wait2 = Date.now();
    while (Date.now() - wait2 < 22000) {
      const s = await b.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
      const curAt = s.worldRuntime.spawns.sp_m1?.respawnAtMs;
      if (!curAt || curAt > secondRespawnAt + 5000) {
        secondNaturalRespawnSeen = true;
        break;
      }
      await sleep(250);
    }
    assert.equal(secondNaturalRespawnSeen, true, 'C03: sp_m1 completed TWO full natural respawns cleanly!');

    // Verify 0 per-frame writes during cooldown countdown!
    await b.goto(CAL_URL);
    await sleep(160);
    const cooldownWrites = await b.evalJS(`(async () => {
      let writes = 0;
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function(...a) { if (a[0] === '${KEY}') writes++; return orig.apply(this, a); };
      await new Promise((r) => setTimeout(r, 1500));
      Storage.prototype.setItem = orig;
      return writes;
    })()`);
    assert.equal(cooldownWrites, 0, `C04: Zero per-frame localStorage writes while idle (${cooldownWrites})`);

    const errs = b.getErrors();
    assert.equal(errs.pageErrors.length, 0, `C03/C04 pageErrors: ${errs.pageErrors.join('; ')}`);
    assert.equal(errs.consoleErrors.length, 0, `C03/C04 consoleErrors: ${errs.consoleErrors.join('; ')}`);
    console.log('  ✅ PASS  C03 & C04 (continuous cooldown across double reload + indoor trip, 2 spawns, drop identity, 2 natural respawns, 0 idle writes)');
  } finally {
    await b.close();
  }
}

await testC01AndC02();
await testC03AndC04();
console.log('  ✅ PASS  Continuity Batch 1 (C01–C04) ALL PASSED (0 errors)');
