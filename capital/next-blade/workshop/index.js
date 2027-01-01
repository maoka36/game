import { openBench } from '../../forge/bench.js';
import { snd } from '../../forge/sound.js';
import { getWorldState as world, getWorldPersistenceStatus } from '../../../docs/collab/gemini/world/src/state.js';
import { MATERIALS_TABLE as metals, TEN_SLOT_SAMPLES, WEAPON_NAME_PREFIXES, WEAPON_NAME_SUFFIXES, CHARACTER_COMFORT, GRIP_LABELS, expandRecipeToSlots } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { checkHiddenPatternDiscovery, computeBilletMetrics, evaluateCraftOrder, smeltAlloyPure } from '../../../docs/collab/gemini/world/src/forge-rules.js';
import { orderQuote } from '../../../docs/collab/gemini/world/src/forge-quote.js';
import { mixAdvice, deliveredFeel } from '../../forge/weight.js';
import { MAX_LOSS, weightOf } from '../../../docs/collab/gemini/world/src/craft-rules.js';
import { previewSwings, quietTrial } from './trial.js';
import { computeWielderCombatProfile, simulateSparringTrial } from '../../../docs/collab/gemini/world/src/forge-combat.js';
import { GRADE_META, HANDLE_LABELS } from '../../../docs/collab/gemini/data/preview.js';
import {
  alloys, countsText, label, rack, research, plan, recommend, measure, diagram, pending, start, persist, finish,
  smelt, consign, quote, equip, name, emergency, ironScraps, salvage, shortage, useStock,
} from './model.js';
import { canRefit, canService, fit, fittings, library, mend, recipeOf, sameRecipe, saveRecipe } from './library.js';
import { matchPattern,patterns } from './research.js';
import { alternatives, comparisonPage, feel, trialTarget } from './compare.js';
import { lastTap, finishTip, orderTip } from './temper.js';
import { workshopPages } from './pages.js';
import { displayBlade, displayScrap } from './art.js';
import css from './workshop.css?inline';

