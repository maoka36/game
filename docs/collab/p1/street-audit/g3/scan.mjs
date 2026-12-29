#!/usr/bin/env node
// g3 步行连通与穿墙扫描。只读取指定 worktree 的判定，不改生产代码。
// 用法：
//   node docs/collab/p1/street-audit/g3/scan.mjs --root /tmp/g3-worktrees/old --out docs/collab/p1/street-audit/g3/old --label old --seed 20261230
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeRng } from './lib/rng.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1]]);
  return a;
}, []));
const ROOT = resolve(args.root || '');
const OUT = resolve(args.out || '');
const LABEL = args.label || 'run';
const SEED = Number(args.seed || 20261230);
if (!ROOT || !OUT) {
  console.error('need --root and --out');
  process.exit(2);
}

const scene = await import(pathToFileURL(join(ROOT, 'capital/market/play/scene.js')));
const shop = await import(pathToFileURL(join(ROOT, 'capital/pixel/shop-scene.js')));
const walk = await import(pathToFileURL(join(ROOT, 'capital/halls/play/walk.js')));
const rooms = JSON.parse(readFileSync(join(ROOT, 'capital/halls/rooms.json'), 'utf8')).rooms;
const market = JSON.parse(readFileSync(join(ROOT, 'capital/market/market.json'), 'utf8'));
const allRooms = { ...rooms, ...market.rooms };

const { onFloor, sideOf, slide, FOLK, SPOTS, DOOR } = scene;
// 旧版一步 slide；新版 walkStreet 按 4px 切步。算法从对应提交的 pixel-district / pixel-actors 复写，避免 Node 加载贴图。
const USE_SUBSTEPS = Boolean(scene.STREET_SOLIDS);

function sidestep(x, y, nx, ny, folk, ok) {
  for (const f of folk) {
    const R = f.r || 26, d0 = Math.hypot((x - f.x) / R, (y - f.y) / (R / 2)), dx = (nx - f.x) / R, dy = (ny - f.y) / (R / 2), d = Math.hypot(dx, dy) || 1e-3;
    if (d >= 1 || d >= d0) continue;
    const k = Math.min(1, d0) / d, ax = f.x + dx * k * R, ay = f.y + dy * k * (R / 2);
    if (ok(ax, ay)) { nx = ax; ny = ay; } else { nx = x; ny = y; }
  }
  return [nx, ny];
}

function walkStreet(side, x, y, dx, dy, solid) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy * 2) / 4));
  const ok = (a, b) => onFloor(side, a, b);
  for (let i = 0; i < n; i++) {
    const [a, b] = sidestep(x, y, ...slide(side, x, y, dx / n, dy / n), solid, ok);
    if (solid.some((p) => Math.hypot(a - p.x, 2 * (b - p.y)) + 1e-6 <
        Math.min(p.r, Math.hypot(x - p.x, 2 * (y - p.y))))) break;
    x = a; y = b;
  }
  return [x, y];
}

const START = { side: 'front', x: 160, y: 362 };
const LANDMARKS = [
  { id: 'shop-door', name: '七号铺门口', x: 160, y: 362, side: 'front' },
  { id: 'guild-door', name: '金狮大厅门口', x: 948.8, y: 328.1, side: 'front' },
  { id: 'arch', name: '拱门通道', x: 1217, y: 342, side: 'front' },
  { id: 'arch-back', name: '拱门后河岸', x: 1217, y: 300, side: 'back' },
  { id: 'river', name: '河岸步道', x: 1300, y: 250, side: 'back' },
  { id: 'lamp-door', name: '绿灯后屋门口', x: 1833.4, y: 183.7, side: 'back' },
  { id: 'bakery', name: '市场面包房', x: 2257.3, y: 179, side: 'front' },
  { id: 'tavern', name: '市场酒馆', x: 2721.3, y: 106.7, side: 'front' },
  { id: 'north-gate', name: '北门', x: 430, y: 302, side: 'front' },
  { id: 'north-inside', name: '北门内侧回城点', x: 430, y: 329, side: 'front' },
  { id: 'square', name: '金狮广场', x: 868, y: 540, side: 'front' },
];

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const KEYS = [
  { name: 'ArrowRight', dx: 1, dy: 0 },
  { name: 'ArrowLeft', dx: -1, dy: 0 },
  { name: 'ArrowDown', dx: 0, dy: 1 },
  { name: 'ArrowUp', dx: 0, dy: -1 },
  { name: 'ArrowRight+ArrowDown', dx: 1, dy: 1 },
  { name: 'ArrowRight+ArrowUp', dx: 1, dy: -1 },
  { name: 'ArrowLeft+ArrowDown', dx: -1, dy: 1 },
  { name: 'ArrowLeft+ArrowUp', dx: -1, dy: -1 },
];

