import { test } from 'vitest';
import assert from 'node:assert/strict';
import { MOVES, createMoves } from './a09/kit/moves.js';
import { RIG, SPOT, armOf, elbow, spot } from './a09/kit/arm.js';

function clock() { const jobs = []; return { until: fn => new Promise(done => jobs.push({ fn, done })), async run(s, dt = 1 / 60) { for (let t = 0; t < s; t += dt) { for (const j of [...jobs]) if (j.fn(dt)) { jobs.splice(jobs.indexOf(j), 1); j.done(); } await null; await null; await null; } }, get left() { return jobs.length; } }; }
const who = (id = 'bran', x = 0, y = 0, dir = 'side', flip = false) => ({ who: id, x, y, fx: null, view: () => ({ dir, flip }) });

test('every move only uses known places, runs forward in time and has a still picture', () => {
  for (const [name, m] of Object.entries(MOVES)) {
    assert.ok(m.zh, name); assert.ok(m.keys[m.still], name + ' still'); let last = -1;
    for (const [t, k] of m.keys) { assert.ok(t > last, name + ' time'); last = t; if (typeof k.hand === 'string') assert.ok(k.hand in SPOT || ['to', 'draw'].includes(k.hand), name + ' ' + k.hand); }
  }
});
test('every move ends by itself for every rigged person, seen from every side, and leaves nothing behind', async () => {
  for (const id of Object.keys(RIG)) for (const dir of ['down', 'side', 'up']) for (const name of Object.keys(MOVES)) for (const calm of [false, true]) {
    const c = clock(), M = createMoves({ until: c.until, calm }), a = who(id, 5, 9, dir); let done = false; M.act(a, name).then(() => { done = true; }); await c.run(2);
    assert.ok(done, `${id} ${dir} ${name}`); await M.rest(a, { quick: true }); assert.equal(a.fx, null); assert.equal(c.left, 0);
  }
});
test('the hand really reaches a point in reach, also when the person is turned around', async () => {
  for (const flip of [false, true]) { const c = clock(), M = createMoves({ until: c.until }), a = who('bran', 200, 300, 'side', flip), to = [200 + (flip ? 38 : -38), 240]; M.act(a, 'touch', { to, stay: true }); await c.run(1); const at = [a.x + a.fx.hand[0] * (flip ? -1 : 1), a.y + a.fx.hand[1]]; assert.ok(Math.hypot(at[0] - to[0], at[1] - to[1]) < 0.01); const R = armOf('bran', 'side'), k = elbow(R.at, a.fx.hand, RIG.bran.len, R.out); assert.ok(Math.hypot(k.h[0] - a.fx.hand[0], k.h[1] - a.fx.hand[1]) < 0.01, 'the arm is long enough'); }
  const far = elbow([0, 0], [100, 0], [19, 21], 1); assert.ok(far.h[0] < 40.01 && far.h[0] > 39, 'out of reach: straight arm, never stretched');
});
test('knocking and hammering signal once per blow, and reduced motion keeps the signals', async () => {
  for (const calm of [false, true]) { const c = clock(), M = createMoves({ until: c.until, calm }), hits = []; M.act(who('finn'), 'knock', { times: 3, on: { hit: n => hits.push(n) } }); await c.run(3); assert.deepEqual(hits, [0, 1, 2]); }
});
test('a new move takes over from the old one at once', async () => {
  const c = clock(), M = createMoves({ until: c.until }), a = who('ryan'); let first = false; M.act(a, 'wave').then(() => { first = true; }); await c.run(0.3); M.act(a, 'bow', { stay: true }); await c.run(1); assert.ok(first); assert.deepEqual(a.fx.head, [0, 2]);
});
test('a thing handed over is only ever in one hand', async () => {
  const c = clock(), M = createMoves({ until: c.until }), a = who('bran', 170, 349, 'side', true), b = who('ryan', 222, 372, 'side', false), thing = () => {}; let swaps = 0, over = false; M.hand(a, b, thing, { on: { swap: () => { swaps++; } } }).then(() => { over = true; });
  for (let i = 0; i < 120; i++) { await c.run(1 / 60); assert.equal([a, b].filter(p => p.fx?.hold).length, 1); } assert.ok(over); assert.equal(swaps, 1); assert.equal(b.fx.hold, thing); assert.equal(a.fx, null);
});
test('people without a rig still nod and never crash on a hand move', async () => {
  const c = clock(), M = createMoves({ until: c.until }), a = who('greven'); let n = 0; M.act(a, 'nod').then(() => n++); await c.run(1); M.act(a, 'wave').then(() => n++); await c.run(2); assert.equal(n, 2); assert.equal(spot('greven', 'side', 'R', 'high'), null);
});
