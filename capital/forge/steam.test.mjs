import { expect, test } from 'vitest';
import * as C from '../../docs/collab/gemini/world/src/craft-rules.js';
import { commissionMetrics } from '../../docs/collab/gemini/world/src/bran-commission.js';
import { BRAN_FIRST_ORDER } from '../../docs/collab/gemini/world/src/forge-data.js';

const metrics = commissionMetrics();
function billet(heat=.52) {
  const c = C.newCraft({metrics,profileId:BRAN_FIRST_ORDER.profileId});
  C.pour(c);
  return Object.assign(c,{w:[...C.FORM.broad.T],heat,spots:[]});
}
test('a tap and a fast downward swipe keep the standard treatment',()=>{
  const c=billet(), copy=structuredClone(c);
  expect(C.quenchBlade(c)).toBe(true);
  C.quenchBlade(copy,5);
  expect(c).toEqual(copy);
  expect(c.quench).toEqual({heat:.52,boil:false});
});
test('fine steam rewards one precise pull. A premature or overdue release never ruins an order',()=>{
  const result = ticks=>{
    const c=billet();
    C.quenchBlade(c,ticks);
    const copy=JSON.parse(JSON.stringify(c));
    expect(C.validCraft(copy)).toBe(true);
    return C.marksOf(copy);
  };
  const base=result(), good=result(C.STEAM_START);
  expect(good.sharp).toBeCloseTo(base.sharp+1);
  expect(good.tough).toBeCloseTo(base.tough+1);
  expect(result(C.STEAM_END)).toEqual(good);
  expect(result(C.STEAM_START-1)).toEqual(base);
  expect(result(C.STEAM_END+1)).toEqual(base);
});
test('a precise pull cannot repair overheated or cold steel or bypass shaping',()=>{
  for (const heat of [.17,.98]) {
    const a=billet(heat), b=billet(heat);
    C.quenchBlade(a,42);C.quenchBlade(b);
    expect(C.marksOf(a)).toEqual(C.marksOf(b));
    if(heat>.86) expect(a.quench.boil).toBe(true);
  }
  const c=billet(.15);
  Object.assign(c,{w:[...C.BASE],cracks:[{u:.2,t:.5}],reheats:C.MAX_REHEATS});
  expect(C.quenchBlade(c,38)).toBe(false);
  expect(C.hammerHint(c).key).toBe('dead');
});
test('the ticket checks the full interval even for a light sword that is too light or a heavy sword that is too heavy',()=>{
  for(const id of ['light','armorPiercer']) {
    for(const [min,max] of [[15,17],[17,18],[11,15],[16,16]]) {
      const wants=C.wishesOf(metrics,{minWeight:min,maxWeight:max},id);
      const weight=C.wishStatus(billet(),metrics,wants).find(w=>w.key==='weight');
      expect(weight.range).toBe(min+'–'+max);
      expect(weight.ok).toBe(16>=min&&16<=max);
    }
  }
});
