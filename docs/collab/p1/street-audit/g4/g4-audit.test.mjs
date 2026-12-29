/**
 * G4 低帧 / 转屏几何 / 存档恢复。只读生产模块，不改判定。
 * 用 vitest 加载，因为 pixel-actors 依赖无 import attribute 的 JSON。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { test } from 'vitest';

const ROOT = process.env.AUDIT_ROOT;
const OUT = process.env.AUDIT_OUT;
const VERSION = process.env.AUDIT_VERSION;
const SEED = Number(process.env.AUDIT_SEED || 20261230);
const SIZES = [[320, 568], [390, 844], [844, 390]];
const DTS = [
  { id: '60fps', dt: 1 / 60 },
  { id: 'raf-clamp-20fps', dt: 0.05 },
  { id: '10fps', dt: 0.1 },
  { id: '5fps', dt: 0.2 },
  { id: '2fps', dt: 0.5 },
];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const CARDINAL = [[1, 0], [-1, 0], [0, 1], [0, -1]];

if (!ROOT || !OUT || !VERSION) throw new Error('需要 AUDIT_ROOT、AUDIT_OUT、AUDIT_VERSION');

function mulberry32(a) {
  return function rand() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(SEED);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const round1 = (n) => Math.round(n * 10) / 10;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

function viewScale(width, height) {
  const k = Math.max(1, Math.max(1, Math.ceil(height / 605), Math.ceil(width / 470)));
  return { k, vw: Math.ceil(width / k), vh: Math.ceil(height / k) };
}

function centroid(pts) {
  return [0, 1].map((i) => pts.reduce((n, p) => n + p[i], 0) / pts.length);
}

function solidsOf(scene, propIds) {
  const out = [];
  if (scene.STREET_SOLIDS) {
    for (const [side, group] of Object.entries(scene.STREET_SOLIDS)) {
      for (const [name, pts] of Object.entries(group)) out.push({ name, side, pts });
    }
    const streetBoth = Object.keys(scene.STREET_SOLIDS.both || {}).length;
    (scene.BLOCK.both || []).slice(streetBoth).forEach((pts, i) => {
      out.push({ name: propIds[i] || `market-${i}`, side: 'both', pts });
    });
    return out;
  }
  for (const side of ['front', 'back', 'both']) {
    (scene.BLOCK[side] || []).forEach((pts, i) => {
      const name = side === 'both' && i >= 4 ? (propIds[i - 4] || `market-${i}`) : `${side}-${i}`;
      out.push({ name, side, pts });
    });
  }
  return out;
}

const planesOf = (side) => (side === 'both' ? ['front', 'back'] : [side]);

async function loadMods() {
  const href = (rel) => pathToFileURL(`${ROOT}/${rel}`).href;
  const scene = await import(href('capital/market/play/scene.js'));
  const space = await import(href('capital/space.js'));
  const actors = await import(href('capital/pixel/pixel-actors.js'));
  let walkStreet = null;
  try { ({ walkStreet } = await import(href('capital/royal/play/pixel-district.js'))); } catch { walkStreet = null; }
  return { scene, space, actors, walkStreet };
}

function makeWalk(mods) {
  const { scene, actors, walkStreet } = mods;
  if (typeof walkStreet === 'function') return (side, x, y, dx, dy, solid = []) => walkStreet(side, x, y, dx, dy, solid);
  return (side, x, y, dx, dy, solid = []) => actors.sidestep(x, y, ...scene.slide(side, x, y, dx, dy), solid, (a, b) => scene.onFloor(side, a, b));
}

function recoverStep(scene, side, x, y) {
  if (scene.onFloor(side, x, y)) return [x, y, side];
  const [nx, ny] = scene.slide(side, x, y, 0, 0);
  const next = scene.sideOf(side, nx, ny);
  return [nx, ny, next !== side && scene.onFloor(next, nx, ny) ? next : side];
}

function walkAway(walk, scene, side, x, y) {
  let best = 0, moved = false;
  for (const step of [6, 2, 1]) {
    const steps = step === 1 ? 48 : step === 2 ? 36 : 24;
    for (const [dx, dy] of DIRS) {
      let px = x, py = y, s = side;
      for (let i = 0; i < steps; i++) {
        [px, py] = walk(s, px, py, dx * step, dy * step, []);
        const next = scene.sideOf(s, px, py);
        if (next !== s && scene.onFloor(next, px, py)) s = next;
      }
      const d = dist(px, py, x, y);
      if (d > best) best = d;
      if (d >= 12) { moved = true; return { best: round1(best), moved }; }
    }
  }
  return { best: round1(best), moved };
}

function oppositeTunnel(scene, solids, side, x0, y0, x1, y1) {
  if (!scene.onFloor(side, x0, y0) || !scene.onFloor(side, x1, y1)) return null;
  if (dist(x0, y0, x1, y1) < 8) return null;
  for (const solid of solids) {
    if (solid.side !== 'both' && solid.side !== side) continue;
    const [cx, cy] = centroid(solid.pts);
    const v0x = x0 - cx, v0y = y0 - cy, v1x = x1 - cx, v1y = y1 - cy;
    if (v0x * v1x + v0y * v1y >= 0) continue;
    const n = Math.max(4, Math.ceil(dist(x0, y0, x1, y1)));
    let hit = false;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (!scene.onFloor(side, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) { hit = true; break; }
    }
    if (hit) return solid.name;
  }
  return null;
}

function restoreSave(space, side, x, y) {
  const s = { location: { area: 'capital', streetSide: side, x, y, overworldPos: {} }, map: { visited: [] } };
  space.restoreScene(s, {});
  return { x: s.location.x, y: s.location.y, side: s.location.streetSide || side };
}

function collectWalkable(scene, step = 12) {
  const pts = [];
  for (const side of ['front', 'back']) {
    for (let x = 8; x <= 3020; x += step) {
      for (let y = 80; y <= 700; y += step) {
        if (scene.onFloor(side, x, y)) pts.push([side, x, y]);
      }
    }
  }
  return pts;
}

function boundaryPoints(solids) {
  const pts = [];
  for (const solid of solids) {
    const c = centroid(solid.pts);
    for (const plane of planesOf(solid.side)) {
      pts.push({ kind: 'center', name: solid.name, side: plane, x: c[0], y: c[1] });
      for (let i = 0; i < solid.pts.length; i++) {
        const [x, y] = solid.pts[i];
        const [x2, y2] = solid.pts[(i + 1) % solid.pts.length];
        pts.push({ kind: 'vertex', name: solid.name, side: plane, x, y });
        pts.push({ kind: 'edge', name: solid.name, side: plane, x: (x + x2) / 2, y: (y + y2) / 2 });
      }
    }
  }
  return pts;
}

test('g4 street audit', async () => {
  mkdirSync(OUT, { recursive: true });
  const mods = await loadMods();
  const { scene, space, actors } = mods;
  const walk = makeWalk(mods);
  const propIds = JSON.parse(readFileSync(`${ROOT}/capital/market/market.json`, 'utf8')).props.map((p) => p.id);
  const solids = solidsOf(scene, propIds);
  const walkable = collectWalkable(scene, 12);
  const failures = [];
  const noteFail = (row) => { if (failures.length < 120) failures.push(row); };

  const saveCases = [];
  for (const p of boundaryPoints(solids)) saveCases.push({ group: 'boundary', ...p });
  for (let i = 0; i < 240; i++) {
    const [side, x, y] = pick(walkable);
    saveCases.push({ group: 'random-walkable', name: 'floor', side, x, y });
  }

  let saveN = 0, saveInside = 0, saveStuck = 0, saveMoved = 0, saveDoor = 0;
  const saveFails = [];
  const stuckSaves = [];
  for (const cse of saveCases) {
    saveN++;
    const beforeOn = scene.onFloor(cse.side, cse.x, cse.y);
    const restored = restoreSave(space, cse.side, cse.x, cse.y);
    const [sx, sy, ss] = recoverStep(scene, restored.side, restored.x, restored.y);
    const on = scene.onFloor(ss, sx, sy);
    const away = on ? walkAway(walk, scene, ss, sx, sy) : { best: 0, moved: false };
    const row = {
      group: cse.group, name: cse.name,
      from: [cse.side, round1(cse.x), round1(cse.y)],
      beforeOn,
      restored: [restored.side, round1(restored.x), round1(restored.y)],
      afterStep: [ss, round1(sx), round1(sy)],
      onFloor: on, walkBest: away.best, canWalk: away.moved,
    };
    if (!beforeOn && dist(restored.x, restored.y, cse.x, cse.y) > 0.2) saveMoved++;
    if (Math.hypot(restored.x - 160, restored.y - 356) < 1.5) saveDoor++;
    if (!on) {
      saveInside++;
      const fail = { kind: 'save-inside-entity', ...row };
      saveFails.push(fail); noteFail(fail);
    } else if (!away.moved) {
      saveStuck++;
      const fail = { kind: 'save-cannot-walk', ...row };
      saveFails.push(fail); stuckSaves.push(fail); noteFail(fail);
    }
  }

  const approach = [];
  for (const solid of solids) {
    const c = centroid(solid.pts);
    for (const plane of planesOf(solid.side)) {
      for (const [dx, dy] of CARDINAL) {
        for (const gap of [12, 22]) {
          const x = c[0] + dx * gap, y = c[1] + dy * gap;
          if (scene.onFloor(plane, x, y)) approach.push({ name: solid.name, side: plane, x, y, dx: -dx, dy: -dy });
        }
      }
    }
  }
  for (let i = 0; i < 160; i++) {
    const [side, x, y] = pick(walkable);
    const [dx, dy] = pick(DIRS);
    approach.push({ name: 'random', side, x, y, dx, dy });
  }

  const lowfps = { byDt: {}, n: 0, tunnel: 0, inside: 0, stuck: 0 };
  const tunnelSamples = [];
  const stuckLow = [];
  for (const { id, dt } of DTS) {
    const bucket = { n: 0, tunnel: 0, inside: 0, stuck: 0, maxStep: 0 };
    for (const cse of approach) {
      bucket.n++; lowfps.n++;
      const hero = actors.createHero(168);
      let x = cse.x, y = cse.y, side = cse.side;
      const len = Math.hypot(cse.dx, cse.dy) || 1;
      const v = { x: cse.dx / len, y: cse.dy / len };
      let tunneled = null, wentInside = false;
      for (let f = 0; f < 12; f++) {
        const [nx, ny] = hero.step(dt, v, x, y, (a, b, c, d) => walk(side, a, b, c, d, []));
        bucket.maxStep = Math.max(bucket.maxStep, dist(nx, ny, x, y));
        const hit = oppositeTunnel(scene, solids, side, x, y, nx, ny);
        if (hit) tunneled = hit;
        x = nx; y = ny;
        const next = scene.sideOf(side, x, y);
        if (next !== side && scene.onFloor(next, x, y)) side = next;
        if (!scene.onFloor(side, x, y)) wentInside = true;
      }
      const away = scene.onFloor(side, x, y) ? walkAway(walk, scene, side, x, y) : { moved: false, best: 0 };
      if (tunneled) {
        bucket.tunnel++; lowfps.tunnel++;
        const fail = { kind: 'lowfps-tunnel', dt: id, name: tunneled, from: [cse.side, round1(cse.x), round1(cse.y)], to: [side, round1(x), round1(y)] };
        if (tunnelSamples.length < 16) tunnelSamples.push(fail);
        noteFail(fail);
      }
      if (wentInside || !scene.onFloor(side, x, y)) {
        bucket.inside++; lowfps.inside++;
        noteFail({ kind: 'lowfps-inside', dt: id, name: cse.name, from: [cse.side, round1(cse.x), round1(cse.y)], to: [side, round1(x), round1(y)] });
      } else if (!away.moved) {
        bucket.stuck++; lowfps.stuck++;
        const fail = { kind: 'lowfps-cannot-walk', dt: id, name: cse.name, at: [side, round1(x), round1(y)], walkBest: away.best };
        stuckLow.push(fail); noteFail(fail);
      }
    }
    bucket.maxStep = round1(bucket.maxStep);
    lowfps.byDt[id] = bucket;
  }

  const rotate = { n: 0, offscreen: 0, bySize: {} };
  const landmarks = [
    ['front', 160, 356], ['front', 430, 329], ['front', 868, 540], ['front', 950, 365],
    ['back', 1217, 342], ['front', 1642, 250], ['front', 1980, 230], ['front', 2500, 140],
  ];
  for (const p of walkable.filter((_, i) => i % 13 === 0).slice(0, 80)) landmarks.push(p);
  for (const [w, h] of SIZES) {
    const { vw, vh } = viewScale(w, h);
    const bucket = { n: 0, offscreen: 0, vw, vh };
    for (const [side, x, y] of landmarks) {
      if (!scene.onFloor(side, x, y)) continue;
      bucket.n++; rotate.n++;
      const lookY = y - Math.max(vh * 0.62, Math.min(vh - 14, 150));
      const [cx, cy] = scene.camLimit(side, x, lookY, vw, vh);
      const visible = x >= cx && x < cx + vw && y >= cy && y < cy + vh;
      if (!visible) {
        bucket.offscreen++; rotate.offscreen++;
        noteFail({ kind: 'rotate-offscreen', size: `${w}x${h}`, at: [side, round1(x), round1(y)], cam: [round1(cx), round1(cy), vw, vh] });
      }
    }
    rotate.bySize[`${w}x${h}`] = bucket;
  }

  const stuckFirst = [...stuckSaves, ...stuckLow];
  const summary = {
    version: VERSION, root: ROOT, seed: SEED,
    commitHint: VERSION === 'old' ? '90b05bb3f46b8607a6ca1fd75600937810ff02f9' : '815ede43137250de25d8a6c21568153b313ec3f4',
    walkStreet: typeof mods.walkStreet === 'function',
    walkableGrid12: walkable.length,
    solids: solids.length,
    save: { n: saveN, inside: saveInside, cannotWalk: saveStuck, recoveredFromSolid: saveMoved, teleportedDoor: saveDoor, fails: saveFails.length },
    lowfps, rotate,
    failureCount: failures.length,
    stuckCount: stuckFirst.length,
    tunnelSamples,
    stuckSaves: stuckSaves.slice(0, 20),
    rafNote: 'boot.js 把 RAF dt 钳到 0.05；10/5/2fps 是直接调用 hero.step 的边界反例。穿模按单帧两端在实体对侧且连线穿过实体统计。',
  };

  writeFileSync(`${OUT}/summary.json`, JSON.stringify(summary, null, 2));
  writeFileSync(`${OUT}/failures.json`, JSON.stringify({ seed: SEED, n: failures.length, items: failures }, null, 2));
  writeFileSync(`${OUT}/stuck.json`, JSON.stringify({ seed: SEED, n: stuckFirst.length, items: stuckFirst }, null, 2));
}, 600000);
