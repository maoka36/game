// Mountable Second-Forge Teaching & Maeve Patrol Trial UI (`capital/second-forge/`).
// Designed to be called cleanly by Codex inside the campaign OR via the standalone entry (`demo.js`).
// Reuses:
//   - `docs/collab/gemini/world/src/second-commission.js` (trial API & dynamic preview)
//   - `capital/forge/bench.js` (`openBench`: real smelt / hammer / grind / fit with Fix 1 `#fb-done`)
//   - `docs/collab/gemini/world/src/craft-rules.js` (`newCraft`, `validCraft`)
//   - `docs/collab/gemini/world/src/patrol-supply.js` (`patrolSupplyMetrics`, `patrolSupplySpec`)
//   - `docs/collab/gemini/world/src/city-life-facts.js` (`describePatrolSwordFeel`, `queryGuildRoomDisplays`, `verifyOrderDelivery`)
//   - `docs/collab/gemini/world/src/art-theme.js` (`renderWeaponUnifiedSVG`)

import { newCraft, validCraft } from '../../docs/collab/gemini/world/src/craft-rules.js';
import { getWorldState } from '../../docs/collab/gemini/world/src/state.js';
import { getBagMatCount, getWarehouseMatCount } from '../../docs/collab/gemini/world/src/inventory.js';
import { patrolSupplyMetrics, patrolSupplySpec } from '../../docs/collab/gemini/world/src/patrol-supply.js';
import { describePatrolSwordFeel, queryGuildRoomDisplays, verifyOrderDelivery } from '../../docs/collab/gemini/world/src/city-life-facts.js';
import { renderWeaponUnifiedSVG } from '../../docs/collab/gemini/world/src/art-theme.js';
import { HANDLE_LABELS } from '../../docs/collab/gemini/data/preview.js';
import { sfx } from '../../docs/collab/gemini/audio/sfx.js';
import {
  FINN_SECOND_FORGE_CUE,
  abandonTrialForge,
  finishTrialForge,
  getTrialStatus,
  previewTrial,
  recordTrialEileenCheck,
  recordTrialRackCheck,
  saveTrialCraft,
  setTrialHandleChoice,
  startTrialForge,
  submitTrial,
} from '../../docs/collab/gemini/world/src/second-commission.js';
import { openBench as defaultOpenBench } from '../forge/bench.js';
import { swordLook, swordFlat } from '../forge/sword.js';
import { trialWeight } from '../forge/weight.js';
import { peopleReady } from '../forge/people.js';

const SIM_RECIPES = {
  maeve: { label: '梅芙专料（8铁2钢·重12）', counts: { iron: 8, steel: 2 } },
  zeroSteel: { label: '10轻铁0钢（缺钢反例）', counts: { iron: 10 } },
  heavy: { label: '4铁6钢（重16超重反例）', counts: { iron: 4, steel: 6 } },
  lightEdge: { label: '8铁1钢1秘银（重10.5·略轻于艾琳趁手）', counts: { iron: 8, steel: 1, mithril: 1 } },
};

