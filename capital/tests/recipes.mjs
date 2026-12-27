// Run with the path to a clean e376475 tree to compare all order-insensitive billets.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { PLAYABLE_MATERIAL_IDS as ids } from '../../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics, checkHiddenPatternDiscovery } from '../../docs/collab/gemini/world/src/forge-rules.js';
const base = process.argv[2];
if (!base) throw new Error('A separate baseline checkout is required.');
const original = await import(pathToFileURL(resolve(base,'docs/collab/gemini/world/src/forge-rules.js')));
const qualify = (fn,metrics) => Boolean(fn({metrics,technique:{formed:true,finalWeight:metrics.weight},keepRidge:true,guardFold:'inward'}));
const totals={checked:0,changed:0,before:0,after:0,gained:0,lost:0,examples:[]};
const slots=[];
function visit(from) {
  if (slots.length<10) {
    for(let i=from;i<ids.length;i++) {
      slots.push(ids[i]);
      visit(i);
      slots.pop();
    }
    return;
  }
  const a=original.computeBilletMetrics(slots);
  const b=computeBilletMetrics(slots);
  totals.checked++;
  for (const k of ['weight','steelTwelfths','steelEquiv','pureSteel']) assert.equal(a[k],b[k]);
  const changes=['sharpness','toughness','materialCost'].some(k=>a[k]!==b[k]);
  if (changes) { totals.changed++; assert.ok(b.counts.featherSteel); }
  const before=qualify(original.checkHiddenPatternDiscovery,a);
  const after=qualify(checkHiddenPatternDiscovery,b);
  if (before) totals.before++;
  if (after) totals.after++;
  if (before!==after) {
    totals[after?'gained':'lost']++;
    if(totals.examples.length<4) totals.examples.push({counts:b.counts,old:[a.sharpness,a.toughness],now:[b.sharpness,b.toughness]});
  }
}
visit(0);
assert.equal(totals.checked,43758);
console.log(JSON.stringify(totals,null,2));
