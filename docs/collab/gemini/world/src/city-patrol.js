// L05 & L08: Reusable, Data-Driven Dawn Capital City Patrol Runner (`eileen`).
// STRICT GUARANTEES:
//   - Driven exclusively by in-game simulation time (`dt`), ZERO real-world dates, ZERO long waits!
//   - Smooth walkable waypoints & stops strictly clear of all doorways, walls, fountain, market, dummies & legacy routes.
//   - Freezes cleanly when paused during conversation (turning to face the player) and resumes smoothly on close.
//   - Single unique actor instance per NPC ID — NEVER duplicates NPCs active elsewhere!

// The journal and both maps point to the middle of the same patrol walk.
export const EILEEN_STOP = Object.freeze({ id: 'eileenPatrol', name: '晨曦广场 · 巡哨艾琳', x: 1120, y: 3312 });

export const CITY_PATROL_ROUTES = Object.freeze({
  eileen: Object.freeze({
    npcId: 'eileen',
    name: '艾琳',
    roleTitle: '城防巡哨',
    area: 'overworld',
    speed: 52, // px/s gentle city patrol pace
    interactRadius: 58,
    waypoints: Object.freeze([
      Object.freeze({ id: 'square_north_west', label: '晨曦广场北步道', x: 1060, y: 3310, dwellSec: 3.4, isStop: true }),
      Object.freeze({ id: 'square_north_east', label: '广场东侧石道', x: 1175, y: 3315, dwellSec: 3.4, isStop: true }),
      Object.freeze({ id: 'north_watch_east', label: '北门东侧哨岗', x: 1220, y: 3220, dwellSec: 3.4, isStop: true }),
      Object.freeze({ id: 'square_north_east_ret', label: '广场东侧石道', x: 1175, y: 3315, dwellSec: 1.4, isStop: false }),
    ]),
  }),
});

function buildTimeline(route) {
  const segs = [];
  let t = 0;
  const wps = route.waypoints;
  for (let i = 0; i < wps.length; i++) {
    const cur = wps[i];
    const next = wps[(i + 1) % wps.length];
    if (cur.dwellSec > 0) {
      segs.push({
        kind: 'dwell',
        startT: t,
        endT: t + cur.dwellSec,
        from: cur,
        to: cur,
      });
      t += cur.dwellSec;
    }
    const dist = Math.hypot(next.x - cur.x, next.y - cur.y);
    const walkDur = Math.max(0.05, dist / Math.max(10, route.speed));
    segs.push({
      kind: 'walk',
      startT: t,
      endT: t + walkDur,
      from: cur,
      to: next,
    });
    t += walkDur;
  }
  return { segs, loopDuration: Math.max(1, t) };
}

const TIMELINES = new Map(
  Object.entries(CITY_PATROL_ROUTES).map(([id, route]) => [id, buildTimeline(route)])
);

/** Pure deterministic patrol position evaluator at a given simulation phase (seconds). */
export function evaluatePatrolAt(npcId, phaseSec = 0) {
  const route = CITY_PATROL_ROUTES[npcId];
  const tl = TIMELINES.get(npcId);
  if (!route || !tl) return null;

  const raw = Number.isFinite(phaseSec) ? phaseSec : 0;
  const wrapped = ((raw % tl.loopDuration) + tl.loopDuration) % tl.loopDuration;
  let seg = tl.segs[tl.segs.length - 1];
  for (const s of tl.segs) {
    if (wrapped >= s.startT && wrapped <= s.endT) {
      seg = s;
      break;
    }
  }

  let x = seg.from.x;
  let y = seg.from.y;
  let moving = false;
  let facing = 1;
  if (seg.kind === 'walk') {
    const u = Math.max(0, Math.min(1, (wrapped - seg.startT) / Math.max(0.001, seg.endT - seg.startT)));
    x = seg.from.x + (seg.to.x - seg.from.x) * u;
    y = seg.from.y + (seg.to.y - seg.from.y) * u;
    moving = true;
    const dx = seg.to.x - seg.from.x;
    facing = Math.abs(dx) > 1 ? (dx >= 0 ? 1 : -1) : 1;
  } else {
    facing = seg.from.x > 1160 ? -1 : 1;
  }

  return {
    npcId: route.npcId,
    name: route.name,
    roleTitle: route.roleTitle,
    area: route.area,
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
    facing,
    moving,
    state: moving ? 'walking' : 'dwelling',
    stopId: seg.from.id,
    stopLabel: seg.from.label,
    nextStopId: seg.to.id,
    phaseSec: Number(wrapped.toFixed(2)),
    loopDuration: Number(tl.loopDuration.toFixed(2)),
    interactRadius: route.interactRadius,
  };
}

