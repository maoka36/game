// Batch 5 (G17–G20): One-Hand Paged Backpack, Full-Bag/Single-Owner Boundary Lab, Interactive Parchment Map & Shop Ledger
// - G17: 8 / 12 / 16 / 20 slot capacity switcher, 8-per-page paging + pinned Safe Slot; one-hand move of slot #12 -> Safe Slot; tap-transfer + safe drag-cancel (zero item loss)
// - G18: Full-bag partial pickup (steel 4/5 + all other slots full -> pick 3 -> +1 in bag, 2 remain on ground; free space -> pick remaining 2); equip swap & sold record single-ownership (old sword appears ONLY once, never resurrects!)
// - G19: Clickable antique parchment map (North Gate, Windmill, Dual Bridges, Riverbend Inn, Mine Camp clue); faint dashed lines unvisited, wax seals visited, wheel ruts when bridge open; click West Bridge -> recovery reason + ride cart back to shop
// - G20: Shopkeeper Ledger & Lea Return Visit: trace receipt -> customer -> original sword; clearly separate actual cash (base/tip) vs restock valuation + post-bridge supply price change

import { getState, updateState } from '../data/store.js';
import { GRADE_META, HANDLE_LABELS } from '../data/preview.js';
import { MAP_NODES } from '../data/lore.js';
import { renderFeatherSwordSVG } from '../art/weapons.js';
import { sfx } from '../audio/sfx.js';

const PAGE_SIZE = 8;

function makeInitialBagDemo(cap = 12) {
  const slots = new Array(cap).fill(null);
  slots[0] = { uid: 'mat-steel-1', kind: 'mat', name: '精钢', count: 4, maxStack: 5, icon: 'steel', rarity: 1 };
  slots[1] = { uid: 'mat-iron-1', kind: 'mat', name: '轻铁', count: 5, maxStack: 5, icon: 'iron', rarity: 0 };
  slots[2] = { uid: 'mat-iron-2', kind: 'mat', name: '轻铁', count: 5, maxStack: 5, icon: 'iron', rarity: 0 };
  slots[3] = { uid: 'mat-wolf-1', kind: 'mat', name: '狼牙', count: 5, maxStack: 5, icon: 'fang', rarity: 1 };
  slots[4] = { uid: 'mat-gel-1', kind: 'mat', name: '史莱姆胶', count: 5, maxStack: 5, icon: 'gel', rarity: 0 };
  slots[5] = { uid: 'mat-spice-1', kind: 'mat', name: '火椒粉', count: 5, maxStack: 5, icon: 'spice', rarity: 1 };
  slots[6] = { uid: 'sw-02', kind: 'weapon', name: '良品初羽剑', uidTag: '#SW-02', grade: 1, handle: 'leather', count: 1, maxStack: 1 };
  slots[7] = { uid: 'mat-hide-1', kind: 'mat', name: '碎兽皮', count: 5, maxStack: 5, icon: 'hide', rarity: 0 };
  if (cap >= 12) {
    slots[11] = { uid: 'rel-mithril-12', kind: 'mat', name: '秘银原矿(第12格)', count: 1, maxStack: 5, icon: 'mithril', rarity: 2 };
  }
  return {
    capacity: cap,
    page: 0,
    slots,
    safeSlot: { uid: 'quest-button', kind: 'quest', name: '旧白羽铜扣', count: 1, maxStack: 1, icon: 'buckle', rarity: 2 },
    groundDrops: [{ uid: 'drop-steel-3', kind: 'mat', name: '精钢', count: 3, maxStack: 5, icon: 'steel', rarity: 1 }],
    equippedWeapon: { uid: 'sw-01', kind: 'weapon', name: '旧铁剑', uidTag: '#SW-01', grade: 0, handle: 'wood', count: 1, maxStack: 1 },
    warehouse: [],
    soldHistory: [],
    lastPickupLog: '待测试：可切 8 格满包测「精钢 4/5 拾 3 → 装入 1、地上 2」，或切 12 格将第 12 格移入安全格。',
  };
}

export function ensureBagDemoInitialized() {
  const s = getState();
  if (!s.bagDemo || !Array.isArray(s.bagDemo.slots) || s.bagDemo.slots.length === 0) {
    updateState((st) => {
      st.bagDemo = makeInitialBagDemo(12);
    });
  }
}

