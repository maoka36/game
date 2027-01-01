import { BOIL, FORM, SEG_AT, lengthOf, shapeOf, strike } from '../../../docs/collab/gemini/world/src/craft-rules.js';
import { CHARACTER_COMFORT } from '../../../docs/collab/gemini/world/src/forge-data.js';

export function orderTip(order, m) {
  if ((m.counts.iron || 0) + (m.counts.steel || 0) !== 10) return '';
  switch (order?.wielderId) {
    case 'lea': return m.weight === order.maxWeight ? '莉雅左手拉缰。再加钢就重了，趁金黄入水更利。' : '';
    case 'bran': return '布兰得连劈几下石甲。剑腹留些厚度，耐久更高。';
    case 'eileen': {
      const { comfortMin, comfortMax } = CHARACTER_COMFORT.eileen;
      return '艾琳一手举盾，剑重 '+comfortMin+'–'+comfortMax+' 最趁手。回炉会掉料。';
    }
    default: return '';
  }
}

// Compare one light tap against the current blade before honing. A live
// bright fleck may be struck in the simulation, never in the real billet.
export function lastTap(c, metrics) {
  if (c.heat > BOIL) return {text:'白亮着入水会裂。轻敲厚处，让它暗一点。'};
  if (c.heat < .25 || c.cracks.length || c.spots.length) return;
  const excess = c.w.map((w,i)=>w-FORM[c.form].T[i]);
  const segment = excess.indexOf(Math.max(...excess));
  if (excess[segment] <= 0) return;
  const next = { ...c, luck:c.luck && {...c.luck} };
  strike(next, 0, SEG_AT[segment]*lengthOf(c), false);
  // Do not suggest losing a steam window or over-thinning the blade.
  if (next.heat < .25) return;
  const now = shapeOf(c,metrics), then = shapeOf(next,metrics);
  if (!now.formed || then.fit <= now.fit ||
      Math.round(then.finalSharpness) >= Math.round(now.finalSharpness) ||
      Math.round(then.finalToughness) <= Math.round(now.finalToughness)) return;
  return { segment, text:'现在入水更利。轻点'+['剑根','剑腹','剑尖'][segment]+'再入水，更韧。' };
}

export function finishTip(item, metrics, wishes) {
  const change = n => n > 0 ? '+' + n : n === 0 ? '不变' : String(n);
  const delta = key => change(+(item[key]-metrics[key]).toFixed(2));
  // Special designs can adjust sharpness at the last rivet. Score the same
  // rounded wish as the bench, but take the value from the finished item.
  const stats = wishes.map(w => {
    if (w.key !== 'sharp') return w;
    const now = Math.round(item.sharpness);
    return {...w, now, ok:now>=w.goal};
  });
  return {stats, text:'跟剑坯比，锋利度'+delta('sharpness')+'，韧性'+delta('toughness')+'。'};
}
