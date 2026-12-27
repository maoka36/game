// Batch 1 (G01–G04): White Feather Order Slip, Stock Rack & Grip Close-up, Preview Feedback, Confirm/Cancel/Receipt/Retry.
import { getState, updateState, resetFeatherOrderOnly } from '../data/store.js';
import {
  loadFeatherFixture,
  renderPreview,
  buildPreviewModel,
  STATUS_LABELS,
  HANDLE_LABELS,
  GRADE_META,
} from '../data/preview.js';
import { renderFeatherSwordSVG, renderHelmetSVG, renderLeaBustSVG } from '../art/weapons.js';
import { sfx } from '../audio/sfx.js';

let fixtureCache = null;
let loadError = null;
let simulatedMode = 'normal'; // 'normal' | 'empty' | 'error'
let confirmOpen = false;
let receiptOpen = false;
let deliveryLock = false; // Double-tap guard for G04

export function getFixtureCache() {
  return fixtureCache;
}

export function setFeatherSimMode(mode) {
  simulatedMode = mode;
  confirmOpen = false;
  receiptOpen = false;
}

export async function ensureFeatherFixture(forceReload = false) {
  if (simulatedMode === 'error') {
    loadError = '模拟样例加载失败（网络中断或路径缺失）';
    return null;
  }
  if (fixtureCache && !forceReload) {
    loadError = null;
    return fixtureCache;
  }
  try {
    fixtureCache = await loadFeatherFixture('../feather.json');
    loadError = null;
    return fixtureCache;
  } catch (err) {
    loadError = err?.message || '读取 ../feather.json 失败';
    return null;
  }
}

function getEffectiveCases(fixture) {
  if (!fixture) return [];
  if (simulatedMode === 'empty') return [];
  const s = getState();
  const baseCases = fixture.cases.map((c) => {
    // If this case was delivered in the current simulated session, reflect sold state
    if (s.feather.soldCaseIds.includes(c.id)) {
      return {
        ...c,
        item: { ...c.item, status: 'sold' },
        expected: { eligible: false, reason: 'sold', base: 0, tip: 0, total: 0 },
      };
    }
    return c;
  });

  // Also include forged swords from Batch 3 if any exist
  const forgedCases = (s.forgedItems || []).map((f) => {
    const alreadySold = s.feather.soldCaseIds.includes(f.id);
    const item = { ...f.item, status: alreadySold ? 'sold' : f.item.status };
    const expected = alreadySold
      ? { eligible: false, reason: 'sold', base: 0, tip: 0, total: 0 }
      : f.expected;
    return {
      id: f.id,
      label: f.label,
      isForged: true,
      item,
      expected,
    };
  });

  return [...forgedCases, ...baseCases];
}

