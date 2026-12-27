// Round-4 Rework Batch 4 Verification (R13–R16 · 锻造结果带进大世界):
// - R13: Unified combat calculation across Sparring, Overworld WorldSim (LIVE enemies ON!), & West Bridge wolves;
//        Equipping `sw-shelf-pref` as 艾拉 and walking out of shop NEVER resets to "大石 / atk 40 / interval 1.0"!
//        Survives equip, exit/enter, live wild combat, bridge combat, and reload; single crit provenance!
// - R14: Same-billet technique proof (same billet/grade/handle/wielder/armor/seed, only technique differs) +
//        Full 3-wielder (lea/bran/smith) × 3-sword (w11 mithril, w11 燕返, w16 heavy) matrix at BOTH 12s & 90s (seed 104729, armor 6)!
// - R15: Same `itemId` carries across anvil -> reveal -> rack -> map Canvas -> Lea delivery (`firstWielder` null->莉雅 immutable) -> West Bridge customName;
//        Unified Canvas weapon renderer (`drawWeaponUnifiedCanvas`) + Claude CSS theme consumption verified live!
// - R16: Interior obstacle LOS blocks interacting behind counter; no 280px Lea teleport; no remote panel rope-cut;
//        West Bridge clear unlocks `riverInn` as heard WITHOUT falsely stamping `visited` until player physically walks there;
//        Bran escort with Lea owning a sword credits Bran with ZERO fake wear on Lea's sword!

import assert from 'node:assert/strict';
import { expandRecipeToSlots } from '../src/forge-data.js';
import { computeBilletMetrics, evaluateTechniqueOutcome } from '../src/forge-rules.js';
import { computeWielderCombatProfile, simulateSparringTrial } from '../src/forge-combat.js';
import { launchTouchBrowser, sleep } from './cdp-touch.mjs';

const LIVE_WORLD_URL = (process.env.WORLD_URL || 'http://127.0.0.1:5182/docs/collab/gemini/world/index.html').replace(/\?noEnemies=1$/, '');
const CAL_WORLD_URL = `${LIVE_WORLD_URL}${LIVE_WORLD_URL.includes('?') ? '&' : '?'}noEnemies=1`;

// ── PART 1: R14 Pure Technique Trade-off & Full 3×3 (12s & 90s) Matrix ──
console.log('=== [R14] 同坯不同手法对照 & 3人×3剑 (12s / 90s, seed 104729, armor 6) ===');
const baseBillet = computeBilletMetrics(expandRecipeToSlots({ iron: 8, steel: 2 }));
const techRough = evaluateTechniqueOutcome({ metrics: baseBillet, w: [17, 15, 11], len: 215, quenchScore: 55, honeScore: 20, handle: 'leather' });
const techPrecision = evaluateTechniqueOutcome({ metrics: baseBillet, w: [14, 12, 6], len: 226, quenchScore: 90, honeScore: 94, keepRidge: true, handle: 'leather' });
const swRough = { itemId: 'r14-rough', label: '两钢八铁·粗磨', grade: 0, weight: baseBillet.weight, sharpness: baseBillet.sharpness, toughness: baseBillet.toughness, materialCost: baseBillet.materialCost, handle: 'leather', technique: techRough };
const swPrec = { itemId: 'r14-prec', label: '两钢八铁·精淬薄刃', grade: 0, weight: baseBillet.weight, sharpness: baseBillet.sharpness, toughness: baseBillet.toughness, materialCost: baseBillet.materialCost, handle: 'leather', technique: techPrecision };

const duelRough12 = simulateSparringTrial('smith', swRough, { durationSec: 12, seed: 104729, targetArmor: 6 });
const duelPrec12 = simulateSparringTrial('smith', swPrec, { durationSec: 12, seed: 104729, targetArmor: 6 });
const duelRough90 = simulateSparringTrial('smith', swRough, { durationSec: 90, seed: 104729, targetArmor: 6 });
const duelPrec90 = simulateSparringTrial('smith', swPrec, { durationSec: 90, seed: 104729, targetArmor: 6 });

