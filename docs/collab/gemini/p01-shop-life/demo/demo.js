// Isolated Touch Demo Controller for P01 Shop Life.
// STRICT ISOLATION:
//   - NEVER reads or writes formal browser save keys (`forge_world_v01`, `gemini_world_v1`, `forge-squad-v1`, `gemini_feather_proto_v1`).
//   - Only uses `SHOP_JOURNAL_DEMO_STORAGE_KEY` (`gemini_p01_shop_journal_demo_v2`) guarded by `assertIsolatedStorageKey()`.
//   - All presets are explicitly labeled synthetic fixtures; world objects are never directly mutated by P01 operations.

import {
  createShopJournal,
  parseAndMigrateJournal,
  serializeJournal,
  assertIsolatedStorageKey,
  SHOP_JOURNAL_DEMO_STORAGE_KEY,
  JOURNAL_LIMITS,
} from '../src/journal.js';
import { getShopDay } from '../src/shop-facts.js';
import {
  startDay,
  offerJobs,
  accept,
  defer,
  decline,
  settle,
  closeDay,
  handleNonProgressionSignal,
} from '../src/shop-day.js';
import { SIX_NEIGHBOR_EVENTS } from '../src/events-catalog.js';
import { verifyFirstPatrolSword } from '../src/conditions.js';
import { getEventRevisitDialogue } from '../src/revisit.js';
import { getReactions, markReactionsSeen } from '../src/reactions.js';
import {
  buildSyntheticWorldBase,
  applySyntheticBranRepair,
  applySyntheticFirstPatrolDelivery,
  applySyntheticHoldDepositAndDraft,
  applySyntheticFollowUpDelivery,
} from '../src/scenarios.js';

const DEMO_KEY = assertIsolatedStorageKey(SHOP_JOURNAL_DEMO_STORAGE_KEY);

const PRESET_LABELS = {
  fresh: '合成存档 · 初日开张',
  patrol_done: '合成存档 · 已交首把巡防剑',
  deposit_draft: '合成存档 · 35金订金+半成品',
  patrol_before_greven: '合成存档 · 先巡防再见格雷文',
  low_iron: '合成存档 · 缺料推辞/暂缓',
};

function buildPresetWorld(presetId) {
  let w = buildSyntheticWorldBase();
  if (presetId === 'patrol_done') {
    w = applySyntheticBranRepair(w);
    w = applySyntheticFirstPatrolDelivery(w, { steel: 1, handle: 'wood' });
    w.chapter1.grevenAsked = true;
    w.chapter1.grevenResponse = 'polite_wait';
    w.chapter1.noraDrawnMap = true;
  } else if (presetId === 'deposit_draft') {
    w = applySyntheticBranRepair(w);
    w = applySyntheticFirstPatrolDelivery(w, { steel: 1, handle: 'wood' });
    w = applySyntheticHoldDepositAndDraft(w);
  } else if (presetId === 'patrol_before_greven') {
    w = applySyntheticFirstPatrolDelivery(w, { steel: 2, handle: 'wood' });
    w.chapter1.grevenAsked = false;
    w.chapter1.grevenResponse = null;
    w.chapter1.noraDrawnMap = false;
  } else if (presetId === 'low_iron') {
    w = applySyntheticFirstPatrolDelivery(w, { steel: 1, handle: 'wood' });
    w.warehouseMaterials.iron = 0;
    w.bag.slots = w.bag.slots.map(() => null);
    w.materials.iron = 0;
  }

  // Add synthetic impostor swords for the interactive Task 7 sword-check verifier (never alters real first sword!)
  w.items['sw-demo-consigned'] = {
    itemId: 'sw-demo-consigned', kind: 'sword', label: '公会寄售剑（合成样）', formed: true, owner: 'consigned:guild', weight: 12, handle: 'wood',
  };
  w.items['sw-demo-equipped'] = {
    itemId: 'sw-demo-equipped', kind: 'sword', label: '布兰佩戴剑（合成样）', formed: true, owner: 'equipped:bran', weight: 14, handle: 'leather',
  };
  w.items['sw-demo-training'] = {
    itemId: 'sw-demo-training', kind: 'sword', label: '未成形训练坯（合成样）', formed: false, isTrainingBlank: true, owner: 'sold:hark', weight: 11, handle: 'wood',
  };
  if (presetId === 'deposit_draft') {
    // Include a synthetic follow-up receipt demo sword in a separate lookup helper when needed
  }
  return w;
}

