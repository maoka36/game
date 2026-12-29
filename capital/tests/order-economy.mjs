// Reproduce from the repository root with node capital/tests/order-economy.mjs.
// Supply and order availability are intentionally separate from formula eligibility.
// Ten slots, no trim, already formed. Compare the matching and other handle.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ORDER_SLIPS, PLAYABLE_MATERIAL_IDS, TEN_SLOT_SAMPLES, expandRecipeToSlots }
  from '../../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics, evaluateCraftOrder, evaluateCharacterComfort }
  from '../../docs/collab/gemini/world/src/forge-rules.js';

const orders = Object.values(ORDER_SLIPS);
const materialIds = PLAYABLE_MATERIAL_IDS;
const census = Object.fromEntries(orders.map(o=>[o.slipKey,{
  eligible:0, belowCostBase:0, belowCostWithTip:0, breakEvenWithTip:0,
  minimum:null, recommended:null, initialStockVariants:[],
}]));
// Assert that the displayed and executed consignment rates used for examples
// still match this report. Do not silently publish stale numbers after a refactor.
for(const script of ['forge-overlay','forge-tx']) {
  const file = new URL('../../docs/collab/gemini/world/src/'+script+'.js',import.meta.url);
  assert.match(readFileSync(file,'utf8'),/Math\.max\(48, Math\.round\(\(\w+\.materialCost \|\| 80\) \* 1\.15 \+ .{0,30}grade.{0,10}\* 14\)\)/);
}
const diff=(x,y)=>Math.round((x-y)*100)/100;
const offer=(cost,grade)=>Math.max(48,Math.round(cost*1.15+grade*14));
function quote(m,order) {
  const item={kind:'sword',grip:order.grip || 'one',owner:'warehouse',formed:true,weight:m.weight,steel:m.pureSteel,
    pureSteel:m.pureSteel,steelEquiv:m.steelEquiv,materialCounts:m.counts};
  const base=evaluateCraftOrder(order,{...item,handle:order.preferredHandle==='wood'?'leather':'wood'});
  const tip=evaluateCraftOrder(order,{...item,handle:order.preferredHandle});
  assert.equal(base.eligible,tip.eligible);
  if (!base.eligible) return;
  if (order.grip) {
    const wrong = evaluateCraftOrder(order,{...item,grip:order.grip==='one'?'two':'one'});
    assert.equal(wrong.reason,order.grip==='one'?'needOneHand':'needTwoHand');
    assert.equal(wrong.total,0);
  }
  assert.equal(tip.total-base.total,order.tipGold);
  return {counts:m.counts,weight:m.weight,sharpness:m.sharpness,toughness:m.toughness,
    cost:m.materialCost,base:base.total,withTip:tip.total,
    remainderAfterDeposit:tip.total-(order.depositGold||0),
    baseLessCost:diff(base.total,m.materialCost),tipLessCost:diff(tip.total,m.materialCost),
    consignmentGrade0:offer(m.materialCost,0)};
}
for(const order of orders) {
  const r=TEN_SLOT_SAMPLES.find(r=>r.id===order.recommendedRecipeId);
  const q=quote(computeBilletMetrics(expandRecipeToSlots(r.counts)),order);
  assert.ok(q,order.slipKey+' recommended formula rejected');
  census[order.slipKey].recommended={name:r.name,...q};
}
let checked=0;
const slots=[];
function visit(start) {
  if (slots.length<10) {
    for (let i=start;i<materialIds.length;i++) {
      slots.push(materialIds[i]);
      visit(i);
      slots.pop();
    }
    return;
  }
  checked++;
  const m=computeBilletMetrics(slots);
  for(const o of orders) {
    const result=census[o.slipKey];
    const q=quote(m,o);
    if (!q) continue;
    result.eligible++;
    if (q.baseLessCost<0) result.belowCostBase++;
    if (q.tipLessCost<0) result.belowCostWithTip++;
    if (q.tipLessCost===0) result.breakEvenWithTip++;
    if (!result.minimum || q.cost<result.minimum.cost) result.minimum=q;
    if (slots.every(x=>x==='iron'||x==='steel') && m.pureSteel<=4) result.initialStockVariants.push(q);
  }
}
visit(0);
const pairs=[];
for (const first of census.whiteFeather.initialStockVariants) {
  for (const second of census.smallGuildBatch.initialStockVariants) {
    const iron=first.counts.iron+second.counts.iron, steel=first.counts.steel+second.counts.steel;
    if (iron>18||steel>4) continue;
    pairs.push({iron,steel,steelRemaining:4-steel,revenue:first.withTip+second.withTip,
      lessCost:first.tipLessCost+second.tipLessCost});
  }
}
assert.equal(checked,43758);
assert.equal(census.smallGuildBatch.recommended.withTip,108);
assert.equal(census.smallGuildBatch.recommended.base,98);
assert.equal(census.smallGuildBatch.recommended.cost,84);
assert.equal(offer(60,0),69);
assert.equal(census.goldCollector.eligible,1);
assert.equal(census.smallGuildDeposit.recommended.remainderAfterDeposit,109);
assert.equal(census.whiteFeather.initialStockVariants.length,1);
assert.equal(census.smallGuildBatch.minimum.weight,11);
assert.deepEqual(pairs.map(c=>c.steelRemaining),[1,0]);
const comfort = [11,12,15].map(weight=>({weight,profile:evaluateCharacterComfort('eileen',weight)}));
console.log(JSON.stringify({checked,orders:census,whiteFeatherThenPatrol:pairs,comfort},null,2));
