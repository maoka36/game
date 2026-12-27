// Batch 1–5 White Feather & Multi-Order Counter Overlay (W13–W23, F02, F04, F05, F17, F19, F23, F26, F27).
// - Supports carrying foldable kraft-paper slips (White Feather / Heavy Breaker / Gold Collector / Small Guild) to the anvil!
// - Evaluates White Feather strictly through `evaluateFeatherOrder` (all 8 feather.json cases) & other slips via `evaluateCraftOrder`.
// - Displays unified weapon art (`renderWeaponUnifiedSVG`, including hidden "燕返"!), custom names & frozen makerMark.

import { getWorldState, mutateWorld, recordCash } from './state.js';
import { evaluateFeatherOrder, FEATHER_ORDER_DEFAULT, WORLD_REASON_TEXT } from './pricing.js';
import { ORDER_SLIPS } from './forge-data.js';
import { evaluateCraftOrder } from './forge-rules.js';
import { renderWeaponUnifiedSVG, playPresentationBanner } from './art-theme.js';
import { HANDLE_LABELS } from '../../data/preview.js';
import { sfx } from '../../audio/sfx.js';

export function mountCounterOverlay(layerEl, { onToast, onClose, onEquipChanged }) {
  let activeSlipKey = 'whiteFeather'; // 'whiteFeather' | 'heavyBreaker' | 'goldCollector' | 'smallGuildBatch'
  let selectedId = null;
  let confirmStep = false;
  let deliverLock = false;

  function render() {
    const s = getWorldState();
    const order = activeSlipKey === 'whiteFeather' ? FEATHER_ORDER_DEFAULT : ORDER_SLIPS[activeSlipKey];
    const slipMeta = ORDER_SLIPS[activeSlipKey] || ORDER_SLIPS.whiteFeather;
    const allItems = Object.values(s.items);
    if (!selectedId || !s.items[selectedId]) {
      selectedId = allItems.find((x) => x.owner === 'warehouse')?.itemId || allItems[0]?.itemId;
    }
    const cur = s.items[selectedId];
    const evalRes = activeSlipKey === 'whiteFeather'
      ? evaluateFeatherOrder(FEATHER_ORDER_DEFAULT, cur)
      : evaluateCraftOrder(slipMeta, cur);

    const isWF = activeSlipKey === 'whiteFeather';
    const alreadyDelivered = isWF
      ? !!s.lea.deliveredItemId
      : (activeSlipKey === 'smallGuildBatch'
        ? !!s.social.smallGuild.smallOrderDone
        : s.receipts.some((r) => r.orderId === slipMeta.orderId));

    const leaSword = s.lea.deliveredItemId ? s.items[s.lea.deliveredItemId] : null;
    const canRepairLeaGuard = !!(
      s.westCart.cleared &&
      s.westCart.escortActual === 'lea' &&
      leaSword &&
      s.westCart.escortWeaponId === leaSword.itemId &&
      !s.westCart.guardRepaired
    );

    const carriedSameSlip = s.forge.activeOrderSlip?.orderId === slipMeta.orderId;
    const showExtraOrders = s.forge.firstIronDone || s.bran.repaired || s.lea.orderAccepted || s.forge.activeOrderSlip;

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="铁匠铺销售柜台">
        <div class="sheet-head">
          <h2>柜台 · ${slipMeta.title}</h2>
          <button type="button" class="sheet-close" id="cnt-close" aria-label="关闭">✕</button>
        </div>

        <!-- Order Slip Switcher (Beginner sees White Feather first; extra slips open cleanly as player progresses!) -->
        ${showExtraOrders ? `
          <div class="row" style="gap:4px;margin-bottom:7px">
            <button type="button" class="btn btn-sm ${activeSlipKey === 'whiteFeather' ? 'btn-teal' : 'btn-wood'}" data-slip-tab="whiteFeather" style="font-size:11px;min-height:30px;padding:2px 7px">白羽单</button>
            <button type="button" class="btn btn-sm ${activeSlipKey === 'heavyBreaker' ? 'btn-teal' : 'btn-wood'}" data-slip-tab="heavyBreaker" style="font-size:11px;min-height:30px;padding:2px 7px">破壳重剑</button>
            <button type="button" class="btn btn-sm ${activeSlipKey === 'smallGuildBatch' ? 'btn-teal' : 'btn-wood'}" data-slip-tab="smallGuildBatch" style="font-size:11px;min-height:30px;padding:2px 7px">${s.social.smallGuild.name}</button>
            <button type="button" class="btn btn-sm ${activeSlipKey === 'goldCollector' ? 'btn-teal' : 'btn-wood'}" data-slip-tab="goldCollector" style="font-size:11px;min-height:30px;padding:2px 7px">纯金仪剑</button>
          </div>
        ` : ''}

        <!-- F02: 4-Line Kraft Paper Order Slip with crisp numbers & handwritten signature -->
        <div class="kraft-slip" id="cnt-kraft-slip">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px">
            <span style="font-size:12px;font-weight:800">① ${slipMeta.squad} · ${slipMeta.purpose}</span>
            <span class="slip-sig">${slipMeta.signature}</span>
          </div>
          <div style="font-size:11.5px;line-height:1.45">
            ② 硬条件：<b>单手剑</b> ·
            ${slipMeta.requirePureMaterial === 'gold'
              ? `<b>十格纯黄金</b>`
              : `${slipMeta.minWeight ? `重量 <span class="slip-num">${slipMeta.minWeight}–${slipMeta.maxWeight}</span>` : `重量 ≤ <span class="slip-num">${slipMeta.maxWeight}</span>`} · 精钢 ≥ <span class="slip-num">${slipMeta.minSteel}</span>${slipMeta.acceptAlloySteelEquiv ? '（认可钢当量）' : '（限纯精钢）'}`}<br>
            ③ 偏好：<b>${HANDLE_LABELS[slipMeta.preferredHandle] || '皮缠柄'}</b>（合意小费 <span class="slip-num">+${slipMeta.tipGold} 金</span>）<br>
            ④ 货款：<span class="slip-num">${slipMeta.baseGold} 金</span>（合意共 <span class="slip-num">${slipMeta.baseGold + slipMeta.tipGold} 金</span>）
          </div>
          <div class="row" style="margin-top:6px">
            <button type="button" class="btn btn-sm ${carriedSameSlip ? 'btn-wood' : 'btn-teal'} grow" id="cnt-take-slip" data-take-slip="${activeSlipKey}">
              ${carriedSameSlip ? '✅ 已把此牛皮纸票带在身上（去铁砧照票锻打）' : '📋 领此牛皮纸票带去铁砧'}
            </button>
          </div>
        </div>

        ${isWF && !s.forge.clues.includes('lea_guard_clue') ? `
          <div style="padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.1);border:1px dashed #166a62;font-size:11.5px;margin-bottom:7px;display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span>💬 莉雅随口提了一句护手刮缰绳的小毛病…</span>
            <button type="button" class="btn btn-teal btn-sm" id="cnt-ask-lea-clue" style="min-height:28px;font-size:11px;padding:2px 8px">记入手记</button>
          </div>
        ` : ''}

        ${canRepairLeaGuard ? `
          <div style="padding:8px 9px;border-radius:7px;background:#dff0dc;border:1.5px solid #247039;margin-bottom:8px">
            <b style="color:#1b5a2e">✨ 莉雅回访修护手（西桥实战后）</b>
            <p style="font-size:12px;margin:4px 0 6px;color:#2e4a2b">
              “西桥割绳时护手震松了！还是你那把 <b>${leaSword.customName || leaSword.label}</b>（炉印：<b>${leaSword.makerMark}</b>），帮我敲三锤铆紧吧！”
            </p>
            <button type="button" class="btn btn-gold btn-sm" style="width:100%" id="cnt-repair-guard">
              🔨 轻敲铆紧护手（${s.westCart.guardRepairHits}/3）
            </button>
          </div>
        ` : (s.westCart.guardRepaired && isWF ? `
          <div style="padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.12);font-size:12px;color:#115048;margin-bottom:8px">
            ✅ 莉雅的原剑护手已完成回访维修（不重复维修或收款）。
          </div>
        ` : '')}

        ${cur ? `
          <div style="display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:8px;background:#183a34;border:1.5px solid #e0a742;color:#fff4dc;margin-bottom:8px">
            <div style="width:128px;height:60px;flex:none">${renderWeaponUnifiedSVG(cur, {
              orientation: 'horizontal',
              glow: !s.settings.reduceFlash,
              scaleMode: 'hand',
              makerMark: true,
            })}</div>
            <div style="min-width:0;flex:1;font-size:11.5px;line-height:1.4">
              <strong style="display:block;color:#ffe6a2">${cur.customName ? `${cur.customName} · ` : ''}${cur.label}</strong>
              <span>原炉印：<b>${cur.makerMark}</b></span><br>
              <span>重${cur.weight} · 钢${cur.steel}${cur.steelEquiv && cur.steelEquiv !== cur.steel ? `(当量${cur.steelEquiv})` : ''} · ${HANDLE_LABELS[cur.handle] || cur.handle} · ${cur.formed ? '已成形' : '未成形'}</span>
            </div>
          </div>

          <div style="padding:7px 9px;border-radius:7px;margin-bottom:8px;color:#fff;background:${evalRes.eligible && !alreadyDelivered ? '#185445' : '#5b221c'}" data-cnt-reason="${evalRes.reason}" data-cnt-total="${evalRes.total}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
              <strong style="font-size:12.5px">${alreadyDelivered ? '本单已交剑（不重复交货）' : (WORLD_REASON_TEXT[evalRes.reason] || evalRes.reason)}</strong>
              <span style="font:800 16px var(--serif);color:#ffe48a">${alreadyDelivered ? '0' : evalRes.total} 金</span>
            </div>
            <small style="font-size:11px;opacity:0.9">${evalRes.eligible && !alreadyDelivered ? `基 ${evalRes.base} + 费 ${evalRes.tip} ｜ 实物将在确认时转交` : '取消或拒收均不扣料、不发钱、不锁货'}</small>
          </div>
        ` : ''}

        <!-- Selectable inventory list -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:132px;overflow-y:auto;margin-bottom:8px">
          ${allItems.map((it) => {
            const ownerTag = it.owner === 'warehouse' ? '货架闲置'
              : it.owner === 'equipped:smith' ? '掌柜穿戴'
              : it.owner === 'equipped:bran' ? '布兰持有'
              : it.owner === 'consigned:guild' ? '公会寄售中'
              : it.owner === 'sold:lea' ? '已交莉雅'
              : it.owner.startsWith('sold:') ? '已售留档' : it.owner;
            return `
              <button type="button" class="npill ${it.itemId === selectedId ? 'on' : ''}" data-pick-item="${it.itemId}" style="padding:5px;text-align:left;font-size:11px;line-height:1.25">
                <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${it.customName || it.label}</div>
                <small style="opacity:0.85">重${it.weight} 钢${it.steel} · ${ownerTag}</small>
              </button>
            `;
          }).join('')}
        </div>

        ${confirmStep && evalRes.eligible && !alreadyDelivered ? `
          <div style="padding:8px;border-radius:7px;background:#fff4d4;border:2px solid #a83324;margin-bottom:8px;font-size:12px">
            确认把「<b>${cur.customName || cur.label}</b>」（原炉印：<b>${cur.makerMark}</b>）以 <b>${evalRes.total} 金</b> 交付给${slipMeta.customer}？交付后不可再次穿戴或出售。
            <div class="row" style="margin-top:6px">
              <button type="button" class="btn btn-wood btn-sm" id="cnt-cancel-confirm">取消返回</button>
              <button type="button" class="btn btn-crimson btn-sm grow" id="cnt-do-deliver">确认交剑（+${evalRes.total} 金）</button>
            </div>
          </div>
        ` : `
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="cnt-open-confirm" ${(!evalRes.eligible || alreadyDelivered) ? 'disabled' : ''}>
              ${alreadyDelivered ? '本单已完成交付' : (evalRes.eligible ? `交剑收款（${evalRes.total} 金）` : '当前不可交付')}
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

    layerEl.querySelectorAll('[data-slip-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.select();
        activeSlipKey = b.getAttribute('data-slip-tab');
        confirmStep = false;
        render();
      });
    });

    // F02: Carry foldable kraft-paper slip from counter to anvil!
    layerEl.querySelector('#cnt-take-slip')?.addEventListener('click', () => {
      sfx.stamp();
      mutateWorld((st) => {
        st.forge.activeOrderSlip = { ...slipMeta, slipKey: activeSlipKey, accepted: true };
        st.forge.slipCollapsed = false;
        if (slipMeta.recommendedRecipeId && !st.notebook.recommended.includes(slipMeta.recommendedRecipeId)) {
          st.notebook.recommended.push(slipMeta.recommendedRecipeId);
        }
        if (slipMeta.recommendedRecipeId && !st.notebook.known.includes(slipMeta.recommendedRecipeId)) {
          st.notebook.known.push(slipMeta.recommendedRecipeId);
        }
        if (activeSlipKey === 'smallGuildBatch') {
          st.social.smallGuild.smallOrderAccepted = true;
        }
      });
      playPresentationBanner('orderAccept', {
        title: slipMeta.title,
        subtitle: `已把牛皮纸票带在身上，走到铁砧旁即可照票十格配料`,
      }, { reduceFlash: getWorldState().settings.reduceFlash, skipAnim: getWorldState().settings.skipAnim });
      onToast?.(`已领「${slipMeta.title}」牛皮纸票！走到铁砧旁即可折叠对照配料`);
      render();
    });

    // F19: Skippable craft clue from Lea (guard scraping reins -> inward guard fold!)
    layerEl.querySelector('#cnt-ask-lea-clue')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        if (!st.forge.clues.includes('lea_guard_clue')) st.forge.clues.push('lea_guard_clue');
        if (!st.notebook.rumors.includes('swallow_return_clue')) st.notebook.rumors.push('swallow_return_clue');
        if (!st.notebook.memories.some((m) => m.id === 'mem-lea-reins')) {
          st.notebook.memories.push({ id: 'mem-lea-reins', who: '莉雅', text: '提到西桥单手拔剑时普通护手容易刮到缰绳，若把靠缰一侧护手向内折也许更顺手。' });
        }
      });
      onToast?.('手记记下线索：「靠缰一侧护手向内折」可避免刮缰！');
      render();
    });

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
      if (deliverLock) return;
      const stCheck = getWorldState();
      if (isWF && stCheck.lea.deliveredItemId) return;
      if (!isWF && stCheck.receipts.some((r) => r.orderId === slipMeta.orderId)) return;

      const latestItem = stCheck.items[selectedId];
      const latestEval = isWF
        ? evaluateFeatherOrder(FEATHER_ORDER_DEFAULT, latestItem)
        : evaluateCraftOrder(slipMeta, latestItem);
      if (!latestEval.eligible) return;
      deliverLock = true;

      const receiptNo = `${isWF ? 'WY' : 'OD'}-${String(Date.now()).slice(-4)}`;
      // F29: Record base wage/payment & tip clearly!
      const cashEntry = recordCash(
        latestEval.total,
        isWF ? 'feather_delivery' : 'order_delivery',
        `${slipMeta.title}成交：${latestItem.customName || latestItem.label}（基${latestEval.base}+小费${latestEval.tip}）`,
        slipMeta.orderId
      );

      if (cashEntry) {
        mutateWorld((st) => {
          const it = st.items[selectedId];
          it.owner = isWF ? 'sold:lea' : `sold:${slipMeta.wielderId || 'client'}`;
          it.firstWielder = slipMeta.customer;
          if (isWF) {
            st.lea.orderAccepted = true;
            st.lea.deliveredItemId = selectedId;
            st.lea.deliveredReceiptNo = receiptNo;
            st.lea.state = 'walkingToBridge';
            st.lea.pathIndex = 0;
            st.lea.x = 895;
            st.lea.y = 3430;
            // F25: Record personal memory & org contribution (NO numeric affection!)
            if (!st.notebook.memories.some((m) => m.id === 'mem-lea-sword')) {
              st.notebook.memories.push({ id: 'mem-lea-sword', who: '莉雅', text: `亲手接过「${it.customName || it.label}」（${it.makerMark}），满意其单手出鞘手感。` });
            }
            if (!st.notebook.contributions.some((c) => c.id === 'contrib-wf-01')) {
              st.notebook.contributions.push({ id: 'contrib-wf-01', org: '白羽游侠队', text: `交付西桥护运定制单手剑（收据 ${receiptNo}）` });
            }
          }
          // F27: Small Guild growth arc upon real order fulfillment!
          if (activeSlipKey === 'smallGuildBatch') {
            st.social.smallGuild.smallOrderAccepted = true;
            st.social.smallGuild.smallOrderDone = true;
            st.social.smallGuild.benchSlotUnlocked = true;
            st.social.smallGuild.depositUnlocked = true;
            st.social.smallGuild.bigGuildInvited = true;
            st.social.smallGuild.growthTier = Math.max(st.social.smallGuild.growthTier, 2);
            if (!st.notebook.contributions.some((c) => c.id === 'contrib-sg-01')) {
              st.notebook.contributions.push({ id: 'contrib-sg-01', org: st.social.smallGuild.name, text: '完成首批巡防单履约，解锁新工位、订金与大公会合作引荐' });
            }
          }
          st.receipts.push({
            receiptNo,
            orderId: slipMeta.orderId,
            itemId: selectedId,
            itemLabel: it.customName || it.label,
            makerMark: it.makerMark,
            buyerId: slipMeta.wielderId || 'client',
            buyerName: slipMeta.customer,
            baseGold: latestEval.base,
            tipGold: latestEval.tip,
            paidGold: latestEval.total,
            ledgerId: cashEntry.id,
          });
        });
        sfx.stamp();
        setTimeout(() => sfx.coin(), 110);
        onEquipChanged?.();
        onToast?.(`交剑成功！实收 ${latestEval.total} 金（收据 ${receiptNo}）`);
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
          st.social.whiteFeatherReferred = true;
          st.social.sparringTrial.invited = true;
          if (!st.notebook.memories.some((m) => m.id === 'mem-lea-repair')) {
            st.notebook.memories.push({ id: 'mem-lea-repair', who: '莉雅', text: '西桥通车后带原剑回铺修好护手，并向公会推荐了你的手艺（开启试刀会邀请）。' });
          }
        }
      });
      if (getWorldState().westCart.guardRepaired) {
        sfx.bell();
        onToast?.('莉雅原剑护手已铆紧！白羽游侠队已向公会引荐你参加试刀会');
      }
      render();
    });
  }

  render();
}