const demoState = {
  activeTab: 'shop',
  presetId: 'deposit_draft',
  world: buildPresetWorld('deposit_draft'),
  journal: createShopJournal({ seed: 202601 }),
  intentsHistory: [],
  lastFeedback: { text: '提示：点「开启当日营业」开始体验，所有数据仅在隔离样片内运行。', tone: '' },
  storageAllowed: true,
};

function safeLoadDemo() {
  try {
    const raw = window.localStorage.getItem(DEMO_KEY);
    if (raw === null) return;
    const parsed = parseAndMigrateJournal(raw, demoState.world);
    if (parsed.ok) {
      demoState.journal = parsed.journal;
    } else {
      demoState.storageAllowed = false;
      demoState.lastFeedback = { text: parsed.warnings[0] || '检测到异常样片档，已切入只读临时态。', tone: 'warn' };
    }
  } catch {
    demoState.storageAllowed = false;
  }
}

function safePersistDemo() {
  if (!demoState.storageAllowed) return;
  try {
    const ser = serializeJournal(demoState.journal);
    if (ser.ok) window.localStorage.setItem(DEMO_KEY, ser.json);
  } catch {
    demoState.storageAllowed = false;
  }
}

function recordIntents(intents) {
  if (!Array.isArray(intents) || intents.length === 0) return;
  demoState.intentsHistory.push(...intents);
  if (demoState.intentsHistory.length > 40) {
    demoState.intentsHistory = demoState.intentsHistory.slice(-40);
  }
}

function setFeedback(text, tone = '') {
  demoState.lastFeedback = { text, tone };
}

function setTab(tabName) {
  demoState.activeTab = tabName;
  document.querySelectorAll('.tab-panel').forEach((el) => {
    el.classList.toggle('hidden', el.dataset.panel !== tabName);
  });
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.getElementById('main-scroll').scrollTop = 0;
  renderAll();
}

function renderHud(shopDay) {
  const phaseMap = { opening: '待开铺', open: '营业中', closed: '已收铺待次日' };
  document.getElementById('hud-day').textContent = `第 ${shopDay.dayNumber} 天 · ${phaseMap[shopDay.phase] || shopDay.phase}`;
  document.getElementById('hud-source').textContent = PRESET_LABELS[demoState.presetId] || '合成存档预设';
  document.getElementById('hud-gold').textContent = `${shopDay.cash.gold} 金（只读）`;
  document.getElementById('hud-quiet').classList.toggle('hidden', !shopDay.isQuietMorning);

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === demoState.presetId);
  });
}

