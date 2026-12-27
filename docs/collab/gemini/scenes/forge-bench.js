// Batch 3 (G09–G12): Interactive Anvil Forging Minigame
// - G09: Pinned White Feather slip + 2-steel/8-iron (w12) & 6-steel/4-iron (w16) trial billets
// - G10: Light/Heavy target contours; root/belly/tip tap (light) vs hold-release (heavy); sparks ONLY on hammer contact
// - G11: Cooling, reheat, error correction (over-thin recovery), pause cooling on Help or tab blur/hidden, finish & safe cancel
// - G12: Maker's mark stamp, reveal close-up, Skip Animation (identical outcome), 5-grade showcase reel, handoff to G04

import { getState, updateState } from '../data/store.js';
import { GRADE_META, HANDLE_LABELS } from '../data/preview.js';
import { renderFeatherSwordSVG, SWORD_GRADES } from '../art/weapons.js';
import { getFixtureCache, ensureFeatherFixture } from './feather-order.js';
import { sfx } from '../audio/sfx.js';

let forgeRaf = null;
let visHandler = null;
let blurHandler = null;

export function stopForgeLoop() {
  if (forgeRaf) {
    cancelAnimationFrame(forgeRaf);
    forgeRaf = null;
  }
  if (visHandler) {
    document.removeEventListener('visibilitychange', visHandler);
    visHandler = null;
  }
  if (blurHandler) {
    window.removeEventListener('blur', blurHandler);
    blurHandler = null;
  }
}

export const BILLETS = {
  light: {
    id: 'light',
    title: '两钢八铁 · 轻剑试坯',
    steel: 2,
    iron: 8,
    weight: 12,
    costEst: 92,
    note: '重 12 · 符合莉雅单手拔剑上限（≤12）',
    // Target half-widths [root, belly, tip] & target length
    initW: [24, 23, 19],
    targetW: [14, 12, 6.5],
    initLen: 185,
    targetLen: 256,
  },
  heavy: {
    id: 'heavy',
    title: '六钢四铁 · 重剑试坯',
    steel: 6,
    iron: 4,
    weight: 16,
    costEst: 156,
    note: '重 16 · 超过莉雅上限，适合留给布兰护车',
    initW: [30, 29, 24],
    targetW: [21, 19.5, 11.5],
    initLen: 195,
    targetLen: 274,
  },
};

const SEG_NAMES = ['剑根', '剑腹', '剑尖'];

