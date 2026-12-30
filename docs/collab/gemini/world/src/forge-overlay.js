// Round-3 Upgraded Forge Anvil Workbench Overlay (W14–W18, F01–F12, F16–F23, F32, F34).
// - F01: Beginner mode hides armor, enchants & locked recipes — shows ONLY Basic Iron Sword (10 iron) & simple repair!
// - F02: Foldable 4-line kraft-paper order slip carried from counter to anvil (crisp numerals + handwritten signature).
// - F03/F04: Live 10-slot material composer (+/-/swap/lock/undo, zero preview deduction, hard/preference/comfort separation).
// - F05: 4 post-forge single-owner destinations (self-equip, warehouse, Bran, guild consignment).
// - F07–F10: Distinct Light vs Armor-Piercer silhouettes, tap vs hold force, contact sparks, quench & hone, ONE actionable tip!
// - F16–F23: Alloy smelting lab, preset saving, previous-forge diff, principled hidden "燕返" discovery & preset-word naming!

import { getWorldState, mutateWorld } from './state.js';
import { bookPlans } from './recipe-book.js';
import { handleCaption, orderQuote } from './forge-quote.js';
import { GRADE_META, HANDLE_LABELS } from '../../data/preview.js';
import { SWORD_GRADES } from '../../art/weapons.js';
import {
  MATERIALS_TABLE,
  PLAYABLE_MATERIAL_IDS,
  ALLOY_RESEARCH_TABLE,
  WEAPON_NAME_PREFIXES,
  WEAPON_NAME_SUFFIXES,
  expandRecipeToSlots,
  getOrderSpecById,
} from './forge-data.js';
import {
  FORGE_PROFILES,
  computeBilletMetrics,
  suggestOrderAdjustment,
  evaluateCharacterComfort,
  evaluateCraftOrder,
  evaluateTechniqueOutcome,
  checkHiddenPatternDiscovery,
  checkForgeMaterialAvailability,
  smeltAlloyPure,
} from './forge-rules.js';
import { newCraft, validCraft, craftFromOldAnvil, shapeOf, lookOf, historyOf } from './craft-rules.js';
import { commitForgedSword, nameFreshSword, applyItemDestination } from './forge-tx.js';
import { consumeMaterialUnifiedMut, addMaterialToWarehouseMut } from './inventory.js';
import { simulateSparringTrial } from './forge-combat.js';
import { renderWeaponUnifiedSVG, playPresentationBanner } from './art-theme.js';
import { WORLD_REASON_TEXT } from './pricing.js';
import { sfx } from '../../audio/sfx.js';

const SEG_NAMES = ['剑根', '剑腹', '剑尖'];

