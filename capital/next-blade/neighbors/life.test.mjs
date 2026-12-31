import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  join, remember, bond, recognized, destination, notes, testBlade, fileResult,
  canVisit, arrange, finishVisit, canPledge, part,
} from './life.js';

test('街灯签章与独立作证两条线均须先完成白羽的实际交付', () => {
  const n={};
  assert.equal(destination(n)[0],'shop');
  join(n,'ally');
  join(n,'ally');
  assert.equal(bond(n,'maeve'),1);
  assert.equal(recognized(n),false);
  n.lea=true; n.delivered=true;
  assert.equal(recognized(n),false);
  assert.equal(destination(n)[0],'kettle-tavern');
  for (const key of ['white','proof','witness']) assert.equal(recognized({...n,[key]:true}),true);
  join(n,'lamp');
  join(n,'ally');
  assert.equal(bond(n,'maeve'),2);
  assert.equal(n.guild,'lamp');
  assert.equal(recognized(n),true);
  assert.equal(destination(n)[0],'royal-hall');
  assert.equal(recognized({...n,delivered:false}),false);
});

test('人情不能靠反复点靠近键累积，伙伴关系需要共同经历', () => {
  const n={};
  assert.equal(canVisit(n),false);
  arrange(n,'nora');
  assert.equal(n.meet,undefined);
  for (const key of ['nora','potter','lit']) {
    assert.ok(remember(n,key,key));
    assert.equal(remember(n,key,key),false);
    assert.equal(bond(n,key),1);
  }
  assert.ok(canVisit(n));
  arrange(n,'finn');
  assert.equal(n.meet,undefined);
  arrange(n,'nora');
  arrange(n,'potter');
  assert.equal(n.meet,'nora');
  finishVisit(n,'potter',true);
  assert.ok(!n.partner);
  finishVisit(n,'nora',false);
  assert.ok(!n.partner && n.friends.nora);
  arrange(n,'potter');
  finishVisit(n,'potter',true);
  assert.equal(n.partner,'potter');
  assert.ok(!canPledge(n));
  n.shared=true;
  assert.ok(canPledge(n));
  n.lion=true; n.engaged=true;
  assert.ok(notes(n).some(s=>s.includes('尤安订下了婚约')));
  assert.ok(!canPledge(n));
  part(n);
  assert.ok(!n.engaged && !n.partner && n.friends.potter && n.lion);
  arrange(n,'potter');
  assert.ok(!n.askAgain);
  finishVisit(n,'potter',false);
  arrange(n,'potter',true);
  assert.ok(n.askAgain);
  finishVisit(n,'potter',true);
  assert.ok(!n.askAgain && n.partner === 'potter' && !canPledge(n));
});

const blade = {itemId:'sw-forged-7',kind:'sword',formed:true,owner:'warehouse',grip:'one',weight:11,sharpness:26,toughness:19};
test('试刀使用持有的成品，退场、再试和换剑均不修改剑', () => {
  const initial=structuredClone(blade);
  assert.ok(testBlade({...blade,owner:'sold:lea'}).error);
  assert.ok(testBlade({...blade,weight:12.01}).error);
  assert.ok(testBlade({...blade,grip:'two'}).error);
  assert.ok(testBlade({...blade,owner:'equipped:smith'}).won);
  assert.ok(!testBlade({...blade,weight:12}).won);
  for (const [sharpness,toughness,count] of [[15,25,0],[20,19,1],[23,18,2],[30,17,2],[24,18,3]]) {
    assert.equal(testBlade({...blade,sharpness,toughness}).count,count);
  }
  const n={};
  fileResult(n,blade,'teach');
  fileResult(n,{...blade,sharpness:13},'show');
  fileResult(n,blade,'show');
  assert.ok(n.witness && !n.display && n.contest.won);
  assert.equal(bond(n,'white'),1);
  assert.deepEqual(blade,initial);
});

test('街区导引优先赴约，婚约和比赛结束后仍可营业', () => {
  const n = { guild:'ally', lion:true, chair:'ally', delivered:true, bread:'wrapped' };
  assert.equal(destination(n)[0],'fountain');
  n.bread='finn';
  assert.equal(destination(n)[0],'shop');
  n.finn=true;
  assert.equal(destination(n)[0],'fountain');
  n.nora=true;
  assert.equal(destination(n)[0],'kettle-tavern');
  n.potter=true;
  n.lit=true;
  arrange(n,'nora');
  assert.equal(destination({...n,delivered:false})[0],'kettle-tavern');
  finishVisit(n,'nora',true);
  n.shared=true;
  n.engaged=true;
  fileResult(n,blade,'show');
  assert.ok(!n.witness && n.display);
  assert.equal(destination(n)[0],null);
  join(n,'lamp');
  assert.ok(notes(n).some(line=>line.includes('外援名册')));
});
