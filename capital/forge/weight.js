// The order sets hard limits. The person carrying the sword can have a
// narrower preference. Neither estimate changes the order or the blade.
import { CHARACTER_COMFORT, MATERIALS_TABLE } from '../../docs/collab/gemini/world/src/forge-data.js';
import { MAX_LOSS, validCraft, weightOf } from '../../docs/collab/gemini/world/src/craft-rules.js';
import { computeWielderCombatProfile } from '../../docs/collab/gemini/world/src/forge-combat.js';

const round = n => Number(n.toFixed(2));

export function trialWeight(status, billet, craft) {
  const saved = status.stage === 'forging' && validCraft(craft) && craft.base === billet &&
    Number.isFinite(craft.loss) && craft.loss >= 0 && craft.loss <= MAX_LOSS;
  const weight = status.weight ?? (saved ? weightOf(craft) : billet);
  const loss = round(billet - weight);
  const { iron, steel } = status.suppliedCounts;
  const mix = '轻铁 '+iron+'×'+MATERIALS_TABLE.iron.weight+' ＋ 精钢 '+steel+'×'+MATERIALS_TABLE.steel.weight+' ＝ '+billet;
  const { min, max } = status.eileenComfort;
  const label = weight < min ? '艾琳举盾时觉得偏轻' : weight > max ? '艾琳举盾时觉得偏重' : '艾琳举盾时也趁手';
  const remaining = round(weight-min);
  return {
    weight,
    name: status.boundItem ? '成剑重' : saved ? '现重' : '坯重',
    instruction: saved ? '坯重 '+billet+'，已损耗 '+loss+'。'+
      (remaining<0 ? '比艾琳惯用的轻了 '+(-remaining)+'。' :
        remaining===0 ? '刚好趁手，尽量别再掉料。' : '再轻 '+remaining+' 就到艾琳惯用的下限了。') :
      mix+'。拨黑渣，留下裹铁的灰渣。回炉也会掉料。',
    result: '坯重 '+billet+'，损耗 '+loss+'，成剑重 '+weight+'。'+label+'。',
  };
}

// Report the actual change, including the last partial loss at the cap.
export function weightChange(c, before, order) {
  const now = weightOf(c), lost = round(before-now);
  if (lost<=0) return '分量没变。';
  const delta = '轻了 '+lost+'，';
  if (order?.minWeight && now < order.minWeight) return delta+'已低于订单下限 '+order.minWeight+'。';
  const user = CHARACTER_COMFORT[order?.wielderId];
  if (user && before>=user.comfortMin && now<user.comfortMin)
    return delta+'比'+user.name+'惯用的轻了。';
  return delta+'现在重 '+now+'。';
}

export function mixAdvice(m, order, verdict) {
  if (!order || !verdict) return '';
  if (verdict.eligible) {
    const spare = round(m.weight - (order.minWeight || 0));
    if (spare < MAX_LOSS) return spare === 0 ? '已到重量下限，再掉料就不能交。' :
      '还能轻 '+spare+'。再多掉料就低于订单下限了。';
    return '';
  }
  if (verdict.reason==='tooHeavy') {
    const excess=round(m.weight-order.maxWeight);
    const n=Math.ceil(excess);
    if (m.pureSteel-n >= (order.minSteel || 0) && !order.requirePureMaterial)
      return '超重 '+excess+'。退 '+n+' 份精钢换轻铁，坯重降到 '+round(m.weight-n)+'。';
    return '超重 '+excess+'。试着换入轻铁或秘银。';
  }
  if (verdict.reason==='tooLight') {
    const short=round(order.minWeight-m.weight);
    return '比下限轻 '+short+'。'+(m.counts.iron ? '试着把轻铁换成精钢。' : '换入更重的料。');
  }
  if (verdict.reason==='needSteel') {
    const have=order.acceptAlloySteelEquiv ? m.steelEquiv : m.pureSteel;
    const short=round(order.minSteel-have), n=Math.ceil(short);
    return '还缺 '+short+' 份'+(order.acceptAlloySteelEquiv?'钢当量':'精钢')+'。'+
      (m.counts.iron>=n ? '把 '+n+' 份轻铁换成精钢。' : '退掉杂料，换入精钢。');
  }
  return '';
}

export function deliveredFeel(blade, receipts) {
  if (!blade.owner?.startsWith('sold:')) return '';
  const receipt=receipts.find(r=>r.itemId===blade.itemId && blade.owner==='sold:'+r.buyerId);
  const user=CHARACTER_COMFORT[receipt?.wielderId];
  if (!user || !Number.isFinite(blade.weight)) return '';
  const profile=computeWielderCombatProfile(user.id,blade);
  const feel=blade.weight<user.comfortMin?'偏轻':blade.weight>user.comfortMax?'偏重':'趁手';
  return user.name+'惯用 '+user.comfortMin+'–'+user.comfortMax+'，这把'+feel+'。试挥约 '+profile.effectiveInterval.toFixed(2)+' 秒一剑。';
}
