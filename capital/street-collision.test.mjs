import { test } from 'vitest';
import assert from 'node:assert/strict';
import { FOLK, SPOTS, onFloor, STREET_SOLIDS } from './market/play/scene.js';
import { CityPatrolManager } from '../docs/collab/gemini/world/src/city-patrol.js';
import { canPassOnStreet, guardSpace, patrolLookX, patrolPoint, restoreScene } from './space.js';
import { walkStreet } from './royal/play/pixel-district.js';

const dist = (a, b) => Math.hypot(a.x - b.x, 2 * (a.y - b.y));
const crowd = FOLK.map(({ at: [x, y] }) => ({ x: Math.round(x), y: Math.round(y), r: 27 }));

test('two full patrol circuits avoid the clerk, street furniture and other stationary people', () => {
  const engine = { cityPatrol: new CityPatrolManager() };
  let closest = Infinity;
  for (let i = 0; i < 3000; i++) {
    const guard = patrolPoint(engine);
    assert.ok(onFloor('front', guard.x, guard.y));
    assert.ok(Math.abs(patrolLookX(guard.x) - engine.cityPatrol.getActor('eileen').x) < 0.001);
    for (const person of crowd) closest = Math.min(closest, dist(guard, person));
    engine.cityPatrol.step(1 / 60);
  }
  assert.ok(closest > 90, closest);
});

test('head-on approach stops, waits, and turns without pushing either actor or skipping patrol time', () => {
  const engine = { cityPatrol: new CityPatrolManager({ eileen: 3.6 }) };
  const player = { x: 1000, y: 572 };
  const canMove = (a, b) => canPassOnStreet(a, b, player, crowd);
  let prev = patrolPoint(engine), waited = false, turned = false;
  for (let i = 0; i < 150; i++) {
    engine.cityPatrol.step(1 / 30, canMove);
    const now = patrolPoint(engine);
    assert.ok(dist(now, player) >= guardSpace - 1e-6);
    assert.ok(dist(prev, now) < 2);
    if (now.state === 'waiting') waited = true;
    if (waited && now.x < prev.x) turned = true;
    prev = now;
  }
  assert.ok(waited && turned);
  assert.deepEqual(player, { x: 1000, y: 572 });
  engine.cityPatrol.setPaused('eileen', true, patrolLookX(player.x));
  const paused = patrolPoint(engine);
  engine.cityPatrol.step(0.1, canMove);
  assert.deepEqual(patrolPoint(engine), paused);
});

test('holding a direction or sliding around a guard cannot drag or tunnel through her', () => {
  const guard = { x: 920, y: 560, r: guardSpace };
  for (const [x, y, dx, dy] of [[840,560,150,0],[995,560,-150,0],[920,515,0,110],[920,604,0,-104]]) {
    const [nx, ny] = walkStreet('front', x, y, dx, dy, [guard]);
    assert.ok(dist({x:nx,y:ny}, guard) >= guardSpace - 1e-6);
    assert.ok((x-guard.x)*(nx-guard.x) + (y-guard.y)*(ny-guard.y) > 0);
  }
  assert.deepEqual(guard, { x: 920, y: 560, r: guardSpace });
});

test('physical bases stop feet, but not entrances or the passage under the arch', () => {
  for (const [side, group] of Object.entries(STREET_SOLIDS)) {
    for (const [name, points] of Object.entries(group)) {
      const center = [0,1].map(i => points.reduce((n,p) => n+p[i],0)/points.length);
      for (const plane of side === 'both' ? ['front','back'] : [side]) {
        assert.equal(onFloor(plane, ...center), false, name);
      }
    }
  }
  for (const p of [...FOLK, ...SPOTS]) assert.ok(onFloor('front', ...p.at), p.id);
  for (const [x,y] of [[950,365],[968,427],[987,488],[1217,342]]) assert.ok(onFloor('front',x,y));
  assert.ok(onFloor('back',1217,342));
  for (const [x,y] of [[677,529],[290,345],[885,504],[1141,459],[1202,590],[1440,317]]) {
    assert.equal(onFloor('front',x,y),false);
    const s = {location:{area:'capital',streetSide:'front',x,y,overworldPos:{}},map:{visited:[]}};
    restoreScene(s, {});
    assert.ok(onFloor('front',s.location.x,s.location.y));
    assert.ok(Math.hypot(s.location.x-x,s.location.y-y) < 90);
  }
});

test('the market wall has no walkable pockets behind the barrels or bench', () => {
  // Includes actual endpoints from both a saved position and a low-FPS walk.
  for (const side of ['front', 'back']) {
    for (const [x,y] of [[2532.9,100.1],[2533.8,100.4],[2543.3,115.2],[2542.2,114.1],[2683.7,108.6],[2666,111.5]]) {
      assert.equal(onFloor(side, x, y), false, side + ' ' + [x,y]);
    }
  }
});

test('old market saves recover within the market and can leave with normal player input', () => {
  for (const streetSide of ['front','back']) {
    for (const [x,y] of [[2543.3,106.2],[2532.9,100.1],[2543.3,115.2],[2683.7,108.6],[2666,111.5],[2429,212],[2426,213.5],[2511,121]]) {
      const s = {location:{area:'capital',streetSide,x,y,overworldPos:{}},map:{visited:[]}};
      restoreScene(s, {});
      const {x:a,y:b,streetSide:plane} = s.location;
      assert.ok(onFloor(plane,a,b) && Math.hypot(a-x,b-y)<60);
      const once = structuredClone(s);
      restoreScene(s, {});
      assert.deepEqual(s, once);
      // A point can pass onFloor but still be cut off from the rest of the street.
      const canLeave = [[0,1],[-1,0],[1,0],[0,-1],[-1,-1],[1,-1],[1,1],[-1,1]].some(([dx,dy]) => {
        let px = a, py = b;
        for (let i=0; i<28; i++) {
          [px,py] = walkStreet(plane,px,py,2*dx,2*dy,crowd);
          if (Math.hypot(px-a,py-b)>24) return true;
        }
        return false;
      });
      assert.ok(canLeave, 'trapped at ' + [a,b]);
    }
  }
});

test('the turn under the guild stays open at every point in the patrol', () => {
  const engine={cityPatrol:new CityPatrolManager()};
  for(let i=0;i<1400;i++){
    const guard=patrolPoint(engine);
    for(let x=792;x<=918;x+=3){
      const y=588-Math.max(0,x-840);
      assert.ok(dist({x,y},guard)>guardSpace+8);
    }
    engine.cityPatrol.step(1/60);
  }
});