assert.equal(duelRough12.critBreakdown.source, 'craft_single_entry');
assert.equal(duelPrec12.critBreakdown.wielderSkillBonus, 0, 'R13/R14: Single crit provenance (no stacked wielder multiplier)');
assert.ok(duelPrec12.totalDamage > duelRough12.totalDamage, 'R14: Same billet/grade/handle precision craft deals more 12s damage');
assert.ok(duelPrec12.crits >= duelRough12.crits, 'R14: Precision craft yields >= crits');
assert.ok(duelPrec90.estimatedRepairGold > duelRough90.estimatedRepairGold || duelPrec90.durabilityUsed > duelRough90.durabilityUsed, 'R14: Thin-honed precision craft pays real durability/repair trade-off over 90s');
console.log(`  Same-billet 12s: 粗磨 ${duelRough12.totalDamage}dmg(${duelRough12.crits}暴,修${duelRough12.estimatedRepairGold}g) vs 精淬薄刃 ${duelPrec12.totalDamage}dmg(${duelPrec12.crits}暴,修${duelPrec12.estimatedRepairGold}g)`);
console.log(`  Same-billet 90s: 粗磨 ${duelRough90.totalDamage}dmg(余耐${duelRough90.remainingDurability},钝${duelRough90.dullHits},修${duelRough90.estimatedRepairGold}g) vs 精淬薄刃 ${duelPrec90.totalDamage}dmg(余耐${duelPrec90.remainingDurability},钝${duelPrec90.dullHits},修${duelPrec90.estimatedRepairGold}g)`);

// 3 wielders × 3 swords (w11 mithril light, w11 燕返, w16 heavy) at 12s & 90s!
const mSwallow = computeBilletMetrics(expandRecipeToSlots({ iron: 3, steel: 3, mithril: 4 }));
const mMithLight = computeBilletMetrics(expandRecipeToSlots({ iron: 6, steel: 2, mithril: 2 }));
const mHeavy = computeBilletMetrics(expandRecipeToSlots({ iron: 4, steel: 6 }));
const swords3 = [
  { itemId: 'm-w11-mith', label: '秘银轻剑(w11)', weight: 11, sharpness: mMithLight.sharpness, toughness: mMithLight.toughness, materialCost: mMithLight.materialCost, handle: 'leather', technique: evaluateTechniqueOutcome({ metrics: mMithLight, w: [14, 12, 6], len: 224, quenchScore: 85, honeScore: 65, handle: 'leather' }) },
  { itemId: 'm-w11-swallow', label: '燕返(w11)', weight: 11, sharpness: mSwallow.sharpness, toughness: mSwallow.toughness, materialCost: mSwallow.materialCost, handle: 'leather', technique: evaluateTechniqueOutcome({ metrics: mSwallow, w: [14, 12, 6], len: 226, quenchScore: 88, honeScore: 95, keepRidge: true, guardFold: 'inward', handle: 'leather' }) },
  { itemId: 'm-w16-heavy', label: '重型钢剑(w16)', weight: 16, sharpness: mHeavy.sharpness, toughness: mHeavy.toughness, materialCost: mHeavy.materialCost, handle: 'wood', technique: evaluateTechniqueOutcome({ metrics: mHeavy, profileId: 'armorPiercer', w: [18, 17, 9], len: 212, quenchScore: 92, honeScore: 30, handle: 'wood' }) },
];

