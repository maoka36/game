import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, vi } from 'vitest';
import { getWorldState as world, loadWorldState, mutateWorld } from '../../../docs/collab/gemini/world/src/state.js';
import { WorldEngine } from '../../../docs/collab/gemini/world/src/world-engine.js';
import { computeWielderCombatProfile, computeLiveStrikeDamage, simulateSparringTrial, createSeededRng } from '../../../docs/collab/gemini/world/src/forge-combat.js';
import { computeBilletMetrics } from '../../../docs/collab/gemini/world/src/forge-rules.js';
import * as C from '../../../docs/collab/gemini/world/src/craft-rules.js';
import { buy } from '../road/progress.js';
import { alternatives } from './compare.js';
import { equip, finish, plan, smelt, start } from './model.js';
import { fit, mend } from './library.js';
import { patterns } from './research.js';

vi.mock('../../../docs/collab/gemini/audio/sfx.js',()=>({sfx:{hit:()=>{},cutRope:()=>{}}}));

beforeEach(()=>{
  let data=null;
  vi.stubGlobal('window',{localStorage:{getItem:()=>data,setItem:(_,v)=>{data=v;}}});
  loadWorldState();
  mutateWorld(s=>{
    s.nextBlade='roam';s.gold=500;
    s.westCart.cleared=false;
    for(const key in s.warehouseMaterials)s.warehouseMaterials[key]=0;
    s.bag.slots.fill(null);s.bag.safeSlot=null;
  });
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});

// Raw metal for a single complete melt before the bridge opens. Long Light
// intentionally leaves one gold alloy in the warehouse after the ten slots.
const cases=[
  [{steel:7,iron:2,copper:1},'redCopperSteel',{iron:2,redCopperSteel:4,steel:4},150],
  [{steel:2,mithril:3,iron:4,silver:1},'featherSteel',{iron:4,featherSteel:3,silver:1,mithril:2},204],
  [{steel:3,gold:1,iron:5,copper:2},'goldGleamSteel',{iron:5,goldGleamSteel:3,copper:2},154],
];
function forge(index){
  const p=patterns[index], [raw,alloy,counts,cost]=cases[index];
  const startGold=world().gold;
  for(const [id,n] of Object.entries(raw))for(let j=0;j<n;j++)assert(buy(id,1).ok);
  assert.equal(startGold-world().gold,cost);
  assert(smelt(alloy).ok);
  const d=start({...plan({counts}),profileId:p.profileId,handle:p.handle,guard:p.guard,ridge:p.ridge}).draft;
  const c=d.craft;
  C.pour(c); c.w=[...C.FORM[c.form].T]; c.heat=.6; c.loss=0; c.spots=[];
  assert(C.quenchBlade(c));c.edge.fill(1);
  C.startFit(c,computeBilletMetrics(d.mix.slots));
  for(let i=0;i<3;i++)C.dropPart(c,0);
  const result=finish(d);
  assert.equal(result.item.patternId,p.patternId);
  assert.equal(world().materials[alloy],index===2?1:0);
  for(const k of Object.keys(raw))assert.equal(world().materials[k],0);
  return result.itemId;
}

function arena(role='smith'){
  const engine=new WorldEngine({noEnemies:true}),s=world();
  const {cartX:x,cartY:y}=s.westCart;
  Object.assign(engine.sim.leader,{x,y});
  if(role!=='smith')Object.assign(s[role],{x,y,state:'atBridge'});
  engine.startWestBridgeEncounter(role);
  assert.equal(engine.cartEvent.escortCandidate,role);
  // A wolf with infinite HP measures sustained attacks without movement.
  engine.cartEvent.wolves=[{...engine.cartEvent.wolves[0],x,y,hp:Infinity,atkCd:100}];
  engine.spawnSlashSparks=()=>{};
  vi.spyOn(Math,'random').mockImplementation(createSeededRng());
  return engine;
}

for(const [i,p] of patterns.entries())test(p.name+' uses the actual buy, smelt, forge, bridge, wear and paid repair paths',()=>{
  const id=forge(i);
  assert.equal(alternatives(world(),world().items[id])[0].itemId,'sw-starter-01');
  assert(equip(id).ok);
  const engine=arena(),s=world(),blade=s.items[id],before=structuredClone(blade);
  const trial=simulateSparringTrial('smith',blade);
  assert.deepEqual(blade,before);
  for(let j=0;j<720;j++)engine.stepWestBridgeEvent(1/60,s);
  const log=engine.cartEvent.combatLog;
  assert.equal(log.length,trial.hits);
  assert.equal(log.filter(hit=>hit.isCrit).length,trial.crits);
  assert.equal(log.reduce((n,hit)=>n+hit.damage,0),trial.totalDamage);
  assert.equal(blade.currentDurability,trial.remainingDurability);
  assert.equal(engine.sim.leader.wdur,blade.currentDurability);
  assert(!engine.syncWeaponDurabilityFromSim(s));
  loadWorldState();
  assert.equal(world().items[id].currentDurability,trial.remainingDurability);
  assert(equip(id).ok);
  const beforeGold=world().gold;
  assert(mend(id).ok);
  assert.equal(beforeGold-world().gold,trial.estimatedRepairGold);
  assert.equal(world().items[id].currentDurability,trial.maxDurability);
});

