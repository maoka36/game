// Batch 7 & Rework R08 Apprentice Finn Shift Overlay (W40, W42, F29, R08).
// - R08: Authorizing a steel-blade shift REQUIRES an actually mastered conventional steel recipe (earned via order slip / forging / reward)!
// - Hidden/unique discoveries (e.g. Swallow Return) are NEVER mass-produced by the apprentice.
// - Reserves materials via unified physical inventory so Anvil CANNOT double-use reserved stock; canceling refunds ONCE;
//   claiming requires real out-of-town trip (y < 3010) and rapid double-click pays ONCE!

import { getWorldState, mutateWorld, recordCash } from './state.js';
import { consumeMaterialUnifiedMut, addMaterialToWarehouseMut } from './inventory.js';
import { TEN_SLOT_SAMPLES } from './forge-data.js';
import { sfx } from '../../audio/sfx.js';

const SHIFT_RECIPE = {
  recipeName: '熟练轻铁钢短剑小单（学徒代班）',
  needSteel: 1,
  needIron: 4,
  payoutGold: 58,
};

const MASTERABLE_STEEL_RECIPES = [
  'standard_steel_sword',
  'reinforced_steel_sword',
  'heavy_steel_sword',
  'copper_steel_sword',
  'mithril_light_sword',
];

export function getApprenticeMasteredRecipe(s) {
  const known = Array.isArray(s?.notebook?.known) ? s.notebook.known : [];
  const matchedId = known.find((id) => MASTERABLE_STEEL_RECIPES.includes(id));
  if (!matchedId) return null;
  const meta = TEN_SLOT_SAMPLES.find((r) => r.id === matchedId);
  return { id: matchedId, name: meta?.name || matchedId };
}

