// Adapted from Claude A06 and A07. Test input only, not linked into the game.
const snap = () => window.__WORLD_TEST__.getSnapshot();
window.__DISTRICT__ = { nav: { onFloor, sideOf, FOLK }, state: () => ({side: snap().streetSide}) };
window.__HALLS__ = { rooms: {ROOMS: rooms}, onRoom, engine: { get area(){ return snap().area; } } };
// 在页面里装一个自动走路的人：window.__GO__([x,y], 'front'|'back')，真的按方向键。test / shots / record 共用
function streetDrive() { // 按键自动走：先在可走图上找路，再按方向键跟着走
  const D = window.__DISTRICT__, { onFloor, sideOf } = D.nav, G = 6, key = (a) => a.join(), held = {}; const press = (k, on) => { if (!!held[k] === on) return; held[k] = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key: k, code: k, bubbles: true })); };
  const free = () => ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].forEach((k) => press(k, false)), me = () => { const l = snap(); return [l.x, l.y, l.streetSide]; };
  let staticFolk;
  const solid = (s, x, y) => { for (const [a, b] of [[0, 0], [7, 0], [-7, 0], [0, 5], [0, -5]]) if (!onFloor(s, x + a, y + b)) return true; return s === 'front' && staticFolk.some((f) => Math.hypot(f.at[0] - x, (f.at[1] - y) * 1.5) < 32); };
  const route = (from, to, toSide) => {
    // The grid is searched in one synchronous turn. Reading the whole world
    // for every adjacent tile used to freeze rendering on the longer walks.
    staticFolk = [...D.nav.FOLK, ...(snap().bran?.state === 'atSquare' ? [{ at: [233, 361] }] : [])];
    const g = (v) => Math.round(v / G), st = [from[2], g(from[0]), g(from[1])], prev = new Map([[key(st), null]]); let q = [st]; for (let i = 0; i < q.length; i++) { const c = q[i], [s, x, y] = c; if ((!toSide || s === toSide) && Math.hypot(x * G - to[0], y * G - to[1]) < 9) { const r = []; for (let k = c; k; k = prev.get(key(k))) r.unshift([k[1] * G, k[2] * G]); return r; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const nx = x + a, ny = y + b; if (solid(s, nx * G, ny * G) && i) continue; const n = [sideOf(s, nx * G, ny * G), nx, ny], k = key(n); if (!prev.has(k)) { prev.set(k, c); q.push(n); } } } return null; };
  const log = { flips: 0, stuck: [], off: 0 }; let ls = D.state().side; window.__LOG__ = log;
  window.__streetPath = (to) => route(me(),to);
  window.__GO__ = (to, side) => new Promise((ok) => { let r = route(me(), to, side), i = 0, still = 0, lx = 0, ly = 0, t0 = performance.now(); if (!r) return ok('没有路 ' + to); const tick = () => { const [x, y, s] = me(); if (s !== ls) { log.flips++; ls = s; } if (!onFloor(s, x, y)) log.off++; if (Math.hypot(x - lx, y - ly) < 0.25) { if (++still > 90) { free(); log.stuck.push([Math.round(x), Math.round(y), s, to]); return ok('卡住 ' + [x, y].map(Math.round)); } } else still = 0; lx = x; ly = y; while (i < r.length - 1 && Math.hypot(r[i][0] - x, r[i][1] - y) < 13) i++; const dx = r[i][0] - x, dy = r[i][1] - y; if (i === r.length - 1 && Math.hypot(dx, dy) < 11) { free(); return ok('到'); } const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), c = Math.round(Math.cos(a * Math.PI / 4)), d = Math.round(Math.sin(a * Math.PI / 4)); press('ArrowRight', c > 0); press('ArrowLeft', c < 0); press('ArrowDown', d > 0); press('ArrowUp', d < 0); if (performance.now() - t0 > 60000) { free(); return ok('超时'); } requestAnimationFrame(tick); }; tick(); });
  window.__FREE__ = free;
};
// 在页面里装一个自动走路的人（真的按方向键），屋里用：await __IN__('greven')；街上用第六轮的 __GO__
function roomDrive() {
  const H = window.__HALLS__, G = 6, held = {}, press = (k, on) => { if (!!held[k] === on) return; held[k] = on; document.body.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key: k, code: k, bubbles: true })); }, free = () => ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].forEach((k) => press(k, false));
  const room = () => H.rooms.ROOMS[H.engine.area], me = () => { const l = snap(); return [l.x, l.y]; };
  const solid = (r, x, y) => { for (const [a, b] of [[0, 0], [6, 0], [-6, 0], [0, 4], [0, -4]]) if (!H.onRoom(r, x + a, y + b)) return true; return r.people.some((p) => Math.hypot((p.at[0] - x) / (p.r + 4), (p.at[1] - y) / (p.r / 2 + 3)) < 1); };
  const route = (r, from, to) => { const g = (v) => Math.round(v / G), key = (a) => a.join(), st = [g(from[0]), g(from[1])], prev = new Map([[key(st), null]]), q = [st]; for (let i = 0; i < q.length; i++) { const c = q[i]; if (Math.hypot(c[0] * G - to[0], c[1] * G - to[1]) < 8) { const o = []; for (let k = c; k; k = prev.get(key(k))) o.unshift([k[0] * G, k[1] * G]); return o; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = [c[0] + a, c[1] + b], k = key(n); if (prev.has(k) || solid(r, n[0] * G, n[1] * G)) continue; prev.set(k, c); q.push(n); } } return null; };
  window.__roomPath = (to) => route(room(),me(),room().points[to].at);
  window.__IN__ = (to) => new Promise((ok) => { const r = room(); if (!r) return ok('不在屋里'); const at = typeof to === 'string' ? r.points[to].at : to, L = route(r, me(), at); if (!L) return ok('没有路 ' + to); let i = 0, still = 0, p = [0, 0]; const tick = () => { const [x, y] = me(); if (!room()) { free(); return ok('出去了'); } if (Math.hypot(x - p[0], y - p[1]) < 0.2) { if (++still > 90) { free(); return ok('卡住 ' + [x, y].map(Math.round)); } } else still = 0; p = [x, y]; while (i < L.length - 1 && Math.hypot(L[i][0] - x, L[i][1] - y) < 11) i++; const dx = L[i][0] - x, dy = L[i][1] - y; if (i === L.length - 1 && Math.hypot(dx, dy) < 9) { free(); return ok('到'); } const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), c = Math.round(Math.cos(a * Math.PI / 4)), d = Math.round(Math.sin(a * Math.PI / 4)); press('ArrowRight', c > 0); press('ArrowLeft', c < 0); press('ArrowDown', d > 0); press('ArrowUp', d < 0); requestAnimationFrame(tick); }; tick(); });
  window.__OUT__ = () => window.__IN__('exit').then((r) => new Promise((ok) => { if (r !== '到') return ok(r); press('ArrowDown', true); let n = 0; const f = () => { if (H.engine.area === 'capital') { free(); return ok('出去了'); } if (++n > 240) { free(); return ok('出不去'); } requestAnimationFrame(f); }; f(); }));
};

streetDrive();roomDrive();