const esc = x => String(x ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const chip = (action, title, state = '', attrs = '') =>
  `<button type="button" data-ws="${action}" class="${state}" ${attrs}>${title}</button>`;
const toggle = (action, title, active) => chip(action, title, active ? 'on' : '', 'aria-pressed="' + active + '"');
const tray = body => `<div class="ws-row">${body}</div>`;
const paper = body => `<div class="ws-slip">${body}</div>`;
const {personal,sketch,setting}=workshopPages({chip,tray,paper,esc,toggle});
const swatch = id => `<i aria-hidden="true" style="--ingot:${metals[id].color}"></i>`;
const stats = pairs => `<div class="ws-stats">${pairs.map(([k,v]) => `<span>${k}<b>${v}</b></span>`).join('')}</div>`;
const baseStats = (m,weightLabel='重量') => stats([[weightLabel,m.weight],['锋利度',m.sharpness],['韧性',m.toughness],['钢当量',m.steelEquiv]]);
const requirements = order => {
  const steel = order.requirePureMaterial ? '纯金十份' : (order.acceptAlloySteelEquiv ? '钢当量' : '纯精钢') + '≥' + order.minSteel;
  const weight = order.minWeight ? order.minWeight + '–' + order.maxWeight : '≤' + order.maxWeight;
  return [GRIP_LABELS[order.grip], '重' + weight, steel].filter(Boolean).join(' · ');
};
const problems = {
  needOneHand:'要单手剑，点“单手剑”', needTwoHand:'要双手重剑，点“双手重剑”', tooHeavy:'太重，试着换入轻铁或秘银',
  tooLight:'偏轻，换入精钢增加分量', needSteel:'钢料不够，添一份精钢试试', needPureGold:'仪剑只收十份黄金',
};
const materialHint = m => m.isPureGold ? '纯金软而重，适合典礼，不耐碰撞。'
  : m.isPureMithril ? '秘银易脆，配一点精钢能撑住剑脊。'
    : m.compositeBonus ? '铁芯铜套易换，韧性多 2，修理费少四分之一。'
      : m.counts.featherSteel ? '羽钢让剑轻快，每三份抵两份精钢。'
        : m.counts.mithril ? '秘银减重。让轻铁填芯，韧性更好。'
          : m.counts.goldGleamSteel ? '金辉钢有金色纹路，留着精钢的韧劲。'
            : m.counts.redCopperSteel ? '赤铜钢兼顾韧性与刃口。'
              : '轻铁每份重 '+metals.iron.weight+'，精钢重 '+metals.steel.weight+'。点格子退料。';
const missingText = missing => '缺' + missing.map(m => m.name + '×' + m.lack).join('、');
const scrapNames = {shoe:'马蹄铁',link:'断链',bolts:'旧螺栓',gear:'磨损齿轮',plank:'木板',oak:'断木柄',brick:'碎砖',rope:'麻绳'};
const tabs = { mix:'配料', book:'剑谱', alloy:'合金', rack:'剑架' };
const steps = { smelt:'熔炼', hammer:'锻打', grind:'开刃', fit:'落柄' };
const errorText = r => r.reason==='title_taken' ? '这个名字已给别的方子了。请换个名字。' : r.reason === 'external_change' || getWorldPersistenceStatus().reason === 'external_change'
  ? '另一页改过手记。请重新读档。' : r.reason === 'insufficient_materials'
    ? '料不够了，先补齐再开炉。' : '没能记下。检查存储空间，再试一次。';

export function openWorkshop({ order = null, onClose = () => {} } = {}) {
  if (document.getElementById('ws-shop')) return;
  const host = document.createElement('div');
  host.id = 'ws-shop';
  host.className = 'nb-workbench';
  host.setAttribute('role','dialog');
  host.setAttribute('aria-label','七号铺铁砧');
  host.setAttribute('aria-modal','true');
  const pane = document.createElement('div');
  pane.className = 'ws-page';
  host.append(Object.assign(document.createElement('style'), { textContent:css }), pane);
  document.getElementById('world-app').append(host);
  let draft = pending(world()), mix = draft?.mix || recommend(order);
  const lastFocus = document.activeElement;
  let tab = 'mix', sub = '', notice = '', selected = '', focusMetal = '';
  let pile = [], picks = [], leaf=0;
  let study=-1, hint=false, savedPage=0, settingId='', reference=0, duration=12;
  const pageSize=3;
  let bench = null, firstDiscovery = false, prefix = 0, suffix = 0;
  const current = () => { const list = rack(world()); return list.find(i => i.itemId === selected) || list[0]; };
  const matching = () => order && rack(world()).find(i => i.owner === 'warehouse' && evaluateCraftOrder(order, i).eligible);
  const plans = () => {
    const w = world(), { stage, pattern } = research(w);
    const priority = r => r.id === order?.recommendedRecipeId ? 2 : r.hiddenHintOnly ? 1 : 0;
    return TEN_SLOT_SAMPLES.filter(r => r.hiddenHintOnly ? !!pattern :
      w.notebook.known.includes(r.id) || r.id === order?.recommendedRecipeId || r.stage <= stage)
      .sort((a,b) => priority(b)-priority(a));
  };
  function close() {
    if (!host.isConnected || bench) return;
    window.removeEventListener('keydown', key, true);
    host.remove();
    lastFocus?.focus?.({preventScroll:true});
    onClose();
  }
  function key(e) {
    if (e.key === 'Tab') {
      const buttons = [...host.querySelectorAll('button:not(:disabled)')].filter(b => b.offsetParent);
      if (!buttons.length) { e.preventDefault(); return; }
      const index = buttons.indexOf(document.activeElement);
      if (index < 0 || (e.shiftKey ? index === 0 : index === buttons.length-1)) {
        e.preventDefault();
        buttons[e.shiftKey ? buttons.length-1 : 0].focus();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (bench) {
        const button = host.querySelector('#fb-back') || host.querySelector('.fb-exit');
        button?.click();
      } else if (sub) { sub = ''; render(); }
      else close();
    } else if (['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','e','E'].includes(e.key)) {
      e.stopPropagation();
    }
  }
  window.addEventListener('keydown', key, true);
  host.addEventListener('pointerdown', e => e.stopPropagation());

  function run(d) {
    const beforeStage = research(world()).stage;
    draft = d;
    pane.hidden = true;
    const save = () => {
      const result = persist(d);
      if (!result.ok) notice = errorText(result);
      return result.ok;
    };
    function back() {
      bench?.close();
      bench = null;
      pane.hidden = false;
      render();
    }
    bench = openBench({
      parent:host, craft:d.craft, metrics:computeBilletMetrics(d.mix.slots), order, save,
      workshopTips:{lastTap,finishTip},
      patternForFit:(craft,m,t)=>t.formed && matchPattern(craft,m,t.finalWeight),
      commit() {
        const result = finish(d);
        if (result.ok) firstDiscovery = result.discovered?.name;
        return result;
      },
      done(item) {
        draft = null;
        mix = recommend(order);
        tab = 'rack';
        selected = item.itemId;
        const stage = research(world()).stage;
        notice = firstDiscovery ? '发现「'+firstDiscovery+'」！配料和做法已记入剑谱。' :
          stage > beforeStage ? (stage===2?'剑谱添了新页。试试留脊和内折护手。':'轻剑篇已补齐，剑谱里藏着一张残图。') :
          order && evaluateCraftOrder(order,item).eligible ? '剑已上架。回柜台找客人交剑。' : '剑已上架。';
        back();
      },
      exit:{
        keep() { save(); back(); },
        drop() {
          const r = persist(d, true);
          if (r.ok) { draft = null; notice = '料已留在库里。'; }
          else notice = errorText(r);
          back();
        },
      },
    });
  }
  function sortView(w) {
    const tiles = pile.map(id => toggle('pick:'+id,`<canvas width="28" height="22" data-scrap="${id}"></canvas>${scrapNames[id]}`,picks.includes(id)));
    return {
      left:paper('<b>老铁匠的旧料箱</b>“我这腰弯不下去喽。帮我挑出铁件吧，炉边还有些轻铁，给你凑一炉。”')+
        '<p>挑出四样能回炉的铁件。木料、砖块和绳子留在箱里。点错了，碰一下放回去。</p>',
      right:'<div class="ws-scraps">'+tiles.join('')+'</div>',
      foot:tray(chip('back','放回箱里')+chip('handover','交给老师傅','gold',picks.length===4?'':'disabled')),
      tip:`挑出 ${picks.length}/4 样 · 换轻铁 ×${emergency(w)}`,
    };
  }
  function mixView(w, researchStage) {
    if (sub==='sort') return sortView(w);
    const { metrics:m, missing, full, ready, verdict } = measure(mix, w.materials, order);
    const money = orderQuote(order, verdict, m.materialCost, w.social.smallGuild.depositActive);
    const next = matching(), isOne = mix.profileId === 'light';
    const shortageJob = emergency(w);
    const help = shortageJob ? chip('salvage','分拣旧料','', 'id="ws-salvage"') : '';
    const ticket = order
      ? paper(`<b>${esc(order.buyerName.split('·').at(-1))} · ${requirements(order)}</b>
          <span>${order.baseGold} 金，${HANDLE_LABELS[order.preferredHandle]}再加 ${order.tipGold} 金${next ? ' · 架上有合格剑' : ''}</span>`)
      : paper('<b>七号铺 · 自选新造</b><span>成剑可自用或寄售。落铆钉才扣料。</span>');
    if (draft) {
      return {
        left:ticket + paper(`<b>留在砧上的剑坯 · ${steps[draft.craft.stage]}</b>${countsText(m.counts)}`) + baseStats({...m,weight:weightOf(draft.craft)},'现重'),
        right:`<p>坯重 ${m.weight}，已损耗 ${draft.craft.loss}。从${steps[draft.craft.stage]}接着打。想换料，先放弃这炉，库存不会少。</p>`,
        foot:tray(help + chip('abandon','放弃这炉') + chip('start','接着打','gold','id="ws-start"'+(ready?'':' disabled'))),
        tip:missing.length ? missingText(missing) : '料还在库里。成剑后才扣。',
      };
    }
    const slots = Array.from({length:10}, (_,i) => {
      const id = mix.slots[i];
      return chip('remove:'+i, id ? swatch(id) : '+', 'ws-slot', id ? 'aria-label="退回'+metals[id].name+'"' : 'disabled');
    }).join('');
    const stock = researchStage.metals.map(id => {
      const n = w.materials[id] || 0, have = m.counts[id] || 0;
      return chip('metal:'+id, swatch(id)+metals[id].name+`<span>${n<have?"缺"+(have-n):n-have}</span>`, id===focusMetal ? 'on' : '', `aria-label="${metals[id].name} 可用${Math.max(0,n-have)}"`);
    }).join('');
    const txt = !full ? '点金属添料，还差 ' + (10-m.slotCount) + ' 份。' : missing.length ? missingText(missing) :
      mixAdvice(m,order,verdict) || (verdict && !verdict.eligible ? problems[verdict.reason] || '与订单不符，可以另作他用。' :
        verdict ? money.depositText || '预计 ' + money.total + ' 金，' + money.comparison + '。' :
          '铆好柄头才扣料。出炉后最多减重 '+MAX_LOSS+'。');
    const feature = researchStage.stage > 1 || mix.ridge || mix.guard === 'inward';
    const info = focusMetal && metals[focusMetal];
    const note = info ? info.name+' ×1　重 '+info.weight+'　锋利度 '+info.sharpness+'　韧性 '+info.toughness :
      mix.ridge && diagram(mix,m).every(([ok])=>ok)
        ? '和图上的尺寸一样，打出来看看！' : (verdict?.eligible && orderTip(order,m)) || materialHint(m);
    // Until the discovery, show only what the smith can infer from the metals.
    const pattern = researchStage.pattern && full && checkHiddenPatternDiscovery({
      metrics:m, technique:{formed:true,finalWeight:m.weight}, keepRidge:mix.ridge, guardFold:mix.guard,
    });
    const family=full && matchPattern(mix,m);
    const known=family && researchStage && w.forge.discoveredPatterns.some(d=>d.patternId===family.patternId);
    const track=study>=0 && feature;
    const toggleRows = '<div class="ws-fittings">' +
      tray(toggle('one','单手剑',isOne)+toggle('two','双手重剑',!isOne)) +
      tray(toggle('wood','木柄',mix.handle==='wood')+toggle('leather','皮缠柄',mix.handle==='leather')) + '</div>'
      + (feature ? tray(toggle('ridge',mix.ridge?'剑脊留厚':'普通剑脊',mix.ridge)+toggle('guard',mix.guard==='inward'?'护手内折':'平直护手',mix.guard==='inward')) : '');
    return {
      left:ticket + `<div class="ws-display"><canvas width="284" height="88" aria-label="剑型预览"></canvas></div>` + baseStats(m,'坯重') + toggleRows,
      right:`<div class="ws-line"><b>炉料 ${m.slotCount}/10</b><span>料值 ${m.materialCost} 金</span></div>
        <div class="ws-slots">${slots}</div>
        <div class="ws-stock">${stock}</div>
        <p>${known?family.name+' · '+family.effect:note}</p>`
        + tray(chip('recommend',order?'按单配料':'标准钢剑')+chip('fill','填轻铁')+chip('clear','清空')),
      foot:tray((help || (missing.length && !shortage(w) ? chip('stock','按现货配') :
        track ? chip('study:'+study,'对照研制图') : feature ? chip('research',researchStage.pattern?'对照燕返':'对照残图') : chip('book','查剑谱'))) + chip('start',!ready?'配齐再开炉':verdict && !verdict.eligible?'照样开炉':'开炉新造','gold','id="ws-start"'+(ready?'':' disabled'))),
      tip:shortageJob ? '钱不够补料，找老铁匠分拣旧料。' :
        missing.length && shortage(w) ? missingText(missing)+'。回柜台进货。' : txt,
      sword:{profileId:mix.profileId,handle:mix.handle,patternId:known?family.patternId:pattern?.patternId,materialCounts:m.counts,technique:{guardFold:mix.guard,keepRidge:mix.ridge}},
    };
  }
  function bookView(w,r) {
    if (sub==='study') return sketch(w,mix,draft,study,hint);
    if (sub==='personal') return personal(w,mix,draft,savedPage);
    const all=plans(), pages=Math.ceil(all.length/pageSize);
    if (sub==='research') {
      const m=computeBilletMetrics(mix.slots);
      const lines=diagram(mix,m);
      const ready=lines.every(([yes])=>yes);
      const tip=ready
        ? (measure(mix,w.materials).ready ? '都对得上。把这把剑打出来看看！' : '图样对得上。到柜台把料补齐。')
        : m.sharpness<28 && m.weight>11 ?
        '秘银比轻铁更轻、更锋利。' : m.toughness<16 ? '脆了。用轻铁填芯，精钢撑刃。' :
        m.weight>11.5 ? '试着减重。实际收锤时还能损耗至多 2。' : '回到配料，点剑脊和护手可以换做法。';
      return {
        left:paper(r.pattern ? '<b>铁匠手记 · 燕返</b>还能试出别的配比。' :
          '<b>芬恩拼好的半张图</b>“要一把抽得快，又不会挂到马缰的剑。落款只剩半边翅膀了。”')+
          '<p>先比对剑坯。只有重量要等出炉才算准。</p>',
        right:'<div class="ws-check">'+lines.map(([ok,label,v])=>
          `<div class="${ok?'met':''}"><span>${ok?'●':'○'}　${label}</span><b>${v}</b></div>`).join('')+'</div>',
        foot:tray(chip('book','翻剑谱')+(r.pattern?chip('pattern','复原首件','',draft?'disabled':''):'')+chip('mix','回到配料','gold')),tip,
      };
    }
    if (leaf>=pages) leaf=0;
    const list = all.slice(pageSize*leaf,pageSize*(leaf+1)).map(recipe => {
      const {metrics:m,missing}=measure(plan(recipe,order),w.materials);
      const known = w.notebook.known.includes(recipe.id), focus = recipe.id === order?.recommendedRecipeId;
      const badge = focus ? '本单推荐' : known ? '已记' : '待试';
      const stock = missing.length ? missingText(missing) : '料齐';
      return chip('plan:'+recipe.id,`<b>${recipe.name} · 重 ${m.weight}　${badge}</b><span>${countsText(recipe.counts)}　${stock}</span>`, focus ? 'on' : '', draft?'disabled':'');
    });
    const secondary = r.stage < 2 ? '<p>用自己的料打一把剑，芬恩会拿来半张旧图，教你改剑脊和护手。</p>' :
      tray(chip('research',r.pattern?'燕返':'残图')+chip('study:0','研制','on')+chip('personal','我的方子'));
    return {
      left:paper(`<b>铁匠手记 · 剑谱　${leaf+1}/${pages}</b>点一张方子配好十份，暂不扣料。`)+secondary,
      right:'<div class="ws-list">'+list.join('')+'</div>',
      foot:tray((pages>1?chip('earlier','上页','',!leaf?'disabled':''):'')+chip('mix','回到铁砧','gold')+
        (pages>1?chip('later','下页','',leaf+1===pages?'disabled':''):'')),
      tip:draft?'先继续或放弃砧上的剑坯。':r.stage===2?'再打一把，或买入秘银，补齐轻剑篇。':'打开剑架，也能照着旧剑再打一把。',
    };
  }
  function alloyView(w) {
    const target = alloys.find(a=>a.id===sub);
    const above = target ? paper(`<b>${target.name} · 本批用料</b>${target.ratioText}`) +
      `<p>手头有${Object.keys(target.inputs).map(id=>metals[id].name+' ×'+w.materials[id]).join('、')}。熔好后就拆不开了。</p>` :
      paper('<b>合炉 · 按份熔炼</b>先选一种合金，再确认用料。')+
      '<p>羽钢三份抵两份精钢。金辉钢适合庆典，纯金委托只收黄金。赤铜钢保韧。</p>';
    return {
      left:above,
      right:'<div class="ws-list">'+alloys.map(a => {
        const r = smeltAlloyPure(w.materials,a.id);
        return chip('alloy:'+a.id,`<b>${swatch(a.id)}${metals[a.id].name} · 存 ${w.materials[a.id]}</b>
          <span>${a.ratioText}${r.ok ? '' : '　'+missingText(r.missing)}</span>`,target===a?'on':'',!r.ok || draft?'disabled':'');
      }).join('')+'</div>',
      foot:tray(chip('mix','回到配料')+(target?chip('smelt','炼一批'+target.name,'gold') : '')),
      tip:draft?'砧上还有剑坯。先处理这炉。':target?'确认后扣料，整批入库。':'柜台能补料。熔好的合金也能放进剑坯。',
    };
  }
  function rackView(w) {
    const list = rack(w), blade = current();
    if (!blade) return { left:paper('还没开过炉。'), right:'', tip:'先打把剑。',foot:chip('mix','回铁砧') };
    const others=alternatives(w,blade);
    const compareButton=others.length ? chip('compare',others[0].owner==='equipped:smith'?'比佩剑':'比一比') : '';
    if (sub==='compare' && others.length) return comparisonPage(blade,others,reference,duration,{chip,tray,esc});
    if (sub==='setting' && canRefit(blade)) return setting(w,blade,settingId,draft);
    const t = blade.technique || {}, free = blade.owner==='warehouse', worn = blade.owner==='equipped:smith';
    const owner = free ? '在架' : worn ? '自用' : blade.owner==='consigned:guild' ? '已寄售' : '已交付';
    const verdict = order && free ? evaluateCraftOrder(order, blade) : null;
    const money = orderQuote(order, verdict, blade.materialCost, w.social.smallGuild.depositActive);
    const desc = verdict ? (verdict.eligible ? `回柜台交给${esc(order.customer)}，${money.depositText || '报酬 ' + money.total + ' 金'}。` : '这把剑不合单，'+(problems[verdict.reason] || '可以自用或寄售')+'。')
      : free ? '收进剑架了，随时能来取。' : worn ? '放回剑架才能交单或寄售。' : deliveredFeel(blade,w.receipts) || '只留锻造记录，可照方再打。';
    const hasRecipe = blade.materialCounts && Object.values(blade.materialCounts).reduce((a,n)=>a+n,0)===10;
    const index = list.findIndex(x=>x.itemId===blade.itemId);
    const line = `<div class="ws-line">${chip('prev','上把','',list.length===1?'disabled':'')}<span>${index+1} / ${list.length} · ${owner}</span>${chip('next','下把','',list.length===1?'disabled':'')}</div>`;
    const knownType=patterns.find(p=>p.patternId===blade.patternId);
    const saved=sameRecipe(w,blade), mount=fittings.find(f=>f.id===blade.inlay);
    const look = line + `<div class="ws-display ${blade.patternId === 'swallow_return'?'ws-wing':''}"><canvas width="284" height="88" aria-label="成剑"></canvas></div>
      <h2>${esc(label(blade))} · ${GRADE_META[blade.grade]?.tier||''}</h2>
      <p>${GRIP_LABELS[blade.grip]} · ${HANDLE_LABELS[blade.handle]}　${countsText(blade.materialCounts)}</p>`+
      baseStats(blade);
    const copy = chip('copy','照方再打','',draft || !hasRecipe?'disabled':'');
    const recordButton = recipeOf(blade) ? chip('record',saved?'改方名':'记方子') : '';
    const more = sub === 'more';
    const tools = free || recordButton ? chip('more',more?'收起':'更多',more?'on':'',`aria-expanded="${more}"`) : copy;
    let right = `<p class="ws-warm">${desc}</p>` +
      tray(chip('try','试挥','ws-practice') + compareButton +
        (free || worn ? chip('equip',worn?'放回架上':'佩在腰间') : '') + tools) +
      (more && free ? tray(chip('name','刻名') + (canRefit(blade)?chip('setting','装配'):'') + chip('sale','寄售')) : '') +
      (more ? tray(recordButton + copy) : '');
    if (!more) right += (knownType?'<p>'+knownType.name+' · '+knownType.effect+'</p>':'')+
      (saved?'<p>方子 · '+esc(saved.title)+'</p>':'')+
      `<p>${esc(blade.makerMark)}　${blade.firstWielder ? '首用 · '+esc(blade.firstWielder) : '未用过'}</p>` +
      (blade.history?.length ? `<p>${blade.history.map(esc).join('。')}。</p>` : '');
    let foot = tray(chip('mix','再打一把')+chip('close', verdict?.eligible?'留作交单':'收好离开','gold'));
    let tip = (mount?mount.name+' · ':'')+'剑型贴合 '+(blade.fit??'—')+'%，耐久 '+(blade.currentDurability??t.durability??'—')+'/'+(t.durability??'—')+'。';
    if ((sub==='name' && free) || sub==='record') {
      const record=sub==='record';
      right = paper(record?'<b>给方子取个名字</b>记录十份配料、握柄、剑脊和护手。':'<b>给剑取个名字</b>选上、下各一词。')+
        [WEAPON_NAME_PREFIXES,WEAPON_NAME_SUFFIXES].map((set,j) => '<div class="ws-words">'+set.map((s,i)=>toggle((j?'suffix:':'prefix:')+i,s,i===(j?suffix:prefix))).join('')+'</div>').join('');
      foot=tray(chip('back','取消')+chip(record?'save-recipe':'save-name',record?'记入剑谱':'刻上去','gold'));
      tip = '预览 · '+WEAPON_NAME_PREFIXES[prefix]+'·'+WEAPON_NAME_SUFFIXES[suffix];
    } else if (sub==='sale' && free) {
      right = paper(`<b>公会收剑 · ${quote(blade)} 金</b>料值 ${blade.materialCost} 金。公会现在付清，收走这把剑。`) +
        (verdict?.eligible?'<p>这把剑也符合手上的委托。寄售以后就不能交给客人了。</p>':'');
      foot = tray(chip('back','再想想') + chip('sell','确认寄售','gold'));
      tip = '寄售后无法收回。';
    } else if (sub==='try') {
      const compare = ['smith','lea','bran','eileen'].map(id => {
        const a = simulateSparringTrial(id, blade), c = CHARACTER_COMFORT[id];
        const feels=feel(id,blade);
        return `<p class="ws-trial"><b>${c.name}　${c.comfortMin}–${c.comfortMax} · ${feels}</b><span>挥 ${a.hits} 次　总伤 ${a.totalDamage}　耗耐久 ${a.durabilityUsed}${a.dullHits?' · 卷刃 '+a.dullHits+' 击':''}</span></p>`;
      });
      right = paper('<b>'+trialTarget(12)+'</b>同一组暴击判定，按现有耐久出手。野外另算。')+
        `<p>工艺暴击率 ${Math.round((t.craftCritRate||0)*1000)/10}%　暴伤 ×${t.craftCritMult||1}　修理 ${canService(blade)?t.repairCost+' 金':'—'}</p>` + compare.join('');
      const {effectiveInterval} = computeWielderCombatProfile('smith',blade);
      const left = line + `<div class="ws-yard"><canvas width="284" height="184" aria-label="掌柜用${esc(label(blade))}试挥"></canvas></div>
        <p>${esc(label(blade))} · 重 ${blade.weight} · ${HANDLE_LABELS[blade.handle]}</p>`;
      const quiet = quietTrial(w);
      foot = tray(chip('back','回剑架') + compareButton + (quiet ? '' : chip('try','再挥三剑','gold')));
      tip = '掌柜 '+effectiveInterval.toFixed(2)+' 秒一剑 · 西桥狼 12 秒 · 不扣耐久';
      return { left, right, foot, tip, demo:blade, effectiveInterval };
    }
    return { left:look, right, foot, tip, sword:blade };
  }

  function render() {
    if (bench || !host.isConnected) return;
    const w = world(), r = research(w);
    const page = ({mix:mixView,book:bookView,alloy:alloyView,rack:rackView})[tab](w,r);
    const body = sub==='abandon' ? tray(chip('back','不放弃')+chip('discard','确认退料','gold')) : page.foot;
    const previous = pane.querySelector('.ws-body')?.scrollTop || 0;
    const focused = document.activeElement?.dataset.ws;
    pane.innerHTML = `<section class="ws-desk" data-tab="${tab}" data-step="${sub}">
      <header><h2>七号铺 · 铁砧</h2><span>${w.gold} 金</span>${chip('close','离开','','id="ws-close"')}</header>
      <nav>${Object.entries(tabs).map(([id,s])=>toggle(id,s,tab===id)).join('')}</nav>
      <div class="ws-body"><div>${page.left}</div><div>${page.right}</div></div>
      <footer><div role="status">${esc(notice || page.tip)}</div>${body}</footer></section>`;
    if (sub==='sort' || sub==='study') pane.querySelectorAll('[data-scrap]').forEach(displayScrap);
    if (page.demo) previewSwings(pane.querySelector('canvas'),page.demo,w,page.effectiveInterval);
    if (page.pair) pane.querySelectorAll('.ws-display canvas').forEach((canvas,i)=>displayBlade(canvas,page.pair[i]));
    if (page.sword) displayBlade(pane.querySelector('.ws-display canvas'),page.sword);
    if (tab==='mix' && !draft && !sub) pane.querySelector('.ws-body').scrollTop = previous;
    if (focused) [...pane.querySelectorAll('button')].find(b=>b.dataset.ws===focused)?.focus({preventScroll:true});
    notice = '';
  }

  function change(to, detail='') {
    tab = to; sub = detail; focusMetal = '';
    const body = pane.querySelector('.ws-body');
    if (body) body.scrollTop = 0;
  }
  pane.addEventListener('click', e => {
    const button = e.target.closest('[data-ws]');
    if (!button || button.disabled || bench) return;
    const [action,key] = button.dataset.ws.split(':');
    const w = world(), blade = current(), list = rack(w);
    const accepted = r => {
      if (r.ok) return true;
      notice = errorText(r); snd.no();
      return false;
    };
    if (!key && Object.prototype.hasOwnProperty.call(tabs,action)) { snd.page(); change(action); }
    else switch (action) {
      case 'close': close(); return;
      case 'personal': savedPage=0; change('book','personal'); snd.journal(); break;
      case 'older': case 'newer': savedPage+=action==='older'?-1:1; snd.page(); break;
      case 'study': study=Number(key); hint=false; change('book','study'); snd.page(); break;
      case 'hint': hint=!hint; break;
      case 'original': {
        const found=w.forge.discoveredPatterns.find(d=>d.patternId===patterns[key]?.patternId);
        const recipe=recipeOf(w.items[found?.firstItemId]);
        if(!draft&&recipe){mix=recipe;change('mix');}
        break;
      }
      case 'recall': {
        const recipe=library(w)[key];
        if(recipe&&!draft){mix=recipe.mix;change('mix');notice='已配好「'+recipe.title+'」，还没扣料。';}
        break;
      }
      case 'record': {
        const recipe=sameRecipe(w,blade);
        prefix=recipe ? WEAPON_NAME_PREFIXES.indexOf(recipe.prefix):0;
        suffix=recipe ? WEAPON_NAME_SUFFIXES.indexOf(recipe.suffix):0;
        change('rack','record');break;
      }
      case 'save-recipe': {
        const result=saveRecipe(blade.itemId,WEAPON_NAME_PREFIXES[prefix],WEAPON_NAME_SUFFIXES[suffix]);
        if (accepted(result)){savedPage=0;change('book','personal');notice='「'+result.title+'」已记入剑谱。';snd.stamp();}
        break;
      }
      case 'more': sub=sub==='more'?'':'more'; break;
      case 'compare': reference=0; duration=12; change('rack','compare'); snd.page(); break;
      case 'duration': duration=duration===12?90:12; snd.page(); break;
      case 'cycle': reference=(reference+1)%Math.max(1,alternatives(w,blade).length); snd.page(); break;
      case 'setting': settingId=''; change('rack','setting');break;
      case 'fitting': settingId=key;break;
      case 'inlay':
        if (settingId===key && accepted(fit(blade.itemId,key))) { settingId=''; notice='镶好啦。去木桩上试一试。'; snd.fit(); }
        break;
      case 'mend':
        if (accepted(mend(blade.itemId))) {settingId='';notice='耐久已补满。';snd.fit();}
        break;
      case 'research': study=-1; change('book','research'); snd.journal(); break;
      case 'earlier': case 'later': leaf+=action==='earlier'?-1:1; snd.page(); break;
      case 'salvage': {
        pile = Object.keys(scrapNames);
        for (let i=pile.length-1; i>0; i--) {
          const j=Math.floor(Math.random()*(i+1));
          [pile[i],pile[j]]=[pile[j],pile[i]];
        }
        picks=[]; change('mix','sort'); snd.page(); break;
      }
      case 'pick':
        if (picks.includes(key)) picks=picks.filter(id=>id!==key);
        else if (picks.length===4) { notice='手里已经拿满了，先放回一样。'; break; }
        else picks.push(key);
        snd.knock(); break;
      case 'handover': {
        const wrong = picks.find(id => !ironScraps.includes(id));
        if (wrong) { notice=scrapNames[wrong]+'不能回炉，放回去吧。'; snd.no(); break; }
        const result = salvage(picks);
        if (accepted(result)) {
          change('mix'); snd.accept();
          if (!draft) mix.slots=useStock(world().materials);
          notice='领到轻铁 ×'+result.n+(draft?'，已入库。':'。请核对现货配料。');
        }
        break;
      }
      case 'stock':
        mix.slots=useStock(w.materials); focusMetal='';
        notice='已选最便宜的十份。开炉前核对用料。';
        break;
      case 'start': {
        if (draft) { run(draft); return; }
        const r = start(mix);
        if (accepted(r)) { run(r.draft); return; }
        break;
      }
      case 'abandon': sub='abandon'; notice='这炉的手艺进度会丢失。'; break;
      case 'discard': {
        if (draft && accepted(persist(draft,true))) { draft=null; notice='炉料未扣。'; }
        sub=''; break;
      }
      case 'one': mix.profileId='light'; break;
      case 'two': mix.profileId='armorPiercer'; break;
      case 'wood': case 'leather': mix.handle=action; snd.fit(); break;
      case 'ridge': focusMetal=''; mix.ridge=!mix.ridge; notice=mix.ridge?'留脊配内折护手，利于精准出剑。':'改用普通剑脊。'; break;
      case 'guard': focusMetal=''; mix.guard=mix.guard==='standard'?'inward':'standard'; notice=mix.guard==='inward'?'内折护手不容易挂住缰绳。':'改用平直护手。'; break;
      case 'recommend': mix=recommend(order); focusMetal=''; break;
      case 'clear': mix.slots=[]; focusMetal=''; break;
      case 'fill': while (mix.slots.length<10) mix.slots.push('iron'); break;
      case 'remove': mix.slots.splice(Number(key),1); focusMetal=''; break;
      case 'metal': {
        focusMetal=key;
        if (mix.slots.length===10) notice='已满十份。点上面的格子退一份。';
        else if (w.materials[key] <= mix.slots.filter(id=>id===key).length) notice='还缺'+metals[key].name+'，先去补料。';
        else { mix.slots.push(key); snd.knock(); }
        break;
      }
      case 'plan': mix=plan(plans().find(r=>r.id===key),order); change('mix'); snd.page(); break;
      case 'pattern': case 'copy': {
        const previous = action==='copy' ? blade : w.items[research(w).pattern?.firstItemId];
        if (previous) {
          mix={ slots:expandRecipeToSlots(previous.materialCounts), profileId:previous.profileId || (previous.grip==='two'?'armorPiercer':'light'),
            handle:previous.handle || 'wood', ridge:!!previous.technique?.keepRidge, guard:previous.technique?.guardFold || 'standard' };
          change('mix');
        }
        break;
      }
      case 'alloy': change('alloy',key); snd.page(); break;
      case 'smelt': {
        const result=smelt(sub);
        if (accepted(result)) { sub=''; snd.hiss(); notice=result.alloyName+' ×'+result.produced+' 已入库。'; }
        break;
      }
      case 'next': case 'prev': {
        const at=list.findIndex(i=>i.itemId===blade.itemId);
        selected=list[(at+(action==='next'?1:-1)+list.length)%list.length].itemId;
        change('rack', sub==='try'?'try':''); break;
      }
      case 'equip':
        if (accepted(equip(blade.itemId))) { sub=''; snd.fit(); notice=world().items[blade.itemId].owner==='equipped:smith'?'已佩上剑。':'已放回剑架。'; }
        break;
      case 'sale': case 'name': case 'try': change('rack',action); break;
      case 'prefix': prefix=Number(key); break;
      case 'suffix': suffix=Number(key); break;
      case 'save-name':
        if (accepted(name(blade.itemId,WEAPON_NAME_PREFIXES[prefix],WEAPON_NAME_SUFFIXES[suffix]))) {
          snd.stamp(); sub=''; notice='名字已刻好。';
        }
        break;
      case 'back': sub=''; break;
      case 'sell': {
        const result=consign(blade.itemId);
        if (accepted(result)) { snd.coin(); sub=''; notice='公会已付 '+result.paid+' 金。'; }
        break;
      }
    }
    render();
  });
  render();
  pane.querySelector('nav button').focus({preventScroll:true});
  return { close };
}
