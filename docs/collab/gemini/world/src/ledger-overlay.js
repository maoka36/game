// Batch 6 Unified Cash Ledger & Trade History Overlay (W35, W38, W39).
// Displays EVERY real cash inflow/outflow (`initialGold + sum(in) - sum(out) === gold`),
// receipts, caravan steel purchase batches, and keeps restock valuation (`92 -> 84`) strictly separate from cash balance!

import { getWorldState, verifyCashInvariant } from './state.js';
import { sfx } from '../../audio/sfx.js';

export function mountLedgerOverlay(layerEl, { onClose }) {
  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  const s = getWorldState();
  const inv = verifyCashInvariant();
  const totalIn = s.ledger.filter((e) => e.delta > 0).reduce((a, e) => a + e.delta, 0);
  const totalOut = s.ledger.filter((e) => e.delta < 0).reduce((a, e) => a + Math.abs(e.delta), 0);
  const bridgeOpen = s.westCart.cleared;

  layerEl.hidden = false;
  layerEl.className = 'overlay-layer';
  layerEl.innerHTML = `
    <section class="parchment" role="dialog" aria-modal="true" aria-label="铁匠铺统一收支账本">
      <div class="sheet-head">
        <h2>📒 铁匠铺总账本（账实守恒）</h2>
        <button type="button" class="sheet-close" id="led-close">✕</button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:8px;text-align:center">
        <div style="padding:5px;border-radius:6px;background:rgba(56,33,21,0.08);font-size:11px">初始<br><b>${s.initialGold}</b></div>
        <div style="padding:5px;border-radius:6px;background:#dff0dc;font-size:11px;color:#1b5a2e">实收<br><b>+${totalIn}</b></div>
        <div style="padding:5px;border-radius:6px;background:#fde9e4;font-size:11px;color:#8e241b">实支<br><b>-${totalOut}</b></div>
        <div style="padding:5px;border-radius:6px;background:#fff4cc;border:1.5px solid #c98f32;font-size:11px">结余<br><b id="led-balance">${s.gold}</b></div>
      </div>

      <div style="padding:6px 8px;border-radius:6px;font-size:11.5px;margin-bottom:8px;background:${inv.ok ? '#dff0dc' : '#fde9e4'};color:${inv.ok ? '#1a542b' : '#8c1d15'}" id="led-check">
        ${inv.ok ? `✅ 账实一致校验通过：${s.initialGold} + ${totalIn} - ${totalOut} = ${s.gold} 金` : `⚠️ 异常：期望 ${inv.expected}，实际 ${inv.actual}`}
      </div>

      <!-- Strictly separate Restock Valuation (W24, W35 — NEVER deducts cash balance!) -->
      <div style="padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.1);border:1px dashed #166a62;font-size:11.5px;color:#114e47;margin-bottom:8px">
        📊 <b>补料参考估值（2钢8铁，非现金支出）</b>：
        ${bridgeOpen ? '通车前 <s>92 金</s> → 通车后 <b>84 金</b>' : '当前估值 <b>92 金</b>（西桥通车后预计降至 84 金）'}
        · <i>未实际采购绝不扣余额</i>
      </div>

      ${s.westCart.tradeRecord ? `
        <div style="padding:6px 8px;border-radius:6px;background:rgba(56,33,21,0.07);font-size:11.5px;margin-bottom:8px">
          <b>🚚 西桥商路记录</b>：第 ${s.westCart.tradeRecord.tripNo} 车 ｜ 实际护送人：<b>${s.westCart.tradeRecord.escortName}</b> ｜ 用剑：<b>${s.westCart.tradeRecord.weaponLabel}</b>（${s.westCart.tradeRecord.makerMark}）
        </div>
      ` : ''}

      <!-- Full immutable ledger entries -->
      <div style="max-height:175px;overflow-y:auto;border:1px solid rgba(90,54,28,0.28);border-radius:7px;padding:4px 6px;background:rgba(255,250,235,0.75);margin-bottom:8px" id="led-rows">
        ${[...s.ledger].reverse().map((e) => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:4px 2px;border-bottom:1px dashed rgba(90,54,28,0.2);font-size:11px">
            <div style="min-width:0;flex:1">
              <strong>${e.label}</strong>
              <small style="display:block;color:#7a5638">#${e.seq} · ${e.kind}${e.refId ? ` · ${e.refId}` : ''}</small>
            </div>
            <div style="text-align:right;white-space:nowrap">
              <b style="color:${e.delta > 0 ? '#1b6b36' : e.delta < 0 ? '#a8291d' : '#5e3f24'}">${e.delta > 0 ? `+${e.delta}` : e.delta} 金</b>
              <small style="display:block;color:#6c4829">余 ${e.balance}</small>
            </div>
          </div>
        `).join('')}
      </div>

      ${s.caravan.orders.length > 0 ? `
        <div style="font-size:11px;color:#4a2b18;margin-bottom:7px">
          <b>商队精钢采购批次（共 ${s.caravan.orders.length} 批）</b>：
          ${s.caravan.orders.map((o) => `<div>• <code>${o.batchId}</code> · 精钢×${o.qtySteel} · 实付 ${o.totalCost} 金 → ${o.destination}</div>`).join('')}
        </div>
      ` : ''}

      <button type="button" class="btn btn-gold" style="width:100%" id="led-ok">合上账本</button>
    </section>
  `;

  layerEl.querySelector('#led-close')?.addEventListener('click', close);
  layerEl.querySelector('#led-ok')?.addEventListener('click', close);
}
