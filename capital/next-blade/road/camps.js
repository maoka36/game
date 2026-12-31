import { INTERACT } from '../../pixel/shop-scene.js';
import { hasExternalStorageMutation } from '../../../docs/collab/gemini/world/src/state.js';
import { consumeMaterialUnifiedMut, getBagMatCount, MATERIAL_NAMES } from '../../../docs/collab/gemini/world/src/inventory.js';
import { write } from './progress.js';
import { pending } from '../workshop/model.js';
import { fires } from './climate.js';

// A drawing can be remembered before the smith has learned armour work.
// The player won't see a locked armour menu in a new game.
export const places = {
  mill: {
    where:'溪村风车旁', title:'卷边护胫', def:1, cost:{iron:2},
    line:'米拉卷起裤腿，绑腿上满是麦芒。“你看，布边往外翻，麦芒卡在这里，就进不了靴子。”',
    make:'把下缘往外卷，再垫一截软布。蹲下去，铁边刚好让开脚背。'
  },
  ford: {
    where:'西桥北岸的商驿', title:'叠片肩甲', def:2, cost:{iron:2,copper:1},
    line:'车夫从斗篷下抽出三块薄木片。“一整块压着疼。我把它们像瓦片一样叠起来，肩膀就能转了。”',
    make:'铜钉不敲到底。三片薄铁顺次滑开，抬手时不拽衣领。'
  },
  pit: {
    where:'东木桥北岸的井口', title:'导水矿盔', def:2, cost:{iron:1,steel:1},
    line:'一滴水落在贝克头顶，顺着帽檐淌到耳后。“以前一抬头，眼里全是泥。来，摸摸我敲的这条沟。”',
    make:'把帽檐中间敲得略高。浇一瓢水试试，水珠从两边滴到地上。'
  },
  keep: {
    where:'前哨补给点旁', title:'束带胸甲', def:3, cost:{iron:3,steel:2},
    line:'哨兵把皮带递给你。“吸足气再扣。上山头一回，我勒得太紧，走两步就得停下来喘。”',
    make:'留出两指宽的余量，把带扣挪到肋下。扣紧，深吸一口气，正好。'
  },
};
export const costLine = counts=>Object.entries(counts||{}).filter(([,n])=>n>0)
  .map(([m,n])=>MATERIAL_NAMES[m]+' ×'+n).join('、');
export function byFire(s) {
  if(s.nextBlade!=='roam' || !s.village.windmillFixed || s.location.area!=='overworld')return null;
  return fires.find(p=>Math.hypot(s.location.x-p.x,s.location.y-p.y)<=64) || null;
}
export const owns = (s,id)=>s.social.armorItems.some(a=>a.camp===id);
function canSmith(s){
  const [x,y,r]=INTERACT['shop-anvil'];
  return s.location.area==='shop' && Math.hypot(s.location.x-x,s.location.y-y)<=r+1;
}
export const canSew = s=>s.forge.armorUnlocked && s.social.guardBracer.done;
export function beside(q,s) {
  if(s.nextBlade!=='roam')return;
  const fire=byFire(s);
  if(fire)return {id:'fire-'+fire.id,action:'road-camp',label:'烤火',camp:fire.id};
  if(s.road?.flask && s.location.area==='overworld' && s.smith.hp>0 && s.smith.hp<s.road.flask.maxHp)
    return {id:'soup',action:'road-soup',label:'喝汤'};
  if(q?.id==='shop-anvil' && canSmith(s) && canSew(s) && fires.some(f=>s.road?.fires?.[f.id]?.seen && !owns(s,f.id)))
    return {id:'armour',action:'road-outfit',label:'制甲'};
}
export const used = (s,id)=>!!s.road?.round && s.road.fires?.[id]?.used===s.road.round.epoch;
const fail = message=>({ok:false,message});
export function visitFire(id,action,maxHp) {
  if(hasExternalStorageMutation())return fail('另一页已经改过进度，请刷新后再试。');
  return write((s,r)=>{
    if(byFire(s)?.id!==id || !r.round || !Object.hasOwn(places,id))return false;
    r.fires ||= {};
    const camp=r.fires[id] ||= {};
    if(action==='see'){
      if(camp.seen)return false;
      camp.seen=true;
      return;
    }
    if(!camp.seen || used(s,id))return false;
    let message;
    if(action==='soup'){
      if(r.flask)return fail('壶里还有汤。等上路再喝吧。');
      if(!Number.isFinite(maxHp) || maxHp<=0)return false;
      r.flask={id,maxHp};
      message='拧紧壶盖。路上受了伤，点「喝汤」恢复最多 360 点体力。也能在原野和矿井的手记里喝。';
    } else if(action==='hone'){
      const b=s.items[s.smith.equippedWeaponId];
      const limit=b?.technique?.durability ?? b?.maxDurability;
      if(b?.owner!=='equipped:smith' || b.formed===false || !(b.currentDurability>0 && b.currentDurability<limit))
        return fail('只能临时修整受损的佩剑。断刃需要带回铺里。');
      if(!getBagMatCount(s,'scrap') || !consumeMaterialUnifiedMut(s,'scrap',1,{prefer:'bag',reason:'火边修刃'}).ok)
        return fail('行囊里缺一份废铁。炉边仓库里的料带不到这里。');
      const before=b.currentDurability;
      b.currentDurability=Math.min(limit,+(before+8).toFixed(2));
      message='废铁垫在缺口下，敲平最后一点毛边。佩剑耐久从 '+before+' 回到 '+b.currentDurability+'。';
    } else return false;
    camp.used=r.round.epoch;
    return {ok:true,message};
  });
}
export function makeArmor(id) {
  if(hasExternalStorageMutation())return fail('另一页已经改过进度，请刷新后再试。');
  return write((s,r)=>{
    if(!canSmith(s) || !canSew(s) || !Object.hasOwn(places,id) ||
       !r.fires?.[id]?.seen || owns(s,id))return false;
    if(pending(s))return fail('砧上还有剑坯，先把这一炉做完。');
    const {title,def,cost}=places[id];
    for(const [mat,n] of Object.entries(cost)){
      if(!consumeMaterialUnifiedMut(s,mat,n,{reason:title}).ok)return fail('料还不够。缺的'+MATERIAL_NAMES[mat]+'可以从炉边进货。');
    }
    s.social.armorItems.push({name:title,def,camp:id,makerMark:s.smith.makerMark});
  });
}

export function drink(hp,maxHp) {
  if(hasExternalStorageMutation())return fail('另一页已经改过进度，请刷新后再试。');
  return write((s,r)=>{
    if(!r.flask || !['overworld','mine'].includes(s.location.area))return false;
    if(!(hp>0 && Math.round(hp)<maxHp && Number.isFinite(maxHp)))return fail('已经恢复了，留到受伤时再喝。');
    s.smith.hp=Math.min(maxHp,Math.round(hp)+360);
    delete r.flask;
    return {ok:true,heal:s.smith.hp-Math.round(hp)};
  });
}
