// Claude Art Upgrade & Presentation Extension Registry (F21, F31, F32).
// Exposes clean swappable CSS theme variables, weapon pattern SVG/Canvas renderers (including hidden "燕返"),
// wax seal & paper overrides, and 3 skippable non-blocking presentation hooks (`orderAccept`, `firstDiscovery`, `chapterSignoff`)!

import { renderFeatherSwordSVG } from '../../art/weapons.js';
import { drawFeatherSwordCanvas } from '../../art/characters.js';
import { worldToLocal, localToWorld } from './spatial.js';
import { defaultSceneManager } from './scene-registry.js';
import { getWorldState } from './state.js';
import {
  ROOMS_SCHEMA_VERSION,
  ROOM_DISPLAY_FIELD_SPEC,
  ROOM_DISPLAY_SAMPLES,
  queryGuildRoomDisplays,
  queryCityLifeSummary,
} from './city-life-facts.js';

export const DEFAULT_ART_THEME = {
  paperBg: '#f6ebd0',
  kraftSlipBg: '#e8d0a1',
  inkColor: '#2d1c15',
  accentTeal: '#166a62',
  sealCrimson: '#a6281c',
  fontDisplay: '"Songti SC", "Noto Serif SC", serif',
  fontHandwriting: '"Kaiti SC", "STKaiti", "Songti SC", cursive',
  fontUi: '"PingFang SC", "Hiragino Sans GB", sans-serif',
};

const patternRenderers = new Map();
const canvasWeaponRenderers = new Map();
const presentationHooks = new Map();
let cityLifeNpcAnchorProvider = null;

export function setCityLifeNpcAnchorProvider(fn) {
  cityLifeNpcAnchorProvider = typeof fn === 'function' ? fn : null;
}

/**
 * R15: Default cel-shaded Canvas renderer for hidden sword "燕返" (Swallow Return) on overworld & interior maps!
 * Anchored at grip center (0, 0), pointing UP along -Y (matching `drawFeatherSwordCanvas` & `getPoseRig`).
 * Draws unmistakable reverse twin-wing inward-fold guard + dorsal ridge + swallow-tail notch (works with glow OFF too).
 */
