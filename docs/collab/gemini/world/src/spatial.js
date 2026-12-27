// C05: Unified Spatial Model & Bidirectional Coordinate Transforms.
// Reuses existing 2200x3800 world geometry (north = -y), OVERWORLD_ANCHORS, and INTERIORS
// without altering any legacy anchor coordinates or turning local artwork bounds into world walls!

import { WORLD } from '../../../../../src/sim/data.ts';
import { INTERIORS } from './interiors.js';

export const WORLD_SPACE = Object.freeze({
  width: WORLD.width,   // 2200
  height: WORLD.height, // 3800
  northSignY: -1,       // Moving north decreases y
  gateY: WORLD.gateY,   // 3050
});

// Canonical existing overworld anchors aligned with `docs/collab/world-routes.json` & `docs/collab/codex/continuity/anchors.json`.
export const CANONICAL_WORLD_POINTS = Object.freeze({
  shopDoor: Object.freeze({ x: 895, y: 3430 }),
  square: Object.freeze({ x: 1100, y: 3350 }),
  guildDoor: Object.freeze({ x: 1310, y: 3430 }),
  gateInside: Object.freeze({ x: 1100, y: 3090 }),
  gateOutside: Object.freeze({ x: 1100, y: 2990 }),
  fork: Object.freeze({ x: 1100, y: 2740 }),
  westCart: Object.freeze({ x: 550, y: 2315 }),
  windmill: Object.freeze({ x: 1520, y: 2660 }),
  eastBridge: Object.freeze({ x: 1635, y: 2220 }),
  riverpost: Object.freeze({ x: 430, y: 1960 }),
  minecamp: Object.freeze({ x: 1690, y: 1960 }),
  ashfort: Object.freeze({ x: 1100, y: 1130 }),
  // C09 Dawn Capital district extensions (all strictly south of North Wall y >= 3068, never West Bridge!)
  royalGuildSteps: Object.freeze({ x: 1235, y: 3355 }),
  canalArcade: Object.freeze({ x: 960, y: 3560 }),
  lanternAlleyGate: Object.freeze({ x: 1445, y: 3355 }),
  bakeryBackroom: Object.freeze({ x: 1560, y: 3475 }),
});

/**
 * Verified alignment sample from `docs/collab/codex/continuity/anchors.json`:
 * 5th-round street corner artwork (576x576) aligns localDoor (160, 356) <-> worldDoor (895, 3430)
 * at localUnitsPerWorldUnit = 1 (so local (170, 370) <-> world (905, 3444)).
 * NOTE: Image bounds are strictly a drawing reference — NEVER a world movement boundary!
 */
export const FIFTH_ROUND_CORNER_PROJECTION = Object.freeze({
  id: 'capital-shop-corner',
  imageSize: Object.freeze({ w: 576, h: 576 }),
  originWorldX: 735, // 895 - 160
  originWorldY: 3074, // 3430 - 356
  originLocalX: 0,
  originLocalY: 0,
  localUnitsPerWorldUnit: 1,
});

/**
 * Converts world coordinates (wx, wy) into a scene segment's local pixel coordinates (lx, ly).
 * Reversible with `localToWorld(projection, lx, ly)`.
 */
export function worldToLocal(projection, wx, wy) {
  const scale = projection.localUnitsPerWorldUnit || projection.scale || 1;
  const ox = projection.originWorldX ?? 0;
  const oy = projection.originWorldY ?? 0;
  const lx0 = projection.originLocalX ?? 0;
  const ly0 = projection.originLocalY ?? 0;
  return {
    x: Number(((wx - ox) * scale + lx0).toFixed(4)),
    y: Number(((wy - oy) * scale + ly0).toFixed(4)),
  };
}

/**
 * Converts scene segment local pixel coordinates (lx, ly) back into world coordinates (wx, wy).
 * Exact inverse of `worldToLocal(projection, wx, wy)`.
 */
export function localToWorld(projection, lx, ly) {
  const scale = projection.localUnitsPerWorldUnit || projection.scale || 1;
  const ox = projection.originWorldX ?? 0;
  const oy = projection.originWorldY ?? 0;
  const lx0 = projection.originLocalX ?? 0;
  const ly0 = projection.originLocalY ?? 0;
  return {
    x: Number((((lx - lx0) / scale) + ox).toFixed(4)),
    y: Number((((ly - ly0) / scale) + oy).toFixed(4)),
  };
}

/**
 * Bidirectional doorway anchor mapping separating interior local space (`shop`, `guild`, `mine`)
 * from exterior overworld coordinates without conflating the two coordinate spaces!
 */
export function getInteriorWorldPortal(areaId) {
  const room = INTERIORS[areaId];
  if (!room?.exitPoint) return null;
  return {
    areaId,
    roomSize: { width: room.width, height: room.height },
    interiorEntry: { x: room.entrySpawn.x, y: room.entrySpawn.y },
    interiorExit: { x: room.exitPoint.x, y: room.exitPoint.y },
    worldDoor: { x: room.exitPoint.targetX, y: room.exitPoint.targetY },
  };
}

export function interiorLocalToWorldRef(areaId, rx, ry) {
  const portal = getInteriorWorldPortal(areaId);
  if (!portal) return null;
  return {
    space: 'world-ref',
    areaId,
    x: Number((portal.worldDoor.x + (rx - portal.interiorExit.x)).toFixed(4)),
    y: Number((portal.worldDoor.y + (ry - portal.interiorExit.y)).toFixed(4)),
  };
}

export function worldRefToInteriorLocal(areaId, wx, wy) {
  const portal = getInteriorWorldPortal(areaId);
  if (!portal) return null;
  return {
    space: 'interior-local',
    areaId,
    x: Number((portal.interiorExit.x + (wx - portal.worldDoor.x)).toFixed(4)),
    y: Number((portal.interiorExit.y + (wy - portal.worldDoor.y)).toFixed(4)),
  };
}