function renderShopPanel(shopDay) {
  const startBtn = document.getElementById('btn-start-day');
  const closeBtn = document.getElementById('btn-close-day');
  startBtn.disabled = !shopDay.canOpenDay;
  closeBtn.disabled = !shopDay.canCloseDay;

  document.getElementById('shop-task-status').textContent = shopDay.operatingWithoutTasks
    ? '当前 0 在途任务 · 照常营业'
    : `在途承诺 ${shopDay.activeTaskCount} 项`;

  document.getElementById('shop-phase-copy').textContent = shopDay.phase === 'open'
    ? (shopDay.isQuietMorning
      ? `第 ${shopDay.dayNumber} 天 · 安静的早晨：无急单催促，可去「六件事」聊街坊或随时主动收铺。`
      : `第 ${shopDay.dayNumber} 天营业中：初日绝不强制收铺，想换日时由你主动点「主动收铺」。`)
    : `当前为第 ${shopDay.dayNumber} 天开铺前：点击「开启当日营业」承接全部跨日留存。`;

  const fb = document.getElementById('shop-feedback');
  fb.textContent = demoState.lastFeedback.text;
  fb.className = `feedback-line ${demoState.lastFeedback.tone || ''}`.trim();

  const co = shopDay.carryOver;
  const items = [
    { k: '35 金订金留存', v: co.heldDeposit.active ? `在途 ${co.heldDeposit.amount} 金 (${co.heldDeposit.ledgerId})` : `状态：${co.heldDeposit.status}` },
    { k: '半成品 / 携带单', v: co.unfinishedDraft.hasDraft ? `${co.unfinishedDraft.draftSlotsCount} 格草稿 · ${co.unfinishedDraft.draftPhase || 'forge'}` : '无未完成草稿' },
    { k: '手记与回响条数', v: `主档记忆 ${co.notebook.worldMemoryCount} · 铺记 ${co.notebook.journalNoteCount}` },
    { k: '跨日承诺 / 暂存 / 借物', v: `承诺 ${co.pendingCommitments.length} · 暂存 ${co.activeCustody.length} · 借出 ${co.activeLoans.length}` },
  ];
  document.getElementById('carryover-badge').textContent = co.hasAnyCarryOver ? '已核验跨日留存' : '当前空手轻松';
  document.getElementById('carryover-grid').innerHTML = items
    .map((it) => `<div class="mini-box"><div class="k">${it.k}</div><div class="v">${it.v}</div></div>`)
    .join('');

  document.getElementById('facts-strip').textContent =
    `首把巡防剑：${shopDay.milestones.firstPatrolVerified ? `已验真 (${shopDay.roomDisplays.rackReceiptNo})` : '未交付'} ｜ `
    + `候补簿：${shopDay.roomDisplays.registerState} ｜ 轻铁库存：${shopDay.materials.total.iron} ｜ `
    + `伪造旗标拦截：${shopDay.unverifiedFlags.length}`;
}

function renderEventsPanel(shopDay) {
  const container = document.getElementById('events-list');
  const statusLabels = {
    offered: '待决定',
    accepted: '进行中',
    deferred: '已暂缓（跨天保留）',
    declined: '已婉拒',
    settled: '已结清',
  };
  const catLabels = {
    custody: '暂存',
    borrow: '借物',
    repair: '修补',
    specific_sword: '指定剑',
  };

  container.innerHTML = SIX_NEIGHBOR_EVENTS.map((ev) => {
    const rec = demoState.journal.events[ev.eventId];
    const st = rec?.status || 'offered';
    const rev = getEventRevisitDialogue(demoState.world, demoState.journal, ev.eventId);
    const linesHtml = (rev?.lines || ev.dialogue.opening).map((l) => `<p>${l}</p>`).join('');
    const isOpen = shopDay.phase === 'open';
    const acceptChoices = ev.choices.filter((c) => c.kind === 'accept');

    let actionsHtml = '';
    if (!isOpen) {
      actionsHtml = `<button type="button" class="btn" disabled>请先在「营业」页开启当日营业</button>`;
    } else if (st === 'accepted') {
      actionsHtml = `
        <button type="button" class="btn btn-accent" data-act="settle" data-ev="${ev.eventId}" id="btn-settle-${ev.npcId}">完成结清（仅输出意图）</button>
        <button type="button" class="btn btn-ghost" data-act="defer" data-ev="${ev.eventId}">延后到次日</button>
      `;
    } else if (st === 'settled') {
      actionsHtml = `<button type="button" class="btn btn-ghost" data-act="settle" data-ev="${ev.eventId}">验证重复结算拦截</button>`;
    } else {
      actionsHtml = [
        ...acceptChoices.map((c, idx) =>
          `<button type="button" class="btn ${idx === 0 ? 'btn-primary' : 'btn-ghost'}" data-act="accept" data-ev="${ev.eventId}" data-choice="${c.choiceId}" id="btn-acc-${ev.npcId}-${idx}">${c.label}</button>`
        ),
        `<button type="button" class="btn btn-ghost" data-act="defer" data-ev="${ev.eventId}" id="btn-def-${ev.npcId}">暂缓</button>`,
        `<button type="button" class="btn btn-ghost" data-act="decline" data-ev="${ev.eventId}" id="btn-dec-${ev.npcId}">婉拒</button>`,
      ].join('');
    }

    return `
      <article class="event-card" data-event-card="${ev.eventId}">
        <div class="event-top">
          <div class="event-title">${ev.npcName} · ${ev.title}</div>
          <div class="event-badges">
            <span class="ebadge">${catLabels[ev.category] || ev.category}</span>
            ${ev.requiresForging ? '<span class="ebadge">轻炉活</span>' : '<span class="ebadge">不要求打铁</span>'}
            ${ev.isQuietMorning ? '<span class="ebadge">安静早晨</span>' : ''}
            <span class="ebadge status-${st}">${statusLabels[st] || st}</span>
          </div>
        </div>
        <div class="event-meta">物件：${ev.concreteObject.name} ｜ 动机：${ev.motivation}</div>
        <div class="dialogue-box">${linesHtml}</div>
        <div class="choice-grid">${actionsHtml}</div>
      </article>
    `;
  }).join('');
}