function moveStreet(side, x, y, dx, dy, folk = []) {
  const ok = (a, b) => onFloor(side, a, b);
  let nx, ny;
  if (USE_SUBSTEPS) [nx, ny] = walkStreet(side, x, y, dx, dy, folk);
  else [nx, ny] = sidestep(x, y, ...slide(side, x, y, dx, dy), folk, ok);
  const next = sideOf(side, nx, ny);
  const ns = next !== side && onFloor(next, nx, ny) ? next : side;
  return { side: ns, x: nx, y: ny };
}

function key(side, x, y, g) {
  return side + ':' + Math.round(x / g) + ':' + Math.round(y / g);
}

const floorCache = new Map();
function cachedFloor(side, x, y) {
  const k = side + ':' + x + ':' + y;
  if (floorCache.has(k)) return floorCache.get(k);
  const v = onFloor(side, x, y);
  floorCache.set(k, v);
  return v;
}

function nearestWalk(x, y, prefer) {
  const sides = prefer === 'back' ? ['back', 'front'] : ['front', 'back'];
  for (const s of sides) if (onFloor(s, x, y)) return { side: s, x, y };
  for (let r = 2; r <= 24; r += 2) {
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
      for (const s of sides) if (onFloor(s, nx, ny)) return { side: s, x: nx, y: ny };
    }
  }
  return null;
}

function flood(start, g = 4) {
  const q = [start];
  const seen = new Map([[key(start.side, start.x, start.y, g), start]]);
  while (q.length) {
    const c = q.pop();
    for (const [dx, dy] of DIRS) {
      const nx = Math.round(c.x / g) * g + dx * g;
      const ny = Math.round(c.y / g) * g + dy * g;
      let ns = sideOf(c.side, nx, ny);
      if (!cachedFloor(ns, nx, ny)) ns = c.side;
      if (!cachedFloor(ns, nx, ny)) continue;
      const k = key(ns, nx, ny, g);
      if (seen.has(k)) continue;
      const node = { side: ns, x: nx, y: ny };
      seen.set(k, node);
      q.push(node);
    }
  }
  return seen;
}

function reverseReach(target, nodes, g = 4) {
  // 从 target 反向走：若 A 一步能到 B，则 B 的反向邻居含 A
  const rev = new Map();
  for (const node of nodes.values()) {
    for (const [dx, dy] of DIRS) {
      const nx = Math.round(node.x / g) * g + dx * g;
      const ny = Math.round(node.y / g) * g + dy * g;
      let ns = sideOf(node.side, nx, ny);
      if (!cachedFloor(ns, nx, ny)) ns = node.side;
      if (!cachedFloor(ns, nx, ny)) continue;
      const nk = key(ns, nx, ny, g);
      if (!nodes.has(nk)) continue;
      if (!rev.has(nk)) rev.set(nk, []);
      rev.get(nk).push(key(node.side, node.x, node.y, g));
    }
  }
  const startK = key(target.side, target.x, target.y, g);
  const seen = new Set([startK]);
  const q = [startK];
  while (q.length) {
    const k = q.pop();
    for (const p of rev.get(k) || []) if (!seen.has(p)) { seen.add(p); q.push(p); }
  }
  return seen;
}

