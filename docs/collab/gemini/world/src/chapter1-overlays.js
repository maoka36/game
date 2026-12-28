// C09–C12: Optional Chapter 1 《没有人签字》 & Dawn Capital Street District Overlays.
// STRICT GUARANTEES:
//   - Always optional, skippable, refusable, and non-blocking (never blocks D->C->B, forging, selling, or outing).
//   - High-rank / veteran saves skip inappropriate cold shoulder automatically.
//   - Reuses existing `social.smallGuild` & `order-small-guild-01` — NEVER invents fake money rewards or unapproved recipes,
//     NEVER renames or merges factions, and NEVER duplicates memories/triggers on reload or backtrack!

import { getWorldState, mutateWorld } from './state.js';
import { playPresentationBanner, renderWeaponUnifiedSVG } from './art-theme.js';
import {
  queryGuildRoomDisplays,
  queryAcquaintanceDialogues,
  queryCityLifeSummary,
} from './city-life-facts.js';
import { HANDLE_LABELS } from '../../data/preview.js';
import { sfx } from '../../audio/sfx.js';

function isVeteranSave(s) {
  return Boolean(
    s.guild.rank !== 'D'
    || s.westCart.cleared
    || (s.social?.smallGuild?.growthTier || 0) >= 2
  );
}

