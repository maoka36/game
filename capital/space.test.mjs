import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { restoreScene, northGate, streetStops, locateStreet, patrolPoint } from './space.js';
import { onFloor } from './royal/play/scene.js';
import { onRoom } from './halls/play/walk.js';
import { EILEEN_STOP, evaluatePatrolAt } from '../docs/collab/gemini/world/src/city-patrol.js';
const { rooms } = JSON.parse(readFileSync(new URL('./halls/rooms.json', import.meta.url)));
test('all street destinations and patrol points are on the walkable plane', () => {
  for (const [key, pt] of Object.entries(streetStops)) {
    const side = key === 'canalArcade' ? 'back' : 'front';
    assert.equal(onFloor(side, ...pt), true, key);
    assert.equal(locateStreet(...pt, side), key);
  }
  assert.ok(onFloor('front', ...northGate.inside));
  for (let i = 0; i < 750; i++) {
    const p = patrolPoint({ cityPatrol: { getActor: id => evaluatePatrolAt(id, i / 10) } });
    assert.ok(onFloor('front', p.x, p.y), JSON.stringify(p));
  }
});
test('recover a save taken in a doorway without moving valid players or touching money', () => {
  for (const [area, room] of Object.entries(rooms)) {
    const s = { gold: 51, location: { area, x: -100, y: -400 } };
    restoreScene(s, rooms);
    assert.ok(onRoom(room, s.location.x, s.location.y));
    const copy = structuredClone(s);
    restoreScene(s, rooms);
    assert.deepEqual(s, copy);
    assert.equal(s.gold, 51);
  }
});
test('out of range city coordinates recover to the shop door on the correct map', () => {
  const s = { location: { area: 'capital', x: 9000, y: 9999, overworldPos: {} }, map: { visited: [] } };
  restoreScene(s, rooms);
  assert.deepEqual(s.location.overworldPos, { x: 895, y: 3430 });
  assert.deepEqual([s.location.x,s.location.y],streetStops.shop);
});

import { preferredOrder } from './orders.js';
test('a carried ticket takes precedence over the introduction, which does not settle an order', () => {
  const guild = { smallOrderAccepted: true, smallOrderDone: false };
  const s = { social: { smallGuild: guild }, forge: {} };
  assert.equal(preferredOrder(s), 'smallGuildBatch');
  s.forge.activeOrderSlip = { slipKey: 'whiteFeather', orderId: 'a' };
  assert.equal(preferredOrder(s), 'whiteFeather');
  s.forge.orderStates = { a: 'settled' };
  assert.equal(preferredOrder(s), 'smallGuildBatch');
  assert.equal(guild.smallOrderDone, false);
  guild.smallOrderDone = true;
  assert.equal(preferredOrder(s), 'whiteFeather');
});

test('the shared journal pin is walkable and a visitor there can talk to the patrol', () => {
  const p = patrolPoint({ cityPatrol:{getActor:()=>EILEEN_STOP} });
  assert.equal(onFloor('front',p.x,p.y),true);
  let closest=Infinity;
  for (let i=0;i<300;i++) {
    const guard=patrolPoint({ cityPatrol:{getActor:id=>evaluatePatrolAt(id,i/10)} });
    closest=Math.min(closest,Math.hypot(p.x-guard.x,(p.y-guard.y)*1.5));
  }
  assert.ok(closest<58);
});
