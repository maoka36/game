import { expect, test } from 'vitest';
import * as C from '../../../docs/collab/gemini/world/src/craft-rules.js';
import { ORDER_SLIPS, expandRecipeToSlots } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { computeBilletMetrics, evaluateCraftOrder } from '../../../docs/collab/gemini/world/src/forge-rules.js';
import { recommend } from './model.js';
import { finishPattern } from './research.js';
import { finishTip, lastTap, orderTip } from './temper.js';

function prepared(order) {
  const mix = recommend(order), metrics = computeBilletMetrics(mix.slots);
  const c = C.newCraft({ ...mix, metrics, seed:5 });
  c.up = []; c.deep = []; C.pour(c);
  const light = mix.profileId === 'light';
  Object.assign(c, light ? { w:[9.57,12.97,7.62], heat:.795 } : { w:[18.09,15.67,10.89], heat:.48 });
  return { c, metrics };
}

for (const [slip, part, name] of [['whiteFeather',2,'莉雅'], ['heavyBreaker',0,'布兰']]) {
  test(slip+' suggests a real light blow only when the player can see the tradeoff', () => {
    const order = ORDER_SLIPS[slip], { c, metrics } = prepared(order);
    expect(orderTip(order,metrics)).toContain(name);
    c.luck = { t:C.SEG_AT[part], u:0, hp:1, out:false };
    const other = structuredClone(c);
    expect(lastTap(c,metrics).segment).toBe(part);
    expect(c).toEqual(other);
    expect(C.strike(other,0,C.SEG_AT[part]*C.lengthOf(other),false)).toBe('luck-out');
    expect(other.heat).toBeGreaterThanOrEqual(.25);
    function resolve(blank) {
      expect(C.quenchBlade(blank)).toBe(true);
      blank.edge.fill(1);
      C.startFit(blank,metrics);
      for (let i=0;i<3;i++) C.dropPart(blank,0);
      const t = C.shapeOf(blank,metrics);
      const verdict = evaluateCraftOrder(order, {
        kind:'sword', owner:'warehouse', formed:t.formed, grip:blank.form==='broad'?'two':'one', weight:t.finalWeight,
        steelEquiv:metrics.steelEquiv, pureSteel:metrics.pureSteel, handle:blank.handle,
      });
      expect(verdict.eligible).toBe(true);
      return t;
    }
    const a = resolve(c), b = resolve(other);
    expect(b.fit).toBeGreaterThan(a.fit);
    expect(b.finalWeight).toEqual(a.finalWeight);
    expect(Math.round(b.finalSharpness)).toBeLessThan(Math.round(a.finalSharpness));
    expect(Math.round(b.finalToughness)).toBeGreaterThan(Math.round(a.finalToughness));
  });
}

test('keep guidance for a hot or cold blade, flaws and a finished outline', () => {
  const { c, metrics } = prepared(ORDER_SLIPS.whiteFeather);
  expect(lastTap({...c,heat:C.BOIL+.01},metrics).text).toContain('裂');
  for (const patch of [{heat:.31}, {heat:.13}, {spots:[{}]}, {cracks:[{}]}, {w:[10,12.5,6]}, {w:[10.1,12.5,6]}, {w:C.BASE}])
    expect(lastTap({...c,...patch},metrics)).toBeUndefined();
  expect(orderTip(null,metrics)).toBe('');
  expect(orderTip(ORDER_SLIPS.smallGuildDeposit,metrics)).toContain('艾琳');
  expect(orderTip(ORDER_SLIPS.whiteFeather,computeBilletMetrics(expandRecipeToSlots({iron:7,steel:2,mithril:1})))).toBe('');
});

test('the final rivet compares real pattern-adjusted stats to the original billet', () => {
  const { c } = prepared(ORDER_SLIPS.heavyBreaker);
  const metrics = computeBilletMetrics(expandRecipeToSlots({iron:2,redCopperSteel:4,steel:4}));
  Object.assign(c,{ridge:true,handle:'wood',guard:'standard',base:metrics.weight});
  C.quenchBlade(c);
  c.edge.fill(1);
  const raw = C.shapeOf(c,metrics);
  const { technique:t, workshopPattern } = finishPattern(c,metrics,raw);
  expect(workshopPattern.patternId).toBe('red_weir');
  const wishes = C.wishStatus(c,metrics,C.wishesOf(metrics,null,c.profileId));
  const item = {sharpness:t.finalSharpness,toughness:t.finalToughness};
  const tip = finishTip(item,metrics,wishes);
  expect(tip.stats[0].now).toBe(Math.round(t.finalSharpness));
  expect(tip.stats[0].now).not.toEqual(wishes[0].now);
  expect(tip.stats[0].ok).toBe(tip.stats[0].now >= wishes[0].goal);
  expect(tip.stats.slice(1)).toEqual(wishes.slice(1));
  expect(finishTip({sharpness:25.2,toughness:18.3},{sharpness:24,toughness:22},wishes).text)
    .toContain('锋利度+1.2，韧性-3.7');
});