/** C10: Golden Lion Royal Guild Front Steps — Greven's "Who guarantees a cartload of blades?" scene. */
export function mountRoyalStepsOverlay(layerEl, { onToast, onClose }) {
  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function render() {
    const s = getWorldState();
    const c1 = s.chapter1 || {};
    const veteran = isVeteranSave(s);
    const shopName = `${s.smith.name}铁匠铺`;
    const rooms = queryGuildRoomDisplays(s);
    const reg = rooms.byKey['royal-hall/register'];
    const dlg = queryAcquaintanceDialogues(s);

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';

    if (veteran && !c1.grevenAsked) {
      mutateWorld((st) => {
        st.chapter1.skippedForVeteran = true;
        if (!st.map.visited.includes('royalGuild')) st.map.visited.push('royalGuild');
      });
      const regAfter = queryGuildRoomDisplays(getWorldState()).byKey['royal-hall/register'];
      const dlgAfter = queryAcquaintanceDialogues(getWorldState());
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="金狮皇家公会门前">
          <div class="sheet-head">
            <h2>金狮皇家公会门前 · 格雷文致意</h2>
            <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
          </div>
          <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 8px" id="ch1-veteran-speech">
            “<b>${shopName}</b>的名号早已在王都传开（当前评级 <b>${s.guild.rank} 级</b>${s.westCart.cleared ? ' · 西桥已通车' : ''}）。直接进大厅议事便是，无需再站门阶排候补簿。”
          </p>
          ${dlgAfter.greven.hasWorkMemory ? `
            <p id="ch1-greven-work-memory" style="font-size:12px;color:#114a44;padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.1);border:1px solid rgba(22,106,98,0.35);margin:0 0 8px;line-height:1.45">
              ${dlgAfter.greven.line}
            </p>
          ` : ''}
          <div id="ch1-register-status" data-register-state="${regAfter.state}" style="font-size:11px;color:#654427;margin-bottom:9px">
            候补簿状态（<code>royal-hall/register</code>）：<b>${regAfter.state}</b> — ${regAfter.summary}
          </div>
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="ov-dismiss">颔首致意 · 自由行动</button>
          </div>
        </section>
      `;
      layerEl.querySelector('#ov-close')?.addEventListener('click', close);
      layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);
      return;
    }

    if (!veteran && !c1.grevenAsked && dlg.greven.hasWorkMemory) {
      if (!s.map.visited.includes('royalGuild')) {
        mutateWorld((st) => {
          if (!st.map.visited.includes('royalGuild')) st.map.visited.push('royalGuild');
        });
      }
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="金狮皇家公会门前">
          <div class="sheet-head">
            <h2>金狮皇家公会门前 · 格雷文</h2>
            <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
          </div>
          <p id="ch1-greven-work-memory" style="font-size:13px;color:#114a44;padding:7px 9px;border-radius:7px;background:rgba(22,106,98,0.1);border:1px solid rgba(22,106,98,0.35);margin:0 0 8px;line-height:1.55">
            格雷文合上名册，抬眼看向你，语声仍旧克制：<br>
            “${dlg.greven.line}”
          </p>
          <div id="ch1-register-status" data-register-state="${reg.state}" style="font-size:11px;color:#654427;margin-bottom:9px">
            候补簿状态（<code>royal-hall/register</code>）：<b>${reg.state}</b> — ${reg.summary}
          </div>
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="ov-dismiss">颔首离开（自由行动）</button>
          </div>
        </section>
      `;
      layerEl.querySelector('#ov-close')?.addEventListener('click', close);
      layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);
      return;
    }

    const branRecordTxt = s.bran.repaired
      ? `你递上刚为护卫布兰三锤接好断重剑的首笔 <b>15 金</b> 实绩回执。`
      : `铺子刚挂牌，手头还没带上第一笔实打实的修剑回执（也可先回铺替布兰修剑后再来，或照旧直接打听）。`;

    const responseLabel = c1.grevenResponse === 'polite_wait'
      ? '留下名帖，改日再来'
      : c1.grevenResponse === 'firm_self'
        ? '不必担保，用真货说话'
        : '暂未留话';

    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="第一章 · 金狮皇家公会门前">
        <div class="sheet-head">
          <h2>金狮皇家公会门前 · 格雷文</h2>
          <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
        </div>

        ${c1.grevenAsked ? `
          <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 8px" id="ch1-greven-revisit">
            格雷文已把「<b>${shopName}</b>」记在候补簿最边角（你当时的回应：<b>${responseLabel}</b>）。${c1.noraDrawnMap
              ? '退单背面已有诺拉画的小灯路引，可随时去东侧街灯小巷或继续自由打铁、出城。'
              : c1.slipDropped
                ? '方才下阶时退单被风吹进了阶边暗沟，也可进大厅找诺拉，或直接绕巷子逛逛。'
                : ''}
          </p>
          ${dlg.greven.hasWorkMemory ? `
            <p id="ch1-greven-work-memory" style="font-size:12.5px;color:#114a44;padding:7px 9px;border-radius:7px;background:rgba(22,106,98,0.1);border:1px solid rgba(22,106,98,0.35);margin:0 0 8px;line-height:1.5">
              格雷文合上名册，语声仍旧克制：<br>“${dlg.greven.line}”
            </p>
          ` : ''}
          <div id="ch1-register-status" data-register-state="${reg.state}" style="font-size:11px;color:#654427;margin-bottom:8px">
            候补簿状态（<code>royal-hall/register</code>）：<b>${reg.state}</b> — ${reg.summary}
          </div>
          <div class="row">
            <button type="button" class="btn btn-wood grow" id="ov-dismiss">离开门阶（自由行动）</button>
          </div>
        ` : `
          <p style="font-size:12.5px;color:#5c371d;line-height:1.5;margin:0 0 6px">${branRecordTxt}</p>
          ${dlg.greven.hasWorkMemory ? `
            <p id="ch1-greven-work-memory" style="font-size:12px;color:#114a44;padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.1);border:1px solid rgba(22,106,98,0.35);margin:0 0 6px;line-height:1.45">
              “${dlg.greven.line}”
            </p>
          ` : ''}
          <p style="font-size:13px;color:#381e10;line-height:1.55;margin:0 0 8px;padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.08)" id="ch1-greven-speech">
            格雷文翻了半页名册，抬眼问得极平静：<br>
            <b>“修一把断剑不算难。可若是一车刀的返修，出了岔子谁来担保？”</b><br>
            说罢，他只用铅笔把「${shopName}」轻轻写在候补簿边缘，将一张未签字的退单递回你手里。
          </p>
          <div id="ch1-register-status" data-register-state="${reg.state}" style="font-size:11px;color:#654427;margin-bottom:7px">
            候补簿状态（<code>royal-hall/register</code>）：<b>${reg.state}</b>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:6px">
            <button type="button" class="btn btn-teal btn-sm" id="ch1-greven-polite">“先记在候补簿边吧，我用后续实绩来签字。”</button>
            <button type="button" class="btn btn-gold btn-sm" id="ch1-greven-firm">“不必谁来担保，我的炉印和真剑自己担。”</button>
            <button type="button" class="btn btn-wood btn-sm" id="ch1-greven-leave">跳过 / 直接离开（不影响打铁与出城）</button>
          </div>
        `}
      </section>
    `;

    layerEl.querySelector('#ov-close')?.addEventListener('click', close);
    layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);
    layerEl.querySelector('#ch1-greven-leave')?.addEventListener('click', close);

    const submitReply = (choice, memText) => {
      sfx.tap();
      mutateWorld((st) => {
        st.chapter1.grevenAsked = true;
        st.chapter1.grevenResponse = choice;
        st.chapter1.slipDropped = true;
        if (!st.map.visited.includes('royalGuild')) st.map.visited.push('royalGuild');
        if (!st.notebook.memories.some((m) => m.id === 'mem-ch1-greven')) {
          st.notebook.memories.push({
            id: 'mem-ch1-greven',
            who: '格雷文（金狮公会）',
            text: memText,
          });
        }
      });
      const stNow = getWorldState();
      playPresentationBanner('chapterSignoff', {
        title: '第一章片段 · 没有人签字',
        subtitle: '下阶时一阵风把退单吹进了阶边暗沟（可拾起或直接离开）',
      }, { reduceFlash: stNow.settings.reduceFlash, skipAnim: stNow.settings.skipAnim });
      onToast?.('下阶时退单被风吹进阶边暗沟，诺拉正巧走过阶旁（可随时忽略或自由探索）');
      close();
    };

    layerEl.querySelector('#ch1-greven-polite')?.addEventListener('click', () => {
      submitReply('polite_wait', '问及一车刀返修谁来担保，将七号铺写在候补簿边；你留下名帖，约定凭实绩再来。');
    });
    layerEl.querySelector('#ch1-greven-firm')?.addEventListener('click', () => {
      submitReply('firm_self', '问及一车刀返修谁来担保，将七号铺写在候补簿边；你直言不必担保，以真剑与炉印作保。');
    });
  }

  render();
}

/** C10: Wind-blown return slip in the gutter — Nora sketches a little lantern and two alleys on the back. */
export function mountNoraGutterOverlay(layerEl, { onToast, onClose }) {
  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  const s = getWorldState();
  layerEl.hidden = false;
  layerEl.className = 'overlay-layer';
  layerEl.innerHTML = `
    <section class="parchment" role="dialog" aria-modal="true" aria-label="阶边退单与诺拉路引">
      <div class="sheet-head">
        <h2>阶边沟里的退单 · 诺拉</h2>
        <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
      </div>
      <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 9px" id="ch1-nora-gutter-speech">
        诺拉从沟边替你捡起沾了灰的退单，翻过背面，用炭笔飞快画了<b>一盏小灯和两条拐进东侧的巷子</b>：<br>
        “大公会看的是整车担保。你要是想先接几笔实在活，顺着公会东墙绕过去，面包房后屋有盏小灯，那里的街灯联络点（铁炉互助会）只认手艺。”
      </p>
      <div class="row" style="gap:6px">
        <button type="button" class="btn btn-teal btn-sm grow" id="ch1-nora-accept">收下小灯路引（记入手记与地图）</button>
        <button type="button" class="btn btn-wood btn-sm" id="ch1-nora-decline">谢过，我自己逛</button>
      </div>
    </section>
  `;

  layerEl.querySelector('#ov-close')?.addEventListener('click', close);
  layerEl.querySelector('#ch1-nora-accept')?.addEventListener('click', () => {
    sfx.select();
    mutateWorld((st) => {
      st.chapter1.noraDrawnMap = true;
      st.chapter1.noraDeclined = false;
      if (!st.map.heard.includes('lanternAlley')) st.map.heard.push('lanternAlley');
      st.map.targetLandmark = { id: 'lanternAlley', name: '街灯小巷·面包房后屋', x: 1560, y: 3475 };
      if (!st.notebook.memories.some((m) => m.id === 'mem-ch1-nora-lamp')) {
        st.notebook.memories.push({
          id: 'mem-ch1-nora-lamp',
          who: '诺拉',
          text: '在阶边退单背面画了一盏小灯与两条巷子，指路去东侧街灯小巷的面包房后屋。',
        });
      }
    });
    onToast?.('已记下诺拉的小灯路引（地图只标方向，推摇杆可绕行前往）');
    close();
  });
  layerEl.querySelector('#ch1-nora-decline')?.addEventListener('click', () => {
    sfx.tap();
    mutateWorld((st) => {
      st.chapter1.noraDeclined = true;
    });
    onToast?.('已婉拒指路，随时可自己沿着巷子走或回铺打铁');
    close();
  });
}

/** C11, C12, L03, L07, L10, L11: Bakery Backroom in Streetlamp Alley — Maeve & Read-Only Patrol Rack Tag! */
export function mountMaeveBakeryOverlay(layerEl, { onToast, onClose }) {
  let rackExpanded = false;

  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function render() {
    const s = getWorldState();
    if (!s.chapter1.maeveMet || !s.map.visited.includes('lanternAlley') || !s.notebook.memories.some((m) => m.id === 'mem-ch1-maeve')) {
      mutateWorld((st) => {
        st.chapter1.maeveMet = true;
        st.chapter1.pinHintSeen = true;
        if (!st.map.visited.includes('lanternAlley')) st.map.visited.push('lanternAlley');
        if (!st.notebook.memories.some((m) => m.id === 'mem-ch1-maeve')) {
          st.notebook.memories.push({
            id: 'mem-ch1-maeve',
            who: '梅芙（街灯小巷）',
            text: '在面包房后屋小灯下拿出磨坏的轴销，引荐对接铁炉互助会（街灯联络点）的首笔实在试单。',
          });
        }
      });
    }

    const cur = getWorldState();
    const sg = cur.social.smallGuild;
    const c1 = cur.chapter1;
    const summary = queryCityLifeSummary(cur);
    const rack = summary.rooms.byKey['lamp-backroom/rack'];
    const maeveDlg = summary.dialogues.maeve;
    const rackVerified = rack.state === 'delivered';
    const proofNo = rackVerified ? rack.receiptNo : null;
    const selfFound = !c1.noraDrawnMap;
    const fu = rack.followUp;

    const depStatusText = fu.depositStatus === 'settled'
      ? `✅ 订金续单已结清：<b>${fu.depositItemName || '精钢护卫剑'}</b>（收据 <code>${fu.depositReceiptNo}</code> · 物品 <code>${fu.depositItemId}</code> · 流水 <code>${fu.depositLedgerClearId}</code>）`
      : fu.depositStatus === 'held'
        ? `💰 订金续单进行中：已预收订金（流水 <code>${fu.depositLedgerId}</code>），未交剑前不计履约`
        : fu.depositStatus === 'refunded'
          ? `↩️ 订金续单已退还取消（退款流水 <code>${fu.refundLedgerId}</code>），可随时在柜台重开`
          : fu.depositStatus === 'available'
            ? '柜台已开通互助会订金续单（可随时接单或暂不接）'
            : '';

    const coopStatusText = fu.bigGuildCoopStatus === 'settled'
      ? `🏛️ 大公会合作试单已结清（收据 <code>${fu.bigGuildCoopReceiptNo}</code> · 物品 <code>${fu.bigGuildCoopItemId}</code>）`
      : fu.bigGuildCoopStatus === 'accepted'
        ? '🏛️ 大公会合作试单已接受（未交剑前不计履约）'
        : fu.bigGuildCoopStatus === 'declined'
          ? '🏛️ 大公会合作试单已暂辞（零惩罚，随时可重谈）'
          : fu.bigGuildCoopStatus === 'invited'
            ? '🏛️ 已获大公会合作引荐（可接可推辞）'
            : '';

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="街灯小巷 · 面包房后屋梅芙">
        <div class="sheet-head">
          <h2>面包房后屋 · 梅芙（街灯联络点）</h2>
          <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
        </div>

        ${rackVerified ? `
          <div id="ch1-maeve-completed" style="padding:8px 9px;border-radius:7px;background:#dff0dc;border:1.5px solid #247039;font-size:12px;color:#1b5a2e;margin-bottom:8px;line-height:1.5">
            ✦ <b>门口已挂起街灯铁徽</b>${proofNo ? `（首单收据 <code>${proofNo}</code>）` : ''}！<br>
            梅芙笑道：“${maeveDlg.followUpLine || `你的活已经在互助会（${sg.name} · Tier ${sg.growthTier}）里立住名声啦，后续订金续单与合作照旧在铺内柜台走账。`}”
          </div>
        ` : `
          <p style="font-size:12.5px;color:#5a371e;margin:0 0 6px;line-height:1.45">
            ${selfFound ? '你没找人问路，顺着巷子里的暖光自己摸到了面包房后屋。' : '顺着诺拉在退单背面画的小灯与两条巷子，你找到了面包房后屋。'}
          </p>
          <p style="font-size:13px;color:#381e10;line-height:1.55;margin:0 0 8px;padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.08)" id="ch1-maeve-speech">
            梅芙擦了擦手上的面粉，从围裙兜里摸出一根<b>磨得发亮的旧轴销</b>放上木桌：<br>
            “大公会嫌小铺没担保，可街坊手里的活从不等人。先不急着碰这种精细轴销，愿不愿意从我们联络点对接的<b>「${sg.name}」首批巡防剑试单</b>做起？回你铺里柜台就能接票、实打实算账。”
          </p>
          <div style="font-size:11.5px;color:#6c4524;margin-bottom:7px">
            当前状态：<b>${c1.maeveDecision === 'guided_small_guild' ? '✅ 已对接铺内柜台「铁炉互助会」首单' : c1.maeveDecision === 'deferred' ? '已暂缓（随时可来确认）' : '尚未决定'}</b>
          </div>
        `}

        <!-- L03 / L10 / L11: Read-Only Patrol Sword Rack & Tag Display (lamp-backroom/rack) — NEVER auto-accepts orders or grants gold! -->
        <div id="ch1-rack-box" data-rack-state="${rack.state}" style="padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.07);border:1px solid rgba(90,54,28,0.28);margin-bottom:8px;font-size:11.5px;color:#4a2b17">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span>🪵 <b>桌边巡防剑架挂签</b>（<code>${rack.state}</code>）</span>
            <button type="button" class="btn btn-wood btn-sm" id="ch1-rack-inspect" style="min-height:26px;font-size:10.5px;padding:2px 8px">
              ${rackExpanded ? '收起挂签' : '查看挂签详情'}
            </button>
          </div>
          ${rackExpanded ? (rackVerified ? `
            <div id="ch1-rack-detail" style="margin-top:6px;padding-top:6px;border-top:1px dashed rgba(90,54,28,0.3);line-height:1.5">
              <div><b>首单原件挂签</b>（续单不覆盖首单记录）：</div>
              • 作品：<b>${rack.itemName}</b> ｜ 炉印：<b>${rack.makerMark}</b><br>
              • 签收人：<b>${rack.buyerName}</b>（<code>${rack.buyerId}</code>） ｜ 执用人：<b>${rack.wielderName}</b>（<code>${rack.wielderId}</code>）<br>
              • 凭据：收据 <code>${rack.receiptNo}</code> ｜ 订单 <code>${rack.orderId}</code> ｜ 物品 <code>${rack.itemId}</code> ｜ 流水 <code>${rack.ledgerId}</code>
              <div id="ch1-rack-cross-status" style="margin-top:4px;color:#145850;font-weight:700">
                ${summary.eileenSeenMatches
                  ? '✅ 已与城内巡哨艾琳佩剑核对一致（同一把剑、同一张收据）'
                  : '🔍 尚未在街上同巡哨艾琳核对（她正带着这把剑在晨曦广场一带巡哨）'}
              </div>
              ${depStatusText ? `<div id="ch1-rack-followup" style="margin-top:4px;color:#5a371e">${depStatusText}</div>` : ''}
              ${coopStatusText ? `<div id="ch1-rack-coop" style="margin-top:2px;color:#5a371e">${coopStatusText}</div>` : ''}
              ${!summary.eileenSeenMatches ? `
                <div class="row" style="margin-top:5px">
                  <button type="button" class="btn btn-teal btn-sm grow" id="ch1-rack-pin-eileen" style="min-height:26px;font-size:10.5px">🧭 设方向去广场找巡哨艾琳（不传送）</button>
                </div>
              ` : ''}
            </div>
          ` : `
            <div id="ch1-rack-detail" style="margin-top:6px;padding-top:6px;border-top:1px dashed rgba(90,54,28,0.3);color:#6e4b2c">
              木架与挂签牌目前空着（<code>empty</code>）。看过委托或暂缓试单都不算交付；等你在柜台真正交出互助会首批巡防剑并结清入账后，这里才会挂出对应挂签。
            </div>
          `) : ''}
        </div>

        ${rackVerified ? `
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="ov-dismiss">寒暄告辞（自由行动）</button>
          </div>
        ` : `
          <div style="display:flex;flex-direction:column;gap:6px">
            <button type="button" class="btn btn-teal btn-sm" id="ch1-maeve-accept">愿意试试 · 对接铺内「${sg.name}」首单</button>
            <button type="button" class="btn btn-gold btn-sm" id="ch1-maeve-defer">先看轴销，以后再来（暂缓无惩罚）</button>
            <button type="button" class="btn btn-wood btn-sm" id="ch1-maeve-decline">只是路过，离开后屋</button>
          </div>
        `}
      </section>
    `;

    layerEl.querySelector('#ov-close')?.addEventListener('click', close);
    layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);

    layerEl.querySelector('#ch1-rack-inspect')?.addEventListener('click', () => {
      sfx.tap();
      rackExpanded = !rackExpanded;
      if (rackExpanded && rackVerified) {
        const stNow = getWorldState();
        if (stNow.cityLife?.rackCheckedItemId !== rack.itemId) {
          mutateWorld((st) => {
            if (!st.cityLife) st.cityLife = {};
            st.cityLife.rackCheckedItemId = rack.itemId;
            st.cityLife.rackCheckedReceiptNo = rack.receiptNo;
          });
        }
      }
      render();
    });

    layerEl.querySelector('#ch1-rack-pin-eileen')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        st.map.targetLandmark = { id: 'eileenPatrol', name: '晨曦广场 · 巡哨艾琳', x: 1120, y: 3312 };
      });
      onToast?.('已设方向指向晨曦广场巡哨路段（不传送，推摇杆自由走过去）');
      close();
    });
    layerEl.querySelector('#ch1-maeve-decline')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => {
        if (st.chapter1.maeveDecision !== 'guided_small_guild') {
          st.chapter1.maeveDecision = 'declined';
        }
      });
      onToast?.('随时欢迎再来街灯小巷坐坐');
      close();
    });
    layerEl.querySelector('#ch1-maeve-defer')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => {
        st.chapter1.maeveDecision = 'deferred';
      });
      onToast?.('已暂缓试单，随时可回面包房后屋再找梅芙（重载不丢记录）');
      close();
    });
    layerEl.querySelector('#ch1-maeve-accept')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        st.chapter1.maeveDecision = 'guided_small_guild';
        st.social.smallGuild.smallOrderAccepted = true;
        st.map.targetLandmark = { id: 'capital', name: '回七号铺柜台接互助会单', x: 895, y: 3430 };
        if (!st.notebook.contributions.some((c) => c.id === 'contrib-ch1-lantern-contact')) {
          st.notebook.contributions.push({
            id: 'contrib-ch1-lantern-contact',
            org: '街灯联络点（对接铁炉互助会）',
            text: '于面包房后屋面见梅芙并看罢旧轴销，开启铺内柜台铁炉互助会试单通道',
          });
        }
      });
      onToast?.('已开启铺内柜台「铁炉互助会」真实委托，走回铁匠铺即可接票锻打！');
      close();
    });
  }

  render();
}

