// A small director that works inside the running game. The hero walks with the game's own feet, floors and doors.
// Two clocks: a locked scene (can be skipped) and life going on while the player walks (cannot).
import P from '../pixel/art/people.json';
import { figure } from '../forge/people.js';
import { createFigures } from '../a09/kit/figure.js';
import { createGait, walkTracks } from '../pixel/motion.js';
import { createMoves, dress } from '../a09/kit/moves.js';
import { createStage } from '../forge/stage.js';
import { snd } from '../forge/sound.js';
import { viewScale } from '../pixel/pixel-shop.js';
import { walkable } from '../pixel/shop-scene.js';
import { inkText } from '../pixel/pixel-text.js';
import { camLimit, onFloor } from '../market/play/scene.js';
import { onRoom } from '../halls/play/walk.js';
import townMeta from '../market/play/art/town.json';
import townURL from '../market/play/art/town.png?inline';
import castMeta from './art/cast.json';
import castURL from './art/cast.png?inline';
import crewMeta from '../halls/play/art/people.json';
import crewURL from '../halls/play/art/people.png?inline';
import propMeta from './art/props.json';
import propURL from './art/props.png?inline';
import closeMeta from './art/close.json';
import closeURL from './art/close.png?inline';

const load = src => Object.assign(new Image(), { src });
export const img = { cast: load(castURL), crew: load(crewURL), town: load(townURL), props: load(propURL), close: load(closeURL) };
export const artReady = () => Promise.all(Object.values(img).map(i => i.decode()));
const PACK = {
  people: { P, fig: figure },
  cast: { P: castMeta, fig: createFigures({ meta: castMeta, sheets: () => img.cast }) },
  town: { P: townMeta, fig: createFigures({ meta: townMeta, sheets: () => img.town }) },
  crew: { P: crewMeta, fig: createFigures({ meta: crewMeta, sheets: () => img.crew }) },
};
for (const p of Object.values(PACK)) p.frame = walkTracks(p.P);
export const castFigure = PACK.cast.fig;
const blit = (sheet, meta) => (g, name, x, y, flip = false) => { const m = meta[name]; if (!m) return; x = Math.round(x); y = Math.round(y); if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); x = 0; } g.drawImage(sheet, m.x, m.y, m.w, m.h, x - m.ax, y - m.ay, m.w, m.h); if (flip) g.restore(); };
export const prop = blit(img.props, propMeta), close = blit(img.close, closeMeta);
export const ease = k => k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Same projection as the queue rehearsal: depth counts double.
export const apart = (a, b) => Math.hypot(a.x - b.x, 2 * (a.y - b.y));
export const SPACE = 52;
const SKIP = Symbol('skip');
// 气泡：样子和街上的一样，多了两件事，一行可以窄些，小尖角可以朝上或朝旁边。标点不落到行首
function wrap(g, text, n) { const rows = []; for (let i = 0; i < text.length;) { let e = Math.min(text.length, i + n); if (e < text.length && '，。？！、'.includes(text[e])) e++; rows.push(text.slice(i, e)); i = e; } g.font = '12px PX'; return { rows, w: Math.ceil(Math.max(...rows.map(r => g.measureText(r).width))) + 18, h: rows.length * 16 + 12 }; }
const inks = new Map();
function ink(g, text, x, y) { let c = inks.get(text); if (!c) { if (!document.fonts.check('12px PX', text)) { document.fonts.load('12px PX', text); return; } c = document.createElement('canvas'); let q = c.getContext('2d'); q.font = '12px PX'; c.width = Math.ceil(q.measureText(text).width) + 2; c.height = 16; q = c.getContext('2d', { willReadFrequently: true }); q.font = '12px PX'; q.fillStyle = '#3a1c1e'; q.fillText(text, 0, 12); const d = q.getImageData(0, 0, c.width, 16); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0; q.putImageData(d, 0, 0); inks.set(text, c); } g.drawImage(c, x, y); }
function paper(g, { rows, w, h }, x, y, tail, at) {
  x = Math.round(x); y = Math.round(y); const r = (c, a, b, u, v) => { g.fillStyle = c; g.fillRect(a, b, u, v); }; r('#2a1620', x + 2, y, w - 4, h); r('#2a1620', x, y + 2, w, h - 4); r('#fff0c8', x + 2, y + 2, w - 4, h - 4); r('#e2c48c', x + 2, y + h - 4, w - 4, 2);
  if (tail === 'down' || tail === 'up') { const m = Math.round(clamp(at, x + 8, x + w - 12)), d = tail === 'down'; r('#2a1620', m - 3, d ? y + h : y - 2, 8, 2); r('#2a1620', m - 1, d ? y + h + 2 : y - 4, 4, 2); r('#fff0c8', m - 1, d ? y + h - 2 : y - 1, 4, 3); }
  else { const m = Math.round(clamp(at, y + 8, y + h - 12)), L = tail === 'left', X = L ? x : x + w; r('#2a1620', L ? X - 2 : X, m - 3, 2, 8); r('#2a1620', L ? X - 4 : X + 2, m - 1, 2, 4); r('#fff0c8', L ? X - 1 : X - 2, m - 1, 3, 4); }
  rows.forEach((q, i) => ink(g, q, x + 9, y + 5 + i * 16));
}

