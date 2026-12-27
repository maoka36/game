// Batch 2 (G05–G08):
// - G05: 5-grade Feather Sword comparison (icon / hand / closeup) with Glow ON/OFF toggle
// - G06: Animated Lea & Bran pose lab (idle / grip / sheathe / empty-hand verify)
// - G07: Interactive West Bridge canvas scene (approach -> draw sword -> cut axle rope -> wheels turn & cart rolls)
// - G08: Two short routes ("留给布兰" vs "交给莉雅"), South-bank retry keeping sword, Return-to-shop guard repair showing same makerMark

import { getState, updateState } from '../data/store.js';
import { GRADE_META, HANDLE_LABELS } from '../data/preview.js';
import { renderFeatherSwordSVG, SWORD_GRADES } from '../art/weapons.js';
import { drawLeaCanvas, drawBranCanvas, drawFeatherSwordCanvas } from '../art/characters.js';
import { sfx } from '../audio/sfx.js';

let rafId = null;

export function stopWestBridgeLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

export function mountWestBridgeScene(container, hooks = {}) {
  stopWestBridgeLoop();
  const { showToast, navigate, initialTab } = hooks;

  // Local view tab inside West Bridge module (persisted via state.subTab for G21 reload recovery!)
  const savedSub = initialTab || (getState().scene === 'west-bridge' ? getState().subTab : null);
  let subView = ['bridge', 'repair', 'gallery'].includes(savedSub) ? savedSub : 'bridge';
  let galleryGlow = true;
  let galleryHandle = 'leather';
  let rigChar = 'lea'; // 'lea' | 'bran'
  let rigPose = 'grip'; // 'idle' | 'grip' | 'sheathe'
  let rigEmptyHand = false;

  // Bridge simulation state (resettable via South-bank retry without losing deliveryRecord!)
  const sim = {
    t: 0,
    heroX: 74,       // 74 = South Bank start, 210 = next to snagged wagon wheel
    targetX: 74,
    phase: 'approach', // 'approach' | 'readyDraw' | 'drawn' | 'slashing' | 'passing' | 'cleared'
    slashTimer: 0,
    cartX: 256,
    wheelAngle: 0,
    wolfX: 356,
    wolfRetreat: 0,
    sparks: [],
    ropeCutAnim: 0,
  };

  // Repair mini-interaction state (G08)
  let repairClicks = 0;

  function syncSimFromStore() {
    const s = getState();
    if (s.bridge.cleared) {
      sim.phase = 'cleared';
      sim.heroX = 205;
      sim.targetX = 205;
      sim.cartX = 392;
      sim.ropeCutAnim = 1;
      sim.wolfRetreat = 1;
    } else {
      sim.phase = 'approach';
      sim.heroX = 76;
      sim.targetX = 76;
      sim.cartX = 256;
      sim.wheelAngle = 0;
      sim.wolfX = 356;
      sim.wolfRetreat = 0;
      sim.slashTimer = 0;
      sim.ropeCutAnim = 0;
      sim.sparks = [];
    }
  }

  syncSimFromStore();

  function getActiveEscortInfo() {
    const s = getState();
    const rec = s.deliveryRecord;
    // CRITICAL G08 rule: If NOT delivered to Lea, Bran escorts; Lea NEVER holds player's sword out of thin air!
    if (rec && s.bridge.route !== 'bran') {
      return {
        who: 'lea',
        name: '莉雅',
        badge: `交给莉雅路线 · ${rec.label}`,
        weapon: {
          grade: rec.grade,
          handle: rec.handle || 'wood',
          weight: rec.weight || 12,
          glow: !s.reduceFlash,
        },
        rec,
      };
    }
    // Fix #06: Use exact forged heavy sword if assigned to Bran; only fall back to default when none assigned!
    const bw = s.bridge.branWeapon;
    if (bw) {
      return {
        who: 'bran',
        name: '布兰',
        badge: `留给布兰路线 · ${bw.label}（${bw.makerMark}）`,
        weapon: {
          grade: bw.grade,
          handle: bw.handle || 'wood',
          weight: bw.weight || 16,
          glow: !s.reduceFlash,
        },
        branWeapon: bw,
        rec: null,
      };
    }
    return {
      who: 'bran',
      name: '布兰',
      badge: rec ? '留给布兰路线（已暂切布兰护车 · 默认重剑）' : '留给布兰路线（未交剑 · 莉雅无玩家作品）',
      weapon: {
        grade: 1,
        handle: 'wood',
        weight: 16,
        glow: false,
      },
      branWeapon: null,
      rec: null,
    };
  }

  function render() {
    stopWestBridgeLoop();
    const s = getState();
    const escort = getActiveEscortInfo();
    const hasDeal = !!s.deliveryRecord;

    container.innerHTML = `
      <div class="scene-pad">
        <!-- Contextual Scene Switch Pills -->
        <div class="subtabs" role="tablist" aria-label="西桥场景视图">
          <button type="button" class="subtab ${subView === 'bridge' ? 'on' : ''}" data-sv="bridge">西桥护车</button>
          <button type="button" class="subtab ${subView === 'repair' ? 'on' : ''}" data-sv="repair">回店修护手</button>
          <button type="button" class="subtab ${subView === 'gallery' ? 'on' : ''}" data-sv="gallery">五品与持握验看</button>
        </div>

        ${subView === 'bridge' ? renderBridgeHTML(s, escort, hasDeal) : ''}
        ${subView === 'repair' ? renderRepairHTML(s) : ''}
        ${subView === 'gallery' ? renderGalleryHTML(s) : ''}
      </div>
    `;

    // Wire subtabs
    container.querySelectorAll('.subtab').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.tap();
        subView = btn.getAttribute('data-sv');
        updateState((st) => { st.subTab = subView; });
        render();
      });
    });

    if (subView === 'bridge') wireBridgeEvents(escort);
    if (subView === 'repair') wireRepairEvents();
    if (subView === 'gallery') wireGalleryEvents();
  }

  function renderBridgeHTML(s, escort, hasDeal) {
    const rec = s.deliveryRecord;
    const gm = escort.rec ? (GRADE_META[escort.rec.grade] || GRADE_META[0]) : GRADE_META[1];
    const hTxt = escort.rec ? (HANDLE_LABELS[escort.rec.handle] || escort.rec.handle) : '木柄重剑';

    const stepStatus = {
      approach: '① 点击桥面或按「靠近粮车」走到被绳卡住的车轴旁',
      readyDraw: '② 已靠近车轴！先按「拔剑出鞘」亮出兵器（出鞘前不可割绳）',
      drawn: '③ 剑已出鞘！按「挥剑割绳」斩断缠住车轴的麻绳',
      slashing: '斩断绳索中…',
      passing: '绳索已断！车轮转动，麦车正缓缓驶过西桥…',
      cleared: '西桥通车！车轮滚过拱桥，获得通车凭据（试玩数据）',
    }[sim.phase];

    return `
      <!-- Route banner & Weapon identity card -->
      <section class="parchment bridge-banner">
        <div class="bb-top">
          <strong data-escort-who="${escort.who}">${escort.badge}</strong>
          <span class="grade-badge ${gm.badge}">${escort.rec ? `${gm.tier}·${gm.name} / ${hTxt}` : '布兰自用重剑'}</span>
        </div>
        <div class="bb-sub">
          ${escort.rec
            ? `炉印：<b>${escort.rec.makerMark}</b> · 样例 <code>${escort.rec.caseId}</code>（成交 ${escort.rec.paidGold} 金）`
            : '当前未向莉雅交付作品，桥头由布兰挥重剑护车；莉雅不会凭空持有玩家武器。'}
        </div>
        <div class="route-switch">
          <button type="button" class="btn btn-sm ${escort.who === 'bran' ? 'btn-teal' : 'btn-wood'}" id="btn-route-bran">
            留给布兰护车
          </button>
          <button type="button" class="btn btn-sm ${escort.who === 'lea' ? 'btn-teal' : 'btn-wood'}" id="btn-route-lea" ${hasDeal ? '' : 'disabled'} title="${hasDeal ? '切换为已交剑的莉雅护车' : '请先在白羽小票完成一次交剑'}">
            ${hasDeal ? '交给莉雅护车' : '交给莉雅（需先交剑）'}
          </button>
          <button type="button" class="btn btn-sm btn-wood" id="btn-back-slip">换一把剑</button>
        </div>
      </section>

      <!-- Interactive West Bridge Canvas Stage (G07) -->
      <section class="bridge-stage" aria-label="西桥交剑实机画面">
        <canvas id="bridge-cv" width="420" height="252" aria-label="西桥、麦车与卡住车轴的绳索"></canvas>
        <div class="bridge-hud-pill" id="bridge-phase-pill" data-phase="${sim.phase}">
          ${stepStatus}
        </div>
      </section>

      <!-- Single-hand controls: Approach -> Draw -> Cut -> South-Bank Retry / Return to Shop -->
      <section class="parchment preview-card">
        <div class="bridge-steps">
          <span class="bstep ${sim.phase !== 'approach' ? 'done' : 'now'}">1.靠近</span>
          <span class="bstep ${['drawn','slashing','passing','cleared'].includes(sim.phase) ? 'done' : sim.phase === 'readyDraw' ? 'now' : ''}">2.拔剑</span>
          <span class="bstep ${['passing','cleared'].includes(sim.phase) ? 'done' : sim.phase === 'drawn' ? 'now' : ''}">3.割绳</span>
          <span class="bstep ${sim.phase === 'cleared' ? 'done' : sim.phase === 'passing' ? 'now' : ''}">4.放行</span>
        </div>

        <div class="action-row" style="margin-top:8px">
          <button type="button" class="btn btn-wood btn-sm" id="btn-br-approach" ${sim.phase !== 'approach' ? 'disabled' : ''}>靠近粮车</button>
          <button type="button" class="btn btn-gold btn-sm" id="btn-br-draw" ${sim.phase !== 'readyDraw' ? 'disabled' : ''}>拔剑出鞘</button>
          <button type="button" class="btn btn-crimson btn-sm" style="flex:1" id="btn-br-cut" ${sim.phase !== 'drawn' ? 'disabled' : ''}>挥剑割绳</button>
        </div>

        <div class="action-row" style="margin-top:7px">
          <button type="button" class="btn btn-wood btn-sm" id="btn-br-retry">南岸重试（保留原剑）</button>
          <button type="button" class="btn btn-teal btn-sm" style="flex:1" id="btn-go-repair">
            ${sim.phase === 'cleared' ? '通车回店 · 修护手与看炉印 →' : '查看回店修护手'}
          </button>
        </div>
      </section>
    `;
  }

  function wireBridgeEvents(escort) {
    const cv = container.querySelector('#bridge-cv');
    const ctx = cv ? cv.getContext('2d') : null;
    const pill = container.querySelector('#bridge-phase-pill');

    function updateButtonsOnly() {
      const bApp = container.querySelector('#btn-br-approach');
      const bDraw = container.querySelector('#btn-br-draw');
      const bCut = container.querySelector('#btn-br-cut');
      if (bApp) bApp.disabled = sim.phase !== 'approach';
      if (bDraw) bDraw.disabled = sim.phase !== 'readyDraw';
      if (bCut) bCut.disabled = sim.phase !== 'drawn';
      if (pill) {
        pill.setAttribute('data-phase', sim.phase);
        const texts = {
          approach: '① 点击桥面或按「靠近粮车」走到被绳卡住的车轴旁',
          readyDraw: '② 已靠近车轴！先按「拔剑出鞘」亮出兵器（出鞘前不可割绳）',
          drawn: '③ 剑已出鞘！按「挥剑割绳」斩断缠住车轴的麻绳',
          slashing: '⚔️ 剑光掠过，正在割断车轴粗绳…',
          passing: '🛞 断绳成功！车轮转动，第一车麦正驶过西桥！',
          cleared: '✅ 西桥通车！粮车安然过桥，可回店修护手或继续前进',
        };
        pill.textContent = texts[sim.phase] || '';
      }
      const steps = container.querySelectorAll('.bstep');
      if (steps.length === 4) {
        steps[0].className = `bstep ${sim.phase !== 'approach' ? 'done' : 'now'}`;
        steps[1].className = `bstep ${['drawn','slashing','passing','cleared'].includes(sim.phase) ? 'done' : sim.phase === 'readyDraw' ? 'now' : ''}`;
        steps[2].className = `bstep ${['passing','cleared'].includes(sim.phase) ? 'done' : sim.phase === 'drawn' ? 'now' : ''}`;
        steps[3].className = `bstep ${sim.phase === 'cleared' ? 'done' : sim.phase === 'passing' ? 'now' : ''}`;
      }
    }

    function triggerApproach() {
      if (sim.phase !== 'approach') return;
      sfx.tap();
      sim.targetX = 204;
    }

    function triggerDraw() {
      if (sim.phase !== 'readyDraw') return;
      sfx.drawSword();
      sim.phase = 'drawn';
      updateButtonsOnly();
      showToast?.(`${escort.name}单手拔剑出鞘！`);
    }

    function triggerCut() {
      // Strictly enforces: sword MUST be drawn before cutting rope (G07)
      if (sim.phase !== 'drawn') return;
      sfx.slice();
      sim.phase = 'slashing';
      sim.slashTimer = 0.42;
      for (let i = 0; i < 16; i++) {
        const ang = (Math.random() - 0.5) * 2.4;
        const spd = 45 + Math.random() * 95;
        sim.sparks.push({
          x: 236,
          y: 162,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          life: 0.45 + Math.random() * 0.25,
        });
      }
      updateButtonsOnly();
    }

    container.querySelector('#btn-br-approach')?.addEventListener('click', triggerApproach);
    container.querySelector('#btn-br-draw')?.addEventListener('click', triggerDraw);
    container.querySelector('#btn-br-cut')?.addEventListener('click', triggerCut);

    // Tapping directly on the canvas approaches / advances contextually!
    cv?.addEventListener('pointerdown', (e) => {
      const rect = cv.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * cv.width;
      if (sim.phase === 'approach') {
        sim.targetX = Math.max(70, Math.min(206, cx));
        if (cx >= 170) sim.targetX = 204;
        sfx.tap();
      } else if (sim.phase === 'readyDraw') {
        triggerDraw();
      } else if (sim.phase === 'drawn') {
        triggerCut();
      }
    });

    // South-bank retry: preserves deliveryRecord & sword, resets bridge run (G08)
    container.querySelector('#btn-br-retry')?.addEventListener('click', () => {
      sfx.tap();
      updateState((st) => {
        st.bridge.cleared = false;
        st.bridge.ropeCut = false;
        st.bridge.retryCount += 1;
      });
      syncSimFromStore();
      render();
      showToast?.('已回到西桥南岸重试（原剑与收据完整保留）');
    });

    container.querySelector('#btn-route-bran')?.addEventListener('click', () => {
      sfx.select();
      updateState((st) => {
        st.bridge.route = 'bran';
        st.bridge.cleared = false;
        st.bridge.ropeCut = false;
      });
      syncSimFromStore();
      render();
    });

    container.querySelector('#btn-route-lea')?.addEventListener('click', () => {
      if (!getState().deliveryRecord) return;
      sfx.select();
      updateState((st) => {
        st.bridge.route = 'lea';
        st.bridge.cleared = false;
        st.bridge.ropeCut = false;
      });
      syncSimFromStore();
      render();
    });

    container.querySelector('#btn-back-slip')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('feather-order');
    });

    container.querySelector('#btn-go-repair')?.addEventListener('click', () => {
      sfx.tap();
      subView = 'repair';
      updateState((st) => { st.subTab = 'repair'; });
      render();
    });

    // Expose direct phase trigger for deterministic automated tests
    container.__bridgeAPI = { triggerApproach, triggerDraw, triggerCut, getSim: () => ({ ...sim }) };

    // Animation loop for West Bridge Canvas
    let lastTs = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      sim.t += dt;

      // Movement toward targetX
      if (sim.phase === 'approach') {
        const dx = sim.targetX - sim.heroX;
        if (Math.abs(dx) > 2) {
          sim.heroX += Math.sign(dx) * Math.min(Math.abs(dx), 145 * dt);
        }
        if (sim.heroX >= 198) {
          sim.heroX = 204;
          sim.phase = 'readyDraw';
          updateButtonsOnly();
        }
      } else if (sim.phase === 'slashing') {
        sim.slashTimer -= dt;
        sim.ropeCutAnim = Math.min(1, sim.ropeCutAnim + dt * 3.2);
        if (sim.slashTimer <= 0) {
          sim.phase = 'passing';
          sim.ropeCutAnim = 1;
          sfx.bell();
          updateState((st) => {
            st.bridge.ropeCut = true;
          });
          updateButtonsOnly();
        }
      } else if (sim.phase === 'passing') {
        // ONLY move cart & rotate wheels after rope is cut!
        sim.cartX += 64 * dt;
        sim.wheelAngle += 3.6 * dt;
        sim.wolfRetreat = Math.min(1, sim.wolfRetreat + dt * 1.4);
        if (sim.cartX >= 390) {
          sim.cartX = 390;
          sim.phase = 'cleared';
          updateState((st) => {
            st.bridge.cleared = true;
            st.bridge.ropeCut = true;
            // Fix #03: Record ACTUAL escort who cleared West Bridge & exact weapon used!
            st.bridge.clearedBy = escort.who;
            st.bridge.clearedWeapon = escort.who === 'lea' && escort.rec
              ? { label: escort.rec.label, grade: escort.rec.grade, handle: escort.rec.handle, weight: escort.rec.weight, makerMark: escort.rec.makerMark }
              : (escort.branWeapon
                ? { ...escort.branWeapon }
                : { label: '布兰默认重剑', grade: 1, handle: 'wood', weight: 16, makerMark: '旧铺修补' });
            st.mapDemo.bridgeOpen = true;
            if (!st.mapDemo.visited.includes('westBridge')) st.mapDemo.visited.push('westBridge');
            if (st.guildRank === 'C') st.guildRank = 'B';
          });
          updateButtonsOnly();
          showToast?.('西桥第一车麦顺利通车！可点「通车回店·修护手」');
          // Refresh button text
          const repBtn = container.querySelector('#btn-go-repair');
          if (repBtn) repBtn.textContent = '通车回店 · 修护手与看炉印 →';
        }
      }

      // Sparks physics
      for (let i = sim.sparks.length - 1; i >= 0; i--) {
        const sp = sim.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 180 * dt;
        sp.life -= dt;
        if (sp.life <= 0) sim.sparks.splice(i, 1);
      }

      if (ctx) drawWestBridgeFrame(ctx, cv.width, cv.height, sim, escort);
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
  }

  function renderRepairHTML(s) {
    const rec = s.deliveryRecord;
    // Fix #04: Strictly require Lea to have ACTUALLY cleared West Bridge with this sword before allowing repair!
    const leaActuallyCleared = Boolean(rec && s.bridge.cleared && s.bridge.clearedBy === 'lea');
    if (!rec) {
      return `
        <section class="parchment state-card">
          <h3>尚未向莉雅交付定制剑</h3>
          <p>当前是「留给布兰」路线，莉雅并未持有玩家打造的剑。先在白羽小票完成一次交付并走过西桥，莉雅就会带着同一把剑回店修护手。</p>
          <div class="action-row" style="justify-content:center">
            <button type="button" class="btn btn-gold" id="btn-rep-go-slip">去白羽小票交剑</button>
            <button type="button" class="btn btn-wood" id="btn-rep-go-bridge">回西桥</button>
          </div>
        </section>
      `;
    }
    if (!leaActuallyCleared) {
      const reasonMsg = !s.bridge.cleared
        ? '当前西桥绳套尚未割断、粮车尚未通车！提前预览不可写入已修状态，请先回到西桥由莉雅完成护车通桥。'
        : '本次西桥是由布兰护车通桥，莉雅未持原剑完成本次护送，因此不会触发莉雅回店修护手。';
      return `
        <section class="parchment state-card" data-repair-blocked="true">
          <h3>暂不可回访维修（未满足西桥通车条件）</h3>
          <p style="font-size:12.5px;color:#5a2e1a;line-height:1.6">${reasonMsg}</p>
          <div class="action-row" style="justify-content:center;margin-top:8px">
            <button type="button" class="btn btn-gold" id="btn-rep-go-bridge">返回西桥完成莉雅护车</button>
          </div>
        </section>
      `;
    }
    const gm = GRADE_META[rec.grade] || GRADE_META[0];
    const repaired = !!s.bridge.guardRepaired;
    const hTxt = HANDLE_LABELS[rec.handle] || rec.handle;

    return `
      <section class="parchment order-slip">
        <div class="slip-head-row">
          <div class="slip-who">
            <span class="slip-title">回店回访 · 莉雅归还同一把剑修护手</span>
          </div>
          <span class="grade-badge ${gm.badge}">${gm.tier}·${gm.name}</span>
        </div>
        <p style="margin-top:6px;font-size:12.5px;color:#4f2e19;line-height:1.5">
          莉雅把剑稳稳放回绿绒柜台：“西桥割那根浸泡过河水的粗绳时，护手被卡松了一点。还是你敲的 <b>${rec.makerMark}</b>，帮我铆紧吧！”
        </p>
      </section>

      <section class="counter-stage">
        <div class="counter-backdrop"></div>
        <div class="runner-trim"></div>
        <div style="position:relative;z-index:2;padding:12px 12px 10px;text-align:center">
          <div style="height:102px;display:flex;align-items:center;justify-content:center">
            ${renderFeatherSwordSVG({
              grade: rec.grade,
              handle: rec.handle || 'wood',
              weight: rec.weight || 12,
              orientation: 'horizontal',
              glow: true,
              scaleMode: 'closeup',
              makerMark: true,
              damagedGuard: !repaired,
            })}
          </div>
          <div class="weapon-caption" style="margin-top:6px">
            <strong>炉印验证：${rec.makerMark} · ${rec.label}</strong>
            <span class="grade-badge ${repaired ? 'grade-1' : 'grade-0'}">${repaired ? '护手已铆紧' : `护手微松 (${repairClicks}/3)`}</span>
          </div>
        </div>
      </section>

      <section class="parchment preview-card">
        <dl class="kv-list" style="margin:2px 0 8px">
          <dt>原收据编号</dt><dd>${rec.receiptNo}（样例 ${rec.caseId}）</dd>
          <dt>原剑品级与手柄</dt><dd>${gm.tier}·${gm.name} / ${hTxt}</dd>
          <dt>剑身炉印</dt><dd data-maker-mark="${rec.makerMark}">${rec.makerMark}</dd>
          <dt>西桥实战痕迹</dt><dd>${repaired ? '护手已复位紧固，保留绳磨划痕' : '护手被粗绳扯松，需轻敲 3 锤复位'}</dd>
        </dl>
        <div class="action-row">
          <button type="button" class="btn btn-gold" id="btn-tap-repair" ${repaired ? 'disabled' : ''}>
            ${repaired ? '✓ 护手已修好，莉雅带剑回驿' : `轻敲铆紧护手（${repairClicks}/3）`}
          </button>
          <button type="button" class="btn btn-wood btn-sm" id="btn-rep-back-bridge">回西桥</button>
        </div>
      </section>
    `;
  }

  function wireRepairEvents() {
    container.querySelector('#btn-rep-go-slip')?.addEventListener('click', () => {
      sfx.tap();
      navigate?.('feather-order');
    });
    container.querySelector('#btn-rep-go-bridge')?.addEventListener('click', () => {
      sfx.tap();
      subView = 'bridge';
      render();
    });
    container.querySelector('#btn-rep-back-bridge')?.addEventListener('click', () => {
      sfx.tap();
      subView = 'bridge';
      render();
    });
    container.querySelector('#btn-tap-repair')?.addEventListener('click', () => {
      const stCheck = getState();
      // Fix #04: Guard against premature repair writes!
      if (!stCheck.deliveryRecord || !stCheck.bridge.cleared || stCheck.bridge.clearedBy !== 'lea') return;
      if (stCheck.bridge.guardRepaired) return;
      repairClicks += 1;
      sfx.hammer(0.55 + repairClicks * 0.14);
      if (repairClicks >= 3) {
        updateState((st) => { st.bridge.guardRepaired = true; });
        sfx.bell();
        showToast?.('护手已铆紧！同一把带炉印的剑完成回访闭环');
      }
      render();
    });
  }

  function renderGalleryHTML(s) {
    return `
      <!-- G05: Five Grades at 3 Scales + Glow OFF verification -->
      <section class="parchment preview-card" aria-label="羽锋五品三尺寸并排验看">
        <div class="slip-head-row" style="margin-bottom:8px">
          <strong class="serif" style="font-size:15px">G05 · 羽锋五品三尺寸验看</strong>
          <div style="display:flex;gap:5px">
            <button type="button" class="dt-chip ${galleryGlow ? 'active' : ''}" id="btn-gal-glow" style="background:#4b301f;color:#ffedc2">
              发光：${galleryGlow ? '开' : '关'}
            </button>
            <button type="button" class="dt-chip" id="btn-gal-handle" style="background:#4b301f;color:#ffedc2">
              柄：${galleryHandle === 'leather' ? '皮缠柄' : '木柄'}
            </button>
          </div>
        </div>
        <p style="font-size:11.5px;color:#6b4628;margin-bottom:8px">
          关掉发光后，依然凭护手轮廓（横条→短弧→双羽→双层上扬翼→鹰翼断环）与刃形一眼分辨五档。
        </p>

        <div class="grade-compare-grid" data-glow="${galleryGlow ? 'on' : 'off'}">
          ${SWORD_GRADES.map((item) => `
            <div class="grade-col" data-grade="${item.grade}">
              <div class="gc-head">
                <span class="grade-badge grade-${item.grade}">${item.tier}·${item.name}</span>
              </div>
              <div class="gc-scales">
                <div class="gc-slot">
                  <small>图标</small>
                  <div class="gc-icon">${renderFeatherSwordSVG({ grade: item.grade, handle: galleryHandle, glow: galleryGlow, scaleMode: 'icon', makerMark: false })}</div>
                </div>
                <div class="gc-slot">
                  <small>手持</small>
                  <div class="gc-hand">${renderFeatherSwordSVG({ grade: item.grade, handle: galleryHandle, glow: galleryGlow, scaleMode: 'hand', makerMark: true })}</div>
                </div>
                <div class="gc-slot">
                  <small>特写</small>
                  <div class="gc-close">${renderFeatherSwordSVG({ grade: item.grade, handle: galleryHandle, glow: galleryGlow, scaleMode: 'closeup', makerMark: true })}</div>
                </div>
              </div>
              <p class="gc-hint">${item.silhouetteHint}</p>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- G06: Character Pose & Hand Pivot Lab (Lea & Bran) -->
      <section class="parchment preview-card" aria-label="人物持握与空手无残留检验">
        <div class="slip-head-row" style="margin-bottom:8px">
          <strong class="serif" style="font-size:15px">G06 · 莉雅与布兰动作 / 握点验看</strong>
          <small style="color:#6d4728">空手无残留剑</small>
        </div>
        <div style="border-radius:8px;overflow:hidden;border:2px solid #3c2214;background:#263834">
          <canvas id="rig-cv" width="400" height="175" style="width:100%;height:auto;display:block"></canvas>
        </div>
        <div class="devtools-grid" style="margin-top:8px;margin-bottom:0">
          <button type="button" class="btn btn-sm ${rigChar === 'lea' ? 'btn-teal' : 'btn-wood'}" data-rchar="lea">莉雅（白羽绿帽金辫）</button>
          <button type="button" class="btn btn-sm ${rigChar === 'bran' ? 'btn-teal' : 'btn-wood'}" data-rchar="bran">布兰（红围巾宽肩）</button>
          <button type="button" class="btn btn-sm ${rigPose === 'idle' ? 'btn-gold' : 'btn-wood'}" data-rpose="idle">待机</button>
          <button type="button" class="btn btn-sm ${rigPose === 'grip' ? 'btn-gold' : 'btn-wood'}" data-rpose="grip">试握</button>
          <button type="button" class="btn btn-sm ${rigPose === 'sheathe' ? 'btn-gold' : 'btn-wood'}" data-rpose="sheathe">收剑</button>
          <button type="button" class="btn btn-sm ${rigEmptyHand ? 'btn-crimson' : 'btn-wood'}" id="btn-rig-empty">
            ${rigEmptyHand ? '当前：空手（无残留）' : '切换空手检验'}
          </button>
        </div>
      </section>
    `;
  }

  function wireGalleryEvents() {
    container.querySelector('#btn-gal-glow')?.addEventListener('click', () => {
      sfx.tap();
      galleryGlow = !galleryGlow;
      render();
    });
    container.querySelector('#btn-gal-handle')?.addEventListener('click', () => {
      sfx.tap();
      galleryHandle = galleryHandle === 'leather' ? 'wood' : 'leather';
      render();
    });
    container.querySelectorAll('[data-rchar]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.select();
        rigChar = b.getAttribute('data-rchar');
        render();
      });
    });
    container.querySelectorAll('[data-rpose]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.tap();
        rigPose = b.getAttribute('data-rpose');
        render();
      });
    });
    container.querySelector('#btn-rig-empty')?.addEventListener('click', () => {
      sfx.tap();
      rigEmptyHand = !rigEmptyHand;
      render();
    });

    const cv = container.querySelector('#rig-cv');
    const ctx = cv ? cv.getContext('2d') : null;
    if (!ctx) return;

    let t = 0;
    let last = performance.now();
    function tickRig(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const s = getState();
      const rec = s.deliveryRecord;

      ctx.clearRect(0, 0, cv.width, cv.height);
      const bg = ctx.createLinearGradient(0, 0, 0, cv.height);
      bg.addColorStop(0, '#364d47');
      bg.addColorStop(0.75, '#253934');
      bg.addColorStop(0.76, '#5c412d');
      bg.addColorStop(1, '#3d281b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cv.width, cv.height);

      const leaWeapon = rigEmptyHand
        ? null
        : (rec ? { grade: rec.grade, handle: rec.handle, weight: rec.weight, glow: galleryGlow } : { grade: 2, handle: galleryHandle, weight: 12, glow: galleryGlow });
      const branWeapon = rigEmptyHand
        ? null
        : { grade: 1, handle: 'wood', weight: 16, glow: false };

      if (rigChar === 'lea') {
        drawLeaCanvas(ctx, { x: 135, y: 138, scale: 1.4, facing: 1, pose: rigPose, t, weapon: leaWeapon, label: rigEmptyHand ? '莉雅·空手' : '莉雅·持剑' });
        drawBranCanvas(ctx, { x: 295, y: 138, scale: 1.2, facing: -1, pose: 'idle', t, weapon: null, label: '布兰·空手对照' });
      } else {
        drawBranCanvas(ctx, { x: 135, y: 138, scale: 1.35, facing: 1, pose: rigPose, t, weapon: branWeapon, label: rigEmptyHand ? '布兰·空手' : '布兰·持剑' });
        drawLeaCanvas(ctx, { x: 295, y: 138, scale: 1.2, facing: -1, pose: 'idle', t, weapon: null, label: '莉雅·空手对照' });
      }

      rafId = requestAnimationFrame(tickRig);
    }
    rafId = requestAnimationFrame(tickRig);
  }

  render();

  return {
    destroy: stopWestBridgeLoop,
    setSubView(sv) { subView = sv; render(); },
    getBridgeSim: () => ({ ...sim }),
  };
}

/**
 * Draws the living cel-shaded West Bridge scene (G07):
 * Sky, distant blue castle & windmill, golden wheat, rippling turquoise river,
 * arched cobblestone bridge, covered grain cart with rotating spoked wheels,
 * visible tangled axle rope (intact vs sliced), grey wolf, and independently rigged hero + sword!
 */
function drawWestBridgeFrame(ctx, w, h, sim, escort) {
  ctx.clearRect(0, 0, w, h);

  // 1) Spring midday sky
  const sky = ctx.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#72b7e6');
  sky.addColorStop(0.65, '#bae2f5');
  sky.addColorStop(1, '#f4eccb');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft clouds
  ctx.fillStyle = 'rgba(255, 252, 244, 0.85)';
  drawCloud(ctx, 72 + Math.sin(sim.t * 0.25) * 8, 30, 1);
  drawCloud(ctx, 295 + Math.cos(sim.t * 0.2) * 10, 24, 0.85);

  // Distant blue mountain & Dawn Capital spires
  ctx.fillStyle = '#87a8c9';
  ctx.beginPath();
  ctx.moveTo(0, 108);
  ctx.lineTo(80, 74);
  ctx.lineTo(170, 96);
  ctx.lineTo(265, 62);
  ctx.lineTo(355, 86);
  ctx.lineTo(w, 72);
  ctx.lineTo(w, 125);
  ctx.lineTo(0, 125);
  ctx.closePath();
  ctx.fill();

  // Distant windmill on right hill
  ctx.save();
  ctx.translate(362, 86);
  ctx.fillStyle = '#efe5cc';
  ctx.strokeStyle = '#4c382a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-7, 18); ctx.lineTo(-4, -10); ctx.lineTo(4, -10); ctx.lineTo(7, 18);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#a94832';
  ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(0, -18); ctx.lineTo(6, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.translate(0, -9);
  ctx.rotate(sim.t * 0.85);
  ctx.strokeStyle = '#6f4728';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -14); ctx.stroke();
    ctx.fillStyle = 'rgba(255,244,218,0.85)';
    ctx.fillRect(0.5, -13, 3.8, 9);
  }
  ctx.restore();
  ctx.restore();

  // Rolling green meadow & golden wheat fields
  ctx.fillStyle = '#7db05d';
  ctx.beginPath();
  ctx.moveTo(0, 118);
  ctx.quadraticCurveTo(140, 102, 270, 114);
  ctx.quadraticCurveTo(350, 104, w, 112);
  ctx.lineTo(w, 168);
  ctx.lineTo(0, 168);
  ctx.closePath();
  ctx.fill();

  // Golden wheat patch
  ctx.fillStyle = '#e5b952';
  ctx.beginPath();
  ctx.ellipse(92, 134, 68, 16, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(342, 132, 62, 14, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // 2) Turquoise River flowing underneath West Bridge
  const river = ctx.createLinearGradient(0, 182, 0, h);
  river.addColorStop(0, '#2c9798');
  river.addColorStop(0.5, '#1e767b');
  river.addColorStop(1, '#124e55');
  ctx.fillStyle = river;
  ctx.fillRect(0, 178, w, h - 178);

  // Rippling water highlights
  ctx.strokeStyle = 'rgba(216, 255, 250, 0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const rx = ((sim.t * 28 + i * 74) % (w + 60)) - 30;
    const ry = 204 + (i % 3) * 14;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.quadraticCurveTo(rx + 14, ry - 3, rx + 28, ry);
    ctx.stroke();
  }

  // 3) Cobblestone Arched West Bridge
  const ink = '#362721';
  ctx.fillStyle = '#b9ad99';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 152);
  ctx.lineTo(w, 152);
  ctx.lineTo(w, 212);
  ctx.lineTo(340, 212);
  ctx.quadraticCurveTo(210, 164, 80, 212);
  ctx.lineTo(0, 212);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bridge parapet wall (back)
  ctx.fillStyle = '#cec3ae';
  ctx.fillRect(0, 143, w, 11);
  ctx.strokeRect(-1, 143, w + 2, 11);
  // Road deck
  ctx.fillStyle = '#ddd0b7';
  ctx.fillRect(0, 154, w, 28);
  // Cobblestone lines
  ctx.strokeStyle = 'rgba(72, 54, 42, 0.35)';
  ctx.lineWidth = 1.2;
  for (let x = 22; x < w; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 155);
    ctx.lineTo(x - 6, 180);
    ctx.stroke();
  }

  // 4) Covered Grain Cart with White Feather Pennant & Rotating Wheels
  drawGrainCart(ctx, sim.cartX, 173, sim.wheelAngle, sim.t);

  // 5) Snagged Axle Rope (visibly wraps axle & bridge bollard; snaps into 2 recoiling halves when cut!)
  const bollardX = 222;
  const bollardY = 176;
  ctx.fillStyle = '#6e5c4e';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(bollardX - 5, bollardY - 12, 10, 16, 2);
  ctx.fill();
  ctx.stroke();

  if (sim.ropeCutAnim < 0.05) {
    // Intact taut braided rope pinning wheel axle to bollard
    ctx.strokeStyle = '#4f3018';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(bollardX, bollardY - 6);
    ctx.quadraticCurveTo(234, 162, sim.cartX - 24, 166);
    ctx.stroke();
    ctx.strokeStyle = '#d4a35d';
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(bollardX, bollardY - 6);
    ctx.quadraticCurveTo(234, 162, sim.cartX - 24, 166);
    ctx.stroke();
    ctx.setLineDash([]);
    // Warning knot marker when hero is close
    if (sim.phase === 'readyDraw' || sim.phase === 'drawn') {
      const pulse = 1 + Math.sin(sim.t * 8) * 0.2;
      ctx.strokeStyle = sim.phase === 'drawn' ? '#ff5f40' : '#ffd257';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(234, 164, 9 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Sliced rope recoiling into two slack pieces!
    const fall = sim.ropeCutAnim * 12;
    ctx.strokeStyle = '#b98845';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bollardX, bollardY - 6);
    ctx.quadraticCurveTo(bollardX + 6, bollardY + fall * 0.6, bollardX + 12, bollardY + 4 + fall * 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sim.cartX - 24, 166);
    ctx.quadraticCurveTo(sim.cartX - 30, 174 + fall * 0.3, sim.cartX - 34, 179);
    ctx.stroke();
  }

  // 6) Grey Wolf blocking north side (retreats once cart rolls!)
  const wolfDrawX = sim.wolfX + sim.wolfRetreat * 85;
  if (wolfDrawX < w + 35) {
    drawWolf(ctx, wolfDrawX, 175, sim.t, sim.wolfRetreat > 0.1);
  }

  // 7) Escort Character (Lea with EXACT delivered sword OR Bran with his heavy sword)
  const isMoving = sim.phase === 'approach' && Math.abs(sim.targetX - sim.heroX) > 2;
  let pose = 'idle';
  if (isMoving) pose = 'walk';
  else if (sim.phase === 'approach' || sim.phase === 'readyDraw') pose = 'sheathe';
  else if (sim.phase === 'drawn') pose = 'draw';
  else if (sim.phase === 'slashing') pose = 'slash';
  else if (sim.phase === 'passing' || sim.phase === 'cleared') pose = 'grip';

  const drawChar = escort.who === 'lea' ? drawLeaCanvas : drawBranCanvas;
  drawChar(ctx, {
    x: sim.heroX,
    y: 179,
    scale: 0.92,
    facing: 1,
    pose,
    t: sim.t,
    weapon: escort.weapon,
    label: escort.name,
  });

  // 8) Dynamic sweeping sword slash trail & impact sparks when cutting rope
  if (sim.phase === 'slashing') {
    const p = 1 - sim.slashTimer / 0.42;
    ctx.save();
    ctx.strokeStyle = escort.weapon.grade >= 2 ? 'rgba(150, 255, 240, 0.92)' : 'rgba(255, 249, 224, 0.92)';
    ctx.lineWidth = 6 * (1 - p * 0.6);
    ctx.beginPath();
    ctx.arc(sim.heroX + 18, 155, 36, -1.1 + p * 0.4, 0.8 + p * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  for (const sp of sim.sparks) {
    ctx.fillStyle = '#ffe173';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // South Bank signpost
  ctx.fillStyle = '#6b4223';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.fillRect(24, 146, 5, 26);
  ctx.fillStyle = '#edd5a3';
  ctx.fillRect(5, 134, 44, 15);
  ctx.strokeRect(5, 134, 44, 15);
  ctx.fillStyle = '#3b2113';
  ctx.font = '700 9px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('西桥南岸', 27, 144.5);
}

function drawCloud(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.arc(14, -3, 16, 0, Math.PI * 2);
  ctx.arc(28, 1, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGrainCart(ctx, x, y, wheelAngle, t) {
  const ink = '#332017';
  ctx.save();
  ctx.translate(x, y);

  // White Feather pennant fluttering atop cart
  ctx.strokeStyle = '#5c381f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, -46);
  ctx.lineTo(24, -74);
  ctx.stroke();
  const wave = Math.sin(t * 5) * 3;
  ctx.fillStyle = '#fff9eb';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(24, -73);
  ctx.quadraticCurveTo(38, -76 + wave, 52, -68 + wave);
  ctx.quadraticCurveTo(39, -62 + wave, 24, -61);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Little teal feather emblem on pennant
  ctx.strokeStyle = '#18756c';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(28, -66); ctx.lineTo(42, -69 + wave * 0.6);
  ctx.stroke();

  // Canvas-covered wagon canopy
  ctx.fillStyle = '#eedcb7';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-36, -18);
  ctx.quadraticCurveTo(-36, -56, 0, -56);
  ctx.quadraticCurveTo(34, -56, 34, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Teal trim stripe on canopy
  ctx.fillStyle = '#1d665d';
  ctx.fillRect(-32, -26, 62, 6);

  // Wooden wagon bed & sacks
  ctx.fillStyle = '#7e4a28';
  ctx.beginPath();
  ctx.roundRect(-40, -18, 80, 14, 3);
  ctx.fill();
  ctx.stroke();

  // Spoked wheels (rotate strictly with wheelAngle!)
  drawWheel(ctx, -24, -2, 13, wheelAngle);
  drawWheel(ctx, 24, -2, 13, wheelAngle);

  ctx.restore();
}

function drawWheel(ctx, cx, cy, r, angle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = '#332017';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#9c6234';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.2, 0, Math.PI * 2);
  ctx.stroke();
  // Spokes
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  ctx.fillStyle = '#e5ae45';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWolf(ctx, x, y, t, fleeing) {
  const ink = '#282224';
  ctx.save();
  ctx.translate(x, y);
  if (fleeing) ctx.scale(-1, 1);
  const hop = fleeing ? Math.abs(Math.sin(t * 14)) * -5 : Math.sin(t * 3.5) * 1;
  ctx.translate(0, hop);
  ctx.fillStyle = '#6c727a';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  // Body
  ctx.beginPath();
  ctx.ellipse(0, -15, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  // Tail
  ctx.beginPath();
  ctx.moveTo(16, -16); ctx.quadraticCurveTo(28, -22, 30, -11); ctx.quadraticCurveTo(22, -10, 15, -13);
  ctx.fill(); ctx.stroke();
  // Head facing left
  ctx.beginPath();
  ctx.moveTo(-12, -22); ctx.lineTo(-28, -19); ctx.lineTo(-22, -12); ctx.lineTo(-10, -14);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Ears
  ctx.beginPath(); ctx.moveTo(-16, -21); ctx.lineTo(-14, -30); ctx.lineTo(-10, -22); ctx.fill(); ctx.stroke();
  // Eye
  ctx.fillStyle = '#ffd559';
  ctx.beginPath(); ctx.arc(-19, -18, 1.8, 0, Math.PI * 2); ctx.fill();
  // Legs
  ctx.fillStyle = '#535860';
  ctx.fillRect(-13, -8, 4.5, 9);
  ctx.fillRect(-4, -8, 4.5, 9);
  ctx.fillRect(6, -8, 4.5, 9);
  ctx.fillRect(12, -8, 4.5, 9);
  ctx.restore();
}