test('a nearly spent blade dulls within a run, physical wear is exact and never negative',()=>{
  const id=forge(1);
  mutateWorld(w=>{w.items[id].currentDurability=1.75;w.items[id].technique.edgeAngleDeg=17;});
  assert(equip(id).ok);
  const engine=arena(),s=world(),blade=s.items[id];
  const trial=simulateSparringTrial('smith',blade);
  assert.equal(trial.durabilityUsed,1.75);
  assert.equal(trial.dullHits,trial.hits-1);
  for(let j=0;j<720;j++)engine.stepWestBridgeEvent(1/60,s);
  assert.equal(blade.currentDurability,0);
  assert.equal(engine.cartEvent.combatLog.reduce((n,hit)=>n+hit.damage,0),trial.totalDamage);
  const p=computeWielderCombatProfile('smith',blade);
  const dull=computeLiveStrikeDamage(p,4,()=>1);
  assert.equal(dull.damage,Math.round((p.baseHitDamage-4)*.5*.42));
});

test('fresh and previously restored swords accept the same copper collar at full condition',()=>{
  for(const fresh of [true,false]){
    const id=forge(0);
    if(!fresh)mutateWorld(w=>{w.items[id].currentDurability=w.items[id].technique.durability;});
    assert(buy('copper',1).ok&&buy('iron',1).ok);
    assert(fit(id,'copper').ok);
    assert.equal(world().items[id].currentDurability,world().items[id].technique.durability);
  }
});

for(const role of ['bran','lea'])test(role+' strikes wear only the assigned sword and never a wolf the smith just dispatched',()=>{
  const id=forge(0), allyId=forge(1);
  assert(equip(id).ok);
  mutateWorld(s=>{
    if(role==='lea'){
      s.lea.deliveredItemId=allyId;
      s.items[allyId].owner='sold:lea';
    }else{
      s.bran.assignedWeaponId=allyId;
      s.items[allyId].owner='equipped:bran';
    }
  });
  const engine=arena(role),s=world(),event=engine.cartEvent;
  event.smithAtkCd=1;event.escortAtkCd=0;
  engine.stepWestBridgeEvent(.01,s);
  assert.equal(event.combatLog[0].weaponId,allyId);
  assert.equal(s.items[allyId].combatHits,1);
  assert.equal(s.items[id].currentDurability,undefined);
  const prior=s.items[allyId].currentDurability;
  event.smithAtkCd=event.escortAtkCd=0;
  event.wolves[0].hp=1;
  engine.stepWestBridgeEvent(.01,s);
  assert.equal(s.items[id].combatHits,1);
  assert.equal(alternatives(s,s.items[id]).length,0);
  assert.equal(s.items[allyId].currentDurability,prior);
  loadWorldState();
  assert.equal(world().items[allyId].currentDurability,prior);
});

for(const [i,p] of patterns.entries())test(p.name+' keeps its actual edge and identity on grass, in heat and after automatic gate repair',()=>{
  const id=forge(i);
  assert(equip(id).ok);
  const engine=new WorldEngine(),s=world(),eq=s.items[id],sim=engine.sim,leader=sim.leader;
  const target=sim.ents.find(e=>e.def.id==='meadow_slime');
  const expected=computeWielderCombatProfile('smith',eq);
  assert.equal(leader.atk,expected.overworldAtk);
  assert.equal(leader.interval,expected.effectiveInterval);
  sim.rand=()=>.5; // fixed normal swing, no damage variance or critical
  Object.assign(leader,{x:750,y:2750});
  target.hp=100000;
  sim.heroStrike(leader,target);
  assert.equal(target.hp,100000-expected.overworldAtk);
  assert.equal(leader.wdur,expected.maxDurability-1);
  leader.y=940;
  sim.heroStrike(leader,target);
  assert.equal(leader.wdur,expected.maxDurability-3);
  assert(engine.syncWeaponDurabilityFromSim(s));
  assert.equal(eq.currentDurability,leader.wdur);
  leader.wdur=0;
  sim.heroStrike(leader,target);
  assert.equal(target.hp,100000-2*expected.overworldAtk-Math.round(expected.overworldAtk*.5));
  assert(engine.syncWeaponDurabilityFromSim(s));
  const gold=s.gold;
  leader.y=3350;
  sim.step(1/60);
  assert(engine.syncWeaponDurabilityFromSim(s));
  loadWorldState();
  assert.equal(world().items[id].currentDurability,expected.maxDurability);
  assert.equal(world().gold,gold);
});

for (const spec of ['silver','copper']) test(spec+' inlay survives a ninety-second live fight, swap, restore and repair',()=>{
  const id=forge(1);
  assert(buy(spec,1).ok && buy(spec==='silver'?'steel':'iron',1).ok);
  assert(fit(id,spec).ok);
  const spare=forge(0);
  assert(equip(id).ok);
  const engine=arena(),s=world(),blade=s.items[id];
  const trial=simulateSparringTrial('smith',blade,{durationSec:90});
  assert(trial.dullHits>0);
  for(let i=0;i<5400;i++)engine.stepWestBridgeEvent(1/60,s);
  const log=engine.cartEvent.combatLog;
  assert.equal(log.length,trial.hits);
  assert.equal(log.reduce((total,hit)=>total+hit.damage,0),trial.totalDamage);
  assert.equal(blade.currentDurability,trial.remainingDurability);
  assert.equal(0,engine.sim.leader.wdur);
  assert(equip(spare).ok);
  assert(!engine.syncWeaponDurabilityFromSim(world()));
  assert.equal(engine.syncedWeaponId,spare);
  assert.equal(engine.sim.leader.wdur,world().items[spare].technique.durability);
  loadWorldState();
  assert.equal(world().items[id].currentDurability,0);
  assert.equal(world().items[id].inlay,spec);
  const gold=world().gold;
  assert(mend(id).ok);
  assert.equal(gold-world().gold,trial.repairCost);
  assert.equal(world().items[id].currentDurability,trial.maxDurability);
  assert.equal(world().items[id].sharpness,trial.sharpness);
});
