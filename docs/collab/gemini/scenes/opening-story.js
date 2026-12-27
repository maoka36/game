// Batch 4 (G13–G16): From Opening Shop to First Regular Customer
// - G13: Guild License with cel-shaded Male/Female smiths, 24+24 preset names, paging (preserves selected), per-gender memory, random, wax stamp -> Nora greets by exact name
// - G14: Old Shop, Bran's broken sword, quick 3-hammer repair (act first, hint only when needed), first carved signboard, separate record from Lea's custom order
// - G15: Single-finger journey North Gate -> Wheat Field -> Windmill Creek Village; safe-slot prompt ONLY upon picking first valuable item; Mira signs & windmill resumes spinning -> 6 steel -> return choice (White Feather order vs keep for self/Bran)
// - G16: Guild D -> C -> B simulated progression & Greven's evolving reactions (pencil -> ink -> deposit) + next quest who/where linking back to both West Bridge routes

import { getState, updateState } from '../data/store.js';
import { CANDIDATE_NAMES, GUILD_RANKS } from '../data/lore.js';
import { renderSmithPortraitSVG, drawBranCanvas } from '../art/characters.js';
import { sfx } from '../audio/sfx.js';

let storyRaf = null;

export function stopOpeningStoryLoop() {
  if (storyRaf) {
    cancelAnimationFrame(storyRaf);
    storyRaf = null;
  }
}

