import { expect, test } from 'vitest';
import { deliveredFeel, mixAdvice, trialWeight, weightChange } from './weight.js';
import { ORDER_SLIPS } from '../../docs/collab/gemini/world/src/forge-data.js';
import { newCraft, reheat, weightOf } from '../../docs/collab/gemini/world/src/craft-rules.js';
import { getTrialStatus } from '../../docs/collab/gemini/world/src/second-commission.js';
import { patrolSupplyMetrics } from '../../docs/collab/gemini/world/src/patrol-supply.js';
import { measure, recommend } from '../next-blade/workshop/model.js';

const patrol=ORDER_SLIPS.smallGuildBatch;
const billet=patrolSupplyMetrics();

test('patrol scale separates supply, saved draft and actual delivered weight',()=>{
  const status={...getTrialStatus(),stage:'accepted'};
  const c=newCraft({metrics:billet});
  const start=trialWeight(status,billet.weight,c);
  expect(start.name).toBe('坯重');
  expect(start.instruction).toContain('8×1 ＋ 精钢 2×2 ＝ 12');
  for(const now of [11.4,10.8]){
    const before=weightOf(c);
    c.heat=.4;
    expect(reheat(c)).toBe(true);
    const scale=trialWeight({...status,stage:'forging'},billet.weight,c);
    expect(scale.name).toBe('现重');
    expect(scale.weight).toBe(now);
    expect(weightChange(c,before,patrol)).toContain(now<11?'艾琳':'11.4');
  }
  const ready=trialWeight({...status,stage:'ready',weight:10.8,boundItem:{}},billet.weight,null);
  expect(ready.result).toContain('损耗 1.2');
  expect(ready.result).toContain('偏轻');
  expect(trialWeight({...status,stage:'forging'},billet.weight,{base:12,loss:NaN}).weight).toBe(12);
  expect(trialWeight(status,billet.weight,c).weight).toBe(12);
});

test('loss message uses the actual cap and warns when a delivery would be too light',()=>{
  const c={base:11,loss:2};
  expect(weightChange(c,9.1,ORDER_SLIPS.smallGuildDeposit)).toContain('轻了 0.1，已低于订单下限 10');
  expect(weightChange(c,9,patrol)).toContain('没变');
});

test('mix advice follows steel and weight checks, including when the rack can supply a legal swap',()=>{
  const order=ORDER_SLIPS.whiteFeather;
  function hint(n,o=order) {
    const m=recommend(o);
    m.slots=[...Array(n).fill('steel'),...Array(10-n).fill('iron')];
    const {metrics,verdict}=measure(m,{steel:10,iron:10},o);
    return mixAdvice(metrics,o,verdict);
  }
  expect(hint(2)).toBe('');
  expect(hint(1)).toContain('还缺 1');
  expect(hint(0)).toContain('把 2 份轻铁换成精钢');
  expect(hint(4)).toContain('退 2 份精钢换轻铁，坯重降到 12');
  expect(hint(1,ORDER_SLIPS.heavyBreaker)).toContain('比下限轻 3');
  expect(hint(4,ORDER_SLIPS.heavyBreaker)).toContain('重量下限');
  expect(hint(5,ORDER_SLIPS.heavyBreaker)).toContain('还能轻 1');
});

test('rack only describes the named wielder on a matching sale receipt',()=>{
  const blade={weight:11.4,itemId:'sword',owner:'sold:hark',handle:'wood'};
  const receipts=[{itemId:'sword',buyerId:'hark',wielderId:'eileen'}];
  expect(deliveredFeel(blade,receipts)).toContain('艾琳惯用 11–15，这把趁手。试挥约 0.93 秒一剑');
  expect(deliveredFeel({...blade,handle:'leather'},receipts)).toContain('0.88 秒');
  expect(deliveredFeel({...blade,itemId:'other'},receipts)).toBe('');
  expect(deliveredFeel({...blade,owner:'sold:bran'},receipts)).toBe('');
  expect(deliveredFeel({...blade,owner:'warehouse'},receipts)).toBe('');
});