/** C09: Dawn Capital Southern Canal Arcade — scenic inner-city canal (strictly NOT West Bridge!). */
export function mountCanalArcadeOverlay(layerEl, { onClose }) {
  mutateWorld((st) => {
    if (!st.map.visited.includes('canalArcade')) st.map.visited.push('canalArcade');
  });
  const close = () => {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  };
  layerEl.hidden = false;
  layerEl.className = 'overlay-layer';
  layerEl.innerHTML = `
    <section class="parchment" role="dialog" aria-modal="true" aria-label="王都水岸拱廊">
      <div class="sheet-head">
        <h2>王都水岸拱廊（晨曦内河）</h2>
        <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
      </div>
      <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 10px" id="ch1-canal-desc">
        这里是王都城内的引水河岸与石砌拱廊，往西连着铁匠街七号铺前，往东顺着石栏可直接拐入<b>街灯小巷</b>。（此处为王都内河景观，并非北门外的西石桥商路。）
      </p>
      <div class="row">
        <button type="button" class="btn btn-gold grow" id="ov-dismiss">继续沿廊漫步</button>
      </div>
    </section>
  `;
  layerEl.querySelector('#ov-close')?.addEventListener('click', close);
  layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);
}

/** C09: Streetlamp Alley Entrance Signpost. */
export function mountLanternAlleyGateOverlay(layerEl, { onClose }) {
  mutateWorld((st) => {
    if (!st.map.heard.includes('lanternAlley')) st.map.heard.push('lanternAlley');
  });
  const close = () => {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  };
  layerEl.hidden = false;
  layerEl.className = 'overlay-layer';
  layerEl.innerHTML = `
    <section class="parchment" role="dialog" aria-modal="true" aria-label="街灯小巷口">
      <div class="sheet-head">
        <h2>街灯小巷口</h2>
        <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
      </div>
      <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 10px">
        穿过公会东侧砖墙转角，暖黄小灯照着巷子深处的<b>面包房后屋</b>；往南可通水岸拱廊，往西可回广场与北门大路。
      </p>
      <div class="row">
        <button type="button" class="btn btn-gold grow" id="ov-dismiss">继续往前走</button>
      </div>
    </section>
  `;
  layerEl.querySelector('#ov-close')?.addEventListener('click', close);
  layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);
}