export function drawSwallowReturnCanvas(ctx, opts = {}) {
  const { grade = 0, handle = 'leather', scale = 0.85, glow = true } = opts;
  const bladeColors = ['#aeb8c2', '#c8dce8', '#dff0fa', '#e8f6ff', '#fff6d6'];
  const ridgeColors = ['#586675', '#557d96', '#328296', '#266b8e', '#c98821'];
  const bc = bladeColors[grade] || bladeColors[0];
  const rc = ridgeColors[grade] || ridgeColors[0];
  const gripCol = handle === 'leather' ? '#16756e' : '#8d5b34';

  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (glow) {
    ctx.shadowColor = 'rgba(102, 224, 232, 0.72)';
    ctx.shadowBlur = 7;
  }
  ctx.strokeStyle = '#24150d';
  ctx.lineWidth = 1.8;
  // Hilt & golden pommel (pointing along +Y below grip)
  ctx.fillStyle = gripCol;
  ctx.beginPath();
  ctx.roundRect(-2.8, -11, 5.6, 24, 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9a13b';
  ctx.beginPath(); ctx.arc(0, 15, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Signature reverse twin-wing inward-fold guard at y = -12
  ctx.fillStyle = '#186d67';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(-13, -15, -10, -23);
  ctx.lineTo(-3, -16);
  ctx.lineTo(3, -16);
  ctx.quadraticCurveTo(9, -19, 11, -13);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Swallow-Return agile curved blade pointing UP along -Y + raised dorsal ridge + swallow-tail notch
  ctx.fillStyle = bc;
  ctx.beginPath();
  ctx.moveTo(-4, -15);
  ctx.lineTo(-5.2, -47);
  ctx.quadraticCurveTo(-4, -55, 0.8, -60);
  ctx.quadraticCurveTo(5.2, -54, 4.4, -46);
  ctx.lineTo(4, -15);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = rc;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(-0.8, -51); ctx.stroke();
  // Swallow-tail notch near tip (distinguishable even with glow OFF)
  ctx.strokeStyle = '#24150d';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-4.8, -46); ctx.lineTo(-1.2, -42); ctx.lineTo(-4.4, -40); ctx.stroke();
  ctx.restore();
}

canvasWeaponRenderers.set('swallow_return', drawSwallowReturnCanvas);

/** R15: Unified map/character Canvas weapon renderer keyed by `item.patternId` (replaces direct drawFeatherSwordCanvas!) */
export function drawWeaponUnifiedCanvas(ctx, item, opts = {}) {
  const patternId = item?.patternId || 'standard';
  const merged = {
    grade: item?.grade ?? opts.grade ?? 0,
    handle: item?.handle || opts.handle || 'wood',
    weight: item?.weight ?? opts.weight ?? 12,
    scale: opts.scale ?? 0.85,
    glow: opts.glow !== false,
    damagedGuard: !!(opts.damagedGuard ?? item?.damagedGuard),
    item,
  };
  if (canvasWeaponRenderers.has(patternId)) {
    return canvasWeaponRenderers.get(patternId)(ctx, merged);
  }
  return drawFeatherSwordCanvas(ctx, merged);
}

/**
 * Default cel-shaded SVG renderer for hidden pattern "燕返" (Swallow Return, F21):
 * Features unmistakable reverse twin-wing inward-fold guard + raised dorsal ridge + swallow-tail fuller,
 * designed to stay 100% recognizable even when `glow: false`!
 */
export function renderSwallowReturnSVG(opts = {}) {
  const {
    grade = 2,
    handle = 'leather',
    glow = true,
    makerMark = true,
  } = opts;
  const bladeColors = ['#aeb8c2', '#c8dce8', '#dff0fa', '#e8f6ff', '#fff6d6'];
  const ridgeColors = ['#586675', '#557d96', '#328296', '#266b8e', '#c98821'];
  const bc = bladeColors[grade] || bladeColors[2];
  const rc = ridgeColors[grade] || ridgeColors[2];
  const gripCol = handle === 'leather' ? '#6c3820' : '#8d5b34';
  const glowFilter = glow ? 'drop-shadow(0 0 6px rgba(102,224,232,0.72))' : 'none';

  return `
    <svg viewBox="0 0 240 86" width="100%" height="100%" style="display:block;filter:${glowFilter}" data-pattern="swallow_return" data-glow="${glow ? 'on' : 'off'}">
      <!-- Hilt & pommel -->
      <rect x="14" y="38" width="38" height="10" rx="4" fill="${gripCol}" stroke="#24150d" stroke-width="2.2"/>
      ${handle === 'leather' ? `<path d="M21 38 L26 48 M30 38 L35 48 M39 38 L44 48" stroke="#3c1b0c" stroke-width="2.2"/>` : ''}
      <circle cx="13" cy="43" r="6" fill="#d9a13b" stroke="#24150d" stroke-width="2"/>
      <!-- Signature Inward-Fold Reverse Twin-Wing Guard (clear reins gap on bottom side!) -->
      <path d="M52 43 C58 23, 74 16, 88 22 C76 28, 69 34, 65 40 L65 46 C69 52, 74 58, 60 66 C52 60, 50 51, 52 43 Z" fill="#186d67" stroke="#24150d" stroke-width="2.2"/>
      <path d="M57 38 C64 27, 74 23, 81 24" fill="none" stroke="#9df3ec" stroke-width="1.8" stroke-linecap="round"/>
      <!-- Swallow-Return Curved Agile Blade with Raised Stress Ridge (留脊) -->
      <path d="M64 36 L186 30 Q214 31 228 41 Q212 51 182 52 L64 49 Z" fill="${bc}" stroke="#24150d" stroke-width="2.3"/>
      <!-- Raised Dorsal Ridge -->
      <path d="M68 42 L202 38" stroke="${rc}" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Swallow-Tail Notch near tip -->
      <path d="M188 30 L178 36 L196 35" fill="none" stroke="#24150d" stroke-width="1.8"/>
      ${makerMark ? `<circle cx="77" cy="42.5" r="3.4" fill="#d9a13b" stroke="#24150d" stroke-width="1.4"/>` : ''}
    </svg>
  `;
}

patternRenderers.set('swallow_return', renderSwallowReturnSVG);

/**
 * Unified weapon renderer used across icons, reveal, counter, bag, player & return repair (F21, F23)!
 * Claude can swap any pattern renderer via `window.__CLAUDE_ART_HOOKS__.registerPatternRenderer(id, fn)`.
 */
export function renderWeaponUnifiedSVG(item, opts = {}) {
  const patternId = item?.patternId || 'standard';
  if (patternRenderers.has(patternId)) {
    return patternRenderers.get(patternId)({
      grade: item?.grade ?? 0,
      handle: item?.handle || 'wood',
      weight: item?.weight ?? 12,
      glow: opts.glow !== false,
      makerMark: opts.makerMark !== false,
      item,
      ...opts,
    });
  }
  return renderFeatherSwordSVG({
    grade: item?.grade ?? 0,
    handle: item?.handle || 'wood',
    weight: item?.weight ?? 12,
    orientation: opts.orientation || 'horizontal',
    glow: opts.glow !== false,
    scaleMode: opts.scaleMode || 'hand',
    makerMark: opts.makerMark !== false,
    damagedGuard: !!opts.damagedGuard,
  });
}

export function applyArtTheme(overrides = {}) {
  const merged = { ...DEFAULT_ART_THEME, ...overrides };
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.style.setProperty('--forge-paper-bg', merged.paperBg);
    root.style.setProperty('--forge-kraft-bg', merged.kraftSlipBg);
    root.style.setProperty('--forge-ink', merged.inkColor);
    root.style.setProperty('--forge-accent', merged.accentTeal);
    root.style.setProperty('--forge-seal', merged.sealCrimson);
    root.style.setProperty('--forge-font-display', merged.fontDisplay);
    root.style.setProperty('--forge-font-hand', merged.fontHandwriting);
    // R15: Keep legacy aliases synchronized so every sheet/button/seal visibly reacts to Claude theme swaps!
    root.style.setProperty('--paper', merged.paperBg);
    root.style.setProperty('--ink', merged.inkColor);
    root.style.setProperty('--teal', merged.accentTeal);
    root.style.setProperty('--crimson', merged.sealCrimson);
    root.style.setProperty('--serif', merged.fontDisplay);
  }
  return merged;
}

