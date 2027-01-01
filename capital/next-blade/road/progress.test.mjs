import { pages } from './memories.js';
import { beforeEach, afterEach, expect, test, vi } from 'vitest';
import { getWorldState as world, loadWorldState, mutateWorld, verifyCashInvariant } from '../../../docs/collab/gemini/world/src/state.js';
import { regularOrder, supplyLeader } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { applyItemDestination } from '../../../docs/collab/gemini/world/src/forge-tx.js';
import { available, buy, finish, guardJob, newGuest, introduceLea, counterOrders, nextStop, onBench, refillCost, write } from './progress.js';

let value, full;
beforeEach(()=>{
  value = null; full = false;
  vi.stubGlobal('window',{localStorage:{
    getItem(){return value;},
    setItem(k,v){if(full)throw new Error('No room');value=v;},
  }});
  loadWorldState();
  mutateWorld(s=>{
    s.nextBlade='roam';
    Object.assign(s.warehouseMaterials,{iron:15,steel:5,copper:2});
  });
});
afterEach(()=>vi.unstubAllGlobals());

const step=()=>nextStop(world())[0];
const ok=(key,value=true)=>expect(finish(key,value).ok,key).toBe(true);
const no=(key,value=true)=>expect(finish(key,value).ok,key).toBe(false);
const signed={step:'cast',alloy:[2,3,1],joint:'分段连接',attempts:1};
function toHall(){
  ok('mill','iron');
  expect(step()).toBe(3);
  write((s,r)=>{ r.delay=true; });
  expect(step()).toBe(4);
  no('waybill','stamp');
  ok('prop');
  mutateWorld(s=>{s.westCart.cleared=true;});
  expect(step()).toBe(5);
  ok('waybill','lamp');expect(step()).toBe(6);
  ok('rubbing','mithril');expect(step()).toBe(7);
}
test('no early sales, time travel, forged signatures or duplicate payments',()=>{
  no('rubbing','borrow');no('signal');no('contract','lion');no('bell',signed);
  no('newcomer','teach');no('brace');no('repair');
  expect(available(world(),'goldCollector')).toBe(false);
  expect(regularOrder(world())).toBeNull();
  mutateWorld(s=>{s.nextBlade='done';});
  no('mill','loan');expect(buy('iron',1).ok).toBe(false);
});
test.each([['loan',48],['copper',65],['iron',65]])('Mira and old button: %s', (mode,pay)=>{
  const {gold,materials}=world();
  const ironPrice=refillCost(world(),'iron');
  ok('mill',mode);no('mill',mode);
  loadWorldState();
  expect(world().gold).toBe(gold+pay);
  expect(world().village.copperButtonFound).toBe(true);
  expect(world().materials.iron).toBe(materials.iron-Number(mode==='iron'));
  expect(world().materials.steel).toBe(materials.steel+6);
  expect(world().materials.copper).toBe(materials.copper+4-Number(mode==='copper'));
  ok('prop');no('prop');
  mutateWorld(s=>{s.westCart.cleared=true;});
  expect(refillCost(world(),'iron')).toBe(ironPrice-1);
  const prev=world().gold;
  expect(buy('iron',2).ok).toBe(true);
  expect(world().gold).toBe(prev-2*(ironPrice-1));
  expect(buy('gold',-1).ok).toBe(false);
  expect(verifyCashInvariant().ok).toBe(true);
});
test.each([['lion',80,130],['lamp',-30,310],['trade',0,245]])('the %s contract survives reload and pays once', (mode,advance,payout)=>{
  toHall();
  no('contract','lamp');
  write(s=>{s.neighbors.guild='lamp';});
  const start=world().gold;
  ok('contract',mode);no('contract',mode);loadWorldState();
  expect(world().gold).toBe(start+advance);expect(step()).toBe(8);
  no('signal',{step:'signal',supplies:['water','water']});
  ok('signal',{step:'signal',supplies:['water','shaft']});expect(step()).toBe(9);
  no('pump',{step:'pump',strokes:1});
  ok('pump',{step:'pump',strokes:4});expect(step()).toBe(10);
  no('bell',{...signed,alloy:[6,0,0]});
  ok('bell',signed);no('bell',signed);expect(step()).toBe(11);
  ok('newcomer','teach');no('newcomer','introduce');loadWorldState();
  expect(step()).toBe(12);expect(world().guild.rank).toBe('S');
  expect(world().gold).toBe(start+advance+payout);
  expect(verifyCashInvariant().ok).toBe(true);
  expect(world().road.signature).toBe(world().smith.name);
});
test('no fictional guard damage or repair on the wrong weapon',()=>{
  toHall();
  write(s=>{s.lea.deliveredItemId='mySword';s.items.mySword={itemId:'mySword',damagedGuard:true};});
  expect(guardJob()).toBe(false);no('repair');
  write(s=>{Object.assign(s.westCart,{escortActual:'lea',escortWeaponId:'mySword'});});
  expect(guardJob()).toBe(true);ok('repair');no('repair');
  expect(guardJob()).toBe(false);expect(world().items.mySword.damagedGuard).toBe(false);
  ok('brace');no('brace');
  expect(world().social.armorItems.at(-1).def).toBe(4);
});
test('a failed write spends neither metal nor wages',()=>{
  const {gold,materials}=world();
  full=true;
  no('mill','iron');
  expect(world().gold).toBe(gold);expect(world().materials).toEqual(materials);
  expect(step()).toBe(2);
});
test('late membership counts, long orders rotate only on a unique signed sale',()=>{
  write((s,r)=>{r.bell=signed;r.newcomer='introduce';s.neighbors.finn=true;s.social.smallGuild.bigGuildCoopDone=true;});
  expect(supplyLeader(world())).toBe(false);
  write(s=>{s.neighbors.guild='lamp';});
  expect(supplyLeader(world())).toBe(true);
  for(const [i,buyer] of ['hark','kane','roland','hark'].entries()){
    write((s,r)=>{r.ticket='regular';});
    const order=onBench(world()),gold=world().gold;
    expect(order.buyerId).toBe(buyer);expect(order.bonus).toBe(12);
    const itemId='sw-forged-example'+i;
    mutateWorld(s=>{s.items[itemId]={itemId,kind:'sword',owner:'warehouse',formed:true,profileId:'light',
      label:'钢剑',grip:order.grip,weight:order.grip==='two'?16:12,pureSteel:4,steelEquiv:4,handle:'wood'};});
    const deliver=orderId=>applyItemDestination(itemId,'deliver:order',{orderId});
    expect(deliver('order-route-20').ok).toBe(false);
    expect(deliver(order.orderId).ok).toBe(true);
    expect(deliver(order.orderId).ok).toBe(false);
    loadWorldState();
    expect(world().gold).toBe(gold+order.baseGold);
    expect(world().items[itemId].owner).toBe('sold:'+buyer);
    expect(world().road.repeats).toBe(i+1);
    expect(world().road.ticket).toBeUndefined();
    expect(verifyCashInvariant().ok).toBe(true);
  }
});

