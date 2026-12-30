// Batch 1–5 White Feather & Multi-Order Counter Overlay (W13–W23, F02, F04, F05, F17, F19, F23, F26, F27).
// - Supports carrying foldable kraft-paper slips (White Feather / Heavy Breaker / Gold Collector / Small Guild) to the anvil!
// - Evaluates White Feather strictly through `evaluateFeatherOrder` (all 8 feather.json cases) & other slips via `evaluateCraftOrder`.
// - Displays unified weapon art (`renderWeaponUnifiedSVG`, including hidden "燕返"!), custom names & frozen makerMark.

import { getWorldState, mutateWorld } from './state.js';
import { WORLD_REASON_TEXT } from './pricing.js';
import { getOrderSpecById, gripText, ORDER_SLIPS } from './forge-data.js';
import { evaluateCraftOrder, latestMatchingBlade } from './forge-rules.js';
import { applyItemDestination, takeSmallGuildDeposit, refundSmallGuildDeposit } from './forge-tx.js';
import { newCraft, validCraft } from './craft-rules.js';
import {
  abandonMaevePatrolSupply,
  evaluateMaevePatrolSupplyOffer,
  evaluatePatrolOrderChoice,
  findReadyMaevePatrolSword,
  finishMaevePatrolSword,
  isMaevePatrolSword,
  isPatrolOrderSettled,
  patrolSupplyMetrics,
  patrolSupplySpec,
  patrolSupplyStage,
  quotePatrolSupplyDelivery,
  saveMaevePatrolCraft,
  startMaevePatrolSupply,
} from './patrol-supply.js';
import { renderWeaponUnifiedSVG, playPresentationBanner } from './art-theme.js';
import { HANDLE_LABELS } from '../../data/preview.js';
import { sfx } from '../../audio/sfx.js';

