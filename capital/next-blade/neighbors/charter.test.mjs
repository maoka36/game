import { afterEach,beforeEach,expect,test,vi } from 'vitest';
import { getWorldState as world, loadWorldState, mutateWorld, verifyCashInvariant } from '../../../docs/collab/gemini/world/src/state.js';
import { applyItemDestination } from '../../../docs/collab/gemini/world/src/forge-tx.js';
import { regularOrder } from '../../../docs/collab/gemini/world/src/forge-data.js';
import { bond, part } from './life.js';
import { courtProgress, signCourt, settleCourt, helpTown, breadReady, bridgeStory, mineStory } from './charter.js';
import { atHome, household, table, shareTable } from './home.js';
import { write } from '../road/progress.js';

let raw,full;
beforeEach(()=>{
  raw=null;full=false;
  vi.stubGlobal('window',{localStorage:{
    getItem(){return raw;},
    setItem(_,text){if(full)throw new Error('no room');raw=text;},
  }});
  loadWorldState();
  mutateWorld(s=>{s.nextBlade='roam';Object.assign(s.warehouseMaterials,{iron:5,copper:4,steel:1});});
});
afterEach(()=>vi.unstubAllGlobals());

test('旧存档不自动入会、付钱、同住或解锁回访',()=>{
  const s=world(),start=s.gold;
  expect(courtProgress(s)).toBeUndefined();
  expect(table(s)).toBeUndefined();
  for(const action of [()=>helpTown('breadRun','make'),()=>helpTown('pitLamp','share'),()=>signCourt('joint'),settleCourt])
    expect(action().ok).toBe(false);
  expect(s.gold).toBe(start);
  expect(s.neighbors).toBeUndefined();
});

function prepare(guild='lamp'){
  return write((s,r)=>{
    r.bell={step:'cast'}; r.newcomer='teach';
    s.lea.deliveredItemId='sw-forged-escort';
    s.social.smallGuild.bigGuildCoopDone=true;
    Object.assign(s.neighbors,{guild,lion:true,chair:guild,finn:true});
  });
}
function deliver(){
  const order=regularOrder(world()),itemId='sw-forged-demo-'+order.orderId;
  mutateWorld(s=>{s.items[itemId]={itemId,kind:'sword',formed:true,owner:'warehouse',profileId:'light',label:'新钢剑',
    grip:order.grip,weight:order.grip==='two'?16:12,pureSteel:4,steelEquiv:4,handle:'wood'};});
  const tx=applyItemDestination(itemId,'deliver:order',{orderId:order.orderId});
  expect(tx.ok).toBe(true);
  return itemId;
}
test.each([['lamp','lamp',78,0],['lamp','joint',36,2],['ally','joint',36,2]])('街灯 %s 签 %s，三张真实签收之后才另付调度费', (guild,mode,fee,extra)=>{
  prepare(guild);
  const first=deliver(), steel=world().materials.steel;
  if(guild==='ally')expect(signCourt('lamp').ok).toBe(false);
  expect(signCourt(mode).ok).toBe(true);
  expect(signCourt('joint').ok).toBe(false);
  expect(world().materials.steel).toBe(steel+extra);
  for(let i=0;i<3;i++){
    loadWorldState();
    const c=courtProgress(world());
    expect(c.route[0].serial).toBe(2);
    expect(c.count).toBe(i);
    expect(settleCourt().ok).toBe(false);
    deliver();
  }
  const before=world().gold;
  expect(courtProgress(world()).route.map(e=>e.order.buyerId)).toEqual(['kane','roland','hark']);
  expect(world().items[first].owner).toBe('sold:hark');
  const last=world().receipts.at(-1),copy=structuredClone(last);
  mutateWorld(s=>{s.receipts.at(-1).paidGold=99;});
  expect(settleCourt().ok).toBe(false);
  mutateWorld(s=>{Object.assign(s.receipts.at(-1),copy);});
  full=true; expect(settleCourt().ok).toBe(false);
  expect(world().gold).toBe(before);
  full=false;
  expect(settleCourt().ok).toBe(true);
  loadWorldState();
  expect(courtProgress(world()).paid).toBe(true);
  expect(world().gold).toBe(before+fee);
  expect(settleCourt().ok).toBe(false);
  expect(world().receipts).toHaveLength(4);
  expect(verifyCashInvariant().ok).toBe(true);
});
test('收据和会长认可都有前置，写入失败不赠料',()=>{
  prepare('ally');
  write(s=>{delete s.neighbors.lion;});
  expect(signCourt('joint').ok).toBe(false);
  write(s=>{s.neighbors.lion=true;});
  const steel=world().materials.steel;
  full=true;
  expect(signCourt('joint').ok).toBe(false);
  expect(world().materials.steel).toBe(steel);
  expect(world().neighbors.court).toBeUndefined();
});

