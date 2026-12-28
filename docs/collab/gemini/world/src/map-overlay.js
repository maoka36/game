import { EILEEN_STOP } from './city-patrol.js';
// Batch 5 Interactive Parchment Map Overlay (W30):
// - Anchored strictly to player's REAL live coordinates (NO teleporting!).
// - Visual tiers: unvisited (faint dashed outline), heard (pencil tag), visited (crimson wax seal), cleared West Bridge (double wheel ruts).
// - Clicking any landmark ONLY sets compass direction (`s.map.targetLandmark`).
// - Recovered carriage button is STRICTLY disabled unless West Bridge cleared AND player is physically standing at the station!

import { getWorldState, mutateWorld } from './state.js';
import { sfx } from '../../audio/sfx.js';

export const MAP_LANDMARKS = [
  { id: 'capital', name: '晨曦王都', x: 1100, y: 3350, station: true },
  { id: 'northGate', name: '王都北门', x: 1100, y: 3040 },
  { id: 'westBridge', name: '西石桥粮车', x: 550, y: 2315 },
  { id: 'windmill', name: '风车溪村', x: 1520, y: 2660 },
  { id: 'eastBridge', name: '东木桥', x: 1635, y: 2220 },
  { id: 'riverInn', name: '河湾商驿', x: 430, y: 1960, station: true },
  { id: 'mineCamp', name: '萤火矿营', x: 1690, y: 1960 },
  { id: 'ashFort', name: '灰烬前哨', x: 1100, y: 1130 },
];

// C12 & L10: Encountered Dawn Capital street landmarks (NEVER shown before heard/visited — zero spoilers, compass-only!)
export const CAPITAL_DISTRICT_LANDMARKS = [
  { id: 'royalGuild', name: '金狮门阶', x: 1235, y: 3355 },
  { id: 'canalArcade', name: '水岸拱廊', x: 960, y: 3560 },
  { id: 'lanternAlley', name: '街灯小巷', x: 1560, y: 3475 },
  { ...EILEEN_STOP, name: '广场巡哨·艾琳' },
];

