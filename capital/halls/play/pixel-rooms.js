// 金狮大厅、街灯后屋，以及所有门的过场。叠在第六轮街区之上，不改它的文件：
//   installPixelRooms({ WorldRenderer, WorldEngine, INTERIORS, mutateWorld, getWorldState }, art, { district, pop })
// 屋子就剖开在街上那栋楼的位置，和街区共用一套坐标与镜头，所以进门时人和镜头都不跳。
import { createCast, createHero, sidestep } from '../../pixel/pixel-actors.js';
import { inkText } from '../../pixel/pixel-text.js';
import { baseAt } from '../../pixel/shop-scene.js';
import { arrow, glow, viewScale } from '../../pixel/pixel-shop.js';
import { FOLK, LIGHTS, SPOTS, camLimit, lookAt, sideOf } from '../../market/play/scene.js';
import { doorPath, inside, metric, onRoom, slideRoom } from './walk.js';
import { ACTS, createActor } from './acting.js';
const load = (src) => { if (src instanceof HTMLCanvasElement) return src; const i = new Image(); i.src = src; return i; }, ready = (i) => i instanceof HTMLCanvasElement || i.complete && i.naturalWidth > 0, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
const SPEED = 168, OPEN = 0.42;   // 走路速度和街上一样；墙剖开用时
export const streetAim = (x, y, vw, vh) => { const side = sideOf(sideOf('front', x, y), x, y); return camLimit(side, x, y - Math.max(vh * lookAt(side, x), Math.min(vh - 14, 150)), vw, vh); };