function planPath(from, to, g = 6) {
  const start = [from.side, Math.round(from.x / g), Math.round(from.y / g)];
  const sk = start.join(), q = [start], prev = new Map([[sk, null]]);
  for (let i = 0; i < q.length; i++) {
    const c = q[i], [s, gx, gy] = c;
    if (Math.hypot(gx * g - to.x, gy * g - to.y) < g + 4 && (cachedFloor(s, gx * g, gy * g) || onFloor(s, to.x, to.y))) {
      const nodes = [];
      for (let k = c; k; k = prev.get(k.join())) nodes.push({ side: k[0], x: k[1] * g, y: k[2] * g });
      nodes.reverse();
      nodes.push({ side: to.side || nodes.at(-1).side, x: to.x, y: to.y });
      return nodes;
    }
    for (const [dx, dy] of DIRS) {
      const nx = gx + dx, ny = gy + dy, x = nx * g, y = ny * g;
      let ns = sideOf(s, x, y);
      if (!cachedFloor(ns, x, y)) ns = s;
      if (!cachedFloor(ns, x, y)) continue;
      const n = [ns, nx, ny], k = n.join();
      if (prev.has(k)) continue;
      prev.set(k, c); q.push(n);
    }
  }
  return null;
}

function walkTo(from, to, step = 4, limit = 2500) {
  const planned = planPath(from, to);
  if (!planned) return { ok: false, steps: 0, path: [], keys: [], end: from, reason: 'no-path' };
  let cur = { ...from };
  const path = [[round(cur.x), round(cur.y), cur.side]];
  const keys = [];
  let stuck = 0, pi = 0, nodes = planned, lastDist = 1e9, stall = 0, replans = 0;
  for (let i = 0; i < limit; i++) {
    while (pi < nodes.length - 1 && Math.hypot(nodes[pi].x - cur.x, nodes[pi].y - cur.y) < 14) pi++;
    const aim = nodes[Math.min(pi, nodes.length - 1)];
    const dx = aim.x - cur.x, dy = aim.y - cur.y;
    if (Math.hypot(to.x - cur.x, to.y - cur.y) < 10 && (!to.side || cur.side === to.side || onFloor(to.side, cur.x, cur.y))) {
      return { ok: true, steps: i, path, keys: keys.slice(0, 40), waypoints: planned.length, end: cur };
    }
    const n = Math.hypot(dx, dy) || 1;
    const opts = [[dx / n * step, dy / n * step], ...DIRS.map(([a, b]) => [a * step, b * step])];
    let next = cur, best = 1e9;
    for (const [mx, my] of opts) {
      const cand = moveStreet(cur.side, cur.x, cur.y, mx, my);
      const moved = Math.hypot(cand.x - cur.x, cand.y - cur.y);
      if (moved < 0.15) continue;
      const score = Math.hypot(aim.x - cand.x, aim.y - cand.y);
      if (score < best) { best = score; next = cand; }
    }
    keys.push(`stick(${(dx / n).toFixed(2)},${(dy / n).toFixed(2)})`);
    if (Math.hypot(next.x - cur.x, next.y - cur.y) < 0.2) {
      stuck++;
      if (stuck > 18) return { ok: false, steps: i, path, keys: keys.slice(0, 40), end: cur, reason: 'stuck' };
    } else {
      stuck = 0;
      cur = next;
    }
    const dist = Math.hypot(to.x - cur.x, to.y - cur.y);
    if (dist > lastDist - 0.4) stall++; else stall = 0;
    lastDist = Math.min(lastDist, dist);
    if (stall > 40 && replans < 2) {
      const again = planPath(cur, to);
      replans++;
      if (again) { nodes = again; pi = 0; stall = 0; lastDist = dist; keys.push('replan'); }
    }
    if (i % 8 === 0) path.push([round(cur.x), round(cur.y), cur.side]);
    if (!onFloor(cur.side, cur.x, cur.y) && !onFloor(cur.side === 'front' ? 'back' : 'front', cur.x, cur.y)) {
      return { ok: false, steps: i, path, keys: keys.slice(0, 40), end: cur, reason: 'off-floor' };
    }
  }
  return { ok: false, steps: limit, path, keys: keys.slice(0, 40), end: cur, reason: 'timeout' };
}

function round(v) { return Math.round(v * 10) / 10; }

function segmentHitsWall(side, x0, y0, x1, y1) {
  const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 1; i < n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    if (!onFloor(side, x, y) && !onFloor(sideOf(side, x, y), x, y)) return [round(x), round(y)];
  }
  return null;
}