/**
 * F32: Three skippable, non-blocking presentation hooks (`orderAccept`, `firstDiscovery`, `chapterSignoff`).
 * NEVER grabs the joystick during normal walking; honors `reduceFlash` & `skipAnim`; always offers instant skip!
 */
export function playPresentationBanner(type, payload = {}, { reduceFlash = false, skipAnim = false } = {}) {
  if (presentationHooks.has(type)) {
    return presentationHooks.get(type)(payload, { reduceFlash, skipAnim });
  }
  if (typeof document === 'undefined') return null;
  const existing = document.getElementById('claude-pres-banner');
  if (existing) existing.remove();
  if (skipAnim) return null;

  const titles = {
    orderAccept: `📋 接单落印 · ${payload.title || '新委托'}`,
    firstDiscovery: `✨ 首次发现新剑型 · 「${payload.name || '燕返'}」`,
    chapterSignoff: `🕯️ 章节落款 · ${payload.title || '铁匠街七号'}`,
  };
  const el = document.createElement('div');
  el.id = 'claude-pres-banner';
  el.setAttribute('data-pres-type', type);
  el.setAttribute('role', 'status');
  // Pointer-events ONLY on the skip button; compact top-center banner stays strictly clear of modal top-right `.sheet-close` on all 4 viewports (R22)!
  el.style.cssText = [
    'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:85;',
    'width:min(320px,calc(100vw - 96px));padding:6px 10px;border-radius:9px;',
    'background:linear-gradient(180deg,rgba(41,24,15,0.95),rgba(24,14,10,0.96));',
    'border:1.5px solid #e6ad47;color:#fff2d4;box-shadow:0 6px 18px rgba(0,0,0,0.45);',
    'pointer-events:none;display:flex;align-items:center;justify-content:space-between;gap:6px;',
    reduceFlash ? '' : 'animation:presPop 0.22s ease-out;',
  ].join('');
  el.innerHTML = `
    <div style="min-width:0;flex:1">
      <strong style="display:block;font:800 13px/1.25 var(--forge-font-display,serif);color:#ffe494">${titles[type] || payload.title || ''}</strong>
      <small style="display:block;font-size:11px;color:#ead7b0;margin-top:2px">${payload.subtitle || ''}</small>
    </div>
    <button type="button" id="pres-skip-btn" style="pointer-events:auto;min-height:28px;padding:3px 9px;border-radius:6px;border:1px solid #d9a043;background:#56341d;color:#fff0cc;font-size:11px;font-weight:700;cursor:pointer">跳过</button>
  `;
  document.body.appendChild(el);
  const timer = setTimeout(() => el.remove(), 3400);
  el.querySelector('#pres-skip-btn')?.addEventListener('click', () => {
    clearTimeout(timer);
    el.remove();
  });
  return { dismiss: () => { clearTimeout(timer); el.remove(); } };
}

