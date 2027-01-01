import { test,expect } from 'vitest';
import { pages } from '../memories.js';
import { script,evidence,fragments } from './script.js';

function convoy(escortActual, breadRun){
  return {smith:{gender:1,name:'铃'},neighbors:{breadRun},village:{windmillFixed:true},lea:{},
    westCart:{cleared:true,tripNo:1,escortActual,escortWeaponId:'first'},road:{},gold:93,materials:{iron:2}};
}

test.each([['lea','莉雅'],['bran','布兰'],['smith','你']])('初车护送人 %s 和现有佩剑分开记，交货后回看一样', (role,who)=>{
  const s=convoy(role,'make');
  if(role==='lea')s.lea.deliveredItemId='first';
  const past=script('bread',evidence(s));
  expect(past.map(row=>row.shot)).toEqual(['breadCart','frontSeat']);
  expect(past[0].text).toContain(who+'护');
  s.westCart.guardRepaired=true;
  if(role!=='lea')s.lea.deliveredItemId='later';
  s.smith.equippedWeaponId='other';
  expect(script('bread',evidence(s))).toEqual(past);
});

test.each([['make','新箍'],['share','旧钉']])('只给修好车栏的存档写留座回忆，%s 反复读不改材料与工钱', (choice,word)=>{
  const s=convoy('bran',choice);
  const snapshot=structuredClone(s);
  for(let i=0;i<2;i++){
    const record=pages(s).filter(page=>page.art==='bread');
    expect(record).toHaveLength(1);
    expect(record[0].seal).toBe(fragments.bread.seal);
    expect(record[0].text).toContain(word);
    const d=evidence(s);
    expect(d.hoop).toBe(choice==='make');
    expect(script('bread',d)[1].text).toContain(word);
  }
  expect(s).toEqual(snapshot);
  s.westCart.cleared=false;
  expect(pages(s).some(row=>row.art==='bread')).toBe(false);
});

test('未修车、未写完的记录和旧存档都不会提前出现面包车',()=>{
  for(const value of [undefined,null,false,true,'later']){
    const s=convoy('smith',value);
    expect(pages(s).some(row=>row.art==='bread')).toBe(false);
  }
});
