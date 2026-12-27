// Batch 2 NPC & Guild Overlays (W09, W10, W11, W12, W37).
import { getWorldState, mutateWorld, recordCash } from './state.js';
import { GUILD_RANKS } from '../../data/lore.js';
import { simulateSparringTrial } from './forge-combat.js';
import { playPresentationBanner } from './art-theme.js';
import { queryAcquaintanceDialogues } from './city-life-facts.js';
import { sfx } from '../../audio/sfx.js';

export function mountBranOverlay(layerEl, { onToast, onClose }) {
  let repairHits = 0;

  function render() {
    const s = getWorldState();
    const repaired = s.bran.repaired;
    const assigned = s.bran.assignedWeaponId ? s.items[s.bran.assignedWeaponId] : null;
    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';

    if (!repaired) {
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="布兰的断剑首单">
          <div class="sheet-head">
            <h2>布兰·石肩 · 断剑修补首单</h2>
            <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
          </div>
          <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 8px">
            “${s.smith.name}老板，我这把旧重剑赶麦车时磕断了！帮我敲三锤接上，工钱 <b>15 金</b>，我还替你用车板削一块写你名字的新招牌！”
          </p>
          <p style="font-size:11.5px;color:#744b2a;margin:0 0 10px">
            本单与莉雅的白羽定制单完全独立；修好后布兰会付一次工钱、挂牌并走出店铺，重复交谈不会重复收费。
          </p>
          <div class="row">
            <button type="button" class="btn btn-gold grow" id="btn-bran-hit">🔨 挥锤接剑（${repairHits}/3）</button>
            <button type="button" class="btn btn-wood btn-sm" id="ov-dismiss">稍后再修</button>
          </div>
        </section>
      `;
    } else {
      const branReaction = s.westCart.cleared
        ? (s.westCart.escortActual === 'bran'
          ? `「西桥第 ${s.westCart.tripNo} 车麦那回硬是让咱们护过去了，绳子一断车轮就滚起来，痛快！」`
          : `「听商队说西桥第 ${s.westCart.tripNo} 车麦已经由${s.westCart.escortActual === 'lea' ? '莉雅' : s.smith.name}护通了，北路跑车踏实多了。」`)
        : (s.westCart.discovered ? `「听说西桥南岸卡了第 ${s.westCart.tripNo} 车麦，要我搭把手就喊我同行或先去桥头盯车。」` : '');
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="与布兰交谈">
          <div class="sheet-head">
            <h2>布兰·石肩 · 驮队护卫</h2>
            <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
          </div>
          <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 8px" id="bran-reaction-speech">
            “${s.smith.name}掌柜，招牌「${s.smith.name}铁匠铺」挂得结结实实！当前我手里拿的是：<b>${assigned ? `${assigned.customName ? `${assigned.customName}（${assigned.label}）` : assigned.label}（${assigned.makerMark}）` : '修好的默认旧重剑'}</b>。”
            ${branReaction ? `<br><span style="color:#1b5a2e">${branReaction}</span>` : ''}
          </p>
          <p style="font-size:11.5px;color:#744b2a;margin:0 0 10px">
            修剑工钱（15 金）已结清一次，不会重复付款。可以邀我同行护路，或让我先去西桥盯麦车。
          </p>
          <div class="row">
            <button type="button" class="btn ${s.bran.following ? 'btn-wood' : 'btn-teal'} grow" id="btn-bran-follow">
              ${s.bran.following ? '让布兰先留在原处' : '邀布兰同行护路'}
            </button>
            <button type="button" class="btn btn-gold btn-sm" id="btn-bran-bridge">派去西桥盯车</button>
            <button type="button" class="btn btn-wood btn-sm" id="ov-dismiss">关闭</button>
          </div>
        </section>
      `;
    }

    const close = () => {
      sfx.tap();
      layerEl.hidden = true;
      layerEl.innerHTML = '';
      onClose?.();
    };
    layerEl.querySelector('#ov-close')?.addEventListener('click', close);
    layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);

    layerEl.querySelector('#btn-bran-hit')?.addEventListener('click', () => {
      repairHits += 1;
      sfx.hammer(0.65 + repairHits * 0.1);
      if (repairHits >= 3) {
        const entry = recordCash(15, 'bran_repair', '布兰断剑修补工钱（首单）', 'bran-repair-once');
        mutateWorld((st) => {
          st.bran.repaired = true;
          st.bran.repairFeePaid = true;
          if (entry) st.bran.repairLedgerId = entry.id;
          st.smith.signboardHung = true;
          st.bran.state = 'walking';
          st.bran.x = 340;
          st.bran.y = 206;
          if (!st.notebook.memories.some((m) => m.id === 'mem-bran-repair')) {
            st.notebook.memories.push({ id: 'mem-bran-repair', who: '布兰', text: '在铺内三锤接好断重剑，顺手用车板削挂起店铺新招牌。' });
          }
          if (!st.notebook.contributions.some((c) => c.id === 'contrib-bran-01')) {
            st.notebook.contributions.push({ id: 'contrib-bran-01', org: '晨曦驮队', text: '修补护卫布兰的旧重剑（首单 15 金）' });
          }
        });
        sfx.coin();
        onToast?.(`布兰断剑修好！实收 15 金，招牌「${getWorldState().smith.name}铁匠铺」已挂起`);
        close();
      } else {
        render();
      }
    });

    layerEl.querySelector('#btn-bran-follow')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        st.bran.following = !st.bran.following;
        if (st.bran.following) {
          st.bran.state = 'following';
          st.bran.x = st.location.overworldPos.x - 36;
          st.bran.y = st.location.overworldPos.y + 24;
        } else {
          st.bran.state = 'atSquare';
        }
      });
      onToast?.(getWorldState().bran.following ? '布兰加入同行！你继续控制掌柜移动' : '布兰暂离队伍，回到王都广场');
      close();
    });

    layerEl.querySelector('#btn-bran-bridge')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        st.bran.following = false;
        st.bran.state = 'atBridge';
        st.bran.x = 512;
        st.bran.y = 2328;
      });
      onToast?.('布兰已动身去西桥守候麦车！');
      close();
    });
  }

  render();
}

