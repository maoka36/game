import { expect, test } from 'vitest';
import { onFloor, sideOf, slide } from '../market/play/scene.js';
import { firstGuide, streetGuide } from './guidance.js';
import { clearStreet, streets } from './street-trail.js';
import { cityRoute } from './city-map.js';
import { nextStop } from './road/progress.js';
import { fieldTarget, restoreTrail, roadGuide } from './road/guide.js';

const street=(x,y,streetSide='front')=>({area:'capital',x,y,streetSide});
const campaign=()=>({
  location:street(180,402), village:{windmillFixed:false}, lea:{}, westCart:{}, map:{}, road:{},
  items:{},neighbors:{},receipts:[],social:{smallGuild:{}}
});
const current=(s,id)=>roadGuide(s,nextStop(s),id && {id});

test('the first errand reveals the contact only after the encounter',()=>{
  const s=campaign();
  expect(firstGuide(s,{phase:'walk'}).reason).toContain('驮队');
  expect(firstGuide(s,{phase:'walk'},{id:'guild-door'}).step).toContain('进公会');
  s.location=street(1034,522);
  expect(JSON.stringify(firstGuide(s,{phase:'steps'}))).not.toContain('诺拉');
  expect(firstGuide(s,{phase:'nora'}).reason).toContain('梅芙');
  s.location=street(1828,188,'back');
  expect(firstGuide(s,{phase:'nora'},{id:'lamp-door',action:'nb-wait'}).step).toContain('等诺拉');
  expect(firstGuide(s,{phase:'nora'},{id:'lamp-door'}).step).toContain('进侧门');
  s.location={area:'shop',x:204,y:354};
  expect(firstGuide(s,{phase:'forge'},{id:'shop-anvil'}).step).toContain('开炉');
  expect(firstGuide(s,{phase:'forge',goal:'请哈克验剑'},{id:'shop-anvil'}).step).toContain('验剑');
  expect(firstGuide(s,{phase:'queue'})).toBeNull();
});

test('city route crosses only at the arch and follows the north gate spur',()=>{
  expect(cityRoute({area:'shop'},'lamp-backroom').path).toEqual([[30,180],[172,180],[172,114],[218,87]]);
  expect(cityRoute({area:'lamp-backroom'},'north').path).toEqual([[218,87],[172,114],[172,180],[58,180],[58,130]]);
  expect(cityRoute(street(1205,410),'lamp-backroom').path).toHaveLength(3);
  expect(cityRoute({area:'royal-hall'},'fountain').path).toEqual([[111,180],[172,180],[172,215]]);
  expect(cityRoute({area:'shop'},null).path).toEqual([]);
});

test('each street segment stays on solid pavement in both directions',()=>{
  for (const line of streets) for(const path of [line,[...line].reverse()]) {
    let side=path[0][0]>1500 && path[0][0]<1870?'back':'front';
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      expect(clearStreet(side,...a,...b),[side,a,b].join('/')).toBe(true);
      // The transition happens inside the arch, between two corners.
      for (let i=1;i<=120;i++) {
        const [x,y]=a.map((v,j)=>v+(b[j]-v)*i/120);
        const next=sideOf(side,x,y);
        if(onFloor(next,x,y))side=next;
      }
    }
  }
});

const doors={'royal-hall':[949,328],shop:[160,356],north:[430,302],'lamp-backroom':[1833,184]};
const journeys=[
  [2330,130,'shop'],[2310,140,'north'],[2400,150,'royal-hall'],[2380,150,'lamp-backroom'],
  [186,402,'royal-hall'],[160,366,'royal-hall'],[166,394,'north'],[439,314,'royal-hall'],
  [1080,520,'lamp-backroom'],[1090,533,'lamp-backroom'],[1205,307,'lamp-backroom','back'],
  [1210,300,'shop','back'],[1360,250,'shop','back'],[1827,202,'shop','back'],[955,333,'north'],
  [912,587,'north'],[426,320,'shop'],[312,492,'north'],[1174,476,'royal-hall'],
  [960,333,'shop'],[2635,100,'shop'],[1860,207,'shop'],[1120,467,'shop'],[1320,473,'shop'],
];
test.each(journeys)('follow the slip from %i,%i to %s with only eight directions',(x,y,to,side='front')=>{
  const [tx,ty]=doors[to];
  for(let i=0;i<400;i++) {
    if(Math.hypot(tx-x,(ty-y)*1.5)<40)return;
    const {step,point}=streetGuide(street(x,y,side),to);
    if(point && !clearStreet(side,x,y,...point)) throw Error('crosses wall at '+[x,y]);
    const angle='→↘↓↙←↖↑↗'.indexOf(step[0])*Math.PI/4;
    [x,y]=slide(side,x,y,Math.cos(angle)*8,Math.sin(angle)*6);
    const next=sideOf(side,x,y);
    if(onFloor(next,x,y))side=next;
  }
  throw new Error('lost on the way to '+to+' at '+[x,y]);
});