/**
 * L06, L08, L09, L10: City Guard Patrol Eileen Encounter Overlay in Dawn Capital.
 * - Before verified delivery of `order-small-guild-01`: ordinary 1–2 sentence greeting, NO forged sword mentioned.
 * - After verified delivery: shows real sword SVG, customName/label, makerMark, grounded feel (weight/handle/craft),
 *   records ONE idempotent revisit entry in existing Notebook (`mem-eileen-patrol-visit`), ZERO gold/rank/stat side-effects!
 */
export function mountEileenPatrolOverlay(layerEl, { onToast, onClose }) {
  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  const s0 = getWorldState();
  const summary = queryCityLifeSummary(s0);
  const ei = summary.dialogues.eileen;
  const first = ei.firstOrder;

  if (!s0.cityLife?.eileenMet) {
    mutateWorld((st) => {
      if (!st.cityLife) st.cityLife = {};
      st.cityLife.eileenMet = true;
    });
  }

  // L09: Record in existing Notebook ONLY after personally talking to Eileen while verified sword is in hand (strictly once!)
  if (ei.hasDeliveredSword) {
    const stCheck = getWorldState();
    const needRecord = stCheck.cityLife?.eileenSwordSeenItemId !== first.itemId
      || !stCheck.notebook.memories.some((m) => m.id === 'mem-eileen-patrol-visit');
    if (needRecord) {
      mutateWorld((st) => {
        if (!st.cityLife) st.cityLife = {};
        st.cityLife.eileenMet = true;
        st.cityLife.eileenSwordSeenItemId = first.itemId;
        st.cityLife.eileenSwordSeenOrderId = first.orderId;
        st.cityLife.eileenSwordSeenLedgerId = first.ledgerId;
        st.cityLife.eileenSwordSeenReceiptNo = first.receiptNo;
        if (!st.notebook.memories.some((m) => m.id === 'mem-eileen-patrol-visit')) {
          st.notebook.memories.push({
            id: 'mem-eileen-patrol-visit',
            who: '艾琳（城防巡哨）',
            text: `城内巡哨时认出她佩着「${first.itemName || '巡防剑'}」（炉印 ${first.makerMark || '—'}）——由${first.buyerName || '哈克'}签收、艾琳执用（收据 ${first.receiptNo || '—'}）。${ei.feel.summary}`,
          });
        }
      });
    }
  }

  const cur = getWorldState();
  const swordObj = ei.hasDeliveredSword ? cur.items[first.itemId] : null;
  const rackAlreadyChecked = Boolean(ei.hasDeliveredSword && cur.cityLife?.rackCheckedItemId === first.itemId);

  layerEl.hidden = false;
  layerEl.className = 'overlay-layer';
  layerEl.innerHTML = `
    <section class="parchment" role="dialog" aria-modal="true" aria-label="城防巡哨艾琳">
      <div class="sheet-head">
        <h2>城防巡哨 · 艾琳${ei.hasDeliveredSword ? '（佩带巡防剑）' : ''}</h2>
        <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
      </div>

      ${ei.hasDeliveredSword ? `
        ${swordObj ? `
          <div style="display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:8px;background:#183a34;border:1.5px solid #e0a742;color:#fff4dc;margin-bottom:8px">
            <div style="width:118px;height:54px;flex:none">${renderWeaponUnifiedSVG(swordObj, {
              orientation: 'horizontal',
              glow: !cur.settings.reduceFlash,
              scaleMode: 'hand',
              makerMark: true,
            })}</div>
            <div style="min-width:0;flex:1;font-size:11.5px;line-height:1.4">
              <strong id="eileen-sword-name" style="display:block;color:#ffe6a2">${first.itemName}</strong>
              <span id="eileen-sword-mark">炉印：<b>${first.makerMark || '—'}</b></span><br>
              <span>${first.weight !== null ? `重${first.weight}` : '巡防配重'}${first.handle ? ` · ${HANDLE_LABELS[first.handle] || first.handle}` : ''} · 签收：${first.buyerName || '哈克'}</span>
            </div>
          </div>
        ` : ''}
        <p id="eileen-sword-speech" data-feel-weight="${ei.feel.weightBand || ''}" data-feel-handle="${ei.feel.handleKey || ''}" style="font-size:13px;color:#381e10;line-height:1.55;margin:0 0 8px;padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.08)">
          艾琳拍了拍腰间剑鞘，认出你是铁匠街七号的掌柜：<br>
          “哈克队长签收配发下来的正是你打的这把<b>「${first.itemName}」</b>（炉印 ${first.makerMark || '—'}）。${ei.feel.summary}”
          ${ei.depositSettled ? `<br><span id="eileen-followup-note" style="color:#145850">“互助会续单那批「${ei.depositItemName || '精钢护卫剑'}」也入库补装了，巡防队里都在夸你手稳。”</span>` : ''}
        </p>
        <div id="eileen-trace-line" style="font-size:11px;color:#5a371e;margin-bottom:8px">
          已记入铁匠手记回访：收据 <code>${first.receiptNo}</code> ｜ 物品 <code>${first.itemId}</code> ｜ 流水 <code>${first.ledgerId}</code>
          ${rackAlreadyChecked ? '<br><b style="color:#145850">✅ 与面包房后屋巡防挂签核对一致（同一把剑、同一张收据）</b>' : ''}
        </div>
        <div class="row" style="gap:6px">
          ${!rackAlreadyChecked ? `<button type="button" class="btn btn-teal btn-sm grow" id="eileen-pin-backroom">🧭 设方向去后屋核对挂签</button>` : ''}
          <button type="button" class="btn btn-gold btn-sm ${rackAlreadyChecked ? 'grow' : ''}" id="ov-dismiss">颔首告辞 · 继续逛街</button>
        </div>
      ` : `
        <p id="eileen-ordinary-speech" style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 10px">
          艾琳放慢巡哨脚步，朝你点了点头：<br>
          “今日晨曦王都城内平稳，北门和广场一带都照常轮值。铁匠街七号新开张，忙完手头活计也别忘了多备些顺手的料。”
        </p>
        <div class="row">
          <button type="button" class="btn btn-gold grow" id="ov-dismiss">继续逛街（不打断巡哨）</button>
        </div>
      `}
    </section>
  `;

  layerEl.querySelector('#ov-close')?.addEventListener('click', close);
  layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);
  layerEl.querySelector('#eileen-pin-backroom')?.addEventListener('click', () => {
    sfx.select();
    mutateWorld((st) => {
      if (!st.map.heard.includes('lanternAlley')) st.map.heard.push('lanternAlley');
      st.map.targetLandmark = { id: 'lanternAlley', name: '面包房后屋 · 核对挂签', x: 1560, y: 3475 };
    });
    onToast?.('已设方向指向面包房后屋（不传送，推摇杆自由走过去）');
    close();
  });
}