export function mountOpeningStoryScene(container, hooks = {}) {
  stopOpeningStoryLoop();
  const { showToast, navigate, initialTab } = hooks;

  const s0 = getState();
  // Tabs: 'license' (G13) | 'oldshop' (G14) | 'village' (G15) | 'guild' (G16)
  const savedSub = initialTab || (s0.scene === 'opening-story' ? s0.subTab : null);
  let tab = ['license', 'oldshop', 'village', 'guild'].includes(savedSub)
    ? savedSub
    : (s0.smith.licensed ? 'oldshop' : 'license');
  let noraGreeting = s0.smith.licensed;

  // G14 Old Shop quick repair state (act first, hint only on hesitation/cooling)
  let shopHits = s0.branRepairRecord ? 3 : 0;
  let shopTemp = 92;
  let shopHint = '';
  let shopTimer = null;

  // G15 Single-finger Meadow -> Windmill Village walk state
  const walk = {
    t: 0,
    progress: s0.village.miraSigned ? 1 : 0, // 0=North Gate, 0.45=Wheat Field/Valuable, 1.0=Windmill Village
    targetProgress: s0.village.miraSigned ? 1 : 0,
    pickedCopperButton: s0.village.safeTipShown || s0.village.miraSigned,
    safeModalOpen: false,
    windmillAngle: 0,
  };

  function clearShopTimer() {
    if (shopTimer) {
      clearInterval(shopTimer);
      shopTimer = null;
    }
  }

  function destroy() {
    stopOpeningStoryLoop();
    clearShopTimer();
  }

  function render() {
    destroy();
    const s = getState();

    container.innerHTML = `
      <div class="scene-pad">
        <div class="subtabs subtabs-4" role="tablist" aria-label="开店序章场景">
          <button type="button" class="subtab ${tab === 'license' ? 'on' : ''}" data-ot="license">1.营业执照</button>
          <button type="button" class="subtab ${tab === 'oldshop' ? 'on' : ''}" data-ot="oldshop">2.旧铺首单</button>
          <button type="button" class="subtab ${tab === 'village' ? 'on' : ''}" data-ot="village">3.北门溪村</button>
          <button type="button" class="subtab ${tab === 'guild' ? 'on' : ''}" data-ot="guild">4.公会D→B</button>
        </div>

        ${tab === 'license' ? renderLicenseHTML(s) : ''}
        ${tab === 'oldshop' ? renderOldShopHTML(s) : ''}
        ${tab === 'village' ? renderVillageHTML(s) : ''}
        ${tab === 'guild' ? renderGuildHTML(s) : ''}
      </div>
    `;

    container.querySelectorAll('[data-ot]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.tap();
        tab = b.getAttribute('data-ot');
        updateState((st) => { st.subTab = tab; });
        render();
      });
    });

    if (tab === 'license') wireLicenseEvents();
    if (tab === 'oldshop') wireOldShopEvents();
    if (tab === 'village') wireVillageEvents();
    if (tab === 'guild') wireGuildEvents();
  }

  // ==================== G13: Guild License ====================
  function renderLicenseHTML(s) {
    const g = s.smith.gender;
    const names = CANDIDATE_NAMES[g];
    const page = g === 0 ? s.smith.malePage : s.smith.femalePage;
    const chosen = g === 0 ? s.smith.maleName : s.smith.femaleName;
    const slice = names.slice(page * 6, page * 6 + 6);

    return `
      <section class="parchment license-sheet" aria-label="手艺人行会营业执照">
        <div class="lic-head">
          <small>晨曦王都 ◆ 手艺人行会（无自由输入 · 预设 24+24 名）</small>
          <h2 class="serif">营 业 执 照</h2>
          <p>兹准持照人接手铁匠街七号旧铺，开炉挂牌。</p>
        </div>

        <div class="gender-pick" role="group" aria-label="选择主角">
          <button type="button" class="gp-card ${g === 0 ? 'on' : ''}" data-gender="0" aria-pressed="${g === 0 ? 'true' : 'false'}">
            <div class="gp-art">${renderSmithPortraitSVG(0)}</div>
            <strong>男主角 · 莱恩系</strong>
            <small>深蓝短发 · 护目镜</small>
          </button>
          <button type="button" class="gp-card ${g === 1 ? 'on' : ''}" data-gender="1" aria-pressed="${g === 1 ? 'true' : 'false'}">
            <div class="gp-art">${renderSmithPortraitSVG(1)}</div>
            <strong>女主角 · 艾拉系</strong>
            <small>铜红高马尾 · 护目镜</small>
          </button>
        </div>

        <div class="name-bar">
          <strong class="serif">选择署名</strong>
          <div class="pager">
            <button type="button" class="pg-btn" id="btn-name-prev" aria-label="上一页">‹</button>
            <span id="lic-page-text">${page + 1} / 4</span>
            <button type="button" class="pg-btn" id="btn-name-next" aria-label="下一页">›</button>
          </div>
          <button type="button" class="rand-btn" id="btn-name-rand">🎲 随机</button>
        </div>

        <div class="name-grid" role="group" aria-label="候选名字列表">
          ${slice.map((nm) => `
            <button type="button" class="name-pill ${nm === chosen ? 'on' : ''}" data-pick-name="${nm}" aria-pressed="${nm === chosen ? 'true' : 'false'}">
              ${nm}
            </button>
          `).join('')}
        </div>

        <div class="signed-line">
          <span>持照人落款</span>
          <strong id="lic-signed-name" data-chosen-name="${chosen}">${chosen}</strong>
          <span style="width:52px" aria-hidden="true"></span>
        </div>

        <div class="action-row" style="margin-top:8px">
          <button type="button" class="btn btn-crimson" style="flex:1" id="btn-stamp-license">
            ${s.smith.licensed ? `重新盖章 · 以「${chosen}」开业` : `盖章开店 · 「${chosen}铁匠铺」`}
          </button>
        </div>

        ${s.smith.licensed ? `<div class="wax-stamp-badge" aria-label="王都准营蜡印">王都<br>准营</div>` : ''}
      </section>

      ${noraGreeting && s.smith.licensed ? `
        <section class="parchment nora-box" aria-label="公会书记诺拉招呼">
          <div class="nora-head">
            <span class="req-tag pref">公会书记 · 诺拉</span>
            <small>单片镜 · 墨渍袖口</small>
          </div>
          <p id="nora-speech">
            “执照蜡印干透啦！欢迎上任，<b>${s.smith.name}</b>掌柜！旧铺刚停了雨，门口已经来了一位扛断剑的客人，快去接第一单吧。”
          </p>
          <div class="action-row" style="margin-top:7px">
            <button type="button" class="btn btn-gold btn-sm" style="flex:1" id="btn-go-oldshop">推门进旧铺 · 见布兰 →</button>
          </div>
        </section>
      ` : ''}
    `;
  }

  function wireLicenseEvents() {
    container.querySelectorAll('[data-gender]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextG = Number(btn.getAttribute('data-gender'));
        sfx.select();
        updateState((st) => {
          st.smith.gender = nextG;
          st.smith.name = nextG === 0 ? st.smith.maleName : st.smith.femaleName;
        });
        render();
      });
    });

    container.querySelector('#btn-name-prev')?.addEventListener('click', () => {
      sfx.tap();
      updateState((st) => {
        if (st.smith.gender === 0) st.smith.malePage = (st.smith.malePage + 3) % 4;
        else st.smith.femalePage = (st.smith.femalePage + 3) % 4;
      });
      // NOTE: paging does NOT alter selected maleName / femaleName! (G13)
      render();
    });

    container.querySelector('#btn-name-next')?.addEventListener('click', () => {
      sfx.tap();
      updateState((st) => {
        if (st.smith.gender === 0) st.smith.malePage = (st.smith.malePage + 1) % 4;
        else st.smith.femalePage = (st.smith.femalePage + 1) % 4;
      });
      render();
    });

    container.querySelector('#btn-name-rand')?.addEventListener('click', () => {
      sfx.select();
      updateState((st) => {
        const g = st.smith.gender;
        const pool = CANDIDATE_NAMES[g];
        const cur = g === 0 ? st.smith.maleName : st.smith.femaleName;
        const candidates = pool.filter((n) => n !== cur);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        const idx = pool.indexOf(pick);
        if (g === 0) {
          st.smith.maleName = pick;
          st.smith.malePage = Math.floor(idx / 6);
        } else {
          st.smith.femaleName = pick;
          st.smith.femalePage = Math.floor(idx / 6);
        }
        st.smith.name = pick;
      });
      render();
    });

    container.querySelectorAll('[data-pick-name]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nm = btn.getAttribute('data-pick-name');
        sfx.select();
        updateState((st) => {
          if (st.smith.gender === 0) st.smith.maleName = nm;
          else st.smith.femaleName = nm;
          st.smith.name = nm;
        });
        render();
      });
    });

    container.querySelector('#btn-stamp-license')?.addEventListener('click', () => {
      sfx.stamp();
      updateState((st) => {
        const nm = st.smith.gender === 0 ? st.smith.maleName : st.smith.femaleName;
        st.smith.name = nm;
        st.smith.licensed = true;
      });
      noraGreeting = true;
      render();
      showToast?.(`营业执照已盖章！诺拉向「${getState().smith.name}」掌柜致意`);
    });

    container.querySelector('#btn-go-oldshop')?.addEventListener('click', () => {
      sfx.tap();
      tab = 'oldshop';
      render();
    });
  }

  // ==================== G14: Old Shop, Bran's Broken Sword & Signboard ====================
  function renderOldShopHTML(s) {
    const done = !!s.branRepairRecord;
    const leaRec = s.deliveryRecord;

    return `
      <section class="parchment order-slip">
        <div class="slip-head-row">
          <strong class="slip-title">铁匠街七号 · 旧铺首单（布兰的断剑）</strong>
          <span class="req-tag ${done ? 'pref' : 'stock'}">${done ? '已挂招牌' : '欠一块招牌'}</span>
        </div>
        <p style="margin-top:6px;font-size:12.5px;color:#4f2e19;line-height:1.5">
          ${done
            ? `门头已经挂起布兰用车板亲手削出的第一块木招牌：<b>「${s.smith.name}铁匠铺」</b>！布兰带着接好的重剑往北门去了。`
            : `雨刚停，红围巾护卫布兰把断剑和一袋轻铁推上柜台：“${s.smith.name}老板，能接吗？我还得赶今天那趟麦车！”`}
        </p>
      </section>

      <!-- Visual Old Shop + Signboard + Broken/Repaired Sword Canvas -->
      <section class="bridge-stage" style="background:#2e1c14">
        <canvas id="oldshop-cv" width="420" height="196" aria-label="旧铁匠铺与布兰的断剑"></canvas>
        <div class="bridge-hud-pill" id="oldshop-hud">
          ${done
            ? `✅ 布兰修剑完成（+15 金试玩数据），招牌「${s.smith.name}铁匠铺」已挂牌！`
            : (shopHint || `直接挥锤接好断口（${shopHits}/3 锤）· 当前炉温 ${Math.round(shopTemp)}°`)}
        </div>
      </section>

      <section class="parchment preview-card">
        ${!done ? `
          <div class="action-row" style="margin-top:0">
            <button type="button" class="btn btn-gold" id="btn-shop-hammer">🔨 挥锤接剑（${shopHits}/3）</button>
            <button type="button" class="btn btn-wood btn-sm" id="btn-shop-warm">🔥 暖炉</button>
          </div>
        ` : `
          <div class="action-row" style="margin-top:0">
            <button type="button" class="btn btn-teal" style="flex:1" id="btn-shop-to-village">跟布兰出北门 → 麦田与风车溪村</button>
            <button type="button" class="btn btn-wood btn-sm" id="btn-shop-replay">重温首单</button>
          </div>
        `}

        <!-- Explicit separation of Bran's repair record vs Lea's custom order record (G14) -->
        <div class="dual-records">
          <div class="rec-mini" data-record="bran">
            <strong>布兰修剑记录（独立）</strong>
            <small>${s.branRepairRecord
              ? `已修好 · ${s.branRepairRecord.makerMark} · 实收 ${s.branRepairRecord.fee} 金（招牌已挂）`
              : '待修断剑（尚无记录）'}</small>
          </div>
          <div class="rec-mini" data-record="lea">
            <strong>莉雅定制记录（独立）</strong>
            <small>${leaRec
              ? `已成交 · ${leaRec.label} · ${leaRec.paidGold} 金（收据 ${leaRec.receiptNo}）`
              : '尚未成交（空记录）'}</small>
          </div>
        </div>
      </section>
    `;
  }

  function wireOldShopEvents() {
    const cv = container.querySelector('#oldshop-cv');
    const ctx = cv ? cv.getContext('2d') : null;
    const s0 = getState();

    // Gentle cooling while actively repairing -> triggers hint ONLY when encountering difficulty (G14)!
    if (!s0.branRepairRecord) {
      shopTimer = setInterval(() => {
        shopTemp = Math.max(38, shopTemp - 4);
        if (shopTemp < 62 && !shopHint) {
          shopHint = '提示：火暗了，点「暖炉」暖一下再敲更顺手！';
          const hud = container.querySelector('#oldshop-hud');
          if (hud) hud.textContent = shopHint;
        }
      }, 1200);
    }

    container.querySelector('#btn-shop-warm')?.addEventListener('click', () => {
      sfx.hiss();
      shopTemp = 98;
      shopHint = '';
      const hud = container.querySelector('#oldshop-hud');
      if (hud) hud.textContent = `炉火已暖透（98°），继续挥锤接好断口（${shopHits}/3）`;
    });

    container.querySelector('#btn-shop-hammer')?.addEventListener('click', () => {
      if (getState().branRepairRecord) return;
      shopHits += 1;
      sfx.hammer(0.65 + shopHits * 0.1);
      if (shopHits >= 3) {
        sfx.stamp();
        setTimeout(() => sfx.coin(), 120);
        updateState((st) => {
          st.branRepairRecord = {
            id: 'bran-first-repair',
            customer: '布兰·石肩',
            fee: 15,
            makerMark: `${st.smith.name}·${st.smith.makerMark}`,
            signboard: `${st.smith.name}铁匠铺`,
          };
          st.smith.signboardHung = true;
          st.demoGold += 15;
        });
        clearShopTimer();
        render();
        showToast?.(`首单修剑完成！获得第一块招牌「${getState().smith.name}铁匠铺」`);
      } else {
        render();
      }
    });

    container.querySelector('#btn-shop-to-village')?.addEventListener('click', () => {
      sfx.tap();
      tab = 'village';
      render();
    });

    container.querySelector('#btn-shop-replay')?.addEventListener('click', () => {
      sfx.tap();
      shopHits = 0;
      shopTemp = 92;
      shopHint = '';
      updateState((st) => {
        if (st.branRepairRecord) st.demoGold = Math.max(80, st.demoGold - 15);
        st.branRepairRecord = null;
        st.smith.signboardHung = false;
      });
      render();
    });

    if (ctx) {
      let t = 0;
      let last = performance.now();
      function tickShop(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        t += dt;
        drawOldShopFrame(ctx, cv.width, cv.height, t, getState(), shopHits);
        storyRaf = requestAnimationFrame(tickShop);
      }
      storyRaf = requestAnimationFrame(tickShop);
    }
  }

  // ==================== G15: North Gate -> Wheat Field -> Windmill Creek Village ====================
  function renderVillageHTML(s) {
    const done = s.village.miraSigned;
    const pct = Math.round(walk.progress * 100);
    const zoneName = walk.progress < 0.28 ? '王都北门' : walk.progress < 0.78 ? '翠风麦田' : '风车溪村';

    return `
      <section class="parchment order-slip">
        <div class="slip-head-row">
          <strong class="slip-title">单指前行 · 北门 → 麦田 → 风车溪村</strong>
          <span class="req-tag pref" id="vil-zone">${zoneName} (${pct}%)</span>
        </div>
        <p style="margin-top:5px;font-size:12px;color:#55351f">
          单指拖动或点击路面前进（或按下方前进键）。拿回第一批 <b>6 份精钢</b> 并见证米拉签收、风车复转。
        </p>
      </section>

      <section class="bridge-stage" style="background:#7db462">
        <canvas id="village-cv" width="420" height="226" aria-label="北门、麦田与风车溪村路线"></canvas>
        <div class="bridge-hud-pill" id="vil-hud">
          ${done
            ? '✅ 米拉已签收《最后一袋面粉》，风车复转！带回 6 份精钢与 65 金（试玩数据）'
            : (walk.pickedCopperButton
              ? '已收好白羽铜扣入贴身安全格！继续向东进风车溪村找米拉签收'
              : '向前经过麦田，帮农户收回遗落粮袋')}
        </div>
      </section>

      <section class="parchment preview-card">
        ${!done ? `
          <div class="action-row" style="margin-top:0">
            <button type="button" class="btn btn-gold" id="btn-vil-step">👣 单指沿路前进（下一站点）</button>
            <button type="button" class="btn btn-teal btn-sm" id="btn-vil-mira" ${walk.progress < 0.85 ? 'disabled' : ''}>米拉签收</button>
          </div>
        ` : `
          <div class="demo-disclaimer" style="margin-bottom:8px">
            已带回第一批精钢（6 份 · 试玩数据）！回到铁匠铺后，由你决定这批精钢怎么用：
          </div>
          <div class="action-row" style="margin-top:0">
            <button type="button" class="btn btn-gold btn-sm" style="flex:1" id="btn-vil-take-whitefeather">接白羽单（去 G01）</button>
            <button type="button" class="btn btn-teal btn-sm" style="flex:1" id="btn-vil-use-self">先自用 / 给布兰打重剑</button>
          </div>
          <div class="action-row" style="margin-top:6px">
            <button type="button" class="btn btn-wood btn-sm" style="flex:1" id="btn-vil-to-guild">去公会找会长升 C 级 →</button>
          </div>
        `}
      </section>

      ${walk.safeModalOpen ? `
        <div class="modal-layer" role="dialog" aria-modal="true" aria-label="首次获得贵重物 · 安全格提示">
          <div class="parchment modal-card">
            <div class="modal-title">
              <h2>发现贵重物：旧白羽铜扣</h2>
              <span class="receipt-seal">首次安全格指引</span>
            </div>
            <p style="font-size:13px;color:#4c2b17;line-height:1.55;margin-bottom:10px">
              你在麦田粮袋旁捡到了护运队遗落的<b>旧白羽铜扣（任务贵重物）</b>。<br>
              系统只在首次拿到贵重物时提醒：放入<b>贴身安全格</b>的物品即使野外力竭也 100% 不会遗失！
            </p>
            <button type="button" class="btn btn-gold" style="width:100%" id="btn-put-safe-slot">放入贴身安全格 · 继续前行</button>
          </div>
        </div>
      ` : ''}
    `;
  }

  function wireVillageEvents() {
    const cv = container.querySelector('#village-cv');
    const ctx = cv ? cv.getContext('2d') : null;

    function advanceTo(p) {
      walk.targetProgress = Math.max(0, Math.min(1, p));
    }

    container.querySelector('#btn-vil-step')?.addEventListener('click', () => {
      sfx.tap();
      if (walk.progress < 0.44) advanceTo(0.48);
      else advanceTo(1.0);
    });

    // Single-finger drag or tap anywhere on the village canvas moves smoothly!
    let dragging = false;
    function pointerMoveTo(e) {
      const rect = cv.getBoundingClientRect();
      const ratio = (e.clientX - rect.left) / rect.width;
      advanceTo((ratio - 0.08) / 0.84);
    }
    cv?.addEventListener('pointerdown', (e) => {
      dragging = true;
      pointerMoveTo(e);
    });
    cv?.addEventListener('pointermove', (e) => {
      if (dragging) pointerMoveTo(e);
    });
    window.addEventListener('pointerup', () => { dragging = false; });

    container.querySelector('#btn-put-safe-slot')?.addEventListener('click', () => {
      sfx.select();
      walk.safeModalOpen = false;
      walk.pickedCopperButton = true;
      updateState((st) => { st.village.safeTipShown = true; });
      render();
      showToast?.('旧白羽铜扣已安全锁入贴身安全格！');
    });

    container.querySelector('#btn-vil-mira')?.addEventListener('click', () => {
      sfx.stamp();
      setTimeout(() => sfx.bell(), 140);
      updateState((st) => {
        st.village.miraSigned = true;
        st.village.windmillRunning = true;
        st.village.steelReceived = true;
        st.demoGold += 65;
        if (!st.mapDemo.visited.includes('northGate')) st.mapDemo.visited.push('northGate');
        if (!st.mapDemo.visited.includes('windmill')) st.mapDemo.visited.push('windmill');
      });
      render();
      showToast?.('米拉签收完成！风车重新转动，带回 6 份精钢');
    });

    container.querySelector('#btn-vil-take-whitefeather')?.addEventListener('click', () => {
      sfx.select();
      navigate?.('feather-order');
    });
    container.querySelector('#btn-vil-use-self')?.addEventListener('click', () => {
      sfx.select();
      navigate?.('forge-bench');
    });
    container.querySelector('#btn-vil-to-guild')?.addEventListener('click', () => {
      sfx.tap();
      tab = 'guild';
      render();
    });

    if (ctx) {
      let last = performance.now();
      function tickVil(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        walk.t += dt;
        const sNow = getState();

        const diff = walk.targetProgress - walk.progress;
        if (Math.abs(diff) > 0.005) {
          walk.progress += Math.sign(diff) * Math.min(Math.abs(diff), 0.58 * dt);
          const zEl = container.querySelector('#vil-zone');
          const pct = Math.round(walk.progress * 100);
          const zName = walk.progress < 0.28 ? '王都北门' : walk.progress < 0.78 ? '翠风麦田' : '风车溪村';
          if (zEl) zEl.textContent = `${zName} (${pct}%)`;
          const mBtn = container.querySelector('#btn-vil-mira');
          if (mBtn) mBtn.disabled = walk.progress < 0.85;
        }

        // Trigger safe-slot tip ONLY upon first reaching valuable copper button in wheat field! (G15)
        if (!walk.pickedCopperButton && !walk.safeModalOpen && walk.progress >= 0.45) {
          walk.pickedCopperButton = true;
          walk.safeModalOpen = true;
          walk.targetProgress = walk.progress;
          sfx.coin();
          render();
          return;
        }

        if (sNow.village.windmillRunning) {
          walk.windmillAngle += 1.6 * dt;
        }

        drawVillageJourneyFrame(ctx, cv.width, cv.height, walk, sNow);
        storyRaf = requestAnimationFrame(tickVil);
      }
      storyRaf = requestAnimationFrame(tickVil);
    }
  }

  // ==================== G16: Guild D -> C -> B Progression & Greven Reactions ====================
  function renderGuildHTML(s) {
    const rank = GUILD_RANKS[s.guildRank] || GUILD_RANKS.D;
    const shopName = `${s.smith.name}铁匠铺`;
    const canPromoteC = s.guildRank === 'D' && s.village.miraSigned;
    const canPromoteB = s.guildRank === 'C' && s.bridge.cleared;

    return `
      <section class="parchment guild-card" aria-label="冒险者公会模拟进度">
        <div class="slip-head-row">
          <strong class="slip-title">冒险者公会 · 会长格雷文（试玩模拟）</strong>
          <span class="grade-badge ${s.guildRank === 'B' ? 'grade-2' : s.guildRank === 'C' ? 'grade-1' : 'grade-0'}" data-guild-rank="${s.guildRank}">
            ${rank.title}
          </span>
        </div>

        <div class="rank-steps">
          <div class="rk-pill ${s.guildRank === 'D' ? 'now' : 'done'}">
            <b>D 见习</b>
            <small>铅笔记名</small>
          </div>
          <div class="rk-pill ${s.guildRank === 'C' ? 'now' : s.guildRank === 'B' ? 'done' : ''}">
            <b>C 授印</b>
            <small>换墨水描黑</small>
          </div>
          <div class="rk-pill ${s.guildRank === 'B' ? 'now' : ''}">
            <b>B 护路</b>
            <small>搬凳付订金</small>
          </div>
        </div>

        <div class="greven-panel">
          <div class="gp-meta">
            <span class="req-tag">${rank.inkStyle}</span>
            <small>公会会长 · 格雷文·霍克（白鬓 / 铁手套）</small>
          </div>
          <p class="greven-quote">${rank.grevenQuote(shopName)}</p>
          <p class="greven-act">动作反应：${rank.grevenAction}</p>
        </div>

        <div class="action-row" style="margin-top:8px">
          ${s.guildRank === 'D' ? `
            <button type="button" class="btn btn-gold" id="btn-prom-c" ${canPromoteC ? '' : 'disabled'}>
              ${canPromoteC ? '交米拉签收单 → 晋升 C 级（换墨水）' : '晋升 C 级（需先到风车溪村拿米拉签收）'}
            </button>
          ` : ''}
          ${s.guildRank === 'C' ? `
            <button type="button" class="btn btn-gold" id="btn-prom-b" ${canPromoteB ? '' : 'disabled'}>
              ${canPromoteB ? '交西桥通车凭据 → 晋升 B 级（开订金）' : '晋升 B 级（需先走通西桥任一路线）'}
            </button>
          ` : ''}
          ${s.guildRank === 'B' ? `
            <button type="button" class="btn btn-teal" style="flex:1" id="btn-guild-done">✓ 已达 B 级护路 · 查看北境地图线索</button>
          ` : ''}
        </div>
      </section>

      <!-- Next Commission Card: Who / Where / Two West Bridge Routes (G16) -->
      <section class="parchment preview-card" aria-label="下一项委托指引">
        <h3 class="serif" style="font-size:15px;margin-bottom:6px">下一项公开委托 · ${rank.nextQuest.name}</h3>
        <dl class="kv-list" style="margin:0 0 8px">
          <dt>找谁</dt><dd>${rank.nextQuest.who}</dd>
          <dt>去哪儿</dt><dd>${rank.nextQuest.where}</dd>
          <dt>可行路线</dt><dd style="text-align:left;font-weight:500">${rank.nextQuest.alt}</dd>
        </dl>
        <div class="action-row">
          <button type="button" class="btn btn-teal btn-sm" style="flex:1" id="btn-next-quest-go">前往该委托地点 →</button>
          <button type="button" class="btn btn-wood btn-sm" id="btn-guild-bridge">去西桥两条路线</button>
        </div>
        <div class="action-row" style="margin-top:6px">
          <button type="button" class="btn btn-wood btn-sm" style="flex:1" data-sim-rank="D">试看 D 铅笔</button>
          <button type="button" class="btn btn-wood btn-sm" style="flex:1" data-sim-rank="C">试看 C 墨水</button>
          <button type="button" class="btn btn-wood btn-sm" style="flex:1" data-sim-rank="B">试看 B 订金</button>
        </div>
      </section>
    `;
  }

  function wireGuildEvents() {
    container.querySelector('#btn-prom-c')?.addEventListener('click', () => {
      sfx.stamp();
      updateState((st) => { st.guildRank = 'C'; });
      render();
      showToast?.('格雷文换用墨水描黑你的店名，晋升 C 级授印！');
    });
    container.querySelector('#btn-prom-b')?.addEventListener('click', () => {
      sfx.bell();
      updateState((st) => { st.guildRank = 'B'; });
      render();
      showToast?.('格雷文搬凳并提出预付订金，晋升 B 级护路！');
    });
    container.querySelector('#btn-guild-done')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('bag-map-ledger');
    });
    container.querySelector('#btn-next-quest-go')?.addEventListener('click', () => {
      sfx.tap();
      const r = GUILD_RANKS[getState().guildRank] || GUILD_RANKS.D;
      if (r.nextQuest.targetScene === 'opening-story' && r.nextQuest.targetTab) {
        tab = r.nextQuest.targetTab;
        render();
      } else {
        navigate?.(r.nextQuest.targetScene);
      }
    });
    container.querySelector('#btn-guild-bridge')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('west-bridge');
    });
    container.querySelectorAll('[data-sim-rank]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.select();
        const rk = b.getAttribute('data-sim-rank');
        updateState((st) => { st.guildRank = rk; });
        render();
      });
    });
  }

  render();
  return {
    destroy,
    setTab(nextTab) { tab = nextTab; render(); },
  };
}