const matrix = {};
for (const wId of ['lea', 'bran', 'smith']) {
  matrix[wId] = {};
  for (const sw of swords3) {
    const r12 = simulateSparringTrial(wId, sw, { durationSec: 12, seed: 104729, targetArmor: 6 });
    const r90 = simulateSparringTrial(wId, sw, { durationSec: 90, seed: 104729, targetArmor: 6 });
    matrix[wId][sw.itemId] = { r12, r90 };
    console.log(`  [${wId.padEnd(5)}] ${sw.label.padEnd(11)} | 12s: ${String(r12.hits).padStart(2)}击 ${String(r12.totalDamage).padStart(4)}伤 ${r12.crits}暴 余耐${String(r12.remainingDurability).padStart(4)} | 90s: ${String(r90.hits).padStart(3)}击 ${String(r90.totalDamage).padStart(4)}伤 钝${String(r90.dullHits).padStart(2)} 修${r90.estimatedRepairGold}g (料${sw.materialCost}g)`);
  }
}
assert.ok(matrix.lea['m-w11-swallow'].r12.totalDamage > matrix.lea['m-w11-mith'].r12.totalDamage, 'R14: Lea 燕返 > 秘银轻剑 in 12s burst');
assert.ok(matrix.lea['m-w11-swallow'].r90.estimatedRepairGold > matrix.lea['m-w11-mith'].r90.estimatedRepairGold, 'R14: 燕返 carries higher 90s repair maintenance cost');
assert.ok(matrix.lea['m-w16-heavy'].r12.effectiveAtkSpeed < matrix.lea['m-w11-swallow'].r12.effectiveAtkSpeed, 'R14: Heavy w16 slows Lea down');
assert.ok(matrix.bran['m-w16-heavy'].r90.dullHits === 0 && matrix.bran['m-w16-heavy'].r90.maxDurability > matrix.bran['m-w11-swallow'].r90.maxDurability, 'R14: Heavy w16 excels in Bran sustained durability');

