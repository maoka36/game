/** Codex 基线自检。Node 24，无依赖，不写存档。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAYABLE_MATERIAL_IDS as ids, TEN_SLOT_SAMPLES as samples, ORDER_SLIPS as orders,
  CHARACTER_COMFORT as people, ALLOY_RESEARCH_TABLE as alloys, expandRecipeToSlots } from '../../gemini/world/src/forge-data.js';
import { computeBilletMetrics, evaluateTechniqueOutcome, checkHiddenPatternDiscovery, evaluateCraftOrder,
  evaluateCharacterComfort, smeltAlloyPure } from '../../gemini/world/src/forge-rules.js';
import { computeWielderCombatProfile, computeLiveStrikeDamage } from '../../gemini/world/src/forge-combat.js';

assert.deepEqual([ids.length, samples.length, Object.keys(people).length, Object.keys(orders).length], [9,11,5,6]);
assert.equal(new Set(ids).size,9);
const meltable = alloys.filter(a=>a.craftable);
assert.equal(meltable.length,3);
for(const a of meltable){
  const s=smeltAlloyPure(a.inputs,a.id);
  assert.equal(s.ok,true);
  assert.equal(s.nextStock[a.id],a.outputQty);
  const v=computeBilletMetrics(Array(a.outputQty).fill(a.id));
  assert.equal(v.steelTwelfths,12*a.inputs.steel);
  assert.equal(smeltAlloyPure({},a.id).ok,false);
}
const metrics={};
for(const row of samples){
  assert.equal(Object.values(row.counts).reduce((a,b)=>a+b,0),10);
  const m=computeBilletMetrics(expandRecipeToSlots(row.counts));
  const extra=['copper_etched_sword','copper_steel_sword'].includes(row.id)?2:0;
  assert.deepEqual([m.weight,m.sharpness,m.toughness],[row.weight,row.sharpness,row.toughness+extra],row.id);
  metrics[row.id]=m;
}
const fixture=JSON.parse(readFileSync(new URL('../../feather.json',import.meta.url),'utf8'));
assert.ok(fixture.cases.length);
for(const c of fixture.cases) assert.deepEqual(evaluateCraftOrder(fixture.order,c.item),c.expected,c.id);
const m=metrics.standard_steel_sword;
const t=evaluateTechniqueOutcome({metrics:m,w:[14,12,6],len:226,handle:'wood',quenchUnlocked:false,honeUnlocked:false});
const item={kind:'sword',owner:'warehouse',formed:t.formed,weight:t.finalWeight,sharpness:t.finalSharpness,
  toughness:t.finalToughness,steel:m.pureSteel,pureSteel:m.pureSteel,steelEquiv:m.steelEquiv,
  materialCounts:m.counts,handle:'wood',technique:t};
assert.equal(evaluateCraftOrder(orders.smallGuildBatch,item).total,108);
assert.equal(evaluateCraftOrder(orders.heavyBreaker,item).reason,'tooLight');
assert.equal(evaluateCharacterComfort('lea',12).status,'fit');
assert.equal(evaluateCharacterComfort('lea',12.01).status,'heavy');
const p=computeWielderCombatProfile('eileen',item);
assert.equal(p.totalCritRate,t.craftCritRate);
assert.equal(p.totalCritMult,t.craftCritMult);
assert.ok(computeLiveStrikeDamage(p,4,()=>0).damage > computeLiveStrikeDamage(p,4,()=>0.99).damage);
const blank=metrics.swallow_return_blank;
const opts={metrics:blank,keepRidge:true,guardFold:'inward'};
const trial={...opts,technique:evaluateTechniqueOutcome({...opts,len:226})};
assert.equal(checkHiddenPatternDiscovery(trial)?.patternId,'swallow_return');
assert.equal(checkHiddenPatternDiscovery({...trial,guardFold:'standard'}),null);
assert.equal(checkHiddenPatternDiscovery({...trial,keepRidge:false}),null);
console.log(JSON.stringify({baseline:'24d58a8',materials:ids.length,samples:samples.length,orders:Object.keys(orders).length,
  wearers:Object.keys(people).length,alloys:meltable.length,featherCases:fixture.cases.length,
  patrolWoodGold:108,lightTargetCritRate:p.totalCritRate,lightTargetCritMult:p.totalCritMult,passed:true}));