function scanGrid(g = 4) {
  let front = 0, back = 0, both = 0, samples = 0;
  const frontCells = [], backCells = [];
  for (let x = 0; x <= 3040; x += g) for (let y = -80; y <= 700; y += g) {
    samples++;
    const f = onFloor('front', x, y), b = onFloor('back', x, y);
    if (f) { front++; frontCells.push([x, y]); }
    if (b) { back++; backCells.push([x, y]); }
    if (f && b) both++;
  }
  return { g, samples, front, back, both, frontCells, backCells };
}

function tunnelScan(step, stride = 8) {
  const hits = [];
  for (const side of ['front', 'back']) {
    for (let x = 0; x <= 3040; x += stride) for (let y = -80; y <= 700; y += stride) {
      if (!onFloor(side, x, y)) continue;
      for (const dir of KEYS) {
        const moved = moveStreet(side, x, y, dir.dx * step, dir.dy * step);
        if (moved.x === x && moved.y === y) continue;
        // 只统计“目标点可走、直线穿过墙”的穿墙；滑步绕角不算。
        const directX = x + dir.dx * step, directY = y + dir.dy * step;
        if (Math.hypot(moved.x - directX, moved.y - directY) > 0.6) continue;
        const hit = segmentHitsWall(side, x, y, moved.x, moved.y);
        if (hit) hits.push({ side, from: [x, y], to: [round(moved.x), round(moved.y)], at: hit, step, key: dir.name });
      }
    }
  }
  return hits;
}

function nearKey(set, side, x, y, g = 4) {
  const gx = Math.round(x / g), gy = Math.round(y / g);
  for (const s of [side, 'front', 'back']) {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (set.has(s + ':' + (gx + dx) + ':' + (gy + dy))) return true;
    }
  }
  return false;
}

function randomWalks(rng, nWalk, nStep, folk, home) {
  const fails = [];
  let samples = 0, returned = 0, walkedBack = 0;
  for (let w = 0; w < nWalk; w++) {
    let cur = { ...START };
    const trail = [[round(cur.x), round(cur.y), cur.side]];
    for (let i = 0; i < nStep; i++) {
      const dir = KEYS[Math.floor(rng() * KEYS.length)];
      const step = 3 + rng() * 6;
      const next = moveStreet(cur.side, cur.x, cur.y, dir.dx * step, dir.dy * step, folk);
      samples++;
      if (!onFloor(next.side, next.x, next.y) && !onFloor(next.side === 'front' ? 'back' : 'front', next.x, next.y)) {
        fails.push({ kind: 'clip-off-floor', walk: w, at: [round(next.x), round(next.y), next.side], trail: trail.slice(-8) });
        break;
      }
      cur = next;
      if (i % 10 === 0) trail.push([round(cur.x), round(cur.y), cur.side]);
    }
    const canHome = nearKey(home, cur.side, cur.x, cur.y);
    if (canHome) returned++;
    else fails.push({ kind: 'cannot-return', walk: w, at: [round(cur.x), round(cur.y), cur.side], reason: 'no-reverse-path', trail: trail.slice(-10) });
    if (w < 24) {
      const back = walkTo(cur, START, 4, 1800);
      if (back.ok) walkedBack++;
      else fails.push({ kind: 'walkback-fail', walk: w, at: [round(cur.x), round(cur.y), cur.side], reason: back.reason, trail: trail.slice(-10) });
    }
  }
  return { nWalk, nStep, samples, returned, walkedBack, walkBackTried: Math.min(24, nWalk), fails };
}