export async function mountFeatherOrderScene(container, hooks = {}) {
  const { showToast, navigate } = hooks;
  await ensureFeatherFixture(false);
  // Restore receipt modal across page reloads if player refreshed on the receipt screen (G21)
  receiptOpen = !!(getState().receiptOpen && getState().deliveryRecord);

  function render() {
    const s = getState();
    const fixture = simulatedMode === 'error' ? null : fixtureCache;

    // G03 Load failure recovery state
    if (!fixture || loadError) {
      container.innerHTML = `
        <div class="scene-pad">
          <section class="parchment state-card" role="alert">
            <h3>小票样例暂时未能加载</h3>
            <p>${loadError || '未能读取 ../feather.json，可重试恢复。'}</p>
            <div class="action-row" style="justify-content:center">
              <button class="btn btn-gold" id="btn-retry-load">重新加载样例</button>
            </div>
          </section>
        </div>
      `;
      container.querySelector('#btn-retry-load')?.addEventListener('click', async () => {
        sfx.tap();
        simulatedMode = 'normal';
        loadError = null;
        await ensureFeatherFixture(true);
        render();
        showToast?.('已重新读取白羽订单样例');
      });
      return;
    }

    const order = fixture.order;
    const cases = getEffectiveCases(fixture);

    // G03 Empty stock recovery state
    if (cases.length === 0) {
      container.innerHTML = `
        <div class="scene-pad">
          ${renderOrderSlipHTML(order, s.feather.slipFlipped)}
          <section class="parchment state-card" role="status">
            <h3>现货架暂时空着</h3>
            <p>当前没有可试握的装备样例，可以恢复默认八例或去工作台现打一把。</p>
            <div class="action-row" style="justify-content:center">
              <button class="btn btn-gold" id="btn-restore-empty">恢复八个样例</button>
              <button class="btn btn-teal" id="btn-go-forge-empty">去亲手打一把</button>
            </div>
          </section>
        </div>
      `;
      wireSlipToggle();
      container.querySelector('#btn-restore-empty')?.addEventListener('click', () => {
        sfx.select();
        simulatedMode = 'normal';
        render();
      });
      container.querySelector('#btn-go-forge-empty')?.addEventListener('click', () => {
        sfx.tap();
        navigate?.('forge-bench');
      });
      return;
    }

    let current = cases.find((c) => c.id === s.feather.selectedCaseId) || cases[0];
    if (current.id !== s.feather.selectedCaseId) {
      updateState((st) => { st.feather.selectedCaseId = current.id; });
    }

    const previewModel = buildPreviewModel(order, current.item, current.expected);
    const gradeMeta = GRADE_META[current.item.grade] || GRADE_META[0];
    const leaMood = previewModel.result.eligible
      ? (previewModel.result.tip > 0 ? 'delight' : 'ok')
      : 'bad';
    const hasDeal = !!s.deliveryRecord;

    const itemArt = current.item.kind === 'helmet'
      ? renderHelmetSVG('horizontal')
      : renderFeatherSwordSVG({
          grade: current.item.grade,
          handle: current.item.handle || 'wood',
          weight: current.item.weight,
          orientation: 'horizontal',
          glow: true,
          scaleMode: 'closeup',
          makerMark: true,
        });

    container.innerHTML = `
      <div class="scene-pad">
        ${renderOrderSlipHTML(order, s.feather.slipFlipped)}

        <!-- G02 Counter & Grip Close-up -->
        <section class="counter-stage" aria-label="试握近景">
          <div class="counter-backdrop"></div>
          <div class="runner-trim"></div>
          <div class="counter-scene">
            <div class="weapon-showcase">
              <div class="weapon-svg-box">${itemArt}</div>
              <div class="weapon-caption">
                <strong title="${current.label}">${current.label}</strong>
                <span class="grade-badge ${gradeMeta.badge}">${gradeMeta.tier}·${gradeMeta.name}</span>
              </div>
            </div>
            <div class="grip-panel">
              <div class="grip-avatar">${renderLeaBustSVG(leaMood)}</div>
              <span class="grip-feel ${previewModel.feelClass}">${previewModel.feelLabel}</span>
              <div class="grip-bubble">${previewModel.leaLine}</div>
            </div>
          </div>
        </section>

        <!-- G03 Preview Feedback (mounted via renderPreview) + G04 Actions -->
        <section class="parchment preview-card" aria-label="试单验收与报价">
          <div id="feather-preview-mount"></div>
          <div class="action-row">
            <button
              class="btn btn-gold"
              id="btn-open-confirm"
              ${(!previewModel.result.eligible || hasDeal) ? 'disabled' : ''}
            >
              ${hasDeal
                ? '本单已成交 · 查看收据'
                : (previewModel.result.eligible
                  ? `交剑收款（${previewModel.quoteTotal} 金）`
                  : '当前不可交付')}
            </button>
            ${hasDeal ? `<button class="btn btn-teal btn-sm" id="btn-view-receipt">看收据</button>` : ''}
            <button class="btn btn-wood btn-sm" id="btn-reset-order" title="清空模拟收据并回到初始试单">重试</button>
          </div>
          ${hasDeal ? `
            <div class="action-row" style="margin-top:6px">
              <button class="btn btn-teal btn-sm" style="flex:1" id="btn-to-bridge-lea">前往西桥 · 看莉雅用这把剑护车 →</button>
            </div>
          ` : `
            <div class="action-row" style="margin-top:6px">
              <button class="btn btn-wood btn-sm" style="flex:1" id="btn-to-forge">亲手打一把（工作台）</button>
              <button class="btn btn-wood btn-sm" style="flex:1" id="btn-to-bridge-bran">暂不交剑 · 去西桥看布兰护车</button>
            </div>
          `}
        </section>

        <!-- G02 Clickable Stock Rack (8 cases + any forged swords) -->
        <section class="rack-wrap" aria-label="现货架">
          <div class="rack-header">
            <h3>现货架（点选切换试握）</h3>
            <small>共 ${cases.length} 件 · 试玩样例</small>
          </div>
          <div class="rack-grid" id="rack-grid">
            ${cases.map((c) => {
              const stInfo = STATUS_LABELS[c.item.status] || { text: c.item.status, cls: 'st-sold' };
              const gm = GRADE_META[c.item.grade] || GRADE_META[0];
              const isSelected = c.id === current.id;
              const miniArt = c.item.kind === 'helmet'
                ? renderHelmetSVG('vertical')
                : renderFeatherSwordSVG({
                    grade: c.item.grade,
                    handle: c.item.handle || 'wood',
                    weight: c.item.weight,
                    orientation: 'vertical',
                    glow: false,
                    scaleMode: 'icon',
                    makerMark: false,
                  });
              const handleTxt = c.item.handle ? (HANDLE_LABELS[c.item.handle] || c.item.handle) : '防具';
              return `
                <button
                  type="button"
                  class="rack-item ${c.expected.eligible ? '' : 'is-blocked'}"
                  data-case-id="${c.id}"
                  aria-pressed="${isSelected ? 'true' : 'false'}"
                >
                  <span class="rack-icon">${miniArt}</span>
                  <span class="rack-info">
                    <span class="rack-name">${c.isForged ? '★ ' : ''}${c.label}</span>
                    <span class="rack-meta">
                      <span>重${c.item.weight}</span>
                      <span>钢${c.item.steel}</span>
                      <span>${handleTxt}</span>
                      <span>${gm.tier}</span>
                      <span class="status-dot ${stInfo.cls}">${stInfo.text}</span>
                    </span>
                  </span>
                </button>
              `;
            }).join('')}
          </div>
        </section>
      </div>

      ${confirmOpen ? renderConfirmModalHTML(order, current, previewModel, s) : ''}
      ${receiptOpen && s.deliveryRecord ? renderReceiptModalHTML(s.deliveryRecord) : ''}
    `;

    // Invoke shared contract renderPreview(order, item, result) directly!
    const previewMount = container.querySelector('#feather-preview-mount');
    renderPreview(order, current.item, current.expected, previewMount);

    wireSlipToggle();

    // Rack selection
    container.querySelectorAll('.rack-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextId = btn.getAttribute('data-case-id');
        if (!nextId) return;
        const picked = cases.find((c) => c.id === nextId);
        if (picked && !picked.expected.eligible) {
          sfx.reject();
        } else {
          sfx.select();
        }
        updateState((st) => { st.feather.selectedCaseId = nextId; });
        render();
      });
    });

    // Open confirm modal
    container.querySelector('#btn-open-confirm')?.addEventListener('click', () => {
      if (!previewModel.result.eligible || getState().deliveryRecord || deliveryLock) return;
      sfx.tap();
      confirmOpen = true;
      render();
    });

    // View existing receipt
    container.querySelector('#btn-view-receipt')?.addEventListener('click', () => {
      sfx.tap();
      receiptOpen = true;
      updateState((st) => { st.receiptOpen = true; });
      render();
    });

    // Retry / reset simulated order
    container.querySelector('#btn-reset-order')?.addEventListener('click', () => {
      sfx.tap();
      confirmOpen = false;
      receiptOpen = false;
      deliveryLock = false;
      updateState((st) => { st.receiptOpen = false; });
      resetFeatherOrderOnly();
      render();
      showToast?.('已重置白羽试单，可重新挑剑交付');
    });

    // Contextual links to Batch 2 / Batch 3 scenes
    container.querySelector('#btn-to-bridge-lea')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('west-bridge');
    });
    container.querySelector('#btn-to-bridge-bran')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('west-bridge');
    });
    container.querySelector('#btn-to-forge')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('forge-bench');
    });

    // Confirm modal handlers (G04)
    container.querySelector('#btn-cancel-confirm')?.addEventListener('click', () => {
      sfx.tap();
      confirmOpen = false;
      render(); // Preserves selectedCaseId!
      showToast?.(`已取消交货，仍选中「${current.label}」`);
    });

    container.querySelector('#btn-do-deliver')?.addEventListener('click', () => {
      // Strict idempotent double-click guard (G04)
      if (deliveryLock || getState().deliveryRecord || !previewModel.result.eligible) {
        return;
      }
      deliveryLock = true;
      const btn = container.querySelector('#btn-do-deliver');
      if (btn) btn.disabled = true;

      sfx.stamp();
      setTimeout(() => sfx.coin(), 110);

      const stNow = getState();
      const receiptNo = `WY-${String(Date.now()).slice(-4)}`;
      // Fix #05: Preserve original frozen makerMark from forge time even if smith was changed!
      const frozenMakerMark = current.makerMark || current.item?.makerMark || `${stNow.smith.name}·${stNow.smith.makerMark}`;
      const record = {
        receiptNo,
        caseId: current.id,
        label: current.label,
        grade: current.item.grade,
        handle: current.item.handle,
        weight: current.item.weight,
        steel: current.item.steel,
        makerMark: frozenMakerMark,
        buyer: order.customer,
        squad: order.squad,
        purpose: order.purpose,
        baseGold: previewModel.quoteBase,
        tipGold: previewModel.quoteTip,
        paidGold: previewModel.quoteTotal,
        simulated: true,
        guardRepaired: false,
      };

      updateState((st) => {
        if (st.deliveryRecord) return; // Double guard inside store
        st.deliveryRecord = record;
        st.receiptOpen = true;
        st.demoGold += record.paidGold;
        if (!st.feather.soldCaseIds.includes(current.id)) {
          st.feather.soldCaseIds.push(current.id);
        }
        st.bridge.route = 'lea';
        st.bridge.cleared = false;
        st.bridge.ropeCut = false;
      });

      confirmOpen = false;
      receiptOpen = true;
      deliveryLock = false;
      render();
      showToast?.(`模拟交剑成功！实收 ${record.paidGold} 金（收据 ${record.receiptNo}）`);
    });

    // Receipt modal handlers
    container.querySelector('#btn-close-receipt')?.addEventListener('click', () => {
      sfx.tap();
      receiptOpen = false;
      updateState((st) => { st.receiptOpen = false; });
      render();
    });
    container.querySelector('#btn-receipt-retry')?.addEventListener('click', () => {
      sfx.tap();
      receiptOpen = false;
      confirmOpen = false;
      deliveryLock = false;
      updateState((st) => { st.receiptOpen = false; });
      resetFeatherOrderOnly();
      render();
      showToast?.('已回到初始试单状态');
    });
    container.querySelector('#btn-receipt-bridge')?.addEventListener('click', () => {
      sfx.tap();
      receiptOpen = false;
      updateState((st) => { st.receiptOpen = false; });
      navigate?.('west-bridge');
    });
  }

  function wireSlipToggle() {
    container.querySelector('#btn-flip-slip')?.addEventListener('click', () => {
      sfx.tap();
      updateState((st) => { st.feather.slipFlipped = !st.feather.slipFlipped; });
      render();
    });
  }

  render();
  return {
    rerender: render,
    getStateSnapshot: () => ({
      selectedCaseId: getState().feather.selectedCaseId,
      confirmOpen,
      receiptOpen,
      deliveryRecord: getState().deliveryRecord,
    }),
  };
}

