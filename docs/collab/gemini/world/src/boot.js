// Unified Entry Bootstrapper for `/docs/collab/gemini/world/index.html` (W01–W48).
import {
  getWorldState,
  loadWorldState,
  getWorldLoadNotice,
  clearWorldLoadNotice,
  mutateWorld,
  resetWorldOnly,
  hasExternalStorageMutation,
  saveWorldState,
  subscribeWorld,
  isWorldStorageOk,
  getWorldPersistenceStatus,
  onWorldSaveError,
  verifyCashInvariant,
  WORLD_STORAGE_KEY,
} from './state.js';
import { createJoystickController } from './joystick.js';
import { WorldEngine } from './world-engine.js';
import { WorldRenderer } from './renderer.js';
import { mountLicenseOverlay, mountSimpleInfoSheet } from './overlays.js';
import { mountBranOverlay, mountNoraOverlay, mountGrevenOverlay, mountLeaWorldOverlay } from './npc-overlays.js';
import { mountWorldForgeOverlay } from './forge-overlay.js';
import { mountCounterOverlay } from './counter-overlay.js';
import { mountWestBridgeOverlay } from './west-bridge-overlay.js';
import {
  mountSideCacheOverlay,
  mountMiraOverlay,
  mountMineNodeOverlay,
  mountAshFortOverlay,
  mountRiverpostOverlay,
  pickupGroundDropByUid,
} from './explore-overlays.js';
import { mountParchmentMapOverlay } from './map-overlay.js';
import { mountBagOverlay } from './bag-overlay.js';
import { mountLedgerOverlay } from './ledger-overlay.js';
import { mountApprenticeOverlay } from './apprentice-overlay.js';
import { mountNotebookOverlay } from './notebook-overlay.js';
import {
  mountRoyalStepsOverlay,
  mountNoraGutterOverlay,
  mountMaeveBakeryOverlay,
  mountCanalArcadeOverlay,
  mountLanternAlleyGateOverlay,
  mountEileenPatrolOverlay,
} from './chapter1-overlays.js';
import { evaluateFeatherOrder } from './pricing.js';
import { registerClaudeArtHooks, setCityLifeNpcAnchorProvider } from './art-theme.js';
import { defaultSceneManager } from './scene-registry.js';
import { queryGuildRoomDisplays, queryCityLifeSummary } from './city-life-facts.js';
import { mountMixer } from '../../audio/mixer.js';
import { sfx } from '../../audio/sfx.js';

// One entry per page. Optional scenes are installed on scoped engine/renderer subclasses.
export function bootWorld(profile = {}) {
profile.prepare?.();
registerClaudeArtHooks();

const params = new URLSearchParams(window.location.search);
const noEnemies = params.get('noEnemies') === '1';

loadWorldState();

const cv = document.getElementById('game-cv');
const joyRing = document.getElementById('joy-ring');
const joyKnob = document.getElementById('joy-knob');
const hudZone = document.getElementById('hud-zone');
const hudSub = document.getElementById('hud-sub');
const hudHpBar = document.getElementById('hud-hp-bar');
const hudHpTxt = document.getElementById('hud-hp-txt');
const hudGold = document.getElementById('hud-gold');
const ctxWrap = document.getElementById('ctx-wrap');
const dockBagTxt = document.getElementById('dock-bag-txt');
const dockSafeTxt = document.getElementById('dock-safe-txt');
const overlayLayer = document.getElementById('overlay-layer');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg, durationMs = 2200) {
  if (!msg) return;
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, durationMs);
}

const Engine = class extends WorldEngine {};
const Renderer = class extends WorldRenderer {};
const scenery = profile.install?.({ WorldEngine: Engine, WorldRenderer: Renderer, showToast }) ?? {};
const engine = new Engine({ noEnemies, onToast: showToast });
setCityLifeNpcAnchorProvider(() => engine.cityPatrol.getSnapshot());
const renderer = new Renderer(cv, engine);
renderer.resize();
window.addEventListener('resize', () => renderer.resize());

let closeForge = null;
let modalOpen = false;
let stale = false;
function setModalOpen(flag) {
  modalOpen = stale || !!flag;
  joystick.setPaused(modalOpen);
}

