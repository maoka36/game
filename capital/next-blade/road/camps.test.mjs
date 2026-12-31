import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getWorldState as world, loadWorldState, mutateWorld } from '../../../docs/collab/gemini/world/src/state.js';
import { addMaterialToBagMut, getBagMatCount } from '../../../docs/collab/gemini/world/src/inventory.js';
import { beginRound } from './errands.js';
import { byFire, beside, visitFire, used, drink, makeArmor, places } from './camps.js';
import { fires, weatherAt } from './climate.js';

let stored, blocked;
const at = ({x,y},area='overworld')=>mutateWorld(s=>Object.assign(s.location,{area,x,y}));
const home = ()=>at({x:204,y:352},'shop');
const see = id=>visitFire(id,'see');
const armor = ()=>mutateWorld(s=>{s.forge.armorUnlocked=s.social.guardBracer.done=true;});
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
    s.warehouseMaterials={...s.warehouseMaterials,iron:12,steel:6,copper:1,scrap:1};
  });
  at(fires[0]);
  expect(beginRound(()=>.6).ok).toBe(true);
});
afterEach(()=>vi.unstubAllGlobals());

it('leaves early play and interiors dry, exposes a fire alongside the NPC, lifts the shower after the cart',()=>{
  const s=world();
  expect(byFire({...s,nextBlade:'done'})).toBe(null);
  expect(beside({id:'windmillMira'},s).camp).toBe('mill');
  at({x:550,y:2220});
  expect(byFire(world())).toBe(null);
  expect(weatherAt(world()).rain).toBe(1);
  mutateWorld(w=>{w.westCart.cleared=true;w.road.round.ids=['herb'];});
  expect(weatherAt(world()).rain).toBe(0);
  at(fires[3]);
  expect(weatherAt(world()).snow).toBe(1);
  mutateWorld(w=>{w.road.pump=true;});
  expect(weatherAt(world()).snow).toBeLessThan(1);
  home();
  expect(weatherAt(world())).toEqual({rain:0,snow:0});
  expect(see('mill').ok).toBe(false);
});

it('packs one flask even at full health, resumes it, cannot drink on full health or use twice',()=>{
  expect(see('ford').ok).toBe(false);
  expect(see('mill').ok).toBe(true);
  expect(visitFire('mill','soup',1500).ok).toBe(true);
  loadWorldState();
  expect(used(world(),'mill')).toBe(true);
  expect(drink(1500,1500).ok).toBe(false);
  at(fires[1]);see('ford');
  expect(visitFire('ford','soup',1500).ok).toBe(false);
  expect(used(world(),'ford')).toBe(false);
  home();
  expect(drink(500,1500).ok).toBe(false);
  at({x:120,y:150},'mine');
  expect(drink(1250,1500).heal).toBe(250);
  expect(drink(1000,1500).ok).toBe(false);
  at(fires[0]);
  expect(visitFire('mill','soup',1500).ok).toBe(false);
  mutateWorld(s=>{s.westCart.cleared=true;});
  expect(beginRound(()=>.5).ok).toBe(true);
  expect(used(world(),'mill')).toBe(false);
});

it('repairs only an equipped damaged edge, never charges remote stock or a second use',()=>{
  const id=world().smith.equippedWeaponId;
  mutateWorld(s=>Object.assign(s.items[id],{currentDurability:28,maxDurability:34}));
  see('mill');
  expect(visitFire('mill','hone').ok).toBe(false);
  mutateWorld(s=>{addMaterialToBagMut(s,'scrap','废铁',1);});
  expect(visitFire('mill','hone').ok).toBe(true);
  expect(world().items[id].currentDurability).toBe(34);
  expect(getBagMatCount(world(),'scrap')).toBe(0);
  expect(world().warehouseMaterials.scrap).toBe(1);
  expect(visitFire('mill','soup',1500).ok).toBe(false);
});

it('hides drawings until the bracer, and keeps both metal and drawing on a failed transaction',()=>{
  see('mill');
  home();
  expect(makeArmor('mill').ok).toBe(false);
  expect(beside({id:'shop-anvil'},world())).toBeFalsy();
  armor();
  expect(beside({id:'shop-anvil'},world()).action).toBe('road-outfit');
  expect(makeArmor('ford').ok).toBe(false);
  blocked=true;
  expect(makeArmor('mill').ok).toBe(false);
  expect(world().social.armorItems).toHaveLength(0);
  expect(world().warehouseMaterials.iron).toBe(12);
});

it('all four lessons survive reload, combine once and consume the displayed real metals',()=>{
  for(const f of fires){at(f);expect(see(f.id).ok).toBe(true);}
  armor();
  expect(makeArmor('keep').ok).toBe(false);
  home();
  for(const key of Object.keys(places)){
    expect(makeArmor(key).ok).toBe(true);
    loadWorldState();
    expect(makeArmor(key).ok).toBe(false);
  }
  expect(world().social.armorItems.reduce((n,a)=>n+a.def,0)).toBe(8);
  expect(world().warehouseMaterials).toMatchObject({iron:4,steel:3,copper:0});
  expect(beside({id:'shop-anvil'},world())).toBeFalsy();
});