test.each([['lea','莉雅','borrow','样件'],['bran','布兰','mithril','秘银'],['smith','你护车','borrow','样件']])('回访记得 %s 押车和井下工艺', (escort,name,rubbing,tool)=>{
  write((s,r)=>{Object.assign(s.westCart,{cleared:true,escortActual:escort});s.village.windmillFixed=true;r.rubbing=rubbing;});
  const s=world(),{gold,materials}=s;
  expect(bridgeStory(s)).toContain(name);
  expect(mineStory(s)).toContain(tool);
  expect(helpTown('pitLamp','make').ok).toBe(false);
  write(s=>{s.neighbors.lit=true;});
  full=true;
  expect(helpTown('breadRun','make').ok).toBe(false);
  expect(s.materials.iron).toBe(materials.iron);
  full=false;
  expect(helpTown('breadRun','make').ok).toBe(true);
  expect(helpTown('pitLamp','make').ok).toBe(true);
  loadWorldState();
  expect(world().gold).toBe(gold+22);
  expect(world().materials).toMatchObject({iron:materials.iron-1,copper:materials.copper-1,steel:materials.steel+2});
  expect(helpTown('breadRun','share').ok).toBe(false);
  expect(helpTown('pitLamp','share').ok).toBe(false);
  expect(verifyCashInvariant().ok).toBe(true);
});
test('帮忙有不用料的选择，缺料时不吞委托',()=>{
  write((s,r)=>{s.westCart.cleared=true;s.village.windmillFixed=true;r.rubbing='borrow';s.warehouseMaterials.iron=0;s.bag.slots[0]=null;});
  const {gold,materials}=world();
  expect(helpTown('breadRun','make').ok).toBe(false);
  expect(helpTown('breadRun','share').ok).toBe(true);
  expect(helpTown('pitLamp','share').ok).toBe(true);
  expect(world().gold).toBe(gold);
  expect(world().materials).toMatchObject({iron:materials.iron+2,steel:materials.steel+1});
});

test.each(['nora','potter'])('和 %s 住在一起是可撤销的独立决定，反复搬家和开关菜单不刷新饭局',who=>{
  write(s=>{s.neighbors.partner=who;});
  const stay=shift=>write(s=>household(s.neighbors,who,shift));
  expect(stay('morning').ok).toBe(false);
  write(s=>{s.neighbors.engaged=true;});
  expect(stay('morning').ok).toBe(true);
  const meal=table(world());
  expect(meal.ready).toBe(true);
  expect(write(s=>shareTable(s,who,meal.today,'talk')).ok).toBe(true);
  expect(stay('apart').ok).toBe(true);
  expect(world().neighbors.engaged).toBe(true);
  expect(stay('evening').ok).toBe(true);
  loadWorldState();
  expect(table(world()).ready).toBe(false);
  expect(bond(world().neighbors,who)).toBe(2);
  write(s=>{s.westCart.cleared=true;});
  expect(table(world()).ready).toBe(true);
  expect(write(s=>shareTable(s,who,meal.today,'talk')).ok).toBe(false);
  write(s=>{part(s.neighbors);});
  expect(atHome(world().neighbors)).toBe(false);
  expect(world().neighbors.home).toBeUndefined();
});

test('两种井灯有各自的固定高度，绳结和光点相合才能验收',async()=>{
  const {beam}=await import('./lamps.js');
  for(const bracket of [true,false]){
    const states=Array.from({length:9},(_,i)=>beam(i+1,bracket));
    expect(states.filter(x=>x.lit)).toHaveLength(1);
    expect(states[bracket?5:3].spot).toBe(65);
    expect(states[0].hint).toContain('提起');
    expect(states[8].hint).toContain('放低');
  }
});

test('中途离开、婚约解除、存档失败都不消耗新的共餐机会',()=>{
  write(s=>{Object.assign(s.neighbors,{partner:'nora',engaged:true});});
  expect(write(s=>household(s.neighbors,'potter','evening')).ok).toBe(false);
  expect(write(s=>household(s.neighbors,'nora','evening')).ok).toBe(true);
  const today=table(world()).today;
  const meal=()=>write(s=>shareTable(s,'nora',today,'quiet'));
  full=true;
  expect(meal().ok).toBe(false);
  expect(table(world()).ready).toBe(true);
  full=false;
  write(s=>{part(s.neighbors);});
  expect(meal().ok).toBe(false);
  expect(world().neighbors.suppers).toBeUndefined();
});

test('先救车后修磨坊，开磨前没有新面包，开磨后只能领一次报酬',()=>{
  write(s=>{s.westCart.cleared=true;});
  const {gold,materials}=world();
  expect(breadReady(world())).toBe(false);
  expect(helpTown('breadRun','share').ok).toBe(false);
  expect(helpTown('breadRun','make').ok).toBe(false);
  expect(world().materials).toEqual(materials);
  write(s=>{s.village.windmillFixed=true;});
  expect(breadReady(world())).toBe(true);
  expect(helpTown('breadRun','make').ok).toBe(true);
  loadWorldState();
  expect(breadReady(world())).toBe(false);
  expect(helpTown('breadRun','make').ok).toBe(false);
  expect(world().gold).toBe(gold+22);
});
