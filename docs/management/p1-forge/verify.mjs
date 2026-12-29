// Run from the temporary audit tree described in README.md, never the player's browser.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const root='docs/collab/grok/round2/';
const imp=p=>import(pathToFileURL(resolve(root,p)));
const w=await imp('lib/world.mjs');
const {metricsFromCounts}=await imp('lib/engine.mjs');
const {runStable,applyStrike,createAnvil,snapshotTechnique,applyCorrect}=await imp('lib/anvil.mjs');
const group=id=>JSON.parse(readFileSync(root+'groups/'+id+'/summary.json','utf8'));
const report=JSON.parse(execFileSync(process.execPath,['capital/tests/order-economy.mjs'],{encoding:'utf8'}));
const a=group('A'), b=group('B'), d=group('D'), f=group('F'), g=group('G');
assert.equal(report.checked,43758);
for(const [id,o] of Object.entries(report.orders)){
 const z=b.matrix[id];
 assert.deepEqual([z.eligible,z.minCost.cost,z.belowCostTip],[o.eligible,o.minimum.cost,o.belowCostWithTip]);
}
const pairs=[];
for(let x=0;x<=4;x++)for(let y=0;y<=4;y++)if(x+y>=2 && x+y<=4)pairs.push([x,y]);
assert.deepEqual(a.twoFurnaceRecipePairs.map(x=>[x.first.steel,x.second.steel]).sort(),pairs.sort());
const m=await w.freshWorld(), state=()=>m.state.getWorldState();
const gold=[state().gold];
const check=(r)=>{assert(r.ok,r.reason);assert(w.cashOk(m).ok);gold.push(state().gold)};
check(w.repairBran(m));
assert(w.takeSlip(m,'smallGuildBatch').ok);
const forge=(steel,handle,opId)=>w.forgeSword(m,{iron:10-steel,steel},{opId,handle,skilled:false});
const one=forge(1,'wood','one');
assert(one.ok);
assert(!forge(1,'wood','one').ok);
check(w.deliver(m,one.itemId,'smallGuildBatch'));
assert(!w.consign(m,one.itemId).ok);
check(m.tx.takeSmallGuildDeposit());
w.persistReload(m);
check(m.tx.refundSmallGuildDeposit());
check(m.tx.takeSmallGuildDeposit());
w.persistReload(m);
const two=forge(2,'leather','two');
assert(two.ok);
check(w.deliver(m,two.itemId,'smallGuildDeposit'));
assert(!w.deliver(m,two.itemId,'smallGuildDeposit').ok);
w.persistReload(m);
assert.deepEqual(gold,[80,95,203,238,203,238,347]);
assert.deepEqual([state().gold,state().materials.iron,state().materials.steel],[347,1,1]);
const realOwnerCheck=s=> {
 const ids=[s.smith.equippedWeaponId,s.bran.assignedWeaponId].filter(Boolean);
 return new Set(ids).size===ids.length && ['smith','bran'].every((who,i)=>{
  const id=i?s.bran.assignedWeaponId:s.smith.equippedWeaponId;
  const equipped=Object.values(s.items).filter(v=>v.owner==='equipped:'+who);
  return id ? equipped.length===1 && equipped[0].itemId===id : !equipped.length;
 });
};
const game=await w.freshWorld();
const p=w.forgeSword(game,{iron:10},{opId:'a',skilled:false});
const t=w.forgeSword(game,{iron:8,steel:2},{opId:'b',skilled:false});
assert(p.ok && t.ok);
assert(game.tx.applyItemDestination(p.itemId,'equip:smith').ok);
assert(game.tx.applyItemDestination(t.itemId,'equip:smith').ok);
assert(!w.consign(game,t.itemId).ok);
w.persistReload(game);
const s=game.state.getWorldState();
assert.equal(s.items[p.itemId].owner,'warehouse');
assert(realOwnerCheck(s));
const bad=structuredClone(s);
bad.bran.assignedWeaponId=t.itemId;
assert(!realOwnerCheck(bad));
const first=metricsFromCounts({iron:10});
function fit(seq,heavy,correct){
 const sim=createAnvil(), read=()=>snapshotTechnique(sim,first,{quenchUnlocked:false,honeUnlocked:false}).fit;
 const steps=[read()];
 for(const [i,seg] of seq.entries()){
  applyStrike(sim,seg,i<heavy?'heavy':'light');steps.push(read());
  if(i+1===correct){applyCorrect(sim);steps.push(read());}
 }
 return steps;
}
const scores={study:fit([0,1,2,0,1,2,0,1,2],0,6),stable:fit([0,1,2,0,1,2,0,1,2,0,1,2],0,12),heavy:fit([0,1,2,0,1,2,2],3,7),repeat:fit(Array(9).fill(1),0,6)};
if(process.argv[2]){
 const observed=JSON.parse(readFileSync(process.argv[2],'utf8'));
 assert.equal(observed.length,4);
 for(const x of observed){
  assert.deepEqual(x.trace.map(v=>parseInt(v[3])),scores[x.route]);
  assert.equal(x.stampable,scores[x.route].at(-1)>=65);
 }
}
const repairMax=Math.max(...f.tables.map(o=>o.repair.max));
const result={combinations:report.checked,orders:Object.keys(report.orders).length,ironSteelPairs:pairs.length,gold,remaining:{iron:1,steel:1},changedEquippedOwner:true,rejectedDoubleReference:true,scores,
 observedLimits:{namedNineActualStrikes:d.nineHammer.filter(v=>v.op==='strike').length,reportedAlloyAfterOne:b.alloyMinCounterexample.remainderAfterUsingOne.featherSteel,expectedAfterOne:3-1,repairMax,discoveryHits:g.search.found,discoveryTrials:g.search.tries}};
console.log(JSON.stringify(result,null,2));
