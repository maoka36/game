// A coordinate is meaningful only within its own scene. Never pass art pixels to WorldSim.
import { DOOR, onFloor, P } from './market/play/scene.js';
import { onRoom } from './halls/play/walk.js';
import { walkable, ROOM } from './pixel/shop-scene.js';

export const northGate = { at: [430, 302], inside: [430, 329], outside: [1100, 2990] };
export const square = [868, 540];
export const worldStops = {
  shop: [895, 3430], square: [1100, 3350], royalGuild: [1235, 3355],
  northGate: [1100, 3090], canalArcade: [960, 3560], lanternAlley: [1560, 3475],
};
export const streetStops = {
  shop: DOOR, square, royalGuild: P(0, 4, 54),
  northGate: northGate.at, canalArcade: P(400, 180), lanternAlley: P(964, 108),
};
export function locateStreet(x, y, side) {
  if (side === 'back' && x < 1580) return 'canalArcade';
  if (x >= 1580) return 'lanternAlley';
  if (Math.hypot(x - 430, y - 302) < 68) return 'northGate';
  if (x < 535) return 'shop';
  if (Math.hypot(x - 950, y - 330) < 160) return 'royalGuild';
  return 'square';
}
export function placeStreet(s, x, y, side) {
  const stop = locateStreet(x, y, side);
  const [wx, wy] = worldStops[stop];
  const loc = s.location;
  loc.x = x;
  loc.y = y;
  loc.streetSide = side;
  if (loc.overworldPos.x !== wx || loc.overworldPos.y !== wy) loc.overworldPos = { x: wx, y: wy };
  if (['royalGuild', 'canalArcade', 'lanternAlley'].includes(stop) && !s.map.visited.includes(stop)) {
    s.map.visited.push(stop);
  }
}

// A save during the door animation may still lie outside the polygon of the room.
// Restore to the inside of that same door, never to a different city or quest step.
export function restoreScene(s, rooms) {
  const loc = s.location;
  const { x, y, area } = loc;
  const r = rooms[area];
  if (r && !onRoom(r, x, y)) [loc.x, loc.y] = r.points.entry.at;
  if (area === 'shop' && !walkable(x, y)) Object.assign(loc, ROOM.entrySpawn);
  if (area === 'capital') {
    const front = onFloor('front', x, y), back = onFloor('back', x, y);
    if (!front && !back) placeStreet(s, ...DOOR, 'front');
    else placeStreet(s, x, y, back && (!front || loc.streetSide === 'back') ? 'back' : 'front');
  }
}

export function patrolPoint(engine) {
  const guard = engine.cityPatrol.getActor('eileen');
  return { ...guard, x: 720 + (guard.x - 1065) * 0.96, y: 566 + (guard.y - 3485) * 0.16 };
}