test('each milestone updates guidance and never mutates progress',()=>{
  const s=campaign();
  for (const [n,where,advance] of [
    [2,'north',()=>s.village.windmillFixed=true],[3,'shop',()=>s.road.delay=true],
    [4,'north',()=>s.westCart.cleared=true],[5,'north',()=>s.road.waybill=true],
    [6,'north',()=>s.road.rubbing=true],[7,'royal-hall',()=>s.road.contract=true],
    [8,'north',()=>s.road.signal=true],[9,'north',()=>s.road.pump=true],
    [10,'shop',()=>s.road.bell=true],[11,'shop',()=>s.road.newcomer='teach'],
  ]) {
    const before=structuredClone(s),q=current(s);
    expect(nextStop(s)[0]).toBe(n);
    expect(q.landmark).toBe(where);
    expect(q.reason && q.route && q.step).toBeTruthy();
    expect(s).toEqual(before);
    advance();
  }
  expect(current(s)).toBeNull();
});

test('white feather switches from counter to bench to eligible warehouse blade only',()=>{
  const s=campaign();
  s.village.windmillFixed=true;
  s.location={area:'shop',x:204,y:352};
  expect(current(s).step).toContain('柜台');
  s.neighbors.lea=true;
  expect(current(s,'shop-anvil').step).toContain('单手剑');
  s.road.ticket='heavyBreaker';
  expect(current(s,'shop-anvil').step).toContain('双手剑');
  expect(current(s).reason).toContain('布兰');
  expect(current(s).route).toContain('换单');
  s.road.ticket='whiteFeather';
  const sword={itemId:'sw-forged-example',formed:true,owner:'warehouse',grip:'one',kind:'sword',weight:12,steelEquiv:2};
  for (const change of [{owner:'bag'},{weight:13},{formed:false},{grip:'two'},{steelEquiv:1}]) {
    s.items={[sword.itemId]:{...sword,...change}};
    expect(current(s).step).toContain('铁砧');
  }
  s.items={[sword.itemId]:sword};
  expect(current(s,'shop-counter').step).toContain('交剑');
});

test('detour, mine exit and manual pin recovery stay on the same errand',()=>{
  const s=campaign();
  Object.assign(s.road,{waybill:true,round:{jobs:[{id:'job'}]}});
  s.westCart.cleared=s.village.windmillFixed=true;
  s.location={area:'overworld',x:430,y:1960};
  s.map.targetLandmark={errand:true,id:'job'};
  expect(current(s).step).toContain('西石桥');
  expect(s.map.targetLandmark.id).toBe('job');
  const jobs=structuredClone(s.road.round);
  restoreTrail(s,s.road,nextStop(s)[2]);
  expect(s.road.round).toEqual(jobs);
  expect(s.map.targetLandmark).toMatchObject({road:true,id:'mineCamp'});
  s.location={area:'mine',x:280,y:325};
  expect(current(s).step).toContain('左边');
  expect(current(s,'mine-vein-left').step).toContain('贝克');
  s.road.rubbing=true;
  expect(current(s).step).toContain('井口');
  expect(fieldTarget(nextStop(s)[2]).id).toBe('northGate');
  s.location={area:'overworld',x:1100,y:2990};
  expect(current(s).step).toContain('进王都');

});

test('先救车再修风车，神殿单只指引十格黄金，任意握法有现货就能交',()=>{
  const s=campaign();
  s.location={area:'shop',x:204,y:352};
  s.westCart.cleared=true;
  s.road.ticket='goldCollector';
  const g=current(s,'shop-anvil');
  expect(g.step).toContain('纯金仪剑');
  expect(g.reason).toMatch(/24–32.*十格全用黄金.*握法不限/);
  expect(g.reason).not.toMatch(/精钢|单手|双手/);
  for(const grip of ['one','two']){
    s.items={x:{itemId:'sw-forged-gold',formed:true,kind:'sword',owner:'warehouse',weight:30,materialCounts:{gold:10},grip}};
    expect(current(s,'shop-counter').step).toContain('交剑');
  }
  expect(nextStop(s)[0]).toBe(2);
});
