import { beforeEach,afterEach,expect,test,vi } from 'vitest';
import { getWorldState as world, loadWorldState, mutateWorld } from '../../../docs/collab/gemini/world/src/state.js';
import { bendTail,returnVisit,keepsake } from './visitor.js';
import { finish } from '../road/progress.js';

let raw,full;
beforeEach(()=>{
  raw=null;full=false;
  vi.stubGlobal('window',{localStorage:{
    getItem(){return raw;},
    setItem(_,text){if(full)throw new Error('no room');raw=text;},
  }});
  loadWorldState();
  mutateWorld(s=>{
    s.nextBlade='roam';
    s.road={bell:{joint:'轻铁衬套'}};
    s.neighbors={};
    s.warehouseMaterials.iron=4;
  });
});
afterEach(()=>vi.unstubAllGlobals());

function deliver(buyerId){
  mutateWorld(s=>{
    const n=s.road.repeats=(s.road.repeats||0)+1;
    const orderId='order-route-'+n,ledgerId='r'+n;
    s.items[buyerId]={owner:'sold:'+buyerId,formed:true,weight:14};
    s.receipts.push({orderId,buyerId,itemId:buyerId,paidGold:39,ledgerId,receiptNo:'LD-'+n});
    s.ledger.push({id:ledgerId,kind:'order_delivery',refId:orderId,delta:39});
  });
}
test('先交长期单再招呼新人，之前的收据不能触发回访',()=>{
  deliver('hark');
  expect(finish('newcomer','introduce').ok).toBe(true);
  expect(returnVisit(world())).toBeUndefined();
  deliver('kane');
  const v=returnVisit(world());
  expect(v.line).toContain('街灯');
  expect(v.who).toBe('凯恩');
  expect(bendTail('order-route-1','clip').ok).toBe(false);
  expect(bendTail(v.id,'clip').ok).toBe(true);
  expect(keepsake(world()).summary).toContain('LD-2');
  deliver('roland');
  expect(keepsake(world()).summary).toContain('LD-3');
});
test('没有对应台账或剑归属不符，不凭空回访',()=>{
  finish('newcomer','teach');deliver('hark');
  mutateWorld(s=>{s.items.hark.owner='warehouse';});
  expect(returnVisit(world())).toBeUndefined();
  mutateWorld(s=>{s.items.hark.owner='sold:hark';s.ledger.at(-1).delta=19;});
  expect(returnVisit(world())).toBeUndefined();
});
test('回访可推迟，写盘失败可重试，燕尾钩不重复结算',()=>{
  expect(finish('newcomer','teach').ok).toBe(true);
  deliver('hark');deliver('kane');
  const v=returnVisit(world());
  expect(v.line).toContain('试刀');
  expect(v.who).toBe('哈克');
  full=true;
  expect(bendTail(v.id,'hook').ok).toBe(false);
  expect(returnVisit(world())).toEqual(v);
  full=false;
  expect(bendTail(v.id,'hook').ok).toBe(true);
  expect(bendTail(v.id,'clip').ok).toBe(false);
  expect(world().neighbors.bonds.luoan).toBe(1);
  expect(keepsake(world()).summary).toContain('重 14');
  expect(returnVisit(world())).toBeUndefined();
  expect(world().warehouseMaterials.iron).toBe(2);
});
