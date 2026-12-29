/**
 * 旧档坐标在新实体内的恢复。旧版只记录这些点当时可走；新版单独记恢复结果。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { test } from 'vitest';

const OLD_ROOT = process.env.OLD_ROOT;
const NEW_ROOT = process.env.NEW_ROOT;
const OUT_OLD = process.env.OUT_OLD;
const OUT_NEW = process.env.OUT_NEW;
const SEED = Number(process.env.AUDIT_SEED || 20261230);

if (!OLD_ROOT || !NEW_ROOT || !OUT_OLD || !OUT_NEW) {
  throw new Error('需要 OLD_ROOT、NEW_ROOT、OUT_OLD、OUT_NEW');
}

function mulberry32(a) {
  return function rand() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(SEED ^ 0x9e3779b9);
const round1 = (n) => Math.round(n * 10) / 10;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

async function load(root) {
  const href = (rel) => pathToFileURL(`${root}/${rel}`).href;
  const scene = await import(href('capital/market/play/scene.js'));
  const space = await import(href('capital/space.js'));
  const actors = await import(href('capital/pixel/pixel-actors.js'));
  let walkStreet = null;
  try { ({ walkStreet } = await import(href('capital/royal/play/pixel-district.js'))); } catch { walkStreet = null; }
  const walk = typeof walkStreet === 'function'
    ? (side, x, y, dx, dy) => walkStreet(side, x, y, dx, dy, [])
    : (side, x, y, dx, dy) => actors.sidestep(x, y, ...scene.slide(side, x, y, dx, dy), [], (a, b) => scene.onFloor(side, a, b));
  return { scene, space, walk };
}

function restoreSave(space, side, x, y) {
  const s = { location: { area: 'capital', streetSide: side, x, y, overworldPos: {} }, map: { visited: [] } };
  space.restoreScene(s, {});
  return { x: s.location.x, y: s.location.y, side: s.location.streetSide || side };
}

function recoverStep(scene, side, x, y) {
  if (scene.onFloor(side, x, y)) return [x, y, side];
  const [nx, ny] = scene.slide(side, x, y, 0, 0);
  const next = scene.sideOf(side, nx, ny);
  return [nx, ny, next !== side && scene.onFloor(next, nx, ny) ? next : side];
}

function walkAway(walk, scene, side, x, y) {
  let best = 0, moved = false;
  for (const [dx, dy] of DIRS) {
    let px = x, py = y, s = side;
    for (let i = 0; i < 36; i++) {
      [px, py] = walk(s, px, py, dx * 6, dy * 6);
      const next = scene.sideOf(s, px, py);
      if (next !== s && scene.onFloor(next, px, py)) s = next;
    }
    const d = Math.hypot(px - x, py - y);
    if (d > best) best = d;
    if (d >= 12) moved = true;
  }
  return { best: round1(best), moved };
}

function collectOverlap(oldScene, newScene, step) {
  const hits = [];
  for (const side of ['front', 'back']) {
    for (let x = 0; x <= 3040; x += step) {
      for (let y = 80; y <= 700; y += step) {
        if (oldScene.onFloor(side, x, y) && !newScene.onFloor(side, x, y)) hits.push({ side, x, y, src: `grid${step}` });
      }
    }
  }
  return hits;
}

test('g4 old-save overlap restore', async () => {
  mkdirSync(OUT_OLD, { recursive: true });
  mkdirSync(OUT_NEW, { recursive: true });
  const oldv = await load(OLD_ROOT);
  const newv = await load(NEW_ROOT);

  const grid4 = collectOverlap(oldv.scene, newv.scene, 4);
  const grid2 = collectOverlap(oldv.scene, newv.scene, 2);
  const random = [];
  let randomTries = 0;
  while (random.length < 200 && randomTries < 20000) {
    randomTries++;
    const side = rand() < 0.7 ? 'front' : 'back';
    const x = rand() * 3040, y = 80 + rand() * 620;
    if (oldv.scene.onFloor(side, x, y) && !newv.scene.onFloor(side, x, y)) random.push({ side, x, y, src: 'random' });
  }

  const oldReport = {
    seed: SEED,
    note: '这些点在旧版 onFloor 为真。旧版结果只证明旧档当时能站在这里，不代表新版恢复。',
    grid4: grid4.length,
    grid2: grid2.length,
    randomHits: random.length,
    randomTries,
    examples: grid4.slice(0, 12).map((p) => [p.side, p.x, p.y]),
  };

  const cases = [...grid2, ...random];
  // 边界：新实体中心若旧版可走，也纳入
  if (newv.scene.STREET_SOLIDS) {
    for (const [side, group] of Object.entries(newv.scene.STREET_SOLIDS)) {
      for (const [name, pts] of Object.entries(group)) {
        const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length;
        const cy = pts.reduce((n, p) => n + p[1], 0) / pts.length;
        for (const plane of side === 'both' ? ['front', 'back'] : [side]) {
          if (oldv.scene.onFloor(plane, cx, cy) && !newv.scene.onFloor(plane, cx, cy)) {
            cases.push({ side: plane, x: cx, y: cy, src: `center:${name}` });
          }
        }
      }
    }
  }

  let inside = 0, cannot = 0, ok = 0, switched = 0, nearestFail = 0;
  const fails = [];
  const recovered = [];
  for (const cse of cases) {
    const restored = restoreSave(newv.space, cse.side, cse.x, cse.y);
    const [sx, sy, ss] = recoverStep(newv.scene, restored.side, restored.x, restored.y);
    const on = newv.scene.onFloor(ss, sx, sy);
    const away = on ? walkAway(newv.walk, newv.scene, ss, sx, sy) : { best: 0, moved: false };
    if (typeof newv.scene.nearestStreet === 'function' && !newv.scene.nearestStreet(cse.side, cse.x, cse.y)) nearestFail++;
    if (restored.side !== cse.side) switched++;
    const row = {
      src: cse.src,
      from: [cse.side, round1(cse.x), round1(cse.y)],
      restored: [restored.side, round1(restored.x), round1(restored.y)],
      afterStep: [ss, round1(sx), round1(sy)],
      dist: round1(Math.hypot(sx - cse.x, sy - cse.y)),
      onFloor: on,
      walkBest: away.best,
      canWalk: away.moved,
    };
    if (recovered.length < 16) recovered.push(row);
    if (!on) {
      inside++;
      fails.push({ kind: 'old-save-still-inside', ...row });
    } else if (!away.moved) {
      cannot++;
      fails.push({ kind: 'old-save-cannot-walk', ...row });
    } else ok++;
  }

  // 旧版加载同一批点：应当仍可走，作为对照，不与新版数字合并
  let oldOk = 0, oldMoved = 0, oldInside = 0;
  for (const cse of grid4) {
    const restored = restoreSave(oldv.space, cse.side, cse.x, cse.y);
    const on = oldv.scene.onFloor(restored.side, restored.x, restored.y) || oldv.scene.onFloor(cse.side, restored.x, restored.y);
    if (!on) oldInside++;
    else if (Math.hypot(restored.x - cse.x, restored.y - cse.y) > 0.2) oldMoved++;
    else oldOk++;
  }
  oldReport.oldRestoreGrid4 = { n: grid4.length, stayed: oldOk, moved: oldMoved, inside: oldInside };

  const newReport = {
    seed: SEED,
    note: '旧版可走、新版实体内的坐标，经新版 restoreScene 与首步 slide 后的结果。',
    n: cases.length,
    grid4: grid4.length,
    grid2: grid2.length,
    randomHits: random.length,
    randomTries,
    ok,
    stillInside: inside,
    cannotWalk: cannot,
    sideSwitched: switched,
    nearestStreetFail: nearestFail,
    fails: fails.slice(0, 80),
    samples: recovered,
  };

  writeFileSync(`${OUT_OLD}/overlap-source.json`, JSON.stringify(oldReport, null, 2));
  writeFileSync(`${OUT_NEW}/overlap-restore.json`, JSON.stringify(newReport, null, 2));
}, 600000);
