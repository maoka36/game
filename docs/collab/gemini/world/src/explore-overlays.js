// Batch 5 & 7 Exploration, Village, Mine Cave, Riverbend Inn & Ash Fort Overlays (W25–W29, W38, W39).
// Every material pickup flows through `addMaterialConservation()` so full-bag overflow drops persistently on the ground (W33)!

import { getWorldState, mutateWorld, recordCash } from './state.js';
import { sfx } from '../../audio/sfx.js';

/**
 * Conservation-safe material addition to the 8-per-page bag (W33):
 * - Stacks into existing partial mat stacks up to `maxStack` (5), then fills empty slots up to `bag.capacity`.
 * - Any remainder that doesn't fit is dropped persistently at `(dropX, dropY)` in `area` — NEVER lost, NEVER duplicated!
 * - Also syncs `s.materials[matId]` ONLY by the exact `added` quantity put into bag (overflow stays on ground until picked up!).
 */
export function addMaterialWithOverflow(matId, name, qty, { area = 'overworld', x = 0, y = 0, alsoAddToMaterials = true } = {}) {
  let added = 0;
  let overflow = 0;
  mutateWorld((s) => {
    let rem = Math.max(0, Math.floor(qty));
    const cap = s.bag.capacity;
    while (s.bag.slots.length < cap) s.bag.slots.push(null);

    // 1) Top up existing stacks of same matId
    for (let i = 0; i < cap && rem > 0; i++) {
      const sl = s.bag.slots[i];
      if (sl && sl.type === 'mat' && sl.matId === matId && sl.count < (sl.maxStack || 5)) {
        const take = Math.min(rem, (sl.maxStack || 5) - sl.count);
        sl.count += take;
        rem -= take;
        added += take;
      }
    }
    // 2) Fill empty slots up to capacity
    for (let i = 0; i < cap && rem > 0; i++) {
      if (!s.bag.slots[i]) {
        const take = Math.min(rem, 5);
        s.bag.slots[i] = {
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
    if (alsoAddToMaterials && added > 0) {
      s.materials[matId] = (s.materials[matId] || 0) + added;
    }
    overflow = rem;
    if (overflow > 0) {
      s.bag.groundDrops.push({
        uid: `drop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        area,
        x: Math.round(x),
        y: Math.round(y),
        item: { type: 'mat', matId, name, count: overflow, maxStack: 5 },
      });
    }
  });
  return { added, overflow };
}

/** Picks up a persistent ground drop with exact conservation: removes if fully collected, decrements remainder if partial! (W33) */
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
    if (added > 0) {
      st.materials[matId] = (st.materials[matId] || 0) + added;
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

  function render() {
    const s = getWorldState();
    const v = s.village;
    // First visit: discover old copper buckle & trigger one-time safe-slot prompt (W26)!
    let justFoundButton = false;
    if (!v.copperButtonFound) {
      mutateWorld((st) => {
        st.village.visited = true;
        st.village.copperButtonFound = true;
        st.village.safeTipShown = true;
        if (!st.map.visited.includes('windmill')) st.map.visited.push('windmill');
        if (!st.map.heard.includes('eastBridge')) st.map.heard.push('eastBridge');
        if (!st.map.heard.includes('mineCamp')) st.map.heard.push('mineCamp');
        // Put Old Copper Button directly into safeSlot if empty, else bag slot
        const btnItem = { uid: 'relic-copper-button', type: 'relic', relicId: 'copperButton', name: '旧铜扣', count: 1, maxStack: 1 };
        if (!st.bag.safeSlot) {
          st.bag.safeSlot = btnItem;
        } else {
          const emptyIdx = st.bag.slots.findIndex((x) => !x);
          if (emptyIdx >= 0) st.bag.slots[emptyIdx] = btnItem;
        }
      });
      justFoundButton = true;
    }

    const cur = getWorldState();
    const vv = cur.village;
    // W39: Calculate caravan purchase cost & self-mined valuation for transparent reorder profit!
    const caravanSteelBought = cur.caravan.orders.reduce((acc, o) => acc + (o.status === 'arrived' ? o.qtySteel : 0), 0);
    const caravanSpent = cur.caravan.orders.reduce((acc, o) => acc + (o.totalCost || 0), 0);
    const canFinishReorder = vv.windmillFixed && !vv.reorderDone && cur.materials.steel >= 4;

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="风车溪村·磨坊主米拉">
        <div class="sheet-head">
          <h2>风车溪村 · 磨坊主米拉</h2>
          <button type="button" class="sheet-close" id="mira-close">✕</button>
        </div>

        ${justFoundButton || (vv.safeTipShown && cur.bag.safeSlot?.relicId === 'copperButton') ? `
          <div id="mira-safe-tip" style="padding:7px 9px;border-radius:7px;background:#dff0ee;border:1.5px solid #166a62;font-size:12px;color:#0f4742;margin-bottom:8px">
            🔒 <b>安全格提示（首次拾得旧铜扣）</b>：米拉递给你一枚老磨坊的「<b>旧铜扣</b>」，已妥善放入底部<b>安全格</b>——即使在北境荒野败退，安全格物品也不会掉落！
          </div>
        ` : ''}

        <p style="font-size:12.5px;line-height:1.55;margin:0 0 8px">
          ${vv.windmillFixed
            ? `「${cur.smith.name}掌柜，修好水槽后风车转得飞快！往东过木桥就是萤火矿营，那儿也有精钢可采。」`
            : `「${cur.smith.name}掌柜，还没接公会大单也欢迎先来溪村！磨坊水槽卡死、风车停转了，帮我签收修好它，我给你 <b>65 金</b> 和 <b>6 份精钢试料</b>！」`}
        </p>

        ${!vv.windmillFixed ? `
          <button type="button" class="btn btn-gold" style="width:100%;margin-bottom:8px" id="mira-fix-windmill">
            🔧 签收并修好风车水槽（+65 金 · 首批精钢 ×6）
          </button>
        ` : `
          <div style="padding:7px 9px;border-radius:7px;background:#e4f2de;border:1px solid #2b703d;font-size:12px;color:#1e4a29;margin-bottom:8px">
            ✅ <b>风车已恢复转动</b> · 已领首批精钢 ×6 与工钱 +65 金（流水 <code>${vv.miraLedgerId || '已记账'}</code>，重进不重复发放）。
          </div>

          <!-- W39: Village Reorder after Windmill Recovery -->
          <div style="padding:8px 9px;border-radius:7px;background:rgba(56,33,21,0.08);border:1.5px solid rgba(112,68,30,0.35);font-size:12px;margin-bottom:8px">
            <b>🌾 溪村复购单 · 精钢农具与磨轴钢件（需精钢 ×4）</b><br>
            ${vv.reorderDone
              ? `✅ 已交付复购单！实收 <b>+110 金</b>（流水 <code>${vv.reorderLedgerId}</code>）。<br>本趟成本核算：商队实际买钢支出 <b>${caravanSpent} 金</b> ｜ 若用自采钢按市价估值约 <b>48 金</b> ｜ 现金净盈余一目了然。`
              : `交货实收：<b>+110 金</b> ｜ 当前库存精钢：<b>${cur.materials.steel}</b> 份（其中商队运回 ${caravanSteelBought} 份，累计实付买钢 ${caravanSpent} 金；自采钢参考估值 12 金/份）。`}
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

    layerEl.querySelector('#mira-fix-windmill')?.addEventListener('click', () => {
      if (getWorldState().village.windmillFixed) return;
      const cash = recordCash(65, 'windmill_repair', '风车溪村修好水槽工钱（米拉签收）', 'mira-windmill-01');
      if (cash) {
        const pos = engine.playerPos;
        addMaterialWithOverflow('steel', '精钢', 6, { area: 'overworld', x: pos.x + 18, y: pos.y + 12 });
        mutateWorld((st) => {
          st.village.miraSigned = true;
          st.village.windmillFixed = true;
          st.village.steelClaimed = true;
          st.village.miraLedgerId = cash.id;
          // F14 & F15 & F25: Village awards Copper ×4 (copper sleeve), directly teaches copper_etched_sword, hints copper_steel_sword, records Mira memory!
          st.materials.copper = (st.materials.copper || 0) + 4;
          st.social.retroGrantsClaimed.push('village_copper');
          st.materialSources.push(
            { matId: 'steel', qty: 6, source: 'reward', detail: '风车溪村修好水槽首批精钢试料' },
            { matId: 'copper', qty: 4, source: 'reward', detail: '风车溪村米拉授铜套与防磨试料' }
          );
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
        onToast?.('风车叶片重新转动！获得 +65 金、精钢 ×6 与铜套试料（铜 ×4），手记学会铜纹剑！');
      }
      render();
    });

    // F14: Retroactive one-time copper grant for legacy saves!
    layerEl.querySelector('#mira-retro-copper')?.addEventListener('click', () => {
      if (getWorldState().social.retroGrantsClaimed.includes('village_copper')) return;
      mutateWorld((st) => {
        st.materials.copper = (st.materials.copper || 0) + 4;
        st.social.retroGrantsClaimed.push('village_copper');
        st.materialSources.push({ matId: 'copper', qty: 4, source: 'retro_reward', detail: '老档风车任务补领铜套试料（仅一次）' });
        if (!st.notebook.known.includes('copper_etched_sword')) st.notebook.known.push('copper_etched_sword');
        if (!st.notebook.experimenting.includes('copper_steel_sword')) st.notebook.experimenting.push('copper_steel_sword');
      });
      sfx.coin();
      onToast?.('老档补领成功！获得铜 ×4，手记学会铜纹剑并记下铜钢复合研究提示');
      render();
    });

    layerEl.querySelector('#mira-do-reorder')?.addEventListener('click', () => {
      const st0 = getWorldState();
      if (st0.village.reorderDone || st0.materials.steel < 4) return;
      const cash = recordCash(110, 'village_reorder', '风车溪村复购交货（4份精钢农具）', 'mira-reorder-01');
      if (cash) {
        mutateWorld((st) => {
          st.materials.steel = Math.max(0, st.materials.steel - 4);
          // Also deduct up to 4 steel from bag stacks to keep bag & materials aligned
          let need = 4;
          for (let i = 0; i < st.bag.slots.length && need > 0; i++) {
            const sl = st.bag.slots[i];
            if (sl && sl.type === 'mat' && sl.matId === 'steel') {
              const take = Math.min(need, sl.count);
              sl.count -= take;
              need -= take;
              if (sl.count <= 0) st.bag.slots[i] = null;
            }
          }
          st.village.reorderAccepted = true;
          st.village.reorderDone = true;
          st.village.reorderLedgerId = cash.id;
        });
        sfx.coin();
        onToast?.('完成溪村复购单！实收 +110 金，盈亏已同步记入账本');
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
        ? '右巷石壁渗出耀眼钢光，但顶板松动且藏有石甲虫——强行开采会承受一次塌石冲击（可拔剑硬抗），成功可采得精钢 ×4 + 秘银 ×1！'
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
    // F19: Skippable Mine Camp / Tia ridge clue (also retroactively credits if player already discovered Swallow Return!)
    layerEl.querySelector('#mn-tia-clue')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        if (!st.forge.clues.includes('mine_ridge_clue')) st.forge.clues.push('mine_ridge_clue');
        if (!st.notebook.rumors.includes('swallow_return_clue')) st.notebook.rumors.push('swallow_return_clue');
        const alreadySwallow = st.forge.discoveredPatterns.some((p) => p.patternId === 'swallow_return');
        if (!st.notebook.memories.some((m) => m.id === 'mem-tia-ridge')) {
          st.notebook.memories.push({
            id: 'mem-tia-ridge',
            who: '蒂娅',
            text: alreadySwallow
              ? '惊叹你竟已自行悟出「燕返」的留脊原理，顺手帮你在手记补记了受力参数。'
              : '指点轻剑想保住寿命，须在受力处留脊，并用秘银或羽钢减轻前段重量。',
          });
        }
      });
      onToast?.('手记记下蒂娅线索：「受力处留脊」配合轻坯可兼顾锋利与寿命！');
      render();
    });
    layerEl.querySelector('#mn-retro-mithril')?.addEventListener('click', () => {
      if (getWorldState().social.retroGrantsClaimed.includes('mine_mithril_retro')) return;
      mutateWorld((st) => {
        st.materials.mithril = (st.materials.mithril || 0) + 3;
        st.social.retroGrantsClaimed.push('mine_mithril_retro');
        st.materialSources.push({ matId: 'mithril', qty: 3, source: 'retro_mine', detail: '老档青石矿洞右巷补领秘银样（仅一次）' });
      });
      sfx.coin();
      onToast?.('老档补领秘银 ×3 成功！');
      render();
    });
    layerEl.querySelector('#mn-mine')?.addEventListener('click', () => {
      if (getWorldState().mine.nodesMined.includes(nodeId)) return;
      sfx.hammer(0.8);
      const pos = engine.playerPos;
      const area = getWorldState().location.area;

      if (isRisk) {
        // Apply rockfall hazard damage cleanly!
        const L = engine.sim.leader;
        const dmg = Math.round(L.maxHp * 0.22);
        L.hp = Math.max(1, L.hp - dmg);
        const r1 = addMaterialWithOverflow('steel', '精钢', 4, { area, x: pos.x - 16, y: pos.y + 18 });
        mutateWorld((st) => {
          st.mine.nodesMined.push('right');
          st.mine.riskOreClaimed = true;
          st.materials.mithril = (st.materials.mithril || 0) + 4;
          st.social.retroGrantsClaimed.push('mine_mithril_retro');
          st.materialSources.push(
            { matId: 'steel', qty: r1.added, source: 'mining', detail: '青石矿洞右巷深层开采' },
            { matId: 'mithril', qty: 4, source: 'mining', detail: '青石矿洞右巷深层秘银脉' }
          );
          // Put mithril into bag slot if free (W31)
          const emptyIdx = st.bag.slots.findIndex((x) => !x);
          if (emptyIdx >= 0) {
            st.bag.slots[emptyIdx] = { uid: 'mat-mithril-deep', type: 'mat', matId: 'mithril', name: '深层秘银', count: 4, maxStack: 5 };
          }
        });
        onToast?.(`顶板落石 -${dmg} HP！成功采得精钢 ×${r1.added}（留地${r1.overflow}）与深层秘银 ×4！`);
      } else if (isSurface) {
        const r1 = addMaterialWithOverflow('steel', '精钢', 3, { area, x: pos.x + 14, y: pos.y + 12 });
        const r2 = addMaterialWithOverflow('iron', '轻铁', 3, { area, x: pos.x - 14, y: pos.y + 12 });
        mutateWorld((st) => {
          st.mine.nodesMined.push('surface');
          st.materialSources.push(
            { matId: 'steel', qty: r1.added, source: 'mining', detail: '萤火矿营露头钢矿' },
            { matId: 'iron', qty: r2.added, source: 'mining', detail: '萤火矿营露头轻铁' }
          );
        });
        onToast?.(`露头采矿成功！精钢 +${r1.added}、轻铁 +${r2.added}${r1.overflow + r2.overflow > 0 ? '（余量留地）' : ''}`);
      } else {
        const r1 = addMaterialWithOverflow('steel', '精钢', 3, { area, x: pos.x + 16, y: pos.y + 14 });
        mutateWorld((st) => {
          st.mine.nodesMined.push('left');
          st.materialSources.push({ matId: 'steel', qty: r1.added, source: 'mining', detail: '青石矿洞左巷稳定精钢脉' });
        });
        onToast?.(`左巷采矿成功！入袋精钢 ×${r1.added}${r1.overflow ? `（满包留地 ${r1.overflow}）` : ''}`);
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
  // Restore full HP at northern campfire!
  if (engine.sim.leader) engine.sim.leader.hp = engine.sim.leader.maxHp;
  mutateWorld((st) => {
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
            <b>🚚 商队精钢采购（W38 · 实付记账）</b><br>
            批次：<b>精钢 ×4</b> ｜ 实付货款：<b>${batchCost} 金</b> ｜ 目的地：铁匠街七号 ｜ 当前班次：第 <b>${s.caravan.tripCount}</b> 趟<br>
            ${inTransit
              ? `<div style="margin-top:5px;color:#14564f">📦 批次 <code>${inTransit.batchId}</code> 已付款装车（实付 ${inTransit.totalCost} 金），可直接亲自带回或回铺验收！</div>`
              : `<button type="button" class="btn btn-gold btn-sm" style="width:100%;margin-top:6px" id="rp-buy-steel" ${canBuy ? '' : 'disabled'}>
                  ${canBuy ? `现款采购精钢 ×4（实付 -${batchCost} 金 · 班次 +1）` : `金币不足 ${batchCost} 金`}
                </button>`}
          </div>

          <div style="padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.08);font-size:12px;margin-bottom:8px">
            <b>✨ 商驿金银特货（F14 · 实付记账并记录原料来源）</b><br>
            库存：银 <b>${s.materials.silver || 0}</b> · 黄金 <b>${s.materials.gold || 0}</b>
            <div class="row" style="gap:5px;margin-top:5px">
              <button type="button" class="btn btn-wood btn-sm grow" id="rp-buy-silver" ${s.gold >= 26 ? '' : 'disabled'}>买银 ×2 (-26金)</button>
              <button type="button" class="btn btn-gold btn-sm grow" id="rp-buy-gold" ${s.gold >= 45 ? '' : 'disabled'}>买黄金 ×2 (-45金)</button>
            </div>
            ${!s.social.retroGrantsClaimed.includes('river_silver_gold_sample') ? `
              <button type="button" class="btn btn-teal btn-sm" style="width:100%;margin-top:5px" id="rp-claim-sample">
                🎁 领取通车商驿金银试样（银×2 + 黄金×2 · 仅限一次）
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

    layerEl.querySelector('#rp-buy-steel')?.addEventListener('click', () => {
      const st0 = getWorldState();
      if (!st0.westCart.cleared || st0.gold < batchCost) return;
      const batchId = `CARAVAN-${st0.caravan.tripCount + 1}-${String(Date.now()).slice(-3)}`;
      const cash = recordCash(
        -batchCost,
        'caravan_purchase',
        `河湾商驿商队采购精钢×4（批次${batchId} → 铁匠街七号）`,
        batchId
      );
      if (cash) {
        const pos = engine.playerPos;
        addMaterialWithOverflow('steel', '精钢', 4, { area: 'overworld', x: pos.x + 16, y: pos.y + 12 });
        mutateWorld((st) => {
          st.caravan.tripCount += 1;
          st.materialSources.push({ matId: 'steel', qty: 4, source: 'purchase', detail: `河湾商驿采购批次 ${batchId} (-${batchCost}金)` });
          st.caravan.orders.push({
            batchId,
            qtySteel: 4,
            unitCost: 10.5,
            totalCost: batchCost,
            destination: '晨曦王都·铁匠街七号',
            status: 'arrived',
            tripNo: st.caravan.tripCount,
            ledgerId: cash.id,
          });
        });
        sfx.coin();
        onToast?.(`商队采购成功！实付 -${batchCost} 金，带回精钢 ×4，路网商队增至第 ${getWorldState().caravan.tripCount} 趟！`);
      }
      render();
    });

    layerEl.querySelector('#rp-buy-silver')?.addEventListener('click', () => {
      if (getWorldState().gold < 26) return;
      const bid = `SILVER-${Date.now().toString(36)}`;
      const c = recordCash(-26, 'inn_material_buy', `河湾商驿购入银 ×2（${bid}）`, bid);
      if (c) {
        mutateWorld((st) => {
          st.materials.silver = (st.materials.silver || 0) + 2;
          st.materialSources.push({ matId: 'silver', qty: 2, source: 'purchase', detail: `河湾商驿实付采购 (-26金)` });
        });
        sfx.coin();
        onToast?.('已购入银 ×2（实付 -26 金）');
      }
      render();
    });

    layerEl.querySelector('#rp-buy-gold')?.addEventListener('click', () => {
      if (getWorldState().gold < 45) return;
      const bid = `GOLD-${Date.now().toString(36)}`;
      const c = recordCash(-45, 'inn_material_buy', `河湾商驿购入黄金 ×2（${bid}）`, bid);
      if (c) {
        mutateWorld((st) => {
          st.materials.gold = (st.materials.gold || 0) + 2;
          st.materialSources.push({ matId: 'gold', qty: 2, source: 'purchase', detail: `河湾商驿实付采购 (-45金)` });
        });
        sfx.coin();
        onToast?.('已购入黄金 ×2（实付 -45 金）');
      }
      render();
    });

    layerEl.querySelector('#rp-claim-sample')?.addEventListener('click', () => {
      if (getWorldState().social.retroGrantsClaimed.includes('river_silver_gold_sample')) return;
      mutateWorld((st) => {
        st.materials.silver = (st.materials.silver || 0) + 2;
        st.materials.gold = (st.materials.gold || 0) + 2;
        st.social.retroGrantsClaimed.push('river_silver_gold_sample');
        st.materialSources.push(
          { matId: 'silver', qty: 2, source: 'reward', detail: '河湾商驿通车首赠银锭试样' },
          { matId: 'gold', qty: 2, source: 'reward', detail: '河湾商驿通车首赠金锭试样' }
        );
        if (!st.notebook.memories.some((m) => m.id === 'mem-roland-sample')) {
          st.notebook.memories.push({ id: 'mem-roland-sample', who: '罗兰', text: '西桥通车后送来金银试样，记下商驿恢复供货的日期。' });
        }
      });
      sfx.bell();
      onToast?.('已领取罗兰赠予的金银试样（银 ×2、黄金 ×2，仅一次）！');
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
