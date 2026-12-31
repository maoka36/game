// Batch 5 & 7 Exploration, Village, Mine Cave, Riverbend Inn & Ash Fort Overlays (W25–W29, W38, W39).
// Every material pickup flows through `addMaterialConservation()` so full-bag overflow drops persistently on the ground (W33)!

import { getWorldState, mutateWorld, recordCash } from './state.js';
import {
  addMaterialToBagMut,
  addMaterialToWarehouseMut,
  consumeMaterialUnifiedMut,
  checkBagSpaceForMaterial,
  syncMaterialsView,
} from './inventory.js';
import { sfx } from '../../audio/sfx.js';

/**
 * Conservation-safe material addition to the 8-per-page bag (W33, R05, R06):
 * - Stacks into existing partial mat stacks up to `maxStack` (5), then fills empty slots up to `bag.capacity`.
 * - Any remainder that doesn't fit is dropped persistently at `(dropX, dropY)` in `area` — NEVER lost, NEVER duplicated!
 * - Uses `inventory.js` single source of truth (`materials === warehouseMaterials + bag`, NEVER mirrors or counts ground drops!).
 */
export function addMaterialWithOverflow(matId, name, qty, { area = 'overworld', x = 0, y = 0, source = '', detail = '' } = {}) {
  let res = { added: 0, overflow: 0, dropUid: null };
  mutateWorld((s) => {
    res = addMaterialToBagMut(s, matId, name, qty, { area, x, y, source, detail });
  });
  return res;
}