export function mountBagMapLedgerScene(container, hooks = {}) {
  const { showToast, navigate, initialTab } = hooks;
  ensureBagDemoInitialized();

  // Tabs: 'bag' (G17+G18) | 'map' (G19) | 'ledger' (G20)
  const savedSub = initialTab || (getState().scene === 'bag-map-ledger' ? getState().subTab : null);
  let tab = ['bag', 'map', 'ledger'].includes(savedSub) ? savedSub : 'bag';
  let selectedSlot = null; // null | 'safe' | number (0..capacity-1)
  let dragFrom = null;
  let dragPointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragMoved = false;
  let dragGhost = null;
  let shrinkBlockedItems = null;
  let selectedMapNode = 'westBridge';

  // Fix #02: Clean persistent drag cleanup (NEVER uses { once: true } so 2nd drag after cancel ALWAYS works!)
  function cleanupDragListeners() {
    if (dragGhost) {
      dragGhost.remove();
      dragGhost = null;
    }
    dragFrom = null;
    dragPointerId = null;
    dragMoved = false;
    window.removeEventListener('pointermove', onWindowPointerMove);
    window.removeEventListener('pointerup', onWindowPointerUp);
    window.removeEventListener('pointercancel', onWindowPointerCancel);
    window.removeEventListener('blur', onWindowPointerCancel);
  }

  function onWindowPointerMove(e) {
    if (dragFrom === null || e.pointerId !== dragPointerId) return;
    if (!dragMoved && Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 10) {
      dragMoved = true;
      const bd = getState().bagDemo;
      const it = dragFrom === 'safe' ? bd.safeSlot : bd.slots[dragFrom];
      dragGhost = document.createElement('div');
      dragGhost.className = 'drag-ghost';
      dragGhost.textContent = it ? it.name : '';
      document.body.appendChild(dragGhost);
    }
    if (dragGhost) {
      dragGhost.style.left = `${e.clientX}px`;
      dragGhost.style.top = `${e.clientY}px`;
    }
  }

  function onWindowPointerUp(e) {
    if (dragFrom === null || e.pointerId !== dragPointerId) return;
    const from = dragFrom;
    const wasMoved = dragMoved;
    cleanupDragListeners();
    if (!wasMoved) return;
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot]');
    const v = target?.getAttribute('data-slot');
    const to = v === 'safe' ? 'safe' : (v !== null && v !== undefined && v !== '' ? Number(v) : null);
    if (to !== null && to !== from) {
      transferSlot(from, to);
    }
  }

  function onWindowPointerCancel() {
    cleanupDragListeners();
  }

  // Fix #01: Check slots >= nextCap before shrinking — NEVER silently discard overflow items!
  function resizeBag(nextCap, autoRelocate = false) {
    const curBd = getState().bagDemo;
    if (nextCap < curBd.slots.length) {
      const occupiedOverflow = [];
      for (let i = nextCap; i < curBd.slots.length; i++) {
        if (curBd.slots[i]) occupiedOverflow.push({ idx: i, item: curBd.slots[i] });
      }
      if (occupiedOverflow.length > 0 && !autoRelocate) {
        shrinkBlockedItems = occupiedOverflow.map((x) => x.item.name);
        sfx.warn();
        showToast?.(`第 ${nextCap + 1}–${curBd.capacity} 格仍有「${shrinkBlockedItems.join('、')}」，已阻止缩容防止丢物！可点击转存后缩容`);
        render();
        return;
      }
    }

    shrinkBlockedItems = null;
    updateState((st) => {
      const old = st.bagDemo;
      if (!Array.isArray(old.overflowVault)) old.overflowVault = [];
      const nextSlots = new Array(nextCap).fill(null);
      for (let i = 0; i < Math.min(old.slots.length, nextCap); i++) {
        nextSlots[i] = old.slots[i];
      }
      // Explicitly move any overflow items into free front slots or persistent overflowVault (ZERO loss!)
      if (nextCap < old.slots.length) {
        for (let i = nextCap; i < old.slots.length; i++) {
          const ov = old.slots[i];
          if (!ov) continue;
          const freeFront = nextSlots.findIndex((x) => !x);
          if (freeFront >= 0) nextSlots[freeFront] = ov;
          else old.overflowVault.push(ov);
        }
      }
      // Automatically restore vaulted items when expanding back!
      while (old.overflowVault.length > 0) {
        const emptyIdx = nextSlots.findIndex((x) => !x);
        if (emptyIdx < 0) break;
        nextSlots[emptyIdx] = old.overflowVault.shift();
      }
      if (nextCap >= 12 && !nextSlots[11]) {
        const has12 = nextSlots.some((x) => x?.uid === 'rel-mithril-12')
          || old.safeSlot?.uid === 'rel-mithril-12'
          || old.overflowVault.some((x) => x?.uid === 'rel-mithril-12');
        if (!has12) {
          nextSlots[11] = { uid: 'rel-mithril-12', kind: 'mat', name: '秘银原矿(第12格)', count: 1, maxStack: 5, icon: 'mithril', rarity: 2 };
        }
      }
      old.capacity = nextCap;
      old.slots = nextSlots;
      const maxPage = Math.max(0, Math.ceil(nextCap / PAGE_SIZE) - 1);
      old.page = Math.min(old.page, maxPage);
    });
    selectedSlot = null;
    render();
  }

  // Fix #08: Resetting the 8-slot demo preset reverses any bag-sold gold cleanly so ledger & balance stay 100% consistent!
  function setupFullBagBoundaryPreset() {
    shrinkBlockedItems = null;
    updateState((st) => {
      const prevSoldGold = (st.bagDemo?.soldHistory || []).reduce((acc, h) => acc + (h.gold || 0), 0);
      st.demoGold = Math.max(0, st.demoGold - prevSoldGold);
      const fresh = makeInitialBagDemo(8);
      fresh.lastPickupLog = '已布置满包边界：8 格全满且第 1 格为精钢 4/5，地上掉落精钢 ×3！（如之前售出旧剑，重置已同步冲回余额）';
      st.bagDemo = fresh;
    });
    selectedSlot = null;
    render();
    showToast?.('已布置 8 格满包边界（并同步重置试玩旧剑售出账款）');
  }

  /**
   * Moves/swaps an item between any regular slot index and 'safe' or another slot.
   * Strict conservation: never drops or duplicates items!
   */
  function transferSlot(from, to) {
    if (from === null || to === null || from === to) return false;
    let movedMsg = '';
    updateState((st) => {
      const bd = st.bagDemo;
      const getVal = (k) => (k === 'safe' ? bd.safeSlot : bd.slots[k]);
      const setVal = (k, v) => {
        if (k === 'safe') bd.safeSlot = v;
        else bd.slots[k] = v;
      };
      const a = getVal(from);
      const b = getVal(to);
      if (!a) return;
      setVal(to, a);
      setVal(from, b || null);
      movedMsg = to === 'safe'
        ? `已将「${a.name}」移入贴身安全格${b ? `（与「${b.name}」互换）` : ''}`
        : `已将「${a.name}」移至第 ${to + 1} 格`;
    });
    if (movedMsg) {
      sfx.select();
      showToast?.(movedMsg);
      selectedSlot = null;
      render();
      return true;
    }
    return false;
  }

  /**
   * Partial pickup fixing Codex's exact bug (G18):
   * Stacks into existing partial stacks first, then into empty slots, leaving exact remainder on ground!
   */
  function pickupGroundDrop(dropUid) {
    let msg = '';
    updateState((st) => {
      const bd = st.bagDemo;
      const idx = bd.groundDrops.findIndex((d) => d.uid === dropUid);
      if (idx < 0) return;
      const drop = bd.groundDrops[idx];
      let remaining = drop.count;
      let added = 0;

      // 1) Top up existing matching stacks
      for (let i = 0; i < bd.slots.length && remaining > 0; i++) {
        const sl = bd.slots[i];
        if (sl && sl.kind === drop.kind && sl.name === drop.name && sl.count < sl.maxStack) {
          const room = sl.maxStack - sl.count;
          const take = Math.min(room, remaining);
          sl.count += take;
          remaining -= take;
          added += take;
        }
      }

      // 2) Fill empty slots
      for (let i = 0; i < bd.slots.length && remaining > 0; i++) {
        if (!bd.slots[i]) {
          const take = Math.min(drop.maxStack, remaining);
          bd.slots[i] = {
            uid: `${drop.uid}-in-${i}-${Date.now().toString().slice(-3)}`,
            kind: drop.kind,
            name: drop.name,
            count: take,
            maxStack: drop.maxStack,
            icon: drop.icon,
            rarity: drop.rarity,
          };
          remaining -= take;
          added += take;
        }
      }

      if (remaining <= 0) {
        bd.groundDrops.splice(idx, 1);
        msg = `全部装入：${drop.name} +${added}（地上已清空）`;
      } else {
        drop.count = remaining;
        msg = added > 0
          ? `满包部分拾取：装入 ${added}，地上余 ${remaining}（未吞余数，腾出空位可再捡）`
          : `行囊已满！装入 0，地上仍余 ${remaining}（请先丢弃一格或扩容）`;
      }
      bd.lastPickupLog = msg;
    });
    sfx.coin();
    render();
    showToast?.(msg);
  }

  /**
   * Equip swap with strict single-ownership (G18):
   * Swaps bag weapon <-> equippedWeapon, NEVER leaves a duplicate copy in warehouse!
   */
  function swapEquipFromBag(slotIdx) {
    let msg = '';
    updateState((st) => {
      const bd = st.bagDemo;
      const item = bd.slots[slotIdx];
      if (!item || item.kind !== 'weapon') return;
      const prevEq = bd.equippedWeapon;
      bd.equippedWeapon = item;
      bd.slots[slotIdx] = prevEq || null;
      // Guarantee single ownership across warehouse & bag
      bd.warehouse = (bd.warehouse || []).filter((w) => w.uid !== item.uid && (!prevEq || w.uid !== prevEq.uid));
      msg = prevEq
        ? `已换装「${item.name}」，旧件「${prevEq.name} (${prevEq.uidTag})」仅存在于行囊第 ${slotIdx + 1} 格（无重复归属）`
        : `已穿戴「${item.name}」`;
    });
    if (msg) {
      sfx.select();
      selectedSlot = null;
      render();
      showToast?.(msg);
    }
  }

  /**
   * Sell a weapon from bag or warehouse: removes it permanently & appends ONE read-only sold record!
   */
  function sellWeaponFromSlot(slotIdx) {
    let msg = '';
    updateState((st) => {
      const bd = st.bagDemo;
      const item = bd.slots[slotIdx];
      if (!item || item.kind !== 'weapon') return;
      // Strict single-owner removal from bag & warehouse
      bd.slots[slotIdx] = null;
      bd.warehouse = (bd.warehouse || []).filter((w) => w.uid !== item.uid);
      if (!bd.soldHistory.some((h) => h.uid === item.uid)) {
        const price = item.grade >= 1 ? 72 : 36;
        bd.soldHistory.unshift({
          uid: item.uid,
          uidTag: item.uidTag || item.uid,
          name: item.name,
          gold: price,
          note: '已售出 · 只读归档（同步记入账本，回城入库绝不再现）',
        });
        st.demoGold += price;
        msg = `已售出「${item.name} (${item.uidTag})」获 ${price} 金，已同步记入账本！`;
      }
    });
    if (msg) {
      sfx.coin();
      selectedSlot = null;
      render();
      showToast?.(msg);
    }
  }

  /**
   * Simulate return-to-town deposit: deposits regular bag items into warehouse,
   * proving sold sword NEVER resurrects & safe slot stays untouched!
   */
  function simulateDepositToWarehouse() {
    updateState((st) => {
      const bd = st.bagDemo;
      const soldUids = new Set(bd.soldHistory.map((h) => h.uid));
      for (let i = 0; i < bd.slots.length; i++) {
        const sl = bd.slots[i];
        if (!sl) continue;
        if (soldUids.has(sl.uid)) {
          // Guard: already sold item can never enter warehouse
          bd.slots[i] = null;
          continue;
        }
        if (sl.kind === 'weapon' && !bd.warehouse.some((w) => w.uid === sl.uid)) {
          bd.warehouse.push(sl);
          bd.slots[i] = null;
        }
      }
      bd.lastPickupLog = '已模拟回城入库：已售旧剑未复活，仅保留 1 条只读售出记录；安全格保持不变。';
    });
    sfx.stamp();
    render();
    showToast?.('模拟入库完成：旧剑零复活、安全格完好');
  }

  function discardSlot(slotIdx) {
    let nm = '';
    updateState((st) => {
      const sl = st.bagDemo.slots[slotIdx];
      if (!sl) return;
      nm = sl.name;
      st.bagDemo.slots[slotIdx] = null;
    });
    if (nm) {
      sfx.tap();
      selectedSlot = null;
      render();
      showToast?.(`已丢弃「${nm}」，腾出 1 个行囊空位`);
    }
  }

  function render() {
    const s = getState();
    container.innerHTML = `
      <div class="scene-pad">
        <div class="subtabs" role="tablist" aria-label="行囊、地图与账本">
          <button type="button" class="subtab ${tab === 'bag' ? 'on' : ''}" data-bmt="bag">单手行囊 (G17–18)</button>
          <button type="button" class="subtab ${tab === 'map' ? 'on' : ''}" data-bmt="map">北境羊皮图 (G19)</button>
          <button type="button" class="subtab ${tab === 'ledger' ? 'on' : ''}" data-bmt="ledger">掌柜账本 (G20)</button>
        </div>

        ${tab === 'bag' ? renderBagHTML(s) : ''}
        ${tab === 'map' ? renderMapHTML(s) : ''}
        ${tab === 'ledger' ? renderLedgerHTML(s) : ''}
      </div>
    `;

    container.querySelectorAll('[data-bmt]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.tap();
        tab = b.getAttribute('data-bmt');
        selectedSlot = null;
        updateState((st) => { st.subTab = tab; });
        render();
      });
    });

    if (tab === 'bag') wireBagEvents();
    if (tab === 'map') wireMapEvents();
    if (tab === 'ledger') wireLedgerEvents();
  }

  // ==================== G17 + G18: Backpack ====================
  function renderBagHTML(s) {
    const bd = s.bagDemo;
    const totalPages = Math.max(1, Math.ceil(bd.capacity / PAGE_SIZE));
    const page = Math.min(bd.page, totalPages - 1);
    const startIdx = page * PAGE_SIZE;
    const endIdx = Math.min(bd.capacity, startIdx + PAGE_SIZE);
    const selItem = selectedSlot === 'safe'
      ? bd.safeSlot
      : (typeof selectedSlot === 'number' ? bd.slots[selectedSlot] : null);

    // Count occurrences of #SW-01 across equipped + bag + warehouse + soldHistory (G18 invariant)
    const oldSwordInStock = [
      bd.equippedWeapon,
      ...bd.slots,
      ...(bd.warehouse || []),
    ].filter((x) => x && x.uid === 'sw-01').length;
    const oldSwordInSold = bd.soldHistory.filter((x) => x.uid === 'sw-01').length;

    return `
      <!-- G17: Capacity Switcher + Paging -->
      <section class="parchment preview-card" aria-label="单手分页背包容量控制">
        <div class="slip-head-row" style="margin-bottom:7px">
          <strong class="serif" style="font-size:15px">G17 · 单手分页行囊（每页 8 格无滚动冲突）</strong>
        </div>
        <div class="cap-row">
          ${[8, 12, 16, 20].map((c) => `
            <button type="button" class="btn btn-sm ${bd.capacity === c ? 'btn-teal' : 'btn-wood'}" data-bag-cap="${c}">
              ${c} 格
            </button>
          `).join('')}
        </div>

        <div class="bag-pager" style="margin-top:7px">
          <span style="font-size:12px;color:#5a381f;font-weight:700">当前第 ${page + 1}/${totalPages} 页（显示第 ${startIdx + 1}–${endIdx} 格）</span>
          <div style="display:flex;gap:4px">
            ${Array.from({ length: totalPages }, (_, pi) => `
              <button type="button" class="pg-chip ${pi === page ? 'on' : ''}" data-bag-page="${pi}">第 ${pi + 1} 页</button>
            `).join('')}
          </div>
        </div>

        ${shrinkBlockedItems ? `
          <div id="bag-shrink-blocked" style="margin-top:7px;padding:7px 9px;border-radius:7px;background:#fde9e4;border:1.5px solid #b53224;font-size:11.5px;color:#6e1a12">
            ⚠️ <b>已阻止缩容（防丢物）</b>：后排格仍有「<b>${shrinkBlockedItems.join('、')}</b>」，直接切 8 格会导致丢物！
            <button type="button" class="btn btn-gold btn-sm" style="width:100%;margin-top:5px" id="btn-shrink-relocate">明确转存至暂存箱后再缩至 8 格</button>
          </div>
        ` : ''}
        ${(bd.overflowVault || []).length > 0 ? `
          <div style="margin-top:6px;padding:5px 8px;border-radius:6px;background:#fff4d4;border:1px solid #c2882f;font-size:11px;color:#5a371e">
            📦 暂存箱妥善保存了 ${bd.overflowVault.length} 件转存物（扩回 12 格自动归位）：${bd.overflowVault.map((x) => x.name).join('、')}
          </div>
        ` : ''}

        <!-- 8-slot thumb grid -->
        <div class="bag-grid" id="bag-grid" data-cap="${bd.capacity}" data-page="${page}">
          ${Array.from({ length: endIdx - startIdx }, (_, offset) => {
            const idx = startIdx + offset;
            const item = bd.slots[idx];
            const isSel = selectedSlot === idx;
            return `
              <button type="button" class="bag-cell ${item ? 'filled' : 'empty'} ${isSel ? 'sel' : ''}" data-slot="${idx}">
                <span class="bc-num">${idx + 1}</span>
                ${item ? `
                  <span class="bc-ico">${renderBagIcon(item)}</span>
                  <span class="bc-name">${item.name}</span>
                  <span class="bc-cnt">${item.maxStack > 1 ? `${item.count}/${item.maxStack}` : (item.uidTag || '1')}</span>
                ` : `<span class="bc-empty">空位</span>`}
              </button>
            `;
          }).join('')}
        </div>

        <!-- Pinned Safe Slot (visible on every page!) -->
        <div class="safe-row">
          <button type="button" class="safe-slot ${selectedSlot === 'safe' ? 'sel' : ''}" id="btn-safe-slot" data-slot="safe">
            <span class="safe-lock">🔒 贴身安全格（倒下 100% 不掉）</span>
            <strong id="safe-slot-name">${bd.safeSlot ? `${bd.safeSlot.name}${bd.safeSlot.maxStack > 1 ? ` (${bd.safeSlot.count}/${bd.safeSlot.maxStack})` : ''}` : '空安全格 · 点选或拖入移入'}</strong>
          </button>
        </div>

        <!-- Single-hand contextual action bar for selected slot -->
        <div class="bag-actions" id="bag-actions">
          ${selItem ? `
            <small>已选中：<b>${selItem.name}</b>（${selectedSlot === 'safe' ? '安全格' : `第 ${selectedSlot + 1} 格`}）</small>
            <div class="action-row" style="margin-top:5px">
              ${selectedSlot !== 'safe'
                ? `<button type="button" class="btn btn-teal btn-sm" style="flex:1" id="btn-move-to-safe">🔒 移入安全格</button>`
                : `<button type="button" class="btn btn-wood btn-sm" style="flex:1" id="btn-move-to-bag">移回当前页空位</button>`}
              ${typeof selectedSlot === 'number' && selItem.kind === 'weapon'
                ? `<button type="button" class="btn btn-gold btn-sm" id="btn-equip-slot">换装</button>
                   <button type="button" class="btn btn-crimson btn-sm" id="btn-sell-slot">售出</button>`
                : (typeof selectedSlot === 'number'
                  ? `<button type="button" class="btn btn-wood btn-sm" id="btn-discard-slot">丢弃腾位</button>`
                  : '')}
            </div>
          ` : `<small>单手操作：轻点任一格选中后可一键移入安全格/换装/售出，也支持拖动（拖到外部取消不丢物）。</small>`}
        </div>
      </section>

      <!-- G18: Full-bag partial pickup + Equip Swap & Sold Single-Owner Boundary Demo -->
      <section class="parchment preview-card" aria-label="满包拾取与单一归属边界演示">
        <div class="slip-head-row" style="margin-bottom:6px">
          <strong class="serif" style="font-size:14.5px">G18 · 满包部分拾取 & 旧剑单一归属</strong>
          <button type="button" class="slip-flip-btn" id="btn-preset-full8">重置 8 格满包边界</button>
        </div>

        <div class="ground-box" data-ground-count="${bd.groundDrops.reduce((a, d) => a + d.count, 0)}">
          <div style="font-size:12px;font-weight:700;color:#4a2b17;margin-bottom:5px">
            地面掉落物：${bd.groundDrops.length === 0 ? '已全部拾完' : bd.groundDrops.map((d) => `${d.name} ×${d.count}`).join('、')}
          </div>
          <div class="action-row" style="margin-top:0">
            ${bd.groundDrops.map((d) => `
              <button type="button" class="btn btn-gold btn-sm" style="flex:1" data-pick-drop="${d.uid}">
                拾取地上 ${d.name} (×${d.count})
              </button>
            `).join('') || `<button type="button" class="btn btn-wood btn-sm" style="flex:1" id="btn-spawn-steel3">再掉 3 份精钢测试</button>`}
          </div>
          <p class="pickup-log" id="pickup-log">${bd.lastPickupLog}</p>
        </div>

        <div class="equip-box" style="margin-top:8px">
          <div class="eq-row">
            <span>当前穿戴：<b>${bd.equippedWeapon ? `${bd.equippedWeapon.name} (${bd.equippedWeapon.uidTag})` : '空手'}</b></span>
            <span class="req-tag" data-sw01-total="${oldSwordInStock + oldSwordInSold}">
              旧剑 #SW-01 存在数：库存 ${oldSwordInStock} / 售出档 ${oldSwordInSold}
            </span>
          </div>
          <div class="action-row" style="margin-top:6px">
            <button type="button" class="btn btn-wood btn-sm" style="flex:1" id="btn-sim-deposit">模拟回城入库（验旧剑不复活）</button>
          </div>
          ${bd.soldHistory.length > 0 ? `
            <div class="sold-list" style="margin-top:6px">
              ${bd.soldHistory.map((h) => `<div class="sold-row">🧾 ${h.name} (${h.uidTag}) · +${h.gold} 金 · ${h.note}</div>`).join('')}
            </div>
          ` : ''}
        </div>

        <div class="demo-disclaimer" style="margin-top:8px;margin-bottom:0">
          <b>对正式界面的建议（G17–G18）</b>：① 12~20 格改用每页 8 格分页签，消除触屏拖拽与内层滚动条冲突；② <code>putInBag</code> 返回剩余数 <code>left</code> 保留地面余量；③ 装备换下进包立即从仓库移除，售出仅留只读历史。
        </div>
      </section>
    `;
  }

  function wireBagEvents() {
    container.querySelectorAll('[data-bag-cap]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.select();
        resizeBag(Number(b.getAttribute('data-bag-cap')));
      });
    });

    container.querySelector('#btn-shrink-relocate')?.addEventListener('click', () => {
      sfx.select();
      resizeBag(8, true);
      showToast?.('已安全转存后排物品并缩至 8 格（零丢物）');
    });

    container.querySelectorAll('[data-bag-page]').forEach((b) => {
      b.addEventListener('click', () => {
        cleanupDragListeners();
        sfx.tap();
        updateState((st) => { st.bagDemo.page = Number(b.getAttribute('data-bag-page')); });
        selectedSlot = null;
        render();
      });
    });

    // Tap selection + Safe persistent pointer drag-and-drop (Fix #02: clean teardown every drag!)
    function parseSlotKey(el) {
      const v = el?.getAttribute('data-slot');
      if (v === 'safe') return 'safe';
      if (v !== null && v !== undefined && v !== '') return Number(v);
      return null;
    }

    container.querySelectorAll('[data-slot]').forEach((cell) => {
      const key = parseSlotKey(cell);

      cell.addEventListener('pointerdown', (e) => {
        const bd = getState().bagDemo;
        const hasItem = key === 'safe' ? !!bd.safeSlot : !!bd.slots[key];
        if (!hasItem) return;
        cleanupDragListeners();
        dragFrom = key;
        dragPointerId = e.pointerId;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragMoved = false;
        window.addEventListener('pointermove', onWindowPointerMove);
        window.addEventListener('pointerup', onWindowPointerUp);
        window.addEventListener('pointercancel', onWindowPointerCancel);
        window.addEventListener('blur', onWindowPointerCancel);
      });

      cell.addEventListener('click', () => {
        if (dragMoved) return;
        if (selectedSlot !== null && selectedSlot !== key) {
          const bd = getState().bagDemo;
          const srcItem = selectedSlot === 'safe' ? bd.safeSlot : bd.slots[selectedSlot];
          if (srcItem && key === 'safe') {
            transferSlot(selectedSlot, 'safe');
            return;
          }
        }
        sfx.tap();
        selectedSlot = selectedSlot === key ? null : key;
        render();
      });
    });

    container.querySelector('#btn-move-to-safe')?.addEventListener('click', () => {
      if (typeof selectedSlot === 'number') transferSlot(selectedSlot, 'safe');
    });
    container.querySelector('#btn-move-to-bag')?.addEventListener('click', () => {
      const bd = getState().bagDemo;
      const emptyIdx = bd.slots.findIndex((x) => !x);
      if (emptyIdx >= 0) transferSlot('safe', emptyIdx);
      else showToast?.('当前普通格已满，请先腾出空位');
    });
    container.querySelector('#btn-equip-slot')?.addEventListener('click', () => {
      if (typeof selectedSlot === 'number') swapEquipFromBag(selectedSlot);
    });
    container.querySelector('#btn-sell-slot')?.addEventListener('click', () => {
      if (typeof selectedSlot === 'number') sellWeaponFromSlot(selectedSlot);
    });
    container.querySelector('#btn-discard-slot')?.addEventListener('click', () => {
      if (typeof selectedSlot === 'number') discardSlot(selectedSlot);
    });

    container.querySelector('#btn-preset-full8')?.addEventListener('click', setupFullBagBoundaryPreset);
    container.querySelectorAll('[data-pick-drop]').forEach((b) => {
      b.addEventListener('click', () => pickupGroundDrop(b.getAttribute('data-pick-drop')));
    });
    container.querySelector('#btn-spawn-steel3')?.addEventListener('click', () => {
      updateState((st) => {
        st.bagDemo.groundDrops.push({ uid: `drop-steel-${Date.now().toString().slice(-3)}`, kind: 'mat', name: '精钢', count: 3, maxStack: 5, icon: 'steel', rarity: 1 });
      });
      render();
    });
    container.querySelector('#btn-sim-deposit')?.addEventListener('click', simulateDepositToWarehouse);
  }

  // ==================== G19: Clickable Parchment Map ====================
  function renderMapHTML(s) {
    const visited = new Set(s.mapDemo.visited || ['capital']);
    if (s.village.miraSigned) {
      visited.add('northGate');
      visited.add('windmill');
    }
    const bridgeOpen = !!(s.bridge.cleared || s.mapDemo.bridgeOpen);
    if (bridgeOpen) {
      visited.add('westBridge');
      visited.add('riverInn');
    }

    const activeNode = MAP_NODES.find((n) => n.id === selectedMapNode) || MAP_NODES[3];
    const isVisited = visited.has(activeNode.id);

    let detailHTML = '';
    if (activeNode.id === 'westBridge') {
      const rec = s.deliveryRecord;
      // Fix #03: Credit the ACTUAL escort (`s.bridge.clearedBy`) even if Lea previously bought a sword!
      const clearedByBran = s.bridge.clearedBy === 'bran' || (!s.bridge.clearedBy && !rec);
      const cw = s.bridge.clearedWeapon;
      detailHTML = bridgeOpen
        ? `<p data-map-escort="${clearedByBran ? 'bran' : 'lea'}"><b>通车恢复原因：</b>${clearedByBran
            ? `布兰手持「${cw ? `${cw.label}（${cw.makerMark}）` : '重剑'}」护送麦车割断绳索，西桥恢复通车！`
            : `莉雅手持你交付的「${rec.label}（${rec.makerMark}）」斩断缠轴粗绳，第一车麦顺利过桥！`}</p>
           <p>地图已添实线车辙，现在可坐商队马车顺路返回铁匠铺。</p>
           <div class="action-row" style="margin-top:7px">
             <button type="button" class="btn btn-gold btn-sm" style="flex:1" id="btn-map-ride-home">🐎 乘坐西桥马车回店（看账本）→</button>
             <button type="button" class="btn btn-wood btn-sm" id="btn-map-go-bridge">重返西桥</button>
           </div>`
        : `<p><b>当前状态：</b>西桥麦车受阻（地图仅绘淡线）。完成西桥护车后此处将盖蜡印、画实线车辙并开通返城马车。</p>
           <div class="action-row" style="margin-top:7px">
             <button type="button" class="btn btn-teal btn-sm" style="flex:1" id="btn-map-go-bridge">前往西桥护车 →</button>
             <button type="button" class="btn btn-wood btn-sm" id="btn-map-sim-open">模拟西桥通车看车辙</button>
           </div>`;
    } else if (activeNode.id === 'mineCamp') {
      detailHTML = `<p><b>下一条矿营线索：</b>罗兰账簿圈出的「空车北上」指向东木桥后的青石矿脉。机修长贝克正等待修理停转绞盘，通矿后可批订精钢与秘银。</p>`;
    } else if (activeNode.id === 'windmill') {
      detailHTML = `<p>${visited.has('windmill') ? '✅ 已到访并盖蜡印：米拉已签收面粉，风车复转，快驿连通。' : '尚未到访（淡线标注）。出北门穿过麦田即可抵达。'}</p>`;
    } else {
      detailHTML = `<p>${activeNode.sub}。状态：${isVisited ? '已到访（已盖蜡印）' : '传闻地点（淡线标注）'}。</p>`;
    }

    return `
      <section class="parchment map-card" aria-label="北境羊皮古地图">
        <div class="slip-head-row" style="margin-bottom:6px">
          <strong class="serif" style="font-size:15px">G19 · 北境羊皮地图（可点击地标）</strong>
          <small style="color:#6d4728">${bridgeOpen ? '西桥已通车·实线车辙' : '西桥未通·淡线'}</small>
        </div>

        <div class="map-canvas-wrap" data-bridge-open="${bridgeOpen ? 'true' : 'false'}">
          ${renderParchmentMapSVG(visited, bridgeOpen, selectedMapNode)}
        </div>

        <div class="map-legend">
          <span>- - 未到访淡线</span>
          <span>🔴 到访蜡印</span>
          <span>══ 通车实线车辙</span>
        </div>

        <div class="map-detail" id="map-detail" data-node="${activeNode.id}">
          <div class="md-head">
            <strong>${activeNode.name}</strong>
            <span class="req-tag ${isVisited ? 'pref' : ''}">${isVisited ? '已盖蜡印' : '未到访'}</span>
          </div>
          ${detailHTML}
        </div>
      </section>
    `;
  }

  function wireMapEvents() {
    container.querySelectorAll('[data-map-node]').forEach((el) => {
      el.addEventListener('click', () => {
        sfx.select();
        selectedMapNode = el.getAttribute('data-map-node');
        if (selectedMapNode === 'mineCamp') {
          updateState((st) => { st.mapDemo.mineClueFound = true; });
        }
        render();
      });
    });

    container.querySelector('#btn-map-ride-home')?.addEventListener('click', () => {
      sfx.bell();
      tab = 'ledger';
      render();
      showToast?.('已搭乘西桥马车安稳回到铁匠铺！');
    });
    container.querySelector('#btn-map-go-bridge')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('west-bridge');
    });
    container.querySelector('#btn-map-sim-open')?.addEventListener('click', () => {
      sfx.stamp();
      updateState((st) => {
        st.mapDemo.bridgeOpen = true;
        if (!st.mapDemo.visited.includes('westBridge')) st.mapDemo.visited.push('westBridge');
      });
      render();
      showToast?.('已模拟西桥通车：地图已添蜡印与双实线车辙');
    });
  }

  // ==================== G20: Shopkeeper Ledger & Lea Return Visit ====================
  function renderLedgerHTML(s) {
    const rec = s.deliveryRecord;
    const branRec = s.branRepairRecord;
    const bridgeOpen = !!(s.bridge.cleared || s.mapDemo.bridgeOpen);
    const gm = rec ? (GRADE_META[rec.grade] || GRADE_META[0]) : null;
    const hTxt = rec ? (HANDLE_LABELS[rec.handle] || rec.handle) : '-';

    // Clearly separate ACTUAL PAID vs RESTOCK VALUATION (G20)
    const steelPriceBefore = 22;
    const steelPriceAfter = 18;
    const ironPrice = 6;
    const activeSteelPrice = bridgeOpen ? steelPriceAfter : steelPriceBefore;
    const restockEst2s8i = 2 * activeSteelPrice + 8 * ironPrice; // 92 -> 84 after bridge opens!
    const restockEst6s4i = 6 * activeSteelPrice + 4 * ironPrice; // 156 -> 132

    // Fix #08: Include bag surplus weapon sales in unified actualIncome so balance & ledger ALWAYS match!
    const bagSoldIncome = (s.bagDemo?.soldHistory || []).reduce((acc, h) => acc + (h.gold || 0), 0);
    const actualIncome = (rec ? rec.paidGold : 0) + (branRec ? branRec.fee : 0) + (s.village.miraSigned ? 65 : 0) + bagSoldIncome;

    return `
      <section class="parchment preview-card" aria-label="掌柜账本与收据追踪">
        <div class="slip-head-row" style="margin-bottom:7px">
          <strong class="serif" style="font-size:15.5px">G20 · 掌柜账本（严格区分实付 vs 估值）</strong>
          <span class="req-tag stock">试玩数据</span>
        </div>

        <!-- Traceable Receipt -> Customer -> Original Sword -->
        <div class="ledger-block">
          <h4>① 白羽定制收据追踪（收据 → 顾客 → 原剑）</h4>
          ${rec ? `
            <dl class="kv-list" style="margin:4px 0 6px">
              <dt>收据号 / 样例</dt><dd>${rec.receiptNo}（${rec.caseId}）</dd>
              <dt>追踪顾客</dt><dd>${rec.squad} · ${rec.buyer}</dd>
              <dt>原剑外观与炉印</dt><dd>${gm.tier}·${gm.name} / ${hTxt} / ${rec.makerMark}</dd>
              <dt>实收基础货款</dt><dd class="gold-num">+${rec.baseGold} 金（实付）</dd>
              <dt>实收偏好小费</dt><dd class="gold-num">${rec.tipGold > 0 ? `+${rec.tipGold} 金（皮缠柄实付）` : '0 金（木柄无小费）'}</dd>
            </dl>
            <div class="ledger-sword-trace">
              <div style="height:64px;flex:1">${renderFeatherSwordSVG({ grade: rec.grade, handle: rec.handle || 'wood', weight: rec.weight || 12, orientation: 'horizontal', glow: false, scaleMode: 'hand', makerMark: true })}</div>
              <button type="button" class="btn btn-teal btn-sm" id="btn-trace-to-visit">查看西桥回访</button>
            </div>
          ` : `
            <p style="font-size:12px;color:#6d4728">尚未成交白羽定制单（交付记录为空）。去白羽小票交剑后，此处自动可从收据追到顾客与原剑。</p>
            <button type="button" class="btn btn-gold btn-sm" style="margin-top:6px" id="btn-led-go-slip">去白羽小票成交一单</button>
          `}
        </div>

        <!-- Strict Separation: Actual Cash Flow vs Restock Valuation -->
        <div class="ledger-block" style="margin-top:8px">
          <h4>② 实付现金流 vs 补料参考估值（不混算）</h4>
          <dl class="kv-list" style="margin:4px 0 4px">
            <dt>本轮累计实收现金</dt><dd class="gold-num">${actualIncome} 金（实付）</dd>
            <dt>其中：白羽单货款+小费</dt><dd>${rec ? `${rec.baseGold} + ${rec.tipGold} = ${rec.paidGold} 金` : '0 金'}</dd>
            <dt>其中：布兰修剑 / 米拉签收</dt><dd>${branRec ? branRec.fee : 0} 金 / ${s.village.miraSigned ? 65 : 0} 金</dd>
            <dt>其中：行囊旧剑售出</dt><dd data-ledger-bag-sold="${bagSoldIncome}">${bagSoldIncome} 金（实付）</dd>
            <dt>2钢8铁补料估值（参考）</dt><dd>${restockEst2s8i} 金（非实付·${bridgeOpen ? '通车价 18×2+6×8' : '断路价 22×2+6×8'}）</dd>
            <dt>6钢4铁补料估值（参考）</dt><dd>${restockEst6s4i} 金（非实付·超重不宜交白羽）</dd>
            <dt>参考毛利估算</dt><dd>${rec ? `${rec.paidGold - restockEst2s8i} 金（实收减补料估值）` : '成交后自动对照'}</dd>
          </dl>
        </div>

        <!-- Supply price shift after West Bridge opens + Lea return visit log -->
        <div class="ledger-block" style="margin-top:8px">
          <h4>③ 通车进货变化 & 莉雅回访记录</h4>
          <p style="font-size:12px;color:#4f2e19;line-height:1.5">
            <b>商路进货变化：</b>${bridgeOpen
              ? '✅ 西桥马车通车！精钢批购参考价由 <s>22 金</s> 降至 <b>18 金/份</b>（2钢8铁补料估值降 8 金），商队可直接把铁锭捎回城。'
              : '⏳ 西桥尚未通车，精钢维持紧缺参考价 <b>22 金/份</b>。通车后此处将更新进货降价对比。'}
          </p>
          <p style="font-size:12px;color:#4f2e19;line-height:1.5;margin-top:5px" data-ledger-escort="${s.bridge.clearedBy || (rec ? 'lea' : 'bran')}">
            <b>护桥与回访记录：</b>${s.bridge.clearedBy === 'bran'
              ? `🚚 本次西桥由 <b>布兰</b> 手持「${s.bridge.clearedWeapon?.label || '重剑'}」护车通桥${rec ? '（尽管莉雅另买了一把剑，但本次并非莉雅护送，不触发莉雅回店维修）' : ''}。`
              : rec
                ? (s.bridge.guardRepaired
                  ? `✅ 莉雅已携原剑（${rec.makerMark}）回店修好被绳套磨松的护手，并约定下趟护商再来订货。`
                  : (bridgeOpen && s.bridge.clearedBy === 'lea' ? '📍 莉雅已用这把剑守住西桥，正准备带剑回店修护手。' : '🐎 莉雅已领剑出发前往西桥，等待西桥验剑。'))
                : '尚未建立莉雅回访档案（未交剑时由布兰护车）。'}
          </p>
        </div>
      </section>
    `;
  }

  function wireLedgerEvents() {
    container.querySelector('#btn-trace-to-visit')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('west-bridge');
    });
    container.querySelector('#btn-led-go-slip')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('feather-order');
    });
  }

  render();
  return {
    setTab(nextTab) { tab = nextTab; render(); },
    getBagState: () => getState().bagDemo,
  };
}