function roomScan(id, room) {
  const on = (x, y) => walk.onRoom(room, x, y);
  const slideR = (x, y, dx, dy) => walk.slideRoom(room, x, y, dx, dy);
  const entry = room.points.entry.at;
  const exit = room.points.exit.at;
  let samples = 0, walkable = 0;
  const cells = [];
  const [w, h] = room.size;
  for (let x = 0; x < w; x += 3) for (let y = 0; y < h; y += 3) {
    samples++;
    if (on(x, y)) { walkable++; cells.push([x, y]); }
  }
  // 连通
  const g = 3;
  const start = { x: entry[0], y: entry[1] };
  const seen = new Set([Math.round(start.x / g) + ':' + Math.round(start.y / g)]);
  const q = [start];
  while (q.length) {
    const c = q.pop();
    for (const [dx, dy] of DIRS) {
      const nx = Math.round(c.x / g) * g + dx * g, ny = Math.round(c.y / g) * g + dy * g;
      if (!on(nx, ny)) continue;
      const k = Math.round(nx / g) + ':' + Math.round(ny / g);
      if (seen.has(k)) continue;
      seen.add(k); q.push({ x: nx, y: ny });
    }
  }
  const go = (a, b) => {
    let x = a[0], y = a[1], stuck = 0;
    for (let i = 0; i < 800; i++) {
      if (Math.hypot(b[0] - x, b[1] - y) < 8) return { ok: true, x, y, steps: i };
      const dx = b[0] - x, dy = b[1] - y, n = Math.hypot(dx, dy) || 1;
      const [nx, ny] = slideR(x, y, dx / n * 3, dy / n * 3);
      if (Math.hypot(nx - x, ny - y) < 0.15) { if (++stuck > 20) return { ok: false, x, y, steps: i, reason: 'stuck' }; }
      else stuck = 0;
      x = nx; y = ny;
    }
    return { ok: false, x, y, steps: 800, reason: 'timeout' };
  };
  const toExit = go(entry, exit);
  const toEntry = go(exit, entry);
  const people = (room.people || []).map((p) => ({ key: p.key, at: p.at, onFloor: on(...p.at) }));
  return {
    id, samples, walkable, reachable: seen.size,
    entryOn: on(...entry), exitOn: on(...exit),
    toExit, toEntry, people,
    points: Object.fromEntries(Object.entries(room.points).map(([k, p]) => [k, { at: p.at, on: on(...p.at) }])),
  };
}

function shopScan() {
  const on = shop.walkable;
  let samples = 0, walkable = 0;
  for (let x = 0; x < 448; x += 3) for (let y = 0; y < 560; y += 3) {
    samples++;
    if (on(x, y)) walkable++;
  }
  const entry = [shop.ROOM.entrySpawn.x, shop.ROOM.entrySpawn.y];
  const door = [212, 540];
  const g = 3;
  const seen = new Set();
  const q = [{ x: entry[0], y: entry[1] }];
  seen.add(Math.round(entry[0] / g) + ':' + Math.round(entry[1] / g));
  while (q.length) {
    const c = q.pop();
    for (const [dx, dy] of DIRS) {
      const nx = Math.round(c.x / g) * g + dx * g, ny = Math.round(c.y / g) * g + dy * g;
      if (!on(nx, ny)) continue;
      const k = Math.round(nx / g) + ':' + Math.round(ny / g);
      if (seen.has(k)) continue;
      seen.add(k); q.push({ x: nx, y: ny });
    }
  }
  const go = (a, b) => {
    let x = a[0], y = a[1], stuck = 0;
    for (let i = 0; i < 800; i++) {
      if (Math.hypot(b[0] - x, b[1] - y) < 8) return { ok: true, x, y, steps: i };
      const dx = b[0] - x, dy = b[1] - y, n = Math.hypot(dx, dy) || 1;
      const [nx, ny] = shop.slide(x, y, dx / n * 3, dy / n * 3);
      if (Math.hypot(nx - x, ny - y) < 0.15) { if (++stuck > 20) return { ok: false, x, y, steps: i, reason: 'stuck' }; }
      else stuck = 0;
      x = nx; y = ny;
    }
    return { ok: false, x, y, steps: 800, reason: 'timeout' };
  };
  return {
    samples, walkable, reachable: seen.size,
    entryOn: on(...entry), doorOn: on(...door),
    toDoor: go(entry, door), toEntry: go(door, entry),
    furniture: {
      anvil: on(214, 320),
      bench: on(90, 400),
      crates: on(400, 500),
      buckets: on(40, 500),
    },
  };
}

// ---- run ----
mkdirSync(OUT, { recursive: true });
mkdirSync(join(OUT, 'traces'), { recursive: true });
const rng = makeRng(SEED);
const t0 = Date.now();