function renderOrderSlipHTML(order, flipped) {
  return `
    <article class="parchment order-slip" aria-label="白羽订单小票">
      <span class="slip-pin" aria-hidden="true"></span>
      <!-- Line 1: Customer, squad & one-hand draw purpose -->
      <div class="slip-head-row">
        <div class="slip-who">
          <span class="wax-mini" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="14" height="14">
              <path d="M5 18 Q10 6 19 5 Q15 13 10 15 L14 14 Q9 18 5 18 Z" fill="#fff7e2"/>
            </svg>
          </span>
          <span class="slip-title">${order.squad} · ${order.customer}</span>
          <span class="slip-purpose">${order.purpose} · 单手拔剑</span>
        </div>
        <button type="button" class="slip-flip-btn" id="btn-flip-slip" aria-expanded="${flipped ? 'true' : 'false'}">
          ${flipped ? '收起背面' : '背面备注'}
        </button>
      </div>
      <div class="slip-lines">
        <!-- Line 2: Hard requirements -->
        <div class="slip-row">
          <div class="slip-reqs">
            <span class="req-tag">单手剑</span>
            <span class="req-tag">重量 ≤ ${order.maxWeight}</span>
            <span class="req-tag">精钢 ≥ ${order.minSteel}</span>
          </div>
          <small style="color:#7d5331;font-weight:700">硬条件</small>
        </div>
        <!-- Line 3: Preference & stock acceptance -->
        <div class="slip-row">
          <div class="slip-reqs">
            <span class="req-tag pref">偏好：皮缠柄（可选）</span>
            <span class="req-tag stock">愿收闲置现货</span>
          </div>
        </div>
        <!-- Line 4: Base payment vs extra tip -->
        <div class="slip-row slip-pay-row">
          <span class="pay-base">合格货款：${order.baseGold} 金</span>
          <span class="pay-tip">皮柄合意小费：+${order.tipGold} 金</span>
        </div>
      </div>
      ${flipped ? `
        <div class="slip-back">
          <strong>小票背面 · 熟客笔记（试玩数据）</strong><br>
          莉雅左手拉缰，必须右手单手抽剑；首单不设品级门槛。木柄合格即付 ${order.baseGold} 金，配皮缠柄另付 ${order.tipGold} 金小费（共 ${order.baseGold + order.tipGold} 金）。超重剑（如 16 重）适合留给布兰。
        </div>
      ` : ''}
    </article>
  `;
}