export async function mountForgeBenchScene(container, hooks = {}) {
  stopForgeLoop();
  const { showToast, navigate } = hooks;
  await ensureFeatherFixture(false);

  // Stage phases: 'setup' (G09) -> 'anvil' (G10-G11) -> 'stamp' (G12) -> 'reveal' (G12)
  let phase = 'setup';
  let billetKey = 'light';
  let handleChoice = 'leather'; // 'leather' | 'wood'
  let demoGradeOverride = null; // null = derived from fit, or 0..4 explicit showcase sample
  let helpOpen = false;
  let tabHiddenPaused = false;

  // Forging simulation state
  const sim = {
    t: 0,
    w: [...BILLETS.light.initW],
    len: BILLETS.light.initLen,
    temp: 98, // 20..100
    reheats: 0,
    strikes: 0,
    corrections: 0,
    lastHitInfo: '短点轻修 · 长按蓄力重锤延展',
    // Active charge gesture
    chargingSeg: -1,
    chargeStart: 0,
    chargeRatio: 0,
    // Hammer strike animation (sparks ONLY on contact!)
    hammer: null, // { seg, power, progress, hitFired, targetX, targetY }
    sparks: [],
    scales: [],
    floats: [],
    // Stamp & Reveal (G12)
    stamped: false,
    revealProgress: 0, // 0 -> 1
    revealDone: false,
    finalResult: null,
  };

  function getBillet() {
    return BILLETS[billetKey];
  }

  function calcFitScore() {
    const b = getBillet();
    let errSum = 0;
    for (let i = 0; i < 3; i++) {
      errSum += Math.abs(sim.w[i] - b.targetW[i]);
    }
    const lenErr = Math.abs(sim.len - b.targetLen) / 14;
    const raw = Math.round(Math.max(25, Math.min(100, 100 - errSum * 3.4 - lenErr * 2.5)));
    return raw;
  }

  function getSegmentStatus(i) {
    const b = getBillet();
    const diff = sim.w[i] - b.targetW[i];
    if (diff > 2.6) return { code: 'thick', text: '偏厚', cls: 'seg-thick' };
    if (diff < -2.2) return { code: 'thin', text: '偏薄·可纠偏', cls: 'seg-thin' };
    return { code: 'good', text: '贴线', cls: 'seg-good' };
  }

  function startAnvil() {
    const b = getBillet();
    sim.w = [...b.initW];
    sim.len = b.initLen;
    sim.temp = 98;
    sim.reheats = 0;
    sim.strikes = 0;
    sim.corrections = 0;
    sim.chargingSeg = -1;
    sim.chargeRatio = 0;
    sim.hammer = null;
    sim.sparks = [];
    sim.scales = [];
    sim.floats = [];
    sim.stamped = false;
    sim.revealProgress = 0;
    sim.revealDone = false;
    sim.finalResult = null;
    sim.lastHitInfo = '点按剑根/剑腹/剑尖轻修，按住蓄力松手重锤延展';
    phase = 'anvil';
    helpOpen = false;
    render();
  }

  /**
   * Queues a hammer swing onto segment `seg` (0=root, 1=belly, 2=tip) with gesture power 'light' | 'heavy'.
   * Sparks and deformation strictly wait until hammer contacts the billet!
   */
  function swingHammer(seg, power = 'light') {
    if (phase !== 'anvil' || helpOpen || sim.hammer) return;
    const segXs = getSegCentersX();
    sim.hammer = {
      seg,
      power,
      progress: 0,
      hitFired: false,
      targetX: segXs[seg],
      targetY: 122,
    };
  }

  function getSegCentersX() {
    const startX = 68;
    return [
      startX + sim.len * 0.2,
      startX + sim.len * 0.52,
      startX + sim.len * 0.84,
    ];
  }

  /**
   * Executes physical deformation ONLY at hammer contact frame!
   * Strictly modifies target segment and immediate neighbor(s) only (G10).
   */
  function applyHammerImpact(seg, power) {
    const b = getBillet();
    const isHeavy = power === 'heavy';
    const heatFactor = sim.temp >= 55 ? 1.0 : sim.temp >= 35 ? 0.62 : 0.35;
    const diff = sim.w[seg] - b.targetW[seg];

    // Primary segment change
    let deltaPrimary = 0;
    if (isHeavy) {
      deltaPrimary = -7.2 * heatFactor;
    } else {
      // Light tap nudges gently toward target (helps fine-tuning & minor recovery)
      deltaPrimary = diff >= 0 ? -Math.min(3.2 * heatFactor, Math.max(1.2, diff * 0.65)) : Math.min(2.2 * heatFactor, Math.abs(diff) * 0.55);
    }

    sim.w[seg] = clamp(sim.w[seg] + deltaPrimary, 3.5, 34);

    // Adjacent segment(s) ONLY (never non-adjacent!)
    const bleed = isHeavy ? -1.4 * heatFactor : -0.35 * heatFactor;
    if (seg - 1 >= 0) sim.w[seg - 1] = clamp(sim.w[seg - 1] + bleed, 3.5, 34);
    if (seg + 1 <= 2) sim.w[seg + 1] = clamp(sim.w[seg + 1] + bleed, 3.5, 34);

    // Blade elongates when hammered hot
    const stretch = (isHeavy ? 14 : 4.5) * heatFactor;
    sim.len = clamp(sim.len + stretch, b.initLen, b.targetLen + 14);
    sim.strikes += 1;

    // Sparks & iron scales spawn ONLY here at contact moment (G10)
    const count = isHeavy ? 20 : 9;
    const segXs = getSegCentersX();
    const cx = segXs[seg];
    const cy = 122;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.1 + Math.random() * 0.8);
      const spd = (isHeavy ? 95 : 50) + Math.random() * (isHeavy ? 110 : 55);
      sim.sparks.push({
        x: cx + (Math.random() - 0.5) * 10,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        life: 0.38 + Math.random() * 0.28,
        hot: sim.temp >= 55,
      });
    }
    if (isHeavy) {
      for (let i = 0; i < 6; i++) {
        sim.scales.push({
          x: cx + (Math.random() - 0.5) * 18,
          y: cy + 8,
          vx: (Math.random() - 0.5) * 55,
          vy: -20 - Math.random() * 30,
          life: 0.55,
        });
      }
    }

    sfx.hammer(isHeavy ? 0.95 : 0.48);

    const newDiff = sim.w[seg] - b.targetW[seg];
    let tag = isHeavy ? '重锤延展' : '轻锤精修';
    if (sim.temp < 45) tag = '铁坯偏凉·建议回炉';
    else if (newDiff < -2.2) tag = `${SEG_NAMES[seg]}敲偏偏薄·可纠偏`;
    else if (Math.abs(newDiff) <= 2.2) tag = `${SEG_NAMES[seg]}贴合轮廓！`;

    sim.lastHitInfo = `${SEG_NAMES[seg]} · ${tag}（当前贴合 ${calcFitScore()}%）`;
    sim.floats.push({ x: cx, y: cy - 22, text: tag, life: 0.9 });
    syncAnvilHUD();
  }

  function applyCorrection() {
    if (phase !== 'anvil' || helpOpen) return;
    const b = getBillet();
    let fixedAny = false;
    for (let i = 0; i < 3; i++) {
      const diff = sim.w[i] - b.targetW[i];
      if (diff < -1.5) {
        // Pull metal back from thicker neighbor / upset edge to restore thickness
        sim.w[i] = Math.min(b.targetW[i], sim.w[i] + Math.max(3.0, Math.abs(diff) * 0.72));
        fixedAny = true;
      } else if (diff > 3.5) {
        sim.w[i] = Math.max(b.targetW[i], sim.w[i] - 2.6);
        fixedAny = true;
      }
    }
    sim.corrections += 1;
    sfx.hammer(0.42);
    sim.lastHitInfo = fixedAny
      ? `厚处补形纠偏完成！当前贴合度 ${calcFitScore()}%`
      : `轮廓已很工整（贴合度 ${calcFitScore()}%），可直接收锤`;
    showToast?.('已用厚处余料补形纠偏');
    syncAnvilHUD();
  }

  function applyReheat() {
    if (phase !== 'anvil' || helpOpen) return;
    sim.temp = 100;
    sim.reheats += 1;
    sfx.hiss();
    sim.lastHitInfo = `第 ${sim.reheats} 次回炉复热完成（100° 亮金温）`;
    showToast?.('已送回炉膛暖透，温度恢复 100°');
    syncAnvilHUD();
  }

  function buildFinalResult(gradeOverride = null) {
    const s = getState();
    const b = getBillet();
    const fit = calcFitScore();
    const shapeOk = fit >= 65;

    // Default showcase grade from fit, OR explicit showcase sample (G12)
    let derivedGrade = fit >= 94 ? 2 : fit >= 80 ? 1 : 0;
    const grade = gradeOverride !== null ? gradeOverride : derivedGrade;

    // Evaluate against ../feather.json order cleanly (NO fake receipts for heavy or failed shape!)
    const fixture = getFixtureCache();
    const order = fixture?.order || { maxWeight: 12, minSteel: 2, preferredHandle: 'leather', baseGold: 126, tipGold: 12 };
    let expected;
    if (b.weight > order.maxWeight) {
      expected = { eligible: false, reason: 'tooHeavy', base: 0, tip: 0, total: 0 };
    } else if (b.steel < order.minSteel) {
      expected = { eligible: false, reason: 'needSteel', base: 0, tip: 0, total: 0 };
    } else if (!shapeOk) {
      // Fix #07: Unformed light sword reports `unformed`, NEVER `tooHeavy`!
      expected = { eligible: false, reason: 'unformed', base: 0, tip: 0, total: 0 };
    } else {
      const tip = handleChoice === order.preferredHandle ? order.tipGold : 0;
      expected = { eligible: true, reason: 'ok', base: order.baseGold, tip, total: order.baseGold + tip };
    }

    const gm = GRADE_META[grade] || GRADE_META[0];
    const hLabel = HANDLE_LABELS[handleChoice] || '木柄';

    return {
      id: `forged-${billetKey}-${handleChoice}-g${grade}-${Date.now().toString().slice(-4)}`,
      label: `手打${b.steel}钢${b.iron}铁 · ${gm.tier}${hLabel}剑`,
      billetKey,
      fit,
      shapeOk,
      grade,
      isShowcaseSample: gradeOverride !== null,
      strikes: sim.strikes,
      reheats: sim.reheats,
      corrections: sim.corrections,
      makerMark: `${s.smith.name}·${s.smith.makerMark}`,
      item: {
        kind: 'sword',
        status: 'free',
        weight: b.weight,
        steel: b.steel,
        handle: handleChoice,
        grade,
        formed: shapeOk,
        makerMark: `${s.smith.name}·${s.smith.makerMark}`,
      },
      expected,
    };
  }

  function finishForgingToStamp() {
    if (phase !== 'anvil') return;
    sfx.hiss();
    sim.finalResult = buildFinalResult(demoGradeOverride);
    sim.stamped = false;
    phase = 'stamp';
    render();
  }

  function pressMakerStamp() {
    if (phase !== 'stamp') return;
    sfx.stamp();
    sim.stamped = true;
    const s = getState();
    sim.revealProgress = s.skipAnim || s.reduceFlash ? 1 : 0;
    sim.revealDone = sim.revealProgress >= 1;
    phase = 'reveal';
    render();
  }

  function skipRevealAnim() {
    if (phase !== 'reveal') return;
    sim.revealProgress = 1;
    sim.revealDone = true;
    sfx.bell();
    render();
  }

  function syncAnvilHUD() {
    const fit = calcFitScore();
    const fitEl = container.querySelector('#fg-fit');
    const tempEl = container.querySelector('#fg-temp');
    const tempBar = container.querySelector('#fg-temp-bar');
    const infoEl = container.querySelector('#fg-info');
    if (fitEl) fitEl.textContent = `${fit}%`;
    if (tempEl) tempEl.textContent = `${Math.round(sim.temp)}°`;
    if (tempBar) {
      tempBar.style.width = `${Math.round(sim.temp)}%`;
      tempBar.className = sim.temp >= 65 ? 'tbar-hot' : sim.temp >= 40 ? 'tbar-warm' : 'tbar-cold';
    }
    if (infoEl) infoEl.textContent = sim.lastHitInfo;

    for (let i = 0; i < 3; i++) {
      const st = getSegmentStatus(i);
      const badge = container.querySelector(`#seg-st-${i}`);
      if (badge) {
        badge.textContent = st.text;
        badge.className = `seg-badge ${st.cls}`;
      }
    }
  }

  function render() {
    stopForgeLoop();
    const s = getState();
    const b = getBillet();

    container.innerHTML = `
      <div class="scene-pad">
        <!-- G09: Pinned Mini Order Slip on Workbench -->
        <section class="parchment pinned-slip" aria-label="钉在工作台的白羽小票">
          <span class="slip-pin" aria-hidden="true"></span>
          <div class="ps-row">
            <strong>📌 工作台小票 · 莉雅（单手拔剑）</strong>
            <span class="req-tag">重 ≤ 12</span>
            <span class="req-tag">钢 ≥ 2</span>
            <span class="req-tag pref">偏皮缠柄 +12金</span>
          </div>
        </section>

        ${phase === 'setup' ? renderSetupHTML(b) : ''}
        ${phase === 'anvil' ? renderAnvilHTML(b) : ''}
        ${phase === 'stamp' ? renderStampHTML() : ''}
        ${phase === 'reveal' ? renderRevealHTML() : ''}
      </div>

      ${helpOpen ? renderHelpOverlayHTML() : ''}
    `;

    if (phase === 'setup') wireSetupEvents();
    if (phase === 'anvil') wireAnvilEvents();
    if (phase === 'stamp') wireStampEvents();
    if (phase === 'reveal') wireRevealEvents();

    container.querySelector('#btn-close-help')?.addEventListener('click', () => {
      sfx.tap();
      helpOpen = false;
      render();
    });
  }

  function renderSetupHTML(b) {
    return `
      <section class="parchment preview-card" aria-label="挑选试坯与剑柄">
        <h3 class="serif" style="font-size:15.5px;margin-bottom:7px">① 挑选试坯（对比重量 12 与 16）</h3>
        <div class="billet-grid">
          ${Object.values(BILLETS).map((bl) => `
            <button type="button" class="billet-card ${billetKey === bl.id ? 'on' : ''}" data-billet="${bl.id}" aria-pressed="${billetKey === bl.id ? 'true' : 'false'}">
              <strong>${bl.title}</strong>
              <div class="bl-stats">
                <span class="req-tag">重量 ${bl.weight}</span>
                <span class="req-tag">精钢 ${bl.steel}</span>
                <span class="req-tag">轻铁 ${bl.iron}</span>
              </div>
              <small>${bl.note}</small>
              <span class="bl-cost">材料参考估值 ${bl.costEst} 金（试玩数据）</span>
            </button>
          `).join('')}
        </div>

        <h3 class="serif" style="font-size:14.5px;margin:10px 0 6px">② 选择剑柄（决定是否触发小费）</h3>
        <div class="action-row" style="margin-top:0">
          <button type="button" class="btn btn-sm ${handleChoice === 'leather' ? 'btn-teal' : 'btn-wood'}" style="flex:1" data-handle="leather">皮缠柄（合意 +12 金）</button>
          <button type="button" class="btn btn-sm ${handleChoice === 'wood' ? 'btn-teal' : 'btn-wood'}" style="flex:1" data-handle="wood">木柄（合格基础款）</button>
        </div>

        <div class="demo-disclaimer" style="margin-top:9px;margin-bottom:8px">
          ${billetKey === 'light'
            ? '当前选定：<b>两钢八铁轻剑（重 12）</b>。敲贴轻剑目标轮廓后，可带回白羽小票完成 G04 交付。'
            : '当前选定：<b>六钢四铁重剑（重 16）</b>。超重无法交莉雅（不会生成假收据），打好后可留给布兰护车！'}
        </div>

        <div class="action-row">
          <button type="button" class="btn btn-wood btn-sm" id="btn-setup-cancel">回现货架</button>
          <button type="button" class="btn btn-gold" id="btn-start-anvil">点火上砧 · 开始锻打</button>
        </div>
      </section>
    `;
  }

  function renderAnvilHTML(b) {
    const fit = calcFitScore();
    return `
      <!-- Anvil Canvas (G10 + G11) -->
      <section class="anvil-stage" aria-label="铁砧三段锻打画布">
        <div class="anvil-hud">
          <div class="ah-temp">
            <span>火温 <b id="fg-temp">${Math.round(sim.temp)}°</b></span>
            <i class="tbar-wrap"><u id="fg-temp-bar" class="tbar-hot" style="width:${Math.round(sim.temp)}%"></u></i>
          </div>
          <div class="ah-fit">轮廓贴合 <b id="fg-fit">${fit}%</b></div>
          <button type="button" class="ah-help" id="btn-open-help">? 帮助</button>
        </div>
        <canvas id="anvil-cv" width="420" height="224" aria-label="剑根剑腹剑尖三段铁坯与金色目标轮廓"></canvas>
        <div class="bridge-hud-pill" id="fg-info">${sim.lastHitInfo}</div>
      </section>

      <!-- Tactile 3-Segment Tap / Hold Buttons + Reheat / Correct / Finish -->
      <section class="parchment preview-card">
        <div class="seg-pad-grid">
          ${[0, 1, 2].map((i) => {
            const st = getSegmentStatus(i);
            return `
              <button type="button" class="seg-btn" data-seg="${i}">
                <strong>${SEG_NAMES[i]}</strong>
                <span class="seg-badge ${st.cls}" id="seg-st-${i}">${st.text}</span>
                <small>点按轻修 / 长按重锤</small>
              </button>
            `;
          }).join('')}
        </div>

        <div class="action-row" style="margin-top:8px">
          <button type="button" class="btn btn-wood btn-sm" id="btn-reheat">🔥 回炉暖铁</button>
          <button type="button" class="btn btn-wood btn-sm" id="btn-correct">🔧 厚处纠偏</button>
          <button type="button" class="btn btn-gold btn-sm" style="flex:1" id="btn-finish-forge">主动收锤 → 压印</button>
        </div>
        <div class="action-row" style="margin-top:6px">
          <button type="button" class="btn btn-wood btn-sm" style="flex:1" id="btn-anvil-cancel">取消锻打并安全返回</button>
        </div>
      </section>
    `;
  }

  function renderStampHTML() {
    const res = sim.finalResult;
    const s = getState();
    return `
      <section class="parchment preview-card" aria-label="压炉印">
        <h3 class="serif" style="font-size:17px;text-align:center;margin-bottom:6px">收锤定形 · 压上你的炉印</h3>
        <p style="font-size:12.5px;color:#5b3820;text-align:center;margin-bottom:10px">
          轮廓贴合度 <b>${res.fit}%</b> · 敲击 ${res.strikes} 锤 · 回炉 ${res.reheats} 次 · 纠偏 ${res.corrections} 次。<br>
          点击下方把 <b>${s.smith.name}·${s.smith.makerMark}</b> 烙入剑根！
        </p>
        <div class="counter-stage" style="padding:12px;margin-bottom:10px;text-align:center">
          <div style="height:92px">${renderFeatherSwordSVG({
            grade: res.grade,
            handle: handleChoice,
            weight: res.item.weight,
            orientation: 'horizontal',
            glow: false,
            scaleMode: 'closeup',
            makerMark: true,
          })}</div>
        </div>
        <div class="action-row">
          <button type="button" class="btn btn-wood btn-sm" id="btn-stamp-back">再敲两锤</button>
          <button type="button" class="btn btn-crimson" style="flex:1" id="btn-press-stamp">🔨 压下炉印 · 出炉揭晓</button>
        </div>
      </section>
    `;
  }

  function renderRevealHTML() {
    const res = sim.finalResult;
    const shownGrade = demoGradeOverride !== null ? demoGradeOverride : res.grade;
    const gm = GRADE_META[shownGrade] || GRADE_META[0];
    const done = sim.revealDone;
    const canSellLea = res.expected.eligible;

    return `
      <section class="reveal-card grade-bg-${shownGrade} ${done ? 'done' : 'animating'}" aria-label="出炉近景">
        <div class="rv-top">
          <span class="grade-badge ${gm.badge}" data-reveal-grade="${shownGrade}">${gm.tier} · ${gm.name}</span>
          <span class="rv-tag">${demoGradeOverride !== null ? '五品试看片副本（不改真实成品）' : '本次手打成品（试玩数据）'}</span>
          ${!done ? `<button type="button" class="dt-chip" id="btn-skip-reveal" style="background:#3a2216;color:#ffe7a8">跳过动画 ⏭</button>` : ''}
        </div>
        <div class="rv-stage-sword ${done ? 'lit' : ''}">
          ${renderFeatherSwordSVG({
            grade: shownGrade,
            handle: handleChoice,
            weight: res.item.weight,
            orientation: 'horizontal',
            glow: !getState().reduceFlash,
            scaleMode: 'closeup',
            makerMark: true,
          })}
        </div>
        <div class="rv-summary" data-reveal-done="${done ? 'true' : 'false'}">
          <strong>${res.label}</strong>
          <small>炉印：${res.makerMark} ｜ 重量 ${res.item.weight} ｜ 精钢 ${res.item.steel} ｜ 贴合 ${res.fit}%</small>
        </div>

        <!-- G12: Explicit Five-Grade Showcase Reel (sample selector, never mutates real forged item!) -->
        <div class="showcase-strip" aria-label="五品试看片样例切换">
          <span class="sc-label">五品试看片（仅切副本预览，不改成品品级）：</span>
          <div class="sc-btns">
            ${SWORD_GRADES.map((g) => `
              <button type="button" class="sc-btn ${shownGrade === g.grade ? 'on' : ''}" data-demo-grade="${g.grade}">
                ${g.tier}·${g.name}
              </button>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="parchment preview-card">
        <div class="demo-disclaimer" style="margin-bottom:8px">
          ${canSellLea
            ? `✅ 达标试坯！重 ${res.item.weight} ≤ 12 且精钢 ${res.item.steel} ≥ 2，可带回白羽小票以 <b>${res.expected.total} 金</b> 完成 G04 交付。`
            : `⚠️ ${res.item.weight > 12 ? '此为重 16 重剑，超过莉雅单手上限（≤12）' : '轮廓贴合未达合格线（<65%）'}：<b>不会生成假收据</b>。可留给布兰护车，或带回柜台核对拒收原因。`}
        </div>
        <div class="action-row">
          ${canSellLea
            ? `<button type="button" class="btn btn-gold" id="btn-take-to-g04">带回柜台交单（进入 G04）→</button>`
            : `<button type="button" class="btn btn-teal" style="flex:1" id="btn-keep-for-bran">留给布兰护车（西桥）</button>
               <button type="button" class="btn btn-wood btn-sm" id="btn-take-to-g04">放上货架看拒收</button>`}
        </div>
        <div class="action-row" style="margin-top:6px">
          <button type="button" class="btn btn-wood btn-sm" style="flex:1" id="btn-forge-again">再打一把</button>
          <button type="button" class="btn btn-wood btn-sm" id="btn-forge-to-rack">回现货架</button>
        </div>
      </section>
    `;
  }

  function renderHelpOverlayHTML() {
    return `
      <div class="modal-layer" role="dialog" aria-modal="true" aria-label="锻打帮助（已暂停冷却）">
        <div class="parchment modal-card">
          <div class="modal-title">
            <h2>铁砧锻打图解</h2>
            <span class="receipt-seal">冷却已暂停</span>
          </div>
          <ul style="font-size:13px;color:#4a2b17;line-height:1.65;margin-bottom:12px">
            <li>• <b>短点按（轻锤）</b>：小幅精修对应部位，快贴金色虚线时用最稳。</li>
            <li>• <b>按住蓄力松手（重锤）</b>：大幅压薄并向剑尖延展，同时轻微带动邻近一段。</li>
            <li>• <b>敲偏不报废</b>：偏薄后点「厚处纠偏」可把邻近余料补回轮廓。</li>
            <li>• <b>冷却与回炉</b>：铁坯变暗时点「回炉暖铁」恢复 100° 亮金温；打开帮助或切后台绝不偷偷冷却。</li>
          </ul>
          <button type="button" class="btn btn-gold" style="width:100%" id="btn-close-help">知道了 · 继续锻打</button>
        </div>
      </div>
    `;
  }

  function wireSetupEvents() {
    container.querySelectorAll('[data-billet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        billetKey = btn.getAttribute('data-billet');
        render();
      });
    });
    container.querySelectorAll('[data-handle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        handleChoice = btn.getAttribute('data-handle');
        render();
      });
    });
    container.querySelector('#btn-setup-cancel')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('feather-order');
    });
    container.querySelector('#btn-start-anvil')?.addEventListener('click', () => {
      sfx.hiss();
      startAnvil();
    });
  }

  function wireAnvilEvents() {
    const cv = container.querySelector('#anvil-cv');
    const ctx = cv ? cv.getContext('2d') : null;

    // Pause cooling on tab hidden / window blur (G11)
    visHandler = () => { tabHiddenPaused = document.hidden; };
    blurHandler = () => { tabHiddenPaused = true; };
    document.addEventListener('visibilitychange', visHandler);
    window.addEventListener('blur', blurHandler);
    window.addEventListener('focus', () => { tabHiddenPaused = false; }, { once: false });

    function beginCharge(seg) {
      if (phase !== 'anvil' || helpOpen || sim.hammer) return;
      sim.chargingSeg = seg;
      sim.chargeStart = performance.now();
      sim.chargeRatio = 0;
    }

    function releaseCharge(seg) {
      if (sim.chargingSeg !== seg) return;
      const heldMs = performance.now() - sim.chargeStart;
      sim.chargingSeg = -1;
      sim.chargeRatio = 0;
      const power = heldMs >= 240 ? 'heavy' : 'light';
      swingHammer(seg, power);
    }

    function cancelCharge() {
      sim.chargingSeg = -1;
      sim.chargeRatio = 0;
    }

    // Wire 3 tactile segment buttons (supports pointerdown/up/leave/cancel safely for touch & desktop!)
    container.querySelectorAll('.seg-btn').forEach((btn) => {
      const seg = Number(btn.getAttribute('data-seg'));
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        beginCharge(seg);
      });
      btn.addEventListener('pointerup', () => releaseCharge(seg));
      btn.addEventListener('pointerleave', cancelCharge);
      btn.addEventListener('pointercancel', cancelCharge);
    });

    // Also allow tapping/holding directly on the canvas billet segments!
    cv?.addEventListener('pointerdown', (e) => {
      const rect = cv.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * cv.width;
      const seg = cx < 145 ? 0 : cx < 245 ? 1 : 2;
      beginCharge(seg);
    });
    cv?.addEventListener('pointerup', () => {
      if (sim.chargingSeg >= 0) releaseCharge(sim.chargingSeg);
    });
    cv?.addEventListener('pointerleave', cancelCharge);
    cv?.addEventListener('pointercancel', cancelCharge);

    container.querySelector('#btn-open-help')?.addEventListener('click', () => {
      sfx.tap();
      cancelCharge();
      helpOpen = true;
      render();
    });
    container.querySelector('#btn-reheat')?.addEventListener('click', applyReheat);
    container.querySelector('#btn-correct')?.addEventListener('click', applyCorrection);
    container.querySelector('#btn-finish-forge')?.addEventListener('click', finishForgingToStamp);
    container.querySelector('#btn-anvil-cancel')?.addEventListener('click', () => {
      sfx.tap();
      stopForgeLoop();
      navigate?.('feather-order');
      showToast?.('已安全取消锻打，未生成残留物品');
    });

    // Expose test hook for deterministic G10/G11 verification
    container.__forgeAPI = {
      swingHammer,
      getSim: () => ({
        w: [...sim.w],
        len: sim.len,
        temp: sim.temp,
        sparksCount: sim.sparks.length,
        strikes: sim.strikes,
        fit: calcFitScore(),
        helpOpen,
        hammerActive: !!sim.hammer,
      }),
    };

    let last = performance.now();
    function tickAnvil(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      sim.t += dt;

      // Cooling ONLY when not paused by help overlay or hidden tab (G11)
      if (!helpOpen && !tabHiddenPaused && !document.hidden) {
        sim.temp = Math.max(20, sim.temp - 4.2 * dt);
      }

      if (sim.chargingSeg >= 0) {
        sim.chargeRatio = Math.min(1, (now - sim.chargeStart) / 620);
      }

      // Hammer swing animation -> impact fires STRICTLY at contact (progress >= 0.65)
      if (sim.hammer) {
        const speed = sim.hammer.power === 'heavy' ? 3.8 : 5.2;
        sim.hammer.progress += dt * speed;
        if (!sim.hammer.hitFired && sim.hammer.progress >= 0.65) {
          sim.hammer.hitFired = true;
          applyHammerImpact(sim.hammer.seg, sim.hammer.power);
        }
        if (sim.hammer.progress >= 1.15) {
          sim.hammer = null;
        }
      }

      // Particles update
      for (let i = sim.sparks.length - 1; i >= 0; i--) {
        const p = sim.sparks[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) sim.sparks.splice(i, 1);
      }
      for (let i = sim.scales.length - 1; i >= 0; i--) {
        const sc = sim.scales[i];
        sc.x += sc.vx * dt;
        sc.y += sc.vy * dt;
        sc.vy += 220 * dt;
        sc.life -= dt;
        if (sc.life <= 0) sim.scales.splice(i, 1);
      }
      for (let i = sim.floats.length - 1; i >= 0; i--) {
        sim.floats[i].y -= 20 * dt;
        sim.floats[i].life -= dt;
        if (sim.floats[i].life <= 0) sim.floats.splice(i, 1);
      }

      syncAnvilHUD();
      if (ctx) drawAnvilFrame(ctx, cv.width, cv.height, sim, getBillet());
      forgeRaf = requestAnimationFrame(tickAnvil);
    }

    forgeRaf = requestAnimationFrame(tickAnvil);
  }

  function wireStampEvents() {
    container.querySelector('#btn-stamp-back')?.addEventListener('click', () => {
      sfx.tap();
      phase = 'anvil';
      render();
    });
    container.querySelector('#btn-press-stamp')?.addEventListener('click', pressMakerStamp);
  }

  function wireRevealEvents() {
    container.querySelector('#btn-skip-reveal')?.addEventListener('click', skipRevealAnim);

    // Explicit 5-grade demo reel selector (G12)
    // Five-grade showcase reel: pure visual preview ONLY — NEVER mutates real deliverable grade!
    container.querySelectorAll('[data-demo-grade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        demoGradeOverride = Number(btn.getAttribute('data-demo-grade'));
        sim.revealDone = true;
        sim.revealProgress = 1;
        render();
      });
    });

    // Take forged sword back to G04 counter (Fix #05: preserve immutable makerMark from forge time!)
    container.querySelector('#btn-take-to-g04')?.addEventListener('click', () => {
      const res = sim.finalResult;
      if (!res) return;
      sfx.select();
      updateState((st) => {
        // Avoid duplicates
        st.forgedItems = (st.forgedItems || []).filter((x) => x.id !== res.id);
        st.forgedItems.unshift({
          id: res.id,
          label: res.label,
          makerMark: res.makerMark,
          item: { ...res.item, makerMark: res.makerMark },
          expected: res.expected,
        });
        st.feather.selectedCaseId = res.id;
      });
      navigate?.('feather-order');
      showToast?.(res.expected.eligible
        ? `已将「${res.label}」放上柜台，可立即完成 G04 交付！`
        : `已将「${res.label}」放上货架，可核对拒收原因（不会生成假收据）`);
    });

    // Fix #06: Store the ACTUAL forged heavy sword (grade, handle, weight, makerMark) onto `st.bridge.branWeapon`!
    container.querySelector('#btn-keep-for-bran')?.addEventListener('click', () => {
      const res = sim.finalResult;
      sfx.select();
      updateState((st) => {
        st.bridge.route = 'bran';
        st.bridge.cleared = false;
        st.bridge.ropeCut = false;
        if (res) {
          st.bridge.branWeapon = {
            id: res.id,
            label: res.label,
            grade: res.grade,
            handle: res.item.handle,
            weight: res.item.weight,
            steel: res.item.steel,
            makerMark: res.makerMark,
          };
        }
      });
      navigate?.('west-bridge');
      showToast?.(`重剑「${res?.label || '重剑'}」已亲手留给布兰，前往西桥护车！`);
    });

    container.querySelector('#btn-forge-again')?.addEventListener('click', () => {
      sfx.tap();
      demoGradeOverride = null;
      phase = 'setup';
      render();
    });

    container.querySelector('#btn-forge-to-rack')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('feather-order');
    });

    // If reveal animation isn't finished yet, advance cleanly over ~1.1s
    if (!sim.revealDone) {
      let last = performance.now();
      function tickRev(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        sim.revealProgress += dt * 0.9;
        if (sim.revealProgress >= 1) {
          sim.revealProgress = 1;
          sim.revealDone = true;
          sfx.bell();
          render();
          return;
        }
        forgeRaf = requestAnimationFrame(tickRev);
      }
      forgeRaf = requestAnimationFrame(tickRev);
    }
  }

  render();
  return { destroy: stopForgeLoop };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function heatColor(temp) {
  if (temp >= 80) return ['#fff3a8', '#ffb13b', '#e85b1c'];
  if (temp >= 55) return ['#ffd06b', '#f26a22', '#9e2612'];
  if (temp >= 35) return ['#c95932', '#7d291a', '#4d1f18'];
  return ['#7b726e', '#564f4c', '#3b3533'];
}

function drawAnvilFrame(ctx, w, h, sim, billet) {
  ctx.clearRect(0, 0, w, h);

  // Warm forge backdrop
  const bg = ctx.createRadialGradient(90, 40, 12, 160, 110, 290);
  bg.addColorStop(0, 'rgba(255, 132, 42, 0.42)');
  bg.addColorStop(0.55, '#3b241a');
  bg.addColorStop(1, '#1f1411');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Heavy iron anvil silhouette
  ctx.fillStyle = '#47454a';
  ctx.strokeStyle = '#1b1719';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(28, 92);
  ctx.lineTo(355, 92);
  ctx.quadraticCurveTo(398, 95, 406, 122);
  ctx.quadraticCurveTo(395, 148, 345, 152);
  ctx.lineTo(295, 152);
  ctx.lineTo(312, 206);
  ctx.lineTo(74, 206);
  ctx.lineTo(94, 152);
  ctx.lineTo(44, 152);
  ctx.lineTo(28, 126);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Anvil polished top face
  ctx.fillStyle = '#68656c';
  ctx.fillRect(42, 96, 310, 50);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 98, 306, 46);

  const startX = 68;
  const cy = 122;

  // Segment zone dividers & subtle labels
  const segXs = [
    startX + sim.len * 0.2,
    startX + sim.len * 0.52,
    startX + sim.len * 0.84,
  ];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = sim.chargingSeg === i ? 'rgba(255, 205, 86, 0.24)' : 'rgba(255, 240, 210, 0.05)';
    ctx.beginPath();
    ctx.roundRect(segXs[i] - 34, 72, 68, 98, 8);
    ctx.fill();
    ctx.fillStyle = '#e8cfa6';
    ctx.font = '700 11px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(SEG_NAMES[i], segXs[i], 186);
  }

  // Hot iron billet polygon built from 3 segments [root, belly, tip] + current length!
  const [w0, w1, w2] = sim.w;
  const x0 = startX;
  const x1 = startX + sim.len * 0.36;
  const x2 = startX + sim.len * 0.72;
  const xTip = startX + sim.len;

  const hc = heatColor(sim.temp);
  const grad = ctx.createLinearGradient(x0, cy - 28, x0, cy + 28);
  grad.addColorStop(0, hc[2]);
  grad.addColorStop(0.35, hc[1]);
  grad.addColorStop(0.5, hc[0]);
  grad.addColorStop(0.65, hc[1]);
  grad.addColorStop(1, hc[2]);

  ctx.save();
  if (sim.temp >= 65) {
    ctx.shadowColor = 'rgba(255, 136, 38, 0.65)';
    ctx.shadowBlur = 12;
  }
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#2d140c';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x0, cy - w0);
  ctx.lineTo(x1, cy - w1);
  ctx.lineTo(x2, cy - w2);
  ctx.lineTo(xTip, cy);
  ctx.lineTo(x2, cy + w2);
  ctx.lineTo(x1, cy + w1);
  ctx.lineTo(x0, cy + w0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Over-thin cold warning highlight on any over-hammered segment (G11)
  for (let i = 0; i < 3; i++) {
    if (sim.w[i] < billet.targetW[i] - 2.2) {
      ctx.strokeStyle = '#73d4ff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(segXs[i], cy, 15, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Golden dashed target sword contour (G10: light vs heavy template)
  const [tw0, tw1, tw2] = billet.targetW;
  const tx1 = startX + billet.targetLen * 0.36;
  const tx2 = startX + billet.targetLen * 0.72;
  const txTip = startX + billet.targetLen;
  ctx.save();
  ctx.strokeStyle = '#ffe588';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(startX, cy - tw0);
  ctx.lineTo(tx1, cy - tw1);
  ctx.lineTo(tx2, cy - tw2);
  ctx.lineTo(txTip, cy);
  ctx.lineTo(tx2, cy + tw2);
  ctx.lineTo(tx1, cy + tw1);
  ctx.lineTo(startX, cy + tw0);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Tang held by blacksmith tongs on left
  ctx.fillStyle = '#36333a';
  ctx.strokeStyle = '#181417';
  ctx.lineWidth = 2;
  ctx.fillRect(startX - 42, cy - 5, 42, 10);
  ctx.strokeRect(startX - 42, cy - 5, 42, 10);

  // Charge power gauge when holding a segment
  if (sim.chargingSeg >= 0) {
    const gx = segXs[sim.chargingSeg];
    ctx.fillStyle = 'rgba(20,12,8,0.82)';
    ctx.beginPath();
    ctx.roundRect(gx - 30, 44, 60, 14, 7);
    ctx.fill();
    ctx.fillStyle = sim.chargeRatio >= 0.38 ? '#ff8b2b' : '#78d99a';
    ctx.beginPath();
    ctx.roundRect(gx - 28, 46, 56 * sim.chargeRatio, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#fff5d8';
    ctx.font = '700 10px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sim.chargeRatio >= 0.38 ? '重锤蓄力!' : '轻锤', gx, 39);
  }

  // Animated blacksmith hammer swinging onto target segment!
  if (sim.hammer) {
    const p = sim.hammer.progress;
    const isHeavy = sim.hammer.power === 'heavy';
    // Swing down 0..0.65, bounce back 0.65..1.15
    let ang;
    if (p < 0.65) {
      const k = p / 0.65;
      ang = (isHeavy ? -1.35 : -0.82) * (1 - k * k);
    } else {
      const k = (p - 0.65) / 0.5;
      ang = -0.35 * k;
    }
    ctx.save();
    ctx.translate(sim.hammer.targetX + 34, sim.hammer.targetY - 26);
    ctx.rotate(ang);
    // Wooden haft
    ctx.fillStyle = '#8b572e';
    ctx.strokeStyle = '#24140c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-4, -8, 56, 9, 3);
    ctx.fill(); ctx.stroke();
    // Steel hammer head hitting at local (-34, +26) when ang === 0
    ctx.fillStyle = '#4e5563';
    ctx.beginPath();
    ctx.roundRect(-44, 4, 28, 18, 3);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e3aa42';
    ctx.fillRect(-35, 4, 5, 18);
    ctx.restore();
  }

  // Iron scales falling off anvil
  ctx.fillStyle = '#2e2b2f';
  for (const sc of sim.scales) {
    ctx.fillRect(sc.x, sc.y, 4, 2.5);
  }

  // Impact sparks (strictly spawned at hammer contact!)
  for (const sp of sim.sparks) {
    ctx.fillStyle = sp.hot ? '#ffe378' : '#ffb566';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floating feedback words
  for (const fl of sim.floats) {
    ctx.fillStyle = 'rgba(255, 240, 188, 0.95)';
    ctx.font = '800 11.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fl.text, fl.x, fl.y);
  }
}
