import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {getWorldState as world, loadWorldState, mutateWorld, verifyCashInvariant} from '../../../docs/collab/gemini/world/src/state.js';
import {advance,sector,axleCrew,counterweight,matched,wedge} from './rescue.js';
import {buy,finish,nextStop,refillCost,write} from './progress.js';
import {pages} from './memories.js';

let storage,blocked;
beforeEach(()=>{
  storage=null;blocked=false;
  vi.stubGlobal('window',{localStorage:{
    getItem(){return storage;},
    setItem(k,data){if(blocked)throw Error('full');storage=data;},
  }});
  loadWorldState();
  mutateWorld(s=>{
    s.nextBlade='roam';
    Object.assign(s.warehouseMaterials,{iron:12,steel:4});
  });
});
afterEach(()=>vi.unstubAllGlobals());

it('the thin chock costs one steel at handoff, no guard pay and no second charge on resume',()=>{
  const {gold,materials:{steel,iron}}=world();
  expect(finish('prop','cheap').ok).toBe(false);
  blocked=true;
  expect(finish('prop','hand').ok).toBe(false);
  blocked=false;
  expect(world().materials.steel).toBe(steel);
  expect(finish('prop','hand').ok).toBe(true);
  loadWorldState();
  expect(finish('prop','hand').ok).toBe(false);
  expect(finish('prop',true).ok).toBe(false);
  expect(world().materials).toMatchObject({steel:steel-1,iron});
  expect(world().gold).toBe(gold);
  expect(world().road.prop).toBe('hand');
  expect(world().westCart.cleared).toBe(false);
});
it('the bridge cannot charge for an axle already freed, including legacy saves',()=>{
  mutateWorld(s=>{s.westCart.ropeCut=true;});
  expect(finish('prop','hand').ok).toBe(false);
  write((s,r)=>{s.westCart.ropeCut=false;r.prop=true;});
  loadWorldState();
  expect(finish('prop','hand').ok).toBe(false);
});
it('the worker at the axle must actually be in reach and have the delivered blade',()=>{
  const s=structuredClone(world());
  const flags={leaPresent:true,branPresent:true};
  const x=s.westCart.cartX-24,y=s.westCart.cartY+6;
  Object.assign(s.lea,{x:x+68,y,deliveredItemId:'sw-shelf-plain'});
  Object.assign(s.bran,{x:x-68,y});
  expect(axleCrew(s,flags).role).toBe('smith');
  s.bran.x=x;
  expect(axleCrew(s,flags).role).toBe('bran');
  s.lea.x=x;
  expect(axleCrew(s,flags).blade).toBe(s.items['sw-shelf-plain']);
  delete s.items['sw-shelf-plain'];
  expect(axleCrew(s,flags).role).toBe('bran');
});
it('the crank follows a clockwise stroke across the seam without backwards or hub shortcuts',()=>{
  const points=[[112,66],[73,105],[34,66],[73,27],[112,66]].map(([x,y])=>sector(x,y));
  let lift=0;
  for(let i=1;i<points.length;i++)lift=advance(lift,points[i-1],points[i]);
  expect(lift).toBeCloseTo(1);
  expect(advance(.3,points[1],points[0])).toBe(.3);
  expect(advance(.3,points[1],points[3])).toBe(.3);
  expect(advance(.3,sector(73,66),points[0])).toBe(.3);
  expect(advance(.3,sector(239,155),points[0])).toBe(.3);
  expect(advance(1,points[0],points[1])).toBe(1);
  expect(matched(wedge,66)).toBe(true);
  expect(matched(wedge,30)).toBe(false);
  expect(matched(counterweight('borrow'),counterweight('mithril'))).toBe(false);
});
it.each([['borrow',3,0],['mithril',6,1]])('the %s rescue ties signs to receipts and reopens the ore line once',(part,reward,spent)=>{
  const normal=refillCost(world(),'steel');
  expect(finish('mill','iron').ok).toBe(true);
  expect(pages(world())[0]).toMatchObject({art:'token'});
  expect(pages(world())[0].text).not.toContain('井号');
  write(s=>{Object.assign(s.westCart,{cleared:true,escortActual:'smith'});});
  expect(finish('waybill','lamp').ok).toBe(true);
  const {gold,materials:{mithril,steel}}=world();
  blocked=true;
  expect(finish('rubbing',part).ok).toBe(false);
  expect(world().materials).toMatchObject({steel,mithril});
  expect(refillCost(world(),'steel')).toBe(normal);
  blocked=false;
  expect(finish('rubbing',part).ok).toBe(true);
  loadWorldState();
  expect(finish('rubbing',part).ok).toBe(false);
  expect(nextStop(world())[0]).toBe(7);
  expect(world().materials).toMatchObject({steel:steel+reward,mithril:mithril-spent});
  expect(pages(world())[0]).toMatchObject({art:'cage'});
  expect(pages(world()).find(x=>x.seal==='麦').text).toContain('井号');
  expect(refillCost(world(),'steel')).toBe(normal-1);
  expect(buy('steel',2).ok).toBe(true);
  expect(world().gold).toBe(gold-2*(normal-1));
  expect(verifyCashInvariant().ok).toBe(true);
});