export function mountNoraOverlay(layerEl, { onToast, onClose }) {
  let bracerHits = 0;

  function render() {
    const s = getWorldState();
    mutateWorld((st) => { st.guild.noraMet = true; });
    const rank = GUILD_RANKS[s.guild.rank] || GUILD_RANKS.D;
    const shopName = `${s.smith.name}铁匠铺`;
    const gb = s.social.guardBracer;
    const sg = s.social.smallGuild;
    const canOfferBracer = !gb.done && (s.forge.firstIronDone || s.bran.repaired || s.guild.rank !== 'D');
    const noraDlg = queryAcquaintanceDialogues(s).nora;

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="公会书记诺拉">
        <div class="sheet-head">
          <h2>公会书记 · 诺拉</h2>
          <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
        </div>
        <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 8px" id="nora-world-speech">
          “欢迎来到冒险者公会，<b>${s.smith.name}</b>掌柜！你的营业执照「<b>${shopName}</b>」已经登记在案（当前原型评级：<b>${rank.title}</b>）。”
          ${noraDlg.line ? `<br><span id="nora-citylife-line" style="color:#145850">“${noraDlg.line}”</span>` : ''}
        </p>
        <div style="padding:7px 9px;border-radius:7px;background:rgba(56,33,21,0.08);border:1px solid rgba(90,54,28,0.24);font-size:11.5px;color:#4b2b16;margin-bottom:8px">
          <b>近期实绩与去向（可随时自由改道）：</b><br>
          • 目标：${rank.nextQuest.name}（找${rank.nextQuest.who} · ${rank.nextQuest.where}）<br>
          ${s.westCart.cleared ? `• 商路简报：西桥第 ${s.westCart.tripNo} 车麦已由<b>${s.westCart.escortActual === 'lea' ? '莉雅' : s.westCart.escortActual === 'bran' ? '布兰' : s.smith.name}</b>护通。<br>` : ''}
          ${s.social.whiteFeatherReferred ? `• 白羽引荐：白羽游侠队已递交试刀会引荐函，可向格雷文会长报到。<br>` : ''}
          • <b>${sg.name}（小公会成长 Tier ${sg.growthTier}）</b>：${sg.bigGuildCoopDone
            ? '✅ 已完成大公会合作试单（个人评级与小公会成长分开记录）'
            : sg.bigGuildInvited
              ? '✅ 已履约订金续单并获大公会合作邀请（可向格雷文或在柜台接单/推辞）'
              : sg.depositUnlocked
                ? '✅ 首批巡防单已签收，柜台已真实开通「互助订金单」（预收 35 金订金，履约后获大公会引荐）'
                : '可在铁匠铺柜台切至「铁炉互助会」首批巡防单起步（角色评级与公会成长分开记录）'}
        </div>

        <!-- C10: If player met Greven at Royal Steps and hasn't accepted Nora's lantern sketch yet, offer it right here too! -->
        ${s.chapter1?.grevenAsked && !s.chapter1?.noraDrawnMap ? `
          <div id="nora-ch1-lamp-box" style="padding:7px 9px;border-radius:7px;background:#fff4d8;border:1.5px solid #c67c22;font-size:11.5px;color:#5a3210;margin-bottom:8px">
            <b>🕯️ 诺拉悄悄递回背面画着小灯的退单（可选线索）</b><br>
            “大公会讲究整车担保，若想先凭手艺接活，公会东墙外街灯小巷的面包房后屋有盏小灯，梅芙认实货。”
            <div class="row" style="gap:5px;margin-top:5px">
              <button type="button" class="btn btn-teal btn-sm grow" id="nora-ch1-take-lamp">收下小灯路引（标出街灯小巷）</button>
              <button type="button" class="btn btn-wood btn-sm" id="nora-ch1-skip-lamp">不必了，自己逛</button>
            </div>
          </div>
        ` : ''}

        <!-- F28: Natural Armor Unlock via Short City Guard Bracer Repair Commission (deferrable; hidden before first craft!) -->
        ${canOfferBracer ? `
          <div id="nora-bracer-box" style="padding:7px 9px;border-radius:7px;background:#eaf4ee;border:1.5px solid #166a62;font-size:11.5px;color:#114e47;margin-bottom:8px">
            <b>🛡️ 城卫短委托 · 铆修护臂（自然解锁防具基础，可随时延后）</b><br>
            北门城卫的铜扣护臂松了，顺手敲三锤修好即可领 <b>+25 金</b> 并入门防具修造${gb.deferred ? '（之前已延后，随时可学）' : ''}。
            <div class="row" style="gap:5px;margin-top:5px">
              <button type="button" class="btn btn-teal btn-sm grow" id="nora-bracer-hit">🔨 铆紧城卫护臂 (${bracerHits}/3)</button>
              <button type="button" class="btn btn-wood btn-sm" id="nora-bracer-defer">以后再学</button>
            </div>
          </div>
        ` : (gb.done ? `
          <div style="padding:6px 8px;border-radius:6px;background:#dff0dc;font-size:11.5px;color:#1b5a2e;margin-bottom:8px">
            ✅ 已完成城卫修护臂短委托，防具基础已解锁（可在行囊兵器架查看城卫铜扣护臂）。
          </div>
        ` : '')}

        <div class="row">
          <button type="button" class="btn btn-gold grow" id="ov-dismiss">知道了 · 自由行动</button>
        </div>
      </section>
    `;

    const close = () => {
      sfx.tap();
      layerEl.hidden = true;
      layerEl.innerHTML = '';
      onClose?.();
    };
    layerEl.querySelector('#ov-close')?.addEventListener('click', close);
    layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);

    layerEl.querySelector('#nora-bracer-defer')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => { st.social.guardBracer.deferred = true; });
      onToast?.('已暂缓防具学习，后续随时可找诺拉接修护臂短单');
      render();
    });

    layerEl.querySelector('#nora-ch1-take-lamp')?.addEventListener('click', () => {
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
            text: '在退单背面画了一盏小灯与两条巷子，指路去东侧街灯小巷的面包房后屋。',
          });
        }
      });
      onToast?.('已记下诺拉画的小灯路引，可自由绕行前往街灯小巷');
      render();
    });

    layerEl.querySelector('#nora-ch1-skip-lamp')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => { st.chapter1.noraDeclined = true; });
      onToast?.('已婉拒指路，随时可自己沿着巷子走');
      render();
    });

    layerEl.querySelector('#nora-bracer-hit')?.addEventListener('click', () => {
      bracerHits += 1;
      sfx.hammer(0.6 + bracerHits * 0.1);
      if (bracerHits >= 3) {
        const cash = recordCash(25, 'guard_bracer_repair', '城卫铜扣护臂铆修工钱（防具入门）', 'guard-bracer-01');
        mutateWorld((st) => {
          st.forge.armorUnlocked = true;
          st.social.guardBracer.done = true;
          st.social.guardBracer.deferred = false;
          if (!st.social.armorItems.some((a) => a.id === 'arm-guard-bracer')) {
            st.social.armorItems.push({ id: 'arm-guard-bracer', name: '城卫铜扣护臂（习作）', def: 12, makerMark: `${st.smith.name}·${st.smith.makerMark}` });
          }
          if (!st.notebook.contributions.some((c) => c.id === 'contrib-guard-01')) {
            st.notebook.contributions.push({ id: 'contrib-guard-01', org: '晨曦城卫队', text: '铆修城卫铜扣护臂，开启基础防具修造资格' });
          }
        });
        if (cash) sfx.coin();
        onToast?.('护臂修好！获得 +25 金并自然解锁基础防具');
      }
      render();
    });
  }

  render();
}

export function mountGrevenOverlay(layerEl, { onToast, onClose }) {
  let lastTrial = null;

  function render() {
    const s = getWorldState();
    const shopName = `${s.smith.name}铁匠铺`;
    const rank = GUILD_RANKS[s.guild.rank] || GUILD_RANKS.D;
    const canC = s.guild.rank === 'D' && (s.village.miraSigned || s.westCart.cleared);
    const canB = s.guild.rank === 'C' && s.westCart.cleared;
    const trial = s.social.sparringTrial;
    const canTrial = s.social.whiteFeatherReferred || s.westCart.cleared || s.forge.forgeCount >= 1;
    const eqSword = s.items[s.smith.equippedWeaponId];
    const grevenDlg = queryAcquaintanceDialogues(s).greven;

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="会长格雷文">
        <div class="sheet-head">
          <h2>冒险者公会会长 · 格雷文（${rank.title}）</h2>
          <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
        </div>
        <p style="font-family:var(--serif);font-size:13.5px;font-weight:700;color:#381e10;margin:0 0 4px">
          ${rank.grevenQuote(shopName)}
        </p>
        <p style="font-size:11.5px;color:#6c482b;margin:0 0 8px">
          动作反应（${rank.inkStyle}）：${rank.grevenAction}
        </p>
        ${grevenDlg.hasWorkMemory ? `
          <p id="greven-work-memory" style="font-size:12px;color:#114a44;padding:6px 8px;border-radius:6px;background:rgba(22,106,98,0.1);border:1px solid rgba(22,106,98,0.35);margin:0 0 8px;line-height:1.45">
            “${grevenDlg.line}”
          </p>
        ` : ''}
        <div style="font-size:11.5px;color:#4a2b17;margin-bottom:8px;padding:7px 8px;border-radius:6px;background:rgba(56,33,21,0.08)" id="greven-event-summary">
          实绩核对（角色评级与制造品级、小公会成长分开记录）：<br>
          • 风车溪村米拉签收：<b>${s.village.miraSigned ? '✅ 已完成' : '未完成'}</b> ｜ 西桥第 ${s.westCart.tripNo} 车通车：<b>${s.westCart.cleared ? `✅ 已通车（实际护车：${s.westCart.escortActual === 'lea' ? '莉雅' : s.westCart.escortActual === 'bran' ? '布兰' : s.smith.name}）` : '未完成'}</b><br>
          ${s.social.whiteFeatherReferred ? `• 白羽游侠队引荐：<b>✅ 莉雅返修原剑后已正式递函引荐参加试刀会</b><br>` : ''}
          • ${s.social.smallGuild.name}（Tier ${s.social.smallGuild.growthTier}）：<b>${s.social.smallGuild.bigGuildCoopDone
            ? '✅ 大公会合作试单已完成'
            : s.social.smallGuild.bigGuildInvited
              ? '✅ 已完成订金续单并获大公会合作邀请'
              : s.social.smallGuild.depositUnlocked
                ? '已开订金续单（完成订金单后开启大公会合作）'
                : '待履约小公会首批巡防单'}</b>
        </div>

        <!-- R18 Stage 2 -> 3: Real Acceptable & Refusable Big Guild Cooperation Commission (ONLY after real deposit order!) -->
        ${s.social.smallGuild.bigGuildInvited && !s.social.smallGuild.bigGuildCoopDone ? `
          <div id="greven-big-coop-box" style="padding:7px 9px;border-radius:7px;background:#eef5f2;border:1.5px solid #166a62;font-size:11.5px;color:#114a44;margin-bottom:8px">
            <b>🏛️ 晨曦大公会合作试单 · 护路钢刃（可接可推辞，零惩罚）</b><br>
            ${s.social.smallGuild.name}在订金续单履约后推荐了你。条件：单手剑 · 重 11–15 · 精钢 ≥ 3 · 186 金（皮柄 +22 金）。<br>
            当前状态：<b>${s.social.smallGuild.bigGuildCoopAccepted ? '✅ 已接受（可回铺柜台「大公会合作」页交剑）' : s.social.smallGuild.bigGuildCoopDeclined ? '已暂辞（随时可重接）' : '待决定'}</b>
            <div class="row" style="gap:5px;margin-top:5px">
              <button type="button" class="btn btn-teal btn-sm grow" id="greven-big-coop-accept" ${s.social.smallGuild.bigGuildCoopAccepted ? 'disabled' : ''}>${s.social.smallGuild.bigGuildCoopAccepted ? '✅ 已接下合作试单' : '接受大公会合作试单'}</button>
              <button type="button" class="btn btn-wood btn-sm" id="greven-big-coop-decline">推辞（零惩罚）</button>
            </div>
          </div>
        ` : ''}

        <!-- F26: White Feather Referral & Guild Sparring Trial (Refusable, Loss Clue, Idempotent First-Win Reward!) -->
        ${canTrial ? `
          <div id="greven-trial-box" style="padding:7px 9px;border-radius:7px;background:#fff4d8;border:1.5px solid #b57c32;font-size:11.5px;margin-bottom:8px">
            <b>⚔️ 公会试刀会（${s.social.whiteFeatherReferred ? '白羽游侠队引荐' : '自由报名'} · 达标线 680 伤）</b><br>
            当前出战佩剑：<b>${eqSword ? (eqSword.customName || eqSword.label) : '无剑'}</b> ｜ 战绩：${trial.won ? '✅ 已首胜（式样与 60 金仅奖一次）' : `已试 ${trial.attempts} 场`}
            ${trial.lastClue ? `<div id="greven-trial-clue" style="color:#8f2518;margin-top:3px">💡 改进线索：${trial.lastClue}</div>` : ''}
            ${lastTrial ? `<div style="color:#185445;margin-top:3px">本场实测：出手 ${lastTrial.hits} 次 / 暴击 ${lastTrial.crits} / 总伤 <b>${lastTrial.totalDamage}</b> / 余耐久 ${lastTrial.remainingDurability}</div>` : ''}
            <div class="row" style="gap:5px;margin-top:5px">
              <button type="button" class="btn btn-gold btn-sm grow" id="greven-trial-run">⚔️ 携佩剑参加试刀会</button>
              ${!trial.won ? `<button type="button" class="btn btn-wood btn-sm" id="greven-trial-decline">婉拒参赛</button>` : ''}
            </div>
          </div>
        ` : ''}

        <div class="row">
          ${canC ? `<button type="button" class="btn btn-gold grow" id="btn-guild-up-c">晋升 C 级授印（换墨水描黑）</button>` : ''}
          ${canB ? `<button type="button" class="btn btn-gold grow" id="btn-guild-up-b">晋升 B 级护路（搬凳付订金）</button>` : ''}
          <button type="button" class="btn btn-wood btn-sm" id="ov-dismiss">离开柜台</button>
        </div>
      </section>
    `;

    const close = () => {
      sfx.tap();
      layerEl.hidden = true;
      layerEl.innerHTML = '';
      onClose?.();
    };
    layerEl.querySelector('#ov-close')?.addEventListener('click', close);
    layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);

    layerEl.querySelector('#greven-big-coop-accept')?.addEventListener('click', () => {
      sfx.stamp();
      mutateWorld((st) => {
        st.social.smallGuild.bigGuildCoopAccepted = true;
        st.social.smallGuild.bigGuildCoopDeclined = false;
      });
      onToast?.('已接下大公会合作试单！回铺柜台切至「大公会合作」即可领票交剑');
      render();
    });

    layerEl.querySelector('#greven-big-coop-decline')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => {
        st.social.smallGuild.bigGuildCoopAccepted = false;
        st.social.smallGuild.bigGuildCoopDeclined = true;
        if (st.forge.activeOrderSlip?.orderId === 'order-big-guild-coop-01') {
          st.forge.activeOrderSlip = null;
        }
      });
      onToast?.('已推辞大公会合作试单（零惩罚，随时可再来重接）');
      render();
    });

    layerEl.querySelector('#greven-trial-decline')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => { st.social.sparringTrial.declined = true; });
      onToast?.('已婉拒本次试刀会（零惩罚，随时可再来报名）');
      render();
    });

    layerEl.querySelector('#greven-trial-run')?.addEventListener('click', () => {
      const st0 = getWorldState();
      const weapon = st0.items[st0.smith.equippedWeaponId];
      if (!weapon) return;
      sfx.drawSword();
      const res = simulateSparringTrial('smith', weapon, { durationSec: 12, seed: 202612, targetArmor: 8 });
      lastTrial = res;
      const winThreshold = 680;
      const wonNow = res.totalDamage >= winThreshold;
      const firstWin = wonNow && !st0.social.sparringTrial.rewardClaimed;

      if (firstWin) {
        recordCash(60, 'sparring_first_win', `公会试刀会首胜赏金（出战：${weapon.customName || weapon.label}）`, 'sparring-trial-win-01');
      }
      mutateWorld((st) => {
        st.social.sparringTrial.attempts += 1;
        st.social.sparringTrial.declined = false;
        st.notebook.trials.unshift({ ...res, at: Date.now() });
        if (wonNow) {
          st.social.sparringTrial.won = true;
          st.social.sparringTrial.lastClue = null;
          if (firstWin) {
            st.social.sparringTrial.rewardClaimed = true;
            if (!st.notebook.known.includes('mithril_light_sword')) st.notebook.known.push('mithril_light_sword');
            if (!st.notebook.contributions.some((c) => c.id === 'contrib-trial-01')) {
              st.notebook.contributions.push({ id: 'contrib-trial-01', org: '晨曦冒险者公会', text: `携「${weapon.customName || weapon.label}」赢得试刀会（总伤 ${res.totalDamage}）` });
            }
          }
        } else {
          st.social.sparringTrial.lastClue = `本场总伤 ${res.totalDamage}（需 ≥ ${winThreshold}）：建议换入更多精钢/秘银并在铁砧完成「精磨开刃」提升锋利与暴击后再战！`;
        }
      });

      if (firstWin) {
        sfx.bell();
        onToast?.('试刀会首胜！获颁「秘银轻剑」式样与 +60 金赏金（复赛不再重复发奖）');
      } else if (wonNow) {
        onToast?.(`试刀会再胜（总伤 ${res.totalDamage}）！首胜奖励已领过，不重复发放`);
      } else {
        sfx.warn();
        onToast?.(`试刀暂负（总伤 ${res.totalDamage} < ${winThreshold}），格雷文已给出改进线索`);
      }
      render();
    });

    layerEl.querySelector('#btn-guild-up-c')?.addEventListener('click', () => {
      sfx.stamp();
      mutateWorld((st) => { st.guild.rank = 'C'; st.guild.promotedC = true; });
      onToast?.('格雷文换用墨水描黑你的店名，晋升 C 级授印！');
      render();
    });
    layerEl.querySelector('#btn-guild-up-b')?.addEventListener('click', () => {
      sfx.bell();
      mutateWorld((st) => { st.guild.rank = 'B'; st.guild.promotedB = true; });
      playPresentationBanner('chapterSignoff', {
        title: `${shopName} · 晋升 B 级护路名店`,
        subtitle: '格雷文搬凳致谢并开放订金，铁匠街七号正式在北境立下口碑',
      }, { reduceFlash: getWorldState().settings.reduceFlash, skipAnim: getWorldState().settings.skipAnim });
      onToast?.('格雷文搬凳致谢并开放订金，晋升 B 级护路！');
      render();
    });
  }
  render();
}