export function installPixelRooms({ WorldRenderer: Renderer, WorldEngine: Engine, INTERIORS, mutateWorld, getWorldState, stage }, art, { district, pop }) {
  const ROOMS = art.rooms, front = art.front.map(load), back = load(art.back), occI = load(art.occ), folkI = load(art.folk), sheet = load(art.people), crew = load(art.crew), over = load(art.overlays), base = {}, cut = {}; const { origin: [OX, OY], occ, back: BK } = art.scene;
  for (const [k, r] of Object.entries(ROOMS)) { base[k] = load(art.base[k]); cut[k] = load(art.cut[k]); INTERIORS[k] = { id: k, name: r.name, width: r.size[0], height: r.size[1], entrySpawn: { x: r.points.entry.at[0], y: r.points.entry.at[1] }, exitPoint: { x: -999, y: -999, radius: 0, targetArea: 'capital', targetX: r.exit.landing.street[0], targetY: r.exit.landing.street[1] }, obstacles: [], interactables: [] }; }
  const buf = document.createElement('canvas'), g = buf.getContext('2d'), cast = createCast(g, sheet, art.meta), town = createCast(g, folkI, art.folkMeta), team = createCast(g, crew, art.crewMeta), hero = createHero(SPEED), PM = art.meta, CM = art.crewMeta; stage?.adopt('rooms', hero);
  // state：陈设和表演只活在内存里，刷新就没了，从不写存档
  let rackTicket;
  const look = { register: 'plain', rack: 'empty' }; let actor = {}, met = {}, cross = null, open = 0, cam = null, last = 0, speech = null, card = null, crowd = [], clutter = 0, colFade = 1, lost = false, quiet = 0, pencil = 0, renderer = null, visits = 0;
  const loaded = (k) => [base[k], cut[k], sheet, ...front].every(ready), here = (s) => ROOMS[s.location.area];
  let seatedRoom;
  const seat = (id) => { seatedRoom = id; actor = id === 'royal-hall' ? { greven: createActor(ACTS.greven, 'write') } : id === 'lamp-backroom' ? { maeve: createActor(ACTS.maeve, 'busy') } : {}; met = {}; clutter = 0; speech = null; card = null; quiet = 0; };
  const spot = (r) => SPOTS.find((q) => q.id === r.spotKey);
  Object.assign(spot(ROOMS['royal-hall']), { action: 'hall-enter', text: '推门进金狮公会', room: 'royal-hall' }); Object.assign(spot(ROOMS['lamp-backroom']), { action: 'hall-enter', text: '推门进后屋', room: 'lamp-backroom', say: undefined });

  // ── 进门、出门 ───────────────────────────────
  function enter(engine, id) {
    const r = ROOMS[id], s = getWorldState(); if (cross || s.location.area !== 'capital') return false; if (!loaded(id)) { pop('门没推开，稍后再试'); return false; }
    const L = s.location, a = [L.x - r.origin[0], L.y - r.origin[1]], calm = !!s.settings.reduceFlash; district.tap();
    seat(id); visits++; hero.stopNow(); hero.gait.pose.dir = 'up'; hero.gait.pose.still = 9; cam = district.state().cam; open = 0; const path = doorPath(a, [r.door.outside, r.door.through, r.door.inside].filter((p) => p[1] < a[1] + 1));
    cross = { kind: 'in', id, path, d: 0, dir: 1, from: [L.x, L.y], calm }; engine.sim.moveX = engine.sim.moveY = 0;
    mutateWorld((q) => { q.location.area = id; [q.location.x, q.location.y] = a; }); return true;
  }
  function leave(s, r, v) {
    const a = [s.location.x, s.location.y], calm = !!s.settings.reduceFlash, w = hero.gait.pose, ph = w.walking ? w.phase : w.phase < 0.5 ? 0.25 : 0.75; speech = null; card = null;
    const [z, ...rest] = r.exit.path, near = r.exit.path.length === 1 ? [[z[0] + (a[0] - r.points.exit.at[0]) * 0.6, z[1]]] : [z, ...rest];
    cross = { kind: 'out', id: r.roomId, path: doorPath(a, near.filter((p) => p[1] > a[1] - 1), r.exit.stretch, ph), d: 0, dir: 1, calm, cam0: null };
  }
  function land(engine, s, at, r) {   // 真正回到街上：位置、朝向、镜头、河岸那一面都先对好，再交还给街区
    const x = at[0] + r.origin[0], y = at[1] + r.origin[1], face = s.location.facing; cross = null; open = 0; speech = null; card = null;
    engine.enterArea('capital', x, y);
    s.location.facing = face;
    engine.doorCooldown = 0.6;
    engine.stepInterior(0.001, { x: 0, y: 0 }, getWorldState(), 'capital');
  }
  const stepOld = Engine.prototype.stepInterior;
  Engine.prototype.stepInterior = function (dt, v, s, area) {
    const r = ROOMS[area]; if (!r) return stepOld.call(this, dt, v, s, area); const pose = hero.gait.pose;
    if (seatedRoom !== area) { seat(area); open = 1; }
    if (cross) {
      const c = cross, back = c.kind === 'in' ? v.y > 0.5 : v.y < -0.5; if (back && c.dir > 0 && c.d < c.path.len * 0.75 && !c.calm) { c.dir = -1; }   // 走到一半想回头，就真的回头
      const calm = c.calm ? 3 : 1, d0 = c.d; c.d = clamp(c.d + c.dir * SPEED * calm * dt, 0, c.path.len); const p = c.path.at(c.d), q = [s.location.x, s.location.y]; hero.gait.tick(dt);
      if (metric(p[0] - q[0], p[1] - q[1]) > 0.02) { hero.gait.move(p[0] - q[0], (p[1] - q[1]) / 0.86); if (Math.abs(p[0] - q[0]) > 0.3) s.location.facing = p[0] > q[0] ? 1 : -1; } else if (d0 === c.d) hero.gait.rest(dt);
      [s.location.x, s.location.y] = p; const toRoom = (c.kind === 'in') === (c.dir > 0); if (c.kind === 'out' && !toRoom) { c.open0 ??= open; open = c.open0 * (1 - c.d / c.path.len); } else open = clamp(open + (toRoom ? 1 : -1) * dt / (c.calm ? 0.12 : OPEN), 0, 1);   // 出门时墙跟着脚步合上，不用站着等
      const end = c.dir > 0 ? c.d >= c.path.len : c.d <= 0;
      if (toRoom && end) { cross = null; if (v.y === 0 && v.x === 0) hero.stopNow(); }                           // 手一直按着就接着走，没有顿挫；墙继续剖开
      else if (!toRoom && end && open <= 0) land(this, s, p, r);
      return;
    }
    open = Math.min(1, open + dt / OPEN);
    if (card) { if (Math.hypot(v.x, v.y) > 0.3 && (card.t += dt) > 0.12) card = null; v = { x: 0, y: 0 }; }
    [s.location.x, s.location.y] = hero.step(dt, v, s.location.x, s.location.y, (x, y, dx, dy) => sidestep(x, y, ...slideRoom(r, x, y, dx, dy), crowd, (a, b) => onRoom(r, a, b)));
    if (Math.abs(v.x) > 0.08 * Math.hypot(v.x, v.y)) s.location.facing = v.x >= 0 ? 1 : -1; const [x, y] = [s.location.x, s.location.y];
    if (inside(r.exit.zone, x, y) && v.y > 0.35 && v.y > Math.abs(v.x) * 0.6) { leave(s, r, v); return; }
    act(dt, r, x, y);
    if (speech) { if ((speech.t -= dt) <= 0) next(); if (speech && Math.hypot(speech.x - x, (speech.y - y) * 1.3) > 190) speech = null; }
  };
  const near = (r, k, x, y, m = 1) => { const p = r.points[k]; return Math.hypot(p.at[0] - x, (p.at[1] - y) * 1.5) < p.r * m; };
  function act(dt, r, x, y) {
    for (const a of Object.values(actor)) a.step(dt); quiet += dt; if (pencil > 0 && pencil < 1) pencil = Math.min(1, pencil + dt / 2.2);
    const G = actor.greven, M = actor.maeve;
    if (G) { const close = near(r, 'greven', x, y, 1.25) || near(r, 'register', x, y, 1.25); if (close && G.state === 'write') G.go('notice'); else if (!close && !speech && ['hold', 'stow'].includes(G.state) && G.since > 1.4) G.go('write'); else if (G.state === 'write' && quiet > 8.5) { quiet = 0; G.go('glance'); } }
    if (M) { const seen = open >= 1; if (seen && M.state === 'busy' && !met.maeve && quiet > 0.7) { met.maeve = true; M.go('notice'); } if (M.state === 'clear' || clutter > 0) clutter = Math.min(1, clutter + (M.state === 'clear' && M.frame === 'sweep0' && M.since < 0.2 ? 0 : dt / 0.5)); if (M.state === 'wait' && M.since > 9 && !speech && !near(r, 'maeve', x, y, 1.3)) M.go('busy'); if (M.state === 'busy' && met.maeve && near(r, 'maeve', x, y, 1.1)) M.go('wait'); }
  }

  // 主线走世界引擎的对话，房间仅管理陈设和路人。
  const findOld = Engine.prototype.findNearestInteractable;
  Engine.prototype.findNearestInteractable = function (s) {
    const r = here(s); if (!r) return findOld.call(this, s); if (cross || speech || card) return null; const { x, y } = s.location; let best = null, score = 1e9;
    const test = (id, at, rad, label, action, extra) => { const d = Math.hypot(at[0] - x, (at[1] - y) * 1.5); if (d < rad && d < score) { score = d; best = { id, x: at[0], y: at[1], radius: rad, label, action, ...extra }; } };
    for (const [k, p] of Object.entries(r.points)) { if (k === 'entry') continue; if (k === 'exit') { test('exit', p.at, p.r, p.text, 'hall-exit'); continue; } 
      if (k === 'greven') {
        const known = s.chapter1.grevenAsked || s.chapter1.skippedForVeteran;
        test(k, p.at, p.r, known ? '格雷文 · 评级与合作' : '向格雷文申请接单', known ? 'talk-greven' : 'interact-royal-steps');
        continue;
      }
      if (k === 'maeve') { test(k, p.at, p.r, '梅芙 · 街灯委托', 'interact-maeve-bakery'); continue; }
      test(k, p.at, p.r, p.text, 'hall-look', { key: k }); }
    for (const q of r.people) if (q.say) {
      // Talking across a counter takes priority directly in front of the merchant.
      // A short step sideways selects the merchandise again. Never override the exit.
      if (q.reach && best?.action !== 'hall-exit' && Math.abs(x-q.at[0]) < 14 && Math.abs(y-q.at[1])*1.5 < q.reach) score = Infinity;
      test(q.key, q.at, q.reach || (q.lift ? 44 : 58), q.label ? `与${q.label}搭话` : '看看猫', 'hall-look', { key: q.key });
    }
    return best;
  };
  const LINES = {
    greven: ['七号。排到你了。', '账上没有你的货，我不先写好话。', '想记名，去看那本簿子。'], maeve: ['先坐，桌上我挪一挪。', '这根轴销断在旧口子上。', '能不能先做一根？就一根。'],
    blades: ['六把剑，一个样。', '有一把的签子是反着放的。'], crest: ['柜子里全是立着的账本。', '最底下一格是空的。'], window: ['河对岸有座绿顶亭子。', '刚才就是从那边绕过来的。'], chair: ['椅腿补过两回。', '坐着应该不晃。']
  };
  const say = (at, lines, h = 116, who = null) => { speech = { x: at[0], y: at[1], over: h, lines, i: 0, t: 1.5 + lines[0].length * 0.13, born: last, who }; };
  function next() { if (!speech) return false; const w = speech.who; if (++speech.i >= speech.lines.length) { speech = null; if (w === 'greven') { met.greven = true; actor.greven?.go('stow'); } } else { speech.t = 1.5 + speech.lines[speech.i].length * 0.13; speech.born = last; if (w === 'greven' && speech.i === 1) actor.greven?.go('press'); if (w === 'maeve' && speech.i === 1) actor.maeve?.go('show'); if (w === 'maeve' && speech.i === 2) actor.maeve?.go('invite'); } return true; }
  function use(engine, q) {
    const s = getWorldState(), r = here(s); if (q.action === 'hall-enter') return enter(engine, q.room || Object.values(ROOMS).find((a) => a.spotKey === q.id)?.roomId); if (!r || cross) return;
    if (q.action === 'hall-exit') { leave(s, r); return; }
    const k = q.key, p = r.points[k]; hero.gait.pose.dir = p?.face === 'side' ? 'side' : p?.face || 'up'; if (p?.object && p.face === 'side') s.location.facing = hero.gait.pose.face = p.object[0] > s.location.x ? 1 : -1;
    if (k === 'register' || k === 'rack') { card = { key: k, t: 0, born: last }; return; }
    const man = r.people.find((a) => a.key === k);
    const lines = art.marketLines?.(r.roomId, k, s);
    if (lines) {
      const speaker = man || (k === 'counter' ? r.people.find(a => a.key === 'baker') : null);
      say(speaker?.at || p.object, lines, speaker ? 114 : 46, man?.key);
      return;
    }
    if (k === 'greven') { say(p.npc, LINES.greven, 118, 'greven'); actor.greven.go('notice'); } else if (k === 'maeve') { met.maeve = true; say(p.npc, LINES.maeve, 116, 'maeve'); if (actor.maeve.state === 'busy') actor.maeve.go('notice'); } else if (man) say(man.at, man.say, (CM[k]?.ay || 108) + 6 + (man.lift || 0), man.key); else say(p.object, LINES[k], 46);
  }
  const tap = () => { if (card) { if (last - card.born > 0.25) card = null; return true; } return next(); };

  // ── 画 ─────────────────────────────────────
  const canvasOf = () => buf;
  function street(cx, cy, vw, vh, t, r, calm) {
    const [wx, wy] = r.exit.landing.street, fade = sideOf(sideOf('front', wx, wy), wx, wy) === 'back' ? 1 : 0; let px = OX; for (const i of front) { if (px < cx + vw && px + i.width > cx) g.drawImage(i, px, OY); px += i.width; } if (fade) g.drawImage(back, BK[0], BK[1]);
    if (open < 1) { if (!fade) for (const q of FOLK) if (Math.abs(q.at[0] - cx - vw / 2) < vw / 2 + 60) { const [x, y] = q.at.map(Math.round); town.shadow(x, y, 20); town.idle(q.key, x, y, q.face < 0, t, q.at[0] % 7); for (const o of occ) if (o.state !== 'back' && x + 45 >= o.x && x - 45 <= o.x + o.w && y < baseAt(o.base, x) && y - CMh(q.key) <= o.y + o.h) g.drawImage(occI, o.sx, o.sy, o.w, o.h, o.x, o.y, o.w, o.h); }
      g.globalCompositeOperation = 'lighter'; for (const G of LIGHTS) if (G[0] + G[2] > cx && G[0] - G[2] < cx + vw && (!G[5] || (G[5] === 'back') === !!fade)) glow(g, G[0], G[1], G[2], G[3], G[4]); g.globalCompositeOperation = 'source-over'; }
  }
  const CMh = (k) => art.folkMeta[k]?.ay || 110;
  const old = Renderer.prototype.renderInterior;
  Renderer.prototype.renderInterior = function (ctx, s, area, moving) {
    renderer = this; const r = ROOMS[area]; if (!r) return old.call(this, ctx, s, area, moving); const { k, vw, vh } = viewScale(this.cv); if (buf.width !== vw || buf.height !== vh) { buf.width = vw; buf.height = vh; } g.imageSmoothingEnabled = false;
    const t = this.engine.time, dt = clamp(t - last, 0, 0.05), calm = !!s.settings.reduceFlash; last = t; const [ox, oy] = r.origin, lx = s.location.x + ox, ly = s.location.y + oy, [W, Hh] = r.size;
    // 镜头：门口按街上的取景，往里走慢慢换成屋里的取景
    const sa = streetAim(lx, ly, vw, vh), ra = [W + 30 < vw ? ox + W / 2 - vw / 2 : clamp(lx - vw / 2 + (r.lead || 0), ox - 24, ox + W + 24 - vw), Hh < vh * 0.8 ? oy + Hh * 0.52 - vh * 0.5 : ly - Math.max(vh * r.view, Math.min(vh - 14, 150))], dep = ease(clamp((r.points.entry.at[1] + 6 - s.location.y) / 60, 0, 1)), w = cross ? 0 : 0.35 + 0.65 * dep, tx = sa[0] + (ra[0] - sa[0]) * w, ty = sa[1] + (ra[1] - sa[1]) * w;
    if (!cam) cam = { x: tx, y: ty };
    if (cross?.kind === 'out' && cross.dir > 0) { cross.cam0 ||= { ...cam }; const u = ease(Math.max(cross.d / Math.max(1, cross.path.len) * 0.999, 0) * 1), q = Math.min(u, 1), z = cross.d >= cross.path.len ? 1 : q; cam.x = cross.cam0.x + (sa[0] - cross.cam0.x) * z; cam.y = cross.cam0.y + (sa[1] - cross.cam0.y) * z; }
    else { if (cross) cross.cam0 = null; const e = 1 - Math.exp(-dt * (calm ? 40 : 4.2)); cam.x += (tx - cam.x) * e; cam.y += (ty - cam.y) * e; }
    let cx = Math.round(cam.x), cy = Math.round(cam.y); if (stage) [cx, cy] = stage.view(area, cx, cy, vw, vh, dt, r.origin); const o1 = ease(open);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#16142a'; g.fillRect(0, 0, vw, vh); g.translate(-cx, -cy); street(cx, cy, vw, vh, t, r, calm);
    if (open > 0) { g.fillStyle = `rgba(20,18,44,${(0.74 * o1).toFixed(3)})`; g.fillRect(cx, cy, vw, vh); g.globalAlpha = o1; g.drawImage(base[area], ox, oy); overlay(r, ox, oy); flames(r, ox, oy, calm ? 0 : t); g.globalAlpha = 1; }
    // 人
    const Q = [], who = s.smith.gender === 1 && PM.ella ? 'ella' : 'ryan', put = (o) => Q.push({ ...o, x: Math.round(o.x), y: Math.round(o.y) });
    if (open > 0.02) for (const q of r.people) { const C = CM[q.key] || CM[q.key + '_' + actor[q.key]?.frame] ? team : art.folkMeta[q.key] ? town : null; if (!C) continue; const a = actor[q.key], name = a ? `${q.key}_${a.frame}` : q.key; if (!C.P[name]) continue; put({ C, x: q.at[0] + ox, y: q.at[1] + oy, r: 20, top: C.P[name].ay, label: q.label, lead: !!a, solid: true, body: q.r, flat: !!q.lift, fn: (x, y) => C.idle(name, x, y - (q.lift || 0), (q.face || 1) < 0, t, (q.at[0] % 7)) }); }
    stage?.cast(area, Q, { g, t, dt, ox, oy, open });
    crowd = Q.filter((q) => q.solid !== false).map((q) => ({ x: q.x - ox, y: q.y - oy, r: q.body || 26 })); put({ x: lx, y: ly, r: 20, top: 108, me: true, fn: (x, y) => stage?.hero(g, who, hero.gait.pose, x, y, t) || cast.draw(who, hero.gait.pose, x, y, t) }); const me = Q[Q.length - 1]; Q.sort((a, b) => a.y - b.y);
    for (const q of Q) { g.globalAlpha = q.me ? 1 : o1; if (!q.flat) cast.shadow(q.x, q.y, q.r); } g.globalAlpha = 1; hero.drawDust(g, dt, '206,196,190');
    lost = false; const mx = me.x - ox, my = me.y - oy, list = art.cutMeta[area], hid = list.some((o) => o.tall && my < baseAt(o.base, mx) && mx + 16 > o.x && mx - 16 < o.x + o.w && my - 100 < o.y + o.h); colFade += ((hid ? 0.38 : 1) - colFade) * (1 - Math.exp(-dt * 9)); lost = hid;
    for (const q of Q) { g.globalAlpha = q.me ? 1 : o1; q.fn(q.x, q.y); const x = q.x - ox, y = q.y - oy; if (!q.flat) for (const o of list) { if (x + 45 < o.x || x - 45 > o.x + o.w || y >= baseAt(o.base, x) || y - q.top > o.y + o.h) continue; g.globalAlpha = o1 * (q.me && o.tall ? colFade : 1); g.drawImage(cut[area], o.sx, o.sy, o.w, o.h, o.x + ox, o.y + oy, o.w, o.h); if (o.key === 'desk' || o.key === 'table') props(r, ox, oy, o1); } } g.globalAlpha = 1;
    // 光
    g.globalCompositeOperation = 'lighter'; const fl = calm ? 0.5 : 0.5 + 0.25 * Math.sin(t * 6.1) + 0.25 * Math.sin(t * 10.3 + 1); for (const G of r.lights) glow(g, G[0] + ox, G[1] + oy, G[2] * (0.96 + 0.06 * fl), G[3], G[4] * o1 * (0.85 + 0.3 * fl)); g.globalCompositeOperation = 'source-over'; if (!calm && open > 0.5) motes(cx, cy, vw, vh, t, r, ox, oy);
    if (!cross) for (const q of Q) if (q.label && (q.lead || Math.hypot(q.x - lx, q.y - ly) < 62) && Math.hypot(q.x - lx, q.y - ly) < 150 && !(speech && Math.hypot(q.x - ox - speech.x, q.y - oy - speech.y) < 8)) q.C.label(q, t);
    if (!cross && !stage?.locked) { const e = r.points.exit.at; if (Math.hypot(lx - ox - e[0], ly - oy - e[1]) < 90) { const ax = Math.round(e[0] + ox + (area === 'royal-hall' ? 4 : 3)), ay = Math.round(e[1] + oy + 24 + (Math.sin(t * 5) > 0 ? 1 : 0)); arrow(g, ax, ay); inkText(g, r.points.exit.text, ax, ay + 22, '#ffe7ae'); } }
    if (speech) bubble(g, { ...speech, x: speech.x + ox, y: speech.y + oy }, t, cx, cy, vw); stage?.over(area, g, cx, cy, vw, vh, t); if (card) closeup(cx, cy, vw, vh);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, vw * k, vh * k); ctx.restore();
  };
  // 烛火、炉口：每朵火各跳各的
  function flames(r, ox, oy, t) {
    const px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    r.flames?.forEach(([a, b], i) => { const x = Math.round(a) + ox, y = Math.round(b) + oy, k = Math.sin(t * (7 + i % 3) + i * 1.9), h = k > 0.3 ? 6 : 5, l = k < -0.6 ? 1 : 0; px('#c2571f', x - 1, y - h + 1, 3, h - 1); px('#ffb43c', x - 1, y - h + 2, 3, h - 2); px('#ffe9a0', x, y - h + 1 + l, 1, h - 1 - l); px('#ffb43c', x + (k > 0 ? 0 : 1) - (k > 0.8 ? 1 : 0), y - h, 1, 1); });
    r.lamps?.forEach(([a, b], i) => { const k = Math.sin(t * (2.3 + i * 0.4) + i * 2.2); if (k > 0.1) px('rgba(255,240,170,.55)', Math.round(a) + ox - 2, Math.round(b) + oy - 3, 4, 5); });
    if (r.fire) { const [a, b] = r.fire; for (let i = -6; i <= 6; i++) { const h = 3 + 5 * (1 - (i / 7) ** 2) * (0.6 + 0.4 * Math.sin(t * 8 + i * 1.7) * Math.sin(t * 5.3 + i)), x = Math.round(a) + ox + i, y = Math.round(b - i * 0.16) + oy; px('#ff8a2a', x, Math.round(y - h), 1, Math.round(h)); px('#ffe08a', x, Math.round(y - h * 0.5), 1, Math.max(1, Math.round(h * 0.5))); } }
  }
  // 桌上会动的小东西：梅芙把它们往边上拢；遮挡重画桌子之后要再画一次
  function props(r, ox, oy, a) { const L = art.propMeta?.[r.roomId]; if (!L || !ready(over)) return; const e = ease(clutter); g.globalAlpha = a; for (const p of L) g.drawImage(over, p.sx, p.sy, p.w, p.h, Math.round(p.x + (p.dx || 0) * e) + ox, Math.round(p.y + (p.dy || 0) * e) + oy, p.w, p.h); if (r.roomId === 'royal-hall') overlay(r, ox, oy, a); }
  function overlay(r, ox, oy, a) { if (!ready(over)) return; if (a == null) props2(r, ox, oy); for (const [k, o] of Object.entries(r.overlays)) { const n = o.states[look[k]], m = n && art.overMeta[n]; if (!m) continue; const part = k === 'register' && pencil > 0 && pencil < 1 ? Math.ceil(m.h * pencil) : m.h; g.drawImage(over, m.sx, m.sy, m.w, part, m.x + ox, m.y + oy, m.w, part); } }
  function props2(r, ox, oy) { if (r.roomId !== 'royal-hall') props(r, ox, oy, g.globalAlpha); }
  function motes(cx, cy, vw, vh, t, r, ox, oy) { for (let i = 0; i < 16; i++) { const u = (i * 0.618) % 1, v = (i * 0.377 + t * 0.012 * (1 + (i % 3))) % 1, x = Math.round(ox + (0.2 + 0.7 * u) * r.size[0] + Math.sin(t * 0.6 + i) * 6), y = Math.round(oy + (0.85 - 0.6 * v) * r.size[1]); if (x < cx || x > cx + vw || Math.sin(t + i * 2) < 0) continue; g.fillStyle = 'rgba(255,232,180,.42)'; g.fillRect(x, y, 1, 1); } }
  function closeup(cx, cy, vw, vh) {
    const st = look[card.key], image = art.cardMeta[card.key]?.[st];
    if (!image) { card = null; return; }
    const u = getWorldState().settings.reduceFlash ? 1 : Math.min(1, (last - card.born) / 0.16);
    const scale = Math.min(1, (vw - 12) / image.w, (vh - 72) / image.h);
    const w = Math.round(scale * image.w), h = Math.round(scale * image.h);
    const mid = Math.round(cx + vw / 2), y = Math.round(cy + (vh - h) / 2 + (1 - u) * 6);
    g.fillStyle = `rgba(16,12,30,${0.74*u})`;
    g.fillRect(cx, cy, vw, vh);
    g.globalAlpha = u;
    g.drawImage(over, image.sx, image.sy, image.w, image.h, Math.round(mid - w/2), y, w, h);
    const note = card.key === 'register'
      ? st === 'pencilled' ? '页边的铅笔字 · ' + getWorldState().smith.name : '这一页还没有你的店名'
      : st === 'delivered' ? '艾琳已领剑 · ' + rackTicket.receiptNo : '等第一把巡防剑';
    inkText(g, note, mid, y - 5, '#ffe7ae');
    inkText(g, '点一下合上', mid, y + h + 18, '#ffe7ae');
    g.globalAlpha = 1;
  }

  const api = {
    use, tap, enter, get cross() { return cross; }, ROOMS, look, buffer: canvasOf,
    get speaker() {
      if (speech) return speech.who;
      const m = actor.maeve;
      if (m && ((m.state === 'notice' && m.frame === 'greet') || m.state === 'clear' || m.state === 'invite')) return 'maeve';
    },
    greet(id) {
      if (id === 'maeve') { met.maeve = true; actor.maeve?.go('show'); }
      if (id === 'greven') actor.greven?.go('notice');
    },
    sync(displays, animate = false) {
      const register = displays.rooms['royal-hall'].points.register;
      const rack = displays.rooms['lamp-backroom'].points.rack;
      if (animate && look.register !== register.state && register.state === 'pencilled') {
        pencil = 0.01;
        actor.greven?.go('pencil');
      }
      look.register = register.state;
      look.rack = rack.state;
      rackTicket = rack;
    },
    foot: (s) => { const r = here(s); return r && cam ? [s.location.x + r.origin[0] - Math.round(cam.x), s.location.y + r.origin[1] - Math.round(cam.y)] : null; },
    state: () => ({ open, cross: cross && { kind: cross.kind, d: cross.d, len: cross.path.len, dir: cross.dir }, cam: cam && { ...cam }, speech: speech?.lines[speech.i] || null, card: card?.key || null, acts: Object.fromEntries(Object.entries(actor).map(([k, a]) => [k, a.state + '/' + a.frame])), pose: { ...hero.gait.pose }, met: { ...met }, clutter, visits, hid: lost })
  };
  return api;
}
// 说话框：和街上同一种
function bubble(g, sp, t, cx, cy, vw) {
  const text = sp.lines[sp.i], n = 15, rows = []; for (let i = 0; i < text.length;) { let e = Math.min(text.length, i + n); if (e < text.length && '，。？！、'.includes(text[e])) e++; rows.push(text.slice(i, e)); i = e; }
  g.font = '12px PX'; const w = Math.ceil(Math.max(...rows.map((r) => g.measureText(r).width))) + 18, h = rows.length * 16 + 12; let x = Math.round(sp.x - w / 2), y = Math.round(sp.y - sp.over - h - 8);
  x = clamp(x, cx + 6, cx + vw - w - 6); y = Math.max(cy + 52, y); const r = (c, a, b, u, v) => { g.fillStyle = c; g.fillRect(a, b, u, v); };
  r('#2a1620', x + 2, y, w - 4, h); r('#2a1620', x, y + 2, w, h - 4); r('#fff0c8', x + 2, y + 2, w - 4, h - 4); r('#e2c48c', x + 2, y + h - 4, w - 4, 2); const m = Math.round(clamp(sp.x, x + 8, x + w - 12)); r('#2a1620', m - 3, y + h, 8, 2); r('#2a1620', m - 1, y + h + 2, 4, 2); r('#fff0c8', m - 1, y + h - 2, 4, 3);
  rows.forEach((q, i) => plain(g, q, x + 9, y + 17 + i * 16));
}
const inks = new Map();
function plain(g, text, x, y) {
  let c = inks.get(text); if (!c) { if (!document.fonts.check('12px PX', text)) { document.fonts.load('12px PX', text); return; } c = document.createElement('canvas'); let q = c.getContext('2d'); q.font = '12px PX'; c.width = Math.ceil(q.measureText(text).width) + 2; c.height = 16; q = c.getContext('2d', { willReadFrequently: true }); q.font = '12px PX'; q.fillStyle = '#3a1c1e'; q.fillText(text, 0, 12); const d = q.getImageData(0, 0, c.width, 16); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0; q.putImageData(d, 0, 0); inks.set(text, c); if (inks.size > 60) inks.delete(inks.keys().next().value); }
  g.drawImage(c, x, y - 12);
}