function renderBagIcon(item) {
  if (item.kind === 'weapon') {
    return renderFeatherSwordSVG({ grade: item.grade || 0, handle: item.handle || 'wood', orientation: 'vertical', glow: false, scaleMode: 'icon', makerMark: false });
  }
  const colors = {
    steel: '#8fa9be',
    iron: '#76726e',
    mithril: '#56e2d6',
    fang: '#f0e4c8',
    gel: '#68cf7e',
    spice: '#e55c3c',
    hide: '#b87644',
    buckle: '#eab142',
  };
  const col = colors[item.icon] || '#c7a46c';
  return `<svg viewBox="0 0 36 36"><polygon points="18,4 31,13 27,30 9,30 5,13" fill="${col}" stroke="#2b1912" stroke-width="2.4"/><polygon points="18,7 26,13 18,18 10,13" fill="rgba(255,255,255,0.38)"/></svg>`;
}

function renderParchmentMapSVG(visited, bridgeOpen, selectedId) {
  const isV = (id) => visited.has(id);
  const roadLine = (x1, y1, x2, y2, opened) => opened
    ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#7b451f" stroke-width="5.2" stroke-linecap="round"/>
       <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f2dca8" stroke-width="1.6" stroke-dasharray="5 3"/>`
    : `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#9d7b52" stroke-width="2.4" stroke-dasharray="5 5" opacity="0.72"/>`;

  return `<svg viewBox="0 0 360 320" role="img" aria-label="北境羊皮地图：晨曦王都、北门、风车溪村、东西双桥、河湾商驿与青石矿营">
    <defs>
      <radialGradient id="pmBg" cx="50%" cy="48%" r="68%">
        <stop offset="0%" stop-color="#f8eccb"/>
        <stop offset="70%" stop-color="#ebd5a4"/>
        <stop offset="100%" stop-color="#d2b278"/>
      </radialGradient>
    </defs>
    <rect width="360" height="320" rx="8" fill="url(#pmBg)" stroke="#7c4e26" stroke-width="3"/>
    <rect x="7" y="7" width="346" height="306" rx="5" fill="none" stroke="#a67742" stroke-width="1.2"/>

    <!-- Volcanic north rim & abandoned bell tower silhouette -->
    <path d="M 10 56 L 74 28 L 132 46 L 180 18 L 230 44 L 292 26 L 350 54 L 350 74 L 10 74 Z" fill="#8f6753" opacity="0.34"/>
    <path d="M 173 24 V 13 H 187 V 24 M 176 18 H 184" fill="none" stroke="#5b3421" stroke-width="1.8"/>
    <text x="180" y="38" text-anchor="middle" fill="#6b4024" font-size="9.5" font-weight="700">远方·断钟楼火山脊</text>

    <!-- Turquoise river running horizontally -->
    <path d="M 10 176 Q 95 164 180 174 Q 265 184 350 170 L 350 190 Q 265 202 180 192 Q 95 184 10 196 Z" fill="#5fb4ae" opacity="0.78" stroke="#2c7571" stroke-width="1.4"/>

    <!-- Green meadow & golden wheat patches -->
    <ellipse cx="180" cy="224" rx="115" ry="28" fill="#9bc26c" opacity="0.35"/>
    <ellipse cx="250" cy="216" rx="44" ry="15" fill="#e5b84f" opacity="0.45"/>

    <!-- Roads: faint dashed when unvisited, solid wheel-ruts when West Bridge opened! -->
    ${roadLine(180, 272, 173, 224, isV('northGate') || bridgeOpen)}
    ${roadLine(173, 224, 281, 224, isV('windmill'))}
    ${roadLine(173, 224, 90, 173, bridgeOpen)}
    ${roadLine(90, 173, 86, 115, bridgeOpen)}
    ${roadLine(173, 224, 270, 166, false)}
    ${roadLine(270, 166, 274, 115, false)}
    ${roadLine(86, 115, 180, 86, false)}
    ${roadLine(274, 115, 180, 86, false)}

    <!-- Brass compass rose top-left -->
    <g transform="translate(34 34)" opacity="0.82">
      <circle cx="0" cy="0" r="14" fill="none" stroke="#7d4f25" stroke-width="1.3"/>
      <polygon points="0,-16 3,-3 16,0 3,3 0,16 -3,3 -16,0 -3,-3" fill="#c98e38" stroke="#4f2c14" stroke-width="1"/>
    </g>

    <!-- Red anvil wax stamp bottom-right -->
    <g transform="translate(324 286)">
      <circle cx="0" cy="0" r="16" fill="#a83324" stroke="#661912" stroke-width="1.8"/>
      <circle cx="0" cy="0" r="12" fill="none" stroke="#f5c678" stroke-width="1"/>
      <path d="M -7 0 H 7 L 5 4 H -4 L -6 7 H 6" fill="none" stroke="#ffecc4" stroke-width="1.6"/>
    </g>

    <!-- Clickable Landmarks -->
    ${MAP_NODES.map((n) => {
      const cx = (n.x / 100) * 360;
      const cy = (n.y / 100) * 320;
      const vis = isV(n.id);
      const sel = selectedId === n.id;
      return `
        <g class="map-node" data-map-node="${n.id}" transform="translate(${cx} ${cy})" style="cursor:pointer">
          ${sel ? `<circle cx="0" cy="0" r="19" fill="rgba(22,106,98,0.22)" stroke="#166a62" stroke-width="2.2"/>` : ''}
          <circle cx="0" cy="0" r="11" fill="${vis ? '#b43728' : '#e7d3a6'}" stroke="#3e2214" stroke-width="2"/>
          ${vis ? `<circle cx="0" cy="0" r="6" fill="none" stroke="#ffe194" stroke-width="1.4"/>` : `<circle cx="0" cy="0" r="3" fill="#8b653d"/>`}
          <rect x="-34" y="13" width="68" height="16" rx="4" fill="rgba(255,247,225,0.92)" stroke="${sel ? '#166a62' : '#7d532d'}" stroke-width="${sel ? 1.6 : 1}"/>
          <text x="0" y="24" text-anchor="middle" fill="#351d10" font-size="10" font-weight="800">${n.name}</text>
        </g>
      `;
    }).join('')}
  </svg>`;
}
