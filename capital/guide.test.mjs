import assert from 'node:assert/strict';
import { test } from 'vitest';
import { direction, workshopGoal } from './guide.js';
import { latestMatchingBlade } from '../docs/collab/gemini/world/src/forge-rules.js';
import { ORDER_SLIPS } from '../docs/collab/gemini/world/src/forge-data.js';

const slip = ORDER_SLIPS.smallGuildBatch;
function setup() {
  return {
    smith:{licensed:true}, location:{area:'shop'}, map:{}, social:{smallGuild:{}}, chapter1:{},
    forge:{activeOrderSlip:slip,orderStates:{},lastForgeSnapshot:{itemId:'sw-forged-new'}},
    items:{'sw-shelf-plain':sword(0),'sw-forged-new':sword(2)},
  };
}
function sword(forgeSeq) {return {kind:'sword',owner:'warehouse',forgeSeq,steel:2,weight:12,formed:true};}

test('recommend only a qualifying handmade warehouse sword and prefer the last eligible one', () => {
  const s=setup();
  const last=s.items['sw-forged-new'];
  const prior=s.items['sw-forged-prior']=sword(1);
  assert.equal(latestMatchingBlade(slip,s.items),last);
  for (const owner of ['equipped:smith','equipped:bran','consigned:guild','sold:hark']) {
    last.owner=owner;
    assert.equal(latestMatchingBlade(slip,s.items),prior);
  }
  prior.formed=false;
  assert.equal(latestMatchingBlade(slip,s.items),undefined);
  assert.match(direction(s),/照票配料/);
});
test('correct the real mismatch instead of directing every forged item to checkout', () => {
  const s=setup(), latest=s.items['sw-forged-new'];
  assert.match(direction(s),/剑已合格/);
  latest.weight=16;
  assert.match(direction(s),/太重/);
  latest.weight=8;
  assert.match(direction(s),/太轻/);
  latest.weight=12;
  latest.steel=0;
  assert.match(direction(s),/钢不足/);
  latest.steelEquiv=1;
  assert.match(direction(s),/剑已合格/);
  s.forge.draftState={phase:'anvil'};
  assert.match(direction(s),/接着锻打/);
  s.forge.draftState.phase='stamp';
  assert.match(direction(s),/检查剑坯/);
  s.forge.draftState=null;
  s.forge.orderStates[slip.orderId]='settled';
  assert.equal(workshopGoal(s),'');
});
test('first walk, referral and patrol lead to different next steps without marking progress', () => {
  const s=setup();
  s.forge.activeOrderSlip=null;
  assert.match(direction(s),/金狮公会/);
  s.location={area:'capital',x:650,y:400};
  assert.match(direction(s),/向右/);
  assert.deepEqual(s.chapter1,{});
  s.location.area='shop';
  s.social.smallGuild.smallOrderAccepted=true;
  assert.match(direction(s),/巡防单/);
  s.social.smallGuild.smallOrderDone=true;
  assert.match(direction(s),/广场/);
});

test('Eileen can still be east of the player along the southern patrol', () => {
  const s = setup();
  s.map.targetLandmark = { id: 'eileenPatrol' };
  s.location = { area: 'capital', x: 915.632, y: 570, streetSide: 'front' };
  for (const x of [915.632, 984, 1003.6]) {
    s.location.x = x;
    assert.equal(direction(s), '艾琳在广场南侧巡逻');
  }
  s.location.x = 1100;
  assert.equal(direction(s), '往左下去广场');
});
