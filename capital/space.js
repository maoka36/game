// A coordinate is meaningful only within its own scene. Never pass art pixels to WorldSim.
import { DOOR, onFloor, nearestStreet, P } from './market/play/scene.js';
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
    if (!front && !back) {
      const side = loc.streetSide === 'back' ? 'back' : 'front';
      const safe = nearestStreet(side, x, y);
      if (safe) placeStreet(s, ...safe, side);
      else placeStreet(s, ...DOOR, 'front');
    }
    else placeStreet(s, x, y, back && (!front || loc.streetSide === 'back') ? 'back' : 'front');
  }
}

// South apron of the stairs, east of the clerk and lamp. Preserve the
// world patrol phase and convert only at the street boundary.
// Leave the diagonal from the west street to the guild steps (840,588 → 918,510) free.
const patrolX = 922, patrolScale = 0.82;
export const patrolLookX = x => 1060 + (x - patrolX) / patrolScale;
export function streetGuard(guard) {
  return { ...guard, x: patrolX + (guard.x - 1060) * patrolScale, y: 572 + (guard.y - 3310) * 0.28 };
}
export function patrolPoint(engine) {
  return streetGuard(engine.cityPatrol.getActor('eileen'));
}

export const guardSpace = 42;
export function canPassOnStreet(from, to, player, crowd) {
  if (from.npcId !== 'eileen') return true;
  const a = streetGuard(from), b = streetGuard(to);
  if (!onFloor('front', b.x, b.y)) return false;
  // Same footprint as the player's sidestep. Allow separating when loading
  // an older save in which the two feet already overlapped.
  const closing = p => {
    const next = Math.hypot(b.x - p.x, 2 * (b.y - p.y));
    return next < guardSpace && next < Math.hypot(a.x - p.x, 2 * (a.y - p.y)) - 1e-6;
  };
  return !closing(player) && !crowd.some(closing);
}