/** Picks up a persistent ground drop with exact conservation: removes if fully collected, decrements remainder if partial! (W33, R06) */
export function pickupGroundDropByUid(uid) {
  const s = getWorldState();
  const idx = (s.bag.groundDrops || []).findIndex((d) => d.uid === uid);
  if (idx < 0) return { added: 0, remaining: 0, name: '' };
  const drop = s.bag.groundDrops[idx];
  const { matId, name, count } = drop.item;

  let added = 0;
  let remaining = count;
  mutateWorld((st) => {
    const cap = st.bag.capacity;
    while (st.bag.slots.length < cap) st.bag.slots.push(null);
    let rem = count;
    for (let i = 0; i < cap && rem > 0; i++) {
      const sl = st.bag.slots[i];
      if (sl && sl.type === 'mat' && sl.matId === matId && sl.count < (sl.maxStack || 5)) {
        const take = Math.min(rem, (sl.maxStack || 5) - sl.count);
        sl.count += take;
        rem -= take;
        added += take;
      }
    }
    for (let i = 0; i < cap && rem > 0; i++) {
      if (!st.bag.slots[i]) {
        const take = Math.min(rem, 5);
        st.bag.slots[i] = {
          uid: `stack-${matId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          type: 'mat',
          matId,
          name,
          count: take,
          maxStack: 5,
        };
        rem -= take;
        added += take;
      }
    }
    remaining = rem;
    const di = st.bag.groundDrops.findIndex((d) => d.uid === uid);
    if (di >= 0) {
      if (remaining <= 0) {
        st.bag.groundDrops.splice(di, 1);
      } else {
        st.bag.groundDrops[di].item.count = remaining;
      }
    }
    syncMaterialsView(st);
  });
  return { added, remaining, name };
}

/** W25: Optional non-blocking meadow side-road crate discovery. */
export function mountSideCacheOverlay(layerEl, engine, { onToast, onClose }) {
  const s = getWorldState();
  const already = Boolean(s.map.sideCacheOpened);

  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  layerEl.hidden = false;
  layerEl.className = 'overlay-layer';
  layerEl.innerHTML = `
    <section class="parchment" role="dialog" aria-modal="true" aria-label="草甸侧路旧木箱">
      <div class="sheet-head">
        <h2>翠风草甸侧路 · 旅商旧木箱</h2>
        <button type="button" class="sheet-close" id="sc-close">✕</button>
      </div>
      <p style="font-size:12.5px;line-height:1.6;margin:0 0 10px">
        ${already
          ? '旧木箱已经被翻找过了。纸条上记着：「过东木桥可直通萤火矿工营，即便西桥未通也能采到精钢。」'
          : '偏离大路的野麦丛里藏着一只无人看管的旧木箱——里面有几块轻铁和一张矿路手绘便条（可随时忽略，不影响主路）。'}
      </p>
      <div class="row">
        ${already ? '' : `<button type="button" class="btn btn-gold grow" id="sc-loot">收起轻铁 ×2 并记下东路线索</button>`}
        <button type="button" class="btn btn-wood ${already ? 'grow' : 'btn-sm'}" id="sc-ok">继续赶路</button>
      </div>
    </section>
  `;
  layerEl.querySelector('#sc-close')?.addEventListener('click', close);
  layerEl.querySelector('#sc-ok')?.addEventListener('click', close);
  layerEl.querySelector('#sc-loot')?.addEventListener('click', () => {
    const pos = engine.playerPos;
    const res = addMaterialWithOverflow('iron', '轻铁', 2, { area: 'overworld', x: pos.x + 14, y: pos.y + 8 });
    mutateWorld((st) => {
      st.map.sideCacheOpened = true;
      for (const k of ['eastBridge', 'mineCamp']) {
        if (!st.map.heard.includes(k)) st.map.heard.push(k);
      }
    });
    sfx.coin();
    onToast?.(`拾获轻铁 ×${res.added}${res.overflow ? `（满包留地 ${res.overflow}）` : ''}，羊皮图记下东桥矿营线索！`);
    close();
  });
}

/** W26 & W39: Windmill Creek Village — Mira receipt, first copper button -> safe slot tip, windmill trough repair, and post-repair reorder! */
export function mountMiraOverlay(layerEl, engine, { onToast, onClose }) {
  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function tryGiveCopperButton(st) {
    if (st.village.copperButtonFound) return { given: false, full: false };
    while (st.bag.slots.length < st.bag.capacity) st.bag.slots.push(null);
    const btnItem = { uid: 'relic-copper-button', type: 'relic', relicId: 'copperButton', name: '旧铜扣', count: 1, maxStack: 1 };
    if (!st.bag.safeSlot) {
      st.bag.safeSlot = btnItem;
      st.village.copperButtonFound = true;
      st.village.copperButtonPending = false;
      st.village.safeTipShown = true;
      return { given: true, where: 'safe', full: false };
    }
    const emptyIdx = st.bag.slots.findIndex((x, i) => i < st.bag.capacity && !x);
    if (emptyIdx >= 0) {
      st.bag.slots[emptyIdx] = btnItem;
      st.village.copperButtonFound = true;
      st.village.copperButtonPending = false;
      st.village.safeTipShown = true;
      return { given: true, where: 'bag', full: false };
    }
    // R06: BOTH safeSlot & all bag slots full -> NEVER mark claimed! Keep explicitly claimable at Mira!
    st.village.copperButtonPending = true;
    return { given: false, full: true };
  }

  function render() {
    const s = getWorldState();
    const v = s.village;
    // First visit (or revisit with pending button): only mark claimed if actually stored in safeSlot or bag! (W26, R06)
    let justFoundButton = false;
    if (!v.copperButtonFound) {
      mutateWorld((st) => {
        st.village.visited = true;
        if (!st.map.visited.includes('windmill')) st.map.visited.push('windmill');
        if (!st.map.heard.includes('eastBridge')) st.map.heard.push('eastBridge');
        if (!st.map.heard.includes('mineCamp')) st.map.heard.push('mineCamp');
        const res = tryGiveCopperButton(st);
        if (res.given) justFoundButton = true;
      });
    }

    const cur = getWorldState();
    const vv = cur.village;
    // W39 & R07: Track remaining caravan steel batches separately from historical total!
    const caravanRemainingSteel = cur.caravan.orders.reduce((acc, o) => acc + (o.remainingSteel ?? o.qtySteel ?? 0), 0);
    const caravanSpent = cur.caravan.orders.reduce((acc, o) => acc + (o.totalCost || 0), 0);
    const canFinishReorder = vv.windmillFixed && !vv.reorderDone && (cur.materials.steel || 0) >= 4;
    const rec = vv.reorderCostRecord;

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="风车溪村·磨坊主米拉">
        <div class="sheet-head">
          <h2>风车溪村 · 磨坊主米拉</h2>
          <button type="button" class="sheet-close" id="mira-close">✕</button>
        </div>

        ${vv.copperButtonPending && !vv.copperButtonFound ? `
          <div id="mira-copper-pending" style="padding:7px 9px;border-radius:7px;background:#fff1d6;border:1.5px solid #b86a1f;font-size:12px;color:#66390b;margin-bottom:8px">
            🎁 <b>旧铜扣暂存于米拉处（未丢失）</b>：你的随身行囊与安全格均已满，米拉替你收着这枚「<b>旧铜扣</b>」。腾出空位或扩容后点下方按钮即可领取！
            <button type="button" class="btn btn-teal btn-sm" style="width:100%;margin-top:5px" id="mira-claim-button">领取旧铜扣（需 1 空位）</button>
          </div>
        ` : (justFoundButton || (vv.safeTipShown && cur.bag.safeSlot?.relicId === 'copperButton') ? `
          <div id="mira-safe-tip" style="padding:7px 9px;border-radius:7px;background:#dff0ee;border:1.5px solid #166a62;font-size:12px;color:#0f4742;margin-bottom:8px">
            🔒 <b>安全格提示（首次拾得旧铜扣）</b>：米拉递给你一枚老磨坊的「<b>旧铜扣</b>」，已妥善放入底部<b>安全格</b>——即使在北境荒野败退，安全格物品也不会掉落！
          </div>
        ` : '')}

        <p style="font-size:12.5px;line-height:1.55;margin:0 0 8px" id="mira-reaction-speech">
          ${vv.windmillFixed
            ? `「${cur.smith.name}掌柜，修好水槽后风车转得飞快！往东过木桥就是萤火矿营，那儿也有精钢可采。」`
            : `「${cur.smith.name}掌柜，还没接公会大单也欢迎先来溪村！磨坊水槽卡死、风车停转了，帮我签收修好它，我给你 <b>65 金</b> 和 <b>6 份精钢试料</b>！」`}
          ${cur.westCart.cleared
            ? `<br><span style="color:#1b5a2e">「刚听商队捎信说，西桥第 ${cur.westCart.tripNo} 车麦已由<b>${cur.westCart.escortActual === 'lea' ? '莉雅' : cur.westCart.escortActual === 'bran' ? '布兰' : cur.smith.name}</b>护通了！溪村麦面往北运踏实多了。」</span>`
            : ''}
        </p>

        ${!vv.windmillFixed ? `
          <button type="button" class="btn btn-gold" style="width:100%;margin-bottom:8px" id="mira-fix-windmill">
            🔧 签收并修好风车水槽（+65 金 · 首批精钢 ×6）
          </button>
        ` : `
          <div style="padding:7px 9px;border-radius:7px;background:#e4f2de;border:1px solid #2b703d;font-size:12px;color:#1e4a29;margin-bottom:8px">
            ✅ <b>风车已恢复转动</b> · 已领首批精钢 ×6 与工钱 +${cur.road?.mill==='loan'?48:65} 金（流水 <code>${vv.miraLedgerId || '已记账'}</code>，重进不重复发放）。
          </div>

          <!-- W39 & R07: Village Reorder with exact FIFO single-order batch cost vs historical spend! -->
          <div style="padding:8px 9px;border-radius:7px;background:rgba(56,33,21,0.08);border:1.5px solid rgba(112,68,30,0.35);font-size:12px;margin-bottom:8px" id="mira-reorder-box">
            <b>🌾 溪村复购单 · 精钢农具与磨轴钢件（需精钢 ×4）</b><br>
            ${vv.reorderDone && rec
              ? `✅ 已交付复购单！实收 <b>+${rec.revenue} 金</b>（流水 <code>${vv.reorderLedgerId}</code>）。<br>
                 • <b>本单实耗批次</b>：${rec.batchesUsed.length ? rec.batchesUsed.map((b) => `${b.batchId}(用${b.qtyUsed}钢=${b.costUsed}金)`).join(' + ') : '未耗用购入批次'}（本单采购成本 <b>${rec.caravanCostUsed} 金</b>）<br>
                 • <b>本单实付净盈余</b>：<b>+${rec.cashNet} 金</b> ｜ 另余未耗购入钢：<b>${caravanRemainingSteel} 份</b> ｜ 历史累计买钢实支：<b>${caravanSpent} 金</b><br>
                 • <b>自采替代估值（非现金支出）</b>：本单用自采钢 ${rec.selfMinedQtyUsed} 份（参考估值 ${rec.selfMinedValuation} 金，不重复扣钱）`
              : `交货实收：<b>+110 金</b> ｜ 当前可用总精钢：<b>${cur.materials.steel}</b> 份（其中商队剩余批次 ${caravanRemainingSteel} 份，历史累计买钢 ${caravanSpent} 金；自采参考估值 12 金/份）。`}
            ${!vv.reorderDone ? `
              <button type="button" class="btn btn-teal btn-sm" style="width:100%;margin-top:6px" id="mira-do-reorder" ${canFinishReorder ? '' : 'disabled'}>
                ${canFinishReorder ? '交付精钢 ×4 完成溪村复购（+110 金）' : '精钢不足 4 份（可去东路矿营采矿或河湾商驿采购）'}
              </button>
            ` : ''}
          </div>
        `}

        <!-- F14: Retroactive copper grant for legacy saves that already fixed windmill -->
        ${vv.windmillFixed && !cur.social.retroGrantsClaimed.includes('village_copper') ? `
          <button type="button" class="btn btn-teal btn-sm" style="width:100%;margin-bottom:8px" id="mira-retro-copper">
            🎁 补领老档铜套试料（铜 ×4 · 记入手记铜纹剑，仅限一次）
          </button>
        ` : ''}

        <div class="row">
          <button type="button" class="btn btn-wood grow" id="mira-ok">离开磨坊</button>
        </div>
      </section>
    `;

    layerEl.querySelector('#mira-close')?.addEventListener('click', close);
    layerEl.querySelector('#mira-ok')?.addEventListener('click', close);

    layerEl.querySelector('#mira-claim-button')?.addEventListener('click', () => {
      let res = { given: false, full: true };
      mutateWorld((st) => { res = tryGiveCopperButton(st); });
      if (res.given) {
        sfx.bell();
        onToast?.(`已从米拉处领回「旧铜扣」（放入${res.where === 'safe' ? '安全格' : '行囊'}）！`);
      } else {
        sfx.warn();
        onToast?.('行囊与安全格仍满，请先扩容或腾出 1 格再来领取');
      }
      render();
    });

    layerEl.querySelector('#mira-fix-windmill')?.addEventListener('click', () => {
      if (getWorldState().village.windmillFixed) return;
      const cash = recordCash(65, 'windmill_repair', '风车溪村修好水槽工钱（米拉签收）', 'mira-windmill-01');
      if (cash) {
        const pos = engine.playerPos;
        const rSteel = addMaterialWithOverflow('steel', '精钢', 6, { area: 'overworld', x: pos.x + 18, y: pos.y + 12, source: 'reward', detail: '风车溪村修好水槽首批精钢试料' });
        const rCopper = addMaterialWithOverflow('copper', '铜', 4, { area: 'overworld', x: pos.x - 18, y: pos.y + 12, source: 'reward', detail: '风车溪村米拉授铜套与防磨试料' });
        mutateWorld((st) => {
          st.village.miraSigned = true;
          st.village.windmillFixed = true;
          st.village.steelClaimed = true;
          st.village.miraLedgerId = cash.id;
          if (!st.social.retroGrantsClaimed.includes('village_copper')) st.social.retroGrantsClaimed.push('village_copper');
          if (!st.notebook.known.includes('copper_etched_sword')) st.notebook.known.push('copper_etched_sword');
          if (!st.notebook.experimenting.includes('copper_steel_sword')) st.notebook.experimenting.push('copper_steel_sword');
          if (!st.notebook.memories.some((m) => m.id === 'mem-mira-windmill')) {
            st.notebook.memories.push({ id: 'mem-mira-windmill', who: '米拉', text: '风车水槽修好后叶片重新转动，赠予 4 份铜套试料并讲起铁芯铜套的复合做法。' });
          }
          if (!st.notebook.contributions.some((c) => c.id === 'contrib-village-01')) {
            st.notebook.contributions.push({ id: 'contrib-village-01', org: '风车溪村', text: '修复磨坊水槽并恢复风车运转' });
          }
        });
        sfx.bell();
        const dropNote = (rSteel.overflow + rCopper.overflow) > 0 ? '（满包余料留置磨坊脚下可拾）' : '';
        onToast?.(`风车叶片重新转动！+65 金、精钢 ×${rSteel.added}、铜 ×${rCopper.added}${dropNote}`);
      }
      render();
    });

    // F14 & R07: Retroactive one-time copper grant directly to Shop Warehouse for legacy saves!
    layerEl.querySelector('#mira-retro-copper')?.addEventListener('click', () => {
      if (getWorldState().social.retroGrantsClaimed.includes('village_copper')) return;
      mutateWorld((st) => {
        addMaterialToWarehouseMut(st, 'copper', 4, { source: 'retro_reward', detail: '老档风车任务补领铜套试料（送入炉房仓，仅一次）' });
        st.social.retroGrantsClaimed.push('village_copper');
        if (!st.notebook.known.includes('copper_etched_sword')) st.notebook.known.push('copper_etched_sword');
        if (!st.notebook.experimenting.includes('copper_steel_sword')) st.notebook.experimenting.push('copper_steel_sword');
      });
      sfx.coin();
      onToast?.('老档补领成功！铜 ×4 已入炉房仓，手记学会铜纹剑');
      render();
    });

    layerEl.querySelector('#mira-do-reorder')?.addEventListener('click', () => {
      const st0 = getWorldState();
      if (st0.village.reorderDone || (st0.materials.steel || 0) < 4) return;
      const cash = recordCash(110, 'village_reorder', '风车溪村复购交货（4份精钢农具）', 'mira-reorder-01');
      if (cash) {
        mutateWorld((st) => {
          const cRes = consumeMaterialUnifiedMut(st, 'steel', 4, { prefer: 'bag', reason: 'mira_reorder' });
          if (!cRes.ok) return;
          // R07: FIFO allocation against caravan purchased batches so buying 2 batches (84g) & consuming 1 (4 steel) attributes EXACTLY 42g to this order!
          let needForBatch = 4;
          const batchesUsed = [];
          let caravanQtyUsed = 0;
          let caravanCostUsed = 0;
          for (const ord of st.caravan.orders || []) {
            const rem = ord.remainingSteel ?? ord.qtySteel ?? 0;
            if (rem <= 0 || needForBatch <= 0) continue;
            const take = Math.min(rem, needForBatch);
            ord.remainingSteel = rem - take;
            const unitCost = ord.unitCost ?? (ord.totalCost / Math.max(1, ord.qtySteel || 1));
            const costUsed = Math.round(unitCost * take);
            batchesUsed.push({ batchId: ord.batchId, qtyUsed: take, costUsed });
            caravanQtyUsed += take;
            caravanCostUsed += costUsed;
            needForBatch -= take;
          }
          const selfMinedQtyUsed = Math.max(0, 4 - caravanQtyUsed);
          st.village.reorderAccepted = true;
          st.village.reorderDone = true;
          st.village.reorderLedgerId = cash.id;
          st.village.reorderCostRecord = {
            revenue: 110,
            batchesUsed,
            caravanQtyUsed,
            caravanCostUsed,
            selfMinedQtyUsed,
            selfMinedValuation: selfMinedQtyUsed * 12,
            cashNet: 110 - caravanCostUsed,
            totalHistoricalCaravanSpent: (st.caravan.orders || []).reduce((a, o) => a + (o.totalCost || 0), 0),
          };
          // R17: Record real Mira reorder memory & village contribution!
          if (!st.notebook.memories.some((m) => m.id === 'mem-mira-reorder')) {
            st.notebook.memories.push({ id: 'mem-mira-reorder', who: '米拉', text: '签收 4 份精钢农具复购单（+110 金），磨坊和溪村农户都认准了铁匠街七号。' });
          }
          if (!st.notebook.contributions.some((c) => c.id === 'contrib-village-02')) {
            st.notebook.contributions.push({ id: 'contrib-village-02', org: '风车溪村', text: '交付精钢农具与磨轴钢件复购单（实收 110 金）' });
          }
        });
        sfx.coin();
        const r = getWorldState().village.reorderCostRecord;
        onToast?.(`完成溪村复购！实收 +110 金（本单实耗采购成本 ${r?.caravanCostUsed ?? 0} 金，净盈余 +${r?.cashNet ?? 110} 金）`);
      }
      render();
    });
  }

  render();
}

/** W27 & W28: Mine Camp Overworld Outcrop + Walkable Mine Cave Veins (Safe Left vs Risky Right)! */
export function mountMineNodeOverlay(layerEl, engine, nodeId, { onToast, onClose }) {
  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function render() {
    const s = getWorldState();
    const mined = s.mine.nodesMined.includes(nodeId);
    const isRisk = nodeId === 'right';
    const isSurface = nodeId === 'surface';
    const title = isSurface ? '萤火矿营 · 露头钢矿' : isRisk ? '青石矿洞右巷 · 深层富矿（高风险）' : '青石矿洞左巷 · 稳定精钢脉';
    const desc = isSurface
      ? '东木桥北岸矿营旁的露天矿脉，无需通西桥也能亲手采到带数量的精钢与轻铁带回铺子打剑。'
      : isRisk
        ? '右巷石壁渗出耀眼钢光，但顶板松动且藏有石甲虫——强行开采会承受一次塌石冲击（可拔剑硬抗），成功可采得精钢 ×4 + 秘银 ×4！'
        : '左巷支护稳固，适合稳妥开采精钢 ×3，离开井口后直接回到萤火矿营（绝不自动触发王都入库）。';

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="${title}">
        <div class="sheet-head">
          <h2>⛏️ ${title}</h2>
          <button type="button" class="sheet-close" id="mn-close">✕</button>
        </div>
        <p style="font-size:12.5px;line-height:1.6;margin:0 0 10px">${mined ? '这处矿脉已经开采完毕，背着矿石推摇杆回铺打剑吧！' : desc}</p>
        ${!s.forge.clues.includes('mine_ridge_clue') ? `
          <div style="padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.1);border:1px dashed #166a62;font-size:11.5px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span>⛏️ 井下测绘员蒂娅在岩壁旁留了一句「受力处留脊」工艺提示…</span>
            <button type="button" class="btn btn-teal btn-sm" id="mn-tia-clue" style="min-height:26px;font-size:11px;padding:2px 8px">记入手记</button>
          </div>
        ` : ''}
        ${isRisk && mined && !s.social.retroGrantsClaimed.includes('mine_mithril_retro') && (s.materials.mithril || 0) < 4 ? `
          <button type="button" class="btn btn-teal btn-sm" style="width:100%;margin-bottom:8px" id="mn-retro-mithril">
            🎁 补领老档深层秘银补样（秘银 ×3 · 仅限一次）
          </button>
        ` : ''}
        <div class="row">
          ${mined ? '' : `<button type="button" class="btn ${isRisk ? 'btn-crimson' : 'btn-gold'} grow" id="mn-mine">${isRisk ? '⚠️ 冒险开采（精钢×4 + 秘银×4）' : (isSurface ? '⛏️ 开采露头（精钢×3 + 轻铁×3）' : '⛏️ 稳妥采矿（精钢×3）')}</button>`}
          <button type="button" class="btn btn-wood ${mined ? 'grow' : 'btn-sm'}" id="mn-ok">收镐离开</button>
        </div>
      </section>
    `;
    layerEl.querySelector('#mn-close')?.addEventListener('click', close);
    layerEl.querySelector('#mn-ok')?.addEventListener('click', close);
    // F19 & R12: Skippable Mine Camp / Tia ridge clue (ONLY ridge — NEVER spoils guard fold or hidden name!)
    layerEl.querySelector('#mn-tia-clue')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        if (!st.forge.clues.includes('mine_ridge_clue')) st.forge.clues.push('mine_ridge_clue');
        if (!st.notebook.rumors.includes('tia_ridge_rumor')) st.notebook.rumors.push('tia_ridge_rumor');
        const alreadySwallow = st.forge.discoveredPatterns.some((p) => p.patternId === 'swallow_return');
        if (!st.notebook.memories.some((m) => m.id === 'mem-tia-ridge')) {
          st.notebook.memories.push({
            id: 'mem-tia-ridge',
            who: '蒂娅',
            text: alreadySwallow
              ? '惊叹你竟已自行悟出「燕返」的留脊原理，顺手帮你在手记补记了受力参数。'
              : '指点轻剑想保住寿命，须在受力处留脊，并用更轻的高锋利材料减轻前段重量。',
          });
        }
      });
      onToast?.('手记记下蒂娅线索：「受力处留脊」可兼顾轻剑锋利与寿命！');
      render();
    });
    layerEl.querySelector('#mn-retro-mithril')?.addEventListener('click', () => {
      if (getWorldState().social.retroGrantsClaimed.includes('mine_mithril_retro')) return;
      mutateWorld((st) => {
        addMaterialToWarehouseMut(st, 'mithril', 3, { source: 'retro_mine', detail: '老档青石矿洞右巷补领秘银样（送入炉房仓，仅一次）' });
        st.social.retroGrantsClaimed.push('mine_mithril_retro');
      });
      sfx.coin();
      onToast?.('老档补领秘银 ×3 已入炉房仓！');
      render();
    });
    layerEl.querySelector('#mn-mine')?.addEventListener('click', () => {
      if (getWorldState().mine.nodesMined.includes(nodeId)) return;
      sfx.mine(nodeId);
      const pos = engine.playerPos;
      const area = getWorldState().location.area;

      if (isRisk) {
        // Apply rockfall hazard damage cleanly & persist HP so reload does NOT erase cave damage! (W28, R10)
        const L = engine.sim.leader;
        const dmg = Math.round(L.maxHp * 0.22);
        L.hp = Math.max(1, L.hp - dmg);
        // R05 & R06: BOTH steel x4 AND mithril x4 flow strictly through bag + Mine Cave floor overflow (NEVER invisible!)
        const r1 = addMaterialWithOverflow('steel', '精钢', 4, { area, x: pos.x - 18, y: pos.y + 18, source: 'mining', detail: '青石矿洞右巷深层开采' });
        const r2 = addMaterialWithOverflow('mithril', '深层秘银', 4, { area, x: pos.x + 18, y: pos.y + 18, source: 'mining', detail: '青石矿洞右巷深层秘银脉' });
        mutateWorld((st) => {
          st.smith.hp = Math.round(L.hp);
          st.mine.nodesMined.push('right');
          st.mine.riskOreClaimed = true;
          if (!st.social.retroGrantsClaimed.includes('mine_mithril_retro')) st.social.retroGrantsClaimed.push('mine_mithril_retro');
        });
        onToast?.(`顶板落石 -${dmg} HP！入袋精钢 ×${r1.added}（留地${r1.overflow}）、秘银 ×${r2.added}（留地${r2.overflow}）！`);
      } else if (isSurface) {
        const r1 = addMaterialWithOverflow('steel', '精钢', 3, { area, x: pos.x + 14, y: pos.y + 12, source: 'mining', detail: '萤火矿营露头钢矿' });
        const r2 = addMaterialWithOverflow('iron', '轻铁', 3, { area, x: pos.x - 14, y: pos.y + 12, source: 'mining', detail: '萤火矿营露头轻铁' });
        mutateWorld((st) => {
          st.mine.nodesMined.push('surface');
        });
        onToast?.(`露头采矿成功！精钢 +${r1.added}、轻铁 +${r2.added}${r1.overflow + r2.overflow > 0 ? '（余量留地可拾）' : ''}`);
      } else {
        const r1 = addMaterialWithOverflow('steel', '精钢', 3, { area, x: pos.x + 16, y: pos.y + 14, source: 'mining', detail: '青石矿洞左巷稳定精钢脉' });
        mutateWorld((st) => {
          st.mine.nodesMined.push('left');
        });
        onToast?.(`左巷采矿成功！入袋精钢 ×${r1.added}${r1.overflow ? `（满包留地 ${r1.overflow}，洞内可拾）` : ''}`);
      }
      render();
    });
  }

  render();
}

/** W29: Ash Watch Fort Supply Campfire & Northern Loop Checkpoint. */
export function mountAshFortOverlay(layerEl, engine, { onToast, onClose }) {
  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  const s = getWorldState();
  const claimed = Boolean(s.map.ashFortSupplied);
  // Restore full HP intentionally at northern campfire & persist!
  if (engine.sim.leader) engine.sim.leader.hp = engine.sim.leader.maxHp;
  mutateWorld((st) => {
    if (engine.sim.leader) st.smith.hp = Math.round(engine.sim.leader.hp);
    if (!st.map.visited.includes('ashFort')) st.map.visited.push('ashFort');
  });

  layerEl.hidden = false;
  layerEl.className = 'overlay-layer';
  layerEl.innerHTML = `
    <section class="parchment" role="dialog" aria-modal="true" aria-label="灰烬前哨补给篝火">
      <div class="sheet-head">
        <h2>🔥 灰烬前哨 · 北岭补给篝火</h2>
        <button type="button" class="sheet-close" id="af-close">✕</button>
      </div>
      <p style="font-size:12.5px;line-height:1.6;margin:0 0 10px">
        你沿着北路越过山岭抵达灰烬前哨！烤火后体力已完全恢复至 <b>${engine.sim.leader?.maxHp ?? 1520}</b>。<br>
        从此处既可向西经河湾商驿与西石桥回城，也可向东经萤火矿营与东木桥下山，构成完整北境大环线。
      </p>
      <div class="row">
        ${claimed ? '' : `<button type="button" class="btn btn-gold grow" id="af-claim">领取前哨备用轻铁 ×3</button>`}
        <button type="button" class="btn btn-wood ${claimed ? 'grow' : 'btn-sm'}" id="af-ok">整装返程</button>
      </div>
    </section>
  `;
  layerEl.querySelector('#af-close')?.addEventListener('click', close);
  layerEl.querySelector('#af-ok')?.addEventListener('click', close);
  layerEl.querySelector('#af-claim')?.addEventListener('click', () => {
    const pos = engine.playerPos;
    const r = addMaterialWithOverflow('iron', '轻铁', 3, { area: 'overworld', x: pos.x + 12, y: pos.y + 16 });
    mutateWorld((st) => { st.map.ashFortSupplied = true; });
    sfx.coin();
    onToast?.(`前哨补给领取成功：轻铁 ×${r.added}，体力全满！`);
    close();
  });
}

/** W30 & W38: Riverbend Inn (Caravan Steel Purchase + Station-Only Recovered Carriage Ride). */
export function mountRiverpostOverlay(layerEl, engine, { onToast, onClose }) {
  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function render() {
    const s = getWorldState();
    const bridgeOpen = s.westCart.cleared;
    const batchCost = 42; // 4 steel @ 10.5g each -> lower than pre-clear 92g valuation!
    const canBuy = bridgeOpen && s.gold >= batchCost;
    const inTransit = s.caravan.orders.find((o) => o.status === 'inTransit');

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="河湾商驿·驿长罗兰">
        <div class="sheet-head">
          <h2>河湾商驿 · 驿长罗兰</h2>
          <button type="button" class="sheet-close" id="rp-close">✕</button>
        </div>
        <p style="font-size:12.5px;line-height:1.55;margin:0 0 8px">
          ${bridgeOpen
            ? '「西石桥通车后商队班次恢复了！可以在这里现款采买精钢发回铁匠街，也可以站内搭乘恢复运行的驿站马车回王都广场。」'
            : '「你步行越过西桥走到了河湾商驿！不过南岸第 1 车麦还没通车，商队精钢采购与驿站马车暂未恢复运营。」'}
        </p>

        ${bridgeOpen ? `
          <div style="padding:8px 9px;border-radius:7px;background:rgba(22,106,98,0.1);border:1.5px solid rgba(22,106,98,0.38);font-size:12px;margin-bottom:8px">
            <b>🚚 商队精钢采购（W38/R07 · 按批号入炉房仓，不丢地上）</b><br>
            批次：<b>精钢 ×4</b> ｜ 实付货款：<b>${batchCost} 金</b> ｜ 目的地：铁匠街七号（炉房仓） ｜ 当前班次：第 <b>${s.caravan.tripCount}</b> 趟<br>
            ${inTransit
              ? `<div style="margin-top:5px;color:#14564f">📦 批次 <code>${inTransit.batchId}</code> 已付款装车（实付 ${inTransit.totalCost} 金），可直接亲自带回或回铺验收！</div>`
              : `<div class="row" style="gap:5px;margin-top:6px">
                  <button type="button" class="btn btn-gold btn-sm grow" id="rp-buy-steel" ${canBuy ? '' : 'disabled'}>
                    ${canBuy ? `商队直运炉房仓 · 精钢×4 (-${batchCost}金)` : `金币不足 ${batchCost} 金`}
                  </button>
                  <button type="button" class="btn btn-wood btn-sm" id="rp-buy-steel-carry" ${canBuy ? '' : 'disabled'}>随身带走</button>
                </div>`}
          </div>

          <div style="padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.08);font-size:12px;margin-bottom:8px">
            <b>✨ 商驿金银特货（F14/R07 · 直发铺内炉房仓并实付记账）</b><br>
            当前总库存：银 <b>${s.materials.silver || 0}</b> · 黄金 <b>${s.materials.gold || 0}</b>
            <div class="row" style="gap:5px;margin-top:5px">
              <button type="button" class="btn btn-wood btn-sm grow" id="rp-buy-silver" ${s.gold >= 26 ? '' : 'disabled'}>买银 ×2 (-26金)</button>
              <button type="button" class="btn btn-gold btn-sm grow" id="rp-buy-gold" ${s.gold >= 45 ? '' : 'disabled'}>买黄金 ×2 (-45金)</button>
            </div>
            ${!s.social.retroGrantsClaimed.includes('river_silver_gold_sample') ? `
              <button type="button" class="btn btn-teal btn-sm" style="width:100%;margin-top:5px" id="rp-claim-sample">
                🎁 领取通车商驿金银试样（银×2 + 黄金×2 → 入炉房仓 · 仅限一次）
              </button>
            ` : ''}
          </div>

          <div style="padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.08);font-size:12px;margin-bottom:8px">
            <b>🐴 河湾驿站马车（须亲自到站乘坐 · 走路仍自由）</b><br>
            <button type="button" class="btn btn-teal btn-sm" style="width:100%;margin-top:5px" id="rp-ride-carriage">
              乘坐驿站马车前往晨曦王都广场（免费班车）
            </button>
          </div>
        ` : ''}

        <div class="row">
          <button type="button" class="btn btn-wood grow" id="rp-ok">步行离开商驿</button>
        </div>
      </section>
    `;

    layerEl.querySelector('#rp-close')?.addEventListener('click', close);
    layerEl.querySelector('#rp-ok')?.addEventListener('click', close);

    // R07: Direct caravan delivery to Shop Warehouse — NEVER drops on inn floor while claiming delivered!
    layerEl.querySelector('#rp-buy-steel')?.addEventListener('click', () => {
      const st0 = getWorldState();
      if (!st0.westCart.cleared || st0.gold < batchCost) return;
      const batchId = `CARAVAN-${st0.caravan.tripCount + 1}-${String(Date.now()).slice(-3)}`;
      const cash = recordCash(
        -batchCost,
        'caravan_purchase',
        `河湾商驿商队直运炉房仓精钢×4（批次${batchId}）`,
        batchId
      );
      if (cash) {
        mutateWorld((st) => {
          addMaterialToWarehouseMut(st, 'steel', 4, {
            source: 'purchase',
            detail: `河湾商驿直运炉房仓批次 ${batchId} (-${batchCost}金)`,
          });
          st.caravan.tripCount += 1;
          st.caravan.orders.push({
            batchId,
            qtySteel: 4,
            remainingSteel: 4,
            unitCost: 10.5,
            totalCost: batchCost,
            destination: '晨曦王都·铁匠街七号',
            deliveryMode: 'warehouse',
            status: 'arrived',
            tripNo: st.caravan.tripCount,
            ledgerId: cash.id,
          });
        });
        sfx.coin();
        onToast?.(`商队采购成功！实付 -${batchCost} 金，批次 ${batchId} 精钢 ×4 已入铁匠铺炉房仓！`);
      }
      render();
    });

    // R07: Carry-with-you option — checks bag space BEFORE deducting a single coin!
    layerEl.querySelector('#rp-buy-steel-carry')?.addEventListener('click', () => {
      const st0 = getWorldState();
      if (!st0.westCart.cleared || st0.gold < batchCost) return;
      const sp = checkBagSpaceForMaterial(st0, 'steel', 4);
      if (!sp.fits) {
        sfx.warn();
        onToast?.('随身行囊空间不足（装不下精钢 ×4），未扣款！可改选「商队直运炉房仓」或先腾出空位');
        return;
      }
      const batchId = `CARRY-${st0.caravan.tripCount + 1}-${String(Date.now()).slice(-3)}`;
      const cash = recordCash(
        -batchCost,
        'caravan_purchase',
        `河湾商驿随身采买精钢×4（批次${batchId}）`,
        batchId
      );
      if (cash) {
        const pos = engine.playerPos;
        addMaterialWithOverflow('steel', '精钢', 4, { area: 'overworld', x: pos.x, y: pos.y, source: 'purchase', detail: `河湾商驿随身购入批次 ${batchId}` });
        mutateWorld((st) => {
          st.caravan.tripCount += 1;
          st.caravan.orders.push({
            batchId,
            qtySteel: 4,
            remainingSteel: 4,
            unitCost: 10.5,
            totalCost: batchCost,
            destination: '随身行囊（铁匠自携）',
            deliveryMode: 'bag',
            status: 'arrived',
            tripNo: st.caravan.tripCount,
            ledgerId: cash.id,
          });
        });
        sfx.coin();
        onToast?.(`随身采购成功！实付 -${batchCost} 金，精钢 ×4 已装入行囊！`);
      }
      render();
    });

    layerEl.querySelector('#rp-buy-silver')?.addEventListener('click', () => {
      if (getWorldState().gold < 26) return;
      const bid = `SILVER-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`;
      const c = recordCash(-26, 'inn_material_buy', `河湾商驿购入银 ×2 → 炉房仓（${bid}）`, bid);
      if (c) {
        mutateWorld((st) => {
          addMaterialToWarehouseMut(st, 'silver', 2, { source: 'purchase', detail: `河湾商驿直发炉房仓 (-26金)` });
        });
        sfx.coin();
        onToast?.('已购入银 ×2 送入炉房仓（实付 -26 金）');
      }
      render();
    });

    layerEl.querySelector('#rp-buy-gold')?.addEventListener('click', () => {
      if (getWorldState().gold < 45) return;
      const bid = `GOLD-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`;
      const c = recordCash(-45, 'inn_material_buy', `河湾商驿购入黄金 ×2 → 炉房仓（${bid}）`, bid);
      if (c) {
        mutateWorld((st) => {
          addMaterialToWarehouseMut(st, 'gold', 2, { source: 'purchase', detail: `河湾商驿直发炉房仓 (-45金)` });
        });
        sfx.coin();
        onToast?.('已购入黄金 ×2 送入炉房仓（实付 -45 金）');
      }
      render();
    });

    layerEl.querySelector('#rp-claim-sample')?.addEventListener('click', () => {
      if (getWorldState().social.retroGrantsClaimed.includes('river_silver_gold_sample')) return;
      mutateWorld((st) => {
        addMaterialToWarehouseMut(st, 'silver', 2, { source: 'reward', detail: '河湾商驿通车首赠银锭试样（炉房仓）' });
        addMaterialToWarehouseMut(st, 'gold', 2, { source: 'reward', detail: '河湾商驿通车首赠金锭试样（炉房仓）' });
        st.social.retroGrantsClaimed.push('river_silver_gold_sample');
        if (!st.notebook.memories.some((m) => m.id === 'mem-roland-sample')) {
          st.notebook.memories.push({ id: 'mem-roland-sample', who: '罗兰', text: '西桥通车后送来金银试样，记下商驿恢复供货的日期。' });
        }
      });
      sfx.bell();
      onToast?.('已领取罗兰赠予的金银试样（银 ×2、黄金 ×2 已入炉房仓，仅一次）！');
      render();
    });

    layerEl.querySelector('#rp-ride-carriage')?.addEventListener('click', () => {
      if (!getWorldState().westCart.cleared) return;
      // Station-only carriage ride: ONLY accessible because player physically walked to Riverbend Inn!
      engine.enterArea('overworld', 1100, 3350);
      sfx.bell();
      onToast?.('乘坐河湾驿站马车抵达晨曦王都广场！');
      close();
    });
  }

  render();
}