const STEP_LABELS = {
  mix: '回到配料调整轻铁/精钢',
  craft: '回到剑型切「单手剑」',
  hammer: '回到锻打敲进白线成形',
  fit: '可在落柄切木柄拿满小费',
  forge: '先用梅芙专料亲手锻造',
  submit: '切回已绑定的梅芙客供剑',
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Mounts the interactive Second Forge teaching & Maeve trial panel into `container`.
 * Returns `{ refresh, unmount, close, getStatus, openBenchNow }`.
 */
export function mountSecondForge(container, {
  openBench = defaultOpenBench,
  onToast = null,
  onSettled = null,
  onInspect = null,
  onClose = null,
  onStateChange = null,
  allowCrossCheckPanel = false,
  reviewTools = false,
  benchParent = null,
} = {}) {
  if (!container) throw new Error('mountSecondForge requires a valid container element');
  peopleReady().catch(() => {});

  let mounted = true;
  let slipCollapsed = !reviewTools;
  let simOpen = false;
  let simRecipeKey = 'maeve';
  let simGrip = 'one';
  let simFormed = true;
  let selectedItemId = null;
  let activeBench = null;
  let activeCraft = null;
  let startLock = false;
  let submitLock = false;
  let lastBanner = null; // { kind: 'info'|'err'|'ok', text, retryable?: boolean }
  let settledPayload = null;

  const root = document.createElement('div');
  root.className = reviewTools ? 'sf-root' : 'sf-root sf-play';
  if (onInspect) root.classList.add('sf-campaign');
  root.setAttribute('data-second-forge-root', '1');
  container.replaceChildren(root);

  function notify(text, kind = 'info', extra = {}) {
    lastBanner = { kind, text, ...extra };
    onToast?.(text);
  }

  function onInterrupt() {
    if (activeBench && activeCraft) {
      saveTrialCraft(activeCraft);
    }
  }

  function onVisibilityChange() {
    if (document.visibilityState === 'hidden') onInterrupt();
  }

  function teardownBench() {
    window.removeEventListener('pagehide', onInterrupt);
    window.removeEventListener('blur', onInterrupt);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    activeBench?.close();
    activeBench = null;
    activeCraft = null;
    startLock = false;
  }

  function launchBench() {
    if (!mounted || startLock || activeBench) return;
    if (simGrip !== 'one') {
      sfx.warn();
      notify('当前试算选了双手重剑（艾琳左手举盾只能用单手剑），请先切回「单手剑」再开炉！', 'err');
      render();
      return;
    }
    const status = getTrialStatus();
    if (!status.active) {
      sfx.warn();
      notify('先去街灯后屋找梅芙接下试单。', 'err');
      render();
      return;
    }
    if (status.stage === 'ready') {
      notify('梅芙客供巡防剑已出炉，请直接在下方由哈克验收并结算。', 'info');
      render();
      return;
    }
    if (status.stage === 'delivered') {
      notify('巡防试单已结清，不可重复开炉。', 'info');
      render();
      return;
    }

    startLock = true;
    const started = startTrialForge({ handle: status.handleChoice });
    if (!started.ok) {
      startLock = false;
      sfx.warn();
      notify(
        started.reason === 'save_failed'
          ? '存档写入失败，未能保存开炉状态，请清理存储空间后重试。'
          : `当前不可开炉（${started.reason}）`,
        'err',
        { retryable: started.reason === 'save_failed' }
      );
      render();
      return;
    }

    const curState = getWorldState();
    const metrics = patrolSupplyMetrics();
    const kept = curState.social?.smallGuild?.patrolSupply?.craft;
    activeCraft = validCraft(kept)
      ? structuredClone(kept)
      : newCraft({
        metrics,
        profileId: 'light',
        seed: Date.now() & 0x7fffffff,
        easy: false,
        luck: 0.4,
        handle: status.handleChoice === 'leather' ? 'leather' : 'wood',
      });
    saveTrialCraft(activeCraft);

    window.addEventListener('pagehide', onInterrupt);
    window.addEventListener('blur', onInterrupt);
    document.addEventListener('visibilitychange', onVisibilityChange);

    root.hidden = true;
    activeBench = openBench({
      parent: benchParent || document.getElementById('world-app') || container,
      craft: activeCraft,
      metrics,
      order: patrolSupplySpec(),
      first: false,
      opened: Boolean(kept),
      save: (c) => saveTrialCraft(c),
      commit(c) {
        return finishTrialForge(c);
      },
      done(item) {
        teardownBench();
        root.hidden = false;
        const stNow = getTrialStatus();
        selectedItemId = item?.itemId || stNow.itemId || null;
        notify('剑打好了。看看成品，再交给哈克。', 'ok');
        onStateChange?.(stNow);
        render();
      },
      exit: {
        keep() {
          if (activeCraft) saveTrialCraft(activeCraft);
          teardownBench();
          root.hidden = false;
          notify('剑坯留在砧上，回来接着打。', 'info');
          onStateChange?.(getTrialStatus());
          render();
        },
        drop() {
          const ab = abandonTrialForge();
          teardownBench();
          root.hidden = false;
          if (ab.ok) {
            notify(`这一炉的料收好了，可以重新开炉。`, 'info');
          } else {
            notify('未能放弃当前剑坯，请稍后重试。', 'err');
          }
          onStateChange?.(getTrialStatus());
          render();
        },
      },
    });
    startLock = false;
  }

  function handleSubmit() {
    if (submitLock) return;
    const status = getTrialStatus();
    const targetId = selectedItemId || status.itemId || null;
    submitLock = true;
    const res = submitTrial({
      itemId: targetId,
      onSettled: (facts, payload) => {
        settledPayload = payload;
        onSettled?.(facts, payload);
      },
    });
    submitLock = false;

    if (res.ok) {
      sfx.stamp();
      setTimeout(() => sfx.coin(), 90);
      settledPayload = res;
      notify(
        res.recoveredFromHalfWrite
          ? `已补全原交剑收据（${res.receiptNo}），货款先前已入账，未重复付款。`
          : `哈克验收通过！实收净工钱 +${res.paidGold} 金（收据 ${res.receiptNo}），艾琳已领剑上岗。`,
        'ok'
      );
    } else if (res.reason === 'save_failed') {
      sfx.warn();
      notify('存档写入失败：本次交付已完整回滚（未扣剑、未入账、未触发镜头），清理空间后可直接点此重试。', 'err', { retryable: true });
    } else if (res.reason === 'already_delivered') {
      sfx.warn();
      notify('本单已结清收款，重复点击不会再次发钱或造收据。', 'info');
    } else if (res.reason === 'maeve_supply_bound') {
      sfx.warn();
      notify('不可改交他剑：梅芙客供巡防剑已出炉，本单只认该绑定剑。', 'err');
    } else if (res.reason === 'trial_requires_hand_forged') {
      sfx.warn();
      notify('梅芙试单要求亲手用客料新造单手剑，货架现货与旧剑不可替交。', 'err');
    } else {
      sfx.warn();
      notify(`当前无法提交验收（${res.reason}），钱与库存均未变动。`, 'err');
    }
    onStateChange?.(getTrialStatus());
    render();
  }

  function render() {
    if (!mounted) return;
    const state = getWorldState();
    const status = getTrialStatus(state);
    const stage = status.stage;
    const allItems = Object.values(state.items || {});
    if (!reviewTools || !selectedItemId || !state.items?.[selectedItemId]) {
      selectedItemId = status.itemId || allItems.find((x) => x.owner === 'warehouse')?.itemId || allItems[0]?.itemId || null;
    }

    const activeSimRecipe = SIM_RECIPES[simRecipeKey] || SIM_RECIPES.maeve;
    const realSupplyPrev = previewTrial({
      counts: status.suppliedCounts,
      grip: 'one',
      handle: status.handleChoice,
      formed: true,
    }, state);
    const preForgePrev = previewTrial({
      counts: activeSimRecipe.counts,
      grip: simGrip,
      handle: status.handleChoice,
      formed: simFormed,
      previewOnly: simRecipeKey !== 'maeve',
    }, state);

    const scale = trialWeight(status, realSupplyPrev.weight, state.social?.smallGuild?.patrolSupply?.craft);
    const shownWeight = reviewTools && !status.boundItem ? preForgePrev.weight : scale.weight;
    const weightPass = shownWeight >= status.orderSpec.minWeight && shownWeight <= status.orderSpec.maxWeight;
    const selectedItem = selectedItemId ? state.items[selectedItemId] : null;
    const handle = status.handle || status.handleChoice;
    const net = status.paidGold ?? realSupplyPrev.handleQuotes[handle].netPaid;
    const itemPrev = (stage === 'ready' || stage === 'accepted' || stage === 'forging') && selectedItem
      ? previewTrial({ itemId: selectedItem.itemId }, state)
      : null;

    const whIron = getWarehouseMatCount(state, 'iron');
    const whSteel = getWarehouseMatCount(state, 'steel');
    const bagIron = getBagMatCount(state, 'iron');
    const bagSteel = getBagMatCount(state, 'steel');

    const stepIdx = stage === 'delivered' ? 3 : stage === 'ready' ? 2 : stage === 'forging' ? 1 : 0;
    const verified = verifyOrderDelivery(state, status.orderId);
    const feel = describePatrolSwordFeel(verified);
    const rackDisp = queryGuildRoomDisplays(state).byKey['lamp-backroom/rack'];

    // Left column: Finn cue + collapsible order slip + live status metrics
    const leftHtml = `
      <section class="sf-card" aria-label="梅芙试单与芬恩指点">
        <div class="sf-head">
          <h2>第二炉 · 巡防剑</h2>
          <div class="sf-badges">
            <span class="sf-pill" id="sf-gold-pill">${state.gold} 金</span>
            <span class="sf-pill teal" id="sf-stage-pill" data-stage="${stage}">${
              stage === 'delivered' ? '已验收'
                : stage === 'ready' ? '已出炉待验'
                : stage === 'forging' ? '炉火续打中'
                : stage === 'accepted' ? '已接试单'
                : '待梅芙授权'
            }</span>
            ${onClose ? '<button type="button" class="sf-btn sm" id="sf-close-btn" aria-label="关闭">✕</button>' : ''}
          </div>
        </div>

        <ol class="sf-steps" id="sf-steps">
          <li class="${stepIdx === 0 ? 'on' : stepIdx > 0 ? 'past' : ''}">1.备料定柄</li>
          <li class="${stepIdx === 1 ? 'on' : stepIdx > 1 ? 'past' : ''}">2.四工序锻造</li>
          <li class="${stepIdx === 2 ? 'on' : stepIdx > 2 ? 'past' : ''}">3.哈克验收</li>
          <li class="${stepIdx === 3 ? 'on' : ''}">4.签收</li>
        </ol>

        <div class="sf-finn" id="sf-finn-cue">
          <span class="sf-finn-tag">芬恩</span>
          <p>${onInspect && stage === 'ready' ? esc(scale.result) : esc(FINN_SECOND_FORGE_CUE)}</p>
        </div>

        <div class="sf-slip" id="sf-kraft-slip" data-collapsed="${slipCollapsed ? '1' : '0'}">
          <div class="sf-slip-bar">
            <span class="sf-slip-title">巡防剑 · 哈克验，艾琳用</span>
            <button type="button" class="sf-btn sm" id="sf-slip-toggle">${slipCollapsed ? '展开试单' : '收起试单'}</button>
          </div>
          <div class="sf-slip-body" id="sf-slip-body" ${slipCollapsed ? 'hidden' : ''}>
            <div class="sf-slip-grid">
              <div>• <b>谁出料</b>：梅芙专供 <b>8 轻铁 + 2 精钢</b>（料值 84 金）</div>
              <div>• <b>为何单手</b>：左手举盾，右手持剑</div>
              <div>• <b>验收标准</b>：单手剑 · 重 <b>9–15</b>（艾琳趁手 <b>11–15</b>）· 精钢 <b>≥ 1</b></div>
              <div>• <b>交予何人</b>：哈克验收，艾琳佩用</div>
            </div>
          </div>
        </div>

        <div class="sf-metrics" id="sf-metrics">
          <div class="sf-metric ${preForgePrev.grip === 'one' ? 'ok' : 'bad'}">
            <small>剑型 / 握法</small>
            <strong>${preForgePrev.grip === 'one' ? '单手剑 ✓' : '双手重剑 ✕'}</strong>
          </div>
          <div class="sf-metric ${weightPass ? 'ok' : 'bad'}">
            <small>${reviewTools && !status.boundItem ? '坯重' : scale.name} ${status.orderSpec.minWeight}–${status.orderSpec.maxWeight}</small>
            <strong>${shownWeight}</strong>
          </div>
          <div class="sf-metric ${preForgePrev.steelEquiv >= 1 ? 'ok' : 'bad'}">
            <small>精钢(≥1)</small>
            <strong>${preForgePrev.steelEquiv} 份</strong>
          </div>
          <div class="sf-metric ok">
            <small>${status.settled ? '实收' : '预计工钱'}</small>
            <strong>${net} 金</strong>
          </div>
        </div>

        <div class="sf-lock-box" id="sf-lock-note">
          ${reviewTools ? `梅芙只出这一炉专料（8 轻铁 + 2 精钢，料值 84 金），<b>不入仓、不扣你的库存</b>（铺内炉房仓 ${whIron}铁${whSteel}钢 + 行囊 ${bagIron}铁${bagSteel}钢 完好不动），要求亲手新造，不可用货架现货或旧剑替交。` : esc(status.boundItem ? scale.result : scale.instruction)}
        </div>
      </section>
    `;

    // Right column: stage-driven decisions, simulator, bench controls, submission & anti-substitution, cross-check
    let bodyHtml = '';
    if (lastBanner && !(onInspect && stage === 'ready' && lastBanner.kind === 'ok') && (reviewTools || stage !== 'delivered')) {
      bodyHtml += `
        <div class="sf-banner ${lastBanner.kind}" id="sf-banner" role="status">
          ${esc(lastBanner.text)}
          ${lastBanner.retryable && stage === 'ready'
            ? `<div style="margin-top:6px"><button type="button" class="sf-btn gold sm" id="sf-retry-submit">重试提交验收</button></div>`
            : ''}
        </div>
      `;
    }

    if (!status.active) {
      bodyHtml += `
        <div class="sf-diag fail" id="sf-not-accepted" data-sf-verdict="fail">
          <b>尚未获得梅芙试单授权</b>：交完布兰的剑后，去街灯后屋找梅芙。
        </div>
      `;
    } else if (stage === 'accepted' || stage === 'forging') {
      const woodNet = realSupplyPrev.handleQuotes.wood.netPaid;
      const leatherNet = realSupplyPrev.handleQuotes.leather.netPaid;
      const canLaunch = preForgePrev.eligible && simRecipeKey === 'maeve';
      bodyHtml += `
        <div style="font-size:11.5px;font-weight:800;margin-bottom:4px;color:#4a2414">选握柄 · 不改重量，落柄前能换</div>
        <div class="sf-choice-row">
          <button type="button" class="sf-choice-btn ${status.handleChoice === 'wood' ? 'on' : ''}" id="sf-handle-wood" data-sf-handle="wood">
            <b>木柄 · 净收 ${woodNet} 金</b>
            <small>含 ${status.orderSpec.tipGold} 金小费</small>
          </button>
          <button type="button" class="sf-choice-btn ${status.handleChoice === 'leather' ? 'on' : ''}" id="sf-handle-leather" data-sf-handle="leather">
            <b>皮缠柄 · 净收 ${leatherNet} 金</b>
            <small>挥剑稍快，无小费</small>
          </button>
        </div>

        ${onInspect ? '<div class="sf-sample"><canvas aria-label="所选握柄与剑身预览"></canvas></div>' : `<div class="sf-sim" id="sf-sim-box">
          <div class="sf-sim-head">
            <span>配料与剑型 · 仅供试算</span>
            <button type="button" class="sf-btn sm" id="sf-sim-toggle">${simOpen ? '收起试算' : '打开试算'}</button>
          </div>
          <div class="sf-sim-body" id="sf-sim-body" ${simOpen ? '' : 'hidden'}>
            <div class="sf-sim-pills">
              <button type="button" class="sf-btn sm ${simGrip === 'one' ? 'teal' : ''}" data-sf-sim-grip="one">单手剑（目标）</button>
              <button type="button" class="sf-btn sm ${simGrip === 'two' ? 'crimson' : ''}" data-sf-sim-grip="two">错选双手重剑</button>
              <button type="button" class="sf-btn sm ${simFormed ? 'teal' : ''}" data-sf-sim-formed="true">已成形</button>
              <button type="button" class="sf-btn sm ${!simFormed ? 'crimson' : ''}" data-sf-sim-formed="false">未成形反例</button>
            </div>
            <div class="sf-sim-pills">
              ${Object.entries(SIM_RECIPES).map(([k, r]) => `
                <button type="button" class="sf-btn sm ${simRecipeKey === k ? 'gold' : ''}" data-sf-sim-recipe="${k}">${esc(r.label)}</button>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="sf-diag ${preForgePrev.eligible ? 'ok' : 'fail'}" id="sf-diagnostics" ${!reviewTools && !simOpen && canLaunch ? 'hidden' : ''} data-sf-verdict="${preForgePrev.eligible ? 'ok' : 'fail'}" data-sf-reason="${esc(preForgePrev.reason)}" data-sf-back-step="${esc(preForgePrev.backToStep || '')}">
          <b>${preForgePrev.eligible
            ? (simRecipeKey === 'maeve'
              ? `✅ 方案达标 · ${preForgePrev.eileenComfort.label}（验收 9–15）`
              : `⚠️ 试算预览达标（仅预览，未扣料亦不提供该材料；实际开炉须用梅芙专料 8铁2钢）`)
            : `❌ 提前拦截：当前方案必然无法通过验收（${esc(preForgePrev.reasonText)}）`}</b>
          ${preForgePrev.backToStep ? `<div style="margin-top:3px"><b>改法定位</b>：${esc(STEP_LABELS[preForgePrev.backToStep] || preForgePrev.backToStep)}</div>` : ''}
          <ul>
            ${preForgePrev.gaps.map((g) => `<li>${g.ok ? '✓' : '✕'} ${esc(g.message)}</li>`).join('')}
          </ul>
          ${(!canLaunch) ? `<div style="margin-top:5px"><button type="button" class="sf-btn teal sm" id="sf-sim-reset">恢复梅芙专料单手方案（8铁2钢）</button></div>` : ''}
        </div>`}

        <div class="sf-actions">
          ${stage === 'forging'
            ? `<button type="button" class="sf-btn gold grow" id="sf-resume-forge" ${canLaunch ? '' : 'disabled'}>继续打巡防剑</button>
               <button type="button" class="sf-btn crimson sm" id="sf-abandon-forge">退料重打</button>`
            : `<button type="button" class="sf-btn gold grow" id="sf-start-forge" ${canLaunch ? '' : 'disabled'}>点火上砧 · 打巡防剑</button>`}
        </div>
        ${status.attempts > 0 ? `<div style="font-size:10.5px;color:#664024;margin-top:4px">用原来的料重打了 ${status.attempts} 次。</div>` : ''}

        ${reviewTools ? `<details style="margin-top:6px;font-size:11px;color:#4a2414" id="sf-presubmit-guard">
          <summary style="cursor:pointer;font-weight:800">🛡️ 核验防替交规则（未出炉前不可交货架剑/旧剑）</summary>
          <div style="margin-top:5px">
            <div class="sf-items-grid">
              ${allItems.map((it) => `
                <button type="button" class="sf-item-btn locked ${it.itemId === selectedItemId ? 'on' : ''}" data-sf-pick-item="${esc(it.itemId)}">
                  <strong>${esc(it.customName || it.label)}</strong>
                  <small>重${it.weight} 钢${it.steel} · ${esc(it.owner)} · 不可替交</small>
                </button>
              `).join('')}
            </div>
            ${itemPrev ? `<div class="sf-diag fail" id="sf-presubmit-verdict" data-sf-item-reason="${esc(itemPrev.reason)}">${esc(itemPrev.reasonText)}</div>` : ''}
            <button type="button" class="sf-btn sm crimson" id="sf-try-presubmit">尝试用选中旧剑交单（验证被拒）</button>
          </div>
        </details>` : ''}
      `;
    } else if (stage === 'ready') {
      const bound = status.boundItem;
      const isBoundSelected = Boolean(selectedItem && bound && selectedItem.itemId === bound.itemId);
      const dispPrev = itemPrev || previewTrial({ itemId: bound.itemId }, state);
      bodyHtml += `
        <div class="sf-sword-box" id="sf-ready-sword">
          <div class="sf-sword-art">${onInspect ? '<canvas aria-label="这把剑的实际外观"></canvas>' : renderWeaponUnifiedSVG(selectedItem || bound, {
            orientation: 'horizontal',
            glow: !state.settings?.reduceFlash,
            scaleMode: 'hand',
            makerMark: true,
          })}</div>
          <div class="sf-sword-meta">
            <strong style="color:#ffe59d;display:block">${esc((selectedItem || bound).customName || (selectedItem || bound).label)}</strong>
            <span>炉印：<b>${esc((selectedItem || bound).makerMark)}</b></span><br>
            <span>重${(selectedItem || bound).weight} · 钢${(selectedItem || bound).steel} · ${esc(HANDLE_LABELS[(selectedItem || bound).handle] || (selectedItem || bound).handle)} · ${(selectedItem || bound).grip === 'two' ? '双手剑' : '单手剑'}</span>
          </div>
        </div>

        <div class="sf-diag ${dispPrev.eligible ? 'ok' : 'fail'}" id="sf-submit-verdict" data-sf-reason="${esc(dispPrev.reason)}" data-sf-net="${dispPrev.netPaid ?? 0}">
          <b>${dispPrev.eligible
            ? `${onInspect ? "预计工钱 " : "巡防剑合格 · 工钱 +"}${dispPrev.netPaid} 金（总价 ${dispPrev.grossTotal} − 来料 ${dispPrev.suppliedDeduction}）`
            : `❌ ${esc(dispPrev.reasonText)}（0 金）`}</b>
          ${!isBoundSelected && bound
            ? `<div style="margin-top:5px"><button type="button" class="sf-btn teal sm" id="sf-pick-bound">切回已绑定的梅芙客供剑</button></div>`
            : ''}
        </div>

        ${reviewTools ? `<div style="font-size:11px;font-weight:700;margin-bottom:4px;color:#4a2414">当前铺内剑件（仅认已绑定的梅芙客供剑 ID：<code>${esc(bound.itemId)}</code>）</div>
        <div class="sf-items-grid" id="sf-candidate-list">
          ${allItems.map((it) => {
            const isBound = it.itemId === bound.itemId;
            return `
              <button type="button" class="sf-item-btn ${it.itemId === selectedItemId ? 'on' : ''} ${isBound ? '' : 'locked'}" data-sf-pick-item="${esc(it.itemId)}" data-bound="${isBound ? '1' : '0'}">
                <strong>${esc(it.customName || it.label)}</strong>
                <small>重${it.weight} · ${isBound ? '梅芙客供绑定剑 ✓' : `${esc(it.owner)} · 不可替交`}</small>
              </button>
            `;
          }).join('')}
        </div>` : ''}

        <div class="sf-actions">
          <button type="button" class="sf-btn gold grow" id="sf-submit-btn" ${dispPrev.eligible ? '' : 'disabled'}>
            ${dispPrev.eligible ? onInspect ? "请哈克验剑" : `交给哈克（+${dispPrev.netPaid} 金）` : '仅可交付已绑定梅芙客供剑'}
          </button>
        </div>
      `;
    } else if (stage === 'delivered') {
      const f = status.facts;
      bodyHtml += `
        <div class="sf-banner ok" id="sf-settled-card" data-receipt="${esc(status.receiptNo || '')}">
          <b>哈克已签收</b><br>
          收据 <b>${esc(status.receiptNo)}</b> · 艾琳领用<br>
          实收净工钱：<b>${status.paidGold} 金</b> ｜ 握柄：<b>${esc(HANDLE_LABELS[status.handle] || status.handle)}</b> ｜ 重 <b>${status.weight}</b> ｜ 当前余额：<b>${state.gold} 金</b>
        </div>

        ${reviewTools ? `<div class="sf-actions" style="margin-bottom:6px">
          <button type="button" class="sf-btn sm" id="sf-submit-again-test">测试重复提交（应拦截不重付）</button>
        </div>` : ''}

        ${allowCrossCheckPanel ? `
          <div class="sf-lock-box" id="sf-cross-panel" data-cross-verified="${status.crossCheck.crossVerified ? '1' : '0'}">
            <b>🔍 双向核对顺序验证（先艾琳或先剑架皆可，重复查看不加钱不增料）</b>
            <div class="sf-actions" style="margin-top:5px">
              <button type="button" class="sf-btn sm ${status.crossCheck.eileenSeen ? 'teal' : 'gold'}" id="sf-check-eileen">
                ${status.crossCheck.eileenSeen ? '✓ 已见巡哨艾琳' : '先去广场见艾琳'}
              </button>
              <button type="button" class="sf-btn sm ${status.crossCheck.rackChecked ? 'teal' : 'gold'}" id="sf-check-rack">
                ${status.crossCheck.rackChecked ? '✓ 已看后屋剑架' : '先看面包房后屋剑架'}
              </button>
            </div>
            <div style="margin-top:5px;font-size:11px;line-height:1.45" id="sf-cross-detail">
              • 艾琳实感：${status.crossCheck.eileenSeen ? esc(feel.summary) : '尚未在街上核对巡哨艾琳'}<br>
              • 剑架挂签：${status.crossCheck.rackChecked ? `已签收 · 收据 ${esc(rackDisp.receiptNo)} · 物品 ${esc(rackDisp.itemId)}` : '尚未查看街灯后屋剑架'}<br>
              • 双向状态：<b>${status.crossCheck.crossVerified ? '✅ 已双向印证（艾琳佩剑与后屋挂签为同一把剑）' : (status.crossCheck.eileenSeen ? '已先见艾琳，待查后屋剑架' : status.crossCheck.rackChecked ? '已先看剑架，待见巡哨艾琳' : '待核对')}</b>
            </div>
          </div>
        ` : ''}

        ${reviewTools ? `<details open style="font-size:11px;color:#4a2414">
          <summary style="cursor:pointer;font-weight:800">交接共享事实（仅传已存在字段）</summary>
          <pre class="sf-facts-pre" id="sf-facts-json">${esc(JSON.stringify(f, null, 2))}</pre>
        </details>` : ''}
      `;
    }

    const rightHtml = `<section class="sf-card" aria-label="试单操作与验收">${bodyHtml}</section>`;

    // The picker re-renders on selection. Keep its verdict and action reachable.
    const guardOpen = root.querySelector('#sf-presubmit-guard')?.open;
    const scroll = [...root.querySelectorAll('.sf-col')].map(col => col.scrollTop);
    root.innerHTML = `
      <div class="sf-shell">
        <div class="sf-col">${leftHtml}</div>
        <div class="sf-col">${rightHtml}</div>
      </div>
    `;

    if (onInspect) {
      root.dataset.stage = stage;
      const slot = root.querySelector('canvas');
      if (slot) {
        const blade = swordFlat(swordLook(status.boundItem || { grip:'one',materialCounts:{ iron:8,steel:2 } }), handle, { mark: stage === 'ready' });
        slot.width = blade.width; slot.height = blade.height;
        slot.getContext('2d').drawImage(blade, 0, 0);
      }
    }
    const guard = root.querySelector('#sf-presubmit-guard');
    if (guard && guardOpen) guard.open = true;
    root.querySelectorAll('.sf-col').forEach((col, index) => {
      if (scroll[index]) col.scrollTop = scroll[index];
    });

    // Wire events
    root.querySelector('#sf-close-btn')?.addEventListener('click', () => {
      sfx.tap();
      teardownBench();
      onClose?.();
    });
    root.querySelector('#sf-slip-toggle')?.addEventListener('click', () => {
      sfx.tap();
      slipCollapsed = !slipCollapsed;
      render();
    });
    root.querySelectorAll('[data-sf-handle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        const h = btn.getAttribute('data-sf-handle');
        const result = setTrialHandleChoice(h);
        if (!result.ok) notify('握柄没能保存，仍按原来的选择。请重试。', 'err');
        else lastBanner = null;
        onStateChange?.(getTrialStatus());
        render();
      });
    });
    root.querySelector('#sf-sim-toggle')?.addEventListener('click', () => {
      sfx.tap();
      simOpen = !simOpen;
      render();
    });
    root.querySelectorAll('[data-sf-sim-grip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        simGrip = btn.getAttribute('data-sf-sim-grip');
        render();
      });
    });
    root.querySelectorAll('[data-sf-sim-formed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        simFormed = btn.getAttribute('data-sf-sim-formed') === 'true';
        render();
      });
    });
    root.querySelectorAll('[data-sf-sim-recipe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        simRecipeKey = btn.getAttribute('data-sf-sim-recipe');
        render();
      });
    });
    root.querySelector('#sf-sim-reset')?.addEventListener('click', () => {
      sfx.select();
      simRecipeKey = 'maeve';
      simGrip = 'one';
      simFormed = true;
      render();
    });
    root.querySelector('#sf-start-forge')?.addEventListener('click', () => {
      sfx.hiss();
      launchBench();
    });
    root.querySelector('#sf-resume-forge')?.addEventListener('click', () => {
      sfx.hiss();
      launchBench();
    });
    root.querySelector('#sf-abandon-forge')?.addEventListener('click', () => {
      sfx.tap();
      if (onInspect && !window.confirm('把这炉剑坯熔掉重打？原来的料会退回，锻造进度会清空。')) return;
      const res = abandonTrialForge();
      if (res.ok) {
        notify(`这一炉的料收好了，可以重新开炉。`, 'info');
      } else {
        notify(`当前无法放弃（${res.reason}）`, 'err');
      }
      onStateChange?.(getTrialStatus());
      render();
    });
    root.querySelectorAll('[data-sf-pick-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.select();
        selectedItemId = btn.getAttribute('data-sf-pick-item');
        render();
      });
    });
    root.querySelector('#sf-pick-bound')?.addEventListener('click', () => {
      if (!status.itemId) return;
      sfx.select();
      selectedItemId = status.itemId;
      render();
    });
    root.querySelector('#sf-try-presubmit')?.addEventListener('click', handleSubmit);
    root.querySelector('#sf-submit-btn')?.addEventListener('click', onInspect ? () => onInspect(status.itemId) : handleSubmit);
    root.querySelector('#sf-retry-submit')?.addEventListener('click', handleSubmit);
    root.querySelector('#sf-submit-again-test')?.addEventListener('click', handleSubmit);

    root.querySelector('#sf-check-eileen')?.addEventListener('click', () => {
      sfx.select();
      const r = recordTrialEileenCheck();
      if (r.ok) {
        notify(r.crossVerified ? '已在广场核对艾琳佩剑，与后屋挂签双向印证一致！' : '已先在广场见巡哨艾琳，接下来可查后屋剑架双向核对。', 'ok');
      }
      onStateChange?.(getTrialStatus());
      render();
    });
    root.querySelector('#sf-check-rack')?.addEventListener('click', () => {
      sfx.select();
      const r = recordTrialRackCheck();
      if (r.ok) {
        notify(r.crossVerified ? '已核对街灯后屋剑架挂签，与艾琳佩剑双向印证一致！' : '已先核对后屋剑架挂签，接下来可去广场见巡哨艾琳。', 'ok');
      }
      onStateChange?.(getTrialStatus());
      render();
    });
  }

  render();

  return {
    refresh: render,
    getStatus: () => getTrialStatus(),
    getSettledPayload: () => settledPayload,
    openBenchNow: launchBench,
    close() {
      teardownBench();
      onClose?.();
    },
    unmount() {
      mounted = false;
      teardownBench();
      root.remove();
    },
  };
}

export {
  FINN_SECOND_FORGE_CUE,
  getTrialStatus,
  previewTrial,
  submitTrial,
};