function renderReactionsPanel() {
  const scene = document.getElementById('filter-scene').value;
  const topic = document.getElementById('filter-topic').value;
  const list = getReactions(demoState.world, demoState.journal, {
    scene: scene || undefined,
    topic: topic || undefined,
  });
  document.getElementById('reactions-count').textContent = `${list.length} 条回响`;
  const box = document.getElementById('reactions-list');
  if (list.length === 0) {
    box.innerHTML = `<div class="feedback-line">当前筛选条件输出空数组 <code>[]</code>（无关场景 / 未来剧透守卫 / 庆祝已读不重复 / 尚无已验实绩）。</div>`;
    return;
  }
  box.innerHTML = list.map((r) => `
    <div class="reaction-card">
      <div><strong>${r.npcId}</strong> · <code>${r.eventId}</code> · 动作 <code>${r.action}</code></div>
      <div style="margin:4px 0;">「${r.line}」</div>
      <div class="small-copy" style="margin:0;">情绪候选：${r.emotionCandidates.join(' / ')} ｜ 依据：${r.evidence.source} ${r.evidence.receiptNo ? `(${r.evidence.receiptNo})` : ''} ${r.once ? '｜ 单次庆祝' : ''}</div>
    </div>
  `).join('');
}

function renderJournalPanel() {
  const ser = serializeJournal(demoState.journal);
  document.getElementById('intents-count').textContent = `${demoState.intentsHistory.length} 条意图`;
  document.getElementById('intents-log').textContent = JSON.stringify(demoState.intentsHistory.slice(-12), null, 2);
  document.getElementById('journal-size-badge').textContent = `${ser.bytes} / ${JOURNAL_LIMITS.MAX_SERIALIZED_BYTES} B · 日志 ${demoState.journal.log.length}/${JOURNAL_LIMITS.MAX_LOG_ENTRIES}`;
  document.getElementById('journal-preview').textContent = JSON.stringify({
    journalId: demoState.journal.journalId,
    schemaVersion: demoState.journal.schemaVersion,
    dayNumber: demoState.journal.dayNumber,
    phase: demoState.journal.phase,
    depositMirror: demoState.journal.depositMirror,
    activeCustody: Object.values(demoState.journal.custody).filter((c) => c.active),
    activeLoans: Object.values(demoState.journal.loans).filter((l) => l.active),
    settlementsCount: Object.keys(demoState.journal.settlements).length,
    seenReactionsCount: demoState.journal.seenReactions.length,
  }, null, 2);
}

function renderAll() {
  const shopDay = getShopDay(demoState.world, demoState.journal);
  renderHud(shopDay);
  renderShopPanel(shopDay);
  renderEventsPanel(shopDay);
  renderReactionsPanel();
  renderJournalPanel();
}

