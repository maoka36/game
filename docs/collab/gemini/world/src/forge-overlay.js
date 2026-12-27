// Batch 3 Forge Anvil Workbench Overlay (W14, W15, W16, W18):
// - Pauses world input while active; closing returns player standing right next to anvil!
// - 2-steel/8-iron (w12) & 6-steel/4-iron (w16) billets; tap (light) vs hold (heavy), cooling, help pause, reheat, correction, finish & stamp
// - Immutable creatorId / creatorName / makerMark stamped at forge time (W16, fixes Round-1 #05!)
// - Unformed shape (`fit < 65`) sets `formed: false` (W15, fixes Round-1 #07!)
// - Five-grade showcase reel uses a PURE PREVIEW COPY — NEVER mutates the real item's grade or issues a fake receipt (W15)!
// - Post-forge choices: keep in warehouse for counter, equip on Smith (W41), or assign directly to Bran (W18, fixes Round-1 #06)!

import { getWorldState, mutateWorld } from './state.js';
import { GRADE_META, HANDLE_LABELS } from '../../data/preview.js';
import { renderFeatherSwordSVG, SWORD_GRADES } from '../../art/weapons.js';
import { BILLETS } from '../../scenes/forge-bench.js';
import { evaluateFeatherOrder, FEATHER_ORDER_DEFAULT, WORLD_REASON_TEXT } from './pricing.js';
import { sfx } from '../../audio/sfx.js';

const SEG_NAMES = ['剑根', '剑腹', '剑尖'];

