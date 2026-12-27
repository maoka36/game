// Batch 4 West Bridge Live Encounter & Trade Record Overlay (W19–W24, fixes Round-1 #03 & #04).
// - Always refers to the SINGLE persistent cart (`tripNo: 1`) regardless of order-first or bridge-first route!
// - Shows physically present escorts (Lea / Bran) with their exact weapon, handle, weight, and immutable makerMark.
// - Never adds debug force-switch buttons; lets player inspect clue, walk past/leave freely, or start live on-map wolf combat & rope cut.

import { getWorldState, mutateWorld } from './state.js';
import { HANDLE_LABELS } from '../../data/preview.js';
import { sfx } from '../../audio/sfx.js';

function getWeaponSummary(s, escortRole) {
  if (escortRole === 'lea') {
    const it = s.lea.deliveredItemId ? s.items[s.lea.deliveredItemId] : null;
    if (!it) return { label: '无剑', detail: '尚未交付单手剑', makerMark: '—', itemId: null };
    return {
      label: it.customName ? `${it.customName}（${it.label}）` : it.label,
      detail: `重${it.weight} · 钢${it.steel} · ${HANDLE_LABELS[it.handle] || it.handle}`,
      makerMark: it.makerMark,
      itemId: it.itemId,
    };
  }
  if (escortRole === 'bran') {
    const it = s.bran.assignedWeaponId ? s.items[s.bran.assignedWeaponId] : null;
    if (it) {
      return {
        label: it.customName ? `${it.customName}（${it.label}）` : it.label,
        detail: `重${it.weight} · 钢${it.steel} · ${HANDLE_LABELS[it.handle] || it.handle}（掌柜亲赠原剑）`,
        makerMark: it.makerMark,
        itemId: it.itemId,
      };
    }
    return {
      label: s.bran.repaired ? '修好的旧重剑（默认）' : '缺口旧重剑（默认）',
      detail: '重16 · 木柄（未交付新重剑时使用默认剑）',
      makerMark: '旧铺修补',
      itemId: 'bran-default',
    };
  }
  const eq = s.items[s.smith.equippedWeaponId];
  return eq
    ? { label: eq.customName ? `${eq.customName}（${eq.label}）` : eq.label, detail: `重${eq.weight} · ${HANDLE_LABELS[eq.handle] || eq.handle}`, makerMark: eq.makerMark, itemId: eq.itemId }
    : { label: '随身短刃', detail: '掌柜自持', makerMark: `${s.smith.name}·${s.smith.makerMark}`, itemId: 'smith-default' };
}

