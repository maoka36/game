import { test, expect } from 'vitest';
import { direction, workshopGoal } from './guide.js';
import { grevenReply, keepLanternSketch, slipJournal, lanternSketch } from '../docs/collab/gemini/world/src/returned-slip.js';
import { ORDER_SLIPS } from '../docs/collab/gemini/world/src/forge-data.js';

function openedShop() {
  return {
    location:{area:'shop'}, smith:{licensed:true}, chapter1:{}, map:{}, settings:{},
    social:{smallGuild:{}}, lea:{state:'atShopCounter'}, forge:{lastForgeSnapshot:{itemId:'last'}},
    bran:{repaired:true,commission:{state:'delivered',epilogue:true}},
  };
}
test('the unsigned form only appears after the epilogue and never pre-reveals a contact', () => {
  const s=openedShop();
  const before=structuredClone(s);
  expect(slipJournal(s,{})).toContain('运钢单');
  expect(slipJournal(s,{})).not.toMatch(/梅芙|诺拉|绿灯/);
  expect(direction(s)).toContain('金狮公会');
  expect(s).toEqual(before);
  s.bran.commission.epilogue=false;
  expect(slipJournal(s,{})).toBe('');
  delete s.bran.commission;
  expect(slipJournal(s,{})).toBe('');
  expect(direction(s)).toContain('莉雅');
});
test('the paper remembers only a route actually accepted and a separate guarantee', () => {
  const s=openedShop();
  s.chapter1={grevenAsked:true,noraDeclined:true};
  expect(slipJournal(s,{})).not.toContain('slip-map');
  Object.assign(s.chapter1,{noraDeclined:false,noraDrawnMap:true,maeveMet:true,maeveDecision:'deferred'});
  expect(slipJournal(s,{})).toContain('slip-map');
  expect(slipJournal(s,{})).not.toContain('slip-pledge');
  s.chapter1.maeveDecision='guided_small_guild';
  s.social.smallGuild.smallOrderAccepted=true;
  expect(direction(s)).toContain('巡防单');
  const proof={patrolSword:{verified:false}};
  expect(slipJournal(s,proof)).toContain('另保');
  expect(slipJournal(s,proof)).not.toContain('签收');
  proof.patrolSword.verified=true;
  expect(slipJournal(s,proof)).toContain('哈克签收');
  expect(slipJournal(s,proof)).not.toContain('艾琳');
  proof.eileenSeenMatches=true;
  expect(slipJournal(s,proof)).toContain('艾琳');
  expect(slipJournal(s,proof)).toContain('担保人　＿＿＿＿');
});
test('no directions are drawn twice or animated for reduced motion', () => {
  expect(lanternSketch({},true)).toContain('tracing');
  for (const settings of [{skipAnim:true},{reduceFlash:true}]) expect(lanternSketch(settings,true)).not.toContain('tracing');
  expect(lanternSketch({})).not.toContain('tracing');
});
test('an order in hand takes priority and an otherwise correct but wrong grip is explained', () => {
  const s=openedShop();
  s.items={last:{kind:'sword',owner:'warehouse',formed:true,weight:16,steel:6,grip:'one'}};
  s.forge.activeOrderSlip=ORDER_SLIPS.heavyBreaker;
  expect(workshopGoal(s)).toContain('双手');
  s.forge.activeOrderSlip=ORDER_SLIPS.smallGuildBatch;
  Object.assign(s.items.last,{grip:'two',weight:12});
  expect(direction(s)).toContain('单手');
});
test('Nora can offer the sketch again without resetting the return trip or duplicating memories', () => {
  const s=openedShop();
  s.notebook={memories:[]};
  s.map.heard=[];
  s.chapter1.noraDeclined=true;
  keepLanternSketch(s);
  expect(s.map.targetLandmark.id).toBe('lanternAlley');
  expect(s.chapter1.noraDeclined).toBe(false);
  s.chapter1.maeveMet=true;
  s.map.targetLandmark={id:'capital',x:895};
  keepLanternSketch(s);
  expect(s.map.targetLandmark.x).toBe(895);
  expect(s.notebook.memories).toHaveLength(1);
  expect(s.map.heard).toEqual(['lanternAlley']);
});
test('a promise is recalled only after the patrol sword is verified', () => {
  expect(grevenReply('polite_wait',false)).not.toContain('艾琳');
  expect(grevenReply('firm_self',false)).not.toContain('艾琳');
  expect(grevenReply('polite_wait',true)).toContain('回执');
  expect(grevenReply('firm_self',true)).toContain('自己担');
});
