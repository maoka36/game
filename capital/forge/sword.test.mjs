import { test,expect,vi,afterEach } from 'vitest';
import { plainLook, swordCells, swordLook, SW, SH, GY, MARK } from './sword.js';
import { swordRig, registerPixelSwords } from '../pixel/pixel-sword.js';

const item = { grade:2, grip:'one', materialCounts:{iron:8,steel:2}, handle:'wood', look:plainLook('willow') };
const render = (opts={}, only) => {
  const blade = { ...item,...opts };
  return swordCells(swordLook(blade),blade.handle,{ only,mark:true }).join(',');
};

test('forge art keeps actual contour and defects without modifying the saved item',()=>{
  const snapshot = structuredClone(item);
  const result = render();
  expect(render({look:{...item.look,L:120}}) !== result).toBe(true);
  expect(render({look:{...item.look,cracks:[{u:0,t:.5}]}}) !== result).toBe(true);
  expect(render({look:{...item.look,spots:[{u:0,t:.25}]}}) !== result).toBe(true);
  expect(render({look:{...item.look,off:[4,-4,2]}}) !== result).toBe(true);
  expect(item).toEqual(snapshot);
});

test('material, grade and construction survive on legacy swords, including a heavy one-hand gold sword',()=>{
  const colors = ['iron','steel','copper','silver','gold','mithril','redCopperSteel','featherSteel','goldGleamSteel'];
  expect(new Set(colors.map(id=>render({materialCounts:{[id]:10}},'blade'))).size).toBe(colors.length);
  expect(new Set([0,1,2,3,4].map(grade=>render({grade},'guard'))).size).toBe(5);
  expect(swordLook({grip:'one',isPureGold:true,weight:30})).toMatchObject({form:'willow',metal:'gold'});
  expect(swordLook({profileId:'armorPiercer'}).form).toBe('broad');
  expect(render({handle:'leather'},'grip') !== render({},'grip')).toBe(true);
  expect(render({technique:{keepRidge:true}},'blade') !== render({},'blade')).toBe(true);
  expect(render({technique:{guardFold:'inward'}},'guard') !== render({},'guard')).toBe(true);
});

test('wear and broken guard are independent of the pattern and each other',()=>{
  const bird={patternId:'swallow_return',maxDurability:100};
  const look=swordLook(bird);
  expect(look).toMatchObject({ridge:true,inward:true,metal:'swallow'});
  expect(render({...bird,damagedGuard:true},'guard') !== render(bird,'guard')).toBe(true);
  expect(render({...bird,damagedGuard:true},'blade')===render(bird,'blade')).toBe(true);
  expect(new Set([100,50,15,0].map(n=>render({...bird,currentDurability:n},'blade'))).size).toBe(4);
});

test('maker mark stays visible and outstretched fittings do not touch the canvas edge',()=>{
  for(const form of ['broad','willow']) for(const shift of [-6,6]) {
    const o = swordLook({patternId:'swallow_return',look:{...plainLook(form),L:180,off:[shift,-shift,shift]}});
    const M=swordCells(o,'leather',{mark:true});
    const index=(x,y)=>(GY-17+y)*SW+SW/2-3+x;
    for(const [y,row] of MARK.entries()) for(const [x,c] of [...row].entries()) {
      if(c!=='.') expect(M[index(x,y)]).toBe(c==='3'?'#ffe28a':c==='2'?'#f08a3c':'#6b2420');
    }
    expect(M.some((c,i)=>c && (i%SW===0 || i%SW===SW-1 || i<SW || i>=SW*(SH-1)))).toBe(false);
  }
});

afterEach(()=>vi.unstubAllGlobals());
test('hand rigs cache by visual state, with separate palms and pattern-specific tip offsets',()=>{
  const context={fillRect(){},translate(){},rotate(){},drawImage(){}};
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>context})});
  const sword={...item,patternId:'swallow_return',maxDurability:100};
  const one=swordRig(sword);
  expect(one).toMatchObject({width:142,height:40,main:{x:24,y:20},off:null,two:false});
  expect(one.tip.y).toBeLessThan(20);
  expect(swordRig({...sword,currentDurability:95})).toBe(one);
  expect(swordRig({...sword,currentDurability:4})).not.toBe(one);
  const two=swordRig({grip:'two',grade:3,look:{...plainLook('broad'),L:180}});
  expect(two).toMatchObject({main:{x:32,y:20},off:{x:16,y:20},tip:{x:140,y:20},two:true});
  const html=vi.fn(),canvas=vi.fn();
  registerPixelSwords({registerPatternRenderer:html,registerCanvasWeaponRenderer:canvas});
  for(const register of [html,canvas]) expect(register.mock.calls.map(([pattern])=>pattern)).toEqual(['standard','swallow_return','red_weir','reed_glow','watch_light']);
});