console.error(LABEL, 'grid');
const grid = scanGrid(4);
const reached = flood(START, 4);
const backHome = reverseReach(START, reached, 4);
const pockets = [];
for (const [k, node] of reached) {
  if (!backHome.has(k)) pockets.push([round(node.x), round(node.y), node.side]);
}

const landmarks = [];
for (const m of LANDMARKS) {
  const node = nearestWalk(m.x, m.y, m.side);
  const k = node ? key(node.side, node.x, node.y, 4) : null;
  landmarks.push({
    ...m,
    snapped: node,
    onFront: onFloor('front', m.x, m.y),
    onBack: onFloor('back', m.x, m.y),
    reachable: !!(k && reached.has(k)),
    canReturn: !!(k && backHome.has(k)),
  });
}

console.error(LABEL, 'routes');
const routes = [];
const routeFails = [];
for (const m of LANDMARKS) {
  if (m.id === 'shop-door') continue;
  const dest = nearestWalk(m.x, m.y, m.side);
  const go = dest ? walkTo(START, dest) : { ok: false, reason: 'no-floor' };
  const back = dest && go.ok ? walkTo(go.end, START) : { ok: false, reason: 'skip' };
  const rec = {
    id: m.id, name: m.name,
    go: { ok: go.ok, steps: go.steps, reason: go.reason, end: go.end && [round(go.end.x), round(go.end.y), go.end.side], keys: (go.keys || []).slice(0, 24) },
    back: { ok: back.ok, steps: back.steps, reason: back.reason, end: back.end && [round(back.end.x), round(back.end.y), back.end.side] },
  };
  routes.push(rec);
  if (!go.ok || !back.ok) {
    routeFails.push(rec);
    writeFileSync(join(OUT, 'traces', `route-${m.id}.json`), JSON.stringify({ go, back }, null, 2));
  }
}

// 第二条路：七号铺 → 河岸，分别走拱门与东侧通道
const river = nearestWalk(1300, 250, 'back');
const viaArch = walkTo(START, nearestWalk(1217, 320, 'back'));
const viaArch2 = viaArch.ok ? walkTo(viaArch.end, river) : { ok: false, reason: 'skip' };
const viaEast = walkTo(START, nearestWalk(1500, 360, 'front'));
const viaEast2 = viaEast.ok ? walkTo(viaEast.end, river) : { ok: false, reason: 'skip' };
const riverBackArch = river && viaArch2.ok ? walkTo(viaArch2.end, START) : { ok: false, reason: 'skip' };
const riverBackEast = river && viaEast2.ok ? walkTo(viaEast2.end, START) : { ok: false, reason: 'skip' };
const altRoutes = {
  archOut: viaArch.ok && viaArch2.ok,
  eastOut: viaEast.ok && viaEast2.ok,
  archBack: !!riverBackArch.ok,
  eastBack: !!riverBackEast.ok,
  detail: {
    viaArch: { ok: viaArch.ok, reason: viaArch.reason, end: viaArch.end },
    viaArch2: { ok: viaArch2.ok, reason: viaArch2.reason, end: viaArch2.end },
    viaEast: { ok: viaEast.ok, reason: viaEast.reason, end: viaEast.end },
    viaEast2: { ok: viaEast2.ok, reason: viaEast2.reason, end: viaEast2.end },
  },
};

const folk = FOLK.filter((f) => !f.side || f.side === 'front').map((f) => ({ x: f.at[0], y: f.at[1], r: 27 }));
const walksBare = randomWalks(makeRng(SEED), 240, 80, [], backHome);
const walksFolk = randomWalks(makeRng(SEED ^ 0x9e3779b9), 120, 80, folk, backHome);

console.error(LABEL, 'tunnels');
const tunnels8 = tunnelScan(8, 10);
const tunnels16 = tunnelScan(16, 16); // 慢帧一步，对照用
const tunnelFails = tunnels8.slice(0, 40);

