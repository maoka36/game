import { test,expect } from 'vitest';
import { evidence,fragments,script } from './script.js';

test('每段戏有独立的镜头，字幕可读，动作音不能落在镜头外',()=>{
  const keys=Object.keys(fragments);
  const all=keys.flatMap(k=>script(k,{name:'小七',role:'smith'}));
  expect(keys).toEqual(['reins','axle','bread','cage','contract','pump','bell','box','lantern']);
  expect(new Set(all.map(l=>l.shot)).size).toBe(all.length);
  for(const line of all){
    expect(line.who).toBeTruthy();
    expect(line.text.length).toBeLessThan(13*line.seconds);
    for(const [time] of line.sounds) expect(time>0&&time<line.seconds).toBe(true);
  }
});

test('西桥只认割绳时的护卫与原剑，修好后重看不会改写当时的台词或损坏装备',()=>{
  const s={westCart:{escortActual:'lea',escortWeaponId:'A'},lea:{deliveredItemId:'A'},
    items:{A:{grip:'one',handle:'leather',damagedGuard:false}},smith:{name:'铃',gender:1}};
  const past=script('axle',evidence(s));
  expect(past[0].who).toBe('莉雅');
  expect(evidence(s).blade).toMatchObject({handle:'leather',damagedGuard:true});
  s.westCart.guardRepaired=true;
  expect(script('axle',evidence(s))).toEqual(past);
  expect(s.items.A.damagedGuard).toBe(false);
  s.lea.deliveredItemId='B';
  expect(evidence(s).role).toBe('smith');
  s.westCart.escortActual='bran';
  expect(evidence(s).role).toBe('bran');
});

test('手记回放按铸钟工艺读档，接待新人不预选结果',()=>{
  const s={smith:{name:'七号',gender:0},westCart:{},road:{bell:{joint:'轻铁衬套'}}};
  const e=evidence(s);
  expect(e.hero).toBe('ryan');
  expect(script('bell',e)[0].text).toContain('轻铁衬套');
  s.road.newcomer='introduce';
  expect(script('box',evidence(s))).toEqual(script('box',e));
});

test('井口重看取自交货记录。两种固定方式都有自己的画面和第一句',()=>{
  for(const [pitLamp,word] of [['share','系'],['make','铜架']]){
    const s={neighbors:{pitLamp},westCart:{},smith:{name:'七'}};
    const d=evidence(s);
    expect(d.bracket).toBe(pitLamp==='make');
    expect(script('lantern',d)[0].text).toContain(word);
    expect(script('lantern',d).map(l=>l.shot)).toEqual(['tie','stride','soup']);
    expect(s.neighbors).toEqual({pitLamp});
  }
});
