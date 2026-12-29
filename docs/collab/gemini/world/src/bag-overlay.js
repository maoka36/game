// Batch 6 Paged 8-Slot Bag, Safe Slot & Pointer-Safe Drag-and-Drop Overlay (W31–W34, W41).
// STRICT FIXES FOR ROUND-1 #01 (Zero item loss on shrink) & #02 (Clean drag ghost/listener teardown on cancel/out-of-bounds/multi-touch/page-switch)!

import { getWorldState, mutateWorld, verifyCashInvariant } from './state.js';
import { applyItemDestination } from './forge-tx.js';
import { computeWielderCombatProfile } from './forge-combat.js';
import { getBagMatCount, getWarehouseMatCount, depositBagMaterialsToWarehouseMut } from './inventory.js';
import { HANDLE_LABELS, GRADE_META } from '../../data/preview.js';
import { renderWeaponUnifiedSVG } from './art-theme.js';
import { sfx } from '../../audio/sfx.js';

export const PAGE_SIZE = 8;

/**
 * Pure conservation-safe bag capacity resize (W31, fixes Round-1 #01!).
 * - If shrinking (`newCap < slots.length`) and any slot >= newCap is occupied:
 *   - With `autoRelocate: false` (default): REFUSES shrink cleanly, returns `{ ok: false, blockedItems }`, loses ZERO items!
 *   - With `autoRelocate: true`: moves overflow items into free slots < newCap (or explicit `bag.overflowVault` if front slots full) before shrinking!
 */
export function resizeBagCapacitySafe(newCap, { autoRelocate = false } = {}) {
  const s = getWorldState();
  const cap = Math.max(8, Math.min(16, Math.floor(newCap)));
  if (cap >= s.bag.capacity) {
    mutateWorld((st) => {
      st.bag.capacity = cap;
      while (st.bag.slots.length < cap) st.bag.slots.push(null);
      // Automatically return any explicitly vaulted overflow items when expanding!
      if (Array.isArray(st.bag.overflowVault) && st.bag.overflowVault.length > 0) {
        while (st.bag.overflowVault.length > 0) {
          const emptyIdx = st.bag.slots.findIndex((x) => !x);
          if (emptyIdx < 0) break;
          st.bag.slots[emptyIdx] = st.bag.overflowVault.shift();
        }
      }
    });
    return { ok: true, moved: 0, vaulted: 0 };
  }

  // Shrinking: check slots >= cap
  const overflowIndices = [];
  for (let i = cap; i < s.bag.slots.length; i++) {
    if (s.bag.slots[i]) overflowIndices.push(i);
  }
  if (overflowIndices.length > 0 && !autoRelocate) {
    return {
      ok: false,
      reason: 'overflow_occupied',
      blockedItems: overflowIndices.map((i) => ({ index: i, name: s.bag.slots[i].name })),
    };
  }

  let moved = 0;
  let vaulted = 0;
  mutateWorld((st) => {
    if (!Array.isArray(st.bag.overflowVault)) st.bag.overflowVault = [];
    for (const idx of overflowIndices) {
      const it = st.bag.slots[idx];
      if (!it) continue;
      const freeIdx = st.bag.slots.findIndex((x, k) => k < cap && !x);
      if (freeIdx >= 0) {
        st.bag.slots[freeIdx] = it;
        moved += 1;
      } else {
        st.bag.overflowVault.push(it);
        vaulted += 1;
      }
      st.bag.slots[idx] = null;
    }
    st.bag.slots = st.bag.slots.slice(0, cap);
    st.bag.capacity = cap;
    const maxPage = Math.max(0, Math.ceil(cap / PAGE_SIZE) - 1);
    if (st.bag.page > maxPage) st.bag.page = maxPage;
  });
  return { ok: true, moved, vaulted };
}

/** Atomic slot <-> slot or slot <-> safeSlot swap (conservation guaranteed!). */
export function swapBagTargets(fromTarget, toTarget) {
  if (!fromTarget || !toTarget || fromTarget === toTarget) return false;
  let changed = false;
  mutateWorld((st) => {
    while (st.bag.slots.length < st.bag.capacity) st.bag.slots.push(null);
    const getVal = (t) => (t === 'safe' ? st.bag.safeSlot : st.bag.slots[Number(t)]);
    const setVal = (t, v) => {
      if (t === 'safe') st.bag.safeSlot = v;
      else st.bag.slots[Number(t)] = v;
    };
    const a = getVal(fromTarget);
    const b = getVal(toTarget);
    if (!a && !b) return;
    setVal(fromTarget, b || null);
    setVal(toTarget, a || null);
    changed = true;
  });
  return changed;
}

