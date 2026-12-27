// Interactive Overlays for the Unified World Entry:
// - Batch 1: Short Guild License Name/Gender Picker (W01-W02, exact 24+24 preset names, zero free input)
// - Closeable contextual action sheets (always returning player to exact world coordinates!)

import { CANDIDATE_NAMES } from '../../data/lore.js';
import { renderSmithPortraitSVG } from '../../art/characters.js';
import { getWorldState, mutateWorld, getWorldPersistenceStatus } from './state.js';
import { sfx } from '../../audio/sfx.js';

export function mountLicenseOverlay(layerEl, hooks = {}) {
  const { onComplete, onToast } = hooks;

  function render() {
    const s = getWorldState();
    const g = s.smith.gender;
    const names = CANDIDATE_NAMES[g];
    const page = g === 0 ? s.smith.malePage : s.smith.femalePage;
    const chosen = g === 0 ? s.smith.maleName : s.smith.femaleName;
    const slice = names.slice(page * 6, page * 6 + 6);

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer center';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="掌柜短选角与营业执照">
        <div class="sheet-head">
          <h2>铁匠街七号 · 营业执照</h2>
          <span style="font-size:11px;color:#7a4e2a;font-weight:700">24+24 预设名 · 无自由输入</span>
        </div>
        <p style="font-size:12px;color:#5a371e;margin:0 0 6px">
          挑选你的掌柜外观与署名，盖章后即可在铁匠铺内自由走动、推摇杆出门探索整个北境世界。
        </p>
        ${(() => {
          const ps = getWorldPersistenceStatus();
          if (!ps.tempSession) return '';
          const detail = ps.reason === 'incompatible_version'
            ? '检测到异常版本原档，已原样保留，本次为临时内存试玩（进度不会保存）。'
            : ps.reason === 'corrupted_json'
              ? '检测到空白或损坏原档文本，已原样保留，本次为临时内存试玩（进度不会保存）。'
              : ps.reason === 'unrecoverable_conflict'
                ? '检测到旧档凭据与缺失字段冲突，已原样保留原档，本次为临时内存试玩（进度不会保存）。'
                : '浏览器禁用了本地存储，本次为纯内存试玩（进度不会保存）。';
          return `<div id="wlic-temp-notice" style="margin:0 0 7px;padding:6px 8px;border-radius:7px;background:#fff1d6;border:1.5px solid #c67c22;color:#6c360b;font-size:11.5px;line-height:1.35">⚠️ ${detail}</div>`;
        })()}
        <div class="gender-grid" role="group" aria-label="选择掌柜外观">
          <button type="button" class="gcard ${g === 0 ? 'on' : ''}" data-g="0" aria-pressed="${g === 0 ? 'true' : 'false'}">
            ${renderSmithPortraitSVG(0)}
            <strong>男掌柜 · 深蓝短发</strong>
          </button>
          <button type="button" class="gcard ${g === 1 ? 'on' : ''}" data-g="1" aria-pressed="${g === 1 ? 'true' : 'false'}">
            ${renderSmithPortraitSVG(1)}
            <strong>女掌柜 · 铜红马尾</strong>
          </button>
        </div>

        <div class="name-bar">
          <strong style="font-family:var(--serif);font-size:14px">选择署名</strong>
          <div class="row" style="gap:5px">
            <button type="button" class="btn btn-wood btn-sm" id="wlic-prev" aria-label="上一页">‹</button>
            <span id="wlic-pg" style="font-size:12.5px;font-weight:700;color:#5c341a">${page + 1}/4</span>
            <button type="button" class="btn btn-wood btn-sm" id="wlic-next" aria-label="下一页">›</button>
          </div>
          <button type="button" class="btn btn-teal btn-sm" id="wlic-rand">🎲 随机</button>
        </div>

        <div class="name-grid">
          ${slice.map((nm) => `
            <button type="button" class="npill ${nm === chosen ? 'on' : ''}" data-nm="${nm}" aria-pressed="${nm === chosen ? 'true' : 'false'}">
              ${nm}
            </button>
          `).join('')}
        </div>

        <div class="signed-row">
          <span>持照人落款</span>
          <strong id="wlic-signed" data-name="${chosen}">${chosen}</strong>
          <span style="font-size:11px">翻页不改落款</span>
        </div>

        <div class="row">
          <button type="button" class="btn btn-crimson grow" id="wlic-stamp">
            盖章开业 · 走进铁匠铺
          </button>
        </div>
      </section>
    `;

    layerEl.querySelectorAll('[data-g]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.select();
        const ng = Number(b.getAttribute('data-g'));
        mutateWorld((st) => {
          st.smith.gender = ng;
          st.smith.name = ng === 0 ? st.smith.maleName : st.smith.femaleName;
        });
        render();
      });
    });

    layerEl.querySelector('#wlic-prev')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => {
        if (st.smith.gender === 0) st.smith.malePage = (st.smith.malePage + 3) % 4;
        else st.smith.femalePage = (st.smith.femalePage + 3) % 4;
      });
      render();
    });

    layerEl.querySelector('#wlic-next')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => {
        if (st.smith.gender === 0) st.smith.malePage = (st.smith.malePage + 1) % 4;
        else st.smith.femalePage = (st.smith.femalePage + 1) % 4;
      });
      render();
    });

    layerEl.querySelector('#wlic-rand')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        const curG = st.smith.gender;
        const pool = CANDIDATE_NAMES[curG];
        const curN = curG === 0 ? st.smith.maleName : st.smith.femaleName;
        const cand = pool.filter((x) => x !== curN);
        const pick = cand[Math.floor(Math.random() * cand.length)];
        const idx = pool.indexOf(pick);
        if (curG === 0) {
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

    layerEl.querySelectorAll('[data-nm]').forEach((b) => {
      b.addEventListener('click', () => {
        sfx.select();
        const nm = b.getAttribute('data-nm');
        mutateWorld((st) => {
          if (st.smith.gender === 0) st.smith.maleName = nm;
          else st.smith.femaleName = nm;
          st.smith.name = nm;
        });
        render();
      });
    });

    layerEl.querySelector('#wlic-stamp')?.addEventListener('click', () => {
      sfx.stamp();
      mutateWorld((st) => {
        const nm = st.smith.gender === 0 ? st.smith.maleName : st.smith.femaleName;
        st.smith.name = nm;
        st.smith.smithId = `smith-${st.smith.gender}-${nm}`;
        st.smith.licensed = true;
        // Initialize starter shelf swords' creator snapshot only on brand-new stamp if never customized
        if (st.items['sw-shelf-plain']) {
          st.items['sw-shelf-plain'].creatorName = nm;
          st.items['sw-shelf-plain'].makerMark = `${nm}·${st.smith.makerMark}`;
        }
        if (st.items['sw-shelf-pref']) {
          st.items['sw-shelf-pref'].creatorName = nm;
          st.items['sw-shelf-pref'].makerMark = `${nm}·${st.smith.makerMark}`;
        }
      });
      layerEl.hidden = true;
      layerEl.innerHTML = '';
      onToast?.(`「${getWorldState().smith.name}」掌柜已盖章！推摇杆在铺内走动，向南推门即可出城`);
      onComplete?.();
    });
  }

  render();
}

export function mountSimpleInfoSheet(layerEl, { title, bodyHTML, actions = [], onClose }) {
  layerEl.hidden = false;
  layerEl.className = 'overlay-layer';
  layerEl.innerHTML = `
    <section class="parchment" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="sheet-head">
        <h2>${title}</h2>
        <button type="button" class="sheet-close" id="ov-close" aria-label="关闭">✕</button>
      </div>
      <div style="font-size:13px;color:#472916;line-height:1.55;margin-bottom:10px">${bodyHTML}</div>
      <div class="row">
        ${actions.map((a, i) => `<button type="button" class="btn ${a.cls || 'btn-gold'} grow" data-act-i="${i}">${a.label}</button>`).join('')}
        <button type="button" class="btn btn-wood btn-sm" id="ov-dismiss">关闭返回</button>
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
  layerEl.querySelectorAll('[data-act-i]').forEach((b) => {
    b.addEventListener('click', () => {
      const act = actions[Number(b.getAttribute('data-act-i'))];
      act?.onClick?.(close);
    });
  });
}