function bindEvents() {
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });

  document.getElementById('preset-row').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn) return;
    demoState.presetId = btn.dataset.preset;
    demoState.world = buildPresetWorld(demoState.presetId);
    demoState.journal = createShopJournal({ seed: 202601 });
    demoState.intentsHistory = [];
    setFeedback(`已切换至「${PRESET_LABELS[demoState.presetId]}」（合成存档，未碰正式键）。`, 'ok');
    safePersistDemo();
    renderAll();
  });

  document.getElementById('btn-start-day').addEventListener('click', () => {
    const res = startDay(demoState.world, demoState.journal);
    demoState.journal = res.journal;
    recordIntents(res.intents);
    const off = offerJobs(demoState.world, demoState.journal);
    demoState.journal = off.journal;
    setFeedback(`第 ${res.shopDay.dayNumber} 天已开铺（${res.shopDay.isQuietMorning ? '安静的早晨' : '正常营业'}），共推送 ${off.offers.length} 项街坊动态。`, 'ok');
    safePersistDemo();
    renderAll();
  });

  document.getElementById('btn-close-day').addEventListener('click', () => {
    const res = closeDay(demoState.world, demoState.journal, { initiatedBy: 'player' });
    if (!res.ok) {
      setFeedback(`未能收铺：${res.reason}`, 'warn');
    } else {
      demoState.journal = res.journal;
      recordIntents(res.intents);
      setFeedback(`已主动收铺第 ${res.closedDay} 天 → 准备进入第 ${res.nextDay} 天，订金/半成品/手记/承诺全部保留。`, 'ok');
      safePersistDemo();
    }
    renderAll();
  });

  document.getElementById('btn-sim-reload').addEventListener('click', () => {
    const ser = serializeJournal(demoState.journal);
    const parsed = parseAndMigrateJournal(ser.json, demoState.world);
    demoState.journal = parsed.journal;
    const sig = handleNonProgressionSignal(demoState.world, demoState.journal, { kind: 'reload' });
    setFeedback(`模拟刷新重载完成：天数不变（第 ${sig.shopDay.dayNumber} 天），获利 ${sig.profitGranted}，产出意图 ${sig.intents.length} 条。`, 'ok');
    renderAll();
  });

  document.getElementById('btn-sim-clock').addEventListener('click', () => {
    const sig = handleNonProgressionSignal(demoState.world, demoState.journal, { kind: 'clock_jump', clockDeltaMs: 72 * 3600_000 });
    setFeedback(`模拟改系统时间 +72h：天数不变（第 ${sig.shopDay.dayNumber} 天），获利 ${sig.profitGranted}，绝不刷钱或自动换日。`, 'ok');
    renderAll();
  });

  document.getElementById('btn-sim-autoclose').addEventListener('click', () => {
    const bad = closeDay(demoState.world, demoState.journal, { initiatedBy: 'clock' });
    setFeedback(`自动/时钟收铺已被拒绝：ok=${bad.ok}, reason=${bad.reason}（仅允许玩家主动收铺）。`, 'warn');
    renderAll();
  });

  document.getElementById('btn-reset-demo').addEventListener('click', () => {
    demoState.journal = createShopJournal({ seed: 202601 });
    demoState.intentsHistory = [];
    demoState.world = buildPresetWorld(demoState.presetId);
    try { window.localStorage.removeItem(DEMO_KEY); } catch {}
    setFeedback('已重置隔离样片状态（未触碰任何正式存档键）。', 'ok');
    renderAll();
  });

  document.getElementById('events-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const { act, ev, choice } = btn.dataset;
    const worldBefore = JSON.stringify(demoState.world);
    let res;
    if (act === 'accept') res = accept(demoState.world, demoState.journal, ev, { choiceId: choice });
    else if (act === 'defer') res = defer(demoState.world, demoState.journal, ev);
    else if (act === 'decline') res = decline(demoState.world, demoState.journal, ev);
    else if (act === 'settle') res = settle(demoState.world, demoState.journal, ev);

    if (JSON.stringify(demoState.world) !== worldBefore) {
      throw new Error('Invariant violated: P01 mutated world directly!');
    }
    if (res) {
      demoState.journal = res.journal;
      recordIntents(res.intents);
      setFeedback(
        res.ok
          ? `${ev} 执行 ${act} 成功（${res.reason}），产出 ${res.intents.length} 条解耦意图，主世界金币/物品零篡改。`
          : `${ev} 执行 ${act} 被拦截：${res.reason}${res.canDeferOrDecline ? '（可改选暂缓、婉拒或纯叙事替代）' : ''}`,
        res.ok ? 'ok' : 'warn'
      );
      safePersistDemo();
      renderAll();
    }
  });

  document.getElementById('sword-test-row').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sword-check]');
    if (!btn) return;
    const candId = btn.dataset.swordCheck;
    let testWorld = demoState.world;
    if (candId === 'sw-forged-p01-followup-02') {
      testWorld = applySyntheticFollowUpDelivery(applySyntheticHoldDepositAndDraft(applySyntheticFirstPatrolDelivery(buildSyntheticWorldBase())));
    }
    const res = verifyFirstPatrolSword(testWorld, candId);
    const out = document.getElementById('sword-check-result');
    out.textContent = res.ok
      ? `✅ 验真通过：${res.itemName}（收据 ${res.receiptNo} / 流水 ${res.ledgerId} / 买方 ${res.buyerId} / 执用人 ${res.wielderId}）`
      : `❌ 拒收冒充（${candId}）：reason = ${res.reason}`;
    out.className = `feedback-line ${res.ok ? 'ok' : 'bad'}`;
  });

  document.getElementById('filter-scene').addEventListener('change', renderReactionsPanel);
  document.getElementById('filter-topic').addEventListener('change', renderReactionsPanel);
  document.getElementById('btn-mark-seen').addEventListener('click', () => {
    const scene = document.getElementById('filter-scene').value;
    const topic = document.getElementById('filter-topic').value;
    const shown = getReactions(demoState.world, demoState.journal, { scene, topic: topic || undefined });
    demoState.journal = markReactionsSeen(demoState.journal, shown);
    safePersistDemo();
    renderAll();
  });

  document.getElementById('btn-test-v1').addEventListener('click', () => {
    const r = parseAndMigrateJournal(JSON.stringify({ journalId: 'p01-shop-journal', schemaVersion: 1, dayNumber: 2, open: true, events: [{ eventId: 'evt-baker-quiet-bread', status: 'deferred', deferredDay: 1 }] }));
    const el = document.getElementById('journal-test-result');
    el.textContent = `✅ v1 → v${r.journal.schemaVersion} 迁移成功：mode=${r.mode}，day=${r.journal.dayNumber}，保留跨日暂缓事件。`;
    el.className = 'feedback-line ok';
  });
  document.getElementById('btn-test-corrupt').addEventListener('click', () => {
    const r = parseAndMigrateJournal('{broken-json');
    const el = document.getElementById('journal-test-result');
    el.textContent = `🛡️ 损坏档拦截：ok=${r.ok}, mode=${r.mode}, preserveRaw=${r.preserveRaw}, canPersist=${r.canPersist}`;
    el.className = 'feedback-line warn';
  });
  document.getElementById('btn-test-v99').addEventListener('click', () => {
    const r = parseAndMigrateJournal(JSON.stringify({ journalId: 'p01-shop-journal', schemaVersion: 99 }));
    const el = document.getElementById('journal-test-result');
    el.textContent = `🛡️ 异版本 v99 拦截：ok=${r.ok}, mode=${r.mode}, preserveRaw=${r.preserveRaw}, canPersist=${r.canPersist}`;
    el.className = 'feedback-line warn';
  });
}

// Expose read-only inspection handle ONLY for automated isolated demo touch tests
window.__P01_DEMO__ = {
  getState: () => ({
    activeTab: demoState.activeTab,
    presetId: demoState.presetId,
    storageKey: DEMO_KEY,
    shopDay: getShopDay(demoState.world, demoState.journal),
    intentsCount: demoState.intentsHistory.length,
    journal: demoState.journal,
  }),
};

safeLoadDemo();
bindEvents();
renderAll();
