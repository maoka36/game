// C09–C12: Optional Chapter 1 《没有人签字》 & Dawn Capital Street District Overlays.
// STRICT GUARANTEES:
//   - Always optional, skippable, refusable, and non-blocking (never blocks D->C->B, forging, selling, or outing).
//   - High-rank / veteran saves skip inappropriate cold shoulder automatically.
//   - Reuses existing `social.smallGuild` & `order-small-guild-01` — NEVER invents fake money rewards or unapproved recipes,
//     NEVER renames or merges factions, and NEVER duplicates memories/triggers on reload or backtrack!

import { getWorldState, mutateWorld } from './state.js';
import { playPresentationBanner } from './art-theme.js';
import { sfx } from '../../audio/sfx.js';

function isVeteranSave(s) {
  return Boolean(
    s.guild.rank !== 'D'
    || s.westCart.cleared
    || (s.social?.smallGuild?.growthTier || 0) >= 1
    || s.social?.smallGuild?.smallOrderDone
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

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';

    if (veteran && !c1.grevenAsked) {
      mutateWorld((st) => {
        st.chapter1.skippedForVeteran = true;
        if (!st.map.visited.includes('royalGuild')) st.map.visited.push('royalGuild');
      });
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="金狮皇家公会门前">
          <div class="sheet-head">
            <h2>金狮皇家公会门前 · 格雷文致意</h2>
            <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
          </div>
          <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 10px" id="ch1-veteran-speech">
            “<b>${shopName}</b>的名号早已在王都传开（当前评级 <b>${s.guild.rank} 级</b>${s.westCart.cleared ? ' · 西桥已通车' : ''}）。直接进大厅议事便是，无需再站门阶排候补簿。”
          </p>
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="ov-dismiss">颔首致意 · 自由行动</button>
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
          <div class="row">
            <button type="button" class="btn btn-wood grow" id="ov-dismiss">离开门阶（自由行动）</button>
          </div>
        ` : `
          <p style="font-size:12.5px;color:#5c371d;line-height:1.5;margin:0 0 6px">${branRecordTxt}</p>
          <p style="font-size:13px;color:#381e10;line-height:1.55;margin:0 0 8px;padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.08)" id="ch1-greven-speech">
            格雷文翻了半页名册，抬眼问得极平静：<br>
            <b>“修一把断剑不算难。可若是一车刀的返修，出了岔子谁来担保？”</b><br>
            说罢，他只用铅笔把「${shopName}」轻轻写在候补簿边缘，将一张未签字的退单递回你手里。
          </p>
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

/** C11 & C12: Bakery Backroom in Streetlamp Alley — Maeve & the worn axle pin -> connects to existing `social.smallGuild`! */
export function mountMaeveBakeryOverlay(layerEl, { onToast, onClose }) {
  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function render() {
    const s = getWorldState();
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

    const cur = getWorldState();
    const sg = cur.social.smallGuild;
    const c1 = cur.chapter1;
    const sgReceipt = cur.receipts.find((r) => r.orderId === 'order-small-guild-01');
    const proofNo = c1.smallGuildProofReceiptNo || sgReceipt?.receiptNo || null;
    const selfFound = !c1.noraDrawnMap;

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="街灯小巷 · 面包房后屋梅芙">
        <div class="sheet-head">
          <h2>面包房后屋 · 梅芙（街灯联络点）</h2>
          <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
        </div>

        ${sg.smallOrderDone ? `
          <div id="ch1-maeve-completed" style="padding:8px 9px;border-radius:7px;background:#dff0dc;border:1.5px solid #247039;font-size:12.5px;color:#1b5a2e;margin-bottom:8px;line-height:1.5">
            ✦ <b>门口已挂起街灯铁徽</b>${proofNo ? `（可追溯收据 <code>${proofNo}</code>）` : ''}！<br>
            梅芙笑道：“你的活已经在互助会（<b>${sg.name} · Tier ${sg.growthTier}</b>）里立住名声啦，老规矩绝不重复签首单，后续订金续单与合作都照旧在铺内柜台走账。”
          </div>
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="ov-dismiss">寒暄告辞（自由行动）</button>
          </div>
        ` : `
          <p style="font-size:12.5px;color:#5a371e;margin:0 0 6px;line-height:1.45">
            ${selfFound ? '你没找人问路，顺着巷子里的暖光自己摸到了面包房后屋。' : '顺着诺拉在退单背面画的小灯与两条巷子，你找到了面包房后屋。'}
          </p>
          <p style="font-size:13px;color:#381e10;line-height:1.55;margin:0 0 8px;padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.08)" id="ch1-maeve-speech">
            梅芙擦了擦手上的面粉，从围裙兜里摸出一根<b>磨得发亮的旧轴销</b>放上木桌：<br>
            “大公会嫌小铺没担保，可街坊手里的活从不等人。先不急着碰这种精细轴销，愿不愿意从我们联络点对接的<b>「${sg.name}」首批巡防剑试单</b>做起？回你铺里柜台就能接票、实打实算账。”
          </p>
          <div style="font-size:11.5px;color:#6c4524;margin-bottom:8px">
            当前状态：<b>${c1.maeveDecision === 'guided_small_guild' ? '✅ 已对接铺内柜台「铁炉互助会」首单' : c1.maeveDecision === 'deferred' ? '已暂缓（随时可来确认）' : '尚未决定'}</b>
          </div>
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
