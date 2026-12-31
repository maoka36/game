import { MATERIALS_TABLE as metals, GRIP_LABELS } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { simulateSparringTrial } from '../../../docs/collab/gemini/world/src/forge-combat.js';
import { HANDLE_LABELS } from "../../../docs/collab/gemini/data/preview.js";
import { countsText,measure } from './model.js';
import { patterns,checkPattern } from './research.js';
import { fittings, fitted, library } from './library.js';

export function workshopPages({chip, tray, paper, esc, toggle}) {
  function personal(w,mix,draft,page) {
    const recipes=library(w), pages=Math.max(1,Math.ceil(recipes.length/3));
    const list=recipes.slice(page*3,page*3+3).map(({title,source,mix},i)=>{
      const {metrics:m,missing}=measure(mix,w.materials);
      const needed=missing.map(x=>x.name+'×'+x.lack).join(' ');
      return chip('recall:'+(page*3+i),`<b>${esc(title)} · ${GRIP_LABELS[source.grip]} · ${HANDLE_LABELS[source.handle]}</b>
        <span>${countsText(m.counts)}</span>
        <span>${mix.ridge?'留脊':'普通脊'} · ${mix.guard==='inward'?'内折':'平直'} · ${needed?'缺'+needed:'料齐'}</span>`,'',draft?'disabled':'');
    });
    return {
      left:paper(`<b>我的方子 · ${recipes.length} 张</b>照着方子配料，锻打、开刃的手艺还得靠自己。`)+
        '<p>到剑架找自己出料的成剑，选「记方子」。卖过的剑也能记，镶件另配。</p>',
      right:'<div class="ws-list">'+list.join('')+'</div>',
      foot:tray((pages>1?chip('older','上页','',page?'':'disabled'):'')+chip('rack','去剑架','gold')+
        (pages>1?chip('newer','下页','',page+1<pages?'':'disabled'):'')),
      tip:draft?'先处理砧上的剑坯。':recipes.length?'点方子放进配料盘，落铆钉时才扣料。':'第一张方子留给你最得意的剑。',
    };
  }

  function sketch(w,mix,draft,idx,hint) {
    const p=patterns[idx], {metrics:m}=measure(mix,w.materials);
    const known=w.forge.discoveredPatterns.find(d=>d.patternId===p.patternId);
    const sword=w.items[known?.firstItemId];
    const lines=checkPattern(p,mix,m);
    const check=lines.map(([ok,title,a,b])=>{
      const value=Array.isArray(a)?a.map(([id,num])=>metals[id].name+' '+(m.counts[id]||0)+'/'+num).join('　'):a+'　'+b;
      return `<div class="${ok?'met':''}"><span>${ok?'●':'○'} ${title}</span><b>${value}</b></div>`;
    }).join('');
    return {
      sword,
      left:tray(patterns.map((a,i)=>toggle('study:'+i,
        `<canvas aria-hidden="true" data-scrap="${a.patternId}" width="28" height="22"></canvas>`+
        (w.forge.discoveredPatterns.some(d=>d.patternId===a.patternId)?a.name:['车轮箍','银扣','铜套'][i]), i===idx)).join(''))+
        (sword?'<div class="ws-display"><canvas width="284" height="88" aria-label="首件成剑"></canvas></div>':'')+
        paper(`<b>${known?p.name:p.clue}</b>${hint?p.hint:p.line}`)+
        `<p>${p.effect}</p>`,
      right:'<div class="ws-check ws-study">'+check+'</div>'+
        tray(chip('hint',hint?'收起提示':'芬恩的提示')+(known&&w.items[known.firstItemId]?chip('original:'+idx,'复原首件','',draft?'disabled':''):'')),
      foot:tray(chip('book','回剑谱')+chip('mix','去配料','gold')),
      tip:lines.every(([ok])=>ok)?'配料合图，成剑重达标才能成型。':'对照当前炉料。先炼合金，缺料去柜台。',
    };
  }

  function setting(w,blade,key,draft) {
    const installed=fittings.find(f=>f.id===blade.inlay), chosen=fittings.find(f=>f.id===key);
    const t=blade.technique, used=blade.currentDurability??t.durability;
    let right=paper(`<b>${installed?'已装 · '+installed.name:'剑首与刃口 · 只能选一件'}</b>${installed?installed.effect:'挑一件试装。装好无法拆回，重量和寄售价不变。'}`);
    const preview=chosen&&!installed?fitted(blade,chosen.id):blade;
    const estimate=seconds=>simulateSparringTrial('smith',preview,{durationSec:seconds}).totalDamage;
    const allowed=chosen && !installed && !draft && preview.maxDurability>=12 && Object.entries(chosen.cost).every(([id,n])=>w.materials[id]>=n);
    if(!installed) right+='<div class="ws-list">'+fittings.map(f=>toggle('fitting:'+f.id,
      `<b>${f.name} · ${countsText(f.cost)}</b><span>${f.effect}</span>`,f===chosen)).join('')+'</div>';
    right+='<p class="ws-warm ws-estimate">西桥狼 · 预计总伤　12 秒 '+estimate(12)+'　90 秒 '+estimate(90)+'</p>';
    if(used<t.durability) right+=chip('mend','修回满耐久 · '+t.repairCost+' 金','',w.gold<t.repairCost?'disabled':'');
    return {
      left:`<div class="ws-display ws-fitted"><canvas width="284" height="88" aria-label="装配预览"></canvas></div>`+
        `<p>${GRIP_LABELS[blade.grip]} · 重 ${blade.weight} · 锋利度 ${preview.sharpness}</p>
         <p>耐久 ${preview.currentDurability??preview.technique.durability} / ${preview.technique.durability}　修理费 ${preview.technique.repairCost} 金</p>`,
      right, sword:preview,
      foot:tray(chip('back','回剑架')+(chosen&&!installed?chip('inlay:'+chosen.id,'装上'+chosen.name,'gold',allowed?'':'disabled'):'')),
      tip:installed?'按原剑用料补修，保留镶件。':draft?'砧上还有一炉，暂时不能取料。':chosen&&!allowed?
        preview.maxDurability<12?'刃口太薄，不宜再镶。':'材料不足，请先到柜台补料。':'先选配件看效果，确认安装后扣料。',
    };
  }
  return {personal,sketch,setting};
}
