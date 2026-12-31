import { BRIDGE, simulateSparringTrial } from '../../../docs/collab/gemini/world/src/forge-combat.js';
import { CHARACTER_COMFORT } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { label, rack } from './model.js';
import { canService, fittings } from './library.js';

export const trialTarget = sec=>'西桥狼 · 护甲 '+BRIDGE.armor+' · 试算 '+sec+' 秒';
export function feel(id,blade) {
  const c=CHARACTER_COMFORT[id];
  return blade.weight<c.comfortMin?'偏轻':blade.weight>c.comfortMax?'偏重':'趁手';
}

// The equipped sword can predate the forge (e.g. the original shop's old blade).
// The secondary column only cycles through tangible, still available swords.
export function alternatives(w,blade) {
  const own=rack(w).filter(it=>it.owner==='warehouse' && it.itemId!==blade.itemId);
  const eq=w.items[w.smith.equippedWeaponId];
  if(eq?.owner==='equipped:smith' && eq.formed!==false && eq.itemId!==blade.itemId) own.unshift(eq);
  return own;
}

export function comparisonPage(blade,others,index,durationSec,{chip,tray,esc}) {
  const other=others[index] || others[0];
  const a=simulateSparringTrial('smith',blade,{durationSec}), b=simulateSparringTrial('smith',other,{durationSec});
  const row=(key,value)=>`<div><span>${key}</span><b>${value}</b></div>`;
  const card=(item,result)=>{
    const equipped=item.owner==='equipped:smith';
    const owner=equipped?'佩剑':item.owner==='warehouse'?'架上':'旧作';
    const mount=fittings.find(f=>f.id===item.inlay);
    const service=canService(item);
    const name=esc(label(item));
    const warning=result.dullHits?' · 卷刃 '+result.dullHits+' 击':'';
    const wear=result.initialDurability+' → '+result.remainingDurability;
    const available=Math.ceil(Math.round(100*result.initialDurability)/Math.round(100*result.drainPerHit));
    const percent=n=>+(100*n/Math.max(1,result.maxDurability)).toFixed(2);
    return `<div class="ws-compare">
      <div class="ws-compare-head"><b>${owner} · ${name}</b><span>${mount?.name || ''}</span></div>
      <div class="ws-display"><canvas width="284" height="88" aria-label="${name}"></canvas></div>
      ${row('重量',item.weight+' · '+feel('smith',item))}
      ${row('锋利度',result.sharpness)}
      ${row('总伤害',result.totalDamage+' · '+result.hits+' 击'+warning)}
      ${row('耐久变化',wear)}
      <div class="ws-wear" aria-hidden="true" style="--spent:${percent(result.initialDurability)}%;--left:${percent(result.remainingDurability)}%"></div>
      ${row('卷刃前',available+' 击 · '+(service?'修满 '+result.repairCost+' 金':'不可送修'))}
    </div>`;
  };
  const diff=a.totalDamage-b.totalDamage;
  const change=diff===0?'伤害相同':'这把'+(diff>0?'多':'少')+Math.abs(diff)+' 伤';
  const next=durationSec===12?90:12;
  return {
    left:card(blade,a),right:card(other,b),pair:[blade,other],
    tip:'掌柜试挥 · '+trialTarget(durationSec)+' · '+change+'。'+(a.dullHits||b.dullHits?'卷刃后伤害减半。':'回城佩剑自动修满。'),
    foot:tray(chip('back','回剑架')+(others.length>1?chip('cycle','换参照'):'')+chip('duration','试 '+next+' 秒')+chip('try','试挥','gold')),
  };
}
