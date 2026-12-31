import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getWorldState as world, loadWorldState, mutateWorld, verifyCashInvariant } from '../../../docs/collab/gemini/world/src/state.js';
import { addMaterialToBagMut } from '../../../docs/collab/gemini/world/src/inventory.js';
import { jobs, beginRound, visibleJobs, needsRound, pinJob, resolveJob } from './errands.js';

let stored, blocked;
beforeEach(()=>{
  stored=null; blocked=false;
  vi.stubGlobal('window',{localStorage:{
    getItem(){return stored;},
    setItem(k,v){if(blocked)throw new Error('quota');stored=v;},
  }});
  loadWorldState();
  mutateWorld(s=>{
    s.nextBlade='roam';
    s.village.windmillFixed=true;
    s.location.area='overworld';
    s.smith.hp=860;
    s.road={waybill:'stamp'};
    s.items[s.smith.equippedWeaponId].currentDurability=30;
  });
  expect(beginRound(()=>.3).ok).toBe(true);
});
afterEach(()=>vi.unstubAllGlobals());
function go(k) {
  mutateWorld(s=>{
    const {x,y}=jobs[k];
    s.road.round.ids=[k];
    Object.assign(s.location,{x,y});
  });
}
it('preserves the pool on a reload, rerolls on real progress, and stays out of the introduction',()=>{
  const first=visibleJobs(world());
  expect(first[0].kind).toBe('herb');
  expect(first).toHaveLength(2);
  loadWorldState();
  expect(visibleJobs(world())).toEqual(first);
  expect(beginRound().ok).toBe(false);
  mutateWorld(s=>{s.road.rubbing='borrow';});
  expect(needsRound(world())).toBe(true);
  expect(beginRound(()=>.01).ok).toBe(true);
  expect(new Set(visibleJobs(world()).map(j=>j.kind)).size).toBe(3);
  mutateWorld(s=>{s.village.windmillFixed=false;});
  expect(visibleJobs(world())).toEqual([]);
  expect(needsRound(world())).toBe(false);
});
it('cannot claim remotely or spend an item from the warehouse in the field',()=>{
  go('lamp');
  mutateWorld(s=>{s.warehouseMaterials.copper=4;});
  expect(resolveJob('lamp','collar').ok).toBe(false);
  mutateWorld(s=>{s.location.y+=180;});
  expect(resolveJob('lamp','wick').ok).toBe(false);
  expect(visibleJobs(world())[0].done).toBe(false);
});
it('requires a defeated scout before yielding the stolen steel',()=>{
  go('thief');
  expect(resolveJob('thief','trace').ok).toBe(false);
});
it('retains the weapon and the claim if saving fails or if the bag is full',()=>{
  go('spark');
  blocked=true;
  const old=structuredClone(world());
  expect(resolveJob('spark','deep').ok).toBe(false);
  expect(world()).toEqual(old);
  blocked=false;
  mutateWorld(s=>{s.bag.slots.fill({type:'mat',matId:'iron',count:5});});
  expect(resolveJob('spark','deep').ok).toBe(false);
  expect(world().items[world().smith.equippedWeaponId].currentDurability).toBe(30);
});
for(const [kind,job] of Object.entries(jobs))for(const [id,,,,rule] of job.options) {
  it(kind+' / '+id+' settles once and restores the previous destination',()=>{
    go(kind);
    const dest={id:'northGate',x:1100,y:3040};
    mutateWorld(s=>{
      s.map.targetLandmark=dest;
      if(rule.requires)s.worldRuntime.spawns[rule.requires]={respawnAtMs:Date.now()+10000};
      if(rule.cost)addMaterialToBagMut(s,rule.cost,null,1);
    });
    expect(pinJob(kind).ok).toBe(true);
    const old=structuredClone(world());
    expect(resolveJob(kind,id,1500).ok).toBe(true);
    expect(world().map.targetLandmark).toEqual(dest);
    if(rule.cost)expect(world().materials[rule.cost]).toBe(old.materials[rule.cost]-1);
    if(rule.give)expect(world().materials[rule.give]).toBe(old.materials[rule.give]+(rule.count||1));
    if(rule.heal)expect(world().smith.hp).toBe(1220);
    if(rule.wear)expect(world().items[world().smith.equippedWeaponId].currentDurability).toBe(27);
    expect(resolveJob(kind,id,1500).ok).toBe(false);
    loadWorldState();
    expect(visibleJobs(world())[0].done).toBe(true);
    expect(resolveJob(kind,id,1500).ok).toBe(false);
    expect(verifyCashInvariant().ok).toBe(true);
  });
}