const joystick = createJoystickController(cv, joyRing, joyKnob, {
  onInteractKey: () => {
    if (!modalOpen && !scenery.tap?.(engine)) handleInteract(engine.nearby);
  },
});

// Keep the original UI intact under a blocking notice. A stale page may
// still have a confirmation sheet or a hot billet open when another tab saves.
function pauseStalePage() {
  if (stale) return;
  stale = true;
  setModalOpen(true);
  const notice = document.createElement('dialog');
  notice.className = 'parchment save-conflict';
  notice.setAttribute('role', 'alertdialog');
  notice.setAttribute('aria-labelledby', 'save-heading');
  notice.setAttribute('aria-describedby', 'save-detail');
  notice.innerHTML = `
    <div class="sheet-head"><h2 id="save-heading">本机进度已变更</h2></div>
    <p id="save-detail">另一页可能已保存或重开游戏。此页已暂停，不会覆盖本机进度。请在原来的页面继续，或在这里重新读取。</p>
    <button type="button" class="btn btn-gold">重新读取进度</button>`;
  notice.querySelector('button').onclick = () => location.reload();
  notice.addEventListener('cancel', event => event.preventDefault());
  document.body.append(notice);
  notice.showModal();
}
onWorldSaveError(reason => {
  if (reason === 'ExternalChange') pauseStalePage();
  else showToast('进度尚未保存。请检查浏览器权限和剩余空间，再到设置中重试。', 4200);
});
window.addEventListener('storage', event => {
  if (event.key === WORLD_STORAGE_KEY || event.key === null) hasExternalStorageMutation();
});
window.addEventListener('pageshow', hasExternalStorageMutation);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) engine.flushPendingSave();
  else hasExternalStorageMutation();
});

function closeOverlay() {
  closeForge = null;
  overlayLayer.hidden = true;
  overlayLayer.innerHTML = '';
  setModalOpen(false);
}

