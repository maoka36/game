import {mountNeighbors} from './neighbors-overlay.js';
import { EILEEN_STOP } from './city-patrol.js';
// Smith's Notebook, Sparring Dummy Comparison Lab, Material Sources, NPC Memories & Pinned Next Goal (F12, F13–F18, F21, F24, F25, F30).
// Pure presentation over state + pure `forge-combat.js` & `forge-data.js` rules — zero locked-recipe clutter, zero affection numbers!

import { getWorldState, mutateWorld } from './state.js';
import {
  MATERIALS_TABLE,
  TEN_SLOT_SAMPLES,
  CHARACTER_COMFORT,
} from './forge-data.js';
import { bookPlans, discoveredMaterials } from './recipe-book.js';
import { HANDLE_LABELS } from '../../data/preview.js';
import { simulateSparringTrial } from './forge-combat.js';
import { renderWeaponUnifiedSVG } from './art-theme.js';
import { slipJournal } from './returned-slip.js';
import { queryCityLifeSummary } from './city-life-facts.js';
import { sfx } from '../../audio/sfx.js';

const textInNote = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

function formatSwordOptionLabel(x) {
  const base = x.customName || x.label;
  const seq = x.forgeSeq ? `#${x.forgeSeq} ` : '';
  const h = HANDLE_LABELS[x.handle] || x.handle || '木柄';
  const t = x.technique;
  const craftTag = t && ((t.quenchScore || 0) > 0 || (t.honeScore || 0) > 0)
    ? `淬${t.quenchScore || 0}/刃${t.honeScore || 0}`
    : `贴合${x.fit || 75}%`;
  return `${seq}${base} (重${x.weight}·${h}·${craftTag})`;
}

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
    const clSummary = tab === 'journal' ? queryCityLifeSummary(s) : null;
    const allSwords = Object.values(s.items).filter((x) => x.kind === 'sword');
    if (!swordA || !s.items[swordA]) swordA = allSwords[0]?.itemId || null;
    if (!swordB || !s.items[swordB]) swordB = allSwords[Math.min(1, allSwords.length - 1)]?.itemId || swordA;

    const knownSet = new Set(s.notebook.known || []);
    const recSet = new Set(s.notebook.recommended || []);
    const expSet = new Set(s.notebook.experimenting || []);
    const experiments = TEN_SLOT_SAMPLES.filter(r => expSet.has(r.id) && !knownSet.has(r.id));
    const knownRecipes = bookPlans(s);
    const slip = s.forge.activeOrderSlip;
    const canUsePlans = s.forge.firstIronDone || s.bran.repaired ||
      (slip && s.forge.orderStates?.[slip.orderId] !== 'settled');
    const learned = discoveredMaterials(s);
    const recommendedRecipes = TEN_SLOT_SAMPLES.filter((r) => recSet.has(r.id));

    layerEl.hidden = false;
    layerEl.className = 'overlay-layer';
    layerEl.innerHTML = `
      <section class="parchment" role="dialog" aria-modal="true" aria-label="铁匠手记与试刀台">
        <div class="sheet-head">
          <h2>铁匠手记</h2>
          <button type="button" class="sheet-close" id="nb-close">✕</button>
        </div>

        <div class="row" style="gap:4px;margin-bottom:7px">
          <button type="button" class="btn btn-sm ${tab === 'recipes' ? 'btn-teal' : 'btn-wood'} grow" data-nb-tab="recipes" style="font-size:11px;min-height:30px;padding:2px 4px">配方</button>
          <button type="button" class="btn btn-sm ${tab === 'trials' ? 'btn-teal' : 'btn-wood'} grow" data-nb-tab="trials" style="font-size:11px;min-height:30px;padding:2px 4px">试刀</button>
          <button type="button" class="btn btn-sm ${tab === 'materials' ? 'btn-teal' : 'btn-wood'} grow" data-nb-tab="materials" style="font-size:11px;min-height:30px;padding:2px 4px">材料</button>
          <button type="button" class="btn btn-sm ${tab === 'journal' ? 'btn-teal' : 'btn-wood'} grow" data-nb-tab="journal" style="font-size:11px;min-height:30px;padding:2px 4px">见闻</button>
          <button type="button" class="btn btn-sm ${tab === 'neighbors' ? 'btn-teal' : 'btn-wood'} grow" data-nb-tab="neighbors" style="font-size:11px;min-height:30px;padding:2px 4px">街坊</button>
        </div>

        ${tab === 'neighbors' ? '<div id="shop-notes"></div>' : ''}
        ${tab === 'recipes' ? `
          <div style="max-height:min(290px, calc(100vh - 190px));overflow-y:auto;font-size:11.5px;line-height:1.45;margin-bottom:8px">
            <!-- Discovered Hidden Patterns (F21) -->
            ${(s.forge.discoveredPatterns || []).length > 0 ? `
              <div style="padding:7px 8px;border-radius:7px;background:#173934;border:1.5px solid #e2a944;color:#fff4dc;margin-bottom:7px" id="nb-hidden-patterns">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                  <strong style="color:#ffe494">✨ 已发现独门剑型（${s.forge.discoveredPatterns.length}）</strong>
                  <button type="button" class="btn btn-wood btn-sm" id="nb-toggle-glow" style="min-height:24px;font-size:10px;padding:1px 6px">发光：${previewGlowOff ? '关(轮廓辨认)' : '开'}</button>
                </div>
                ${s.forge.discoveredPatterns.map((p) => {
                  // R15: Draw discovered pattern using the actual firstItemId's real grade & handle when available (no hardcoded grade=2/leather!)
                  const refItem = (p.firstItemId && s.items[p.firstItemId]) || Object.values(s.items).find((it) => it.patternId === p.patternId);
                  const drawObj = refItem
                    ? { ...refItem }
                    : { patternId: p.patternId, grade: 0, handle: 'wood' };
                  const firstUserText = refItem?.firstWielder || p.firstWielder || '尚未实际使用';
                  return `
                  <div style="margin-top:4px">
                    <div style="height:56px;background:rgba(0,0,0,0.22);border-radius:5px;padding:2px">${renderWeaponUnifiedSVG(drawObj, { glow: !previewGlowOff && !s.settings.reduceFlash, makerMark: true })}</div>
                    <div style="margin-top:3px">
                      <b>${textInNote(p.name)}</b> ｜ 发现者：<b>${textInNote(p.discoveredBy || s.smith.name)}</b> ｜ 首任使用者：<b>${textInNote(firstUserText)}</b><br>
                      <small>工艺范围　${p.craftRange?.summary ? textInNote(p.craftRange.summary) :
                        `重 ≤ ${p.craftRange?.weightMax} · 锋 ≥ ${p.craftRange?.sharpnessMin} · 韧 ≥ ${p.craftRange?.toughnessMin} · 留脊 + 护手内折`}</small><br>
                      <small>首次用料：${Object.entries(p.materials || {}).map(([k, v]) => `${MATERIALS_TABLE[k]?.name || k}×${v}`).join(' + ')}</small>
                    </div>
                  </div>
                `;
                }).join('')}
              </div>
            ` : ''}

            <div style="margin-bottom:6px">
              <b>已会配方（${knownRecipes.length}）</b>
              ${knownRecipes.map((r) => `
                <div style="padding:5px 7px;border-radius:6px;background:#fff7e2;border:1px solid #b5844c;margin-top:4px">
                  <div class="nb-recipe-head">
                    <b>${r.name}${recSet.has(r.id) ? ' · 推荐' : ''}</b>
                    ${canUsePlans ? `<button type="button" class="btn btn-sm ${r.pinned?'btn-teal':'btn-wood'}"
                      aria-pressed="${r.pinned}" data-bookmark="${r.id}">${r.pinned?'取下书签':'夹入书签'}</button>` : ''}
                  </div>
                  ${r.pinned ? '<div class="nb-recipe-note">已夹好 · 在铁砧的「方案」里试配</div>' : ''}
                  <div>重量 ${r.weight}　锋利度 ${r.sharpness}　韧性 ${r.toughness}</div>
                  <div aria-hidden="true" style="display:grid;grid-template-columns:repeat(10,1fr);gap:2px;margin:6px 0">
                    ${r.slots.map(id => `<i style="background:${MATERIALS_TABLE[id].color};height:13px;border:1px solid #583624;box-shadow:inset 0 2px #fff7,inset 0 -2px #3118"></i>`).join('')}
                  </div>
                  <div>${Object.entries(r.counts).map(([k,v]) => MATERIALS_TABLE[k].name+' × '+v).join(' ＋ ')}　料值 ${r.materialCost} 金</div>
                  <div style="color:${r.missing.length ? '#884225' : '#185848'}">${r.missing.length ? '还缺 '+r.missing.map(m=>MATERIALS_TABLE[m.id].name+' × '+m.qty).join('、') : '材料已齐'} · ${r.who}</div>
                  ${r.compositeBonus ? '<div>铁芯铜套 · 已计入韧性 +2，修费减四分之一</div>' : ''}
                </div>
              `).join('')}
            </div>

            ${recommendedRecipes.length > 0 ? `
              <div style="margin-bottom:6px">
                <b>当前推荐（${recommendedRecipes.length}）</b>
                ${recommendedRecipes.map((r) => `<div style="padding:4px 7px;border-radius:5px;background:#e4f2de;margin-top:3px">⭐ <b>${r.name}</b> — ${r.who}</div>`).join('')}
              </div>
            ` : ''}

            ${(s.forge.clues || []).length + experiments.length > 0 ? `
            <div style="margin-bottom:6px">
              <b>试验与线索（${(s.forge.clues || []).length + experiments.length}）</b>
              ${experiments.map(r => `<div>${r.name} · ${r.who}，还要在铁砧上试试。</div>`).join('')}
              ${(s.forge.clues || []).map((c) => `
                  <div style="padding:4px 7px;border-radius:5px;background:#f5e6cb;border:1px dashed #8f5c2d;margin-top:3px">
                    🔍 ${c === 'lea_guard_clue'
                      ? '莉雅的用剑经验：单手拉缰拔剑时，普通护手容易刮到缰绳，可将靠缰一侧护手「向内折」。'
                      : '蒂娅的矿营笔记：想让轻量长刃兼顾锋利与寿命，可在受力段「留脊」承力。'}
                  </div>
                `).join('')}
            </div>
            ` : ''}

            ${(s.notebook.rumors || []).length > 0 ? `
              <div>
                <b>听闻笔记（${s.notebook.rumors.length}）</b>
                ${s.notebook.rumors.map((rm) => `
                  <div style="font-size:11px;color:#654427">• ${rm === 'lea_guard_rumor'
                    ? '柜台随记：游侠单手出鞘最怕护手刮住马缰。'
                    : rm === 'tia_ridge_rumor'
                      ? '矿洞随记：薄轻剑身想防崩口，全靠中段受力处留一条脊。'
                      : '江湖传闻：各地工匠常借实际用剑的痛点摸索出图纸外的形制。'}</div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}

        ${tab === 'trials' ? `
          <div style="max-height:min(290px, calc(100vh - 190px));overflow-y:auto;font-size:11.5px;margin-bottom:8px">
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
                    ${allSwords.map((x) => `<option value="${x.itemId}" ${x.itemId === swordA ? 'selected' : ''}>${formatSwordOptionLabel(x)}</option>`).join('')}
                  </select>
                </label>
                <label style="font-size:10.5px">样剑 B：
                  <select id="nb-sel-b" style="width:100%;padding:3px;border-radius:5px;border:1px solid #8a5c32">
                    ${allSwords.map((x) => `<option value="${x.itemId}" ${x.itemId === swordB ? 'selected' : ''}>${formatSwordOptionLabel(x)}</option>`).join('')}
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
          <div style="max-height:min(290px, calc(100vh - 190px));overflow-y:auto;font-size:11px;line-height:1.45;margin-bottom:8px">
            <b>见过的原料 · 每格用一份</b>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:5px 0 8px">
              ${learned.materials.map((id) => {
                const m = MATERIALS_TABLE[id];
                const stock = s.materials[id] || 0;
                return `
                  <div style="padding:4px 6px;border-radius:5px;background:${m.playable ? '#fff8e4' : 'rgba(56,33,21,0.06)'};border:1px solid ${m.playable ? '#b88a52' : 'rgba(90,54,28,0.2)'}">
                    <b>${m.name}</b> ${m.playable ? `(库 ${stock})` : '<small>(备表)</small>'}<br>
                    <small>重量 ${m.weight}　锋利度 ${m.sharpness}<br>韧性 ${m.toughness}　料值 ${m.unitCost} 金</small>
                  </div>
                `;
              }).join('')}
            </div>

            ${learned.alloys.length ? '<b>合金配方</b>' : ''}
            ${learned.alloys.map(a => `
              <div style="padding:5px 6px;border-bottom:1px dashed #ac824e">
                <b>${a.name}</b>　库存 ${s.materials[a.id] || 0}<br>${a.ratioText} · ${a.purpose}
              </div>
            `).join('')}

            <b style="display:block;margin-top:7px">最近收到的原料</b>
            ${(s.materialSources || []).slice(-6).reverse().map((src) => `
              <div style="font-size:10.5px;color:#5a371e">• ${MATERIALS_TABLE[src.matId]?.name || src.matId} ×${src.qty}（${src.detail || '入库'}）</div>
            `).join('')}
          </div>
        ` : ''}

        ${tab === 'journal' ? `
          <div style="max-height:min(290px, calc(100vh - 190px));overflow-y:auto;font-size:11.5px;line-height:1.5;margin-bottom:8px">
            ${slipJournal(s, clSummary)}
            <!-- F30 & R12/R19: Spoiler-Free Pinned Next Goal (uses player's real saved sketches, real friends met & known routes!) -->
            <div style="padding:7px 9px;border-radius:7px;background:#f5e4be;border:1.5px solid #966435;margin-bottom:8px" id="nb-pinned-goal">
              <b>📌 出门前钉一件下次想做的事（无倒计时 · 无离线惩罚）</b><br>
              ${s.social.pinnedGoal
                ? `<div style="margin:4px 0;color:#2e180c">当前已钉： <b>${s.social.pinnedGoal.title}</b> — ${s.social.pinnedGoal.detail}</div>
                   <button type="button" class="btn btn-wood btn-sm" id="nb-clear-pin" style="min-height:26px;font-size:10.5px">取下书签（自由闲逛）</button>`
                : `<div style="color:#694524;margin:3px 0" id="nb-pin-empty">当前未钉目标，可以随时自由闲逛；也可钉一张自存配料草图、熟人约定或已知路线：</div>`}
              <div class="row" style="gap:4px;margin-top:5px">
                <button type="button" class="btn btn-teal btn-sm grow" data-pin-preset="sketch" style="min-height:26px;font-size:10.5px">${(s.forge.savedPresets || []).length > 0 ? `钉草图：${s.forge.savedPresets[s.forge.savedPresets.length - 1].name}` : '钉草图（先在铁砧存方案）'}</button>
                <button type="button" class="btn btn-wood btn-sm grow" data-pin-preset="friend" style="min-height:26px;font-size:10.5px">${s.village.visited || s.westCart.cleared ? '钉约定：访米拉/罗兰' : '钉约定：回店见莉雅/布兰'}</button>
                <button type="button" class="btn btn-wood btn-sm grow" data-pin-preset="route" style="min-height:26px;font-size:10.5px">${(s.map.heard || []).includes('mineCamp') || (s.map.visited || []).includes('mineCamp') ? '钉路线：东桥矿营' : '钉路线：北门西桥/溪村'}</button>
              </div>
            </div>

            <!-- C12 & L09–L11: Encountered Chapter 1, Capital Street Clues & Verified Patrol Sword Revisit (strictly zero opening spoilers!) -->
            ${(() => {
              const c1 = s.chapter1 || {};
              const rack = clSummary.rooms.byKey['lamp-backroom/rack'];
              const first = clSummary.patrolSword;
              const fu = clSummary.followUp;
              const lines = [];
              if (c1.grevenAsked) {
                lines.push(`• 金狮门前：格雷文把七号铺写在候补簿边（回应：${c1.grevenResponse === 'firm_self' ? '我打的刀，我担' : '凭实绩再来'}）。`);
              }
              if (c1.noraDrawnMap) {
                lines.push('• 诺拉路引：退单背面画了一盏小灯与两条东侧巷子，指向街灯小巷面包房后屋。');
              }
              if (c1.maeveMet) {
                lines.push(`• 梅芙（面包房后屋）：用磨亮的旧轴销压住纸角（${c1.maeveDecision === 'guided_small_guild' ? '替我担了一把巡防剑' : c1.maeveDecision === 'deferred' ? '已暂缓试单' : '已到访'}）。`);
              }
              if (rack.state === 'delivered') {
                lines.push(`• 街灯铁徽已挂：铁炉互助会首单已履约（可追溯收据 ${rack.receiptNo}）。`);
              }

              const showPatrolCard = Boolean(first.verified && (clSummary.eileenSeenMatches || clSummary.rackCheckedMatches));
              const depLine = fu.depositOrder.status === 'settled'
                ? `后续订金续单已结清：${fu.depositOrder.delivery.itemName}（收据 ${fu.depositOrder.delivery.receiptNo} · 物品 ${fu.depositOrder.delivery.itemId}）`
                : fu.depositOrder.status === 'held'
                  ? `后续订金续单进行中（在手订金流水 ${fu.depositOrder.depositLedgerId}，未交剑）`
                  : fu.depositOrder.status === 'refunded'
                    ? `后续订金续单已退还取消（退款流水 ${fu.depositOrder.refundLedgerId}）`
                    : '';
              const coopLine = fu.bigGuildCoop.status === 'settled'
                ? `大公会合作试单已结清（收据 ${fu.bigGuildCoop.delivery.receiptNo}）`
                : fu.bigGuildCoop.status === 'accepted'
                  ? '大公会合作试单已接受（待交剑）'
                  : fu.bigGuildCoop.status === 'declined'
                    ? '大公会合作试单已暂辞（可随时重谈）'
                    : fu.bigGuildCoop.status === 'invited'
                      ? '已获大公会合作引荐（可接可推辞）'
                      : '';

              let html = '';
              if (lines.length > 0) {
                html += `
                  <div id="nb-chapter1-notes" style="padding:6px 8px;border-radius:6px;background:#fff4d8;border:1px solid #c28836;margin-bottom:7px;font-size:11px;color:#4e2c12">
                    <b>🕯️ 王都街区亲历见闻</b><br>
                    ${lines.join('<br>')}
                  </div>
                `;
              }
              if (showPatrolCard) {
                html += `
                  <div id="nb-patrol-revisit" style="padding:7px 9px;border-radius:7px;background:#eaf4ee;border:1.5px solid #166a62;margin-bottom:7px;font-size:11px;color:#114a44;line-height:1.5">
                    <b>🗡️ 巡防剑回访与核对（仅亲眼见到后记录）</b><br>
                    • 作品：<b>${first.itemName}</b>（炉印：${first.makerMark || '—'}）<br>
                    • 签收：<b>${first.buyerName}</b>（<code>${first.buyerId}</code>） ｜ 执用：<b>${first.wielderName}</b>（<code>${first.wielderId}</code>）<br>
                    • 凭据：收据 <code>${first.receiptNo}</code> ｜ 物品 <code>${first.itemId}</code> ｜ 流水 <code>${first.ledgerId}</code><br>
                    • 印证：<b>${clSummary.crossVerified
                      ? '✅ 巡哨艾琳佩剑与面包房后屋挂签已双向印证'
                      : clSummary.eileenSeenMatches
                        ? '已面见佩剑巡哨艾琳，可步行回面包房后屋核对桌边挂签'
                        : '已核对面包房后屋挂签，可步行去晨曦广场偶遇佩剑巡哨艾琳'}</b>
                    ${depLine ? `<br>• 续单：${depLine}` : ''}
                    ${coopLine ? `<br>• 合作：${coopLine}` : ''}
                    <div class="row" style="gap:4px;margin-top:5px">
                      ${!clSummary.rackCheckedMatches ? `<button type="button" class="btn btn-teal btn-sm grow" id="nb-guide-backroom" style="min-height:26px;font-size:10.5px">🧭 设方向去后屋核对挂签</button>` : ''}
                      ${!clSummary.eileenSeenMatches ? `<button type="button" class="btn btn-teal btn-sm grow" id="nb-guide-eileen" style="min-height:26px;font-size:10.5px">🧭 设方向去广场找艾琳</button>` : ''}
                      ${s.map.targetLandmark ? `<button type="button" class="btn btn-wood btn-sm" id="nb-clear-guide" style="min-height:26px;font-size:10.5px">关闭指引</button>` : ''}
                    </div>
                  </div>
                `;
              }
              return html;
            })()}

            <!-- F25: Personal NPC Memories (ZERO numeric affection scores!) -->
            <div style="margin-bottom:7px" id="nb-memories">
              <b>🤝 人物个人经历（只记实事，不设好感数字）</b>
              ${(s.notebook.memories || []).length === 0
                ? `<div style="color:#6d4a2b">随着打剑、通车、返修与探矿，相识的熟客会留下各自的真实经历。</div>`
                : s.notebook.memories.map((m) => `<div style="padding:4px 6px;border-radius:5px;background:#fff8e4;margin-top:3px"><b>${m.who}</b>：${m.text}</div>`).join('')}
            </div>

            <!-- F25: Traceable Organization Contributions -->
            <div id="nb-contributions">
              <b>🏛️ 组织可查贡献（角色评级与公会成长分开记录）</b>
              <div style="font-size:11px;color:#5a371e">掌柜原型评级：<b>${s.guild.rank} 级</b> ｜ ${s.social.smallGuild.name}成长阶段：<b>Tier ${s.social.smallGuild.growthTier}</b>${s.social.smallGuild.bigGuildCoopDone ? '（大公会合作试单已完成）' : s.social.smallGuild.bigGuildInvited ? '（已获大公会合作邀请）' : s.social.smallGuild.depositUnlocked ? '（已开通订金预付续单）' : '（待履约首批巡防单）'}</div>
              ${(s.notebook.contributions || []).map((c) => `<div style="padding:3px 6px;border-bottom:1px dashed rgba(90,54,28,0.2)">• <b>${c.org}</b>：${c.text}</div>`).join('')}
            </div>
          </div>
        ` : ''}

        <button type="button" class="btn btn-gold" style="width:100%" id="nb-done">合上手记（留在原处）</button>
      </section>
    `;

    layerEl.querySelectorAll('[data-bookmark]').forEach(button => {
      button.addEventListener('click', () => {
        const recipe = knownRecipes.find(r => r.id === button.dataset.bookmark);
        if (!recipe || !canUsePlans) return;
        sfx.select();
        mutateWorld(st => { st.notebook.pinnedRecipeId = recipe.pinned ? null : recipe.id; });
        render();
        const current = layerEl.querySelector('[data-bookmark="' + recipe.id + '"]');
        current?.scrollIntoView({block:'nearest'});
      });
    });
    if (tab==='neighbors') {
      layerEl.querySelector('#nb-done').remove();
      layerEl.querySelector('#nb-close').setAttribute('aria-label','合上手记');
      mountNeighbors(layerEl.querySelector('#shop-notes'));
    }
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
        const stNow = getWorldState();
        const saved = stNow.forge.savedPresets || [];
        const latestSketch = saved.length > 0 ? saved[saved.length - 1] : null;
        const knowMine = (stNow.map.heard || []).includes('mineCamp') || (stNow.map.visited || []).includes('mineCamp');
        const metOut = stNow.village.visited || stNow.westCart.cleared;
        const presets = {
          sketch: latestSketch
            ? { kind: '草图', title: `炉前草图：${latestSketch.name}`, detail: `继续试验已存十格配料与手法方案`, presetName: latestSketch.name, targetLandmark: null }
            : { kind: '草图', title: '自拟下一炉配料草图', detail: '回铁砧十格试配并点「存方案」，手记会自动记下你的配方', targetLandmark: null },
          friend: metOut
            ? { kind: '朋友约定', title: '拜访风车溪村米拉与河湾罗兰', detail: '聊聊通车与磨坊近况，顺路看看有没有新原料', targetLandmark: { id: 'windmill', name: '风车溪村', x: 1520, y: 2660 } }
            : { kind: '朋友约定', title: '去铺内见布兰与莉雅', detail: '看看布兰的重剑单，或听听莉雅对西桥佩剑的要求', targetLandmark: null },
          route: knowMine
            ? { kind: '探索路线', title: '过东木桥前往萤火矿营', detail: '按已知路线采矿带回铁匠铺试炉', targetLandmark: { id: 'mineCamp', name: '萤火矿营', x: 1690, y: 1960 } }
            : { kind: '探索路线', title: '出北门沿草甸岔路探路', detail: '向西看受困粮车，或向东探访风车溪村', targetLandmark: { id: 'westBridge', name: '西石桥', x: 550, y: 2315 } },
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

    layerEl.querySelector('#nb-guide-backroom')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        if (!st.map.heard.includes('lanternAlley')) st.map.heard.push('lanternAlley');
        st.map.targetLandmark = { id: 'lanternAlley', name: '面包房后屋 · 核对挂签', x: 1560, y: 3475 };
      });
      onToast?.('已设指南方向去面包房后屋（不传送，推摇杆自由走过去）');
      render();
    });

    layerEl.querySelector('#nb-guide-eileen')?.addEventListener('click', () => {
      sfx.select();
      mutateWorld((st) => {
        st.map.targetLandmark = { ...EILEEN_STOP };
      });
      onToast?.('已设指南方向去晨曦广场找巡哨艾琳（不传送，推摇杆自由走过去）');
      render();
    });

    layerEl.querySelector('#nb-clear-guide')?.addEventListener('click', () => {
      sfx.tap();
      mutateWorld((st) => { st.map.targetLandmark = null; });
      onToast?.('已关闭方向指引，可自由闲逛');
      render();
    });
  }

  render();
}