export function mountCounterOverlay(layerEl, { onToast, onClose, onEquipChanged, initialSlipKey, openBench }) {
  let activeSlipKey = Object.hasOwn(ORDER_SLIPS, initialSlipKey) ? initialSlipKey : 'whiteFeather';
  let selectedId = null;
  let confirmStep = false;
  let deliverLock = false;
  let supplyTermsOpen = false;
  let supplyDismissed = false;
  let supplyBench = null;
  let supplyCraft = null;
  let startLock = false;

  function onSupplyInterrupt() {
    if (supplyBench && supplyCraft) saveMaevePatrolCraft(supplyCraft);
  }
  function teardownBench() {
    window.removeEventListener('pagehide', onSupplyInterrupt);
    window.removeEventListener('blur', onSupplyInterrupt);
    supplyBench?.close();
    supplyBench = null;
    supplyCraft = null;
    startLock = false;
  }

  function closeOverlayAll() {
    teardownBench();
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function launchMaeveSupplyBench() {
    if (startLock || supplyBench) return;
    if (!openBench) {
      sfx.warn();
      onToast?.('当前视图未载入四工序锻造台');
      return;
    }
    startLock = true;
    const started = startMaevePatrolSupply();
    if (!started.ok) {
      startLock = false;
      sfx.warn();
      onToast?.(started.reason === 'already_ready' ? '客供巡防剑已出炉，请直接在下方交付' : '当前不满足梅芙借料条件');
      render();
      return;
    }
    const curState = getWorldState();
    const metrics = patrolSupplyMetrics();
    const kept = curState.social?.smallGuild?.patrolSupply?.craft;
    supplyCraft = validCraft(kept)
      ? structuredClone(kept)
      : newCraft({
        metrics,
        profileId: 'light',
        seed: Date.now() & 0x7fffffff,
        easy: false,
        luck: 0.4,
        handle: ORDER_SLIPS.smallGuildBatch.preferredHandle || 'wood',
      });
    saveMaevePatrolCraft(supplyCraft);
    window.addEventListener('pagehide', onSupplyInterrupt);
    window.addEventListener('blur', onSupplyInterrupt);
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    supplyBench = openBench({
      craft: supplyCraft,
      metrics,
      order: patrolSupplySpec(),
      first: false,
      opened: Boolean(kept),
      save: (c) => saveMaevePatrolCraft(c),
      commit(c) {
        return finishMaevePatrolSword(c);
      },
      done(item) {
        teardownBench();
        layerEl.hidden = false;
        activeSlipKey = 'smallGuildBatch';
        const ready = item?.itemId ? item : findReadyMaevePatrolSword(getWorldState());
        if (ready?.itemId) selectedId = ready.itemId;
        confirmStep = false;
        supplyTermsOpen = false;
        onToast?.('梅芙客供巡防剑已出炉！请确认交付哈克（仅收净加工费）');
        render();
      },
      exit: {
        keep() {
          if (supplyCraft) saveMaevePatrolCraft(supplyCraft);
          teardownBench();
          layerEl.hidden = false;
          onToast?.('已暂放梅芙客供剑坯，可随时从柜台续打（自有草稿不受影响）');
          render();
        },
        drop() {
          abandonMaevePatrolSupply();
          teardownBench();
          layerEl.hidden = false;
          supplyTermsOpen = false;
          onToast?.('已放弃这炉借料，客料原样退回（未动库存与金币）');
          render();
        },
      },
    });
    startLock = false;
  }

  function render() {
    const s = getWorldState();
    // R03: Single authoritative order spec looked up by orderId/slipKey for BOTH slip display & pricing!
    const slipMeta = getOrderSpecById(activeSlipKey);
    const isSGFirst = slipMeta.orderId === 'order-small-guild-01';
    const supplyStage = patrolSupplyStage(s);
    const readySupplyItem = supplyStage === 'ready' ? findReadyMaevePatrolSword(s) : null;
    const supplyOffer = isSGFirst && supplyStage === 'none' ? evaluateMaevePatrolSupplyOffer(s) : null;
    const allItems = Object.values(s.items);
    if (!selectedId || !s.items[selectedId]) {
      const made = s.forge.activeOrderSlip?.orderId === slipMeta.orderId
        ? latestMatchingBlade(slipMeta, s.items) : null;
      selectedId = (isSGFirst && readySupplyItem?.itemId)
        || made?.itemId
        || allItems.find((x) => x.owner === 'warehouse')?.itemId
        || allItems[0]?.itemId;
    }
    const cur = s.items[selectedId];
    const evalRes = evaluatePatrolOrderChoice(s, slipMeta, cur);
    const supplyQuote = quotePatrolSupplyDelivery(slipMeta, cur, evalRes);

    const isWF = slipMeta.orderId === 'order-white-feather-01';
    const isSGDeposit = slipMeta.orderId === 'order-small-guild-deposit-01';
    const isBGCoop = slipMeta.orderId === 'order-big-guild-coop-01';
    const sg = s.social.smallGuild;
    const heldDep = isSGDeposit && sg.depositActive?.status === 'held' ? sg.depositActive : null;
    const depositDeducted = heldDep ? (Number(heldDep.amount) || 35) : 0;
    const suppliedDeducted = supplyQuote.suppliedDeduction;
    const netTotal = Math.max(0, evalRes.total - depositDeducted - suppliedDeducted);
    const alreadyDelivered = isWF
      ? !!s.lea.deliveredItemId
      : (slipMeta.orderId === 'order-small-guild-01'
        ? isPatrolOrderSettled(s)
        : s.receipts.some((r) => r.orderId === slipMeta.orderId));
    const storedOrderStatus = s.forge.orderStates?.[slipMeta.orderId];
    const orderStatus = alreadyDelivered
      ? 'settled'
      : (s.forge.activeOrderSlip?.orderId === slipMeta.orderId
        ? 'carried'
        : (storedOrderStatus === 'returned' ? 'returned' : 'available'));
    const settledReceipt = alreadyDelivered
      ? s.receipts.find((r) => r.orderId === slipMeta.orderId)
      : null;

    const leaSword = s.lea.deliveredItemId ? s.items[s.lea.deliveredItemId] : null;
    const canRepairLeaGuard = !!(
      s.westCart.cleared &&
      s.westCart.escortActual === 'lea' &&
      leaSword &&
      s.westCart.escortWeaponId === leaSword.itemId &&
      !s.westCart.guardRepaired
    );

    const carriedSameSlip = orderStatus === 'carried';
    const showExtraOrders = s.forge.firstIronDone || s.bran.repaired || s.lea.orderAccepted || s.forge.activeOrderSlip || Object.keys(s.forge.orderStates || {}).length > 0 || s.chapter1?.maeveDecision === 'guided_small_guild' || s.social?.smallGuild?.smallOrderAccepted;
    const bgDeclinedNow = isBGCoop && sg.bigGuildCoopDeclined && !sg.bigGuildCoopAccepted && !alreadyDelivered;

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="铁匠铺销售柜台">
        <div class="sheet-head">
          <h2>柜台 · ${slipMeta.title}</h2>
          <button type="button" class="sheet-close" id="cnt-close" aria-label="关闭">✕</button>
        </div>

        <!-- Order Slip Switcher (Beginner sees White Feather first; R18 staged tabs unlock ONLY after real prior stage!) -->
        ${showExtraOrders ? `
          <div class="row" style="gap:4px;margin-bottom:7px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm ${activeSlipKey === 'whiteFeather' ? 'btn-teal' : 'btn-wood'}" data-slip-tab="whiteFeather" style="font-size:11px;min-height:30px;padding:2px 7px">白羽单</button>
            <button type="button" class="btn btn-sm ${activeSlipKey === 'heavyBreaker' ? 'btn-teal' : 'btn-wood'}" data-slip-tab="heavyBreaker" style="font-size:11px;min-height:30px;padding:2px 7px">破壳重剑</button>
            <button type="button" class="btn btn-sm ${activeSlipKey === 'smallGuildBatch' ? 'btn-teal' : 'btn-wood'}" data-slip-tab="smallGuildBatch" style="font-size:11px;min-height:30px;padding:2px 7px">${sg.name}</button>
            ${sg.depositUnlocked ? `<button type="button" class="btn btn-sm ${activeSlipKey === 'smallGuildDeposit' ? 'btn-teal' : 'btn-wood'}" data-slip-tab="smallGuildDeposit" style="font-size:11px;min-height:30px;padding:2px 7px">互助订金单</button>` : ''}
            ${sg.bigGuildInvited ? `<button type="button" class="btn btn-sm ${activeSlipKey === 'bigGuildCoop' ? 'btn-teal' : 'btn-wood'}" data-slip-tab="bigGuildCoop" style="font-size:11px;min-height:30px;padding:2px 7px">大公会合作</button>` : ''}
            <button type="button" class="btn btn-sm ${activeSlipKey === 'goldCollector' ? 'btn-teal' : 'btn-wood'}" data-slip-tab="goldCollector" style="font-size:11px;min-height:30px;padding:2px 7px">纯金仪剑</button>
          </div>
        ` : ''}

        <!-- R17: Next-visit real-event reaction from Lea (strictly grounded in what actually happened!) -->
        ${isWF && s.westCart.cleared ? `
          <div id="cnt-lea-reaction" style="padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.1);border:1px solid rgba(22,106,98,0.35);font-size:11.5px;color:#114a44;margin-bottom:7px">
            💬 莉雅：${s.westCart.guardRepaired
              ? `「第 ${s.westCart.tripNo} 车麦通车后护手也铆得稳稳当当，白羽游侠队已经替你向格雷文会长递上引荐函啦！」`
              : s.westCart.escortActual === 'lea'
                ? `「第 ${s.westCart.tripNo} 车麦顺利过西桥了！只是斩断粗绳时护手震松了点，正等你帮原剑敲三锤呢。」`
                : `「听商队说第 ${s.westCart.tripNo} 车麦已由<b>${s.westCart.escortActual === 'bran' ? '布兰' : s.smith.name}</b>护过西桥了！北路通车真是好消息。」`}
          </div>
        ` : ''}

        <!-- F02 & R18: 4-Line Kraft Paper Order Slip with crisp numbers, real Advance Deposit controls & Big Guild accept/decline -->
        <div class="kraft-slip" id="cnt-kraft-slip">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px">
            <span style="font-size:12px;font-weight:800">① ${slipMeta.squad} · ${slipMeta.purpose}</span>
            <span class="slip-sig">${slipMeta.signature}</span>
          </div>
          <div style="font-size:11.5px;line-height:1.45">
            ② 硬条件：<b>${gripText(slipMeta)}</b> ·
            ${slipMeta.requirePureMaterial === 'gold'
              ? `<b>十格纯黄金</b>`
              : `${slipMeta.minWeight ? `重量 <span class="slip-num">${slipMeta.minWeight}–${slipMeta.maxWeight}</span>` : `重量 ≤ <span class="slip-num">${slipMeta.maxWeight}</span>`} · 精钢 ≥ <span class="slip-num">${slipMeta.minSteel}</span>${slipMeta.acceptAlloySteelEquiv ? '（认可钢当量）' : '（限纯精钢）'}`}<br>
            ③ 偏好：<b>${HANDLE_LABELS[slipMeta.preferredHandle] || '皮缠柄'}</b>（合意小费 <span class="slip-num">+${slipMeta.tipGold} 金</span>）<br>
            ④ 货款：<span class="slip-num">${slipMeta.baseGold} 金</span>（合意共 <span class="slip-num">${slipMeta.baseGold + slipMeta.tipGold} 金</span>${isSGDeposit ? ` · 可预收订金 <span class="slip-num">${slipMeta.depositGold} 金</span>` : ''}）
          </div>
          ${isSGDeposit && !alreadyDelivered ? `
            <div id="cnt-sg-deposit-bar" style="margin-top:6px;padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.12);border:1px solid #166a62;font-size:11px">
              ${heldDep
                ? `💰 <b>已预收订金 +${heldDep.amount} 金</b>（流水 <code>${heldDep.ledgerId}</code>），交剑时自动抵扣余款；若取消须退还 ${heldDep.amount} 金。<br>
                   <button type="button" class="btn btn-wood btn-sm" id="cnt-sg-refund-deposit" style="margin-top:4px;min-height:28px;font-size:11px">退还 ${heldDep.amount} 金订金并取消续单</button>`
                : `💰 <b>互助会订金机制（Stage 1 实际福利）</b>：接单即可先收 <b>+${slipMeta.depositGold} 金</b> 订金周转（独立流水、交剑抵扣余款，履约后开启大公会合作）。<br>
                   <button type="button" class="btn btn-teal btn-sm" id="cnt-sg-take-deposit" style="margin-top:4px;min-height:28px;font-size:11px">💰 签收并预收 ${slipMeta.depositGold} 金订金</button>`}
            </div>
          ` : ''}
          ${isBGCoop && !alreadyDelivered ? `
            <div id="cnt-bg-coop-bar" style="margin-top:6px;padding:6px 8px;border-radius:6px;background:rgba(166,40,28,0.08);border:1px solid #9c5a24;font-size:11px">
              ${sg.bigGuildCoopAccepted
                ? `🏛️ <b>已接下大公会合作试单</b>（与掌柜公会评级分开记录，随时可改推辞）
                   <button type="button" class="btn btn-wood btn-sm" id="cnt-bg-decline" style="margin-left:6px;min-height:26px;font-size:10.5px">改推辞此合作单</button>`
                : `🏛️ <b>大公会合作试单（可接可推辞，零惩罚）</b>${bgDeclinedNow ? ' — 当前已暂辞，随时可改接' : ''}：
                   <div class="row" style="gap:5px;margin-top:4px">
                     <button type="button" class="btn btn-teal btn-sm grow" id="cnt-bg-accept" style="min-height:28px;font-size:11px">接受大公会合作试单</button>
                     <button type="button" class="btn btn-wood btn-sm" id="cnt-bg-decline" style="min-height:28px;font-size:11px">推辞（零惩罚）</button>
                   </div>`}
            </div>
          ` : ''}
          <div class="row" style="margin-top:6px;gap:5px" data-order-status="${orderStatus}">
            ${alreadyDelivered ? `
              <div style="font-size:11.5px;color:#145850;font-weight:700;padding:4px 6px">✅ 此单已结清${settledReceipt ? `（收据 ${settledReceipt.receiptNo} · ${settledReceipt.suppliedMaterialCost ? `梅芙客供净加工费 ${settledReceipt.paidGold} 金，总价 ${settledReceipt.grossTotal} 扣客料估值 ${settledReceipt.suppliedMaterialCost} 金` : `实付 ${settledReceipt.paidGold} 金${settledReceipt.depositDeducted ? `，另已抵扣订金 ${settledReceipt.depositDeducted} 金` : ''}`}）` : ''}，不再带回炉前</div>
            ` : (carriedSameSlip ? `
              <button type="button" class="btn btn-sm btn-wood grow" id="cnt-take-slip" data-take-slip="${activeSlipKey}" disabled>✅ 已领票 · 铁砧可查要求</button>
              <button type="button" class="btn btn-sm btn-wood" id="cnt-return-slip">放回纸票</button>
            ` : `
              <button type="button" class="btn btn-sm btn-teal grow" id="cnt-take-slip" data-take-slip="${activeSlipKey}" ${bgDeclinedNow ? 'disabled' : ''}>
                ${bgDeclinedNow ? '已推辞（点击上方「接受」可重开）' : (orderStatus === 'returned' ? '📋 重新领票，去铁砧配料' : '📋 领票，去铁砧配料')}
              </button>
            `)}
          </div>
        </div>

        ${isSGFirst && !alreadyDelivered && readySupplyItem ? `
          <div id="cnt-maeve-supply-box" data-supply-state="ready" data-bound-item-id="${readySupplyItem.itemId}" style="padding:7px 9px;border-radius:7px;background:#dff0ee;border:1.5px solid #166a62;font-size:11.5px;color:#104742;margin-bottom:7px;line-height:1.45">
            🕯️ <b>梅芙客供巡防剑已出炉</b>（8 轻铁 + 2 精钢 · 料值 84 金不入库；本单已绑定此剑，不可改用其他库存剑绕过或转卖）。请在下方核对并确认交剑，仅收净加工费 <b>${quotePatrolSupplyDelivery(slipMeta, readySupplyItem, evaluateCraftOrder(slipMeta, readySupplyItem)).netPaid} 金</b>。
            ${cur?.itemId !== readySupplyItem.itemId ? `
              <div class="row" style="gap:5px;margin-top:5px">
                <button type="button" class="btn btn-teal btn-sm" id="cnt-pick-bound-maeve" style="min-height:28px;font-size:11px">切回已绑定的梅芙客供剑</button>
              </div>
            ` : ''}
          </div>
        ` : (isSGFirst && !alreadyDelivered && supplyStage === 'forging' ? `
          <div id="cnt-maeve-supply-box" data-supply-state="forging" style="padding:7px 9px;border-radius:7px;background:#fff4d8;border:1.5px solid #b57c32;font-size:11.5px;color:#4f2e12;margin-bottom:7px;line-height:1.45">
            🔥 <b>梅芙客供巡防剑坯待续打</b>（8 轻铁 + 2 精钢 · 单手剑；客料不入库存，自有配料草稿不受影响）。
            <div class="row" style="gap:5px;margin-top:5px">
              <button type="button" class="btn btn-gold btn-sm grow" id="cnt-maeve-supply-resume" style="min-height:30px;font-size:11px">继续打梅芙客供巡防剑</button>
              <button type="button" class="btn btn-wood btn-sm" id="cnt-maeve-supply-abandon" style="min-height:30px;font-size:11px">放弃借料</button>
            </div>
          </div>
        ` : (isSGFirst && !alreadyDelivered && supplyOffer?.eligible ? (supplyDismissed && !supplyTermsOpen ? `
          <div id="cnt-maeve-supply-box" data-supply-state="dismissed" style="margin-bottom:7px">
            <button type="button" class="btn btn-wood btn-sm" id="cnt-maeve-supply-reopen" style="width:100%;min-height:28px;font-size:11px">🕯️ 仍缺熟方料？问梅芙借一炉料</button>
          </div>
        ` : (!supplyTermsOpen ? `
          <div id="cnt-maeve-supply-box" data-supply-state="hint" style="padding:7px 9px;border-radius:7px;background:#eef5f2;border:1.5px solid #166a62;font-size:11.5px;color:#114a44;margin-bottom:7px;line-height:1.45">
            🕯️ <b>问梅芙借一炉料</b>：铺里随身加仓库眼下凑不出巡防剑熟方，梅芙只担这一把，可借一炉客料救急。
            <div class="row" style="gap:5px;margin-top:5px">
              <button type="button" class="btn btn-wood btn-sm" id="cnt-maeve-supply-own" style="min-height:30px;font-size:11px">照常用自己的料</button>
              <button type="button" class="btn btn-teal btn-sm grow" id="cnt-maeve-supply-terms" style="min-height:30px;font-size:11px">看看来料条件</button>
            </div>
          </div>
        ` : `
          <div id="cnt-maeve-supply-box" data-supply-state="terms" style="padding:8px 9px;border-radius:7px;background:#eef5f2;border:1.5px solid #166a62;font-size:11.5px;color:#114a44;margin-bottom:7px;line-height:1.5">
            <b>🕯️ 问梅芙借一炉料 · 来料条件（仅限本把巡防剑）</b><br>
            • <b>来料</b>：8 轻铁 + 2 精钢（单手剑，重 ${supplyOffer.quote.weight}，料值 <b>${supplyOffer.quote.suppliedMaterialCost} 金</b>；<b>不入库存</b>，弃炉原样退回、不折现金）<br>
            • <b>实际工钱</b>：从应付总价扣掉 ${supplyOffer.quote.suppliedMaterialCost} 金客料估值，仅收净加工费 —— 皮柄 <b>${supplyOffer.quote.laborBaseGold} 金</b>（${supplyOffer.quote.baseGross} − ${supplyOffer.quote.suppliedMaterialCost}），木柄 <b>${supplyOffer.quote.laborWoodGold} 金</b>（${supplyOffer.quote.woodGross} − ${supplyOffer.quote.suppliedMaterialCost}，木柄小费 +${supplyOffer.quote.tipGold} 金只算一次）<br>
            • <b>偏好与工艺</b>：哈克偏爱<b>木柄（+${supplyOffer.quote.tipGold} 金）</b>；沿用正式熔炼/锻打/开刃/落柄与你的炉印，落柄时可自由换柄，失败可重试<br>
            • <b>去向</b>：成品锁定专交<b>哈克巡防首单（艾琳佩用）</b>，不可自用、送人、寄售或转卖他单
            <div class="row" style="gap:5px;margin-top:6px">
              <button type="button" class="btn btn-gold btn-sm grow" id="cnt-maeve-supply-start" style="min-height:32px;font-size:11px">借这一炉料，上砧打巡防剑</button>
              <button type="button" class="btn btn-wood btn-sm" id="cnt-maeve-supply-own" style="min-height:32px;font-size:11px">照常用自己的料</button>
            </div>
          </div>
        `)) : ''))}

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

          <div style="padding:7px 9px;border-radius:7px;margin-bottom:8px;color:#fff;background:${evalRes.eligible && !alreadyDelivered && !bgDeclinedNow ? '#185445' : '#5b221c'}" data-cnt-reason="${evalRes.reason}" data-cnt-total="${netTotal}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
              <strong style="font-size:12.5px">${alreadyDelivered ? '本单已交剑（不重复交货）' : bgDeclinedNow ? '已推辞此合作单' : (WORLD_REASON_TEXT[evalRes.reason] || evalRes.reason)}</strong>
              <span style="font:800 16px var(--serif);color:#ffe48a">${alreadyDelivered || bgDeclinedNow ? '0' : netTotal} 金</span>
            </div>
            <small style="font-size:11px;opacity:0.9">${evalRes.eligible && !alreadyDelivered && !bgDeclinedNow
              ? (suppliedDeducted > 0
                ? `总价 ${evalRes.total}（基 ${evalRes.base} + 费 ${evalRes.tip}） - 梅芙客料估值 ${suppliedDeducted} = 净加工费 ${netTotal} 金`
                : depositDeducted > 0
                  ? `基 ${evalRes.base} + 费 ${evalRes.tip} - 已收订金 ${depositDeducted} = 余款 ${netTotal} 金`
                  : `基 ${evalRes.base} + 费 ${evalRes.tip} ｜ 实物将在确认时转交`)
              : (evalRes.reason === 'maeve_supply_bound' && readySupplyItem
                ? `本单已绑定梅芙客供剑「${readySupplyItem.customName || readySupplyItem.label}」，换装或旧剑均不可绕过`
                : evalRes.reason === 'trial_requires_hand_forged'
                  ? '梅芙试单要求亲手用客料新造单手剑，货架现货与旧剑均不可替交'
                  : '取消或拒收均不扣料、不发钱、不锁货')}</small>
          </div>
        ` : ''}

        <!-- Selectable inventory list -->
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;max-height:132px;overflow-y:auto;overflow-x:hidden;margin-bottom:8px">
          ${allItems.map((it) => {
            const boundLocked = Boolean(isSGFirst && !alreadyDelivered && readySupplyItem && it.itemId !== readySupplyItem.itemId);
            const ownerTag = it.owner === 'warehouse' ? '货架闲置'
              : (it.owner === 'reserved' && isMaevePatrolSword(it)) ? '梅芙客供·专交巡防'
              : it.owner === 'equipped:smith' ? '掌柜穿戴'
              : it.owner === 'equipped:bran' ? '布兰持有'
              : it.owner === 'consigned:guild' ? '公会寄售中'
              : it.owner === 'sold:lea' ? '已交莉雅'
              : it.owner === 'sold:savin' ? '已交塞文'
              : it.owner === 'sold:bran' ? '已交布兰'
              : it.owner === 'sold:hark' ? '已交铁炉互助会'
              : it.owner.startsWith('sold:') ? '已售留档' : it.owner;
            return `
              <button type="button" class="npill ${it.itemId === selectedId ? 'on' : ''}" data-pick-item="${it.itemId}" ${boundLocked ? 'data-bound-locked="1"' : ''} style="min-width:0;padding:5px;text-align:left;font-size:11px;line-height:1.25${boundLocked ? ';opacity:0.68' : ''}">
                <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${it.customName || it.label}</div>
                <small style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0.85">重${it.weight} 钢${it.steel} · ${ownerTag}${boundLocked ? '·不可替交' : ''}</small>
              </button>
            `;
          }).join('')}
        </div>

        ${confirmStep && evalRes.eligible && !alreadyDelivered && !bgDeclinedNow ? `
          <div style="padding:8px;border-radius:7px;background:#fff4d4;border:2px solid #a83324;margin-bottom:8px;font-size:12px">
            ${suppliedDeducted > 0
              ? `确认把梅芙客供剑「<b>${cur.customName || cur.label}</b>」（原炉印：<b>${cur.makerMark}</b>）交付给${slipMeta.customer}？总价 <b>${evalRes.total} 金</b> 扣掉客料估值 <b>${suppliedDeducted} 金</b> 后，实收净加工费 <b>${netTotal} 金</b>（不退客料、交付后不可再用）。`
              : `确认把「<b>${cur.customName || cur.label}</b>」（原炉印：<b>${cur.makerMark}</b>）交付给${slipMeta.customer}${depositDeducted > 0 ? `，抵扣已收订金 <b>${depositDeducted} 金</b> 后实收余款 <b>${netTotal} 金</b>` : `，实收 <b>${netTotal} 金</b>`}？交付后不可再次穿戴或出售。`}
            <div class="row" style="margin-top:6px">
              <button type="button" class="btn btn-wood btn-sm" id="cnt-cancel-confirm">取消返回</button>
              <button type="button" class="btn btn-crimson btn-sm grow" id="cnt-do-deliver">确认交剑（+${netTotal} 金）</button>
            </div>
          </div>
        ` : `
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="cnt-open-confirm" ${(!evalRes.eligible || alreadyDelivered || bgDeclinedNow) ? 'disabled' : ''}>
              ${alreadyDelivered ? '本单已完成交付' : bgDeclinedNow ? '已推辞此合作单' : (evalRes.eligible ? (suppliedDeducted > 0 ? `交付客供剑（净加工费 +${netTotal} 金）` : depositDeducted > 0 ? `交剑结清余款（+${netTotal} 金）` : `交剑收款（${netTotal} 金）`) : (evalRes.reason === 'maeve_supply_bound' ? '仅可交付绑定客供剑' : evalRes.reason === 'trial_requires_hand_forged' ? '需亲手打制梅芙试单剑' : '当前不可交付'))}
            </button>
            <button type="button" class="btn btn-wood btn-sm" id="cnt-dismiss">离开柜台</button>
          </div>
        `}
      </section>
    `;

    layerEl.querySelector('#cnt-close')?.addEventListener('click', closeOverlayAll);
    layerEl.querySelector('#cnt-dismiss')?.addEventListener('click', closeOverlayAll);

    layerEl.querySelector('#cnt-pick-bound-maeve')?.addEventListener('click', () => {
      if (!readySupplyItem?.itemId) return;
      sfx.select();
      selectedId = readySupplyItem.itemId;
      confirmStep = false;
      render();
    });

    layerEl.querySelector('#cnt-maeve-supply-own')?.addEventListener('click', () => {
      sfx.tap();
      supplyTermsOpen = false;
      supplyDismissed = true;
      onToast?.('好的，仍照常用自己的料；随时可再查看梅芙来料条件');
      render();
    });
    layerEl.querySelector('#cnt-maeve-supply-terms')?.addEventListener('click', () => {
      sfx.select();
      supplyTermsOpen = true;
      supplyDismissed = false;
      render();
    });
    layerEl.querySelector('#cnt-maeve-supply-reopen')?.addEventListener('click', () => {
      sfx.select();
      supplyDismissed = false;
      supplyTermsOpen = false;
      render();
    });
    layerEl.querySelector('#cnt-maeve-supply-start')?.addEventListener('click', () => {
      sfx.hiss();
      launchMaeveSupplyBench();
    });
    layerEl.querySelector('#cnt-maeve-supply-resume')?.addEventListener('click', () => {
      sfx.hiss();
      launchMaeveSupplyBench();
    });
    layerEl.querySelector('#cnt-maeve-supply-abandon')?.addEventListener('click', () => {
      sfx.tap();
      const res = abandonMaevePatrolSupply();
      if (res.ok) {
        supplyTermsOpen = false;
        onToast?.('已放弃借料，梅芙客料原样退回（未动库存与金币）');
      }
      render();
    });

    layerEl.querySelectorAll('[data-slip-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.select();
        activeSlipKey = b.getAttribute('data-slip-tab');
        confirmStep = false;
        if (activeSlipKey === 'smallGuildBatch') {
          const ready = findReadyMaevePatrolSword(getWorldState());
          if (ready) selectedId = ready.itemId;
        }
        render();
      });
    });

    // F02 & R04: Carry / Return foldable kraft-paper slip (strictly independent of tab switching!)
    layerEl.querySelector('#cnt-take-slip')?.addEventListener('click', () => {
      if (alreadyDelivered) return;
      sfx.stamp();
      mutateWorld((st) => {
        st.forge.orderStates = st.forge.orderStates || {};
        if (st.forge.activeOrderSlip?.orderId && st.forge.activeOrderSlip.orderId !== slipMeta.orderId) {
          if (st.forge.orderStates[st.forge.activeOrderSlip.orderId] === 'carried') {
            st.forge.orderStates[st.forge.activeOrderSlip.orderId] = 'available';
          }
        }
        st.forge.orderStates[slipMeta.orderId] = 'carried';
        st.forge.activeOrderSlip = { ...slipMeta, slipKey: activeSlipKey, accepted: true };
        st.forge.slipCollapsed = false;
        // Clear stale setup-phase draft slots so taking a new order slip preloads its matching recipe at the anvil
        if (!st.forge.draftState || st.forge.draftState.phase === 'setup') {
          st.forge.draftSlots = null;
          st.forge.draftState = null;
        }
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
        subtitle: `订单收好了。铁砧在柜台左上方。`,
      }, { reduceFlash: getWorldState().settings.reduceFlash, skipAnim: getWorldState().settings.skipAnim });
      onToast?.(`已领「${slipMeta.title}」牛皮纸票！走到铁砧旁即可折叠对照配料`);
      render();
    });

    layerEl.querySelector('#cnt-return-slip')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => {
        st.forge.orderStates = st.forge.orderStates || {};
        st.forge.orderStates[slipMeta.orderId] = 'returned';
        if (st.forge.activeOrderSlip?.orderId === slipMeta.orderId) {
          st.forge.activeOrderSlip = null;
          st.forge.draftSlots = null;
          st.forge.draftState = null;
        }
      });
      onToast?.(`已把「${slipMeta.title}」纸票放回柜台，随时可再领`);
      render();
    });

    // F19 & R12: Skippable craft clue from Lea (ONLY guard/reins — NEVER spoils ridge or hidden pattern name!)
    layerEl.querySelector('#cnt-ask-lea-clue')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        if (!st.forge.clues.includes('lea_guard_clue')) st.forge.clues.push('lea_guard_clue');
        if (!st.notebook.rumors.includes('lea_guard_rumor')) st.notebook.rumors.push('lea_guard_rumor');
        const alreadySwallow = st.forge.discoveredPatterns.some((p) => p.patternId === 'swallow_return');
        if (!st.notebook.memories.some((m) => m.id === 'mem-lea-reins')) {
          st.notebook.memories.push({
            id: 'mem-lea-reins',
            who: '莉雅',
            text: alreadySwallow
              ? '听闻你已造出内折避缰的轻剑，笑道自己原本还想提普通护手刮缰绳的小毛病。'
              : '提到西桥单手拔剑时普通护手容易刮到缰绳，若把靠缰一侧护手向内折也许更顺手。',
          });
        }
      });
      onToast?.('手记记下莉雅线索：「靠缰一侧护手向内折」可避免刮缰！');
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
      const latestItem = stCheck.items[selectedId];
      const latestEval = evaluatePatrolOrderChoice(stCheck, slipMeta, latestItem);
      if (!latestEval.eligible) {
        sfx.warn();
        onToast?.(WORLD_REASON_TEXT[latestEval.reason] || '当前不可交付该剑，未变动钱货');
        confirmStep = false;
        render();
        return;
      }
      deliverLock = true;

      const res = applyItemDestination(selectedId, 'deliver:order', {
        orderId: slipMeta.orderId,
        slipKey: activeSlipKey,
        evalRes: latestEval,
      });

      if (res.ok) {
        sfx.stamp();
        setTimeout(() => sfx.coin(), 110);
        onEquipChanged?.();
        onToast?.(res.recoveredFromHalfWrite
          ? `已补全原交剑收据（${res.receiptNo}），货款先前已入账，未重复付款`
          : `交剑成功！实收 ${res.paid} 金（收据 ${res.receiptNo}），已完成纸票已从炉前撤下`);
      } else if (res.reason === 'maeve_supply_bound' || res.reason === 'trial_requires_hand_forged') {
        sfx.warn();
        onToast?.(WORLD_REASON_TEXT[res.reason]);
      } else if (res.reason === 'save_failed') {
        sfx.warn();
        onToast?.('存档写入失败，本次交剑已完整回滚（未扣货、未发钱），清理存储空间后可重试');
      } else if (res.reason === 'legacy_ledger_mismatch') {
        sfx.warn();
        onToast?.('检测到旧档账本与待交金额不一致，已拦截重复付款');
      } else {
        sfx.warn();
        onToast?.('当前不可交付该剑，未变动钱货');
      }

      confirmStep = false;
      deliverLock = false;
      render();
    });

    layerEl.querySelector('#cnt-sg-take-deposit')?.addEventListener('click', () => {
      const res = takeSmallGuildDeposit();
      if (!res.ok) {
        sfx.warn();
        onToast?.('当前无法预收订金');
        return;
      }
      sfx.coin();
      onToast?.(`已预收 ${sg.name} 订金 +${res.amount} 金（流水 ${res.ledgerId}），交剑时自动抵扣余款！`);
      render();
    });

    layerEl.querySelector('#cnt-sg-refund-deposit')?.addEventListener('click', () => {
      const res = refundSmallGuildDeposit();
      if (!res.ok) {
        sfx.warn();
        onToast?.(res.reason === 'insufficient_gold' ? `余额不足 ${res.need} 金（当前 ${res.have} 金），请先补足周转金再退还订金` : '当前无在手订金可退');
        return;
      }
      sfx.tap();
      onToast?.(`已退还 ${res.amount} 金订金并取消续单（流水 ${res.ledgerId}），后续仍可重接`);
      render();
    });

    layerEl.querySelector('#cnt-bg-accept')?.addEventListener('click', () => {
      sfx.stamp();
      mutateWorld((st) => {
        st.social.smallGuild.bigGuildCoopAccepted = true;
        st.social.smallGuild.bigGuildCoopDeclined = false;
      });
      onToast?.('已接下大公会合作试单！可领票去铁砧打制或交付合标剑');
      render();
    });

    layerEl.querySelector('#cnt-bg-decline')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => {
        st.social.smallGuild.bigGuildCoopAccepted = false;
        st.social.smallGuild.bigGuildCoopDeclined = true;
        if (st.forge.activeOrderSlip?.orderId === 'order-big-guild-coop-01') {
          st.forge.activeOrderSlip = null;
        }
      });
      onToast?.('已推辞大公会合作试单（零惩罚，随时可在柜台或会长处重接）');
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
            st.notebook.memories.push({ id: 'mem-lea-repair', who: '莉雅', text: `西桥第 ${st.westCart.tripNo} 车通车后带原剑回铺修好护手，并向公会引荐了你的手艺（开启试刀会邀请）。` });
          }
          if (!st.notebook.contributions.some((c) => c.id === 'contrib-wf-referral')) {
            st.notebook.contributions.push({ id: 'contrib-wf-referral', org: '白羽游侠队', text: `第 ${st.westCart.tripNo} 车麦通车后返修原剑护手，获白羽游侠队引荐参加公会试刀会` });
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
  return closeOverlayAll;
}
