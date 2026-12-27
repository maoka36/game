// Standalone comparison of the three pricing entry points used at 455f6a2.
// Reads the game's actual rules. No browser, game state, or writes.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { computeBilletMetrics, evaluateCraftOrder } from '../../gemini/world/src/forge-rules.js';
import { ORDER_SLIPS, expandRecipeToSlots } from '../../gemini/world/src/forge-data.js';
import { FEATHER_ORDER_DEFAULT, evaluateFeatherOrder } from '../../gemini/world/src/pricing.js';

const fixtures = JSON.parse(readFileSync(new URL('../../feather.json', import.meta.url), 'utf8'));
const failures = [];
let total = 0;
function check(id, actual, expected) {
  total++;
  if (!isDeepStrictEqual(actual, expected)) failures.push({id, actual, expected});
}
function sword(counts, extra = {}) {
  const m = computeBilletMetrics(expandRecipeToSlots(counts));
  if (m.slotCount !== 10) throw Error('Expected ten slots');
  return {kind:'sword', owner:'warehouse', formed:true, weight:m.weight, steel:m.pureSteel,
    pureSteel:m.pureSteel, steelEquiv:m.steelEquiv, materialCounts:m.counts, handle:'leather', ...extra};
}
function result(r) { return [r.eligible, r.reason, r.total]; }
for (const {id,item,expected} of fixtures.cases) {
  check('fixture/'+id, evaluateFeatherOrder(fixtures.order,item),expected);
  check('counter/'+id, evaluateFeatherOrder(FEATHER_ORDER_DEFAULT,item),expected);
}
const alloy = sword({iron:4,featherSteel:3,mithril:3});
const ok = [true,'ok',138];
const no = reason => [false,reason,0];
const quotes = [
  ['budget',sword({iron:8,steel:2}),ok],
  ['swallow',sword({iron:3,steel:3,mithril:4}),ok],
  ['featherSteel',alloy,ok],
  ['under',sword({iron:5,featherSteel:2,mithril:3}),no('needSteel')],
  ['unfinished',{...alloy,formed:false},no('unformed')],
  ['consigned',{...alloy,owner:'consigned:guild'},no('reserved')],
  ['wearing',{...alloy,owner:'equipped:smith'},no('worn')],
  ['sold',{...alloy,owner:'sold:lea'},no('sold')]
];
for (const [id,item,expected] of quotes) {
  check('ticket/'+id, result(evaluateFeatherOrder(ORDER_SLIPS.whiteFeather,item)),expected);
  check('counter/'+id, result(evaluateFeatherOrder(FEATHER_ORDER_DEFAULT,item)),expected);
  check('craft/'+id, result(evaluateCraftOrder(ORDER_SLIPS.whiteFeather,item)),expected);
}
check('pure-required',result(evaluateCraftOrder(ORDER_SLIPS.heavyBreaker,
  sword({iron:4,steel:2,featherSteel:4}))),no('needSteel'));
check('gold-10',result(evaluateCraftOrder(ORDER_SLIPS.goldCollector,sword({gold:10}))),[true,'ok',580]);
check('gold-9',result(evaluateCraftOrder(ORDER_SLIPS.goldCollector,sword({gold:9,iron:1}))),no('needPureGold'));
console.log(JSON.stringify({total, failures},null,2));
if (failures.length) process.exitCode=1;