function renderConfirmModalHTML(order, current, model, state) {
  const gm = GRADE_META[current.item.grade] || GRADE_META[0];
  return `
    <div class="modal-layer" role="dialog" aria-modal="true" aria-label="确认交付白羽订单">
      <div class="parchment modal-card">
        <div class="modal-title">
          <h2>确认交剑给${order.customer}？</h2>
          <span class="receipt-seal">模拟交付</span>
        </div>
        <dl class="kv-list">
          <dt>交付装备</dt><dd>${current.label}</dd>
          <dt>品级 / 手柄</dt><dd>${gm.tier}·${gm.name} / ${HANDLE_LABELS[current.item.handle] || '木柄'}</dd>
          <dt>炉印归属</dt><dd>${current.makerMark || current.item?.makerMark || `${state.smith.name}·${state.smith.makerMark}`}</dd>
          <dt>合格基础款</dt><dd>${model.quoteBase} 金</dd>
          <dt>偏好小费</dt><dd>${model.quoteTip > 0 ? `+${model.quoteTip} 金（皮缠柄）` : '0 金（木柄）'}</dd>
          <dt>预计实收</dt><dd class="gold-num">${model.quoteTotal} 金</dd>
        </dl>
        <div class="demo-disclaimer">
          本操作仅在原型内模拟生成一份收据，不改动正式存档或主程序账本。取消将保留当前选中的装备。
        </div>
        <div class="action-row">
          <button type="button" class="btn btn-wood" id="btn-cancel-confirm">取消返回</button>
          <button type="button" class="btn btn-crimson" style="flex:1" id="btn-do-deliver">盖印交剑（+${model.quoteTotal} 金）</button>
        </div>
      </div>
    </div>
  `;
}

