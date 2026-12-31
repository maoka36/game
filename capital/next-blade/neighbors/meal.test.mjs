import { expect,test } from 'vitest';
import { mealReply,shareTable,table } from './home.js';
import { tableBeat } from './table-beats.js';

function seated(who,gender,shift){
  return {smith:{gender},neighbors:{engaged:true,partner:who,home:{who,shift}},
    village:{},westCart:{},receipts:[{buyerId:'hark',orderId:'first',itemLabel:'八铁二钢 · 磨刃'}]};
}
test.each([['nora',0,'morning'],['nora',1,'evening'],['potter',0,'evening'],['potter',1,'morning']])(
  '同桌演出由 %s 与掌柜 %i 的 %s 决定，打开时不结算',
  (who,gender,shift)=>{
    const s=seated(who,gender,shift),original=structuredClone(s);
    const meal=table(s);
    expect(meal.hero).toBe(gender?'ella':'ryan');
    expect(meal.dawn).toBe(shift==='morning');
    expect(mealReply(meal,s,'talk')).toContain('艾琳');
    expect(mealReply(meal,s,'talk')).not.toContain('八铁二钢');
    expect(mealReply(meal,s,'quiet')).not.toContain('艾琳');
    const pose=tableBeat(meal,3);
    expect(pose.heroBite+pose.guestBite+pose.note+pose.tap).toBe(0);
    expect(s).toEqual(original);
    shareTable(s,who,meal.today,'talk');
    const now=table(s);
    expect(now.ready).toBe(false);
    expect(now.choice).toBe('talk');
    s.neighbors.pitLamp='make';
    const next=table(s);
    expect(next.ready).toBe(true);
    expect(next.choice).toBeNull();
    expect(mealReply(next,s,'talk')).toContain('灯绳');
    expect(shareTable(s,who,meal.today,'quiet')).toBe(false);
  });
test.each(['nora','potter'])('两人的动作先后发生，%s 的道具跟随说话时机',who=>{
  const frames=choice=>Array.from({length:69},(_,i)=>tableBeat({who,choice},i/10));
  const quiet=frames('quiet'),talk=frames('talk');
  expect(quiet.every(f=>!f.speak && !f.gesture && !f.tap && !f.note)).toBe(true);
  expect(quiet.findIndex(f=>f.heroBite>.8)).toBeLessThan(quiet.findIndex(f=>f.guestBite>.8));
  expect(quiet.some(f=>f.guestBite>.95)).toBe(true);
  expect(talk.some(f=>f.speak)).toBe(true);
  expect(talk.some(f=>f.guestBlink)).toBe(true);
  expect(talk.some(f=>f.heroFace.eyes==='shut')).toBe(true);
  expect(talk.some(f=>f.tap>.8)).toBe(who==='potter');
  expect(talk.some(f=>f.note>.8)).toBe(who==='nora');
  expect(talk.every(f=>!f.heroBite&&!f.guestBite)).toBe(true);
});
test('减弱动效时保留明确、不同的静帧',()=>{
  for(const who of ['nora','potter']){
    const at=(choice,time)=>tableBeat({who,choice},time,true);
    expect(at('talk',0)).toEqual(at('talk',60));
    expect(at('quiet',0)).toEqual(at('quiet',60));
    expect(at('talk',0)).not.toEqual(at('quiet',0));
    expect(at('quiet',0).heroBite).toBe(1);
    expect(at('talk',0)[who==='nora'?'note':'tap']).toBe(1);
  }
});