export function createShow({ calm }) {
  const actors = new Map(), life = [], heroes = {}, things = [], stats = { min: {}, free: {}, stuck: 0 };
  let core, engine, rooms, area = null, time = 0, locked = false, mute = null, scene = null, chat = null, view = { vw: 260, vh: 540 }, look = null;
  let shot = null, pos = null, dim = null;
  const state = () => core.getWorldState(), here = () => state().location.area;

  // Each area has its own gait. The bag and hand props must follow the
  // active actor, including the first still frame after a doorway.
  const currentHero = () => heroes[here()] || heroes.rooms;
  /* ---------- people ---------- */
  const floor = (a, x, y) => (a === 'shop' ? walkable(x, y) : a === 'capital' ? onFloor('front', x, y) || onFloor('back', x, y) : onRoom(rooms[a], x, y));
  // 街上本来就有的人（卫兵、文书、巡逻的艾琳）也算在内：剧情里的人一样要绕开他们
  const others = me => [...actors.values()].filter(a => a !== me && a.on && a.solid && a.area === me.area).concat(api.bystanders?.(me.area) || []);
  const me = { id: 'hero', fx: null, get who() { return state().smith.gender ? 'ella' : 'ryan'; }, view: () => { const p = currentHero()?.gait.pose || { dir: 'down', face: 1 }; return { dir: p.dir, flip: p.dir === 'side' && p.face > 0 }; }, on: true, solid: true, get area() { return here(); }, get x() { return state().location.x; }, get y() { return state().location.y; } };
  const blockedBy = (a, x, y) => [...others(a), ...(a === me ? [] : me.area === a.area ? [me] : [])].find(o => { const n = apart({ x, y }, o); return n < SPACE && n < apart(a, o) - 1e-6; });
  function actor(id, o = {}) {
    const a = { id, who: id, pack: 'cast', label: '', r: 20, area: null, x: 0, y: 0, on: true, solid: true, face: null, sprite: null, flip: false, dy: 0, arm: null, speed: 96, run: false, path: null, seed: id.length, gait: createGait(o.stride), under: null, over: null, ...o };
    a.turn = (dir, face = a.gait.pose.face) => { a.gait.stop(); a.gait.pose.dir = dir; a.gait.pose.face = face; a.sprite = null; return a; };
    a.view = () => { const p = a.gait.pose; return { dir: p.dir, flip: p.dir === 'side' && p.face * (PACK[a.pack].P[a.who + '_side']?.face || 1) < 0 }; };
    a.at = (where, x, y) => { Object.assign(a, { area: where, x, y, path: null, on: true }); a.gait.stop(); return a; };
    a.go = (points, { speed = 96, run = false, clock = null } = {}) => { a.path = points.map(p => [...p]); a.speed = speed; a.run = run; a.sprite = null; a.wait = 0; return (clock || scene?.until || until)(() => !a.path); };
    a.draw = (g, x, y, t) => {
      const K = PACK[a.pack], pose = a.gait.pose; let name, flip = false;
      if (pose.walking) { name = a.run && pose.dir === 'side' && K.P[a.who + '_run0'] ? `${a.who}_run${Math.floor(pose.phase * 10) % 10}` : K.frame(a.who, pose); if ((pose.via || pose.dir) === 'side') flip = pose.face * (K.P[name]?.face || 1) < 0; }
      if (!name && a.sprite) { name = a.sprite; flip = a.flip; }
      if (!name) { name = [`${a.who}_${pose.dir}`, a.who + '_down', a.who].find(n => K.P[n]); if (pose.dir === 'side') flip = pose.face * (K.P[name].face || 1) < 0; }
      let face = a.face;
      if (!calm && chat?.who === id && (name.startsWith('nora_side') || name.startsWith('nora_run'))) {
        const beat = Math.floor((time - chat.start) * 8);
        if (beat < 16) face = ['talk','part','press','talk','corner','press','part','calm'][beat % 8];
      }
      const body = () => { a.under?.(g, x, y, t); dress(g, a, x, y + a.dy, pose.dir, flip, o => K.fig.draw(g, name, x + (o.dx || 0), y + a.dy + (o.dy || 0), { flip, face: o.face || face, head: o.head, chest: o.chest, cut: o.cut, arm: a.arm, t, seed: a.seed, walking: pose.walking, calm }), { walking: pose.walking }); a.over?.(g, x, y, t); };
      if (a.clip) { g.save(); a.clip(g); g.clip(); body(); g.restore(); } else body();
    };
    actors.set(id, a); return a;
  }
  function moveActor(a, dt) {
    a.gait.tick(dt); if (!a.path) { a.gait.rest(dt); return; } if (!a.path.length) { a.path = null; return; }
    const [tx, ty] = a.path[0], dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy / 0.86); if (d < 0.5) { a.path.shift(); if (!a.path.length) a.path = null; return; }
    const s = Math.min(d, a.speed * dt); let mx = dx / d * s, my = dy / d * s, who = blockedBy(a, a.x + mx, a.y + my);
    if (who) {
      a.wait += dt; let free = false;
      // Wait first. After a beat, walk around on the side that has floor.
      if (a.wait > 0.5) for (const turn of [0.9, -0.9, 1.5, -1.5]) { const c = Math.cos(turn), n = Math.sin(turn), u = mx * c - my * n, v = mx * n + my * c; if (floor(a.area, a.x + u, a.y + v) && !blockedBy(a, a.x + u, a.y + v)) { [mx, my] = [u, v]; free = true; break; } }
      if (!free) { a.gait.rest(dt); if (a.wait > 6) { stats.stuck += 1; a.wait = 0; } return; }
    } else a.wait = Math.max(0, a.wait - dt * 0.5);
    const beat = Math.floor(a.gait.pose.phase * 2);
    a.x += mx; a.y += my; a.gait.move(mx, my / 0.86);
    if (beat !== Math.floor(a.gait.pose.phase * 2)) {
      const distance = Math.hypot(a.x - me.x, (a.y - me.y) / 0.86);
      if (a.on && a.area === me.area && distance < 206) {
        snd.step((a.run ? 0.21 : 0.16) * (1 - distance / 220), a.area !== 'capital');
      }
    }
  }

  // A short way over free floor that keeps its distance from everyone standing around.
  function way(a, tx, ty) {
    const G = 6, where = a.area, crowd = others(a).concat(a === me || me.area !== where ? [] : [me]), ok = (x, y) => floor(where, x, y) && crowd.every(o => { const d = apart({ x, y }, o); return d >= SPACE || d > apart(a, o); });
    const sx = a.x, sy = a.y, K = (i, j) => i * 1000 + j, at = (i, j) => [sx + i * G, sy + j * G], q = [[0, 0, 0]], cost = new Map([[K(0, 0), 0]]), from = new Map(); let end = null, n = 0;
    while (q.length && n++ < 5000) {
      let b = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[b][0]) b = i; const [, i, j] = q.splice(b, 1)[0], [x, y] = at(i, j); if (Math.hypot(x - tx, y - ty) < G) { end = [i, j]; break; }
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { if (!u && !v) continue; const p = i + u, m = j + v, [px, py] = at(p, m); if (!ok(px, py)) continue; const c = cost.get(K(i, j)) + Math.hypot(u, v); if (c < (cost.get(K(p, m)) ?? 1e9)) { cost.set(K(p, m), c); from.set(K(p, m), [i, j]); q.push([c + Math.hypot(px - tx, py - ty) / G, p, m]); } }
    }
    if (!end) return [[tx, ty]]; const p = [[tx, ty]]; for (let c = end; c; c = from.get(K(...c))) p.unshift(at(...c)); p[p.length - 2] && p.splice(p.length - 2, 1);
    const clear = ([x0, y0], [x1, y1]) => { const m = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3); for (let i = 1; i <= m; i++) if (!ok(x0 + (x1 - x0) * i / m, y0 + (y1 - y0) * i / m)) return false; return true; };
    const o = []; let i = 0; while (i < p.length - 1) { let j = p.length - 1; while (j > i + 1 && !clear(p[i], p[j])) j--; o.push(p[j]); i = j; } return o;
  }

  /* ---------- clocks ---------- */
  const add = (list, fn) => { const job = { fn }; const p = new Promise((done, fail) => Object.assign(job, { done, fail })); p.catch(() => {}); list.push(job); return p; };
  const run = (list, dt) => { for (const j of [...list]) if (j.fn(dt)) { const i = list.indexOf(j); if (i >= 0) list.splice(i, 1); j.done(); } };
  const until = fn => add(life, fn), wait = s => { let k = 0; return until(dt => (k += dt) >= s); };

  // 动作库：剧情里跟着这一场的时钟走（跳过时一起停），平时跟着走路的时钟走
  const moves = createMoves({ until: fn => (scene ? scene.until(fn) : until(fn)), calm });

  /* ---------- a locked scene ---------- */
  const heroPath = { path: null, wait: 0 };
  async function play(label, body, settle, { skip = true } = {}) {
    if (scene) return; const jobs = []; let skipped = false, tap = false;
    const drop = () => { if (skipped) return; skipped = true; for (const j of jobs.splice(0)) j.fail(SKIP); };
    chat = null; lock(true); const st = createStage({ label, skip: skip ? drop : null, glass: true, room: innerWidth > innerHeight * 1.1 ? [300, 150] : [240, 246] }); st.el.classList.add('scene', 'nb'); st.say('');
    const S = scene = {
      st, wipe: 0, panel: null, jobs,
      until: fn => (skipped ? (() => { const p = Promise.reject(SKIP); p.catch(() => {}); return p; })() : add(jobs, fn)),
      wait: s => { let k = 0; return S.until(dt => (k += dt) >= s); },
      run: (s, fn) => { let k = 0; return S.until(dt => { k += dt; fn(Math.min(1, k / s), k); return k >= s; }); },
      // Moves on by itself after a calm reading time, or at once on a tap. A tap first completes the line.
      say: (text, who, stay = 1.1) => { tap = false; let k = 0; st.say(text, who, { next: true }); return S.until(dt => { if (st.typing) { if (tap) { st.finishLine(); tap = false; } return false; } if (tap) { st.stopSpeech(); return true; } return (k += dt) > stay + text.length * 0.085 && !st.speaking; }).then(() => { tap = false; }); },
      line: (text, who) => st.say(text, who),
      hush: () => st.say(''),
      walk(points, { speed = 0.72 } = {}) { heroPath.path = points.map(p => [...p]); heroPath.speed = speed; heroPath.wait = 0; return S.until(() => !heroPath.path); },
      goto(x, y, o) { return S.walk(way(me, x, y), o); },
      async cover(s = 0.28) { await S.run(calm ? 0.12 : s, k => { S.wipe = k; }); }, async reveal(s = 0.32) { await S.run(calm ? 0.12 : s, k => { S.wipe = 1 - k; }); },
      async insert(paint, body2) { const p = S.panel = { paint, k: 0, t: 0 }; S.run(calm ? 0.05 : 0.2, k => { p.k = ease(k); }); await body2(p); await S.run(calm ? 0.05 : 0.16, k => { p.k = 1 - ease(k); }); S.panel = null; },
      tapped: () => { const v = tap; tap = false; return v; },
    };
    st.down = () => { tap = true; }; st.talkTap = () => { tap = true; };
    st.draw = g => {
      if (S.panel) panel(g, st, S.panel);
      S.art?.(g, st);
      if (S.wipe > 0) { const n = 16; g.fillStyle = '#1a1018'; for (let j = 0; j * n < st.H; j++) for (let i = 0; i * n < st.W; i++) { const q = clamp(S.wipe * 2.2 - (i + j) * n / (st.W + st.H) * 1.2, 0, 1), z = Math.ceil(n * q); if (z) g.fillRect(i * n + ((n - z) >> 1), j * n + ((n - z) >> 1), z, z); } }
    };
    const key = e => { if (['Enter', ' ', 'e', 'E'].includes(e.key) && !e.repeat) { tap = true; e.preventDefault(); e.stopPropagation(); } else if (e.key === 'Escape' && skip) { drop(); e.stopPropagation(); } };
    window.addEventListener('keydown', key, true);
    try { await body(S); } catch (e) { if (e !== SKIP) { console.error(e); } }
    // Skipped, interrupted or finished: everything ends in the same places.
    if (skipped) { st.say(''); S.panel = null; S.art = null; const from = S.wipe; await new Promise(done => { let k = 0; const f = () => { S.wipe = Math.max(from, k); if (k >= 1) done(); else { k += 0.2; setTimeout(f, 24); } }; f(); }); }
    heroPath.path = null; for (const a of actors.values()) if (a.path && a.area === here()) { a.path = null; }
    settle?.(skipped);
    if (skipped || S.wipe > 0) await new Promise(done => { let k = 1; const f = () => { S.wipe = k; if (k <= 0) done(); else { k -= 0.14; setTimeout(f, 24); } }; f(); });
    window.removeEventListener('keydown', key, true); st.close(); scene = null; look = null; me.fx = null; lock(false); return skipped;
  }
  // A close view, like one panel of a comic page laid over the room.
  function panel(g, st, p) {
    const f = st.free, W = Math.min(340, st.W - 8), H = 230, x = Math.round((f.x0 + f.x1 - W) / 2), y = Math.round(st.wide ? Math.max(6, (f.y1 - H) / 2) : Math.max(f.y0 + 4, (f.y0 + f.y1 - H) / 2 - 8)), h = Math.max(2, Math.round(H * p.k)), y0 = y + ((H - h) >> 1);
    g.fillStyle = `rgba(16,8,18,${(0.62 * p.k).toFixed(2)})`; g.fillRect(-9, -9, st.W + 18, st.H + 18);
    g.fillStyle = '#1a0c14'; g.fillRect(x - 4, y0 - 4, W + 8, h + 8); g.fillStyle = '#f0d79c'; g.fillRect(x - 2, y0 - 2, W + 4, h + 4); g.fillStyle = '#1a0c14'; g.fillRect(x - 1, y0 - 1, W + 2, h + 2);
    g.save(); g.beginPath(); g.rect(x, y0, W, h); g.clip(); 
    // Lying phones: the words cover the lower part, so the picture slides up while someone speaks.
    const covered = Math.max(0, Math.round(y + H - st.paperTop));
    const up = st.wide && !st.el.classList.contains('silent')
      ? (p.rise === undefined ? 46 : Math.min(p.rise, covered)) : 0;
    p.up = Math.round((p.up || 0) + clamp(up - (p.up || 0), -6, 6)); g.fillStyle = '#2a1620'; g.fillRect(x, y0, W, h);
    g.translate(x - ((340 - W) >> 1), y - p.up); p.paint(g, p); g.restore();
  }
  function lock(on) { locked = on; document.body.classList.toggle('nb-lock', on); if (on) { heroPath.path = null; currentHero()?.stopNow(); } else { for (const h of Object.values(heroes)) h.stopNow(); mute = { fresh: false }; } }

  /* ---------- joined to the engine ---------- */
  function install(c, more) {
    core = c; rooms = more.rooms_; const E = core.WorldEngine.prototype, step = E.stepInterior, near = E.findNearestInteractable, enter = E.enterArea, tick = E.step;
    E.step = function (dt, v, seq) { engine = this;
      if ((this.area === 'overworld' || this.area === 'mine') && api.held) return;
      const n = window.innerWidth > window.innerHeight * 1.1 ? -1 : 0; viewScale.closer = n; return tick.call(this, dt, v, seq); };
    E.stepInterior = function (dt, v, s, where, seq) {
      engine = this; time += dt;
      if (area !== where) { area = where; pos = null; api.entered?.(where); }
      run(life, dt); if (scene) run(scene.jobs, dt); for (const a of actors.values()) if (a.on && a.area === where) moveActor(a, dt); else if (a.path && a.far) moveActor(a, dt);
      if (chat && (chat.t -= dt) <= 0) chat = null;
      if (locked || api.held) { v = drive(dt); if (where === 'shop' || where === 'capital') this.doorCooldown = Math.max(this.doorCooldown, 0.3); }
      else if (mute) { if (Math.hypot(v.x, v.y) < 0.05 || mute.fresh) mute = null; else v = { x: 0, y: 0 }; }
      const now = here(); if (now !== where) return; step.call(this, dt, v, s, where, seq);
      for (const a of actors.values()) if (a.on && a.solid && a.area === here()) for (const b of [me, ...others(a)]) if (b === me || (b.id && a.id < b.id)) { const k = [a.id, b.id].sort().join('/'), d = apart(a, b), m = locked ? stats.min : stats.free; if (!(m[k] <= d)) m[k] = Math.round(d * 10) / 10; }
      api.each?.(dt);
    };
    E.findNearestInteractable = function (s) { if (locked || api.held) return null; const q = near.call(this, s); return q && api.offer ? api.offer(q, s) : q; };
    E.enterArea = function (...a) { chat = null; const r = enter.apply(this, a); return r; };
  }
  // Whatever was held during a scene stays ignored until it is let go or a new finger comes down.
  document.getElementById('game-cv').addEventListener('pointerdown', () => { if (mute) mute.fresh = true; }, true);
  window.addEventListener('keydown', e => { if (mute && !e.repeat) mute.fresh = true; }, true);
  function drive(dt) {
    const h = heroPath; if (!h.path) return { x: 0, y: 0 }; if (!h.path.length) { h.path = null; return { x: 0, y: 0 }; }
    const [tx, ty] = h.path[0], dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy), last = h.path.length === 1;
    if (d < (last ? 2.2 : 6)) { h.path.shift(); return { x: 0, y: 0 }; }
    const hit = blockedBy(me, me.x + dx / d * 3, me.y + dy / d * 3); h.wait += dt; if (h.wait > 9) { stats.stuck += 1; h.path = null; } if (hit) return { x: 0, y: 0 };
    const m = h.speed * (last ? clamp(d / 22, 0.22, 1) : 1); return { x: dx / d * m, y: dy / d * m };
  }
  const stage = {
    get paused() { return api.held || locked; },
    hidePatrol: () => api.hide?.('capital')?.includes('艾琳'),
    get locked() { return locked; },
    get heroPose() { return currentHero()?.gait.pose; },
    adopt(kind, h) { heroes[kind] = h; },
    view(where, cx, cy, vw, vh, dt, origin) {
      view = { vw, vh }; const [ox, oy] = origin || [0, 0];
      if (!shot || shot.area !== where) { if (!pos) return [cx, cy]; const e = 1 - Math.exp(-dt * 5); pos.x += (cx - pos.x) * e; pos.y += (cy - pos.y) * e; if (Math.hypot(cx - pos.x, cy - pos.y) < 1.5) { pos = null; return [cx, cy]; } return [Math.round(pos.x), Math.round(pos.y)]; }
      const [mx, my] = middle(), t = typeof shot.at === 'function' ? shot.at(vw > vh * 1.2) : shot.at; let gx = t[0] + ox - vw * mx, gy = t[1] + oy - vh * my;
      if (where === 'shop') { gx = clamp(gx, 0, Math.max(0, 448 - vw)); gy = clamp(gy, 0, Math.max(0, 560 - vh)); } else if (where === 'capital') [gx, gy] = camLimit(shot.side || 'front', gx + vw / 2, gy, vw, vh);
      if (!pos || shot.cut) { pos = shot.cut ? { x: gx, y: gy } : { x: cx, y: cy }; shot.cut = false; } const e = 1 - Math.exp(-dt * (calm ? 30 : shot.rate)); pos.x += (gx - pos.x) * e; pos.y += (gy - pos.y) * e;
      return [Math.round(pos.x), Math.round(pos.y)];
    },
    cast(where, Q, k) {
      const hide = api.hide?.(where) || []; for (let i = Q.length - 1; i >= 0; i--) if (hide.includes(Q[i].label)) Q.splice(i, 1);
      const ox = k.ox || 0, oy = k.oy || 0; api.ground?.(where, k.g, k.t, k);
      for (const a of actors.values()) if (a.on && a.area === where && !(where === 'capital' && a.side === 'back' && k.fade < 0.5)) Q.push({ C: null, id: a.id, x: Math.round(a.x + ox), y: Math.round(a.y + oy), r: a.r, top: 112, label: a.label && !locked ? a.label : '', solid: a.solid, body: 26, fn: (x, y) => a.draw(k.g, x, y, k.t) });
      for (const p of things) if (p.area === where) Q.push({ x: Math.round(p.x + ox), y: Math.round(p.y + oy), r: p.r || 0, top: p.top || 40, label: '', solid: !!p.solid, body: p.body || 18, flat: !p.r, fn: (x, y) => p.draw(k.g, x, y, k.t) });
      if (locked) for (const q of Q) q.label = '';
      // 名牌：剧情里的人只亮离主角最近的那一块；还挤在一起的往上错开
      let best = 1e9, who = null; for (const q of Q) if (q.id && q.label) { const d = Math.hypot(q.x - ox - me.x, q.y - oy - me.y); if (d < best) { best = d; who = q; } } for (const q of Q) if (q.id && q !== who) q.label = '';
      const tags = []; for (const q of Q) { const C = q.C, put = C ? (o, t) => C.label(o, t) : o => o.label && inkText(k.g, o.label, o.x, o.y - (o.top || 112) - 4, '#fff1cf'); q.C = { label(o, t) { if (!o.label) { put(o, t); return; } const w = o.label.length * 12 + 8; let top = o.top || 112; for (let i = 0; i < 6 && tags.some(b => Math.abs(b.x - o.x) < (b.w + w) / 2 && Math.abs(b.y - o.y + top) < 14); i++) top += 14; tags.push({ x: o.x, y: o.y - top, w }); put({ ...o, top }, t); } }; }
    },
    hero(g, who, pose, x, y, t) {
      if (!locked && !look && !me.fx) return false; if (look?.gone) return true; if (pose.walking) { look?.under?.(g, x, y, t); figure.draw(g, PACK.people.frame(who, pose) || who + '_side', x, y, { flip: (pose.via || pose.dir) === 'side' && pose.face * (P[who + '_side'].face || 1) < 0, face: look?.face || null, t, walking: true, calm }); look?.over?.(g, x, y, t); return true; }
      const name = pose.dir === 'down' ? who + '_down' : who + '_' + pose.dir, n = P[name] ? name : who; look?.under?.(g, x, y, t); const flip = pose.dir === 'side' ? pose.face * (P[n].face || 1) < 0 : !!look?.flip;
      dress(g, me, x, y, pose.dir, flip, o => figure.draw(g, n, x + (look?.dx || 0) + (o.dx || 0), y + (look?.dy || 0) + (o.dy || 0), { flip, face: o.face || look?.face || null, arm: look?.arm || null, head: o.head || look?.head || null, chest: o.chest, cut: o.cut, t, seed: 1, calm })); look?.over?.(g, x, y, t); return true;
    },
    over(where, g, cx, cy, vw, vh, t) {
      { const o = rooms[where]?.origin; if (o) { g.save(); g.translate(o[0], o[1]); } api.air?.(where, g, t); if (o) g.restore(); }
      if (dim) { const { x, y, r, a } = dim; g.fillStyle = `rgba(14,6,20,${(a / 4).toFixed(3)})`; for (let i = 0; i < 4; i++) { const R = r * (0.6 + i * 0.45); for (let j = Math.floor(cy); j < cy + vh; j += 2) { const d = j - y, w = Math.abs(d) < R ? Math.round(Math.sqrt(R * R - d * d) / 2) * 2 : 0; if (w) { if (x - w > cx) g.fillRect(cx, j, x - w - cx, 2); if (x + w < cx + vw) g.fillRect(x + w, j, cx + vw - x - w, 2); } else g.fillRect(cx, j, vw, 2); } } }
      if (chat && chat.area === where) { const o = rooms[where]?.origin || [0, 0], p = chat.who === 'hero' ? me : actors.get(chat.who); if (p || chat.at) {
          const [x, y] = chat.at || [p.x + o[0], p.y + o[1]], H = [me.x + o[0], me.y + o[1]], out = p !== me && H[0] > x ? -1 : 1, top = cy + 52;
          // 头顶放得下就放头顶；躺着的手机放不下，依次试外侧、脚下、窄一点的外侧、里侧，要整个在画面里，也不盖住主角
          const box = k => { const [kind, n] = k.split(' '), B = wrap(g, chat.text, Math.min(+n, Math.max(4, Math.floor((vw - 32) / 12) - 1))), { w, h } = B, s = kind === 'in' ? -out : out, side = kind === 'out' || kind === 'in'; let a = side ? (s > 0 ? x + 32 : x - 32 - w) : clamp(x - w / 2, cx + 6, Math.max(cx + 6, cx + vw - w - 6)), b = side ? Math.max(top, y - 84 - h / 2) : kind === 'under' ? y + 14 : y - 120 - h; if (chat.at) b = Math.max(top, y - h - 8); return { B, a, b, w, h, tail: side ? (s > 0 ? 'left' : 'right') : kind === 'under' ? 'up' : 'down', at: side ? y - 76 : x }; };
          const good = k => { const { a, b, w, h } = box(k); return a >= cx + 5 && a + w <= cx + vw - 5 && b >= top - 1 && b + h <= cy + vh - 4 && (p === me || a > H[0] + 26 || a + w < H[0] - 26 || b > H[1] + 4 || b + h < H[1] - 110); };
          const k = chat.at ? 'over 15' : chat.spot && good(chat.spot) ? chat.spot : ['over 15', 'out 15', 'under 15', 'out 10', 'under 30', 'in 10', 'out 7'].find(good) || (y - 120 < top + 28 ? 'under 30' : 'over 15'), q = box(k); chat.spot = k; paper(g, q.B, q.a, clamp(q.b, top, cy + vh - q.h - 4), q.tail, q.at);
        } }
    },
  };
  // The middle of the picture that the words leave free, as a share of the game canvas.
  function middle() {
    if (!scene) return [0.5, 0.56]; const c = engine && document.getElementById('game-cv').getBoundingClientRect(), f = scene.st.el.querySelector('.fb-gap').getBoundingClientRect(); if (!c?.height || !f.height) return [0.5, 0.56];
    const a = Math.max(c.top, f.top), b = Math.min(c.bottom, f.bottom); return [0.5, clamp(((a + b) / 2 - c.top) / c.height, 0.3, 0.72)];
  }
  const api = {
    stage, install, actor, actors, things, play, until, wait, moves, stats, me, apart, way, floor: (x, y, a = here()) => floor(a, x, y),
    each: null, bystanders: null, entered: null, offer: null, hide: null, ground: null, air: null, held: false,
    get locked() { return locked; }, get engine() { return engine; }, get area() { return here(); }, get time() { return time; }, get scene() { return scene; }, get view() { return view; }, get chat() { return chat; },
    shot(at, { cut = false, rate = 4.5, side } = {}) { shot = at ? { at, cut, rate, side, area: here() } : null; if (!at && cut) pos = null; },
    dim(d) { dim = d; }, look(o) { look = o ? { ...look, ...o } : null; },
    face(dir, f) { for (const h of Object.values(heroes)) { h.gait.stop(); h.gait.pose.dir = dir; if (f) h.gait.pose.face = f; h.gait.pose.still = 0.2; } if (f) state().location.facing = f; },
    put(x, y) { const L = state().location; L.x = x; L.y = y; heroPath.path = null; for (const h of Object.values(heroes)) h.stopNow(); },
    enter(to, x, y) { shot = null; pos = null; heroPath.path = null; engine.enterArea(to, x, y); engine.doorCooldown = 0.6; },
    talk(who, text, s = 1.8 + text.length * 0.13, at = null) { chat = { who, text, t: s, start: time, at, area: here() }; return wait(s); },
    // A face for the dialogue box, from any sheet.
    portrait: (pack, name, dy = 3) => (g, size) => { const K = PACK[pack], c = K.fig.cell(name, null); g.imageSmoothingEnabled = false; g.fillStyle = '#46333b'; g.fillRect(0, 0, size, size); if (c) g.drawImage(c.c, Math.round(size / 2 - c.ax), dy); },
  };
  return api;
}