function renderReceiptModalHTML(rec) {
  const gm = GRADE_META[rec.grade] || GRADE_META[0];
  return `
    <div class="modal-layer" role="dialog" aria-modal="true" aria-label="模拟交货收据">
      <div class="parchment modal-card" data-receipt-no="${rec.receiptNo}">
        <div class="modal-title">
          <h2>白羽单 · 模拟收据</h2>
          <span class="receipt-seal">已盖印 · ${rec.receiptNo}</span>
        </div>
        <dl class="kv-list">
          <dt>买家</dt><dd>${rec.squad} · ${rec.buyer}</dd>
          <dt>交付样例</dt><dd>${rec.label}（${rec.caseId}）</dd>
          <dt>品级 / 手柄</dt><dd>${gm.tier}·${gm.name} / ${HANDLE_LABELS[rec.handle] || rec.handle}</dd>
          <dt>炉印</dt><dd>${rec.makerMark}</dd>
          <dt>货款明细</dt><dd>基 ${rec.baseGold} 金 ${rec.tipGold > 0 ? `+ 费 ${rec.tipGold} 金` : ''}</dd>
          <dt>模拟成交款</dt><dd class="gold-num">${rec.paidGold} 金</dd>
        </dl>
        <div class="demo-disclaimer">
          试玩数据提示：已共享本次交付记录。前往西桥可认出莉雅手持这把「${gm.tier}·${gm.name}（${HANDLE_LABELS[rec.handle] || rec.handle}）」护送麦车。
        </div>
        <div class="action-row">
          <button type="button" class="btn btn-wood btn-sm" id="btn-receipt-retry">重新试单</button>
          <button type="button" class="btn btn-wood btn-sm" id="btn-close-receipt">留在柜台</button>
          <button type="button" class="btn btn-teal" style="flex:1" id="btn-receipt-bridge">去西桥验剑 →</button>
        </div>
      </div>
    </div>
  `;
}