export function mountParchmentMapOverlay(layerEl, engine, { onToast, onClose }) {
  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function render() {
    const s = getWorldState();
    const pos = s.location.area === 'overworld' ? engine.playerPos : s.location.overworldPos;
    const px = Math.round(pos.x);
    const py = Math.round(pos.y);

    // Check if physically standing at either recovered carriage station (Capital Square or Riverbend Inn)
    const atCapitalStation = ['capital', 'overworld'].includes(s.location.area) && Math.hypot(px - 1100, py - 3350) < 150;
    const atRiverStation = s.location.area === 'overworld' && Math.hypot(px - 430, py - 1960) < 150;
    const canRideFromMap = s.westCart.cleared && (atCapitalStation || atRiverStation);

    const sx = (wx) => Math.round((wx / 2200) * 300);
    const sy = (wy) => Math.round(((wy - 950) / 2700) * 290);

    const escortTxt = s.westCart.cleared
      ? `已通车（实际护车：${s.westCart.escortActual === 'lea' ? '莉雅' : s.westCart.escortActual === 'bran' ? '布兰' : s.smith.name} · 第${s.caravan.tripCount}趟）`
      : '西桥南岸第 1 车麦受困（步行可自由过桥）';

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="北境羊皮地图">
        <div class="sheet-head">
          <h2>北境羊皮地图（只设方向 · 不传送）</h2>
          <button type="button" class="sheet-close" id="pm-close">✕</button>
        </div>

        <div style="font-size:11.5px;color:#5a371e;margin-bottom:6px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px">
          <span>世界坐标：<b>(${px}, ${py})</b> ${s.location.area !== 'overworld' ? `（${engine.getZoneTitle()}）` : ''}</span>
          <span>${s.map.targetLandmark ? `🧭 指向：<b>${s.map.targetLandmark.name}</b>` : '点地名设指南方向'}</span>
        </div>

        <div style="position:relative;border-radius:8px;border:2px solid #5c371c;background:#eed9ae;overflow:hidden;margin-bottom:8px">
          <svg viewBox="0 0 300 290" style="display:block;width:100%;height:auto">
            <!-- Silver Moon River -->
            <path d="M 0 ${sy(2220)} Q 150 ${sy(2195)} 300 ${sy(2225)}" stroke="#6da0b8" stroke-width="14" fill="none" opacity="0.72"/>
            <!-- Central Mountain Ridge -->
            <path d="M ${sx(1100)} ${sy(2150)} L ${sx(1100)} ${sy(1350)}" stroke="#8d7863" stroke-width="12" stroke-linecap="round" opacity="0.55"/>
            <!-- Roads -->
            <path d="M ${sx(1100)} ${sy(3350)} L ${sx(1100)} ${sy(2740)} L ${sx(550)} ${sy(2315)} L ${sx(430)} ${sy(1960)} L ${sx(1100)} ${sy(1130)}" stroke="#9a7248" stroke-width="3.5" stroke-dasharray="5 4" fill="none"/>
            <path d="M ${sx(1100)} ${sy(2740)} L ${sx(1520)} ${sy(2660)} L ${sx(1635)} ${sy(2220)} L ${sx(1690)} ${sy(1960)} L ${sx(1100)} ${sy(1130)}" stroke="#9a7248" stroke-width="3.5" stroke-dasharray="5 4" fill="none"/>
            <!-- Double Wheel Ruts when West Bridge Cleared (W30, W24) -->
            ${s.westCart.cleared ? `
              <path d="M ${sx(1100) - 3} ${sy(3350)} L ${sx(1100) - 3} ${sy(2740)} L ${sx(550) - 3} ${sy(2315)} L ${sx(430) - 3} ${sy(1960)}" stroke="#6e3a19" stroke-width="2" fill="none"/>
              <path d="M ${sx(1100) + 3} ${sy(3350)} L ${sx(1100) + 3} ${sy(2740)} L ${sx(550) + 3} ${sy(2315)} L ${sx(430) + 3} ${sy(1960)}" stroke="#6e3a19" stroke-width="2" fill="none"/>
            ` : ''}

            ${MAP_LANDMARKS.map((lm) => {
              const cx = sx(lm.x);
              const cy = sy(lm.y);
              const isVisited = s.map.visited.includes(lm.id);
              const isHeard = !isVisited && s.map.heard.includes(lm.id);
              const isTarget = s.map.targetLandmark?.id === lm.id;
              return `
                <g class="pm-lm" data-lm-id="${lm.id}" style="cursor:pointer">
                  ${isVisited
                    ? `<circle cx="${cx}" cy="${cy}" r="8" fill="#a82c22" stroke="#42120d" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="3.5" fill="#f7d586"/>`
                    : isHeard
                      ? `<circle cx="${cx}" cy="${cy}" r="7.5" fill="#f6e3b6" stroke="#7d5227" stroke-width="1.6"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" font-size="9" font-weight="800" fill="#5e3818">?</text>`
                      : `<circle cx="${cx}" cy="${cy}" r="7" fill="none" stroke="#997c58" stroke-width="1.4" stroke-dasharray="2.5 2"/>`}
                  ${isTarget ? `<circle cx="${cx}" cy="${cy}" r="12" fill="none" stroke="#166a62" stroke-width="2" stroke-dasharray="3 2"/>` : ''}
                  <text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${isVisited ? '#3a1c0e' : '#73573d'}">${lm.name}</text>
                </g>
              `;
            }).join('')}

            <!-- Real-time Player Pin -->
            <g id="pm-player-pin">
              <circle cx="${sx(px)}" cy="${sy(py)}" r="6" fill="#ffd868" stroke="#2c1608" stroke-width="2"/>
              <circle cx="${sx(px)}" cy="${sy(py)}" r="2" fill="#2c1608"/>
            </g>
          </svg>
        </div>

        <div style="font-size:11px;color:#5a371e;display:flex;justify-content:space-between;margin-bottom:7px;flex-wrap:wrap;gap:4px">
          <span>🔴 红印=到过 ｜ ❓=听说 ｜ ◌ 虚线=未探</span>
          <span>商路：<b>${escortTxt}</b></span>
        </div>

        ${(() => {
          const seenDistrict = CAPITAL_DISTRICT_LANDMARKS.filter((d) => {
            if (d.id === 'eileenPatrol') {
              return Boolean(s.cityLife?.eileenMet || s.cityLife?.rackCheckedItemId);
            }
            return s.map.visited.includes(d.id) || s.map.heard.includes(d.id);
          });
          if (seenDistrict.length === 0) return '';
          return `
            <div id="pm-capital-district" style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:7px;font-size:11px">
              <span style="color:#5a371e;font-weight:700">王都街区（设方向）：</span>
              ${seenDistrict.map((d) => {
                const isVis = s.map.visited.includes(d.id);
                const isTgt = s.map.targetLandmark?.id === d.id;
                return `<button type="button" class="btn btn-sm ${isTgt ? 'btn-teal' : 'btn-wood'}" data-lm-id="${d.id}" style="min-height:26px;font-size:10.5px;padding:2px 7px">${isVis ? '🔴' : '❓'} ${d.name}</button>`;
              }).join('')}
            </div>
          `;
        })()}

        <div class="row" style="margin-bottom:6px">
          <button type="button" class="btn btn-teal btn-sm grow" id="pm-ride-station" ${canRideFromMap ? '' : 'disabled'}>
            ${!s.westCart.cleared
              ? '🐴 驿站马车（西桥未通）'
              : canRideFromMap
                ? (atCapitalStation ? '🐴 站内乘车 → 河湾商驿' : '🐴 站内乘车 → 晨曦王都')
                : '🐴 驿站马车（须走到王都广场或河湾商驿站内才可乘坐）'}
          </button>
          ${s.map.targetLandmark ? `<button type="button" class="btn btn-wood btn-sm" id="pm-clear-dir">取消指向</button>` : ''}
        </div>
        <button type="button" class="btn btn-gold" style="width:100%" id="pm-ok">收起羊皮图（留在原坐标）</button>
      </section>
    `;

    layerEl.querySelector('#pm-close')?.addEventListener('click', close);
    layerEl.querySelector('#pm-ok')?.addEventListener('click', close);
    layerEl.querySelector('#pm-clear-dir')?.addEventListener('click', () => {
      mutateWorld((st) => { st.map.targetLandmark = null; });
      render();
    });

    layerEl.querySelectorAll('[data-lm-id]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-lm-id');
        const lm = MAP_LANDMARKS.find((x) => x.id === id) || CAPITAL_DISTRICT_LANDMARKS.find((x) => x.id === id);
        if (!lm) return;
        sfx.select();
        mutateWorld((st) => {
          st.map.targetLandmark = { id: lm.id, name: lm.name, x: lm.x, y: lm.y };
        });
        onToast?.(`已设指南方向：${lm.name}（地图不传送，推摇杆自由走过去）`);
        render();
      });
    });

    layerEl.querySelector('#pm-ride-station')?.addEventListener('click', () => {
      if (!canRideFromMap) return;
      if (atCapitalStation) {
        engine.enterArea('overworld', 430, 1960);
        onToast?.('乘坐驿站马车抵达河湾商驿！');
      } else {
        engine.enterArea('overworld', 1100, 3350);
        onToast?.('乘坐驿站马车回到晨曦王都广场！');
      }
      sfx.bell();
      close();
    });
  }

  render();
}