export class CityPatrolManager {
  constructor(initialPhases = {}) {
    this.actors = new Map();
    for (const [id, route] of Object.entries(CITY_PATROL_ROUTES)) {
      const tl = TIMELINES.get(id);
      const initP = Number.isFinite(initialPhases[id]) ? initialPhases[id] : 0;
      const wrapped = ((initP % tl.loopDuration) + tl.loopDuration) % tl.loopDuration;
      this.actors.set(id, {
        npcId: id,
        phaseSec: wrapped,
        paused: false,
        direction: 1,
        waiting: 0,
        overrideFacing: null,
        route,
        loopDuration: tl.loopDuration,
      });
    }
  }

  step(dt, canMove) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const clamped = Math.min(0.1, dt);
    for (const actor of this.actors.values()) {
      if (actor.paused) continue;
      const next = (actor.phaseSec + actor.direction * clamped + actor.loopDuration) % actor.loopDuration;
      // Never move the sprite independently of patrol time. A pedestrian who
      // remains in the way makes the guard retrace her steps, without a snap.
      if (canMove && !canMove(evaluatePatrolAt(actor.npcId, actor.phaseSec), evaluatePatrolAt(actor.npcId, next))) {
        actor.waiting += clamped;
        if (actor.waiting >= 1) {
          actor.direction *= -1;
          actor.waiting = 0;
        }
        continue;
      }
      actor.waiting = 0;
      actor.phaseSec = next;
    }
  }

  setPaused(npcId, paused, lookAtX = null) {
    const actor = this.actors.get(npcId);
    if (!actor) return;
    actor.paused = Boolean(paused);
    if (actor.paused && typeof lookAtX === 'number' && Number.isFinite(lookAtX)) {
      const cur = evaluatePatrolAt(npcId, actor.phaseSec);
      if (cur) {
        actor.overrideFacing = lookAtX >= cur.x ? 1 : -1;
      }
    } else if (!actor.paused) {
      actor.overrideFacing = null;
    }
  }

  getPhase(npcId) {
    return this.actors.get(npcId)?.phaseSec ?? 0;
  }

  getActor(npcId) {
    const actor = this.actors.get(npcId);
    if (!actor) return null;
    const pose = evaluatePatrolAt(npcId, actor.phaseSec);
    if (!pose) return null;
    if (actor.paused) {
      return {
        ...pose,
        moving: false,
        state: 'paused_talking',
        paused: true,
        facing: actor.overrideFacing ?? pose.facing,
      };
    }
    if (actor.waiting) return { ...pose, paused: false, moving: false, state: 'waiting' };
    if (actor.direction < 0 && pose.moving) {
      return { ...pose, paused: false, facing: -pose.facing, stopId: pose.nextStopId, nextStopId: pose.stopId,
        stopLabel: actor.route.waypoints.find(w => w.id === pose.nextStopId).label };
    }
    return { ...pose, paused: false };
  }

  listActors() {
    const out = [];
    for (const id of this.actors.keys()) {
      const a = this.getActor(id);
      if (a) out.push(a);
    }
    return out;
  }

  getSnapshot() {
    const byId = {};
    for (const id of this.actors.keys()) {
      byId[id] = this.getActor(id);
    }
    return byId;
  }
}
