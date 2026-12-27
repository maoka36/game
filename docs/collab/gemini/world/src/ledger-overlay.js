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

  // F29: Separate financial breakdown (purchase, valuation, wages/base, tips, guild consignment!)
  const purchaseSpend = s.ledger.filter((e) => e.kind === 'caravan_purchase' || e.kind === 'inn_material_buy').reduce((a, e) => a + Math.abs(e.delta), 0);
  const tipIncome = (s.receipts || []).reduce((a, r) => a + (r.tipGold || 0), 0);
  const consignmentIncome = s.ledger.filter((e) => e.kind === 'guild_consignment').reduce((a, e) => a + e.delta, 0);
  const wageAndBaseIncome = totalIn - tipIncome - consignmentIncome;

  layerEl.hidden = false;
  layerEl.className = 'overlay-layer';
  layerEl.innerHTML = `
    <section class="parchment" role="dialog" aria-modal="true" aria-label="铁匠铺统一收支账本">
      <div class="sheet-head">
        <h2>📒 铁匠铺总账本（账实守恒）</h2>
        <button type="button" class="sheet-close" id="led-close">✕</button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:6px;text-align:center">
        <div style="padding:5px;border-radius:6px;background:rgba(56,33,21,0.08);font-size:11px">初始<br><b>${s.initialGold}</b></div>
        <div style="padding:5px;border-radius:6px;background:#dff0dc;font-size:11px;color:#1b5a2e">实收<br><b>+${totalIn}</b></div>
        <div style="padding:5px;border-radius:6px;background:#fde9e4;font-size:11px;color:#8e241b">实支<br><b>-${totalOut}</b></div>
        <div style="padding:5px;border-radius:6px;background:#fff4cc;border:1.5px solid #c98f32;font-size:11px">结余<br><b id="led-balance">${s.gold}</b></div>
      </div>

      <!-- F29: 5-Way Financial Separation (Purchase / Valuation / Wages / Tips / Consignment) -->
      <div id="led-f29-split" style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:7px;text-align:center;font-size:10.5px">
        <div style="padding:4px;border-radius:5px;background:#fde9e4;color:#7a1e16">采购实支<br><b>-${purchaseSpend}</b></div>
        <div style="padding:4px;border-radius:5px;background:#e4f2de;color:#1d542d">工钱/基础<br><b>+${wageAndBaseIncome}</b></div>
        <div style="padding:4px;border-radius:5px;background:#fff4d4;color:#6e4710">合意小费<br><b>+${tipIncome}</b></div>
        <div style="padding:4px;border-radius:5px;background:#dff0ee;color:#124c45">寄售到账<br><b>+${consignmentIncome}</b></div>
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
        <div style="font-size:11px;color:#4a2b18;margin-bottom:7px" id="led-caravan-batches">
          <b>商队精钢采购批次（共 ${s.caravan.orders.length} 批 · 按批次追踪余量与单笔成本）</b>：
          ${s.caravan.orders.map((o) => `<div>• <code>${o.batchId}</code> · 购 <b>${o.qtySteel}</b> 钢（余 <b>${o.remainingSteel ?? o.qtySteel}</b> 钢）· 实付 ${o.totalCost} 金 → ${o.destination}</div>`).join('')}
        </div>
      ` : ''}

      ${s.village.reorderCostRecord ? `
        <div style="font-size:11px;padding:6px 8px;border-radius:6px;background:#eef6ec;border:1px solid #2b703d;color:#1b4726;margin-bottom:7px" id="led-reorder-cost">
          <b>🌾 溪村复购单笔核算（与历史总采购严格分栏）</b>：<br>
          实收 <b>+${s.village.reorderCostRecord.revenue} 金</b> ｜ 本单耗用购入钢 <b>${s.village.reorderCostRecord.caravanQtyUsed}</b> 份（实付批次成本 <b>${s.village.reorderCostRecord.caravanCostUsed} 金</b>）｜ 自采替代 <b>${s.village.reorderCostRecord.selfMinedQtyUsed}</b> 份（参考估值 ${s.village.reorderCostRecord.selfMinedValuation} 金，非现金支出）｜ 本单实付净盈余 <b>+${s.village.reorderCostRecord.cashNet} 金</b>
        </div>
      ` : ''}

      <button type="button" class="btn btn-gold" style="width:100%" id="led-ok">合上账本</button>
    </section>
  `;

  layerEl.querySelector('#led-close')?.addEventListener('click', close);
  layerEl.querySelector('#led-ok')?.addEventListener('click', close);
}