export function mountWestBridgeOverlay(layerEl, engine, { onToast, onClose }) {
  mutateWorld((st) => {
    st.westCart.discovered = true;
    if (!st.map.visited.includes('westBridge')) st.map.visited.push('westBridge');
  });

  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function render() {
    const s = getWorldState();
    const wc = s.westCart;
    const { leaPresent, branPresent } = engine.getPresentEscorts(s);
    const wolvesAlive = engine.cartEvent.wolves.filter((w) => w.hp > 0).length;
    const wolvesCleared = engine.cartEvent.wolvesCleared;

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';

    if (wc.cleared) {
      const rec = wc.tradeRecord || {};
      const escortName = wc.escortActual === 'lea' ? '莉雅' : wc.escortActual === 'bran' ? '布兰' : s.smith.name;
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="西桥商路通车记录">
          <div class="sheet-head">
            <h2>西桥古道 · 第 ${wc.tripNo} 车麦已通车</h2>
            <button type="button" class="sheet-close" id="wb-close" aria-label="关闭">✕</button>
          </div>
          <div style="font-size:12.5px;line-height:1.6;padding:8px 10px;border-radius:8px;background:#dff0dc;border:1.5px solid #2b6e3f;color:#1d4227;margin-bottom:8px">
            <b>✅ 商路已通 · 路面留有车辙，商队恢复往返</b><br>
            实际护车人：<b data-wb-escort="${wc.escortActual}">${escortName}</b><br>
            护送用剑：<b data-wb-weapon="${wc.escortWeaponId || ''}">${rec.weaponLabel || '—'}</b>（炉印：<b>${rec.makerMark || '—'}</b>）<br>
            首通商路赏金：<b>+${rec.rewardGold ?? 45} 金</b>（流水 <code>${wc.firstRewardLedgerId || '已记账'}</code>，不重复发放）
          </div>
          <div style="font-size:12px;line-height:1.55;padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.08);margin-bottom:8px">
            <b>补料参考估值（2钢8铁）</b>：通车前 <s>92 金</s> → 通车后 <b>84 金</b>（仅供参考估值，未采购不扣余额）。<br>
            ${wc.escortActual === 'lea'
              ? (wc.guardRepaired
                ? '回访记录：✅ 莉雅已回铺完成原剑护手维修。'
                : '回访线索：莉雅已携原剑返回铁匠铺，等待轻敲三锤铆紧护手！')
              : `回访记录：本次由 <b>${escortName}</b> 亲历护车，不会误触发莉雅回访维修。`}
          </div>
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="wb-done-ok">继续自由探索</button>
          </div>
        </section>
      `;
      layerEl.querySelector('#wb-close')?.addEventListener('click', close);
      layerEl.querySelector('#wb-done-ok')?.addEventListener('click', close);
      return;
    }

    if (wc.ropeCut) {
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="粮车正在过桥">
          <div class="sheet-head">
            <h2>第 ${wc.tripNo} 车麦 · 绳断过桥中</h2>
            <button type="button" class="sheet-close" id="wb-close" aria-label="关闭">✕</button>
          </div>
          <p style="font-size:13px;line-height:1.6;margin:4px 0 10px">
            车轴粗绳已被刀锋斩断，木轮缓缓转动！粮车正沿西石桥向北驶往河湾商驿（护送人：<b>${wc.escortActual === 'lea' ? '莉雅' : wc.escortActual === 'bran' ? '布兰' : s.smith.name}</b>）。关掉面板即可在桥边亲眼看着它过桥！
          </p>
          <button type="button" class="btn btn-gold" style="width:100%" id="wb-watch">在桥边目送过桥</button>
        </section>
      `;
      layerEl.querySelector('#wb-close')?.addEventListener('click', close);
      layerEl.querySelector('#wb-watch')?.addEventListener('click', close);
      return;
    }

    // Before rope cut: inspect cart, see physically present escorts, start live wolf combat or cut rope!
    const leaInfo = getWeaponSummary(s, 'lea');
    const branInfo = getWeaponSummary(s, 'bran');
    const smithInfo = getWeaponSummary(s, 'smith');

    const presentBlocks = [];
    if (leaPresent) {
      presentBlocks.push(`
        <div style="padding:7px 8px;border-radius:7px;background:#eaf4ee;border:1.5px solid #206b5c;margin-bottom:6px;font-size:12px">
          <b>🟢 莉雅已在桥头就位</b> · 持 <b>${leaInfo.label}</b>（${leaInfo.detail}｜炉印：${leaInfo.makerMark}）
        </div>
      `);
    }
    if (branPresent) {
      presentBlocks.push(`
        <div style="padding:7px 8px;border-radius:7px;background:#f7ebd6;border:1.5px solid #a86424;margin-bottom:6px;font-size:12px">
          <b>🟠 布兰正随你站在桥头</b> · 持 <b>${branInfo.label}</b>（${branInfo.detail}｜炉印：${branInfo.makerMark}）
        </div>
      `);
    }
    if (!leaPresent && !branPresent) {
      presentBlocks.push(`
        <div style="padding:7px 8px;border-radius:7px;background:rgba(56,33,21,0.08);border:1px solid rgba(90,54,28,0.28);margin-bottom:6px;font-size:12px">
          当前仅掌柜本人到场（持 <b>${smithInfo.label}</b>）。<br>
          你可直接绕过西桥、先向东去风车村或矿营采钢回铺交剑，也可由掌柜亲自拔剑护车。
        </div>
      `);
    }

    const actionButtons = [];
    if (wolvesCleared) {
      const cutRole = engine.cartEvent.escortCandidate || (branPresent ? 'bran' : leaPresent ? 'lea' : 'smith');
      const cutName = cutRole === 'lea' ? '莉雅' : cutRole === 'bran' ? '布兰' : s.smith.name;
      actionButtons.push(`
        <button type="button" class="btn btn-gold grow" id="wb-cut-rope" data-role="${cutRole}">
          ⚔️ 由${cutName}刀锋斩断车轴绳套
        </button>
      `);
    } else if (engine.cartEvent.active && wolvesAlive > 0) {
      actionButtons.push(`
        <button type="button" class="btn btn-crimson grow" id="wb-resume-fight">
          ⚔️ 回到桥头继续驱狼（余 ${wolvesAlive} 只）
        </button>
      `);
    } else {
      if (leaPresent) {
        actionButtons.push(`<button type="button" class="btn btn-teal grow" data-start-escort="lea">⚔️ 随莉雅驱狼护车</button>`);
      }
      if (branPresent) {
        actionButtons.push(`<button type="button" class="btn btn-gold grow" data-start-escort="bran">⚔️ 随布兰驱狼护车</button>`);
      }
      if (!leaPresent && !branPresent) {
        actionButtons.push(`<button type="button" class="btn btn-crimson grow" data-start-escort="smith">⚔️ 掌柜亲自驱狼护车</button>`);
      }
    }

    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="西桥受困粮车">
        <div class="sheet-head">
          <h2>西桥古道 · 第 ${wc.tripNo} 车麦（受困）</h2>
          <button type="button" class="sheet-close" id="wb-close" aria-label="关闭">✕</button>
        </div>
        <p style="font-size:12.5px;line-height:1.55;margin:0 0 8px;color:#4a2b18">
          挂着白羽旗的第 <b>${wc.tripNo}</b> 车麦停在石桥南岸——<b>左轮车轴缠死了粗麻绳</b>，林边灰狼在草丛中窥伺！普通人可直接步行过桥，或绕去风车村/矿营采料再回来，始终是这同一辆车。
        </p>
        ${presentBlocks.join('')}
        <div style="font-size:11.5px;color:#6b4226;margin-bottom:8px">
          补料参考估值（2钢8铁）：当前 <b>92 金</b> → 通车后预计降至 <b>84 金</b>（未采购不扣余额）。
        </div>
        <div class="row">
          ${actionButtons.join('')}
          <button type="button" class="btn btn-wood btn-sm" id="wb-leave">绕过 / 离开</button>
        </div>
      </section>
    `;

    layerEl.querySelector('#wb-close')?.addEventListener('click', close);
    layerEl.querySelector('#wb-leave')?.addEventListener('click', close);
    layerEl.querySelector('#wb-resume-fight')?.addEventListener('click', close);

    layerEl.querySelectorAll('[data-start-escort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const role = btn.getAttribute('data-start-escort');
        engine.startWestBridgeEncounter(role);
        sfx.drawSword();
        const who = role === 'lea' ? '莉雅' : role === 'bran' ? '布兰' : s.smith.name;
        onToast?.(`灰狼从桥边扑出！推摇杆靠近自动挥剑，与${who}合力驱狼！`);
        layerEl.hidden = true;
        layerEl.innerHTML = '';
        onClose?.();
      });
    });

    layerEl.querySelector('#wb-cut-rope')?.addEventListener('click', (e) => {
      const role = e.currentTarget.getAttribute('data-role');
      // R16: Panel MUST NOT bypass physical blade contact for Smith OR escort!
      const stNow = getWorldState();
      const ax = stNow.westCart.cartX - 24;
      const ay = stNow.westCart.cartY + 6;
      const actorPos = role === 'lea'
        ? { x: stNow.lea.x, y: stNow.lea.y }
        : role === 'bran'
          ? { x: stNow.bran.x, y: stNow.bran.y }
          : engine.playerPos;
      const distToAxle = Math.hypot(actorPos.x - ax, actorPos.y - ay);
      if (distToAxle > 64 || !engine.cutCartRope(role, { requireProximity: true })) {
        sfx.warn();
        onToast?.(`刀锋尚未触及车轴绳结（距绳结约 ${Math.round(distToAxle)} 步）！请关闭面板靠近左轮车轴由现场刀锋斩断`);
        close();
        return;
      }
      onToast?.(`刀锋划断车轴粗绳！车轮转动，第 ${stNow.westCart.tripNo} 车麦开始越过西石桥！`);
      layerEl.hidden = true;
      layerEl.innerHTML = '';
      onClose?.();
    });
  }

  render();
}