function handleInteract(target) {
  if (!target || modalOpen) return;
  if (scenery.interact?.(target, engine)) return;
  sfx.tap();
  const s = getWorldState();

  // Seamless physical area doors (W03, W05, W09, W28)
  if (target.action === 'exit-shop') {
    engine.enterArea('overworld', 895, 3430);
    showToast('走出铁匠铺，来到晨曦王都广场');
    return;
  }
  if (target.action === 'enter-shop') {
    engine.enterArea('shop');
    showToast('回到铁匠街七号铺内');
    return;
  }
  if (target.action === 'enter-guild') {
    engine.enterArea('guild');
    showToast('走进晨曦王都冒险者公会');
    return;
  }
  if (target.action === 'exit-guild') {
    engine.enterArea('overworld', 1310, 3430);
    showToast('走出冒险者公会');
    return;
  }
  if (target.action === 'enter-mine') {
    engine.enterArea('mine');
    showToast('沿着井口进入青石矿洞');
    return;
  }
  if (target.action === 'exit-mine') {
    engine.enterArea('overworld', 1690, 1960);
    showToast('攀回萤火矿工营井口');
    return;
  }

  if (target.action === 'pickup-ground') {
    const r = pickupGroundDropByUid(target.dropUid);
    if (r.added > 0) sfx.coin();
    else sfx.warn();
    showToast(
      r.remaining > 0
        ? `装入 ${r.name} ×${r.added}，行囊已满，地面仍保留 ${r.remaining} 份！`
        : `已拾取 ${r.name} ×${r.added} 放入行囊`
    );
    return;
  }

  // Contextual close-up sheets (expanded fully across Batches 2–7!)
  setModalOpen(true);
  if (target.action === 'open-forge') {
    closeForge = mountWorldForgeOverlay(overlayLayer, {
      forgeContext: scenery.forgeContext,
      onUnformed: scenery.onUnformed,
      openBench: scenery.openBench,
      onToast: showToast,
      onClose: closeOverlay,
      onEquipChanged: () => engine.syncEquippedStats(),
    });
    return;
  }
  if (target.action === 'open-counter') {
    closeForge = mountCounterOverlay(overlayLayer, {
      initialSlipKey: scenery.preferredOrder?.(s),
      openBench: scenery.openBench,
      onToast: showToast,
      onClose: closeOverlay,
      onEquipChanged: () => engine.syncEquippedStats(),
    });
    return;
  }
  if (target.action === 'talk-bran') {
    if (scenery.story?.(s, { onDone: endStory, asked: true })) return;
    mountBranOverlay(overlayLayer, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'talk-nora') {
    mountNoraOverlay(overlayLayer, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'talk-greven') {
    mountGrevenOverlay(overlayLayer, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'talk-lea-world') {
    mountLeaWorldOverlay(overlayLayer, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'open-apprentice' || target.action === 'talk-apprentice') {
    mountApprenticeOverlay(overlayLayer, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'open-ledger') {
    mountLedgerOverlay(overlayLayer, { onClose: closeOverlay });
    return;
  }
  if (target.action === 'interact-cart') {
    mountWestBridgeOverlay(overlayLayer, engine, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'interact-side-cache') {
    mountSideCacheOverlay(overlayLayer, engine, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'interact-mira') {
    mountMiraOverlay(overlayLayer, engine, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'mine-surface' || target.action === 'mine-vein-left' || target.action === 'mine-vein-right') {
    const nodeId = target.action === 'mine-surface' ? 'surface' : target.action === 'mine-vein-left' ? 'left' : 'right';
    mountMineNodeOverlay(overlayLayer, engine, nodeId, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'interact-ashfort') {
    mountAshFortOverlay(overlayLayer, engine, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'interact-riverpost') {
    mountRiverpostOverlay(overlayLayer, engine, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'interact-royal-steps') {
    mountRoyalStepsOverlay(overlayLayer, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'interact-royal-gutter-nora') {
    mountNoraGutterOverlay(overlayLayer, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'interact-maeve-bakery') {
    mountMaeveBakeryOverlay(overlayLayer, { onToast: showToast, onClose: closeOverlay });
    return;
  }
  if (target.action === 'interact-canal-arcade') {
    mountCanalArcadeOverlay(overlayLayer, { onClose: closeOverlay });
    return;
  }
  if (target.action === 'interact-lantern-alley') {
    mountLanternAlleyGateOverlay(overlayLayer, { onClose: closeOverlay });
    return;
  }
  if (target.action === 'talk-eileen') {
    engine.cityPatrol.setPaused('eileen', true, scenery.patrolLook?.(engine) ?? engine.playerPos.x);
    mountEileenPatrolOverlay(overlayLayer, {
      portrait: scenery.dialoguePortrait,
      onToast: showToast,
      onClose: () => {
        engine.cityPatrol.setPaused('eileen', false);
        closeOverlay();
      },
    });
    return;
  }

  mountSimpleInfoSheet(overlayLayer, {
    title: target.label,
    bodyHTML: `当前位置：<b>${engine.getZoneTitle()}</b>（坐标 ${Math.round(engine.playerPos.x)}, ${Math.round(engine.playerPos.y)}）。关闭此面板后仍留在原坐标，可继续推摇杆自由探索。`,
    onClose: closeOverlay,
  });
}

// Render proximity pill cleanly (appears ONLY when near an interactable, disappears when walking away!)
let lastNearbyId = null;
function syncProximityUI() {
  const nb = engine.nearby;
  const extra = scenery.secondary?.(nb);
  const nextId = nb || extra ? [nb?.id, nb?.label, nb?.action, extra?.id].join('|') : null;
  if (nextId === lastNearbyId) return;
  lastNearbyId = nextId;
  ctxWrap.replaceChildren();
  function button(target,id,current) {
    if (!target) return;
    const el = document.createElement('button');
    el.id = id;
    el.type = 'button';
    el.className = 'ctx-btn';
    el.dataset.action = target.action;
    el.textContent = target.label;
    el.onclick = () => {
      const now = current();
      if (now && target.id === now.id && target.action === now.action) handleInteract(now);
    };
    ctxWrap.append(el);
  }
  button(nb, 'btn-ctx-primary', () => engine.nearby);
  button(extra, 'btn-ctx-extra', () => scenery.secondary?.(engine.nearby));
}

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}
function syncHudUI() {
  const s = getWorldState();
  const pos = engine.playerPos;
  const L = engine.sim.leader;
  setText(hudZone, engine.getZoneTitle());
  setText(hudSub, scenery.hud?.(s) ?? `${s.smith.name} · ${s.guild.rank}级 · (${Math.round(pos.x)},${Math.round(pos.y)})`);
  const hpPct = L ? Math.max(0, Math.min(100, Math.round((L.hp / Math.max(1, L.maxHp)) * 100))) : 100;
  hudHpBar.style.width = `${hpPct}%`;
  setText(hudHpTxt, `${Math.round(L?.hp ?? 100)}`);
  setText(hudGold, String(s.gold));

  const used = s.bag.slots.filter(Boolean).length;
  setText(dockBagTxt, `行囊 ${used}/${s.bag.capacity}`);
  setText(dockSafeTxt, s.bag.safeSlot ? `安全格:${s.bag.safeSlot.name}` : '安全格:空');
  document.body.classList.toggle('reduce-flash', !!s.settings.reduceFlash);
}

// W12: Draw / Sheathe stance button right on top HUD
document.getElementById('btn-stance')?.addEventListener('click', () => {
  engine.smithDrawn = !engine.smithDrawn;
  if (engine.smithDrawn) sfx.drawSword(); else sfx.sheatheSword();
  const b = document.getElementById('btn-stance');
  if (b) b.textContent = engine.smithDrawn ? '🗡️收剑' : '⚔️拔剑';
});

// Dock buttons (Bag / Safe / Map / Settings — closeable, never teleport!)
function switchToDock() {
  // A sheet replaces the same DOM node as the forge. Flush and detach the
  // old anvil first, or a later blur can restore a billet already stamped.
  closeForge?.();
  if (stale) return false;
  sfx.tap();
  setModalOpen(true);
  return true;
}
function openBag() {
  if (!switchToDock()) return;
  mountBagOverlay(overlayLayer, {
    onToast: showToast,
    onClose: closeOverlay,
    onEquipChanged: () => engine.syncEquippedStats(),
    onOpenLedger: () => {
      mountLedgerOverlay(overlayLayer, { onClose: closeOverlay });
    },
  });
}

document.getElementById('btn-dock-bag')?.addEventListener('click', openBag);
document.getElementById('btn-dock-safe')?.addEventListener('click', openBag);
document.getElementById('btn-dock-notebook')?.addEventListener('click', () => {
  if (!switchToDock()) return;
  mountNotebookOverlay(overlayLayer, { onToast: showToast, onClose: closeOverlay });
});

document.getElementById('btn-dock-map')?.addEventListener('click', () => {
  if (!switchToDock()) return;
  mountParchmentMapOverlay(overlayLayer, engine, { onToast: showToast, onClose: closeOverlay });
});

document.getElementById('btn-dock-settings')?.addEventListener('click', () => {
  if (!switchToDock()) return;
  toastEl.hidden = true;
  const s = getWorldState();
  const ps = getWorldPersistenceStatus();
  const saveStatusText = ps.lastSaveFailed
    ? `写入失败（${ps.lastSaveError || 'StorageError'}）· 尚未保存`
    : ps.canSave
      ? '已启用本地保存'
      : ps.reason === 'incompatible_version'
        ? '原档版本异常已保留 · 临时内存试玩（本次进度不会保存）'
        : ps.reason === 'corrupted_json'
          ? '原档空白或损坏已保留 · 临时内存试玩（本次进度不会保存）'
          : ps.reason === 'unrecoverable_conflict'
            ? '旧档凭据冲突已保留 · 临时内存试玩（本次进度不会保存）'
            : '存储受限 · 纯内存试玩（本次进度不会保存）';
  mountSimpleInfoSheet(overlayLayer, {
    title: '声音与进度',
    bodyHTML: `<div id="sound-mixer"></div><span id="settings-save-status">${saveStatusText}</span>
      <details><summary>存档详情</summary><code>${WORLD_STORAGE_KEY}</code> · ${verifyCashInvariant().ok ? '账实一致' : '余额异常'}（${s.gold} 金）</details>`,
    actions: [
      ...(ps.lastSaveFailed && !ps.tempSession ? [{
        label: '重试保存',
        cls: 'btn-gold',
        onClick: close => {
          if (!saveWorldState()) return;
          close();
          showToast('进度已保存在本机');
        },
      }] : []),
      {
        label: s.settings.reduceFlash ? '减弱闪光：开' : '减弱闪光：关',
        cls: 'btn-wood btn-sm',
        onClick: (close) => {
          mutateWorld((st) => { st.settings.reduceFlash = !st.settings.reduceFlash; });
          close();
        },
      },
      {
        label: s.settings.skipAnim ? '跳过动画：开' : '跳过动画：关',
        cls: 'btn-wood btn-sm',
        onClick: (close) => {
          mutateWorld((st) => { st.settings.skipAnim = !st.settings.skipAnim; });
          close();
        },
      },
      {
        label: '重开新进度',
        cls: 'btn-crimson btn-sm',
        onClick: (close) => {
          if (profile.confirmReset && !profile.confirmReset()) return;
          if (!resetWorldOnly()) return;
          if (profile.afterReset) { profile.afterReset(); return; }
          engine.enterArea('shop');
          close();
          openLicenseIfNeeded();
        },
      },
    ],
    onClose: closeOverlay,
  });
  mountMixer(overlayLayer.querySelector('#sound-mixer'));
});

function endStory(firstDay) {
  engine.syncEquippedStats();
  closeOverlay();
  syncHudUI();
  if (firstDay) scenery.opening?.();
}

function openLicenseIfNeeded() {
  const s = getWorldState();
  setModalOpen(true);
  if (scenery.story?.(s, { onDone: endStory })) return;
  setModalOpen(false);
  if (!s.smith.licensed) {
    setModalOpen(true);
    mountLicenseOverlay(overlayLayer, {
      portrait: scenery.portrait,
      onComplete: () => {
        engine.syncEquippedStats();
        setModalOpen(false);
        syncHudUI();
      },
      onToast: scenery.opening ?? showToast,
    });
  }
}

subscribeWorld(() => {
  engine.syncEquippedStats();
  syncHudUI();
});

// Single managed RAF loop (no leaked duplicate loops, W46!)
let rafId = 0;
let lastTs = performance.now();
function frame(now) {
  if (stale) return;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  const vec = modalOpen ? { x: 0, y: 0 } : joystick.getVector();
  const moving = Math.hypot(vec.x, vec.y) > 0.05;
  // Inspecting the route or the inventory in the field should not cost a life.
  if (!(modalOpen && engine.area === 'overworld')) engine.step(dt, vec, joystick.getGestureSeq());
  scenery.beforeRender?.(getWorldState(), dt, modalOpen);
  renderer.render(moving);
  syncProximityUI();
  syncHudUI();

  rafId = requestAnimationFrame(frame);
}

window.addEventListener('pagehide', () => {
  engine.flushPendingSave();
});

cv.addEventListener('pointerdown', () => { if (!modalOpen) scenery.tap?.(engine); });
openLicenseIfNeeded();
syncHudUI();
const bootNotice = getWorldLoadNotice();
if (bootNotice) {
  showToast(bootNotice, getWorldPersistenceStatus().tempSession ? 4500 : 2600);
  clearWorldLoadNotice();
}
rafId = requestAnimationFrame(frame);

// Read-only inspection hook for automated touch E2E checks (NEVER teleports or mutates player position!)
window.__WORLD_TEST__ = {
  getSnapshot() {
    const s = getWorldState();
    const pos = engine.playerPos;
    return {
      area: s.location.area,
      ...scenery.inspect?.(s),
      x: Number(pos.x.toFixed(1)),
      y: Number(pos.y.toFixed(1)),
      facing: pos.facing,
      licensed: s.smith.licensed,
      smithName: s.smith.name,
      smithGender: s.smith.gender,
      smithDrawn: engine.smithDrawn,
      signboardHung: s.smith.signboardHung,
      bran: { ...s.bran },
      lea: { ...s.lea },
      guild: { ...s.guild },
      zone: engine.getZoneTitle(),
      nearby: engine.nearby ? { id: engine.nearby.id, action: engine.nearby.action, label: engine.nearby.label } : null,
      joyActive: joystick.isActive(),
      joyVec: joystick.getVector(),
      gold: s.gold,
      cashCheck: verifyCashInvariant(),
      visited: [...s.map.visited],
      heard: [...s.map.heard],
      targetLandmark: s.map.targetLandmark ? { ...s.map.targetLandmark } : null,
      westCart: { ...s.westCart },
      village: { ...s.village },
      mine: { ...s.mine },
      caravan: JSON.parse(JSON.stringify(s.caravan)),
      apprentice: JSON.parse(JSON.stringify(s.apprentice)),
      forge: JSON.parse(JSON.stringify(s.forge)),
      notebook: JSON.parse(JSON.stringify(s.notebook)),
      social: JSON.parse(JSON.stringify(s.social)),
      materialSources: [...(s.materialSources || [])],
      bag: JSON.parse(JSON.stringify(s.bag)),
      equippedWeaponId: s.smith.equippedWeaponId,
      hp: Math.round(engine.sim.leader?.hp ?? 0),
      maxHp: Math.round(engine.sim.leader?.maxHp ?? 0),
      enemiesAlive: engine.sim.ents.filter((e) => !e.dead).length,
      cartEvent: {
        active: engine.cartEvent.active,
        wolvesAlive: engine.cartEvent.wolves.filter((w) => w.hp > 0).length,
        wolvesCleared: engine.cartEvent.wolvesCleared,
        escortCandidate: engine.cartEvent.escortCandidate,
        retreatCount: engine.cartEvent.retreatCount,
      },
      ledger: [...s.ledger],
      items: JSON.parse(JSON.stringify(s.items)),
      receipts: [...s.receipts],
      materials: { ...s.materials },
      warehouseMaterials: { ...(s.warehouseMaterials || {}) },
      leaderStats: engine.sim.leader ? {
        name: engine.sim.leader.name,
        atk: engine.sim.leader.atk,
        interval: Number(engine.sim.leader.interval.toFixed(3)),
        crit: Number(engine.sim.leader.crit.toFixed(4)),
        critDmg: Number((engine.sim.leader.critDmg || 1.5).toFixed(2)),
        defense: engine.sim.leader.defense || 0,
        hp: Math.round(engine.sim.leader.hp),
        maxHp: Math.round(engine.sim.leader.maxHp),
        wdur: Number.isFinite(engine.sim.leader.wdur) ? Number(engine.sim.leader.wdur.toFixed(2)) : null,
        wmax: Number.isFinite(engine.sim.leader.wmax) ? Number(engine.sim.leader.wmax.toFixed(2)) : null,
      } : null,
      combatProfile: engine.lastCombatProfile ? JSON.parse(JSON.stringify(engine.lastCombatProfile)) : null,
      bridgeCombatLog: [...(engine.cartEvent.combatLog || [])],
      renderedWeapons: [...(renderer.lastRenderedWeapons || [])],
      storageOk: isWorldStorageOk(),
      tempSession: getWorldPersistenceStatus().tempSession,
      persistReason: getWorldPersistenceStatus().reason,
      canSave: getWorldPersistenceStatus().canSave,
      lastSaveFailed: getWorldPersistenceStatus().lastSaveFailed,
      lastSaveError: getWorldPersistenceStatus().lastSaveError,
      bootWeaponSnapshot: engine.bootWeaponSnapshot ? { ...engine.bootWeaponSnapshot } : null,
      worldRuntime: {
        spawns: JSON.parse(JSON.stringify(s.worldRuntime?.spawns || {})),
        pendingDrops: JSON.parse(JSON.stringify(s.worldRuntime?.pendingDrops || [])),
        claimedDropCount: (s.worldRuntime?.claimedDropIds || []).length,
      },
      chapter1: JSON.parse(JSON.stringify(s.chapter1 || {})),
      cityLife: JSON.parse(JSON.stringify(s.cityLife || {})),
      cityPatrol: engine.cityPatrol.getSnapshot(),
      roomDisplays: queryGuildRoomDisplays(s),
      cityLifeSummary: queryCityLifeSummary(s),
      sceneStats: defaultSceneManager.getStats(),
      camera: {
        x: Number(renderer.camX.toFixed(1)),
        y: Number(renderer.camY.toFixed(1)),
        viewW: renderer.viewW,
        viewH: renderer.viewH,
        dpr: renderer.dpr,
      },
      modalOpen,
    };
  },
  evaluateFeatherOrder,
  getStorageKey: () => WORLD_STORAGE_KEY,
};
}