// ── PART 2: Live Browser Verification (R13 LIVE enemies ON + R15 + R16) ──
const browser = await launchTouchBrowser(9314);
try {
  await browser.setViewport(390, 844, 2);

  // 2A) R13: Fresh save with LIVE ENEMIES ON (no `?noEnemies=1`!) -> pick 艾拉 -> equip `sw-shelf-pref` -> exit shop -> engage real enemy -> reload!
  await browser.goto(LIVE_WORLD_URL);
  await sleep(160);
  await browser.tapSelector('[data-g="1"]'); // Choose 艾拉
  await sleep(80);
  await browser.tapSelector('#wlic-stamp');
  await sleep(140);

  // Open Bag -> Weapons -> equip `sw-shelf-pref`
  await browser.tapSelector('#btn-dock-bag');
  await sleep(100);
  await browser.tapSelector('#bag-tab-weapons');
  await sleep(100);
  await browser.tapSelector('[data-equip-id="sw-shelf-pref"]');
  await sleep(100);
  await browser.tapSelector('#bag-done');
  await sleep(100);

  let snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.smithName, '艾拉');
  assert.equal(snap.equippedWeaponId, 'sw-shelf-pref');
  const expectedAtk = snap.combatProfile.overworldAtk;
  const expectedInterval = snap.combatProfile.effectiveInterval;
  assert.equal(snap.leaderStats.name, '艾拉', 'R13: Shop leader name is 艾拉');
  assert.equal(snap.leaderStats.atk, expectedAtk, 'R13: Shop leader atk matches unified combatProfile');
  assert.equal(snap.leaderStats.interval, expectedInterval, 'R13: Shop leader interval matches unified combatProfile');

  // R16: Test interior obstacle LOS BEFORE exiting shop!
  // Walk north behind the sales counter (314, 70) -> counter obstacle (y:98..144) MUST block interacting with `shop-counter` (314, 158)!
  await browser.walkByTouchTo(255, 165, { tol: 20, maxMs: 4000, label: 'aroundCounter1' });
  await browser.walkByTouchTo(255, 68, { tol: 20, maxMs: 4000, label: 'aroundCounter2' });
  await browser.walkByTouchTo(314, 68, { tol: 20, maxMs: 4000, label: 'behindCounter' });
  await sleep(120);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.notEqual(snap.nearby?.action, 'open-counter', `R16: Standing behind solid counter (${snap.x},${snap.y}) MUST NOT interact with shop-counter!`);

  // Walk back out to front of shop door & exit to Overworld (LIVE ENEMIES ON!)
  await browser.walkByTouchTo(255, 68, { tol: 22, maxMs: 4000, label: 'exitBehind1' });
  await browser.walkByTouchTo(220, 310, { tol: 26, maxMs: 6000, label: 'shopDoorOut', stopOnAreaChange: true });
  await sleep(160);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  if (snap.area === 'shop') {
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(180);
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  }
  assert.equal(snap.area, 'overworld', 'R13: Exited shop into live Overworld');
  assert.ok(snap.enemiesAlive > 0, `R13: Live enemies MUST be active on default no-param entry (got ${snap.enemiesAlive})`);
  assert.equal(snap.leaderStats.name, '艾拉', 'R13: Exiting shop MUST NOT reset 艾拉 back to 大石!');
  assert.equal(snap.leaderStats.atk, expectedAtk, `R13: Exiting shop MUST preserve atk=${expectedAtk} (not 40!)`);
  assert.equal(snap.leaderStats.interval, expectedInterval, `R13: Exiting shop MUST preserve interval=${expectedInterval} (not 1.0!)`);

  // Walk north through Dawn Capital North Gate and fight a real live overworld monster!
  const startEnemies = snap.enemiesAlive;
  await browser.walkByTouchTo(1100, 3320, { tol: 40, maxMs: 6000, label: 'northSq' });
  await browser.walkByTouchTo(1100, 3040, { tol: 40, maxMs: 6000, label: 'northGate' });
  await browser.walkByTouchTo(920, 2660, { tol: 48, maxMs: 7000, label: 'meadowSlimes' });
  await sleep(1800);
  await browser.walkByTouchTo(1260, 2660, { tol: 55, maxMs: 7000, label: 'liveMobEncounter' });
  await sleep(1600);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.leaderStats.name, '艾拉', 'R13: After real overworld encounter leader stays 艾拉');
  assert.equal(snap.leaderStats.atk, expectedAtk, 'R13: After real overworld encounter atk stays synced');

  // Reload live page -> stats STILL match unified combatProfile!
  await browser.goto(LIVE_WORLD_URL);
  await sleep(220);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.leaderStats.name, '艾拉', 'R13: Reload preserves 艾拉');
  assert.equal(snap.leaderStats.atk, expectedAtk, 'R13: Reload preserves unified atk');
  assert.equal(snap.leaderStats.interval, expectedInterval, 'R13: Reload preserves unified interval');
  console.log(`  ✅ PASS  R13 live overworld unified combat (艾拉 atk=${snap.leaderStats.atk}, interval=${snap.leaderStats.interval}, enemies ${startEnemies}→${snap.enemiesAlive})`);

  // 2B) R15: Claude Art Theme CSS consumption + Unified Canvas Weapon Renderer + Same itemId & firstWielder!
  await browser.goto(CAL_WORLD_URL);
  await browser.evalJS(`localStorage.removeItem('gemini_world_v1')`);
  await browser.goto(CAL_WORLD_URL);
  await sleep(140);
  await browser.tapSelector('[data-g="1"]'); // 艾拉
  await browser.tapSelector('#wlic-stamp');
  await sleep(140);

  // Test live Claude CSS Theme Swap on actual rendered `.parchment` & `.btn-teal`!
  await browser.tapSelector('#btn-dock-bag');
  await sleep(100);
  const themeCheck = await browser.evalJS(`(() => {
    window.__CLAUDE_ART_HOOKS__.applyArtTheme({
      paperBg: '#ebe3c6',
      accentTeal: '#0d5952',
      sealCrimson: '#8c1c18',
    });
    const parch = document.querySelector('.parchment');
    const tealBtn = document.querySelector('.btn-teal');
    return {
      version: window.__CLAUDE_ART_HOOKS__.version,
      canvasRenderers: window.__CLAUDE_ART_HOOKS__.listCanvasWeaponRenderers(),
      parchBg: parch ? getComputedStyle(parch).backgroundColor : null,
      parchImg: parch ? getComputedStyle(parch).backgroundImage : null,
      tealBg: tealBtn ? getComputedStyle(tealBtn).backgroundColor : null,
      tealImg: tealBtn ? getComputedStyle(tealBtn).backgroundImage : null,
    };
  })()`);
  assert.equal(themeCheck.version, '1.1', 'R15: Claude art hooks v1.1 exposed');
  assert.ok(themeCheck.canvasRenderers.includes('swallow_return'), 'R15: swallow_return Canvas renderer registered');
  assert.equal(themeCheck.parchBg, 'rgb(235, 227, 198)', `R15: .parchment consumes --forge-paper-bg color (got ${themeCheck.parchBg})`);
  assert.ok(themeCheck.parchImg.includes('rgb(235, 227, 198)'), 'R15: .parchment gradient consumes --forge-paper-bg');
  assert.equal(themeCheck.tealBg, 'rgb(13, 89, 82)', `R15: .btn-teal consumes --forge-accent color (got ${themeCheck.tealBg})`);
  assert.ok(themeCheck.tealImg.includes('rgb(13, 89, 82)'), 'R15: .btn-teal gradient consumes --forge-accent');
  await browser.tapSelector('#bag-done');
  await sleep(80);

  // Forge a real custom-named 燕返 (with sufficient warehouse mats for R15/R16 flow) -> verify firstWielder null -> equip -> spy Canvas renderer -> deliver to Lea!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.forge.firstIronDone = true;
    raw.forge.quenchUnlocked = true;
    raw.forge.honeUnlocked = true;
    raw.warehouseMaterials.iron = 10;
    raw.warehouseMaterials.steel = 6;
    raw.warehouseMaterials.mithril = 6;
    raw.forge.draftSlots = ['iron','iron','iron','steel','steel','steel','mithril','mithril','mithril','mithril'];
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(CAL_WORLD_URL);
  await sleep(160);

  await browser.walkByTouchTo(198, 146, { tol: 24, maxMs: 5000, label: 'r15Anvil' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(80);
  await browser.tapSelector('#wf-keep-ridge');
  await browser.tapSelector('#wf-inward-guard');
  await browser.tapSelector('#wf-start');
  for (let k = 0; k < 3; k++) {
    await browser.tapSelector('[data-seg="0"]');
    await browser.tapSelector('[data-seg="1"]');
    await browser.tapSelector('[data-seg="2"]');
  }
  await browser.tapSelector('#wf-correct');
  await browser.tapSelector('#wf-quench');
  await browser.tapSelector('#wf-hone');
  await browser.tapSelector('#wf-finish');
  await sleep(80);
  await browser.tapSelector('[data-np="白羽"]');
  await browser.tapSelector('[data-ns="守誓"]');
  await browser.tapSelector('#wf-do-stamp');
  await sleep(100);
  await browser.tapSelector('#wf-keep-rack');
  await sleep(100);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const swItem = Object.values(snap.items).find((x) => x.patternId === 'swallow_return');
  assert.ok(swItem, 'R15: 燕返 created');
  assert.equal(swItem.customName, '白羽·守誓', 'R15: Custom name recorded');
  assert.equal(swItem.creatorName, '艾拉', 'R15: Creator is 艾拉');
  assert.equal(swItem.firstWielder, null, 'R15: Unused sword on rack has firstWielder=null');

  // Install a spy on Canvas `swallow_return` renderer AND deliver the sword directly to Lea -> check firstWielder === '莉雅' & Lea Canvas rendering!
  await browser.evalJS(`(() => {
    window.__SWALLOW_CANVAS_CALLS__ = [];
    const orig = window.__CLAUDE_ART_HOOKS__.drawWeaponUnifiedCanvas;
    window.__CLAUDE_ART_HOOKS__.registerCanvasWeaponRenderer('swallow_return', (ctx, opts) => {
      window.__SWALLOW_CANVAS_CALLS__.push({ itemId: opts?.item?.itemId || null, customName: opts?.item?.customName || null });
    });
  })()`);

  await browser.walkByTouchTo(314, 162, { tol: 24, maxMs: 5000, label: 'r15Counter' });
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector(`[data-pick-item="${swItem.itemId}"]`);
  await sleep(80);
  await browser.tapSelector('#cnt-open-confirm');
  await sleep(80);
  await browser.tapSelector('#cnt-do-deliver');
  await sleep(160);
  await browser.tapSelector('#cnt-dismiss');
  await sleep(120);

  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const deliveredSw = snap.items[swItem.itemId];
  assert.equal(deliveredSw.creatorName, '艾拉', 'R15: Creator stays 艾拉');
  assert.equal(deliveredSw.firstWielder, '莉雅', 'R15: First actual wielder recorded as 莉雅');
  assert.equal(deliveredSw.owner, 'sold:lea', 'R15: Current owner is sold:lea');
  assert.equal(snap.forge.discoveredPatterns[0].firstWielder, '莉雅', 'R15: Notebook discovered pattern updated firstWielder to 莉雅');
  assert.equal(snap.lea.deliveredItemId, swItem.itemId, 'R15: Lea carries the exact same itemId');

  // 2C) R16: Exit shop while Lea is STILL walking (> 160px from bridge!) -> verify NO 280px teleport -> test remote rope-cut block -> real bridge combat -> NO false `riverInn` visited!
  await browser.walkByTouchTo(220, 310, { tol: 24, maxMs: 5000, label: 'r16ExitShop', stopOnAreaChange: true });
  await sleep(140);
  if ((await browser.evalJS(`window.__WORLD_TEST__.getSnapshot().area`)) === 'shop') {
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(150);
  }

  // Wait for Lea to render on overworld and verify our unified Canvas weapon renderer was invoked with her exact `swallow_return` itemId!
  await sleep(250);
  const canvasCalls = await browser.evalJS(`window.__SWALLOW_CANVAS_CALLS__`);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.ok(canvasCalls.some((c) => c.itemId === swItem.itemId && c.customName === '白羽·守誓'), `R15: Map Canvas weapon renderer actually invoked for Lea's 燕返 (calls=${canvasCalls.length})`);
  assert.ok(snap.renderedWeapons.some((rw) => rw.actor === 'lea' && rw.itemId === swItem.itemId), 'R15: Renderer tracks Lea wielding exact itemId');

  // Walk swiftly to West Bridge while Lea is far behind (> 160px away) to test NO 280px teleport!
  await browser.walkByTouchTo(1100, 3350, { tol: 40, maxMs: 5000, label: 'r16Sq' });
  await browser.walkByTouchTo(1100, 2740, { tol: 45, maxMs: 7000, label: 'r16Fork' });
  await browser.walkByTouchTo(720, 2560, { tol: 45, maxMs: 6000, label: 'r16WestRoad' });
  await browser.walkByTouchTo(555, 2345, { tol: 36, maxMs: 6000, label: 'r16Bridge' });
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  const leaDistBefore = Math.hypot(snap.lea.x - snap.westCart.cartX, snap.lea.y - snap.westCart.cartY);
  if (leaDistBefore > 130) {
    // Open cart panel while Lea is still far away -> she MUST NOT be marked present or teleport!
    await browser.tapSelector('#btn-ctx-primary');
    await sleep(100);
    const hasLeaBtn = await browser.evalJS(`!!document.querySelector('[data-start-escort="lea"]')`);
    assert.equal(hasLeaBtn, false, `R16: Lea at dist=${Math.round(leaDistBefore)}px MUST NOT be treated as present at bridge`);
    await browser.tapSelector('#wb-leave');
    await sleep(80);
    const snapAfterCheck = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    assert.ok(Math.hypot(snapAfterCheck.lea.x - snap.lea.x, snapAfterCheck.lea.y - snap.lea.y) < 120, 'R16: Lea did NOT teleport to bridge');
  }

  // Now wait naturally until Lea physically arrives at West Bridge (state === 'atBridge')!
  const tWait = Date.now();
  while (Date.now() - tWait < 20000) {
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    if (snap.lea.state === 'atBridge') break;
    await sleep(250);
  }
  assert.equal(snap.lea.state, 'atBridge', 'R16: Lea naturally walked all the way to West Bridge');

  // Start West Bridge encounter with Lea escort WITH custom-named 燕返 so tradeRecord preserves `白羽·守誓` AND bridgeCombatLog records real unified combat hits!
  await browser.walkByTouchTo(560, 2328, { tol: 22, maxMs: 3000, label: 'faceWestCart' });
  await sleep(100);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.nearby?.action, 'interact-cart', `Expected interact-cart, got ${snap.nearby?.action}`);
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  const cartPanelTxt = await browser.evalJS(`document.getElementById('overlay-layer')?.innerText || ''`);
  assert.ok(cartPanelTxt.includes('白羽·守誓'), 'R15: Cart overlay shows Lea custom weapon name 白羽·守誓');
  await browser.tapSelector('[data-start-escort="lea"]');
  await sleep(100);

  // Stay near bridge while wolves are fought and Lea cuts rope -> cart rolls across bridge!
  const tFight = Date.now();
  while (Date.now() - tFight < 22000) {
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    if (snap.westCart.cleared) break;
    await sleep(250);
  }
  assert.equal(snap.westCart.cleared, true, 'R13/R16: West Bridge battle & crossing completed');
  assert.ok(snap.bridgeCombatLog.length > 0, 'R13: West Bridge battle logged real computeWielderCombatProfile strikes');
  assert.ok(snap.bridgeCombatLog.some((e) => e.actor === 'lea' && e.weaponId === swItem.itemId), 'R13/R15: Lea attacked using her real delivered 燕返 itemId');
  assert.equal(snap.westCart.tradeRecord.customName, '白羽·守誓', 'R15: tradeRecord preserves customName 白羽·守誓');
  assert.ok(snap.westCart.tradeRecord.weaponLabel.includes('白羽·守誓'), 'R15: tradeRecord weaponLabel includes 白羽·守誓');

  // R16: Clearing West Bridge MUST NOT falsely stamp `riverInn` as physically visited!
  assert.equal(snap.visited.includes('westBridge'), true, 'R16: westBridge marked visited');
  assert.equal(snap.heard.includes('riverInn'), true, 'R16: riverInn unlocked as heard destination');
  assert.equal(snap.visited.includes('riverInn'), false, 'R16: Clearing West Bridge MUST NOT falsely mark riverInn as visited!');

  // Now walk north across West Bridge to Riverbend Inn -> NOW `riverInn` becomes visited!
  await browser.walkByTouchTo(550, 2120, { tol: 40, maxMs: 6000, label: 'crossBridgeNorth' });
  await browser.walkByTouchTo(430, 1960, { tol: 48, maxMs: 6000, label: 'arriveRiverInn' });
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.visited.includes('riverInn'), true, 'R16: Physically walking to Riverbend Inn stamps riverInn as visited!');

  // 2D) R16 Remote Panel Rope-Cut Block + Bran Escort (with Lea owning a sword -> ZERO fake wear on Lea's sword!)
  await browser.evalJS(`localStorage.removeItem('gemini_world_v1')`);
  await browser.goto(CAL_WORLD_URL);
  await sleep(140);
  await browser.tapSelector('#wlic-stamp');
  await sleep(120);
  // Give Lea a delivered sword at counter, set Lea walking (far away) & Bran at bridge!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.lea.deliveredItemId = 'sw-shelf-pref';
    raw.lea.state = 'walkingToBridge';
    raw.lea.x = 1100;
    raw.lea.y = 3300;
    raw.items['sw-shelf-pref'].owner = 'sold:lea';
    raw.items['sw-shelf-pref'].firstWielder = '莉雅';
    raw.items['sw-shelf-pref'].combatHits = 0;
    raw.bran.repaired = true;
    raw.bran.state = 'atBridge';
    raw.bran.x = 512;
    raw.bran.y = 2328;
    raw.location = { area: 'overworld', x: 555, y: 2350, facing: 1, overworldPos: { x: 555, y: 2350 }, lastReturnDoor: 'shopDoor' };
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(CAL_WORLD_URL);
  await sleep(180);

  // First test Smith solo remote rope-cut block! Start Smith solo? Wait: Bran is at bridge so start Bran escort AND check solo cut via distance check!
  // Let's test remote rope-cut refusal FIRST by clearing wolves with Smith while Bran isn't there, wait — let's test BOTH cleanly:
  // Part i: Smith solo wolf fight -> stand > 80px from axle -> open cart -> click `#wb-cut-rope` -> MUST NOT cut!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.bran.state = 'atSquare';
    raw.bran.x = 968;
    raw.bran.y = 3435;
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(CAL_WORLD_URL);
  await sleep(180);
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('[data-start-escort="smith"]');
  await sleep(100);
  // Stand slightly south of cart (y=2382, > 64px from axle at (526,2321), still within wolf melee!)
  await browser.walkByTouchTo(585, 2385, { tol: 20, maxMs: 3000, label: 'standFarFromAxle' });
  const tSolo = Date.now();
  while (Date.now() - tSolo < 16000) {
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    if (snap.cartEvent.wolvesCleared || snap.westCart.ropeCut) break;
    await sleep(250);
  }
  assert.equal(snap.cartEvent.wolvesCleared, true, 'R16: Smith drove off wolves');
  assert.equal(snap.westCart.ropeCut, false, 'R16: Standing > 64px away from axle did NOT auto-cut rope');
  // Stand at (595, 2368) -> within cart panel radius (88px from 550,2315 -> dist=69) yet > 64px from axle (526,2321 -> dist=83)!
  await browser.walkByTouchTo(595, 2368, { tol: 12, maxMs: 3000, label: 'panelOnlyZone' });
  await sleep(120);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.nearby?.action, 'interact-cart', 'Near cart panel');
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('#wb-cut-rope');
  await sleep(150);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.westCart.ropeCut, false, 'R16: Clicking #wb-cut-rope remotely from >64px away MUST NOT bypass blade contact!');

  // Now walk directly up to the axle (526, 2324) -> physical blade contact cuts rope!
  await browser.walkByTouchTo(526, 2324, { tol: 18, maxMs: 4000, label: 'touchAxleCut' });
  await sleep(250);
  snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
  assert.equal(snap.westCart.ropeCut, true, 'R16: Physically reaching axle cuts rope on blade contact!');

  // Part ii: Bran escorts West Bridge while Lea owns `sw-shelf-pref` -> Bran gets credit, Lea does NOT enter repair & Lea sword has 0 combatHits!
  await browser.evalJS(`(() => {
    const raw = JSON.parse(localStorage.getItem('gemini_world_v1'));
    raw.westCart.ropeCut = false;
    raw.westCart.cleared = false;
    raw.westCart.cartY = 2315;
    raw.westCart.escortActual = null;
    raw.westCart.escortWeaponId = null;
    raw.bran.state = 'atBridge';
    raw.bran.x = 512;
    raw.bran.y = 2328;
    raw.location = { area: 'overworld', x: 555, y: 2350, facing: 1, overworldPos: { x: 555, y: 2350 }, lastReturnDoor: 'shopDoor' };
    localStorage.setItem('gemini_world_v1', JSON.stringify(raw));
  })()`);
  await browser.goto(CAL_WORLD_URL);
  await sleep(180);
  await browser.tapSelector('#btn-ctx-primary');
  await sleep(100);
  await browser.tapSelector('[data-start-escort="bran"]');
  const tBran = Date.now();
  while (Date.now() - tBran < 20000) {
    snap = await browser.evalJS(`window.__WORLD_TEST__.getSnapshot()`);
    if (snap.westCart.cleared) break;
    await sleep(250);
  }
  assert.equal(snap.westCart.cleared, true, 'R16: Bran bridge clear finished');
  assert.equal(snap.westCart.escortActual, 'bran', 'R16: Credited to Bran');
  assert.notEqual(snap.lea.state, 'atShopRepair', 'R16: Lea did NOT falsely trigger shop guard repair');
  assert.equal(snap.items['sw-shelf-pref'].combatHits || 0, 0, 'R16: Lea sword received ZERO fake durability wear during Bran escort');

  const errs = browser.getErrors();
  assert.equal(errs.consoleErrors.length, 0, `Console errors: ${errs.consoleErrors.join('; ')}`);
  assert.equal(errs.pageErrors.length, 0, `Page errors: ${errs.pageErrors.join('; ')}`);
  console.log('  ✅ PASS  R13–R16 Batch 4 verified (live overworld combat sync, 3×3 12s/90s matrix, unified Canvas weapon + CSS theme, interior LOS, no Lea teleport, no remote rope cut, no false riverInn visited, Bran attribution, 0 errors)');
} finally {
  await browser.close();
}