export function mountLeaWorldOverlay(layerEl, { onToast, onClose }) {
  const s = getWorldState();
  const sword = s.lea.deliveredItemId ? s.items[s.lea.deliveredItemId] : null;
  layerEl.hidden = false;
  layerEl.className = 'overlay-layer';
  layerEl.innerHTML = `
    <section class="parchment" role="dialog" aria-modal="true" aria-label="路上偶遇莉雅">
      <div class="sheet-head">
        <h2>白羽游侠 · 莉雅</h2>
        <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
      </div>
      <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 8px">
        “${s.smith.name}掌柜！我正带着你交的「<b>${sword ? (sword.customName ? `${sword.customName}（${sword.label}）` : sword.label) : '佩剑'}</b>」（炉印：${sword ? sword.makerMark : '—'}）往西桥赶路。要一起同行吗？”
      </p>
      <div class="row">
        ${s.lea.state === 'walkingToBridge' ? `
          <button type="button" class="btn btn-teal grow" id="btn-lea-follow">
            ${s.lea.followingPlayer ? '中途离队 · 让莉雅自己先走' : '与莉雅同行前往西桥'}
          </button>
        ` : ''}
        <button type="button" class="btn btn-wood btn-sm" id="ov-dismiss">继续走</button>
      </div>
    </section>
  `;
  const close = () => {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  };
  layerEl.querySelector('#ov-close')?.addEventListener('click', close);
  layerEl.querySelector('#ov-dismiss')?.addEventListener('click', close);
  layerEl.querySelector('#btn-lea-follow')?.addEventListener('click', () => {
    sfx.select();
    mutateWorld((st) => { st.lea.followingPlayer = !st.lea.followingPlayer; });
    onToast?.(getWorldState().lea.followingPlayer ? '莉雅正跟随你一同走往西桥！' : '莉雅已离队，沿大路自行前往西桥');
    close();
  });
}
