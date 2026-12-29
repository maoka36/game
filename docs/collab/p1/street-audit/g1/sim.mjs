// Street patrol contact simulator. Imports production modules from a frozen worktree.
import { pathToFileURL } from 'node:url';

export const SEED = 20261230;
export const DT60 = 1 / 60;
export const DT30 = 1 / 30;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ellipse = (a, b) => Math.hypot(a.x - b.x, 2 * (a.y - b.y));
export const euclid = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const round1 = (n) => Math.round(n * 10) / 10;
export const xy = (p) => ({ x: round1(p.x), y: round1(p.y) });

export async function loadVersion(root) {
  const href = (rel) => pathToFileURL(`${root}/${rel}`).href;
  const scene = await import(href('capital/market/play/scene.js'));
  const space = await import(href('capital/space.js'));
  const patrol = await import(href('docs/collab/gemini/world/src/city-patrol.js'));
  const actors = await import(href('capital/pixel/pixel-actors.js'));
  const district = await import(href('capital/royal/play/pixel-district.js'));
  const isNew = typeof space.canPassOnStreet === 'function' && typeof district.walkStreet === 'function';
  return { root, scene, space, patrol, actors, district, isNew };
}

export function crowdFrom(scene) {
  return scene.FOLK.filter((q) => !q.side || q.side === 'front').map((q) => ({
    id: q.id,
    x: Math.round(q.at[0]),
    y: Math.round(q.at[1]),
    r: 27,
  }));
}

export function interactDist(player, guard) {
  return Math.hypot(guard.x - player.x, (guard.y - player.y) * 1.5);
}

export function canTalk(player, guard) {
  return interactDist(player, guard) < 58;
}

function applyOldDrawOffset(state, guard, player, dt) {
  const offset = guard.x - player.x;
  const space = Math.max(0, Math.min(1, (77 - Math.abs(guard.y - player.y)) / 42));
  const near = Math.max(0, 55 - Math.abs(offset)) * space;
  const shift = (offset >= 0 ? 1 : -1) * near;
  state.guardOffset += (shift - state.guardOffset) * (1 - Math.exp(-dt * 8));
  return {
    x: guard.x + state.guardOffset,
    y: guard.y,
    offset: state.guardOffset,
  };
}

export function createSim(ver, { phase = 0, player, dt = DT60 } = {}) {
  const engine = { cityPatrol: new ver.patrol.CityPatrolManager({ eileen: phase }) };
  const hero = ver.actors.createHero(168);
  const crowd = crowdFrom(ver.scene);
  const startGuard = ver.space.patrolPoint(engine);
  const state = {
    ver,
    engine,
    hero,
    crowd,
    dt,
    side: 'front',
    player: { x: player.x, y: player.y },
    streetPlayer: { x: player.x, y: player.y },
    guardOffset: 0,
    talking: false,
    time: 0,
    frames: [],
  };
  if (!ver.scene.onFloor('front', state.player.x, state.player.y)) {
    throw new Error(`player off floor ${state.player.x},${state.player.y}`);
  }
  state.guard = startGuard;
  return state;
}

function solidsFor(state) {
  const guard = state.ver.space.patrolPoint(state.engine);
  if (state.ver.isNew) {
    return [...state.crowd, { ...guard, r: state.ver.space.guardSpace }];
  }
  return state.crowd;
}

function movePlayer(state, v) {
  const { ver, hero, side } = state;
  const { x, y } = state.player;
  const solids = solidsFor(state);
  const ok = (a, b) => ver.scene.onFloor(side, a, b);
  const slideFn = ver.isNew
    ? (a, b, c, d) => ver.district.walkStreet(side, a, b, c, d, solids)
    : (a, b, c, d) => ver.actors.sidestep(a, b, ...ver.scene.slide(side, a, b, c, d), solids, ok);
  const next = hero.step(state.dt, v, x, y, slideFn);
  state.player = { x: next[0], y: next[1] };
  state.streetPlayer = state.player;
}

function stepPatrol(state) {
  const { ver, engine, dt } = state;
  if (ver.isNew) {
    engine.cityPatrol.step(dt, (from, to) =>
      ver.space.canPassOnStreet(from, to, state.streetPlayer, state.crowd),
    );
  } else {
    engine.cityPatrol.step(dt);
  }
}

