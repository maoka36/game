import { test } from 'vitest';
import assert from 'node:assert/strict';
import { ALLOY_RESEARCH_TABLE, TEN_SLOT_SAMPLES, ORDER_SLIPS, expandRecipeToSlots } from '../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics, evaluateCraftOrder } from '../docs/collab/gemini/world/src/forge-rules.js';
import { handleCaption, orderQuote } from '../docs/collab/gemini/world/src/forge-quote.js';
import { learnedRecipe, describeRecipe, discoveredMaterials, bookPlans } from '../docs/collab/gemini/world/src/recipe-book.js';

test('a whole alloy batch retains the mass, value and stats of its inputs', () => {
  for (const r of ALLOY_RESEARCH_TABLE.filter(a=>a.craftable)) {
    const input=Object.entries(r.inputs).flatMap(([k,n])=>Array(n).fill(k));
    const before=computeBilletMetrics(input);
    const after=computeBilletMetrics(Array(r.outputQty).fill(r.id));
    for (const k of ['weight','materialCost','toughness','sharpness','steelTwelfths']) {
      assert.equal(after[k],before[k],r.id+' '+k);
    }
  }
  const feather=computeBilletMetrics(Array(3).fill('featherSteel'));
  assert.deepEqual([feather.sharpness,feather.toughness,feather.materialCost],[11,7,74]);
});
test('all samples reflect actual ten slots, current shortages, copper sleeve and concealed shape', () => {
  for (const sample of TEN_SLOT_SAMPLES) {
    const r=describeRecipe(sample,{});
    assert.equal(r.slots.length,10);
    assert.equal(r.missing.reduce((n,m)=>n+m.qty,0),10);
    assert.deepEqual(describeRecipe(sample,sample.counts).missing,[]);
    assert.equal(learnedRecipe(sample.counts),sample.id==='swallow_return_blank'?null:sample.id);
    assert.equal(r.toughness,sample.toughness+(r.compositeBonus?2:0));
  }
  assert.equal(learnedRecipe({iron:9}),null);
});
test('research pages grow from inventory or history and never expose placeholder alloys', () => {
  const s={ materials:{}, notebook:{ known:['basic_iron_sword'] }, materialSources:[] };
  assert.deepEqual(discoveredMaterials(s),{materials:['iron','steel'],alloys:[]});
  s.materialSources.push({matId:'mithril'});
  assert.deepEqual(discoveredMaterials(s).alloys.map(a=>a.id),['featherSteel']);
  s.materials.copper=2;
  assert.ok(discoveredMaterials(s).alloys.some(a=>a.id==='redCopperSteel'));
});

test('each handle bonus agrees with the real order, including patrol wood and ranger leather', () => {
  for (const order of Object.values(ORDER_SLIPS)) {
    const counts = TEN_SLOT_SAMPLES.find(r=>r.id===order.recommendedRecipeId).counts;
    const m = computeBilletMetrics(expandRecipeToSlots(counts));
    for (const handle of ['leather','wood']) {
      const e = evaluateCraftOrder(order, {kind:'sword',grip:order.grip,formed:true,status:'free',handle,weight:m.weight,
        steel:m.pureSteel, pureSteel:m.pureSteel, steelEquiv:m.steelEquiv, materialCounts:m.counts});
      assert.ok(e.eligible);
      const caption = handleCaption(order, handle);
      assert.equal(caption.includes('小费'), e.tip>0);
      if (e.tip>0) assert.ok(caption.includes('+'+e.tip+' 金'));
    }
  }
  assert.equal(handleCaption(null,'wood'),'木柄');
  assert.equal(handleCaption(null,'leather'),'皮缠柄');
});
test('a quote distinguishes material value from full price and never sells a practice piece', () => {
  const order = ORDER_SLIPS.smallGuildBatch;
  const e = {eligible:true,total:108};
  assert.equal(orderQuote(order,e,108).comparison,'刚好抵料值');
  assert.equal(orderQuote(order,e,72).comparison,'高出料值 36 金');
  assert.equal(orderQuote(order,e,110.67).comparison,'低于料值 2.67 金');
  assert.equal(orderQuote(null,e,72),null);
  assert.equal(orderQuote(order,e,72,null,false),null);
  assert.equal(orderQuote(order,{eligible:false},72),null);
});
test('a held advance reduces the outstanding balance once, never the full order value', () => {
  const o=ORDER_SLIPS.smallGuildDeposit;
  const e={eligible:true,total:144};
  const dep={orderId:o.orderId,status:'held',amount:35};
  const q=orderQuote(o,e,84,dep);
  assert.deepEqual([q.total,q.remaining,q.gap],[144,109,60]);
  assert.equal(orderQuote(o,e,84,{...dep,status:'refunded'}).remaining,144);
  assert.equal(orderQuote(o,e,84,{...dep,orderId:'other'}).remaining,144);
  assert.equal(orderQuote(ORDER_SLIPS.smallGuildBatch,{eligible:true,total:108},84,dep).paid,0);
});

test('bookmarks sort only learned plans and distinguish fit from missing stock', () => {
  const world = {materials:{iron:8,steel:1},notebook:{
    known:['basic_iron_sword','standard_steel_sword'],pinnedRecipeId:'basic_iron_sword',
  }};
  const initial = structuredClone(world);
  const [iron,steel] = bookPlans(world, ORDER_SLIPS.smallGuildBatch);
  assert.equal(iron.pinned,true);
  assert.equal(iron.fits,false);
  assert.deepEqual(iron.missing,[{id:'iron',qty:2}]);
  assert.equal(steel.suggested,true);
  assert.equal(steel.fits,true);
  assert.deepEqual(steel.missing,[{id:'steel',qty:1}]);
  assert.deepEqual(world,initial);
  world.notebook.pinnedRecipeId='swallow_return_blank';
  const list=bookPlans(world,ORDER_SLIPS.smallGuildBatch);
  assert.equal(list.length,2);
  assert.equal(list[0].id,'standard_steel_sword');
  assert.ok(list.every(r=>!r.pinned));
  assert.ok(bookPlans(world).every(r=>r.fits===null));
});

test('every order’s learned recommendation passes the actual ten-slot material check', () => {
  for(const order of Object.values(ORDER_SLIPS)){
    const world={materials:{},notebook:{known:[order.recommendedRecipeId]}};
    const [plan]=bookPlans(world,order);
    assert.equal(plan.fits,true,order.orderId);
    assert.equal(plan.slots.length,10);
    assert.equal(plan.missing.reduce((n,m)=>n+m.qty,0),10);
    world.materials={...plan.counts};
    assert.deepEqual(bookPlans(world,order)[0].missing,[]);
  }
});