export function mountBagOverlay(layerEl, { onToast, onClose, onEquipChanged, onOpenLedger }) {
  let tab = 'bag'; // 'bag' | 'weapons'
  let selectedTarget = null; // 'safe' | String(index)
  let shrinkWarn = null;

  // Persistent, leak-free drag state (NEVER uses { once: true } on window! Fixes Round-1 #02!)
  let drag = null; // { pointerId, fromTarget, label, startX, startY, moved, ghostEl }

  function cleanupDrag() {
    if (!drag) return;
    if (drag.ghostEl && drag.ghostEl.parentNode) {
      drag.ghostEl.parentNode.removeChild(drag.ghostEl);
    }
    drag = null;
    window.removeEventListener('pointermove', onWinPointerMove);
    window.removeEventListener('pointerup', onWinPointerUp);
    window.removeEventListener('pointercancel', onWinPointerCancel);
    window.removeEventListener('pointerdown', onWinSecondaryDown);
    window.removeEventListener('blur', onWinPointerCancel);
  }

  function onWinSecondaryDown(e) {
    // W32: Two-finger interference cleanly cancels current drag and destroys ghost!
    if (drag && e.pointerId !== drag.pointerId) {
      cleanupDrag();
      onToast?.('检测到双指触控，已取消当前拖动并保留原格');
    }
  }

  function onWinPointerMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (!drag.moved && dist > 8) {
      drag.moved = true;
      const g = document.createElement('div');
      g.id = 'bag-drag-ghost';
      g.className = 'bag-drag-ghost';
      g.textContent = drag.label;
      g.style.cssText = 'position:fixed;z-index:999;pointer-events:none;padding:5px 10px;border-radius:8px;background:#26150c;color:#ffe69b;border:2px solid #e6ad47;font:700 12px "PingFang SC",sans-serif;box-shadow:0 6px 18px rgba(0,0,0,0.48);transform:translate(-50%,-50%);';
      document.body.appendChild(g);
      drag.ghostEl = g;
    }
    if (drag.ghostEl) {
      drag.ghostEl.style.left = `${e.clientX}px`;
      drag.ghostEl.style.top = `${e.clientY}px`;
    }
  }

  function onWinPointerUp(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const cur = drag;
    cleanupDrag();
    if (!cur.moved) {
      // Short tap: click-to-select / click-to-swap!
      handleTapTarget(cur.fromTarget);
      return;
    }
    // Hit-test exact screen drop coordinate!
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const dropEl = el?.closest?.('[data-bag-drop]');
    if (!dropEl) {
      // Dragged outside valid slots -> cleanly abort with zero ghost residue, ready for 2nd drag! (W32)
      onToast?.('拖至格区外已取消，物品留在原格');
      return;
    }
    const toTarget = dropEl.getAttribute('data-bag-drop');
    if (toTarget && toTarget !== cur.fromTarget) {
      swapBagTargets(cur.fromTarget, toTarget);
      sfx.select();
      selectedTarget = null;
      shrinkWarn = null;
      render();
    }
  }

  function onWinPointerCancel() {
    cleanupDrag();
  }

  function handleTapTarget(target) {
    const s = getWorldState();
    const getVal = (t) => (t === 'safe' ? s.bag.safeSlot : s.bag.slots[Number(t)]);
    if (!selectedTarget) {
      if (!getVal(target)) return;
      selectedTarget = target;
      sfx.select();
      render();
      return;
    }
    if (selectedTarget === target) {
      selectedTarget = null;
      render();
      return;
    }
    swapBagTargets(selectedTarget, target);
    sfx.select();
    selectedTarget = null;
    shrinkWarn = null;
    render();
  }

  function close() {
    cleanupDrag();
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function render() {
    cleanupDrag();
    const s = getWorldState();
    while (s.bag.slots.length < s.bag.capacity) s.bag.slots.push(null);
    const totalPages = Math.max(1, Math.ceil(s.bag.capacity / PAGE_SIZE));
    const page = Math.max(0, Math.min(totalPages - 1, s.bag.page || 0));
    const startIdx = page * PAGE_SIZE;
    const endIdx = Math.min(s.bag.capacity, startIdx + PAGE_SIZE);
    const usedCount = s.bag.slots.filter(Boolean).length;
    const vaultCount = (s.bag.overflowVault || []).length;

    const allWeapons = Object.values(s.items);
    const activeWeapons = allWeapons.filter((it) => !it.owner.startsWith('sold:'));
    const soldWeapons = allWeapons.filter((it) => it.owner.startsWith('sold:'));

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="随身行囊与装备">
        <div class="sheet-head">
          <h2>随身行囊（${usedCount}/${s.bag.capacity}）</h2>
          <div class="row" style="gap:5px">
            <button type="button" class="btn btn-wood btn-sm" id="bag-open-ledger">📒 账本</button>
            <button type="button" class="sheet-close" id="bag-close">✕</button>
          </div>
        </div>

        <div class="row" style="margin-bottom:7px">
          <button type="button" class="btn btn-sm ${tab === 'bag' ? 'btn-teal' : 'btn-wood'} grow" id="bag-tab-bag">🎒 分页行囊 (${usedCount}/${s.bag.capacity})</button>
          <button type="button" class="btn btn-sm ${tab === 'weapons' ? 'btn-teal' : 'btn-wood'} grow" id="bag-tab-weapons">⚔️ 兵器架与穿戴 (${activeWeapons.length})</button>
        </div>

        ${tab === 'bag' ? `
          <!-- Pinned Safe Slot (W26, W31, W32) -->
          <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:8px;background:#dff0ee;border:2px solid ${selectedTarget === 'safe' ? '#c84b2c' : '#166a62'};margin-bottom:8px" data-bag-drop="safe" id="bag-safe-slot">
            <div style="font-size:18px">🔒</div>
            <div style="flex:1;min-width:0;font-size:12px">
              <b style="color:#0e4742">安全格（败退不掉落）</b><br>
              <span>${s.bag.safeSlot ? `${s.bag.safeSlot.name}${s.bag.safeSlot.count > 1 ? ` ×${s.bag.safeSlot.count}` : ''}` : '空（点选或拖入贵重物）'}</span>
            </div>
            <span style="font-size:10.5px;color:#14564f">${selectedTarget === 'safe' ? '已选中' : '可点/拖换'}</span>
          </div>

          <!-- 8-Slot Page Grid -->
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:8px" id="bag-grid">
            ${Array.from({ length: PAGE_SIZE }, (_, offset) => {
              const idx = startIdx + offset;
              if (idx >= s.bag.capacity) {
                return `<div style="min-height:56px;border-radius:7px;border:1.5px dashed rgba(95,60,30,0.3);background:rgba(60,35,18,0.06);display:grid;place-items:center;font-size:10.5px;color:#8a6a4d">未解锁</div>`;
              }
              const sl = s.bag.slots[idx];
              const isSel = selectedTarget === String(idx);
              return `
                <button type="button" data-bag-drop="${idx}" data-slot-idx="${idx}" style="min-height:58px;padding:4px;border-radius:7px;border:2px solid ${isSel ? '#c84b2c' : (sl ? '#85532a' : 'rgba(110,72,38,0.35)')};background:${isSel ? '#ffeec8' : (sl ? '#fff7e0' : 'rgba(255,248,224,0.45)')};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;touch-action:none">
                  <small style="font-size:9.5px;color:#7a5434">#${idx + 1}</small>
                  <strong style="font-size:11px;color:#2f190d;line-height:1.15;text-align:center">${sl ? sl.name : '空'}</strong>
                  ${sl ? `<span style="font-size:10px;color:#145850;font-weight:800">×${sl.count}${sl.maxStack > 1 ? `/${sl.maxStack}` : ''}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>

          <!-- Page controls + Bag Capacity Safe Resize (W31) -->
          <div class="row" style="justify-content:space-between;margin-bottom:6px">
            <div class="row" style="gap:5px">
              <button type="button" class="btn btn-wood btn-sm" id="bag-page-prev" ${page <= 0 ? 'disabled' : ''}>◀ 上页</button>
              <span style="font-size:11.5px;font-weight:700" id="bag-page-lbl">第 ${page + 1}/${totalPages} 页 (${startIdx + 1}–${endIdx})</span>
              <button type="button" class="btn btn-wood btn-sm" id="bag-page-next" ${page >= totalPages - 1 ? 'disabled' : ''}>下页 ▶</button>
            </div>
            <div class="row" style="gap:4px">
              ${s.bag.capacity > 8
                ? `<button type="button" class="btn btn-wood btn-sm" id="bag-shrink-8">换轻囊(8格)</button>`
                : `<button type="button" class="btn btn-teal btn-sm" id="bag-expand-12">换大囊(12格)</button>`}
            </div>
          </div>

          ${shrinkWarn ? `
            <div id="bag-shrink-warn" style="padding:7px 9px;border-radius:7px;background:#fde9e4;border:1.5px solid #b53224;font-size:11.5px;color:#6e1a12;margin-bottom:7px">
              ⚠️ <b>拒绝丢物缩容</b>：第 9–12 格仍有「<b>${shrinkWarn.map((x) => x.name).join('、')}</b>」，直接缩容会丢失！请先挪回前 8 格，或点击安全转存：
              <button type="button" class="btn btn-gold btn-sm" style="width:100%;margin-top:5px" id="bag-shrink-relocate">安全转存后缩至 8 格（绝不丢物）</button>
            </div>
          ` : ''}

          ${vaultCount > 0 ? `
            <div style="padding:5px 8px;border-radius:6px;background:#fff4d4;border:1px solid #c2882f;font-size:11px;margin-bottom:6px">
              📦 铺内暂存箱保留了 ${vaultCount} 件转存物品（扩回 12 格自动归位）：${s.bag.overflowVault.map((x) => x.name).join('、')}
            </div>
          ` : ''}

          <div style="font-size:11px;color:#5a371e;margin-bottom:6px;line-height:1.45" id="bag-stock-split">
            <b>分仓实存（不重复相加）</b>：<br>
            • 炉房仓：精钢 <b>${getWarehouseMatCount(s, 'steel')}</b> · 轻铁 <b>${getWarehouseMatCount(s, 'iron')}</b> · 秘银 <b>${getWarehouseMatCount(s, 'mithril')}</b> · 铜 <b>${getWarehouseMatCount(s, 'copper')}</b> · 黄金 <b>${getWarehouseMatCount(s, 'gold')}</b><br>
            • 随身行囊：精钢 <b>${getBagMatCount(s, 'steel')}</b> · 轻铁 <b>${getBagMatCount(s, 'iron')}</b> · 秘银 <b>${getBagMatCount(s, 'mithril')}</b> ｜ 合计可用：钢 <b>${s.materials.steel}</b> · 铁 <b>${s.materials.iron}</b> · 秘银 <b>${s.materials.mithril}</b> ｜ 地面掉落：<b>${(s.bag.groundDrops || []).length}</b> 处
            ${s.location.area === 'shop' ? `<button type="button" class="btn btn-wood btn-sm" id="bag-deposit-warehouse" style="margin-top:4px;width:100%;min-height:28px;font-size:11px">📦 将随身矿料存入炉房仓（转移不增殖）</button>` : ''}
          </div>
        ` : `
          <!-- W34 & W41 Weapons Rack, Equip & Surplus Sale -->
          <div style="display:flex;flex-direction:column;gap:7px;max-height:260px;overflow-y:auto;margin-bottom:8px">
            ${activeWeapons.map((it) => {
              const isEq = it.owner === 'equipped:smith';
              const isBran = it.owner === 'equipped:bran';
              const isConsigned = it.owner === 'consigned:guild';
              const isReserved = it.owner === 'reserved';
              const isMaeveSupplied = isReserved && it.suppliedBy === 'maeve' && it.commissionOrderId === 'order-small-guild-01';
              const isFormed = it.formed !== false;
              const gm = GRADE_META[it.grade] || GRADE_META[0];
              const canSell = isFormed && it.owner === 'warehouse';
              const canEquip = isFormed && it.owner === 'warehouse';
              const prof = isFormed ? computeWielderCombatProfile('smith', it) : null;
              const maxDur = prof ? prof.maxDurability : null;
              const curDur = prof
                ? ((typeof it.currentDurability === 'number' && Number.isFinite(it.currentDurability)) ? it.currentDurability : maxDur)
                : null;
              const ownerLabel = isEq ? '掌柜穿戴' : isBran ? '布兰持有' : isConsigned ? '公会寄售' : isMaeveSupplied ? '梅芙客供·专交巡防' : isReserved ? '客供预留' : '货架闲置';
              return `
                <div style="padding:7px 8px;border-radius:8px;background:#fff8e6;border:1.5px solid ${isEq ? '#166a62' : '#9c6e41'};font-size:11.5px" data-weapon-card="${it.itemId}">
                  <div style="display:flex;align-items:center;gap:8px">
                    <div style="width:94px;height:44px;flex:none;background:#193b34;border-radius:5px;padding:2px">${renderWeaponUnifiedSVG(it, {
                      orientation: 'horizontal',
                      glow: !s.settings.reduceFlash,
                      scaleMode: 'hand',
                      makerMark: true,
                    })}</div>
                    <div style="flex:1;min-width:0;line-height:1.35">
                      <strong>${it.customName ? `${it.customName} · ` : ''}${it.label}</strong> <small style="color:#6c4322">(${gm.tier}·${HANDLE_LABELS[it.handle] || it.handle})</small><br>
                      <small>炉印：<b>${it.makerMark}</b> ｜ 归属：<b>${ownerLabel}</b>${isFormed ? ` ｜ 耐久：<b data-weapon-dur="${it.itemId}" style="color:${curDur <= 0 ? '#a6281c' : '#145850'}">${curDur}/${maxDur}${curDur <= 0 ? ' 已钝' : ''}</b>` : ' · 未成形'}</small>
                    </div>
                  </div>
                  <div class="row" style="margin-top:5px">
                    ${!isFormed
                      ? `<span style="font-size:11px;color:#8f2214;font-weight:700">⚠️ 未成形半成品（不可穿戴、送人、寄售或出售）</span>`
                      : (isEq
                        ? `<span style="font-size:11px;color:#145850;font-weight:700">✅ 当前手执出城用剑</span>`
                        : (canEquip
                          ? `<button type="button" class="btn btn-teal btn-sm grow" data-equip-id="${it.itemId}">穿戴此剑出城</button>`
                          : `<span style="font-size:11px;color:#7d4d1b">${isBran ? '已交布兰护车使用' : isMaeveSupplied ? '已锁定（梅芙客供专交巡防单，不可穿戴或出售）' : isReserved ? '已锁定（客供委托成品）' : '已锁定（公会寄售中）'}</span>`))}
                    ${canSell ? `<button type="button" class="btn btn-gold btn-sm" data-sell-surplus="${it.itemId}">售予行商 +72 金</button>` : ''}
                  </div>
                </div>
              `;
            }).join('')}

            <!-- F28: Armor section STRICTLY hidden until City Guard bracer commission unlocked (or legacy save already owns armor)! -->
            ${(s.forge.armorUnlocked || (s.social.armorItems || []).length > 0) ? `
              <div id="bag-armor-section" style="padding:6px 8px;border-radius:7px;background:#eaf4ee;border:1.5px solid #166a62;font-size:11px;color:#114e47">
                <b>🛡️ 防具栏（已完成城卫护臂入门解锁）</b>：
                ${(s.social.armorItems || []).map((a) => `<div>• ${a.name}（防 +${a.def} · ${a.makerMark}）</div>`).join('') || '<div>暂无成品护臂</div>'}
              </div>
            ` : ''}

            ${soldWeapons.length > 0 ? `
              <div style="padding:6px 8px;border-radius:6px;background:rgba(56,33,21,0.08);font-size:11px;color:#5a371e">
                <b>已售出履历（仅留档，不可再穿戴或重复出售）</b>：
                ${soldWeapons.map((x) => `<div data-sold-history="${x.itemId}">• ${x.label}（${x.makerMark} · ${x.owner}）</div>`).join('')}
              </div>
            ` : ''}
          </div>
        `}

        <button type="button" class="btn btn-gold" style="width:100%" id="bag-done">收起行囊（留在原处）</button>
      </section>
    `;

    layerEl.querySelector('#bag-close')?.addEventListener('click', close);
    layerEl.querySelector('#bag-done')?.addEventListener('click', close);
    layerEl.querySelector('#bag-open-ledger')?.addEventListener('click', () => {
      cleanupDrag();
      onOpenLedger?.();
    });
    layerEl.querySelector('#bag-tab-bag')?.addEventListener('click', () => { tab = 'bag'; render(); });
    layerEl.querySelector('#bag-tab-weapons')?.addEventListener('click', () => { tab = 'weapons'; render(); });

    // Page switching cleans up drag automatically! (W32)
    layerEl.querySelector('#bag-page-prev')?.addEventListener('click', () => {
      cleanupDrag();
      mutateWorld((st) => { st.bag.page = Math.max(0, (st.bag.page || 0) - 1); });
      render();
    });
    layerEl.querySelector('#bag-page-next')?.addEventListener('click', () => {
      cleanupDrag();
      mutateWorld((st) => { st.bag.page = Math.min(totalPages - 1, (st.bag.page || 0) + 1); });
      render();
    });

    // Safe shrink / expand (W31, #01)
    layerEl.querySelector('#bag-shrink-8')?.addEventListener('click', () => {
      const res = resizeBagCapacitySafe(8, { autoRelocate: false });
      if (!res.ok) {
        shrinkWarn = res.blockedItems;
        sfx.warn();
        onToast?.('后排格仍有物品，已拒绝直接缩容以防丢物！');
      } else {
        shrinkWarn = null;
        sfx.tap();
        onToast?.('已换回 8 格轻囊');
      }
      render();
    });
    layerEl.querySelector('#bag-shrink-relocate')?.addEventListener('click', () => {
      const res = resizeBagCapacitySafe(8, { autoRelocate: true });
      shrinkWarn = null;
      sfx.select();
      onToast?.(`已安全转存（前移 ${res.moved} 件，暂存 ${res.vaulted} 件）并缩至 8 格，零丢物！`);
      render();
    });
    layerEl.querySelector('#bag-expand-12')?.addEventListener('click', () => {
      resizeBagCapacitySafe(12);
      shrinkWarn = null;
      sfx.select();
      onToast?.('已换上 12 格大囊（开启第 2 页）');
      render();
    });
    layerEl.querySelector('#bag-deposit-warehouse')?.addEventListener('click', () => {
      let moved = 0;
      mutateWorld((st) => {
        moved = depositBagMaterialsToWarehouseMut(st).movedTotal;
      });
      if (moved > 0) {
        sfx.select();
        onToast?.(`已将随身 ${moved} 份矿料转入炉房仓（总数守恒）`);
      } else {
        onToast?.('随身行囊暂无可入库矿料');
      }
      render();
    });

    // Bind pointer drag & tap on every slot and the Safe Slot! (W32, #02)
    layerEl.querySelectorAll('[data-bag-drop]').forEach((el) => {
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
        const target = el.getAttribute('data-bag-drop');
        const curS = getWorldState();
        const item = target === 'safe' ? curS.bag.safeSlot : curS.bag.slots[Number(target)];
        if (!item) {
          // Empty slot: support click-to-drop if another slot was selected!
          if (selectedTarget) handleTapTarget(target);
          return;
        }
        cleanupDrag();
        drag = {
          pointerId: e.pointerId,
          fromTarget: target,
          label: `${item.name}${item.count > 1 ? ` ×${item.count}` : ''}`,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
          ghostEl: null,
        };
        window.addEventListener('pointermove', onWinPointerMove);
        window.addEventListener('pointerup', onWinPointerUp);
        window.addEventListener('pointercancel', onWinPointerCancel);
        window.addEventListener('pointerdown', onWinSecondaryDown);
        window.addEventListener('blur', onWinPointerCancel);
      });
    });

    // W41 & R02: Equip another formed warehouse sword on Smith (strict single-owner swap via forge-tx!)
    layerEl.querySelectorAll('[data-equip-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-equip-id');
        const res = applyItemDestination(id, 'equip:smith');
        if (!res.ok) { sfx.warn(); onToast?.('该剑未成形或已锁定，不可穿戴'); return; }
        sfx.drawSword();
        onEquipChanged?.();
        onToast?.(`已佩带「${getWorldState().items[id]?.customName || getWorldState().items[id]?.label}」出城！`);
        render();
      });
    });

    // W34, W35 & R02: Sell surplus formed warehouse sword for +72 gold -> unified ledger + strict sold ownership via forge-tx!
    layerEl.querySelectorAll('[data-sell-surplus]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-sell-surplus');
        const res = applyItemDestination(id, 'sell:surplus', { price: 72 });
        if (!res.ok) { sfx.warn(); onToast?.('该剑未成形或已锁定，不可售出'); return; }
        sfx.coin();
        onToast?.(`已售出「${getWorldState().items[id]?.customName || getWorldState().items[id]?.label}」，实收 +72 金并同步记入流水账本！`);
        render();
      });
    });
  }

  render();
}