/** Expose single clean Claude Art Upgrade entry on window (F31, F32, R15, C06). */
export function registerClaudeArtHooks() {
  if (typeof window === 'undefined') return;
  applyArtTheme();
  window.__CLAUDE_ART_HOOKS__ = {
    version: '1.1',
    sceneApiVersion: '1.0',
    cityLifeApiVersion: '1.0',
    roomsSchemaVersion: ROOMS_SCHEMA_VERSION,
    themeTokens: { ...DEFAULT_ART_THEME },
    applyArtTheme,
    registerPatternRenderer: (patternId, fn) => patternRenderers.set(patternId, fn),
    listPatternRenderers: () => [...patternRenderers.keys()],
    registerCanvasWeaponRenderer: (patternId, fn) => canvasWeaponRenderers.set(patternId, fn),
    listCanvasWeaponRenderers: () => [...canvasWeaponRenderers.keys()],
    drawWeaponUnifiedCanvas,
    registerPresentationHook: (type, fn) => presentationHooks.set(type, fn),
    playPresentationBanner,
    renderWeaponUnifiedSVG,
    // C06: Removable read-only scene segment renderers & spatial transform helpers (zero game-state mutation)
    registerSceneRenderer: (segmentId, rendererOrFn) => defaultSceneManager.registerSceneRenderer(segmentId, rendererOrFn),
    unregisterSceneRenderer: (segmentId) => defaultSceneManager.unregisterSceneRenderer(segmentId),
    listSceneRenderers: () => defaultSceneManager.listSceneRenderers(),
    getSceneSegments: () => defaultSceneManager.listSegments(),
    worldToSegmentLocal: (segmentId, wx, wy) => {
      const seg = defaultSceneManager.getSegment(segmentId);
      return seg ? worldToLocal(seg.projection, wx, wy) : null;
    },
    segmentLocalToWorld: (segmentId, lx, ly) => {
      const seg = defaultSceneManager.getSegment(segmentId);
      return seg ? localToWorld(seg.projection, lx, ly) : null;
    },
    getSceneStats: () => defaultSceneManager.getStats(),
    // L03: Strictly read-only P00 two-room display states & field specs (`royal-hall/register`, `lamp-backroom/rack`)
    getRoomDisplayStates: () => queryGuildRoomDisplays(getWorldState()),
    getPatrolSwordFacts: () => queryCityLifeSummary(getWorldState()),
    getRoomDisplayFieldSpec: () => ROOM_DISPLAY_FIELD_SPEC,
    getRoomDisplaySamples: () => ROOM_DISPLAY_SAMPLES,
    getCityLifeNpcAnchors: () => (cityLifeNpcAnchorProvider ? cityLifeNpcAnchorProvider() : {}),
  };
}
