import { appendCashMut, commitAtomicWorldTx, hasExternalStorageMutation } from '../../../docs/collab/gemini/world/src/state.js';
import { PLAYABLE_MATERIAL_IDS, WEAPON_NAME_PREFIXES, WEAPON_NAME_SUFFIXES } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { consumeMaterialUnifiedMut } from '../../../docs/collab/gemini/world/src/inventory.js';
import { madeHere, pending } from './model.js';

const fail = reason=>({ok:false,reason});
const write = fn=>hasExternalStorageMutation()?fail('external_change'):commitAtomicWorldTx(fn);
const own = blade=>madeHere(blade)&&!blade.commissionOrderId && !blade.suppliedBy;

export function recipeOf(blade) {
  if (!own(blade) || !blade.materialCounts || !['wood','leather'].includes(blade.handle)) return null;
  const slots=[];
  for (const id of PLAYABLE_MATERIAL_IDS) {
    const n=blade.materialCounts[id]??0;
    if(!Number.isInteger(n)||n<0||n>10) return null;
    for(let j=0;j<n;j++) slots.push(id);
  }
  if(slots.length!==10) return null;
  return {slots, profileId:blade.grip==='two'?'armorPiercer':'light',handle:blade.handle,
    ridge:!!blade.technique?.keepRidge, guard:blade.technique?.guardFold==='inward'?'inward':'standard'};
}
const titleOf = (a,b) => WEAPON_NAME_PREFIXES.includes(a) && WEAPON_NAME_SUFFIXES.includes(b) ? a+'·'+b : '';
// Items remain in the registry after handoff or sale. Store their IDs only.
// A recipe restores the billet and fittings, never the item's stats or inlay.
export function library(w) {
  const saved=w.workshop?.recipes;
  if(!Array.isArray(saved))return [];
  const result=[];
  for(const r of saved){
    const source=w.items[r?.id], mix=recipeOf(source), title=titleOf(r?.prefix,r?.suffix);
    if(mix && title) result.push({id:r.id,prefix:r.prefix,suffix:r.suffix,title,mix,source});
  }
  return result;
}
export function sameRecipe(w,blade) {
  const key=JSON.stringify(recipeOf(blade));
  return library(w).find(r=>JSON.stringify(r.mix)===key);
}
export function saveRecipe(id,prefix,suffix) {
  return write(w=>{
    const b=w.items[id], title=titleOf(prefix,suffix);
    if(!title||!recipeOf(b))return fail('bad_recipe');
    const old=sameRecipe(w,b);
    if(library(w).some(r=>r.title===title && r.id!==old?.id))return fail('title_taken');
    if(!w.workshop || typeof w.workshop!=='object' || Array.isArray(w.workshop))w.workshop={};
    const kept=library(w).filter(r=>r.id!==old?.id).map(({id,prefix,suffix})=>({id,prefix,suffix}));
    w.workshop.recipes=[{id,prefix,suffix},...kept];
    return {ok:true,title};
  });
}

export const fittings=[
  {id:'copper',name:'铜箍',effect:'耐久上限 +12，修理费 +2 金',cost:{copper:1,iron:1}},
  {id:'silver',name:'嵌银刃',effect:'锋利度 +1.5，耐久上限 −6',cost:{silver:1,steel:1}},
];
export function canService(blade) {
  return own(blade) && ['warehouse','equipped:smith'].includes(blade.owner) && !blade.isPureGold && blade.materialCounts?.gold!==10 &&
    Number.isFinite(blade.technique?.durability) && Number.isFinite(blade.technique.repairCost) && Number.isFinite(blade.sharpness);
}
export function canRefit(blade) {
  return canService(blade) && blade.owner==='warehouse';
}
export function fitted(b,id) {
  const t=b.technique, silver=id==='silver';
  const durability=t.durability+(silver?-6:12);
  const sharpness=+(b.sharpness+(silver?1.5:0)).toFixed(1);
  const repairCost=t.repairCost+(silver?0:2);
  return {...b,inlay:id,sharpness,maxDurability:durability,
    // A new sword and a restored sword both start full. Worn or broken
    // blades keep their actual remaining life, even under a new collar.
    currentDurability:b.currentDurability>=t.durability ? durability : Math.min(durability,b.currentDurability??durability),
    technique:{...t,durability,repairCost,finalSharpness:sharpness}};
}
export function fit(id,part) {
  const spec=fittings.find(f=>f.id===part);
  return write(w=>{
    const b=w.items[id];
    if(!spec||!canRefit(b)||b.inlay||pending(w))return fail('owner_locked');
    const result=fitted(b,part);
    if(result.maxDurability<12)return fail('too_thin');
    for(const [mat,n] of Object.entries(spec.cost)){
      if(!consumeMaterialUnifiedMut(w,mat,n,{reason:'inlay:'+id}).ok)return fail('insufficient_materials');
    }
    w.items[id]=result;
    return {ok:true,item:result};
  });
}
export function mend(id) {
  return write(w=>{
    const b=w.items[id];
    if(!canRefit(b)||!(b.currentDurability<b.technique.durability))return fail('owner_locked');
    const cost=b.technique.repairCost;
    if(cost<3||w.gold<cost||!appendCashMut(w,-cost,'blade_repair','剑架 · 维护旧剑',id))return fail('need_gold');
    b.maxDurability=b.currentDurability=b.technique.durability;
    return {ok:true};
  });
}