export function snapshot(state) {
  const guard = state.ver.space.patrolPoint(state.engine);
  const actor = state.engine.cityPatrol.getActor('eileen');
  const drawn = state.ver.isNew
    ? { x: guard.x, y: guard.y, offset: 0 }
    : applyOldDrawOffset(state, guard, state.player, state.dt);
  const screenFoot = { x: Math.round(drawn.x), y: Math.round(drawn.y) };
  const interact = { x: guard.x, y: guard.y };
  return {
    t: round1(state.time),
    phase: round1(state.engine.cityPatrol.getPhase('eileen')),
    player: xy(state.player),
    worldFoot: xy(guard),
    screenFoot,
    interact,
    drawOffset: round1(drawn.offset),
    state: actor.state,
    moving: actor.moving,
    paused: !!actor.paused,
    worldEllipse: round1(ellipse(state.player, guard)),
    screenEllipse: round1(ellipse(state.player, screenFoot)),
    interactEllipse: round1(ellipse(state.player, interact)),
    talk: canTalk(state.player, interact),
    playerOnFloor: state.ver.scene.onFloor('front', state.player.x, state.player.y),
    guardOnFloor: state.ver.scene.onFloor('front', guard.x, guard.y),
  };
}

export function stepFrame(state, v) {
  const prevPlayer = { ...state.player };
  const prevGuard = state.ver.space.patrolPoint(state.engine);
  const input = state.talking ? { x: 0, y: 0 } : v;
  movePlayer(state, input);
  stepPatrol(state);
  state.time += state.dt;
  const snap = snapshot(state);
  snap.playerStep = round1(euclid(prevPlayer, state.player));
  snap.guardStep = round1(euclid(prevGuard, snap.worldFoot));
  snap.input = { x: input.x, y: input.y };
  snap.holding = Math.hypot(input.x, input.y) >= 0.04;
  return snap;
}

export function tryEscape(state) {
  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7],
  ];
  let best = 0;
  const { ver, side } = state;
  const solids = solidsFor(state);
  const ok = (a, b) => ver.scene.onFloor(side, a, b);
  for (const [dx, dy] of dirs) {
    const n = Math.hypot(dx, dy);
    const vx = (dx / n) * 8;
    const vy = (dy / n) * 8;
    let nx, ny;
    if (ver.isNew) {
      [nx, ny] = ver.district.walkStreet(side, state.player.x, state.player.y, vx, vy, solids);
    } else {
      [nx, ny] = ver.actors.sidestep(
        state.player.x,
        state.player.y,
        ...ver.scene.slide(side, state.player.x, state.player.y, vx, vy),
        solids,
        ok,
      );
    }
    best = Math.max(best, Math.hypot(nx - state.player.x, ny - state.player.y));
  }
  return best;
}

export function placeNear(ver, engine, spec) {
  const guard = ver.space.patrolPoint(engine);
  const actor = engine.cityPatrol.getActor('eileen');
  const face = actor.facing || 1;
  let x = guard.x;
  let y = guard.y;
  if (spec.kind === 'ahead') {
    x = guard.x + face * spec.dist;
    y = guard.y + (spec.dy || 0);
  } else if (spec.kind === 'behind') {
    x = guard.x - face * spec.dist;
    y = guard.y + (spec.dy || 0);
  } else if (spec.kind === 'north') {
    x = guard.x + (spec.dx || 0);
    y = guard.y - spec.dist;
  } else if (spec.kind === 'south') {
    x = guard.x + (spec.dx || 0);
    y = guard.y + spec.dist;
  } else if (spec.kind === 'abs') {
    x = spec.x;
    y = spec.y;
  }
  if (ver.scene.onFloor('front', x, y)) return { x, y, guard, actor };
  for (let r = 4; r < 80; r += 4) {
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const nx = x + Math.cos(a) * r;
      const ny = y + Math.sin(a) * r;
      if (ver.scene.onFloor('front', nx, ny)) return { x: nx, y: ny, guard, actor, snapped: true };
    }
  }
  return null;
}

export function toward(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const n = Math.hypot(dx, dy) || 1;
  return { x: dx / n, y: dy / n };
}