export function mountWorldForgeOverlay(layerEl, { onToast, onClose, onEquipChanged, forgeContext, onUnformed, openBench }) {
  const initState = getWorldState();
  const initActiveSlip = initState.forge.activeOrderSlip && initState.forge.orderStates?.[initState.forge.activeOrderSlip.orderId] !== 'settled'
    ? getOrderSpecById(initState.forge.activeOrderSlip.orderId)
    : null;
  const isBeginnerInit = !initState.forge.firstIronDone && !initActiveSlip && !initState.bran.repaired;

  // R09: Restore full mid-forge draftState (phase, slots, locks, profile, handle, ridge, guard, shape, temp, scores, names!)
  const savedDraft = initState.forge.draftState && Array.isArray(initState.forge.draftState.slots) && initState.forge.draftState.slots.length === 10
    ? initState.forge.draftState
    : null;

  let draftSlots = savedDraft
    ? [...savedDraft.slots]
    : Array.isArray(initState.forge.draftSlots) && initState.forge.draftSlots.length === 10
      ? [...initState.forge.draftSlots]
      : isBeginnerInit
        ? expandRecipeToSlots({ iron: 10 })
        : initActiveSlip?.orderId === 'order-heavy-breaker-01'
          ? expandRecipeToSlots({ iron: 4, steel: 6 })
          : initActiveSlip?.orderId === 'order-gold-collector-01'
            ? expandRecipeToSlots({ gold: 10 })
            : expandRecipeToSlots({ iron: 8, steel: 2 });

  let undoStack = []; // entries: { slots: [...], locks: [...] }
  let lockedSlots = new Set(savedDraft?.lockedSlotIndices ?? initState.forge.lockedSlotIndices ?? []);
  let phase = savedDraft && ['setup', 'anvil', 'stamp'].includes(savedDraft.phase) ? savedDraft.phase : 'setup';
  let profileId = savedDraft?.profileId || (draftSlots.filter((x) => x === 'steel').length >= 5 ? 'armorPiercer' : 'light');
  let handleChoice = savedDraft?.handleChoice || 'leather';
  let keepRidge = Boolean(savedDraft?.keepRidge);
  let guardFold = savedDraft?.guardFold === 'inward' ? 'inward' : 'standard';
  let alloyLabOpen = false;
  let helpOpen = false;
  let rafId = 0;
  let previewReelGrade = null;
  let forgedItemId = null;
  let newlyDiscoveredPattern = null;
  let namePrefix = savedDraft?.namePrefix || '';
  let nameSuffix = savedDraft?.nameSuffix || '';
  let lastTrialReport = null;
  let stampOpId = savedDraft?.stampOpId || null;
  let confirmDest = null; // null | 'consign:guild'
  let destLock = false;
  let pendingLockConflict = null; // R11: { label, targetSlots, targetMeta }

  // The hands-on bench replaces the old anvil and stamp sheets wherever the page provides one.
  let craft = savedDraft && validCraft(savedDraft.craft) ? savedDraft.craft : null;
  let bench = null;
  if (openBench && phase === 'stamp') phase = 'anvil';

  const initProf = FORGE_PROFILES[profileId] || FORGE_PROFILES.light;
  const sim = {
    t: 0,
    w: Array.isArray(savedDraft?.sim?.w) && savedDraft.sim.w.length === 3 ? [...savedDraft.sim.w] : [...initProf.initW],
    len: typeof savedDraft?.sim?.len === 'number' ? savedDraft.sim.len : initProf.initLen,
    temp: typeof savedDraft?.sim?.temp === 'number' ? savedDraft.sim.temp : 98, // R09: NO offline cooling penalty!
    strikes: Number(savedDraft?.sim?.strikes) || 0,
    lightStrikes: Number(savedDraft?.sim?.lightStrikes) || 0,
    heavyStrikes: Number(savedDraft?.sim?.heavyStrikes) || 0,
    reheats: Number(savedDraft?.sim?.reheats) || 0,
    corrections: Number(savedDraft?.sim?.corrections) || 0,
    quenchScore: Number(savedDraft?.sim?.quenchScore) || 0,
    honeScore: Number(savedDraft?.sim?.honeScore) || 0,
    quenchCursor: 0.2,
    honeCursor: 0.15,
    sparks: [],
    lastInfo: savedDraft?.sim?.lastInfo || '点按轻修轮廓 · 长按蓄力重锤延展（落锤接触才变形出火星）',
  };

  function persistDraft() {
    mutateWorld((st) => {
      st.forge.draftSlots = [...draftSlots];
      st.forge.lockedSlotIndices = [...lockedSlots];
      if (phase === 'reveal') {
        st.forge.draftState = null;
        return;
      }
      st.forge.draftState = {
        phase,
        slots: [...draftSlots],
        lockedSlotIndices: [...lockedSlots],
        profileId,
        handleChoice,
        keepRidge,
        guardFold,
        namePrefix,
        nameSuffix,
        stampOpId,
        ...(craft ? { craft: structuredClone(craft) } : {}),
        sim: {
          w: sim.w.map((v) => Number(v.toFixed(2))),
          len: Number(sim.len.toFixed(2)),
          temp: Number(sim.temp.toFixed(1)),
          strikes: sim.strikes,
          lightStrikes: sim.lightStrikes,
          heavyStrikes: sim.heavyStrikes,
          reheats: sim.reheats,
          corrections: sim.corrections,
          quenchScore: sim.quenchScore,
          honeScore: sim.honeScore,
          lastInfo: sim.lastInfo,
        },
      };
    });
  }

  function pushUndo() {
    undoStack.push({slots:[...draftSlots], locks:[...lockedSlots], profileId, handleChoice, keepRidge, guardFold});
    if (undoStack.length > 20) undoStack.shift();
  }

  // The first finger owns this hammer until it lands or is cancelled.
  const heavyMs = 220;
  let charge = null;
  function showPower(power) {
    const {button, caption, info, seg} = charge;
    button.dataset.power = power;
    caption.textContent = power === 'heavy' ? '松手重锤' : '松手轻敲';
    // The thumb usually hides the button. Echo the cue above it.
    info.textContent = SEG_NAMES[seg] + ' · ' + caption.textContent + '，移开取消';
  }
  function cancelStrike() {
    if (!charge) return;
    delete charge.button.dataset.power;
    charge.caption.textContent = '点按/蓄力';
    charge.info.textContent = sim.lastInfo;
    charge = null;
  }
  function onForgeInterrupt() {
    cancelStrike();
    if (phase === 'anvil' || phase === 'stamp') {
      persistDraft();
    }
  }
  window.addEventListener('resize', cancelStrike);
  window.addEventListener('pagehide', onForgeInterrupt);
  window.addEventListener('blur', onForgeInterrupt);
  document.addEventListener('visibilitychange', onForgeInterrupt);

  function stopAnim() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function closeAll({ skipPersist = false } = {}) {
    if (!skipPersist && (phase === 'anvil' || phase === 'stamp')) persistDraft();
    cancelStrike();
    bench?.close();
    bench = null;
    window.removeEventListener('resize', cancelStrike);
    window.removeEventListener('pagehide', onForgeInterrupt);
    window.removeEventListener('blur', onForgeInterrupt);
    document.removeEventListener('visibilitychange', onForgeInterrupt);
    stopAnim();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function getProfile() {
    return FORGE_PROFILES[profileId] || FORGE_PROFILES.light;
  }

  function getMetrics() {
    return computeBilletMetrics(draftSlots);
  }

  function getLiveTechnique() {
    const curS = getWorldState();
    return evaluateTechniqueOutcome({
      metrics: getMetrics(),
      profileId,
      w: sim.w,
      len: sim.len,
      quenchScore: sim.quenchScore,
      honeScore: sim.honeScore,
      quenchUnlocked: Boolean(curS.forge.quenchUnlocked),
      honeUnlocked: Boolean(curS.forge.honeUnlocked),
      keepRidge,
      guardFold,
      handle: handleChoice,
    });
  }

  function startAnvil() {
    const p = getProfile();
    sim.w = [...p.initW];
    sim.len = p.initLen;
    sim.temp = 98;
    sim.strikes = 0;
    sim.lightStrikes = 0;
    sim.heavyStrikes = 0;
    sim.reheats = 0;
    sim.corrections = 0;
    sim.quenchScore = 0;
    sim.honeScore = 0;
    sim.sparks = [];
    sim.lastInfo = '轮流轻点三段修形，长按延展。';
    stampOpId = `forge-op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    confirmDest = null;
    destLock = false;
    craft = null;
    phase = 'anvil';
    persistDraft();
    render();
  }

  // 熔炼、锻打、开刃、落柄 on one stage. Materials leave the store only when the last rivet lands.
  function mountBench(activeSlip) {
    const metrics = getMetrics();
    const options = { metrics, profileId, handle: handleChoice, seed: Date.now() & 0x7fffffff };
    craft ||= sim.strikes ? craftFromOldAnvil(sim, options) : newCraft(options);
    craft.ridge = keepRidge;
    craft.guard = guardFold;
    persistDraft();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    bench = openBench({
      craft, metrics, order: activeSlip,
      save: () => persistDraft(),
      commit(c) {
        handleChoice = c.handle;
        const res = commitForgedSword({
          opId: stampOpId, metrics, technique: shapeOf(c, metrics), profileId, handleChoice, keepRidge, guardFold,
          namePrefix, nameSuffix, look: lookOf(c), history: historyOf(c),
        });
        if (res.ok) {
          forgedItemId = res.itemId;
          newlyDiscoveredPattern = res.discovered || null;
          phase = 'reveal';
        }
        return res;
      },
      done() {
        bench = null;
        if (newlyDiscoveredPattern) {
          playPresentationBanner('firstDiscovery', { name: newlyDiscoveredPattern.name, subtitle: '护手内折的样子已拓进手记。' },
            { reduceFlash: getWorldState().settings.reduceFlash, skipAnim: getWorldState().settings.skipAnim });
        }
        render();
      },
      exit: { keep: () => closeAll(), drop() {
        phase = 'setup';
        craft = null;
        mutateWorld((st) => { st.forge.draftSlots = null; st.forge.draftState = null; });
        onToast?.('这炉不打了，料一份没动');
        closeAll({ skipPersist: true });
      } },
    });
  }

  function applyStrike(seg, power) {
    const p = getProfile();
    const isHeavy = power === 'heavy';
    const heatF = sim.temp >= 55 ? 1 : sim.temp >= 35 ? 0.62 : 0.35;
    const diff = sim.w[seg] - p.targetW[seg];
    // Distinct measurable deformation for light tap vs held heavy strike (F07)!
    const delta = isHeavy
      ? -6.8 * heatF
      : (diff >= 0 ? -Math.min(2.6 * heatF, Math.max(1.0, diff * 0.55)) : Math.min(2.0 * heatF, Math.abs(diff) * 0.5));
    sim.w[seg] = Math.max(3.5, Math.min(34, sim.w[seg] + delta));
    const bleed = (isHeavy ? -1.2 : -0.3) * heatF;
    if (seg - 1 >= 0) sim.w[seg - 1] = Math.max(3.5, Math.min(34, sim.w[seg - 1] + bleed));
    if (seg + 1 <= 2) sim.w[seg + 1] = Math.max(3.5, Math.min(34, sim.w[seg + 1] + bleed));
    sim.len = Math.max(p.initLen, Math.min(p.targetLen + 14, sim.len + (isHeavy ? 14 : 4.2) * heatF));
    sim.strikes += 1;
    if (isHeavy) sim.heavyStrikes += 1;
    else sim.lightStrikes += 1;
    sfx.hammer(isHeavy ? 0.92 : 0.46);

    const tech = getLiveTechnique();
    sim.lastInfo = `${SEG_NAMES[seg]} · ${isHeavy ? '重锤延展' : '轻敲微调'}（贴合 ${tech.fit}%）`;
    // Sparks fire strictly at hammer-contact moment (F07)!
    for (let i = 0; i < (isHeavy ? 16 : 8); i++) {
      const a = -Math.PI * (0.1 + Math.random() * 0.8);
      const sp = 55 + Math.random() * 90;
      sim.sparks.push({ x: 90 + seg * 72, y: 84, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.4 });
    }
    persistDraft();
    syncAnvilReadouts();
  }

  function applyCorrect() {
    const p = getProfile();
    for (let i = 0; i < 3; i++) {
      const d = sim.w[i] - p.targetW[i];
      if (d < -1.2) sim.w[i] = Math.min(p.targetW[i], sim.w[i] + Math.max(3.2, Math.abs(d) * 0.75));
      else if (d > 3.2) sim.w[i] = Math.max(p.targetW[i], sim.w[i] - 2.6);
    }
    sim.corrections += 1;
    sfx.hammer(0.45);
    const tech = getLiveTechnique();
    sim.lastInfo = `已纠偏补形（贴合 ${tech.fit}%）`;
    persistDraft();
    syncAnvilReadouts();
    onToast?.('厚处补形纠偏完成');
  }

  function syncAnvilReadouts() {
    const tech = getLiveTechnique();
    const fitEl = layerEl.querySelector('#wf-fit');
    if (fitEl) fitEl.textContent = `${tech.fit}%`;
    const infoEl = layerEl.querySelector('#wf-info');
    if (infoEl) infoEl.textContent = sim.lastInfo;
    const tipEl = layerEl.querySelector('#wf-next-tip');
    if (tipEl) tipEl.textContent = tech.nextHammerTip;
    const geoEl = layerEl.querySelector('#wf-geo-line');
    if (geoEl) geoEl.textContent = `${tech.balanceTag} · ${tech.thicknessTag} · ${tech.edgeTag}`;
  }

  function finalizeRealItem() {
    if (destLock) return;
    const metrics = getMetrics();
    const tech = getLiveTechnique();
    const res = commitForgedSword({
      opId: stampOpId || `forge-op-${Date.now().toString(36)}`,
      metrics,
      technique: tech,
      profileId,
      handleChoice,
      keepRidge,
      guardFold,
      namePrefix,
      nameSuffix,
    });
    if (!res.ok) {
      sfx.warn();
      if (res.reason === 'insufficient_materials') {
        const lackTxt = (res.missing || []).map((m) => `${m.name}缺${m.lack}`).join('、');
        onToast?.(`库存不足，禁止无料出炉：${lackTxt || '请补齐材料或更换配方'}`);
      } else if (res.reason === 'unformed') {
        onToast?.('轮廓尚未成形（<65%），请继续修形、回炉或放弃本炉！');
      } else if (res.reason === 'duplicate_op') {
        onToast?.('本炉已压印完成，无需重复点击');
      }
      render();
      return;
    }

    forgedItemId = res.itemId;
    newlyDiscoveredPattern = res.discovered || null;
    previewReelGrade = null;
    lastTrialReport = null;
    confirmDest = null;
    sfx.stamp();
    if (newlyDiscoveredPattern) {
      sfx.bell();
      playPresentationBanner('firstDiscovery', {
        name: newlyDiscoveredPattern.name,
        subtitle: `独有反向双翼内折护手轮廓已拓印入手记！`,
      }, { reduceFlash: getWorldState().settings.reduceFlash, skipAnim: getWorldState().settings.skipAnim });
    }
    phase = 'reveal';
    render();
  }

  function render() {
    cancelStrike();
    stopAnim();
    const s = getWorldState();
    const metrics = getMetrics();
    const rawActiveSlip = s.forge.activeOrderSlip;
    const activeSlip = rawActiveSlip && s.forge.orderStates?.[rawActiveSlip.orderId] !== 'settled'
      ? getOrderSpecById(rawActiveSlip.orderId)
      : null;
    const isBeginnerMode = !s.forge.firstIronDone && !activeSlip && !s.bran.repaired;
    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';

    if (phase === 'setup') {
      // ================================================================
      // F01: STRICT BEGINNER VIEW (ONLY Basic Iron Sword + Simple Repair;
      // ZERO armor, ZERO enchants, ZERO locked recipe wall!)
      // ================================================================
      if (isBeginnerMode) {
        layerEl.innerHTML = `
          <section class="parchment" role="dialog" aria-modal="true" aria-label="新手铁砧开炉" data-forge-mode="beginner">
            <div class="sheet-head">
              <h2>铁砧开炉 · 你的第一把铁剑</h2>
              <button type="button" class="sheet-close" id="wf-close" aria-label="关闭">✕</button>
            </div>
            <p style="font-size:12.5px;line-height:1.55;margin:0 0 8px;color:#4a2b18">
              ${s.items['sw-starter-01']?.tuned ? '旧剑已校好，锋利度提升了 2。' : '炉火正好，挑个握柄就能开打。'}打成才扣材料。
            </p>
            <div style="padding:8px 10px;border-radius:8px;background:#fff6de;border:1.5px solid #966435;margin-bottom:8px;font-size:12px">
              <b>基础铁剑 · 轻铁 10 份</b><br>
              重量 <b>10</b> · 锋利度 <b>20</b> · 韧性 <b>20</b> ｜ 当前炉房轻铁：<b>${s.materials.iron}</b> 份
            </div>
            <div class="row" style="margin-bottom:8px">
              <button type="button" class="btn btn-sm ${handleChoice === 'wood' ? 'btn-teal' : 'btn-wood'} grow" data-wh="wood">木柄</button>
              <button type="button" class="btn btn-sm ${handleChoice === 'leather' ? 'btn-teal' : 'btn-wood'} grow" data-wh="leather">皮缠柄</button>
            </div>
            <div class="row">
              <button type="button" class="btn btn-gold grow" id="wf-start">🔥 点火上砧</button>
              <button type="button" class="btn btn-wood btn-sm" id="wf-beginner-repair">${s.items['sw-starter-01']?.tuned ? '✅ 旧剑已校刃' : '🔧 简易修理旧剑'}</button>
            </div>
          </section>
        `;
        layerEl.querySelector('#wf-close')?.addEventListener('click', closeAll);
        layerEl.querySelectorAll('[data-wh]').forEach((el) => el.addEventListener('click', () => { sfx.select(); handleChoice = el.getAttribute('data-wh'); render(); }));
        layerEl.querySelector('#wf-start')?.addEventListener('click', () => {
          draftSlots = expandRecipeToSlots({ iron: 10 });
          profileId = 'light';
          sfx.hiss();
          startAnvil();
        });
        layerEl.querySelector('#wf-beginner-repair')?.addEventListener('click', () => {
          const stNow = getWorldState();
          const starter = stNow.items['sw-starter-01'];
          if (starter && !starter.tuned) {
            sfx.hammer(0.6);
            mutateWorld((st) => {
              const sw = st.items['sw-starter-01'];
              if (sw) {
                sw.tuned = true;
                sw.fit = Math.min(92, (sw.fit || 78) + 6);
                sw.sharpness = (sw.sharpness || 24) + 2;
                sw.label = '两钢八铁 · 校刃木柄旧剑';
              }
              st.forge.beginnerRepairDone = true;
            });
            render();
          } else {
            sfx.tap();
            onToast?.('旧剑已校好。布兰在铁砧后面等你。');
          }
        });
        return;
      }

      // ================================================================
      // F02–F04, F16–F17, R02–R03: FULL 10-SLOT COMPOSER + FOLDABLE KRAFT SLIP
      // ================================================================
      const slipOrder = activeSlip || getOrderSpecById('whiteFeather');
      const plans = bookPlans(s, activeSlip);
      const adjustHints = suggestOrderAdjustment(draftSlots, slipOrder);
      const comfort = evaluateCharacterComfort(slipOrder.wielderId || 'lea', metrics.weight);
      const previewItem = {
        grip: getProfile().grip,
        kind: 'sword', status: 'free', formed: true,
        weight: metrics.weight, steel: metrics.pureSteel, pureSteel: metrics.pureSteel,
        steelEquiv: metrics.steelEquiv, handle: handleChoice, materialCounts: metrics.counts,
      };
      const slipPreviewEval = evaluateCraftOrder(slipOrder, previewItem);

      const looseSteel = draftSlots.filter((id, i) => id === 'steel' && !lockedSlots.has(i)).length;
      const canSwapDown2Steel = looseSteel >= 2 && slipOrder.maxWeight && metrics.weight > slipOrder.maxWeight && (metrics.counts.steel || 0) >= Math.max(2, (slipOrder.minSteel || 0) + 2);
      const lastSnap = s.forge.lastForgeSnapshot;

      // Real stock availability check (R01, R02: trial preview allowed, real stamp strictly gated!)
      const stockAvail = checkForgeMaterialAvailability(s.materials, metrics.counts);
      const quote = orderQuote(activeSlip, slipPreviewEval, metrics.materialCost, s.social?.smallGuild?.depositActive, stockAvail.ok);
      const missingSources = stockAvail.missing.map((m) => `${m.name}缺 ${m.lack} 份（库存 ${m.have}/${m.need} · 来源：${m.sourceHint}）`);

      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="铁砧十格配料与研发" data-forge-mode="composer">
          <div class="sheet-head">
            <h2>铁砧工作台 · 十格配料（预览不扣料）</h2>
            <button type="button" class="sheet-close" id="wf-close" aria-label="关闭">✕</button>
          </div>

          <!-- F02: Foldable Kraft-Paper Slip carried from Counter -->
          ${activeSlip ? `
            <div class="kraft-slip" id="wf-kraft-slip" data-collapsed="${s.forge.slipCollapsed ? 'true' : 'false'}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <span style="font-size:12px;font-weight:800">📋 ${activeSlip.title} · <span class="slip-sig">${activeSlip.signature}</span></span>
                <button type="button" class="btn btn-wood btn-sm" id="wf-toggle-slip" style="min-height:24px;padding:1px 7px;font-size:10.5px">${s.forge.slipCollapsed ? '展开票面' : '折叠收起'}</button>
              </div>
              ${s.forge.slipCollapsed ? '' : `
                <div style="font-size:11px;line-height:1.45;margin-top:4px">
                  ① 用途：${activeSlip.purpose}<br>
                  ② 硬条件：${activeSlip.requirePureMaterial === 'gold' ? '十格纯黄金' : `${activeSlip.minWeight ? `重 <span class="slip-num">${activeSlip.minWeight}–${activeSlip.maxWeight}</span>` : `重 ≤ <span class="slip-num">${activeSlip.maxWeight}</span>`} · 精钢 ≥ <span class="slip-num">${activeSlip.minSteel}</span>`}<br>
                  ③ 偏好：${HANDLE_LABELS[activeSlip.preferredHandle] || '皮缠柄'}（+<span class="slip-num">${activeSlip.tipGold} 金</span>） ｜ ④ 货款：<span class="slip-num">${activeSlip.baseGold} 金</span>
                </div>
              `}
            </div>
          ` : ''}

          ${plans.length ? `<div class="book-plans">
            <div class="plan-intro">手记配方 · 只换料，保留工艺</div>
            ${plans.map(r => `
              <button type="button" data-plan="${r.id}" class="book-plan" data-pinned="${r.pinned}">
                <span class="plan-title"><b>${r.name}</b>
                  ${r.pinned ? '<span>书签</span>' : ''}
                  ${r.suggested ? '<span>本单推荐</span>' : ''}
                </span>
                <span class="plan-slots" aria-hidden="true">${r.slots.map(id =>
                    `<i style="background:${MATERIALS_TABLE[id].color}"></i>`).join('')}</span>
                <span class="plan-counts">${Object.entries(r.counts).map(([id,n]) =>
                    MATERIALS_TABLE[id].name+' ×'+n).join('　')}</span>
                <span class="plan-stock${r.missing.length || r.fits===false ? ' short' : ''}">${r.missing.length ?
                    '缺'+r.missing.map(m=>MATERIALS_TABLE[m.id].name+' ×'+m.qty).join('、') : '料已齐'}
                  ${r.fits===null ? '' : r.fits ? ' · 配比符合订单' : ' · 配比不符'}</span>
                <span class="plan-action">${r.slots.every((id,i) => id===draftSlots[i]) ? '已配' : '试配'}</span>
              </button>`).join('')}
          </div>` : ''}

          <!-- Quick Presets (keeps Round-2 [data-wb="light"] / [data-wb="heavy"] 100% compatible!) -->
          <div class="row" style="gap:4px;margin-bottom:6px">
            <button type="button" class="btn btn-sm ${metrics.counts.steel === 2 && metrics.counts.iron === 8 ? 'btn-teal' : 'btn-wood'}" data-wb="light" style="font-size:11px;min-height:30px;padding:2px 7px">2钢8铁(重12)</button>
            <button type="button" class="btn btn-sm ${metrics.counts.steel === 4 && metrics.counts.iron === 6 ? 'btn-teal' : 'btn-wood'}" data-wb="steel4" style="font-size:11px;min-height:30px;padding:2px 7px">4钢6铁(重14)</button>
            <button type="button" class="btn btn-sm ${metrics.counts.steel === 6 && metrics.counts.iron === 4 ? 'btn-teal' : 'btn-wood'}" data-wb="heavy" style="font-size:11px;min-height:30px;padding:2px 7px">6钢4铁(重16)</button>
            <button type="button" class="btn btn-sm ${metrics.counts.iron === 10 ? 'btn-teal' : 'btn-wood'}" data-wb="iron" style="font-size:11px;min-height:30px;padding:2px 7px">10铁(重10)</button>
            <button type="button" class="btn btn-sm btn-wood" id="wf-toggle-alloy" style="font-size:11px;min-height:30px;padding:2px 7px">⚗️ 炼合金</button>
          </div>

          ${alloyLabOpen ? `
            <div id="wf-alloy-panel" style="padding:7px 8px;border-radius:7px;background:#f5e6cb;border:1.5px solid #966435;margin-bottom:7px;font-size:11px">
              <b>⚗️ 炉旁合金试验台（等量守恒 · 一次扣料 · 留原料履历）</b>
              ${ALLOY_RESEARCH_TABLE.filter((a) => a.craftable).map((a) => `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:5px;margin-top:4px;padding-top:4px;border-top:1px dashed rgba(90,54,28,0.25)">
                  <div><b>${a.name}</b>（${a.ratioText}）<br><small style="color:#654020">库存：${s.materials[a.id] || 0} 份 · ${a.purpose}</small></div>
                  <button type="button" class="btn btn-gold btn-sm" data-smelt-alloy="${a.id}" style="min-height:28px;font-size:11px;padding:2px 8px">炼制</button>
                </div>
              `).join('')}
            </div>
          ` : ''}

          <!-- 10 Visual Material Slots (click any slot to lock/unlock during trial swaps, F16!) -->
          <div id="wf-10slots" style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-bottom:6px">
            ${draftSlots.map((mId, idx) => {
              const mat = MATERIALS_TABLE[mId] || MATERIALS_TABLE.iron;
              const isLocked = lockedSlots.has(idx);
              return `
                <button type="button" data-slot-lock="${idx}" style="min-height:34px;padding:2px;border-radius:6px;border:1.8px solid ${isLocked ? '#b83224' : '#3a2214'};background:${mat.color};color:#fff;text-shadow:0 1px 2px rgba(0,0,0,0.65);font-size:10.5px;font-weight:800;display:flex;flex-direction:column;align-items:center;justify-content:center">
                  <span>${isLocked ? '🔒' : ''}${mat.name}</span>
                </button>
              `;
            }).join('')}
          </div>

          <!-- Playable Materials +/- Strip (F03, F13, F16) -->
          <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px">
            ${PLAYABLE_MATERIAL_IDS.map((mId) => {
              const mat = MATERIALS_TABLE[mId];
              const used = metrics.counts[mId] || 0;
              const stock = s.materials[mId] || 0;
              return `
                <div style="display:inline-flex;align-items:center;gap:2px;padding:2px 4px;border-radius:6px;background:rgba(56,33,21,0.08);border:1px solid rgba(90,54,28,0.28);font-size:10.5px">
                  <button type="button" data-mat-sub="${mId}" style="width:20px;height:20px;border-radius:4px;background:#6b4426;color:#fff;font-weight:800" aria-label="减少${mat.name}">-</button>
                  <span><b>${mat.name}</b> ${used}<small style="opacity:0.75">/${stock}</small></span>
                  <button type="button" data-mat-add="${mId}" style="width:20px;height:20px;border-radius:4px;background:#166a62;color:#fff;font-weight:800" aria-label="增加${mat.name}">+</button>
                </div>
              `;
            }).join('')}
            <button type="button" class="btn btn-wood btn-sm" id="wf-undo-slot" style="min-height:26px;font-size:10.5px;padding:2px 7px" ${undoStack.length === 0 ? 'disabled' : ''}>↩ 撤回</button>
            <button type="button" class="btn btn-wood btn-sm" id="wf-save-preset" style="min-height:26px;font-size:10.5px;padding:2px 7px">💾 存方案</button>
          </div>

          ${s.forge.savedPresets.length > 0 ? `
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px">
              ${s.forge.savedPresets.map((pr, pi) => `<button type="button" class="npill" data-load-preset="${pi}" style="min-height:24px;padding:1px 7px;font-size:10.5px">📌 ${pr.name}</button>`).join('')}
            </div>
          ` : ''}

          ${pendingLockConflict ? `
            <div id="wf-lock-conflict-box" style="padding:7px 9px;border-radius:7px;background:#fff1d6;border:2px solid #b55422;font-size:11.5px;color:#5c260a;margin-bottom:6px">
              🔒 <b>锁格冲突提示</b>：已锁定第 ${pendingLockConflict.conflictIndices.map((i) => i + 1).join('、')} 格，切至「<b>${pendingLockConflict.label}</b>」会改动锁格材料，请选择：
              <div class="row" style="gap:4px;margin-top:5px">
                <button type="button" class="btn btn-teal btn-sm grow" id="wf-lock-keep" style="min-height:28px;font-size:11px">保留锁格，仅换未锁格</button>
                <button type="button" class="btn btn-crimson btn-sm grow" id="wf-lock-override" style="min-height:28px;font-size:11px">解锁并全套切换</button>
                <button type="button" class="btn btn-wood btn-sm" id="wf-lock-cancel" style="min-height:28px;font-size:11px">取消</button>
              </div>
            </div>
          ` : ''}

          <!-- Real-Time Preview Metrics & F04 Three-Line Separation -->
          <div style="padding:7px 8px;border-radius:7px;background:#fff7e2;border:1.5px solid #9e6b36;font-size:11.5px;line-height:1.45;margin-bottom:6px">
            <div style="display:flex;justify-content:space-between;font-weight:800;color:#2f190c">
              <span>重量 <b data-prev-weight="${metrics.weight}">${metrics.weight}</b></span>
              <span>锋利 <b data-prev-sharp="${metrics.sharpness}">${metrics.sharpness}</b></span>
              <span>韧性 <b data-prev-tough="${metrics.toughness}">${metrics.toughness}</b></span>
              <span>料值 <b data-prev-cost="${metrics.materialCost}">${metrics.materialCost}金</b></span>
            </div>
            ${lastSnap ? `<div style="font-size:10.5px;color:#5e3d21">对比上一炉(${lastSnap.forgeSeq ? `#${lastSnap.forgeSeq} ` : ''}${lastSnap.label}${lastSnap.quenchScore || lastSnap.honeScore ? `·淬${lastSnap.quenchScore}/刃${lastSnap.honeScore}` : ''})：重 ${metrics.weight - lastSnap.weight >= 0 ? '+' : ''}${Number((metrics.weight - lastSnap.weight).toFixed(1))} ｜ 锋利 ${metrics.sharpness - lastSnap.sharpness >= 0 ? '+' : ''}${Number((metrics.sharpness - lastSnap.sharpness).toFixed(1))}</div>` : ''}
            <div style="margin-top:3px" data-hard-verdict="${slipPreviewEval.reason}">
              ${!activeSlip ? '<b>试配参考 · 白羽单（未携带订单）</b><br>' : ''}
              <b>① 硬条件</b>：${slipPreviewEval.eligible ? `<span style="color:#186634">达标${quote ? ' · 总价 ' + quote.total + ' 金' : ''}</span>` : `<span style="color:#a32519">❌ ${WORLD_REASON_TEXT[slipPreviewEval.reason] || slipPreviewEval.reason}</span>`}
              ${quote ? `<div data-order-gap="${quote.gap}" style="color:${quote.gap < 0 ? '#932915' : '#643a26'}">${quote.comparison}</div>` : ''}
              ${quote?.depositText ? `<div data-deposit-balance="${quote.remaining}">${quote.depositText}</div>` : ''}
              ${adjustHints.length ? `<div id="wf-adjust-hint" style="color:#8f2b16;font-weight:700">💡 ${adjustHints[0]}</div>` : ''}
              ${canSwapDown2Steel ? `<button type="button" class="btn btn-teal btn-sm" id="wf-swap-down-btn" style="min-height:26px;font-size:10.5px;margin-top:3px;padding:2px 8px">把 2 份精钢换成轻铁</button>` : ''}
            </div>
            <div data-pref-verdict="${handleChoice}">
              <b>② 偏好</b>：${handleChoice === slipOrder.preferredHandle
                ? `选用${handleCaption(slipOrder, handleChoice)}，达标交件时计入`
                : `已选${HANDLE_LABELS[handleChoice]}，改用${handleCaption(slipOrder, slipOrder.preferredHandle)}`}
            </div>
            <div data-comfort-verdict="${comfort.status}">
              <b>③ 舒适度</b>：${comfort.label}
            </div>
            ${metrics.compositeBonus ? `<div style="color:#145850;font-weight:700">⚙️ ${metrics.compositeBonus.label}</div>` : ''}
            ${metrics.combatWeaknesses.length ? `<div style="color:#9e2a1b;font-weight:700" data-gold-weakness="true">⚠️ ${metrics.combatWeaknesses[0]}</div>` : ''}
            ${missingSources.length ? `<div style="color:#8f2214;font-size:10.5px;font-weight:700" data-missing-source="true">📍 缺料去向：${missingSources.join('；')}（可自由试坯练手，但不可出炉实物）</div>` : ''}
          </div>

          <!-- Profile (Light vs Armor-Piercer, F07), Structure Techniques (F20) & Handle -->
          <div class="row" style="gap:5px;margin-bottom:5px">
            <button type="button" class="btn btn-sm ${profileId === 'light' ? 'btn-teal' : 'btn-wood'} grow" data-prof="light" style="font-size:11px;min-height:30px">单手剑 · 收尖</button>
            <button type="button" class="btn btn-sm ${profileId === 'armorPiercer' ? 'btn-teal' : 'btn-wood'} grow" data-prof="armorPiercer" style="font-size:11px;min-height:30px">双手重剑 · 厚脊</button>
          </div>
          <div class="row" style="gap:5px;margin-bottom:5px">
            <button type="button" class="btn btn-sm ${keepRidge ? 'btn-gold' : 'btn-wood'} grow" id="wf-keep-ridge" style="font-size:11px;min-height:30px">${keepRidge ? '✅ 受力处留脊' : '受力处留脊'}</button>
            <button type="button" class="btn btn-sm ${guardFold === 'inward' ? 'btn-gold' : 'btn-wood'} grow" id="wf-inward-guard" style="font-size:11px;min-height:30px">${guardFold === 'inward' ? '✅ 护手内折避缰' : '护手内折避缰'}</button>
          </div>
          <div class="row" style="gap:5px;margin-bottom:7px">
            <button type="button" class="btn btn-sm ${handleChoice === 'leather' ? 'btn-teal' : 'btn-wood'} grow" data-wh="leather" style="font-size:11px;min-height:30px">${handleCaption(activeSlip, 'leather')}</button>
            <button type="button" class="btn btn-sm ${handleChoice === 'wood' ? 'btn-teal' : 'btn-wood'} grow" data-wh="wood" style="font-size:11px;min-height:30px">${handleCaption(activeSlip, 'wood')}</button>
          </div>

          <div class="row">
            <button type="button" class="btn ${stockAvail.ok ? 'btn-gold' : 'btn-wood'} grow" id="wf-start" data-practice-only="${stockAvail.ok ? 'false' : 'true'}">${stockAvail.ok ? '🔥 点火上砧 · 开始锻打' : '🧪 缺料试坯练手（不可出炉实物）'}</button>
            <button type="button" class="btn btn-wood btn-sm" id="wf-cancel">回铁砧旁</button>
          </div>
        </section>
      `;

      layerEl.querySelector('#wf-close')?.addEventListener('click', closeAll);
      layerEl.querySelector('#wf-cancel')?.addEventListener('click', closeAll);
      layerEl.querySelector('#wf-toggle-slip')?.addEventListener('click', () => {
        sfx.tap();
        mutateWorld((st) => { st.forge.slipCollapsed = !st.forge.slipCollapsed; });
        render();
      });
      layerEl.querySelector('#wf-toggle-alloy')?.addEventListener('click', () => {
        sfx.tap();
        alloyLabOpen = !alloyLabOpen;
        render();
      });
      layerEl.querySelectorAll('[data-smelt-alloy]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const alloyId = btn.getAttribute('data-smelt-alloy');
          const res = smeltAlloyPure(getWorldState().materials, alloyId);
          if (!res.ok) {
            sfx.warn();
            const lackTxt = res.missing.map((m) => `${m.name}缺${m.lack}`).join('、');
            onToast?.(`炼制失败：${lackTxt}`);
            return;
          }
          let smeltedOk = false;
          mutateWorld((st) => {
            const check = smeltAlloyPure(st.materials, alloyId);
            if (!check.ok) return;
            for (const [mId, qty] of Object.entries(check.consumed)) {
              const r = consumeMaterialUnifiedMut(st, mId, qty, { prefer: 'warehouse', reason: `smelt:${alloyId}` });
              if (!r.ok) return;
            }
            addMaterialToWarehouseMut(st, alloyId, check.produced, {
              source: 'alloy_smelt',
              detail: `${check.lineage} → ${check.alloyName}×${check.produced}`,
            });
            if (!st.forge.alloyUnlocked.includes(alloyId)) st.forge.alloyUnlocked.push(alloyId);
            smeltedOk = true;
          });
          if (!smeltedOk) { sfx.warn(); onToast?.('库存不足，炼制失败'); render(); return; }
          sfx.hiss();
          onToast?.(`炼成 ${res.alloyName} ×${res.produced}（消耗 ${res.lineage}，等量守恒）！`);
          render();
        });
      });

      function applyPresetWithLockCheck(label, targetSlots, meta = {}) {
        const conflictIndices = [...lockedSlots].filter((idx) => targetSlots[idx] !== draftSlots[idx]);
        if (conflictIndices.length > 0) {
          pendingLockConflict = { label, targetSlots: [...targetSlots], targetMeta: meta, conflictIndices };
          sfx.warn();
          render();
          return;
        }
        pushUndo();
        draftSlots = [...targetSlots];
        if (meta.profileId) profileId = meta.profileId;
        if (meta.handleChoice) handleChoice = meta.handleChoice;
        if (meta.keepRidge !== undefined) keepRidge = Boolean(meta.keepRidge);
        if (meta.guardFold) guardFold = meta.guardFold;
        if (Array.isArray(meta.lockedSlotIndices)) lockedSlots = new Set(meta.lockedSlotIndices);
        pendingLockConflict = null;
        persistDraft();
        render();
      }

      layerEl.querySelector('#wf-lock-keep')?.addEventListener('click', () => {
        if (!pendingLockConflict) return;
        const { targetSlots, targetMeta } = pendingLockConflict;
        sfx.select();
        pushUndo();
        for (let i = 0; i < 10; i++) {
          if (!lockedSlots.has(i)) draftSlots[i] = targetSlots[i];
        }
        if (targetMeta.profileId) profileId = targetMeta.profileId;
        if (targetMeta.handleChoice) handleChoice = targetMeta.handleChoice;
        if (targetMeta.keepRidge !== undefined) keepRidge = Boolean(targetMeta.keepRidge);
        if (targetMeta.guardFold) guardFold = targetMeta.guardFold;
        pendingLockConflict = null;
        persistDraft();
        onToast?.('已保留全部锁格，仅替换未锁格材料');
        render();
      });

      layerEl.querySelector('#wf-lock-override')?.addEventListener('click', () => {
        if (!pendingLockConflict) return;
        const { targetSlots, targetMeta, conflictIndices } = pendingLockConflict;
        sfx.select();
        pushUndo();
        for (const idx of conflictIndices) lockedSlots.delete(idx);
        draftSlots = [...targetSlots];
        if (targetMeta.profileId) profileId = targetMeta.profileId;
        if (targetMeta.handleChoice) handleChoice = targetMeta.handleChoice;
        if (targetMeta.keepRidge !== undefined) keepRidge = Boolean(targetMeta.keepRidge);
        if (targetMeta.guardFold) guardFold = targetMeta.guardFold;
        if (Array.isArray(targetMeta.lockedSlotIndices)) lockedSlots = new Set(targetMeta.lockedSlotIndices);
        pendingLockConflict = null;
        persistDraft();
        onToast?.('已解锁冲突格并应用完整方案');
        render();
      });

      layerEl.querySelector('#wf-lock-cancel')?.addEventListener('click', () => {
        sfx.tap();
        pendingLockConflict = null;
        render();
      });

      layerEl.querySelectorAll('[data-plan]').forEach(button => {
        button.addEventListener('click', () => {
          const plan = plans.find(r => r.id === button.dataset.plan);
          if (!plan || pendingLockConflict) return;
          sfx.select();
          applyPresetWithLockCheck(plan.name, plan.slots);
        });
      });

      layerEl.querySelectorAll('[data-wb]').forEach((el) => {
        el.addEventListener('click', () => {
          sfx.select();
          const k = el.getAttribute('data-wb');
          if (k === 'light') applyPresetWithLockCheck('2钢8铁', expandRecipeToSlots({ iron: 8, steel: 2 }), { profileId: 'light' });
          else if (k === 'steel4') applyPresetWithLockCheck('4钢6铁', expandRecipeToSlots({ iron: 6, steel: 4 }), { profileId: 'light' });
          else if (k === 'heavy') applyPresetWithLockCheck('6钢4铁', expandRecipeToSlots({ iron: 4, steel: 6 }), { profileId: 'armorPiercer' });
          else if (k === 'iron') applyPresetWithLockCheck('10铁', expandRecipeToSlots({ iron: 10 }), { profileId: 'light' });
        });
      });

      layerEl.querySelectorAll('[data-slot-lock]').forEach((el) => {
        el.addEventListener('click', () => {
          sfx.tap();
          const idx = Number(el.getAttribute('data-slot-lock'));
          pushUndo();
          if (lockedSlots.has(idx)) lockedSlots.delete(idx);
          else lockedSlots.add(idx);
          persistDraft();
          render();
        });
      });

      layerEl.querySelectorAll('[data-mat-add]').forEach((el) => {
        el.addEventListener('click', () => {
          const matId = el.getAttribute('data-mat-add');
          // Prefer replacing unlocked filler 'iron' first (so adding two specialty materials doesn't overwrite the first!),
          // otherwise replace the last unlocked slot that isn't already `matId`!
          let replaceIdx = -1;
          if (matId !== 'iron') {
            for (let i = 9; i >= 0; i--) {
              if (!lockedSlots.has(i) && draftSlots[i] === 'iron') { replaceIdx = i; break; }
            }
          }
          if (replaceIdx < 0) {
            for (let i = 9; i >= 0; i--) {
              if (!lockedSlots.has(i) && draftSlots[i] !== matId) { replaceIdx = i; break; }
            }
          }
          if (replaceIdx < 0) {
            onToast?.('所有未锁定格均已是该材料（可点击格子解锁）');
            return;
          }
          sfx.select();
          pushUndo();
          draftSlots[replaceIdx] = matId;
          persistDraft();
          render();
        });
      });

      layerEl.querySelectorAll('[data-mat-sub]').forEach((el) => {
        el.addEventListener('click', () => {
          const matId = el.getAttribute('data-mat-sub');
          let replaceIdx = -1;
          for (let i = 9; i >= 0; i--) {
            if (!lockedSlots.has(i) && draftSlots[i] === matId) { replaceIdx = i; break; }
          }
          if (replaceIdx < 0) return;
          sfx.tap();
          pushUndo();
          draftSlots[replaceIdx] = matId === 'iron' ? 'steel' : 'iron';
          persistDraft();
          render();
        });
      });

      layerEl.querySelector('#wf-swap-down-btn')?.addEventListener('click', () => {
        sfx.select();
        pushUndo();
        let swapped = 0;
        for (let i = 9; i >= 0 && swapped < 2; i--) {
          if (!lockedSlots.has(i) && draftSlots[i] === 'steel') {
            draftSlots[i] = 'iron';
            swapped += 1;
          }
        }
        persistDraft();
        onToast?.(`已换下 ${swapped} 份精钢改为轻铁（重降为 ${getMetrics().weight}）`);
        render();
      });

      layerEl.querySelector('#wf-undo-slot')?.addEventListener('click', () => {
        if (undoStack.length === 0) return;
        sfx.tap();
        const prev = undoStack.pop();
        draftSlots = prev.slots;
        lockedSlots = new Set(prev.locks);
        ({profileId, handleChoice, keepRidge, guardFold} = prev);
        pendingLockConflict = null;
        persistDraft();
        render();
      });

      layerEl.querySelector('#wf-save-preset')?.addEventListener('click', () => {
        sfx.stamp();
        const m = getMetrics();
        const hShort = handleChoice === 'leather' ? '皮' : '木';
        const presetName = `方案#${s.forge.savedPresets.length + 1}(重${m.weight}锋${m.sharpness}·${hShort})`;
        mutateWorld((st) => {
          st.forge.savedPresets.push({
            name: presetName,
            slots: [...draftSlots],
            lockedSlotIndices: [...lockedSlots],
            profileId,
            handleChoice,
            keepRidge,
            guardFold,
          });
        });
        onToast?.(`已保存个人配料方案「${presetName}」（含柄、轮廓与结构）`);
        render();
      });

      layerEl.querySelectorAll('[data-load-preset]').forEach((b) => {
        b.addEventListener('click', () => {
          const pr = getWorldState().forge.savedPresets[Number(b.getAttribute('data-load-preset'))];
          if (!pr) return;
          sfx.select();
          applyPresetWithLockCheck(pr.name, pr.slots, {
            profileId: pr.profileId || 'light',
            handleChoice: pr.handleChoice || 'leather',
            keepRidge: !!pr.keepRidge,
            guardFold: pr.guardFold || 'standard',
            lockedSlotIndices: Array.isArray(pr.lockedSlotIndices) ? pr.lockedSlotIndices : undefined,
          });
        });
      });

      function editCraft(change) {
        sfx.select();
        pushUndo();
        change();
        persistDraft();
        render();
      }
      layerEl.querySelectorAll('[data-prof]').forEach(el => el.addEventListener('click', () => {
        if (profileId !== el.dataset.prof) editCraft(() => { profileId = el.dataset.prof; });
      }));
      layerEl.querySelectorAll('[data-wh]').forEach(el => el.addEventListener('click', () => {
        if (handleChoice !== el.dataset.wh) editCraft(() => { handleChoice = el.dataset.wh; });
      }));
      layerEl.querySelector('#wf-keep-ridge')?.addEventListener('click', () =>
        editCraft(() => { keepRidge = !keepRidge; }));
      layerEl.querySelector('#wf-inward-guard')?.addEventListener('click', () =>
        editCraft(() => { guardFold = guardFold === 'inward' ? 'standard' : 'inward'; }));
      layerEl.querySelector('#wf-start')?.addEventListener('click', () => { persistDraft(); sfx.hiss(); startAnvil(); });
      return;
    }

    if (phase === 'anvil' && openBench) {
      if (!bench) mountBench(activeSlip);
      return;
    }

    if (phase === 'anvil') {
      const prof = getProfile();
      const tech = getLiveTechnique();
      const showQuench = s.forge.quenchUnlocked;
      const showHone = s.forge.honeUnlocked;

      layerEl.innerHTML = `
        <section class="parchment wf-anvil" data-learning="${!s.forge.firstIronDone}" role="dialog" aria-modal="true" aria-label="铁砧三段锻打">
          <div class="wf-heat">
          <div class="sheet-head">
            <h2>${s.forge.firstIronDone ? prof.name : '三段锻打'}（重 ${metrics.weight}）</h2>
            <div class="row" style="gap:5px">
              <button type="button" class="btn btn-wood btn-sm" id="wf-help">? 帮助</button>
              <button type="button" class="sheet-close" id="wf-close" aria-label="退出锻打">✕</button>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px;color:#4a2b17">
            <span>火温：<b id="wf-temp">${Math.round(sim.temp)}°</b></span>
            <span>轮廓贴合：<b id="wf-fit">${tech.fit}%</b>（≥65% 成形）</span>
            <span>暴击：<b>${Math.round(tech.craftCritRate * 100)}% / ${tech.craftCritMult}×</b></span>
          </div>
          <canvas id="wf-cv" width="380" height="148" style="width:100%;height:auto;display:block;border-radius:8px;border:2px solid #2b180e;background:#251712"></canvas>
          <div id="wf-geo-line" style="font-size:10.5px;color:#145850;font-weight:700;margin-top:4px">${tech.balanceTag} · ${tech.thicknessTag} · ${tech.edgeTag}</div>
          </div>
          <div class="wf-controls">
          <div id="wf-next-tip" style="font-size:11px;color:#7a3e14;background:#fff4d4;padding:4px 7px;border-radius:5px;margin:4px 0;border:1px solid #d4a04e">💡 ${tech.nextHammerTip}</div>
          <div id="wf-info" style="font-size:11px;color:#5a371e;margin-bottom:5px">${sim.lastInfo}</div>

          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:6px">
            ${[0, 1, 2].map((i) => `
              <button type="button" class="btn btn-wood btn-sm wf-seg" data-seg="${i}" style="flex-direction:column;min-height:44px">
                <span>${SEG_NAMES[i]}</span>
                <small style="font-size:10px;opacity:0.85">点按/蓄力</small>
              </button>
            `).join('')}
          </div>

          ${showQuench || showHone ? `
            <div class="row" style="gap:5px;margin-bottom:6px">
              ${showQuench ? `<button type="button" class="btn btn-sm ${sim.quenchScore > 0 ? 'btn-teal' : 'btn-wood'} grow" id="wf-quench">💧 淬火控温${sim.quenchScore > 0 ? `(${sim.quenchScore}分)` : ''}</button>` : ''}
              ${showHone ? `<button type="button" class="btn btn-sm ${sim.honeScore > 0 ? 'btn-teal' : 'btn-wood'} grow" id="wf-hone">✨ 精磨开刃${sim.honeScore > 0 ? `(${sim.honeScore}分)` : ''}</button>` : ''}
            </div>
          ` : ''}

          <div class="row" style="gap:5px">
            <button type="button" class="btn btn-wood btn-sm" id="wf-reheat">🔥 回炉</button>
            <button type="button" class="btn btn-wood btn-sm" id="wf-correct">🔧 纠偏</button>
            <button type="button" class="btn btn-wood btn-sm" id="wf-anvil-abandon">放弃本炉</button>
            <button type="button" class="btn btn-gold grow" id="wf-finish">收锤压印</button>
          </div>
          ${helpOpen ? `
            <div style="margin-top:8px;padding:8px;border-radius:7px;background:#fff4d8;border:1.5px solid #b4782e;font-size:11.5px">
              <b>冷却已暂停。</b>轻点修形，长按延展。敲薄了就纠偏，火暗了就回炉。想减轻剑身，请回去换料。
              <button type="button" class="btn btn-teal btn-sm" id="wf-help-ok" style="margin-top:5px;width:100%">继续锻打</button>
            </div>
          ` : ''}
          </div>
        </section>
      `;

      layerEl.querySelector('#wf-close')?.addEventListener('click', closeAll);
      layerEl.querySelector('#wf-help')?.addEventListener('click', () => { helpOpen = !helpOpen; render(); });
      layerEl.querySelector('#wf-help-ok')?.addEventListener('click', () => { helpOpen = false; render(); });
      layerEl.querySelector('#wf-reheat')?.addEventListener('click', () => { sfx.hiss(); sim.temp = 100; sim.reheats += 1; persistDraft(); onToast?.('已回炉暖透 100°'); });
      layerEl.querySelector('#wf-correct')?.addEventListener('click', () => { applyCorrect(); });
      layerEl.querySelector('#wf-anvil-abandon')?.addEventListener('click', () => {
        sfx.tap();
        phase = 'setup';
        mutateWorld((st) => { st.forge.draftSlots = null; st.forge.draftState = null; });
        onToast?.('已主动放弃本炉（未扣材料，可重新配料）');
        closeAll({ skipPersist: true });
      });
      layerEl.querySelector('#wf-quench')?.addEventListener('click', () => {
        sfx.quench();
        const distFromIdeal = Math.abs(sim.temp - 78);
        sim.quenchScore = Math.max(55, Math.min(98, Math.round(98 - distFromIdeal * 0.85)));
        const wasHoneLocked = !getWorldState().forge.honeUnlocked;
        if (wasHoneLocked) {
          // R12 Stage 2 teaching: completing Quench unlocks Honing cleanly with clear reason!
          mutateWorld((st) => { st.forge.honeUnlocked = true; });
        }
        persistDraft();
        onToast?.(wasHoneLocked
          ? `淬火控温 ${sim.quenchScore} 分！刃体已定硬，现开放【✨ 精磨开刃】以调校暴击与刃角`
          : `淬火控温完成（${sim.quenchScore} 分 · 实战耐久提升）`);
        render();
      });
      layerEl.querySelector('#wf-hone')?.addEventListener('click', () => {
        sfx.drawSword();
        const techNow = getLiveTechnique();
        sim.honeScore = Math.max(60, Math.min(98, Math.round(58 + techNow.fit * 0.4)));
        persistDraft();
        onToast?.(`开刃精磨完成（${sim.honeScore} 分 · 暴击率与暴伤提升）`);
        render();
      });
      layerEl.querySelector('#wf-finish')?.addEventListener('click', () => {
        if (!getLiveTechnique().formed) onUnformed?.();
        phase = 'stamp';
        persistDraft();
        render();
      });

      layerEl.querySelectorAll('.wf-seg').forEach((btn) => {
        const seg = Number(btn.getAttribute('data-seg'));
        const owns = e => charge?.id === e.pointerId && charge.button === btn;
        const outside = e => {
          const rect = btn.getBoundingClientRect();
          return e.clientX < rect.left || e.clientX > rect.right ||
                 e.clientY < rect.top || e.clientY > rect.bottom;
        };
        btn.addEventListener('pointerdown', e => {
          e.preventDefault();
          if (helpOpen || charge || e.button !== 0 || !e.isPrimary) return;
          const caption = btn.querySelector('small');
          charge = {id:e.pointerId, button:btn, caption, seg,
                    info:layerEl.querySelector('#wf-info'), start:performance.now()};
          showPower('light');
        });
        // Touch has implicit pointer capture. A thumb sliding off the key
        // won't necessarily send a pointerleave until after pointerup.
        btn.addEventListener('pointermove', e => {
          if (owns(e) && outside(e)) cancelStrike();
        });
        btn.addEventListener('pointerup', e => {
          if (!owns(e)) return;
          const heavy = performance.now() - charge.start >= heavyMs;
          cancelStrike();
          if (!outside(e)) applyStrike(seg, heavy ? 'heavy' : 'light');
        });
        for (const event of ['pointercancel', 'pointerleave', 'lostpointercapture']) {
          btn.addEventListener(event, e => { if (owns(e)) cancelStrike(); });
        }
      });

      const cv = layerEl.querySelector('#wf-cv');
      const ctx = cv && (forgeContext?.(cv) ?? cv.getContext('2d'));
      let lastT = performance.now();
      function tick(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
        lastT = now;
        if (charge && charge.button.dataset.power === 'light' && now - charge.start >= heavyMs) {
          showPower('heavy');
        }
        if (!helpOpen && !document.hidden) {
          sim.temp = Math.max(22, sim.temp - 3.6 * dt);
          const tempEl = layerEl.querySelector('#wf-temp');
          if (tempEl) tempEl.textContent = `${Math.round(sim.temp)}°`;
        }
        if (ctx) {
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.fillStyle = '#251712';
          ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.fillStyle = '#535864';
          ctx.fillRect(36, 46, 308, 66);

          const p = getProfile();
          const cx0 = 66;
          const cy0 = 79;
          const curHalf = sim.w.map((v) => v * 1.15);
          const glowCol = sim.temp >= 70 ? '#ffbc48' : sim.temp >= 45 ? '#e0672b' : '#7a5244';
          ctx.fillStyle = glowCol;
          ctx.strokeStyle = '#1b0f0a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx0, cy0 - curHalf[0]);
          ctx.lineTo(cx0 + sim.len * 0.45, cy0 - curHalf[1]);
          ctx.lineTo(cx0 + sim.len * 0.82, cy0 - curHalf[2]);
          ctx.lineTo(cx0 + sim.len, cy0);
          ctx.lineTo(cx0 + sim.len * 0.82, cy0 + curHalf[2]);
          ctx.lineTo(cx0 + sim.len * 0.45, cy0 + curHalf[1]);
          ctx.lineTo(cx0, cy0 + curHalf[0]);
          ctx.closePath();
          ctx.fill(); ctx.stroke();

          // Target dashed silhouette (Light vs Armor-Piercer clearly distinct!)
          const tHalf = p.targetW.map((v) => v * 1.15);
          ctx.strokeStyle = 'rgba(255, 245, 200, 0.85)';
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cx0, cy0 - tHalf[0]);
          ctx.lineTo(cx0 + p.targetLen * 0.45, cy0 - tHalf[1]);
          ctx.lineTo(cx0 + p.targetLen * 0.82, cy0 - tHalf[2]);
          ctx.lineTo(cx0 + p.targetLen, cy0);
          ctx.lineTo(cx0 + p.targetLen * 0.82, cy0 + tHalf[2]);
          ctx.lineTo(cx0 + p.targetLen * 0.45, cy0 + tHalf[1]);
          ctx.lineTo(cx0, cy0 + tHalf[0]);
          ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);

          for (let i = sim.sparks.length - 1; i >= 0; i--) {
            const sp = sim.sparks[i];
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy += 220 * dt;
            sp.life -= dt;
            if (sp.life <= 0) { sim.sparks.splice(i, 1); continue; }
            ctx.fillStyle = '#ffe570';
            ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2); ctx.fill();
          }
        }
        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
      return;
    }

    if (phase === 'stamp') {
      const tech = getLiveTechnique();
      const stockAvail = checkForgeMaterialAvailability(s.materials, metrics.counts);
      const canStampReal = tech.formed && stockAvail.ok;
      const willDiscover = canStampReal ? checkHiddenPatternDiscovery({ metrics, technique: tech, keepRidge, guardFold }) : null;
      const blockReason = !stockAvail.ok ? 'insufficient_materials' : (!tech.formed ? 'unformed' : '');
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="起名与压下炉印">
          <div class="sheet-head">
            <h2>收锤核验 · 压下「${s.smith.name}·${s.smith.makerMark}」</h2>
            <button type="button" class="sheet-close" id="wf-close">✕</button>
          </div>
          <p style="font-size:12px;line-height:1.5;color:#4a2b17;margin:0 0 7px">
            贴合度 <b>${tech.fit}%</b>（${tech.formed ? '✅ 已成形' : '⚠️ 未成形（需 ≥ 65%）'}）｜重 <b>${tech.finalWeight}</b> · 暴击 <b>${Math.round(tech.craftCritRate * 100)}% / ${tech.craftCritMult}×</b> · 耐久 <b>${tech.durability}</b><br>
            ${willDiscover ? `<b style="color:#145e56">✨ 炉火微暗，刃脊浮现未知反向双翼轮廓……</b>` : '压印会用掉这十份材料，剑上会留下你的名字。'}
          </p>

          ${!stockAvail.ok ? `
            <div data-stamp-blocked="insufficient_materials" style="padding:7px 9px;border-radius:7px;background:#fde9e4;border:1.5px solid #b53224;font-size:11.5px;color:#6e1a12;margin-bottom:8px">
              ❌ <b>库存不足，禁止无料出炉成品</b>（本次仅为试坯练手，未扣料、未生成货品、未记收据）：<br>
              ${stockAvail.missing.map((m) => `• <b>${m.name}</b> 缺 ${m.lack} 份（现有 ${m.have}/${m.need} · 来源：${m.sourceHint}）`).join('<br>')}
            </div>
          ` : (!tech.formed ? `
            <div data-stamp-blocked="unformed" style="padding:7px 9px;border-radius:7px;background:#fff1d6;border:1.5px solid #b4741e;font-size:11.5px;color:#66390b;margin-bottom:8px">
              <b>剑坯还没成形。</b>点「再敲两锤」，贴合度达到 65% 就能压印。材料还在。
            </div>
          ` : '')}

          <!-- F23: Preset-Word Weapon Naming (independent of 24+24 smith names, zero free input!) -->
          <div style="padding:6px 8px;border-radius:7px;background:rgba(56,33,21,0.07);margin-bottom:8px;font-size:11px">
            <b>给剑取名（可跳过）</b>：<b>${namePrefix && nameSuffix ? `${namePrefix}·${nameSuffix}` : '自动按剑型命名'}</b>
            <div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:4px">
              ${WEAPON_NAME_PREFIXES.slice(0, 4).map((w) => `<button type="button" class="npill ${namePrefix === w ? 'on' : ''}" data-np="${w}" style="min-height:24px;padding:1px 6px;font-size:10.5px">${w}</button>`).join('')}
              <span style="align-self:center">＋</span>
              ${WEAPON_NAME_SUFFIXES.slice(0, 4).map((w) => `<button type="button" class="npill ${nameSuffix === w ? 'on' : ''}" data-ns="${w}" style="min-height:24px;padding:1px 6px;font-size:10.5px">${w}</button>`).join('')}
            </div>
          </div>

          <div class="row" style="gap:5px;margin-bottom:5px">
            <button type="button" class="btn btn-wood btn-sm" id="wf-back-anvil">再敲两锤</button>
            <button type="button" class="btn btn-wood btn-sm" id="wf-back-setup">换配料方</button>
            <button type="button" class="btn btn-wood btn-sm" id="wf-abandon-blank">放弃本炉</button>
          </div>
          <div class="row">
            <button type="button" class="btn btn-crimson grow" id="wf-do-stamp" data-block-reason="${blockReason}" ${canStampReal ? '' : 'disabled'}>
              ${canStampReal ? '🔨 压下炉印，出炉' : (!stockAvail.ok ? '缺料不可出炉（请换方或采买）' : '未成形不可出炉（请继续修形）')}
            </button>
          </div>
        </section>
      `;
      layerEl.querySelector('#wf-close')?.addEventListener('click', closeAll);
      layerEl.querySelector('#wf-back-anvil')?.addEventListener('click', () => { phase = 'anvil'; persistDraft(); render(); });
      layerEl.querySelector('#wf-back-setup')?.addEventListener('click', () => { phase = 'setup'; persistDraft(); render(); });
      layerEl.querySelector('#wf-abandon-blank')?.addEventListener('click', () => {
        sfx.tap();
        phase = 'setup';
        mutateWorld((st) => { st.forge.draftSlots = null; st.forge.draftState = null; });
        onToast?.('已放弃本炉试坯（未扣材料、未生成实物）');
        closeAll({ skipPersist: true });
      });
      layerEl.querySelectorAll('[data-np]').forEach((b) => b.addEventListener('click', () => { sfx.select(); namePrefix = b.getAttribute('data-np'); if (!nameSuffix) nameSuffix = WEAPON_NAME_SUFFIXES[0]; persistDraft(); render(); }));
      layerEl.querySelectorAll('[data-ns]').forEach((b) => b.addEventListener('click', () => { sfx.select(); nameSuffix = b.getAttribute('data-ns'); if (!namePrefix) namePrefix = WEAPON_NAME_PREFIXES[0]; persistDraft(); render(); }));
      layerEl.querySelector('#wf-do-stamp')?.addEventListener('click', () => {
        if (!canStampReal) return;
        finalizeRealItem();
      });
      return;
    }

    // Reveal Phase (F05, F12, F21–F23, R02, R03)
    const realItem = getWorldState().items[forgedItemId];
    const shownGrade = previewReelGrade !== null ? previewReelGrade : realItem.grade;
    const shownGm = GRADE_META[shownGrade] || GRADE_META[0];
    const realGm = GRADE_META[realItem.grade] || GRADE_META[0];
    const checkSlip = activeSlip || getOrderSpecById('whiteFeather');
    const evalRes = evaluateCraftOrder(checkSlip, realItem);
    const finishedQuote = orderQuote(activeSlip, evalRes, realItem.materialCost, s.social?.smallGuild?.depositActive);
    const consignPrice = Math.max(48, Math.round((realItem.materialCost || 80) * 1.15 + realItem.grade * 14));
    const isFreeWarehouse = realItem.formed && realItem.owner === 'warehouse';

    layerEl.innerHTML = `
      <section class="parchment wf-result" role="dialog" aria-modal="true" aria-label="出炉成品">
        <div class="wf-work">
        <div class="sheet-head">
          <h2>出炉 · ${realItem.customName || realItem.label}</h2>
          <button type="button" class="sheet-close" id="wf-close">✕</button>
        </div>

        ${newlyDiscoveredPattern ? `
          <div id="wf-discovery-card" style="padding:7px 9px;border-radius:7px;background:#dff0ee;border:2px solid #166a62;font-size:11.5px;color:#0f4742;margin-bottom:7px">
            ✨ <b>首次发现隐藏剑型「${newlyDiscoveredPattern.name}」</b>（${newlyDiscoveredPattern.subtitle}）！<br>
            已拓印入铁匠手记（记录用料、工艺范围与首任使用者；复做不再刷唯一首发现奖励）。
          </div>
        ` : ''}

        <div style="background:#173934;border:2px solid #e2a944;border-radius:8px;padding:8px;text-align:center;margin-bottom:7px">
          <div style="height:76px;display:flex;align-items:center;justify-content:center">${renderWeaponUnifiedSVG(
            { ...realItem, grade: shownGrade },
            { orientation: 'horizontal', glow: !s.settings.reduceFlash, scaleMode: 'closeup', makerMark: true }
          )}</div>
          <div style="font-size:11px;color:#ffeab2;margin-top:3px" id="wf-reel-caption">
            ${previewReelGrade !== null
              ? `外观预览 · <b>${shownGm.tier}·${shownGm.name}</b>（实物为 ${realGm.tier}·${realGm.name}）`
              : `剑型：<b>${realItem.patternName}</b> ｜ 制造品级：<b>${realGm.tier}·${realGm.name}</b> ｜ 原炉印：<b>${realItem.makerMark}</b>`}
          </div>
          <details id="wf-compare" ${previewReelGrade !== null ? 'open' : ''}>
          <summary style="color:#ffdda0;cursor:pointer;padding:7px 0 2px">对比其他品级的外观</summary>
          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-top:5px">
            ${SWORD_GRADES.map((g) => `
              <button type="button" class="btn btn-sm ${shownGrade === g.grade ? 'btn-gold' : 'btn-wood'}" style="font-size:10px;min-height:26px;padding:2px" data-reel-g="${g.grade}">
                ${g.tier}·${g.name}
              </button>
            `).join('')}
          </div>
          </details>
          ${realItem.history ? `<div class="wf-history">${realItem.history.map((line) => `<span>${line}</span>`).join('')}</div>` : ''}
        </div>
        </div>
        <div class="wf-options">
        ${openBench && isFreeWarehouse ? `<details id="wf-name" ${realItem.customName ? '' : 'open'}><summary>${realItem.customName ? `名字　${realItem.customName}` : '给它取个名字'}</summary>
          <div class="wf-names">${WEAPON_NAME_PREFIXES.map((p) => `<button type="button" class="btn btn-sm ${namePrefix === p ? 'btn-teal' : 'btn-wood'}" data-rename-p="${p}">${p}</button>`).join('')}</div>
          <div class="wf-names">${WEAPON_NAME_SUFFIXES.map((p) => `<button type="button" class="btn btn-sm ${nameSuffix === p ? 'btn-teal' : 'btn-wood'}" data-rename-s="${p}">${p}</button>`).join('')}</div></details>` : ''}

        <div style="font-size:11.5px;padding:6px 8px;border-radius:6px;background:rgba(56,33,21,0.08);margin-bottom:7px;color:#492a16;line-height:1.45">
          重 <b>${realItem.weight}</b> · 锋 <b>${realItem.sharpness}</b> · 韧 <b>${realItem.toughness}</b> · 暴击 <b>${Math.round((realItem.technique?.craftCritRate || 0.03) * 100)}%/${realItem.technique?.craftCritMult || 1.5}×</b> · 耐久 <b>${realItem.technique?.durability || 60}</b>（修 ${realItem.technique?.repairCost || 8}金）<br>
          ${activeSlip ? checkSlip.title + ' · <b>' + WORLD_REASON_TEXT[evalRes.reason] + '</b>' : '自用、上架或寄售，都由你来定。'}
          ${finishedQuote ? `<div data-finished-gap="${finishedQuote.gap}">订单总价 ${finishedQuote.total} 金 · ${finishedQuote.comparison}${finishedQuote.depositText ? '<br>' + finishedQuote.depositText : ''}</div>` : ''}
        </div>

        ${lastTrialReport ? `
          <div id="wf-trial-box" style="padding:6px 8px;border-radius:6px;background:#e4f2de;border:1px solid #2b703d;font-size:11px;color:#1b4726;margin-bottom:7px">
            ⚔️ <b>木桩试刀（${lastTrialReport.wielderName} · 12秒固定序列）</b>：出手 <b>${lastTrialReport.hits}</b> 次（暴击 ${lastTrialReport.crits}）· 总伤 <b>${lastTrialReport.totalDamage}</b> · 余耐久 <b>${lastTrialReport.remainingDurability}/${lastTrialReport.maxDurability}</b> · 预估修费 <b>${lastTrialReport.estimatedRepairGold} 金</b>（已写入手记）
          </div>
        ` : ''}

        ${confirmDest === 'consign:guild' && isFreeWarehouse ? `
          <div style="padding:8px;border-radius:7px;background:#fff4d4;border:2px solid #a83324;margin-bottom:7px;font-size:11.5px">
            确认把「<b>${realItem.customName || realItem.label}</b>」（原炉印：<b>${realItem.makerMark}</b>）以 <b>${consignPrice} 金</b> 交由公会寄售结算？确认后该剑锁定为寄售归属，不可再穿戴、送人或交单。
            <div class="row" style="margin-top:6px">
              <button type="button" class="btn btn-wood btn-sm" id="wf-cancel-consign">取消返回</button>
              <button type="button" class="btn btn-crimson btn-sm grow" id="wf-confirm-consign">确认公会寄售（+${consignPrice} 金）</button>
            </div>
          </div>
        ` : `
          <!-- F05 & R02: 4 Post-Forge Destinations + Quick Sparring Trial -->
          <div class="row" style="gap:5px;margin-bottom:5px">
            <button type="button" class="btn btn-gold btn-sm grow" id="wf-keep-rack">${activeSlip && evalRes.eligible ? '上架，去柜台交单' : '留在货架上'}</button>
            <button type="button" class="btn btn-wood btn-sm" id="wf-quick-trial">⚔️ 试刀录手记</button>
          </div>
          <div class="row" style="gap:5px">
            <button type="button" class="btn btn-teal btn-sm grow" id="wf-equip-self" ${isFreeWarehouse ? '' : 'disabled'}>佩剑自用</button>
            <button type="button" class="btn btn-wood btn-sm grow" id="wf-give-bran" ${isFreeWarehouse ? '' : 'disabled'}>留给布兰</button>
            <button type="button" class="btn btn-crimson btn-sm grow" id="wf-consign-guild" ${isFreeWarehouse ? '' : 'disabled'}>公会寄售(+${consignPrice}金)</button>
          </div>
        `}
        </div>
      </section>
    `;

    layerEl.querySelector('#wf-close')?.addEventListener('click', closeAll);
    layerEl.querySelector('#wf-compare')?.addEventListener('toggle', e => {
      if (e.target.isConnected && !e.target.open && previewReelGrade !== null) {
        previewReelGrade = null;
        render();
      }
    });
    layerEl.querySelectorAll('[data-reel-g]').forEach((el) => {
      el.addEventListener('click', () => {
        sfx.select();
        previewReelGrade = Number(el.getAttribute('data-reel-g'));
        render();
      });
    });

    layerEl.querySelectorAll('[data-rename-p],[data-rename-s]').forEach((b) => b.addEventListener('click', () => {
      sfx.select();
      if (b.dataset.renameP) namePrefix = b.dataset.renameP; else nameSuffix = b.dataset.renameS;
      if (namePrefix && nameSuffix) nameFreshSword(forgedItemId, `${namePrefix}·${nameSuffix}`);
      render();
    }));

    layerEl.querySelector('#wf-quick-trial')?.addEventListener('click', () => {
      sfx.drawSword();
      lastTrialReport = simulateSparringTrial('smith', realItem, { durationSec: 12, seed: 104729, targetArmor: 6 });
      mutateWorld((st) => {
        st.notebook.trials.unshift({ ...lastTrialReport, at: Date.now() });
        if (st.notebook.trials.length > 16) st.notebook.trials.pop();
      });
      onToast?.('试刀数据已写入铁匠手记，可随时对比另一炉手法！');
      render();
    });

    layerEl.querySelector('#wf-keep-rack')?.addEventListener('click', () => {
      onToast?.(`「${realItem.customName || realItem.label}」已存入货架`);
      closeAll();
    });

    layerEl.querySelector('#wf-equip-self')?.addEventListener('click', () => {
      const res = applyItemDestination(forgedItemId, 'equip:smith');
      if (!res.ok) { sfx.warn(); onToast?.('该剑当前不可穿戴'); return; }
      sfx.select();
      onEquipChanged?.();
      onToast?.(`掌柜已亲自佩上「${realItem.customName || realItem.label}」出门！`);
      closeAll();
    });

    layerEl.querySelector('#wf-give-bran')?.addEventListener('click', () => {
      const res = applyItemDestination(forgedItemId, 'equip:bran');
      if (!res.ok) { sfx.warn(); onToast?.('该剑当前不可交给布兰'); return; }
      sfx.select();
      onToast?.(`已把「${realItem.customName || realItem.label}」亲手留给布兰！`);
      closeAll();
    });

    // R02: 2-step Guild consignment confirmation + single atomic idempotent transaction!
    layerEl.querySelector('#wf-consign-guild')?.addEventListener('click', () => {
      if (!isFreeWarehouse) return;
      sfx.tap();
      confirmDest = 'consign:guild';
      render();
    });
    layerEl.querySelector('#wf-cancel-consign')?.addEventListener('click', () => {
      sfx.tap();
      confirmDest = null;
      render();
    });
    layerEl.querySelector('#wf-confirm-consign')?.addEventListener('click', () => {
      if (destLock) return;
      destLock = true;
      const res = applyItemDestination(forgedItemId, 'consign:guild', { price: consignPrice });
      destLock = false;
      if (!res.ok) {
        sfx.warn();
        onToast?.('该剑已锁定或不可重复寄售');
        confirmDest = null;
        render();
        return;
      }
      sfx.coin();
      onToast?.(`已确认送交公会寄售并到账 +${res.paid} 金（原剑已锁定，不可重复交付）`);
      closeAll();
    });
  }

  render();
  return closeAll;
}
