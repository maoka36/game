import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import atlas from './art/people.json';
import {createCast} from './pixel-actors.js';
import {moods} from '../faces/patches.js';
import {getWorldState} from '../../docs/collab/gemini/world/src/state.js';
vi.mock('../../docs/collab/gemini/world/src/state.js',()=>({getWorldState:vi.fn()}));
import {armorMask,armorFrame,dressWalk,paintChest,paintLegs,paintHelm,paintPauldrons,lightFloor} from './armor.js';

const locations=['mill','ford','pit','keep'];
function mask(n){
  const items=locations.flatMap((camp,i)=>n&(1<<i)?[{camp}]:[]);
  return armorMask({social:{armorItems:items}});
}

function scene(){
  const calls=[];
  const ctx={calls,save(){},restore(){},translate(){},scale(){},
    drawImage(c,x,y){calls.push([c.width,c.height,x,y]);},
    fillRect(){calls.push('paint');},
    createRadialGradient(){return {addColorStop(){}};}
  };
  return ctx;
}
beforeEach(()=>{
  vi.stubGlobal('document',{createElement(){
    const ctx={fillRect(){
      if(!/^#[a-f0-9]{6}$/.test(this.fillStyle))throw Error('Unknown pixel tone');
    }};
    return {getContext:()=>ctx};
  }});
});
afterEach(()=>{
  moods.stage.reset();
  vi.unstubAllGlobals();
  vi.mocked(getWorldState).mockReset();
});

it('only finished camp pieces count, with old saves, duplicates and diagrams ignored',()=>{
  expect(armorMask({})).toBe(0);
  expect(armorMask({road:{fires:{pit:{seen:true}}},social:{armorItems:[{name:'活动护臂',def:4}]}})).toBe(0);
  expect(armorMask({social:{armorItems:[{camp:'keep'},{camp:'keep'},null,{camp:'unknown'}]}})).toBe(8);
  expect(armorMask({social:{armorItems:'pit'}})).toBe(0);
});
it('all 16 combinations compose independently over both characters and 12 stride frames',()=>{
  const seen=new Set();
  for(let n=0;n<16;n++){
    const bits=mask(n);
    seen.add(bits);
    const expected=(n&1?2:0)+(n&2?6:0)+(n&4?1:0)+(n&8?1:0);
    for(const who of ['ryan','ella'])for(const dir of ['side','up','down'])for(let i=0;i<=12;i++){
      const key=who+'_'+dir+(i===12?'':i);
      if(!atlas[key]||armorFrame(key)!==i)throw Error('Missing armor pose '+key);
      const g=scene();
      dressWalk(g,bits,who,dir,armorFrame(key),dir==='side',{t:.75,calm:false});
      const count=expected-(dir==='side'&&n&2?3:0)-(dir==='side'&&i===12&&n&1?1:0);
      if(g.calls.length!==count||!g.calls.every(c=>c.every(Number.isFinite)))throw Error('Bad pose '+key+' kit '+n);
    }
  }
  expect(seen.size).toBe(16);
});
it('scales slide with each arm and leave the opposite sleeve alone',()=>{
  const low=scene(),high=scene();
  paintPauldrons(low,mask(2),'down',12,[20,-33,-33],1);
  paintPauldrons(high,mask(2),'down',12,[20,-57,-33],1);
  expect(low.calls).toHaveLength(3);
  expect(low.calls.at(-1)).toEqual(high.calls.at(-1));
  expect(low.calls[0][3]).toBeGreaterThan(high.calls[0][3]);
});
it('a sheathed sword or greaves do not affect the mine lamp or the rain',()=>{
  const g=scene();
  for(const dir of ['up','side','down']){
    const m={dir,side:-1,rain:1,t:.12,mine:true};
    lightFloor(g,mask(11),m);
    paintHelm(g,mask(11),dir,'ella',m);
    paintChest(g,mask(4),dir);
    paintLegs(g,mask(4),dir,0);
  }
  expect(g.calls).toEqual([]);
  lightFloor(g,mask(4),{dir:'down',mine:true});
  expect(g.calls).toEqual(['paint']);
  g.calls.length=0;
  paintHelm(g,mask(4),'down','ella',{rain:1,calm:true,t:0});
  expect(g.calls).toHaveLength(1);
  paintHelm(g,mask(4),'down','ella',{rain:1,calm:false,t:0});
  expect(g.calls.length).toBeGreaterThan(2);
});

function visitor() {
  const s={nextBlade:'roam',location:{area:'capital',x:186,y:402},social:{armorItems:locations.map(camp=>({camp}))}};
  vi.mocked(getWorldState).mockReturnValue(s);
  const g=scene(), sheet={width:1024,height:1024}, cast=createCast(g,sheet,atlas);
  function draw(who,pose={}){
    g.calls.length=0;
    cast.draw(who,{dir:'down',face:1,still:2,phase:.5,...pose},192,270,1);
    return g.calls.filter(c=>Array.isArray(c)&&c[0]!==sheet.width).map(c=>c[0]);
  }
  return {s,draw,g};
}
it('both smiths retain all finished pieces through five doors, including turns and stops',()=>{
  const {s,draw}=visitor();
  for(const who of ['ryan','ella']){
    for(const room of ['shop','royal-hall','lamp-backroom','bakery-front','kettle-tavern']){
      for(const area of ['capital',room,'capital']){
        s.location.area=area;
        expect(draw(who,{dir:'up',walking:true})).toEqual([15,15,26,18,18,18,18,18,18,56]);
        expect(draw(who,{dir:'up',via:'side',face:-1,walking:true})).toEqual([15,15,26,18,18,18,56]);
        expect(draw(who,{dir:'side'})).toEqual([15,26,18,18,18,56]);
        expect(draw(who)).toEqual([15,15,26,18,18,18,18,18,18,56]);
      }
    }
  }
});

it('work clothes stay on in the opening and during a fixed forge gesture, with no NPC or legacy leakage',()=>{
  const {s,draw}=visitor();
  s.location.area='shop';
  s.nextBlade='walk';
  expect(draw('ella',{walking:true})).toEqual([]);
  s.nextBlade='roam';
  expect(draw('finn')).toEqual([]);
  moods.stage.trigger('forge.fine');
  expect(draw('ella')).toEqual([]);
  moods.stage.leave();
  expect(draw('ella')).toContain(56);
  delete s.social.armorItems;
  expect(draw('ryan')).toEqual([]);
});

it('indoor reflections stay on finished metal near an actual lamp, never in the doorway',()=>{
  const {s,g,draw}=visitor();
  const reflected=()=>g.calls.includes('paint');
  s.location={area:'lamp-backroom',x:185,y:296};
  draw('ella');
  expect(reflected()).toBe(false);
  s.location.y=250;
  draw('ella');
  expect(reflected()).toBe(true);
  s.social.armorItems=[{camp:'mill'}];
  draw('ella');
  expect(reflected()).toBe(false);
});
