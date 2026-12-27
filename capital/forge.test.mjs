import { test } from 'vitest';
import assert from 'node:assert/strict';
import { ALLOY_RESEARCH_TABLE, TEN_SLOT_SAMPLES } from '../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics } from '../docs/collab/gemini/world/src/forge-rules.js';
import { learnedRecipe, describeRecipe, discoveredMaterials } from '../docs/collab/gemini/world/src/recipe-book.js';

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
