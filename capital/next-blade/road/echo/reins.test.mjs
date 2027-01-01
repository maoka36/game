import { expect, test } from 'vitest';
import { evidence, script } from './script.js';

test('莉雅初访只谈用剑。重看时沿用初访的纸张和过桥情况',()=>{
  const state={
    smith:{name:'小七',gender:1},westCart:{cleared:false},
    neighbors:{reins:{late:false,notebook:false}},
  };
  const before=structuredClone(state);
  const first=script('reins',evidence(state));
  expect(first.map(x=>x.shot)).toEqual(['reins-door','reins-paper','reins-mark']);
  expect(first.map(x=>x.who)).toEqual(['艾琳','莉雅','莉雅']);
  expect(first[0].sounds.filter(([,fx])=>fx==='bell')).toHaveLength(2);
  expect(first[2].text).toMatch(/西桥.*左手.*缰绳.*右手/);
  expect(state).toEqual(before);
  state.neighbors.finn=true;
  state.westCart.cleared=true;
  expect(evidence(state)).toMatchObject({hero:'ella',notebook:false,late:false});
  expect(script('reins',evidence(state))).toEqual(first);
});

test('先行护车后才登门，莉雅只请托下一趟',()=>{
  const state={smith:{name:'小七',gender:0},westCart:{cleared:true},
    neighbors:{reins:{late:true,notebook:true}}};
  const data=evidence(state);
  expect(data).toMatchObject({hero:'ryan',notebook:true,late:true});
  expect(script('reins',data)[2].text).toMatch(/下一趟.*左手.*缰绳.*右手/);
});
