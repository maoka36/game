import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createMoods } from './faces/moods.js';

function world() {
  return {location:{area:'shop'}, receipts:[], bran:{}, forge:{}, items:{}};
}

test('react only to a new valid handover, never on reload, inspection or re-observation', () => {
  const m = createMoods(), s = world();
  const sale = {itemId:'x', buyerId:'lea', ledgerId:'paid', orderId:'first'};
  m.observe(s);
  s.receipts.push({...sale, itemId:'absent'});
  m.observe(s);
  assert.deepEqual(m.snapshot(), {});
  s.items.x = {owner:'sold:lea'};
  s.receipts.push(sale);
  m.observe(s);
  assert.deepEqual(m.snapshot(), {lea:'joy', smith:'smile'});
  m.step(s, 5, true);
  assert.equal(m.get('lea'), 'joy');
  m.step(s, 3, false);
  m.observe(s);
  assert.deepEqual(m.snapshot(), {});
  const loaded = createMoods();
  loaded.observe(s);
  assert.deepEqual(loaded.snapshot(), {});
});
test('a repair, an unformed attempt and two grades have distinct reactions', () => {
  const m = createMoods(), s = world();
  m.observe(s);
  s.bran.repaired = true;
  m.observe(s);
  assert.equal(m.get('bran'), 'grin');
  m.step(s, 3, false);
  m.miss();
  assert.deepEqual(m.snapshot(), {smith:'frown', finn:'oh'});
  for (const grade of [0,1,2]) {
    const itemId = 'sword' + grade;
    s.items[itemId] = {formed:true,grade};
    s.forge.lastForgeSnapshot = {itemId};
    m.observe(s);
    assert.equal(m.get('smith'), ['calm','smile','joy'][grade]);
    assert.equal(m.get('finn'), grade === 2 ? 'grin':'calm');
  }
});
test('Bran strains only when carrying a blade over 18 while following', () => {
  const m = createMoods(), s = world();
  m.observe(s);
  for (const weight of [18,19]) {
    s.items[weight] = {weight};
    s.bran.assignedWeaponId = weight;
    m.observe(s);
    assert.equal(m.get('bran'), weight > 18 ? 'grit':'grin');
  }
  m.step(s, 10, false);
  assert.equal(m.get('bran'),'calm');
  s.bran.following = true;
  m.step(s, 9, false);
  assert.equal(m.get('bran'),'grit');
});
test('a smile ends with the spoken line and never transfers to an object', () => {
  const m = createMoods();
  for (const who of ['fruiter','potter','baker','barkeep','maeve']) {
    m.speaking(who);
    assert.equal(m.get(who),'smile');
    m.speaking('counter');
    assert.deepEqual(m.snapshot(), {});
  }
});
test('all expression offsets land inside the source sprites and the patch sheet', () => {
  const read = path => readFileSync(new URL(path, import.meta.url));
  const frames = Object.assign({}, ...['pixel/art/people','halls/play/art/people','royal/play/art/folk','market/play/art/town']
    .map(path => JSON.parse(read(path+'.json'))));
  const atlas = JSON.parse(read('faces/art/faces.json'));
  const png = read('faces/art/faces.png');
  const keys = new Set();
  for (const {at,faces} of Object.values(atlas)) {
    for (const [key,[ox,oy]] of Object.entries(at)) {
      const frame = frames[key];
      assert.ok(frame && !keys.has(key),key);
      keys.add(key);
      for (const face of Object.values(faces)) {
        const rect = face[key.endsWith('_blink') ? 'blink':'all'];
        if (!rect) continue;
        const [x,y,w,h,dx,dy] = rect;
        assert.ok(x>=0 && y>=0 && w>0 && h>0 && x+w<=png.readUInt32BE(16) && y+h<=png.readUInt32BE(20),key);
        assert.ok(dx+ox>=0 && dy+oy>=0 && dx+ox+w<=frame.w && dy+oy+h<=frame.h,key);
      }
    }
  }
  assert.equal(keys.size,114);
  // Finn, the smith and Bran have packs of their own: brow, eyes and mouth apart, and the bodies and arms of the acts.
  const packed = new Set();
  for (const id of ['finn','smith','bran']) {
    const pack = JSON.parse(read(`a09/cast/${id}/art.json`)), sheet = read(`a09/cast/${id}/art.png`), W = sheet.readUInt32BE(16), H = sheet.readUInt32BE(20);
    for (const [view,q] of Object.entries(pack.views)) for (const [key,[ox,oy]] of Object.entries(q.at)) {
      const frame = frames[key]; assert.ok(frame && !packed.has(key),key); packed.add(key);
      for (const part of ['brow','eyes','mouth']) for (const [name,r] of Object.entries(q[part])) if (r) {
        assert.ok(r.x>=0 && r.y>=0 && r.x+r.w<=W && r.y+r.h<=H,`${view} ${part} ${name}`);
        assert.ok(ox+r.dx>=0 && oy+r.dy>=0 && ox+r.dx+r.w<=frame.w && oy+r.dy+r.h<=frame.h,`${key} ${part} ${name}`);
      }
    }
    for (const group of ['bodies','arms','mid']) for (const [name,r] of Object.entries(pack[group] || {})) if (r?.w) assert.ok(r.x+r.w<=W && r.y+r.h<=H,`${id} ${group} ${name}`);
  }
  assert.equal([...packed].filter(k=>k.startsWith('finn')).length,38);
});

test('a verified first look is timed once, pauses and never replays from a saved sword',()=>{
  const w=world(), m=createMoods();
  w.location.area='capital';
  m.observe(w);
  w.cityLife={eileenSwordSeenItemId:'first'};
  m.observe(w);
  assert.equal(m.stage.playing('eileen').name,'know-mark');
  m.step(w,1,true);
  assert.equal(m.stage.clock,0);
  for(let i=0;i<60;i++) m.step(w,.1,false);
  m.observe(w);
  assert.equal(m.stage.playing('eileen'),null);
  const loaded=createMoods();
  loaded.observe(w);
  assert.equal(loaded.stage.playing('eileen'),null);
});
test('the actual craft grade selects the gesture and the actor resets on departure',()=>{
  const w=world(), m=createMoods();
  m.observe(w);
  for(const grade of [0,2]) {
    const itemId='blade'+grade;
    w.forge.lastForgeSnapshot={itemId};
    w.items[itemId]={formed:true,grade};
    m.observe(w);
    assert.equal(m.stage.playing('smith').name,grade?'judge-fine':'judge-plain');
  }
  w.location.area='capital';
  m.observe(w);
  assert.equal(m.stage.playing('smith'),null);
});