export function mountApprenticeOverlay(layerEl, { onToast, onClose }) {
  let claimLock = false;
  let cancelLock = false;

  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function render() {
    const s = getWorldState();
    const ap = s.apprentice;
    const act = ap.activeOrder;
    const mastered = getApprenticeMasteredRecipe(s);
    const missSteel = Math.max(0, SHIFT_RECIPE.needSteel - (s.materials.steel || 0));
    const missIron = Math.max(0, SHIFT_RECIPE.needIron - (s.materials.iron || 0));
    const canStart = Boolean(!act && mastered && missSteel === 0 && missIron === 0);
    const readyToClaim = Boolean(act && act.startedOutOfTown && !act.claimed);

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="学徒芬恩代班">
        <div class="sheet-head">
          <h2>学徒·芬恩 · 备料代班台</h2>
          <button type="button" class="sheet-close" id="ap-close">✕</button>
        </div>

        <p style="font-size:12.5px;line-height:1.55;margin:0 0 8px">
          ${!act
            ? `「${s.smith.name}师傅，您要出城跑商的话，可以备好料并授权我打一张熟练小单！您亲身出城一趟回来，就能验收交货工钱（不可在城内挂机刷金）。」`
            : readyToClaim
              ? `「师傅您出城回来了！您授权的「<b>${act.recipeName}</b>」我已经按火候打好交给了熟客，请您核验入账！」`
              : `「师傅，料已经备好上炉了！您现在可以放心推摇杆<b>走出王都北门（y < 3010）</b>办正事，回来后即可验收成果。」`}
        </p>

        <div style="padding:8px 9px;border-radius:7px;background:rgba(56,33,21,0.08);border:1px solid rgba(90,54,28,0.28);font-size:12px;margin-bottom:8px">
          <b>授权熟方单（F29/R08 · 仅限已掌握含钢常规方，未知/独门剑型禁止代工）</b>：${SHIFT_RECIPE.recipeName}<br>
          授权熟方来源：${mastered ? `<b style="color:#145850" data-ap-mastered="${mastered.id}">✅ 已掌握「${mastered.name}」</b>` : `<b style="color:#9e2217" data-ap-mastery-locked="true">🔒 尚未掌握含钢常规熟方</b>`}<br>
          独门隐藏剑型（如燕返）：<span data-ap-hidden-blocked="true"><b>禁止委派量产（须掌柜亲手打造）</b></span><br>
          所需材料：精钢 <b>${SHIFT_RECIPE.needSteel}</b> 份 · 轻铁 <b>${SHIFT_RECIPE.needIron}</b> 份（预留后铁砧不可重复占用）｜ 验收实收：<b>+${SHIFT_RECIPE.payoutGold} 金</b><br>
          当前可用总库存：精钢 <b>${s.materials.steel}</b> · 轻铁 <b>${s.materials.iron}</b> ｜ 已完成代班：<b>${ap.completedCount}</b> 次
          ${!act && !mastered ? `
            <div id="ap-no-mastery" style="margin-top:5px;color:#8f2214;font-weight:700">
              🔒 门槛未达：当前仅会基础十铁剑，尚未掌握含钢熟方。请先到柜台领白羽推荐方、亲手打出一把成形含钢剑，或赢得试刀会式样后再授权芬恩代班。
            </div>
          ` : ''}
          ${!act && (missSteel > 0 || missIron > 0) ? `
            <div id="ap-missing" style="margin-top:5px;color:#9e2217;font-weight:700">
              ⚠️ 材料不足：${[missSteel > 0 ? `缺精钢 ${missSteel} 份` : '', missIron > 0 ? `缺轻铁 ${missIron} 份` : ''].filter(Boolean).join('、')}（先去采矿或采购再来备料）
            </div>
          ` : ''}
          ${act ? `
            <div style="margin-top:5px;color:${readyToClaim ? '#186332' : '#7d4d16'};font-weight:700" data-ap-status="${readyToClaim ? 'ready' : 'waitingOuting'}">
              ${readyToClaim ? '✅ 已检测到掌柜完成出城行程，可以验收收款！（等待无现实倒计时与离线惩罚）' : '⏳ 正在炉旁照看火候（须先亲自走出北门再回铺才可验收，杜绝挂机产金，无离线惩罚）'}
            </div>
          ` : ''}
        </div>

        <div class="row">
          ${!act ? `
            <button type="button" class="btn btn-gold grow" id="ap-start" ${canStart ? '' : 'disabled'}>
              备料并授权代班（扣 1钢4铁）
            </button>
          ` : readyToClaim ? `
            <button type="button" class="btn btn-gold grow" id="ap-claim">
              验收代班成果（+${SHIFT_RECIPE.payoutGold} 金）
            </button>
          ` : `
            <button type="button" class="btn btn-crimson btn-sm" id="ap-cancel">取消代班（全额退料）</button>
            <button type="button" class="btn btn-teal grow" id="ap-go-out">出门办事</button>
          `}
          <button type="button" class="btn btn-wood btn-sm" id="ap-ok">关闭</button>
        </div>
      </section>
    `;

    layerEl.querySelector('#ap-close')?.addEventListener('click', close);
    layerEl.querySelector('#ap-ok')?.addEventListener('click', close);
    layerEl.querySelector('#ap-go-out')?.addEventListener('click', close);

    layerEl.querySelector('#ap-start')?.addEventListener('click', () => {
      const st0 = getWorldState();
      const mNow = getApprenticeMasteredRecipe(st0);
      if (st0.apprentice.activeOrder || !mNow) return;
      if ((st0.materials.steel || 0) < SHIFT_RECIPE.needSteel || (st0.materials.iron || 0) < SHIFT_RECIPE.needIron) return;
      const orderId = `ap-shift-${st0.apprentice.completedCount + 1}-${Date.now().toString(36)}`;
      let reservedOk = false;
      mutateWorld((st) => {
        if (st.apprentice.activeOrder) return;
        const rSteel = consumeMaterialUnifiedMut(st, 'steel', SHIFT_RECIPE.needSteel, { prefer: 'warehouse', reason: `apprentice:${orderId}` });
        if (!rSteel.ok) return;
        const rIron = consumeMaterialUnifiedMut(st, 'iron', SHIFT_RECIPE.needIron, { prefer: 'warehouse', reason: `apprentice:${orderId}` });
        if (!rIron.ok) {
          addMaterialToWarehouseMut(st, 'steel', SHIFT_RECIPE.needSteel, { detail: '学徒备料回滚' });
          return;
        }
        st.apprentice.activeOrder = {
          id: orderId,
          recipeId: mNow.id,
          recipeName: `${SHIFT_RECIPE.recipeName}（源自：${mNow.name}）`,
          steelUsed: SHIFT_RECIPE.needSteel,
          ironUsed: SHIFT_RECIPE.needIron,
          startedOutOfTown: false,
          completed: false,
          claimed: false,
          cancelled: false,
        };
        reservedOk = true;
      });
      if (!reservedOk) { sfx.warn(); onToast?.('备料失败：可用库存不足'); render(); return; }
      sfx.stamp();
      onToast?.('已预留材料并授权芬恩代班（预留料不可在铁砧重复占用）！走出北门回来即可验收');
      render();
    });

    layerEl.querySelector('#ap-cancel')?.addEventListener('click', () => {
      if (cancelLock) return;
      const st0 = getWorldState();
      const cur = st0.apprentice.activeOrder;
      if (!cur || cur.claimed || cur.cancelled) return;
      cancelLock = true;
      mutateWorld((st) => {
        const active = st.apprentice.activeOrder;
        if (!active || active.claimed || active.cancelled) return;
        active.cancelled = true;
        // Exact refund ONCE into warehouseMaterials — reload or double-click NEVER double-refunds!
        addMaterialToWarehouseMut(st, 'steel', active.steelUsed, { source: 'apprentice_refund', detail: `取消代班退料(${active.id})` });
        addMaterialToWarehouseMut(st, 'iron', active.ironUsed, { source: 'apprentice_refund', detail: `取消代班退料(${active.id})` });
        st.apprentice.activeOrder = null;
      });
      cancelLock = false;
      sfx.tap();
      onToast?.(`已取消代班并全额退回精钢 ×${cur.steelUsed}、轻铁 ×${cur.ironUsed} 至炉房仓`);
      render();
    });

    layerEl.querySelector('#ap-claim')?.addEventListener('click', () => {
      if (claimLock) return;
      const st0 = getWorldState();
      const cur = st0.apprentice.activeOrder;
      if (!cur || !cur.startedOutOfTown || cur.claimed) return;
      claimLock = true;
      const cash = recordCash(
        SHIFT_RECIPE.payoutGold,
        'apprentice_shift',
        `学徒芬恩代班验收：${cur.recipeName}`,
        cur.id
      );
      if (cash) {
        mutateWorld((st) => {
          if (st.apprentice.activeOrder) st.apprentice.activeOrder.claimed = true;
          st.apprentice.completedCount += 1;
          st.apprentice.activeOrder = null;
        });
        sfx.coin();
        onToast?.(`验收成功！学徒代班实收 +${SHIFT_RECIPE.payoutGold} 金，已记入账本`);
      }
      claimLock = false;
      render();
    });
  }

  render();
}