const interiors = {
  shop: shopScan(),
  'royal-hall': roomScan('royal-hall', allRooms['royal-hall']),
  'lamp-backroom': roomScan('lamp-backroom', allRooms['lamp-backroom']),
  'bakery-front': roomScan('bakery-front', allRooms['bakery-front']),
  'kettle-tavern': roomScan('kettle-tavern', allRooms['kettle-tavern']),
};

const interiorFails = [];
if (!interiors.shop.toDoor.ok || !interiors.shop.toEntry.ok) interiorFails.push({ id: 'shop', ...interiors.shop });
for (const id of ['royal-hall', 'lamp-backroom', 'bakery-front', 'kettle-tavern']) {
  const r = interiors[id];
  if (!r.toExit.ok || !r.toEntry.ok || !r.entryOn || !r.exitOn) interiorFails.push(r);
}

const landmarkFails = landmarks.filter((m) => !m.reachable || !m.canReturn);
const stuck = [
  ...pockets.slice(0, 30).map((p) => ({ kind: 'pocket', at: p })),
  ...walksBare.fails,
  ...walksFolk.fails,
  ...routeFails.map((r) => ({ kind: 'route', id: r.id, go: r.go, back: r.back })),
  ...interiorFails.map((r) => ({ kind: 'interior', id: r.id || 'shop' })),
  ...landmarkFails.map((m) => ({ kind: 'landmark', id: m.id, at: [m.x, m.y, m.side] })),
];

const summary = {
  label: LABEL,
  root: ROOT,
  seed: SEED,
  elapsedMs: Date.now() - t0,
  movement: USE_SUBSTEPS ? 'walkStreet+slide' : 'sidestep+slide',
  samples: {
    grid: grid.samples,
    walkFront: grid.front,
    walkBack: grid.back,
    walkBoth: grid.both,
    floodReached: reached.size,
    reverseHome: backHome.size,
    randomBare: walksBare.samples,
    randomFolk: walksFolk.samples,
    tunnel8: tunnels8.length,
    tunnel16: tunnels16.length,
    interiors: Object.fromEntries(Object.entries(interiors).map(([k, v]) => [k, v.samples])),
  },
  layers: { frontWalkCells: grid.front, backWalkCells: grid.back, bothWalkCells: grid.both },
  landmarks,
  routes,
  altRoutes,
  pockets: { count: pockets.length, sample: pockets.slice(0, 20) },
  random: {
    bare: { nWalk: walksBare.nWalk, nStep: walksBare.nStep, samples: walksBare.samples, returned: walksBare.returned, walkedBack: walksBare.walkedBack, walkBackTried: walksBare.walkBackTried, fail: walksBare.fails.length },
    folk: { nWalk: walksFolk.nWalk, nStep: walksFolk.nStep, samples: walksFolk.samples, returned: walksFolk.returned, walkedBack: walksFolk.walkedBack, walkBackTried: walksFolk.walkBackTried, fail: walksFolk.fails.length },
  },
  tunnels: { step8: tunnels8.length, step16: tunnels16.length, sample8: tunnelFails },
  interiors,
  stuckCount: stuck.length,
};

writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
writeFileSync(join(OUT, 'failures.json'), JSON.stringify({
  stuck,
  pockets: pockets.slice(0, 80),
  tunnels8: tunnels8.slice(0, 80),
  randomBare: walksBare.fails,
  randomFolk: walksFolk.fails,
  routes: routeFails,
  interiors: interiorFails,
}, null, 2));
if (stuck[0]) writeFileSync(join(OUT, 'traces', 'first-stuck.json'), JSON.stringify(stuck[0], null, 2));
if (tunnels8[0]) writeFileSync(join(OUT, 'traces', 'first-tunnel.json'), JSON.stringify(tunnels8[0], null, 2));

console.log(JSON.stringify({
  label: LABEL,
  seed: SEED,
  samples: summary.samples,
  stuck: stuck.length,
  pockets: pockets.length,
  tunnels8: tunnels8.length,
  routesOk: routes.filter((r) => r.go.ok && r.back.ok).length + '/' + routes.length,
  altRoutes,
  interiors: Object.fromEntries(Object.entries(interiors).map(([k, v]) => [k, { toExit: (v.toDoor || v.toExit).ok, back: (v.toEntry).ok }])),
}, null, 2));
