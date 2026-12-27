// Smith's Notebook, Sparring Dummy Comparison Lab, Material Sources, NPC Memories & Pinned Next Goal (F12, F13–F18, F21, F24, F25, F30).
// Pure presentation over state + pure `forge-combat.js` & `forge-data.js` rules — zero locked-recipe clutter, zero affection numbers!

import { getWorldState, mutateWorld } from './state.js';
import {
  MATERIALS_TABLE,
  BASE_12_MATERIAL_IDS,
  TEN_SLOT_SAMPLES,
  ALLOY_RESEARCH_TABLE,
  CHARACTER_COMFORT,
} from './forge-data.js';
import { simulateSparringTrial } from './forge-combat.js';
import { renderWeaponUnifiedSVG } from './art-theme.js';
import { sfx } from '../../audio/sfx.js';

export function mountNotebookOverlay(layerEl, { initialTab = 'recipes', onToast, onClose }) {
  let tab = initialTab; // 'recipes' | 'trials' | 'materials' | 'journal'
  let swordA = null;
  let swordB = null;
  let wielderId = 'lea';
  let previewGlowOff = false;
  let lastCompare = null;

  function close() {
    sfx.tap();
    layerEl.hidden = true;
    layerEl.innerHTML = '';
    onClose?.();
  }

  function render() {
    const s = getWorldState();
    const allSwords = Object.values(s.items).filter((x) => x.kind === 'sword');
    if (!swordA || !s.items[swordA]) swordA = allSwords[0]?.itemId || null;
    if (!swordB || !s.items[swordB]) swordB = allSwords[Math.min(1, allSwords.length - 1)]?.itemId || swordA;

    const knownSet = new Set(s.notebook.known || []);
    const recSet = new Set(s.notebook.recommended || []);
    const expSet = new Set(s.notebook.experimenting || []);
    const knownRecipes = TEN_SLOT_SAMPLES.filter((r) => knownSet.has(r.id));
    const recommendedRecipes = TEN_SLOT_SAMPLES.filter((r) => recSet.has(r.id));

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="铁匠手记与试刀台">
        <div class="sheet-head">
          <h2>📖 铁匠手记 · 配方、试刀与见闻</h2>
          <button type="button" class="sheet-close" id="nb-close">✕</button>
        </div>

        <div class="row" style="gap:4px;margin-bottom:7px">
          <button type="button" class="btn btn-sm ${tab === 'recipes' ? 'btn-teal' : 'btn-wood'} grow" data-nb-tab="recipes" style="font-size:11px;min-height:30px;padding:2px 4px">配方/图鉴</button>
          <button type="button" class="btn btn-sm ${tab === 'trials' ? 'btn-teal' : 'btn-wood'} grow" data-nb-tab="trials" style="font-size:11px;min-height:30px;padding:2px 4px">⚔️ 试刀对照</button>
          <button type="button" class="btn btn-sm ${tab === 'materials' ? 'btn-teal' : 'btn-wood'} grow" data-nb-tab="materials" style="font-size:11px;min-height:30px;padding:2px 4px">材/合金</button>
          <button type="button" class="btn btn-sm ${tab === 'journal' ? 'btn-teal' : 'btn-wood'} grow" data-nb-tab="journal" style="font-size:11px;min-height:30px;padding:2px 4px">见闻/目标</button>
        </div>

        ${tab === 'recipes' ? `
          <div style="max-height:290px;overflow-y:auto;font-size:11.5px;line-height:1.45;margin-bottom:8px">
            <!-- Discovered Hidden Patterns (F21) -->
            ${(s.forge.discoveredPatterns || []).length > 0 ? `
              <div style="padding:7px 8px;border-radius:7px;background:#173934;border:1.5px solid #e2a944;color:#fff4dc;margin-bottom:7px" id="nb-hidden-patterns">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                  <strong style="color:#ffe494">✨ 已发现独门剑型（${s.forge.discoveredPatterns.length}）</strong>
                  <button type="button" class="btn btn-wood btn-sm" id="nb-toggle-glow" style="min-height:24px;font-size:10px;padding:1px 6px">发光：${previewGlowOff ? '关(轮廓辨认)' : '开'}</button>
                </div>
                ${s.forge.discoveredPatterns.map((p) => `
                  <div style="margin-top:4px">
                    <div style="height:56px;background:rgba(0,0,0,0.22);border-radius:5px;padding:2px">${renderWeaponUnifiedSVG({ patternId: p.patternId, grade: 2, handle: 'leather' }, { glow: !previewGlowOff && !s.settings.reduceFlash, makerMark: true })}</div>
                    <div style="margin-top:3px">
                      <b>${p.name}</b> ｜ 首任使用者：<b>${p.firstWielder}</b><br>
                      <small>工艺范围：重 ≤ ${p.craftRange.weightMax} · 锋 ≥ ${p.craftRange.sharpnessMin} · 韧 ≥ ${p.craftRange.toughnessMin} · 留脊 + 护手内折</small><br>
                      <small>首次用料：${Object.entries(p.materials || {}).map(([k, v]) => `${MATERIALS_TABLE[k]?.name || k}×${v}`).join(' + ')}</small>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            <div style="margin-bottom:6px">
              <b>① 已会配方（${knownRecipes.length}）</b>
              ${knownRecipes.map((r) => `
                <div style="padding:5px 7px;border-radius:6px;background:#fff7e2;border:1px solid #b5844c;margin-top:4px">
                  <b>${r.name}</b>（重${r.weight} · 锋${r.sharpness} · 韧${r.toughness}）<br>
                  <small style="color:#5a371e">用料：${Object.entries(r.counts).map(([k, v]) => `${MATERIALS_TABLE[k]?.name || k}×${v}`).join('+')} ｜ 适用：${r.who}</small>
                </div>
              `).join('')}
            </div>

            ${recommendedRecipes.length > 0 ? `
              <div style="margin-bottom:6px">
                <b>② 当前推荐（${recommendedRecipes.length}）</b>
                ${recommendedRecipes.map((r) => `<div style="padding:4px 7px;border-radius:5px;background:#e4f2de;margin-top:3px">⭐ <b>${r.name}</b> — ${r.who}</div>`).join('')}
              </div>
            ` : ''}

            <div style="margin-bottom:6px">
              <b>③ 试验与线索（${(s.forge.clues || []).length + expSet.size}）</b>
              ${(s.forge.clues || []).length === 0
                ? `<div style="color:#6d4a2b">暂无未解工艺线索（可在柜台听莉雅提护手、去青石矿营听蒂娅讲受力留脊，或自行试验发现）。</div>`
                : (s.forge.clues || []).map((c) => `
                  <div style="padding:4px 7px;border-radius:5px;background:#f5e6cb;border:1px dashed #8f5c2d;margin-top:3px">
                    🔍 ${c === 'lea_guard_clue' ? '莉雅线索：单手拔剑时护手容易刮到缰绳，可将靠缰一侧护手「向内折」。' : '矿营蒂娅线索：轻剑若要在受力段不崩口，需「受力处留脊」并兼顾锋利与韧性。'}
                  </div>
                `).join('')}
            </div>

            ${(s.notebook.rumors || []).length > 0 ? `
              <div>
                <b>④ 传闻（${s.notebook.rumors.length}）</b>
                <div style="font-size:11px;color:#654427">听说将高锋利轻坯与留脊、内折护手结合，能锤出反向双翼的无名轻剑……</div>
              </div>
            ` : ''}
          </div>
        ` : ''}

        ${tab === 'trials' ? `
          <div style="max-height:290px;overflow-y:auto;font-size:11.5px;margin-bottom:8px">
            <div style="padding:7px 8px;border-radius:7px;background:rgba(56,33,21,0.07);margin-bottom:7px">
              <b>⚔️ 固定随机序列木桩试刀对照（F12 / F24）</b>
              <div class="row" style="gap:4px;margin:5px 0">
                ${['lea', 'bran', 'smith'].map((w) => `
                  <button type="button" class="btn btn-sm ${wielderId === w ? 'btn-teal' : 'btn-wood'} grow" data-trial-w="${w}" style="min-height:28px;font-size:11px">${CHARACTER_COMFORT[w].name}(上限${CHARACTER_COMFORT[w].comfortMax})</button>
                `).join('')}
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:6px">
                <label style="font-size:10.5px">样剑 A：
                  <select id="nb-sel-a" style="width:100%;padding:3px;border-radius:5px;border:1px solid #8a5c32">
                    ${allSwords.map((x) => `<option value="${x.itemId}" ${x.itemId === swordA ? 'selected' : ''}>${x.customName || x.label} (重${x.weight})</option>`).join('')}
                  </select>
                </label>
                <label style="font-size:10.5px">样剑 B：
                  <select id="nb-sel-b" style="width:100%;padding:3px;border-radius:5px;border:1px solid #8a5c32">
                    ${allSwords.map((x) => `<option value="${x.itemId}" ${x.itemId === swordB ? 'selected' : ''}>${x.customName || x.label} (重${x.weight})</option>`).join('')}
                  </select>
                </label>
              </div>
              <button type="button" class="btn btn-gold btn-sm" style="width:100%" id="nb-run-compare">⚔️ 同序列 12 秒实测对比 A vs B</button>
            </div>

            ${lastCompare ? `
              <div id="nb-compare-result" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:7px">
                ${[lastCompare.a, lastCompare.b].map((r, i) => `
                  <div style="padding:6px 7px;border-radius:7px;background:#fff8e4;border:1.5px solid ${i === 0 ? '#166a62' : '#9c5a24'};font-size:11px;line-height:1.45">
                    <b>${i === 0 ? 'A' : 'B'}: ${r.weaponLabel}</b><br>
                    出手：<b>${r.hits}</b> 次（暴击 ${r.crits}）<br>
                    总伤：<b>${r.totalDamage}</b>（DPS ${r.dps}）<br>
                    暴击：${Math.round(r.totalCritRate * 100)}% / ${r.totalCritMult}× (+${r.avgCritGainPct}%)<br>
                    耐久：余 <b>${r.remainingDurability}</b>/${r.maxDurability}<br>
                    修费：<b>${r.estimatedRepairGold} 金</b><br>
                    <small style="color:#654020">${r.comfortLabel}</small>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            ${(s.notebook.trials || []).length > 0 ? `
              <div>
                <b>历史试刀记录（最近 ${Math.min(5, s.notebook.trials.length)} 条）</b>
                ${s.notebook.trials.slice(0, 5).map((tr) => `
                  <div style="padding:4px 6px;border-bottom:1px dashed rgba(90,54,28,0.25);font-size:10.5px">
                    <b>${tr.wielderName}</b> 持 <b>${tr.weaponLabel}</b> → ${tr.hits}击/${tr.totalDamage}伤/暴${tr.crits}/余耐${tr.remainingDurability}/修${tr.estimatedRepairGold}金
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}

        ${tab === 'materials' ? `
          <div style="max-height:290px;overflow-y:auto;font-size:11px;line-height:1.45;margin-bottom:8px">
            <b>① 12 种材料图谱（前 6 种本轮可获取，高阶仅备表）</b>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:5px 0 8px">
              ${BASE_12_MATERIAL_IDS.map((id) => {
                const m = MATERIALS_TABLE[id];
                const stock = s.materials[id] || 0;
                return `
                  <div style="padding:4px 6px;border-radius:5px;background:${m.playable ? '#fff8e4' : 'rgba(56,33,21,0.06)'};border:1px solid ${m.playable ? '#b88a52' : 'rgba(90,54,28,0.2)'}">
                    <b>${m.name}</b> ${m.playable ? `(库 ${stock})` : '<small>(备表)</small>'}<br>
                    <small>重${m.weight} 锋${m.sharpness} 韧${m.toughness} · ${m.unitCost}金</small>
                  </div>
                `;
              }).join('')}
            </div>

            <b>② 8 项合金研究页（3 条已通 · 星鸣钢留给剧情研究）</b>
            ${ALLOY_RESEARCH_TABLE.map((a) => `
              <div style="padding:4px 6px;border-bottom:1px dashed rgba(90,54,28,0.22)">
                <b>${a.name}</b>（${a.ratioText}）— ${a.purpose} ${a.craftable ? `<b style="color:#166a62">[已可炼 · 库${s.materials[a.id] || 0}]</b>` : '<small>[研究项]</small>'}
              </div>
            `).join('')}

            <b style="display:block;margin-top:7px">③ 原料来源记录（奖励 / 采购 / 采集 / 炼制）</b>
            ${(s.materialSources || []).slice(-6).reverse().map((src) => `
              <div style="font-size:10.5px;color:#5a371e">• ${MATERIALS_TABLE[src.matId]?.name || src.matId} ×${src.qty}（${src.source} · ${src.detail}）</div>
            `).join('')}
          </div>
        ` : ''}

        ${tab === 'journal' ? `
          <div style="max-height:290px;overflow-y:auto;font-size:11.5px;line-height:1.5;margin-bottom:8px">
            <!-- F30: Pinned Next Goal (restored across reloads, ZERO real-world timer/penalty!) -->
            <div style="padding:7px 9px;border-radius:7px;background:#f5e4be;border:1.5px solid #966435;margin-bottom:8px" id="nb-pinned-goal">
              <b>📌 出门前钉一件下次想做的事（无倒计时 · 无离线惩罚）</b><br>
              ${s.social.pinnedGoal
                ? `<div style="margin:4px 0;color:#2e180c">当前已钉：[${s.social.pinnedGoal.kind}] <b>${s.social.pinnedGoal.title}</b> — ${s.social.pinnedGoal.detail}</div>
                   <button type="button" class="btn btn-wood btn-sm" id="nb-clear-pin" style="min-height:26px;font-size:10.5px">取下书签（自由闲逛）</button>`
                : `<div style="color:#694524;margin:3px 0">当前未钉目标，你可以随时享受无任务自由探索，或钉一张备忘：</div>`}
              <div class="row" style="gap:4px;margin-top:5px">
                <button type="button" class="btn btn-teal btn-sm grow" data-pin-preset="sketch" style="min-height:26px;font-size:10.5px">钉草图：试锻燕返</button>
                <button type="button" class="btn btn-wood btn-sm grow" data-pin-preset="friend" style="min-height:26px;font-size:10.5px">钉约定：找米拉/罗兰</button>
                <button type="button" class="btn btn-wood btn-sm grow" data-pin-preset="route" style="min-height:26px;font-size:10.5px">钉路线：东桥矿洞</button>
              </div>
            </div>

            <!-- F25: Personal NPC Memories (ZERO numeric affection scores!) -->
            <div style="margin-bottom:7px" id="nb-memories">
              <b>🤝 人物个人经历（只记实事，不设好感数字）</b>
              ${(s.notebook.memories || []).length === 0
                ? `<div style="color:#6d4a2b">随着修剑、通车、返修与探矿，相识的熟客会留下各自的真实经历。</div>`
                : s.notebook.memories.map((m) => `<div style="padding:4px 6px;border-radius:5px;background:#fff8e4;margin-top:3px"><b>${m.who}</b>：${m.text}</div>`).join('')}
            </div>

            <!-- F25: Traceable Organization Contributions -->
            <div id="nb-contributions">
              <b>🏛️ 组织可查贡献（角色评级与公会成长分开记录）</b>
              <div style="font-size:11px;color:#5a371e">掌柜原型评级：<b>${s.guild.rank} 级</b> ｜ ${s.social.smallGuild.name}成长阶段：<b>Tier ${s.social.smallGuild.growthTier}</b>${s.social.smallGuild.benchSlotUnlocked ? '（已解锁新工位+订金）' : ''}</div>
              ${(s.notebook.contributions || []).map((c) => `<div style="padding:3px 6px;border-bottom:1px dashed rgba(90,54,28,0.2)">• <b>${c.org}</b>：${c.text}</div>`).join('')}
            </div>
          </div>
        ` : ''}

        <button type="button" class="btn btn-gold" style="width:100%" id="nb-done">合上手记（留在原处）</button>
      </section>
    `;

    layerEl.querySelector('#nb-close')?.addEventListener('click', close);
    layerEl.querySelector('#nb-done')?.addEventListener('click', close);
    layerEl.querySelectorAll('[data-nb-tab]').forEach((b) => b.addEventListener('click', () => { sfx.tap(); tab = b.getAttribute('data-nb-tab'); render(); }));
    layerEl.querySelector('#nb-toggle-glow')?.addEventListener('click', () => { sfx.tap(); previewGlowOff = !previewGlowOff; render(); });
    layerEl.querySelectorAll('[data-trial-w]').forEach((b) => b.addEventListener('click', () => { sfx.select(); wielderId = b.getAttribute('data-trial-w'); render(); }));
    layerEl.querySelector('#nb-sel-a')?.addEventListener('change', (e) => { swordA = e.target.value; });
    layerEl.querySelector('#nb-sel-b')?.addEventListener('change', (e) => { swordB = e.target.value; });

    layerEl.querySelector('#nb-run-compare')?.addEventListener('click', () => {
      const stNow = getWorldState();
      const itA = stNow.items[swordA];
      const itB = stNow.items[swordB];
      if (!itA || !itB) return;
      sfx.drawSword();
      const resA = simulateSparringTrial(wielderId, itA, { durationSec: 12, seed: 104729, targetArmor: 6 });
      const resB = simulateSparringTrial(wielderId, itB, { durationSec: 12, seed: 104729, targetArmor: 6 });
      lastCompare = { a: resA, b: resB };
      mutateWorld((st) => {
        st.notebook.trials.unshift({ ...resA, at: Date.now() }, { ...resB, at: Date.now() });
        if (st.notebook.trials.length > 16) st.notebook.trials = st.notebook.trials.slice(0, 16);
      });
      onToast?.('已完成同随机序列双剑实测对比，结果已记入手记！');
      render();
    });

    layerEl.querySelectorAll('[data-pin-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.getAttribute('data-pin-preset');
        const presets = {
          sketch: { kind: '草图', title: '试验隐藏剑型「燕返」', detail: '用轻铁+精钢+秘银（或羽钢）配留脊与内折护手', targetLandmark: null },
          friend: { kind: '朋友约定', title: '拜访风车溪村米拉与河湾罗兰', detail: '换取铜套、金银特货并聊聊近况', targetLandmark: { id: 'windmill', name: '风车溪村', x: 1520, y: 2660 } },
          route: { kind: '探索路线', title: '过东木桥下青石矿洞采秘银', detail: '带回右巷深层秘银试炼羽钢', targetLandmark: { id: 'mineCamp', name: '萤火矿营', x: 1690, y: 1960 } },
        };
        sfx.stamp();
        mutateWorld((st) => {
          st.social.pinnedGoal = presets[k];
          if (presets[k].targetLandmark) st.map.targetLandmark = presets[k].targetLandmark;
        });
        onToast?.(`已钉下下次目标：${presets[k].title}（重进游戏将自动保留）`);
        render();
      });
    });

    layerEl.querySelector('#nb-clear-pin')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => { st.social.pinnedGoal = null; });
      render();
    });
  }

  render();
}
