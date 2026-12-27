// Batch 2 NPC & Guild Overlays (W09, W10, W11, W12, W37).
import { getWorldState, mutateWorld, recordCash } from './state.js';
import { GUILD_RANKS } from '../../data/lore.js';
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
      layerEl.innerHTML = `
        <section class="parchment" role="dialog" aria-modal="true" aria-label="与布兰交谈">
          <div class="sheet-head">
            <h2>布兰·石肩 · 驮队护卫</h2>
            <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
          </div>
          <p style="font-size:13px;color:#4a2b17;line-height:1.55;margin:0 0 8px">
            “${s.smith.name}掌柜，招牌「${s.smith.name}铁匠铺」挂得结结实实！当前我手里拿的是：<b>${assigned ? `${assigned.label}（${assigned.makerMark}）` : '修好的默认旧重剑'}</b>。”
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
  const s = getWorldState();
  mutateWorld((st) => { st.guild.noraMet = true; });
  const rank = GUILD_RANKS[s.guild.rank] || GUILD_RANKS.D;
  const shopName = `${s.smith.name}铁匠铺`;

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
      </p>
      <div style="padding:8px 9px;border-radius:7px;background:rgba(56,33,21,0.08);border:1px solid rgba(90,54,28,0.24);font-size:12px;color:#4b2b16;margin-bottom:10px">
        <b>下一处推荐去向（可随时自由改道）：</b><br>
        • 目标：${rank.nextQuest.name}<br>
        • 找谁：${rank.nextQuest.who}<br>
        • 去哪：${rank.nextQuest.where}
      </div>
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
}

export function mountGrevenOverlay(layerEl, { onToast, onClose }) {
  function render() {
    const s = getWorldState();
    const shopName = `${s.smith.name}铁匠铺`;
    const rank = GUILD_RANKS[s.guild.rank] || GUILD_RANKS.D;
    // W37: Events can be completed in ANY order; earlier completed milestones retroactively unlock without deadlock!
    const canC = s.guild.rank === 'D' && (s.village.miraSigned || s.westCart.cleared);
    const canB = s.guild.rank === 'C' && s.westCart.cleared;

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="会长格雷文">
        <div class="sheet-head">
          <h2>冒险者公会会长 · 格雷文（${rank.title}）</h2>
          <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
        </div>
        <p style="font-family:var(--serif);font-size:14px;font-weight:700;color:#381e10;margin:0 0 5px">
          ${rank.grevenQuote(shopName)}
        </p>
        <p style="font-size:12px;color:#6c482b;margin:0 0 10px">
          动作反应（${rank.inkStyle}）：${rank.grevenAction}
        </p>
        <div style="font-size:12px;color:#4a2b17;margin-bottom:10px;padding:7px 8px;border-radius:6px;background:rgba(56,33,21,0.08)">
          实绩核对（乱序完成均自动补记）：<br>
          • 风车溪村米拉签收：<b>${s.village.miraSigned ? '✅ 已完成' : '未完成'}</b><br>
          • 西桥麦车通车凭据：<b>${s.westCart.cleared ? `✅ 已通车（护送：${s.westCart.escortActual === 'lea' ? '莉雅' : '布兰'}）` : '未完成'}</b>
        </div>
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
    layerEl.querySelector('#btn-guild-up-c')?.addEventListener('click', () => {
      sfx.stamp();
      mutateWorld((st) => { st.guild.rank = 'C'; st.guild.promotedC = true; });
      onToast?.('格雷文换用墨水描黑你的店名，晋升 C 级授印！');
      render();
    });
    layerEl.querySelector('#btn-guild-up-b')?.addEventListener('click', () => {
      sfx.bell();
      mutateWorld((st) => { st.guild.rank = 'B'; st.guild.promotedB = true; });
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
        “${s.smith.name}掌柜！我正带着你交的「<b>${sword ? sword.label : '佩剑'}</b>」（炉印：${sword ? sword.makerMark : '—'}）往西桥赶路。要一起同行吗？”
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
