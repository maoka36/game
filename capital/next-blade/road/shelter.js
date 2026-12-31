import { getWorldState as world } from '../../../docs/collab/gemini/world/src/state.js';
import { getBagMatCount, MATERIAL_NAMES } from '../../../docs/collab/gemini/world/src/inventory.js';
import { snd } from '../../forge/sound.js';
import { library } from '../workshop/library.js';
import { choose } from '../neighbors/card.js';
import { notice, failed } from './desk.js';
import { fires } from './climate.js';
import { places, byFire, costLine, canSew, drink, owns, used, visitFire, makeArmor } from './camps.js';
import { firelight } from './firelight.js';

export function shelters(show,calm){
  const art=(id,kit=false)=>firelight(id,calm||world().settings.skipAnim||world().settings.reduceFlash,kit);
  async function settle(id){
    if(byFire(world())?.id!==id)return;
    const {name}=byFire(world()), p=places[id];
    const first=!world().road?.fires?.[id]?.seen;
    if(first && !visitFire(id,'see').ok)return failed();
    const s=world(), l=show.engine.sim.leader;
    const tired=used(s,id), armor=canSew(s);
    const rows=tired?[]:[
      ...(!s.road.flask?[['soup','灌一壶热汤 · 路上用','离开营地后，受伤时可恢复 360 点体力。']]:[]),
      ['hone','修整佩剑 · 耐久 +8','用随身废铁 1 份，带了 '+getBagMatCount(s,'scrap')+' 份。断刃不能修。']
    ];
    if(armor)rows.push(['cut',p.title,owns(s,id)?'已穿戴。':'记下了做法，回七号铺的铁砧边制甲。']);
    const action=await choose({title:name+'的火堆',note:p.line+'\n'+(tired?'余烬还热。等下次沿路见闻更新再来吧。':s.road.flask?'壶里有汤。余火还够修一次剑。':'这堆火够煮一壶汤，或修一次剑。'),
      rows,seal:'火',illustration:art(id),leave:'继续赶路'});
    if(!action)return;
    if(action==='cut')return pattern(id,false);
    const result=visitFire(id,action,l.maxHp);
    if(!result.ok)return result.message?notice(name,result.message):failed();
    if(action==='soup'){snd.fit();}else{show.engine.syncEquippedStats();snd.hone();}
    await notice(name,result.message,'继续赶路','火');
  }
  async function pattern(id,atAnvil){
    const s=world(), p=places[id];
    const have=owns(s,id);
    const go=await choose({title:p.title+' · 防御 +'+p.def,seal:'甲',illustration:art(id,true),
      note:p.make+'\n'+(have?'已穿戴，行囊里可以查看。':costLine(p.cost)+(atAnvil?'。':'。到七号铺的铁砧旁点「制甲」。')),
      rows:have||!atAnvil?[]:[['craft','照图打造并穿上','现有 '+Object.keys(p.cost).map(m=>MATERIAL_NAMES[m]+' ×'+s.materials[m]).join('、')]],
      leave:'收起图样'});
    if(!go)return;
    const result=makeArmor(id);
    if(!result.ok)return result.message?notice(p.title,result.message):failed();
    show.engine.syncEquippedStats();
    snd.rivet();
    await choose({title:'穿上了'+p.title,note:'防御 +'+p.def+'。护具内侧敲上了你的炉印，行囊里可以查看。',rows:[],seal:'甲',illustration:art(id,true),leave:'收工'});
  }
  async function book(atAnvil){
    const s=world(), armor=canSew(s);
    const id=await choose({title:armor?'火边的防具图样':'原野上的四堆火',seal:'火',
      note:armor?'艾琳教过你怎样给关节留缝。试试把路上学的招也用进去。':'走近火堆点「烤火」。沿路见闻更新后，火上又能煮汤或修剑了。',
      rows:fires.filter(f=>!atAnvil||s.road?.fires?.[f.id]?.seen).map(({id,name})=>{
        const seen=s.road?.fires?.[id]?.seen;
        return [id, name+(seen&&armor?' · '+places[id].title:''),!seen?places[id].where:owns(s,id)?'已穿戴':armor?costLine(places[id].cost):used(s,id)?'已歇过脚':'可以歇脚'];
      }),leave:'合上'});
    if(!id)return;
    const p=places[id], seen=s.road?.fires?.[id]?.seen;
    if(seen&&armor)return pattern(id,atAnvil);
    return choose({title:p.where,seal:'火',note:seen?p.line:'往'+p.where+'走，在火光里能找到歇脚的地方。',illustration:art(id),rows:[],leave:'记住了'});
  }
  async function sip(){
    const leader=show.engine.sim.leader;
    const result=drink(leader.hp,leader.maxHp);
    if(!result.ok)return result.message?notice('壶里还有汤',result.message):failed();
    leader.hp=world().smith.hp;
    snd.fit();
    show.engine.onToast?.('喝下热汤 · 体力 +'+result.heal,1800);
  }
  return {settle,book,sip};
}

export async function smithNotes(s) {
  const found=s.forge.discoveredPatterns, saved=library(s);
  const rows=[
    ...found.map((p,i)=>['pattern'+i,p.name+' · 初铸',p.firstWielder?'第一位用剑人 · '+p.firstWielder:'尚无人用过']),
    ...saved.map((p,i)=>['recipe'+i,p.title+' · 私方',costLine(p.source.materialCounts)])
  ];
  const key=await choose({title:'我的剑谱',note:'回七号铺，点铁砧 → 剑谱 → 研制，查新式样。私方只记做法，每一炉的火候都要自己拿捏。',seal:'剑',rows,leave:'合上'});
  if(!key)return;
  const n=rows.findIndex(row=>row[0]===key);
  const entry=found[n], blade=s.items[entry?.firstItemId] || saved[n-found.length]?.source;
  const facts=entry?.craftRange?.summary || (blade?(blade.grip==='two'?'双手':'单手')+' · '+(blade.handle==='wood'?'木柄':'皮缠柄')+' · 重 '+blade.weight:'');
  await notice(rows[n][1],costLine(entry?.materials||blade?.materialCounts)+'\n'+facts+(entry?.firstWielder?'\n最早用它的人是'+entry.firstWielder+'。':''),'合上','剑');
}