test('notebook only reveals evidence the smith has found, and keeps payment and escort history',()=>{
  expect(pages(world()).map(p=>p.seal)).toEqual(['炉']);
  ok('mill','loan');
  expect(pages(world())[0].text).not.toContain('末三位');
  write((s,r)=>{s.westCart.cleared=true;s.westCart.escortActual='bran';r.delay=true;});
  ok('waybill','stamp');ok('rubbing','borrow');
  expect(pages(world()).map(p=>p.seal)).toEqual(['井','驿','桥','麦','炉']);
  expect(pages(world())[2].text).toContain('布兰');
  expect(pages(world())[3].text).toContain('末三位');
  ok('contract','trade');
  expect(pages(world())[0].text).toContain('245 金');
  ok('signal',{step:'signal',supplies:['water','shaft']});
  ok('pump',{step:'pump',strokes:4});ok('bell',signed);ok('newcomer','introduce');
  loadWorldState();
  const snap=JSON.stringify(world());
  const history=pages(world());
  expect(history[0].text).toContain('街灯');
  expect(history[1].text).toContain('245 金');
  expect(JSON.stringify(world())).toEqual(snap);
});

test('初访写不进手记时可以重试。见过客人不会自动接单、收钱或增加好感',()=>{
  mutateWorld(s=>{Object.assign(s.location,{area:'shop',x:240,y:428});});
  expect(newGuest(world())).toBe(true);
  const before=structuredClone(world());
  full=true;
  expect(introduceLea().ok).toBe(false);
  expect(world()).toEqual(before);
  full=false;
  expect(introduceLea().ok).toBe(true);
  expect(introduceLea().ok).toBe(false);
  expect(write(s=>{s.neighbors.finn=true;s.westCart.cleared=true;}).ok).toBe(true);
  loadWorldState();
  const s=world();
  expect(s.neighbors.reins).toEqual({notebook:false,late:false});
  expect(s.neighbors.lea).toBeFalsy();
  expect(s.neighbors.bonds?.lea).toBeFalsy();
  expect(s.lea.orderAccepted).toBeFalsy();
  expect(s.gold).toBe(before.gold);
  expect(s.receipts).toEqual(before.receipts);
  expect(s.materials).toEqual(before.materials);
  expect(pages(s).filter(x=>x.seal==='缰')).toHaveLength(1);
  expect(onBench(s)).toBeNull();
});

test('柜台只列出可接的单，收过的单与老存档见过的客人不会重来',()=>{
  const s=structuredClone(world());
  s.location.area='shop';
  s.neighbors={};
  s.social.smallGuild.depositUnlocked=true;
  expect(counterOrders(s)).toEqual(['whiteFeather','heavyBreaker']);
  s.neighbors.guild='ally';
  expect(counterOrders(s)).toContain('smallGuildDeposit');
  s.social.smallGuild.depositUnlocked=false;
  expect(counterOrders(s)).not.toContain('smallGuildDeposit');
  s.road={ticket:'heavyBreaker'};
  s.neighbors.lea=true;
  expect(newGuest(s)).toBe(false);
  expect(onBench(s).slipKey).toBe('heavyBreaker');
  s.receipts.push({orderId:onBench(s).orderId});
  expect(counterOrders(s)).toEqual(['whiteFeather']);
  expect(onBench(s).slipKey).toBe('whiteFeather');
  delete s.neighbors.lea;
  s.lea.orderAccepted=true;
  expect(newGuest(s)).toBe(false);
  s.lea.orderAccepted=false;
  s.lea.deliveredItemId='old';
  expect(newGuest(s)).toBe(false);
  expect(counterOrders(s)).toEqual([]);
});

test.each(['ropeCut','cleared'])('割绳后才见莉雅只谈下趟车，保留原来的护送者 · %s',flag=>{
  write(s=>{
    Object.assign(s.location,{area:'shop',x:240,y:428});
    s.neighbors.finn=true;
    s.village.windmillFixed=true;
    Object.assign(s.westCart,{[flag]:true,escortActual:'bran'});
  });
  expect(introduceLea().ok).toBe(true);
  expect(world().neighbors.reins).toEqual({notebook:true,late:true});
  expect(world().westCart.escortActual).toBe('bran');
  expect(step()).toBe(flag==='ropeCut'?4:5);
});
