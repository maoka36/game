// Batch 3 White Feather Counter & Delivery Overlay (W13, W16, W17, W18, W23):
// - Reads ../../feather.json order criteria + uses SINGLE `evaluateFeatherOrder(order, item)`
// - Displays player's real warehouse/equipped/assigned/sold swords (using immutable creator/makerMark!)
// - Also supports Lea's Return-to-Shop Guard Repair (STRICTLY gated by `westCart.cleared && westCart.escortActual === 'lea'`, W23 / Round-1 #04!)

import { getWorldState, mutateWorld, recordCash } from './state.js';
import { evaluateFeatherOrder, FEATHER_ORDER_DEFAULT, WORLD_REASON_TEXT } from './pricing.js';
import { GRADE_META, HANDLE_LABELS } from '../../data/preview.js';
import { renderFeatherSwordSVG } from '../../art/weapons.js';
import { sfx } from '../../audio/sfx.js';

export function mountCounterOverlay(layerEl, { onToast, onClose, onEquipChanged }) {
  let selectedId = null;
  let confirmStep = false;
  let deliverLock = false;

  function render() {
    const s = getWorldState();
    const order = FEATHER_ORDER_DEFAULT;
    const allItems = Object.values(s.items);
    if (!selectedId || !s.items[selectedId]) {
      selectedId = allItems.find((x) => x.owner === 'warehouse')?.itemId || allItems[0]?.itemId;
    }
    const cur = s.items[selectedId];
    const evalRes = evaluateFeatherOrder(order, cur);
    const alreadyDelivered = !!s.lea.deliveredItemId;
    const leaSword = s.lea.deliveredItemId ? s.items[s.lea.deliveredItemId] : null;
    // STRICT W23 / Round-1 #04 guard: repair ONLY unlocks after Lea herself cleared West Bridge with her delivered sword!
    const canRepairLeaGuard = !!(
      s.westCart.cleared &&
      s.westCart.escortActual === 'lea' &&
      leaSword &&
      s.westCart.escortWeaponId === leaSword.itemId &&
      !s.westCart.guardRepaired
    );

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="铁匠铺销售柜台">
        <div class="sheet-head">
          <h2>柜台 · 白羽游侠单（莉雅）</h2>
          <button type="button" class="sheet-close" id="cnt-close" aria-label="关闭">✕</button>
        </div>

        <div style="font-size:12px;padding:7px 8px;border-radius:7px;background:rgba(56,33,21,0.08);border:1px solid rgba(90,54,28,0.25);margin-bottom:8px">
          <b>四行小票</b>：白羽游侠队·莉雅 ｜ 西桥护运单手拔剑<br>
          硬条件：<b>单手剑 · 重量 ≤ 12 · 精钢 ≥ 2 · 已成形</b> ｜ 偏好皮缠柄<br>
          合格货款：<b>126 金</b> ｜ 合意小费：<b>+12 金</b>（木柄 126 / 皮缠柄 138）
        </div>

        ${canRepairLeaGuard ? `
          <div style="padding:8px 9px;border-radius:7px;background:#dff0dc;border:1.5px solid #247039;margin-bottom:8px">
            <b style="color:#1b5a2e">✨ 莉雅回访修护手（西桥实战后）</b>
            <p style="font-size:12px;margin:4px 0 6px;color:#2e4a2b">
              “西桥割绳时护手震松了！还是你那把 <b>${leaSword.label}</b>（炉印：<b>${leaSword.makerMark}</b>），帮我敲三锤铆紧吧！”
            </p>
            <button type="button" class="btn btn-gold btn-sm" style="width:100%" id="cnt-repair-guard">
              🔨 轻敲铆紧护手（${s.westCart.guardRepairHits}/3）
            </button>
          </div>
        ` : (s.westCart.guardRepaired ? `
          <div style="padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.12);font-size:12px;color:#115048;margin-bottom:8px">
            ✅ 莉雅的原剑护手已完成回访维修（不重复维修或收款）。
          </div>
        ` : '')}

        ${cur ? `
          <div style="display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:8px;background:#183a34;border:1.5px solid #e0a742;color:#fff4dc;margin-bottom:8px">
            <div style="width:130px;height:62px;flex:none">${renderFeatherSwordSVG({
              grade: cur.grade,
              handle: cur.handle || 'wood',
              weight: cur.weight,
              orientation: 'horizontal',
              glow: !s.settings.reduceFlash,
              scaleMode: 'hand',
              makerMark: true,
            })}</div>
            <div style="min-width:0;flex:1;font-size:11.5px;line-height:1.4">
              <strong style="display:block;color:#ffe6a2">${cur.label}</strong>
              <span>原炉印：<b>${cur.makerMark}</b></span><br>
              <span>重${cur.weight} · 钢${cur.steel} · ${HANDLE_LABELS[cur.handle] || cur.handle} · ${cur.formed ? '已成形' : '未成形'}</span>
            </div>
          </div>

          <div style="padding:7px 9px;border-radius:7px;margin-bottom:8px;color:#fff;background:${evalRes.eligible && !alreadyDelivered ? '#185445' : '#5b221c'}" data-cnt-reason="${evalRes.reason}" data-cnt-total="${evalRes.total}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
              <strong style="font-size:12.5px">${alreadyDelivered ? '本单已交剑（不重复交货）' : WORLD_REASON_TEXT[evalRes.reason]}</strong>
              <span style="font:800 16px var(--serif);color:#ffe48a">${alreadyDelivered ? '0' : evalRes.total} 金</span>
            </div>
            <small style="font-size:11px;opacity:0.9">${evalRes.eligible && !alreadyDelivered ? `基 ${evalRes.base} + 费 ${evalRes.tip} ｜ 实物将在确认时转交莉雅` : '取消或拒收均不扣料、不发钱、不锁货'}</small>
          </div>
        ` : ''}

        <!-- Selectable inventory list -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:142px;overflow-y:auto;margin-bottom:8px">
          ${allItems.map((it) => {
            const ownerTag = it.owner === 'warehouse' ? '货架闲置'
              : it.owner === 'equipped:smith' ? '掌柜穿戴'
              : it.owner === 'equipped:bran' ? '布兰持有'
              : it.owner === 'sold:lea' ? '已交莉雅'
              : it.owner.startsWith('sold:') ? '已售留档' : it.owner;
            return `
              <button type="button" class="npill ${it.itemId === selectedId ? 'on' : ''}" data-pick-item="${it.itemId}" style="padding:5px;text-align:left;font-size:11px;line-height:1.25">
                <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${it.label}</div>
                <small style="opacity:0.85">重${it.weight} 钢${it.steel} · ${ownerTag}</small>
              </button>
            `;
          }).join('')}
        </div>

        ${confirmStep && evalRes.eligible && !alreadyDelivered ? `
          <div style="padding:8px;border-radius:7px;background:#fff4d4;border:2px solid #a83324;margin-bottom:8px;font-size:12px">
            确认把「<b>${cur.label}</b>」（原炉印：<b>${cur.makerMark}</b>）以 <b>${evalRes.total} 金</b> 交付给莉雅？交付后不可再次穿戴或出售，莉雅将持此剑步行前往西桥。
            <div class="row" style="margin-top:6px">
              <button type="button" class="btn btn-wood btn-sm" id="cnt-cancel-confirm">取消返回</button>
              <button type="button" class="btn btn-crimson btn-sm grow" id="cnt-do-deliver">确认交剑（+${evalRes.total} 金）</button>
            </div>
          </div>
        ` : `
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="cnt-open-confirm" ${(!evalRes.eligible || alreadyDelivered) ? 'disabled' : ''}>
              ${alreadyDelivered ? '已交剑给莉雅' : (evalRes.eligible ? `交剑收款（${evalRes.total} 金）` : '当前不可交付')}
            </button>
            <button type="button" class="btn btn-wood btn-sm" id="cnt-dismiss">离开柜台</button>
          </div>
        `}
      </section>
    `;

    const close = () => {
      sfx.tap();
      layerEl.hidden = true;
      layerEl.innerHTML = '';
      onClose?.();
    };
    layerEl.querySelector('#cnt-close')?.addEventListener('click', close);
    layerEl.querySelector('#cnt-dismiss')?.addEventListener('click', close);

    layerEl.querySelectorAll('[data-pick-item]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.select();
        selectedId = b.getAttribute('data-pick-item');
        confirmStep = false;
        render();
      });
    });

    layerEl.querySelector('#cnt-open-confirm')?.addEventListener('click', () => {
      if (!evalRes.eligible || alreadyDelivered) return;
      sfx.tap();
      confirmStep = true;
      render();
    });

    layerEl.querySelector('#cnt-cancel-confirm')?.addEventListener('click', () => {
      sfx.tap();
      confirmStep = false;
      render();
    });

    layerEl.querySelector('#cnt-do-deliver')?.addEventListener('click', () => {
      if (deliverLock || getWorldState().lea.deliveredItemId) return;
      const latestItem = getWorldState().items[selectedId];
      const latestEval = evaluateFeatherOrder(order, latestItem);
      if (!latestEval.eligible) return;
      deliverLock = true;

      const receiptNo = `WY-${String(Date.now()).slice(-4)}`;
      const cashEntry = recordCash(
        latestEval.total,
        'feather_delivery',
        `白羽单成交：${latestItem.label}（基${latestEval.base}+费${latestEval.tip}）`,
        'order-white-feather-01'
      );

      if (cashEntry) {
        mutateWorld((st) => {
          const it = st.items[selectedId];
          it.owner = 'sold:lea'; // Single ownership transferred strictly at confirm!
          st.lea.orderAccepted = true;
          st.lea.deliveredItemId = selectedId;
          st.lea.deliveredReceiptNo = receiptNo;
          // Lea leaves shop and physically walks out to West Bridge! (W11, W20)
          st.lea.state = 'walkingToBridge';
          st.lea.pathIndex = 0;
          st.lea.x = 895;
          st.lea.y = 3430;
          st.receipts.push({
            receiptNo,
            orderId: 'order-white-feather-01',
            itemId: selectedId,
            itemLabel: it.label,
            makerMark: it.makerMark, // Preserves ORIGINAL immutable forge makerMark! (W16, #05)
            buyerId: 'lea',
            buyerName: '莉雅',
            baseGold: latestEval.base,
            tipGold: latestEval.tip,
            paidGold: latestEval.total,
            ledgerId: cashEntry.id,
          });
        });
        sfx.stamp();
        setTimeout(() => sfx.coin(), 110);
        onEquipChanged?.();
        onToast?.(`交剑成功！实收 ${latestEval.total} 金（收据 ${receiptNo}），莉雅正持剑走向西桥！`);
      }

      confirmStep = false;
      deliverLock = false;
      render();
    });

    layerEl.querySelector('#cnt-repair-guard')?.addEventListener('click', () => {
      if (!canRepairLeaGuard) return;
      sfx.hammer(0.7);
      mutateWorld((st) => {
        st.westCart.guardRepairHits += 1;
        if (st.westCart.guardRepairHits >= 3) {
          st.westCart.guardRepaired = true;
        }
      });
      if (getWorldState().westCart.guardRepaired) {
        sfx.bell();
        onToast?.('莉雅原剑护手已铆紧！完成西桥回访闭环');
      }
      render();
    });
  }

  render();
}
