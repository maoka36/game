// Batch 7 Apprentice Finn Shift Overlay (W40, W42).
// - Smith stocks exact materials (1 steel + 4 iron) & authorizes 1 mastered order, then MUST physically leave town (y < 3010) and return!
// - Clearly lists missing materials when short; canceling refunds exact materials once; reloading NEVER double-deducts; zero AFK gold farming!

import { getWorldState, mutateWorld, recordCash } from './state.js';
import { sfx } from '../../audio/sfx.js';

const SHIFT_RECIPE = {
  recipeName: '熟练轻铁短剑小单（学徒代班）',
  needSteel: 1,
  needIron: 4,
  payoutGold: 58,
};

export function mountApprenticeOverlay(layerEl, { onToast, onClose }) {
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
    const missSteel = Math.max(0, SHIFT_RECIPE.needSteel - s.materials.steel);
    const missIron = Math.max(0, SHIFT_RECIPE.needIron - s.materials.iron);
    const canStart = !act && missSteel === 0 && missIron === 0;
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
          <b>授权熟方单（F29 · 仅限已熟练常规方，未知/独门剑型不可直接量产）</b>：${SHIFT_RECIPE.recipeName}<br>
          已熟练常规方数：<b>${(s.notebook?.known || []).filter((id) => id !== 'swallow_return_blank').length}</b> 张 ｜ 独门隐藏剑型（如燕返）：<span data-ap-hidden-blocked="true"><b>不可委派量产（须掌柜亲手首打）</b></span><br>
          所需材料：精钢 <b>${SHIFT_RECIPE.needSteel}</b> 份 · 轻铁 <b>${SHIFT_RECIPE.needIron}</b> 份 ｜ 验收实收：<b>+${SHIFT_RECIPE.payoutGold} 金</b><br>
          当前炉房库存：精钢 <b>${s.materials.steel}</b> · 轻铁 <b>${s.materials.iron}</b> ｜ 已完成代班：<b>${ap.completedCount}</b> 次
          ${!act && (missSteel > 0 || missIron > 0) ? `
            <div id="ap-missing" style="margin-top:5px;color:#9e2217;font-weight:700">
              ⚠️ 材料不足：${[missSteel > 0 ? `缺精钢 ${missSteel} 份` : '', missIron > 0 ? `缺轻铁 ${missIron} 份` : ''].filter(Boolean).join('、')}（先去采矿或采购再来备料）
            </div>
          ` : ''}
          ${act ? `
            <div style="margin-top:5px;color:${readyToClaim ? '#186332' : '#7d4d16'};font-weight:700" data-ap-status="${readyToClaim ? 'ready' : 'waitingOuting'}">
              ${readyToClaim ? '✅ 已检测到掌柜完成出城行程，可以验收收款！' : '⏳ 正在炉旁照看火候（须先亲自走出北门再回铺才可验收，杜绝挂机产金）'}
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
      if (st0.apprentice.activeOrder) return;
      if (st0.materials.steel < SHIFT_RECIPE.needSteel || st0.materials.iron < SHIFT_RECIPE.needIron) return;
      const orderId = `ap-shift-${st0.apprentice.completedCount + 1}-${Date.now().toString(36)}`;
      mutateWorld((st) => {
        st.materials.steel -= SHIFT_RECIPE.needSteel;
        st.materials.iron -= SHIFT_RECIPE.needIron;
        st.apprentice.activeOrder = {
          id: orderId,
          recipeName: SHIFT_RECIPE.recipeName,
          steelUsed: SHIFT_RECIPE.needSteel,
          ironUsed: SHIFT_RECIPE.needIron,
          startedOutOfTown: false,
          completed: false,
          claimed: false,
        };
      });
      sfx.stamp();
      onToast?.('已备料授权芬恩代班！现在走出北门跑一趟回来即可验收');
      render();
    });

    layerEl.querySelector('#ap-cancel')?.addEventListener('click', () => {
      const st0 = getWorldState();
      const cur = st0.apprentice.activeOrder;
      if (!cur || cur.claimed) return;
      mutateWorld((st) => {
        // Exact refund once — reload or cancel NEVER double-deducts!
        st.materials.steel += cur.steelUsed;
        st.materials.iron += cur.ironUsed;
        st.apprentice.activeOrder = null;
      });
      sfx.tap();
      onToast?.(`已取消代班并全额退回精钢 ×${cur.steelUsed}、轻铁 ×${cur.ironUsed}`);
      render();
    });

    layerEl.querySelector('#ap-claim')?.addEventListener('click', () => {
      const st0 = getWorldState();
      const cur = st0.apprentice.activeOrder;
      if (!cur || !cur.startedOutOfTown || cur.claimed) return;
      const cash = recordCash(
        SHIFT_RECIPE.payoutGold,
        'apprentice_shift',
        `学徒芬恩代班验收：${cur.recipeName}`,
        cur.id
      );
      if (cash) {
        mutateWorld((st) => {
          st.apprentice.completedCount += 1;
          st.apprentice.activeOrder = null;
        });
        sfx.coin();
        onToast?.(`验收成功！学徒代班实收 +${SHIFT_RECIPE.payoutGold} 金，已记入账本`);
      }
      render();
    });
  }

  render();
}