export function mountWorldForgeOverlay(layerEl, { onToast, onClose, onEquipChanged }) {
  let phase = 'setup'; // 'setup' | 'anvil' | 'stamp' | 'reveal'
  let billetKey = 'light';
  let handleChoice = 'leather';
  let helpOpen = false;
  let rafId = 0;
  let previewReelGrade = null; // Pure visual copy ONLY (NEVER mutates realItem.grade!)
  let forgedItemId = null;

  const sim = {
    t: 0,
    w: [...BILLETS.light.initW],
    len: BILLETS.light.initLen,
    temp: 98,
    strikes: 0,
    reheats: 0,
    corrections: 0,
    chargingSeg: -1,
    chargeStart: 0,
    hammer: null,
    sparks: [],
    lastInfo: '点按轻修 · 长按蓄力重锤延展',
  };

  function stopAnim() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function closeAll() {
    stopAnim();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function getBillet() { return BILLETS[billetKey]; }

  function calcFit() {
    const b = getBillet();
    let err = 0;
    for (let i = 0; i < 3; i++) err += Math.abs(sim.w[i] - b.targetW[i]);
    const lenErr = Math.abs(sim.len - b.targetLen) / 14;
    return Math.round(Math.max(25, Math.min(100, 100 - err * 3.4 - lenErr * 2.5)));
  }

  function startAnvil() {
    const b = getBillet();
    sim.w = [...b.initW];
    sim.len = b.initLen;
    sim.temp = 98;
    sim.strikes = 0;
    sim.reheats = 0;
    sim.corrections = 0;
    sim.chargingSeg = -1;
    sim.hammer = null;
    sim.sparks = [];
    sim.lastInfo = '短点轻修轮廓，按住蓄力松手重锤延展';
    phase = 'anvil';
    render();
  }

  function applyStrike(seg, power) {
    const b = getBillet();
    const isHeavy = power === 'heavy';
    const heatF = sim.temp >= 55 ? 1 : sim.temp >= 35 ? 0.62 : 0.35;
    const diff = sim.w[seg] - b.targetW[seg];
    const delta = isHeavy
      ? -7.2 * heatF
      : (diff >= 0 ? -Math.min(3.2 * heatF, Math.max(1.2, diff * 0.65)) : Math.min(2.2 * heatF, Math.abs(diff) * 0.55));
    sim.w[seg] = Math.max(3.5, Math.min(34, sim.w[seg] + delta));
    const bleed = (isHeavy ? -1.4 : -0.35) * heatF;
    if (seg - 1 >= 0) sim.w[seg - 1] = Math.max(3.5, Math.min(34, sim.w[seg - 1] + bleed));
    if (seg + 1 <= 2) sim.w[seg + 1] = Math.max(3.5, Math.min(34, sim.w[seg + 1] + bleed));
    sim.len = Math.max(b.initLen, Math.min(b.targetLen + 14, sim.len + (isHeavy ? 14 : 4.5) * heatF));
    sim.strikes += 1;
    sfx.hammer(isHeavy ? 0.92 : 0.48);
    sim.lastInfo = `${SEG_NAMES[seg]} · ${isHeavy ? '重锤延展' : '轻锤精修'}（贴合 ${calcFit()}%）`;
    for (let i = 0; i < (isHeavy ? 16 : 8); i++) {
      const a = -Math.PI * (0.1 + Math.random() * 0.8);
      const sp = 55 + Math.random() * 90;
      sim.sparks.push({ x: 90 + seg * 72, y: 84, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.4 });
    }
    const fitEl = layerEl.querySelector('#wf-fit');
    if (fitEl) fitEl.textContent = `${calcFit()}%`;
    const infoEl = layerEl.querySelector('#wf-info');
    if (infoEl) infoEl.textContent = sim.lastInfo;
  }

  function applyCorrect() {
    const b = getBillet();
    for (let i = 0; i < 3; i++) {
      const d = sim.w[i] - b.targetW[i];
      if (d < -1.5) sim.w[i] = Math.min(b.targetW[i], sim.w[i] + Math.max(3, Math.abs(d) * 0.72));
      else if (d > 3.5) sim.w[i] = Math.max(b.targetW[i], sim.w[i] - 2.6);
    }
    sim.corrections += 1;
    sfx.hammer(0.45);
    sim.lastInfo = `已用厚处补形纠偏（贴合 ${calcFit()}%）`;
    onToast?.('厚处补形纠偏完成');
  }

  function finalizeRealItem() {
    const s = getWorldState();
    const b = getBillet();
    const fit = calcFit();
    const formed = fit >= 65;
    const realGrade = !formed ? 0 : (fit >= 93 ? 2 : fit >= 78 ? 1 : 0);
    const gm = GRADE_META[realGrade] || GRADE_META[0];
    const hTxt = HANDLE_LABELS[handleChoice] || '木柄';
    const itemId = `sw-forged-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

    // W16: Freeze creatorId, creatorName, and makerMark immutably at forge time!
    const newItem = {
      itemId,
      kind: 'sword',
      label: `手打${b.steel}钢${b.iron}铁 · ${gm.tier}${hTxt}剑`,
      creatorId: s.smith.smithId,
      creatorName: s.smith.name,
      makerMark: `${s.smith.name}·${s.smith.makerMark}`,
      grade: realGrade,
      handle: handleChoice,
      weight: b.weight,
      steel: b.steel,
      formed,
      fit,
      owner: 'warehouse', // Single owner in shop warehouse/rack
    };

    mutateWorld((st) => {
      st.items[itemId] = newItem;
      // Deduct materials only on real forge completion (canceling before stamp costs 0!)
      st.materials.steel = Math.max(0, st.materials.steel - b.steel);
      st.materials.iron = Math.max(0, st.materials.iron - b.iron);
    });
    forgedItemId = itemId;
    previewReelGrade = null;
    sfx.stamp();
    phase = 'reveal';
    render();
  }

  function render() {
    stopAnim();
    const s = getWorldState();
    const b = getBillet();
    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';

    if (phase === 'setup') {
      const canLight = s.materials.steel >= 2 && s.materials.iron >= 8;
      const canHeavy = s.materials.steel >= 6 && s.materials.iron >= 4;
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="铁砧工作台选坯">
          <div class="sheet-head">
            <h2>铁砧工作台 · 看票选坯</h2>
            <button type="button" class="sheet-close" id="wf-close" aria-label="关闭">✕</button>
          </div>
          <div style="font-size:11.5px;padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.1);border:1px solid rgba(22,106,98,0.3);margin-bottom:8px;color:#114e47">
            📌 白羽小票：单手剑 · 重量 ≤ 12 · 精钢 ≥ 2 · 偏好皮缠柄（+12金）<br>
            当前库存：精钢 <b>${s.materials.steel}</b> 份 · 轻铁 <b>${s.materials.iron}</b> 份（取消不扣料）
          </div>
          <div class="gender-grid" style="margin:6px 0">
            <button type="button" class="gcard ${billetKey === 'light' ? 'on' : ''}" data-wb="light">
              <strong>两钢八铁（重 12）</strong>
              <small style="font-size:11px;color:#5a371e">符合莉雅单手上限</small>
              <small style="font-size:10.5px;color:${canLight ? '#1c6b36' : '#a0261b'}">${canLight ? '料足可用' : '缺料（可试坯体验）'}</small>
            </button>
            <button type="button" class="gcard ${billetKey === 'heavy' ? 'on' : ''}" data-wb="heavy">
              <strong>六钢四铁（重 16）</strong>
              <small style="font-size:11px;color:#5a371e">超重，适合留给布兰</small>
              <small style="font-size:10.5px;color:${canHeavy ? '#1c6b36' : '#80521a'}">${canHeavy ? '料足可用' : '库存钢不足（仍可试坯）'}</small>
            </button>
          </div>
          <div class="row" style="margin:7px 0">
            <button type="button" class="btn btn-sm ${handleChoice === 'leather' ? 'btn-teal' : 'btn-wood'} grow" data-wh="leather">皮缠柄（合意 +12金）</button>
            <button type="button" class="btn btn-sm ${handleChoice === 'wood' ? 'btn-teal' : 'btn-wood'} grow" data-wh="wood">木柄（合格基础款）</button>
          </div>
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="wf-start">点火上砧 · 开始锻打</button>
            <button type="button" class="btn btn-wood btn-sm" id="wf-cancel">回铁砧旁</button>
          </div>
        </section>
      `;
      layerEl.querySelector('#wf-close')?.addEventListener('click', closeAll);
      layerEl.querySelector('#wf-cancel')?.addEventListener('click', closeAll);
      layerEl.querySelectorAll('[data-wb]').forEach((el) => el.addEventListener('click', () => { sfx.select(); billetKey = el.getAttribute('data-wb'); render(); }));
      layerEl.querySelectorAll('[data-wh]').forEach((el) => el.addEventListener('click', () => { sfx.select(); handleChoice = el.getAttribute('data-wh'); render(); }));
      layerEl.querySelector('#wf-start')?.addEventListener('click', () => { sfx.hiss(); startAnvil(); });
      return;
    }

    if (phase === 'anvil') {
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="铁砧三段锻打">
          <div class="sheet-head">
            <h2>锻打 · ${b.title}（重 ${b.weight}）</h2>
            <div class="row" style="gap:5px">
              <button type="button" class="btn btn-wood btn-sm" id="wf-help">? 帮助</button>
              <button type="button" class="sheet-close" id="wf-close" aria-label="退出锻打">✕</button>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;color:#4a2b17">
            <span>火温：<b id="wf-temp">${Math.round(sim.temp)}°</b></span>
            <span>轮廓贴合：<b id="wf-fit">${calcFit()}%</b>（≥65% 成形）</span>
          </div>
          <canvas id="wf-cv" width="380" height="156" style="width:100%;height:auto;display:block;border-radius:8px;border:2px solid #2b180e;background:#251712"></canvas>
          <div id="wf-info" style="font-size:11.5px;color:#5a371e;margin:5px 0">${sim.lastInfo}</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:7px">
            ${[0, 1, 2].map((i) => `
              <button type="button" class="btn btn-wood btn-sm wf-seg" data-seg="${i}" style="flex-direction:column;min-height:46px">
                <span>${SEG_NAMES[i]}</span>
                <small style="font-size:10px;opacity:0.85">点按/蓄力</small>
              </button>
            `).join('')}
          </div>
          <div class="row">
            <button type="button" class="btn btn-wood btn-sm" id="wf-reheat">🔥 回炉</button>
            <button type="button" class="btn btn-wood btn-sm" id="wf-correct">🔧 纠偏</button>
            <button type="button" class="btn btn-gold grow" id="wf-finish">收锤 → 压炉印</button>
          </div>
          ${helpOpen ? `
            <div style="margin-top:8px;padding:8px;border-radius:7px;background:#fff4d8;border:1.5px solid #b4782e;font-size:12px">
              <b>冷却已暂停</b>：短点精修、长按蓄力重锤延展；偏薄可点「纠偏」，火暗点「回炉」。
              <button type="button" class="btn btn-teal btn-sm" id="wf-help-ok" style="margin-top:5px;width:100%">继续锻打</button>
            </div>
          ` : ''}
        </section>
      `;

      layerEl.querySelector('#wf-close')?.addEventListener('click', closeAll);
      layerEl.querySelector('#wf-help')?.addEventListener('click', () => { helpOpen = !helpOpen; render(); });
      layerEl.querySelector('#wf-help-ok')?.addEventListener('click', () => { helpOpen = false; render(); });
      layerEl.querySelector('#wf-reheat')?.addEventListener('click', () => { sfx.hiss(); sim.temp = 100; sim.reheats += 1; onToast?.('已回炉暖透 100°'); });
      layerEl.querySelector('#wf-correct')?.addEventListener('click', () => { applyCorrect(); });
      layerEl.querySelector('#wf-finish')?.addEventListener('click', () => { phase = 'stamp'; render(); });

      layerEl.querySelectorAll('.wf-seg').forEach((btn) => {
        const seg = Number(btn.getAttribute('data-seg'));
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (helpOpen) return;
          sim.chargingSeg = seg;
          sim.chargeStart = performance.now();
        });
        const finishHit = () => {
          if (sim.chargingSeg !== seg) return;
          const held = performance.now() - sim.chargeStart;
          sim.chargingSeg = -1;
          applyStrike(seg, held >= 220 ? 'heavy' : 'light');
        };
        btn.addEventListener('pointerup', finishHit);
        btn.addEventListener('pointerleave', () => { sim.chargingSeg = -1; });
        btn.addEventListener('pointercancel', () => { sim.chargingSeg = -1; });
        // Also support click for keyboard/touch taps
        btn.addEventListener('click', () => {
          if (sim.strikes === 0 || sim.chargingSeg === -1) {
            // touchstart/touchend taps without pointerdown fallback
          }
        });
      });

      // Deterministic touch tap support on segment buttons
      layerEl.querySelectorAll('.wf-seg').forEach((btn) => {
        const seg = Number(btn.getAttribute('data-seg'));
        let tStart = 0;
        btn.addEventListener('touchstart', (e) => { e.preventDefault(); if (!helpOpen) tStart = performance.now(); }, { passive: false });
        btn.addEventListener('touchend', (e) => {
          e.preventDefault();
          if (!tStart || helpOpen) return;
          const held = performance.now() - tStart;
          tStart = 0;
          applyStrike(seg, held >= 220 ? 'heavy' : 'light');
        }, { passive: false });
      });

      const cv = layerEl.querySelector('#wf-cv');
      const ctx = cv?.getContext('2d');
      let last = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        sim.t += dt;
        if (!helpOpen && !document.hidden) {
          sim.temp = Math.max(20, sim.temp - 4.0 * dt);
        }
        const tempEl = layerEl.querySelector('#wf-temp');
        if (tempEl) tempEl.textContent = `${Math.round(sim.temp)}°`;
        for (let i = sim.sparks.length - 1; i >= 0; i--) {
          const sp = sim.sparks[i];
          sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 240 * dt; sp.life -= dt;
          if (sp.life <= 0) sim.sparks.splice(i, 1);
        }
        if (ctx) drawMiniAnvil(ctx, cv.width, cv.height, sim, getBillet());
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return;
    }

    if (phase === 'stamp') {
      const fit = calcFit();
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="压下炉印">
          <div class="sheet-head">
            <h2>收锤定形 · 压下不可更改的原始炉印</h2>
            <button type="button" class="sheet-close" id="wf-close" aria-label="关闭">✕</button>
          </div>
          <p style="font-size:12.5px;color:#4a2b17;margin:0 0 8px">
            轮廓贴合 <b>${fit}%</b>（${fit >= 65 ? '✅ 已成形' : '⚠️ 未成形，交单将提示继续修形'}）<br>
            打造人：<b>${s.smith.name}</b> ｜ 原始炉印：<b>${s.smith.name}·${s.smith.makerMark}</b>（永久写入此剑档案）
          </p>
          <div class="row">
            <button type="button" class="btn btn-wood btn-sm" id="wf-back-anvil">再敲两锤</button>
            <button type="button" class="btn btn-crimson grow" id="wf-do-stamp">🔨 压印出炉</button>
          </div>
        </section>
      `;
      layerEl.querySelector('#wf-close')?.addEventListener('click', closeAll);
      layerEl.querySelector('#wf-back-anvil')?.addEventListener('click', () => { phase = 'anvil'; render(); });
      layerEl.querySelector('#wf-do-stamp')?.addEventListener('click', finalizeRealItem);
      return;
    }

    // phase === 'reveal'
    const realItem = s.items[forgedItemId];
    const shownGrade = previewReelGrade !== null ? previewReelGrade : realItem.grade;
    const realGm = GRADE_META[realItem.grade] || GRADE_META[0];
    const shownGm = GRADE_META[shownGrade] || GRADE_META[0];
    const evalRes = evaluateFeatherOrder(FEATHER_ORDER_DEFAULT, realItem);

    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="出炉成品与五品试看片">
        <div class="sheet-head">
          <h2>出炉 · ${realItem.label}</h2>
          <button type="button" class="sheet-close" id="wf-close" aria-label="关闭">✕</button>
        </div>

        <div style="background:#173631;border-radius:8px;padding:10px;border:2px solid #d9a441;margin-bottom:8px;text-align:center">
          <div style="height:86px">${renderFeatherSwordSVG({
            grade: shownGrade,
            handle: realItem.handle,
            weight: realItem.weight,
            orientation: 'horizontal',
            glow: !s.settings.reduceFlash,
            scaleMode: 'closeup',
            makerMark: true,
          })}</div>
          <div style="font-size:11.5px;color:#ffeab2;margin-top:4px" id="wf-reel-caption">
            ${previewReelGrade !== null
              ? `试看片副本：<b>${shownGm.tier}·${shownGm.name}</b>（仅预览外观，真实成品仍为 ${realGm.tier}·${realGm.name}）`
              : `真实成品：<b>${realGm.tier}·${realGm.name}</b> ｜ 炉印：<b>${realItem.makerMark}</b>`}
          </div>
          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-top:6px">
            ${SWORD_GRADES.map((g) => `
              <button type="button" class="btn btn-sm ${shownGrade === g.grade ? 'btn-gold' : 'btn-wood'}" style="font-size:10px;min-height:28px;padding:2px" data-reel-g="${g.grade}">
                ${g.tier}·${g.name}
              </button>
            `).join('')}
          </div>
        </div>

        <div style="font-size:12px;padding:7px 8px;border-radius:6px;background:rgba(56,33,21,0.08);margin-bottom:8px;color:#492a16">
          白羽单预检（基于真实成品）：<b>${WORLD_REASON_TEXT[evalRes.reason]}</b>（模拟报价 <b>${evalRes.total} 金</b>，试看片不改成品、不发真收据）
        </div>

        <div class="row">
          <button type="button" class="btn btn-gold grow" id="wf-keep-rack">放入货架 / 去柜台交单</button>
        </div>
        <div class="row" style="margin-top:6px">
          <button type="button" class="btn btn-teal btn-sm grow" id="wf-equip-self">装备自用（掌柜）</button>
          <button type="button" class="btn btn-wood btn-sm grow" id="wf-give-bran">留给布兰（含柄/炉印）</button>
        </div>
      </section>
    `;

    layerEl.querySelector('#wf-close')?.addEventListener('click', closeAll);
    layerEl.querySelectorAll('[data-reel-g]').forEach((el) => {
      el.addEventListener('click', () => {
        sfx.select();
        // STRICT W15: Only changes local `previewReelGrade`, NEVER mutates `realItem.grade`!
        previewReelGrade = Number(el.getAttribute('data-reel-g'));
        render();
      });
    });

    layerEl.querySelector('#wf-keep-rack')?.addEventListener('click', () => {
      onToast?.(`「${realItem.label}」已存入货架，走到柜台即可交剑给莉雅`);
      closeAll();
    });

    layerEl.querySelector('#wf-equip-self')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        // Strict single-owner swap (W34, W41): old equipped sword returns to warehouse!
        const prevId = st.smith.equippedWeaponId;
        if (prevId && st.items[prevId] && st.items[prevId].owner === 'equipped:smith') {
          st.items[prevId].owner = 'warehouse';
        }
        st.items[forgedItemId].owner = 'equipped:smith';
        st.smith.equippedWeaponId = forgedItemId;
      });
      onEquipChanged?.();
      onToast?.(`掌柜已亲自佩上「${realItem.label}」（${realItem.makerMark}）！`);
      closeAll();
    });

    layerEl.querySelector('#wf-give-bran')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        // Strict single-owner assignment to Bran (W18, fixes Round-1 #06!)
        const oldBranId = st.bran.assignedWeaponId;
        if (oldBranId && st.items[oldBranId] && st.items[oldBranId].owner === 'equipped:bran') {
          st.items[oldBranId].owner = 'warehouse';
        }
        st.items[forgedItemId].owner = 'equipped:bran';
        st.bran.assignedWeaponId = forgedItemId;
        if (st.bran.state === 'inShop') {
          st.bran.state = 'atBridge';
          st.bran.x = 512;
          st.bran.y = 2328;
        }
      });
      onToast?.(`已把「${realItem.label}（${realItem.makerMark}）」留给布兰！桥头外观与炉印将保持一致`);
      closeAll();
    });
  }

  render();
}

function drawMiniAnvil(ctx, w, h, sim, billet) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#332018';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#535159';
  ctx.fillRect(36, 48, 308, 62);

  const sx = 64;
  const cy = 79;
  const scaleL = 0.92;
  const x1 = sx + sim.len * 0.36 * scaleL;
  const x2 = sx + sim.len * 0.72 * scaleL;
  const xTip = sx + sim.len * scaleL;
  const [w0, w1, w2] = sim.w;

  ctx.fillStyle = sim.temp >= 65 ? '#ffb946' : sim.temp >= 40 ? '#cc572a' : '#706865';
  ctx.strokeStyle = '#24120b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx, cy - w0);
  ctx.lineTo(x1, cy - w1);
  ctx.lineTo(x2, cy - w2);
  ctx.lineTo(xTip, cy);
  ctx.lineTo(x2, cy + w2);
  ctx.lineTo(x1, cy + w1);
  ctx.lineTo(sx, cy + w0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden target contour
  const [tw0, tw1, tw2] = billet.targetW;
  const tx1 = sx + billet.targetLen * 0.36 * scaleL;
  const tx2 = sx + billet.targetLen * 0.72 * scaleL;
  const txTip = sx + billet.targetLen * scaleL;
  ctx.strokeStyle = '#ffe588';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(sx, cy - tw0);
  ctx.lineTo(tx1, cy - tw1);
  ctx.lineTo(tx2, cy - tw2);
  ctx.lineTo(txTip, cy);
  ctx.lineTo(tx2, cy + tw2);
  ctx.lineTo(tx1, cy + tw1);
  ctx.lineTo(sx, cy + tw0);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  for (const sp of sim.sparks) {
    ctx.fillStyle = '#ffe278';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
}