function drawOldShopFrame(ctx, w, h, t, s, hits) {
  ctx.clearRect(0, 0, w, h);
  // Warm interior timber walls & glowing hearth
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#3e2518');
  bg.addColorStop(0.65, '#593622');
  bg.addColorStop(0.66, '#3b2416');
  bg.addColorStop(1, '#261710');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Stone hearth with flickering fire
  ctx.fillStyle = '#5c534c';
  ctx.strokeStyle = '#241712';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(18, 42, 84, 92, [42, 42, 4, 4]);
  ctx.fill(); ctx.stroke();
  const flicker = Math.sin(t * 9) * 5;
  ctx.fillStyle = '#ff8b28';
  ctx.beginPath();
  ctx.arc(60, 108, 22 + flicker * 0.3, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ffe278';
  ctx.beginPath();
  ctx.arc(60, 110, 12 + flicker * 0.2, Math.PI, 0);
  ctx.fill();

  // First Carved Signboard hanging overhead (empty peg before repair, carved with player's name after!)
  ctx.fillStyle = '#2d1a11';
  ctx.fillRect(142, 10, 166, 4);
  if (s.smith.signboardHung) {
    ctx.fillStyle = '#d7ab69';
    ctx.strokeStyle = '#3b2012';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(148, 18, 154, 34, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#381e10';
    ctx.font = '800 15px "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${s.smith.name}铁匠铺`, 225, 40);
  } else {
    ctx.strokeStyle = 'rgba(255, 222, 165, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(156, 18, 138, 30);
    ctx.setLineDash([]);
    ctx.fillStyle = '#d8bc93';
    ctx.font = '600 11px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('（空牌框 · 尚欠第一块招牌）', 225, 37);
  }

  // Anvil & Bran's broken sword being mended
  ctx.fillStyle = '#535159';
  ctx.strokeStyle = '#1f181a';
  ctx.lineWidth = 2;
  ctx.fillRect(136, 130, 146, 26);
  ctx.strokeRect(136, 130, 146, 26);

  const gap = Math.max(0, 18 - hits * 6);
  ctx.fillStyle = hits >= 3 ? '#dce4ed' : '#ff9842';
  ctx.fillRect(154, 120, 48, 9);
  ctx.fillRect(202 + gap, 120, 56, 9);
  ctx.strokeRect(154, 120, 48, 9);
  ctx.strokeRect(202 + gap, 120, 56, 9);

  // Bran waiting by the counter
  drawBranCanvas(ctx, {
    x: 348,
    y: 168,
    scale: 0.95,
    facing: -1,
    pose: s.branRepairRecord ? 'grip' : 'idle',
    t,
    weapon: s.branRepairRecord ? { grade: 0, handle: 'wood', weight: 16, glow: false } : null,
    label: '布兰',
  });
}

function drawVillageJourneyFrame(ctx, w, h, walk, s) {
  ctx.clearRect(0, 0, w, h);
  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, 118);
  sky.addColorStop(0, '#6db6e5');
  sky.addColorStop(1, '#eef0d0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Meadow hills
  ctx.fillStyle = '#7bb25b';
  ctx.fillRect(0, 106, w, h - 106);

  // Wheat field in middle
  ctx.fillStyle = '#e7bd54';
  ctx.beginPath();
  ctx.roundRect(128, 114, 148, 62, 16);
  ctx.fill();
  ctx.strokeStyle = '#b9892d';
  ctx.lineWidth = 1.4;
  for (let x = 140; x < 268; x += 14) {
    const sway = Math.sin(walk.t * 3 + x * 0.1) * 3;
    ctx.beginPath();
    ctx.moveTo(x, 146);
    ctx.lineTo(x + sway, 130);
    ctx.stroke();
  }

  // Winding tan cobblestone road from North Gate -> Wheat Field -> Windmill Village
  ctx.fillStyle = '#dfd0b0';
  ctx.strokeStyle = '#6f5538';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(16, 152, w - 32, 30, 12);
  ctx.fill(); ctx.stroke();

  // 1) North Gate arch on left
  ctx.fillStyle = '#9e978e';
  ctx.strokeStyle = '#33241d';
  ctx.fillRect(16, 82, 48, 74);
  ctx.strokeRect(16, 82, 48, 74);
  ctx.fillStyle = '#2d2326';
  ctx.beginPath();
  ctx.arc(40, 156, 15, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#3b2416';
  ctx.font = '700 10px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('北门', 40, 76);

  // 2) Dropped grain sack & shiny copper button in Wheat Field
  if (!walk.pickedCopperButton) {
    ctx.fillStyle = '#d9b578';
    ctx.strokeStyle = '#4c2e16';
    ctx.beginPath();
    ctx.ellipse(205, 164, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe56e';
    ctx.beginPath();
    ctx.arc(212, 156, 4 + Math.sin(walk.t * 6) * 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#4a2d15';
  ctx.fillText('翠风麦田', 202, 110);

  // 3) Windmill Creek Village & Big Windmill (spins once Mira signs!)
  ctx.save();
  ctx.translate(358, 122);
  ctx.fillStyle = '#f2e8cf';
  ctx.strokeStyle = '#3c291d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, 34); ctx.lineTo(-10, -28); ctx.lineTo(10, -28); ctx.lineTo(18, 34);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b44831';
  ctx.beginPath(); ctx.moveTo(-14, -28); ctx.lineTo(0, -44); ctx.lineTo(14, -28); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Windmill blades
  ctx.save();
  ctx.translate(0, -24);
  ctx.rotate(walk.windmillAngle);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#623a1d';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 246, 222, 0.9)';
    ctx.fillRect(1, -32, 9, 22);
    ctx.strokeRect(1, -32, 9, 22);
  }
  ctx.restore();
  ctx.restore();

  // Mira standing by village entrance
  ctx.fillStyle = '#d98f32';
  ctx.strokeStyle = '#332016';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.roundRect(380, 146, 16, 22, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffdbb5';
  ctx.beginPath(); ctx.arc(388, 138, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f1ca5b';
  ctx.beginPath(); ctx.arc(388, 135, 9, Math.PI, 0); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#332016';
  ctx.fillText(s.village.miraSigned ? '米拉✓' : '米拉', 388, 184);

  // Player Blacksmith walking along path
  const px = 44 + walk.progress * 308;
  const girl = s.smith.gender === 1;
  ctx.save();
  ctx.translate(px, 174);
  const bob = Math.abs(walk.targetProgress - walk.progress) > 0.01 ? Math.abs(Math.sin(walk.t * 10)) * -3.5 : 0;
  ctx.translate(0, bob);
  ctx.fillStyle = '#9a4b2e';
  ctx.strokeStyle = '#291a16';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-9, -24, 18, 20, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#148179';
  ctx.fillRect(-10, -25, 20, 5);
  ctx.fillStyle = '#ffd5ab';
  ctx.beginPath(); ctx.arc(0, -33, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = girl ? '#c94c2c' : '#2f354c';
  ctx.beginPath(); ctx.arc(0, -35, 10.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); ctx.stroke();
  // Goggles dot
  ctx.fillStyle = '#36c9c2';
  ctx.fillRect(-5, -40, 4, 3); ctx.fillRect(1, -40, 4, 3);
  ctx.fillStyle = 'rgba(26,16,12,0.82)';
  ctx.beginPath(); ctx.roundRect(-24, 4, 48, 15, 5); ctx.fill();
  ctx.fillStyle = '#ffe9ae';
  ctx.font = '700 9.5px "PingFang SC", sans-serif';
  ctx.fillText(s.smith.name, 0, 14.5);
  ctx.restore();
}
