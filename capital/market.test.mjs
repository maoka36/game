import { test } from 'vitest';
import assert from 'node:assert/strict';
import M from './market/market.json' with { type: 'json' };
import { SPOTS, onFloor, sideOf, zone, camLimit } from './market/play/scene.js';
import { onRoom } from './halls/play/walk.js';
import { restoreScene } from './space.js';
import { marketLines } from './market/lines.js';

test('each market door has one destination with a safe exit and a valid reload location', () => {
  for (const [area,r] of Object.entries(M.rooms)) {
    const d = SPOTS.filter(q=>q.id===r.spotKey);
    assert.equal(d.length,1);
    assert.equal(d[0].action,'hall-enter');
    assert.equal(d[0].room,area);
    for(const [x,y] of [d[0].at,r.exit.landing.street]) {
      assert.ok(onFloor('front',x,y));
      assert.equal(sideOf('back',x,y),'front');
      assert.ok(zone('front',x,y).includes(area==='bakery-front'?'面包':'酒馆'));
      for (const [w,h] of [[320,568],[390,844],[844,390]]) {
        const [cx,cy] = camLimit('front',x,y-h*0.6,w,h);
        assert.ok(cx<=x && x<cx+w && cy<=y && y<cy+h);
      }
    }
    const s={ location:{area,x:9000,y:9999} };
    restoreScene(s,M.rooms);
    assert.deepEqual([s.location.x,s.location.y],r.points.entry.at);
    for (const pt of Object.values(r.points)) assert.ok(onRoom(r,...pt.at));
  }
});

test('the market uses the same walk plane and does not overwrite the patrol route', () => {
  for (const p of M.props) {
    const center = [0,1].map(i => p.solid.reduce((n,pt)=>n+pt[i],0)/p.solid.length);
    assert.ok(!onFloor('front',...center),p.id);
  }
  for (const id of ['guild-door','lamp-door','mk-bakery','mk-tavern','gate']) {
    assert.equal(SPOTS.filter(q=>q.id===id).length,1);
  }
  assert.ok(!SPOTS.some(q=>q.id.startsWith('demo-')));
});

test('shopkeepers require a verified receipt, not an order flag or an unrelated sword', () => {
  const s = { social:{smallGuild:{smallOrderDone:true}},cityLife:{eileenSwordSeenItemId:'other'},items:{} };
  const before=structuredClone(s);
  for(const [area,r] of Object.entries(M.rooms)) {
    for (const k of [...Object.keys(r.points).filter(k=>r.points[k].object),...r.people.map(q=>q.key)]) {
      const lines=marketLines(area,k,s);
      assert.ok(lines?.length,k);
      assert.ok(!lines.join('').includes('七号'));
      assert.ok(!lines.join('').includes('艾琳'));
    }
  }
  assert.deepEqual(s,before);
  assert.equal(marketLines('lamp-backroom','rack',s),undefined);
});
