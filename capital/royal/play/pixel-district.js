import { doorway, indoors } from '../../halls/play/shop-frame.js';
import { createPatrolActor } from '../../patrol/eileen.js';
// 王都街区：铁匠街 → 金狮公会广场 → 侧拱 → 河岸 → 面包房后巷，一整片地连着走。
// 只替换画面、街面走动和这一带的互动点；铺内、订单、对话、存档仍是游戏原来的。
//   installPixelDistrict({ WorldRenderer, WorldEngine }, { front, back, occ, scene, people, meta, folk, folkMeta }, { onEdge })
import { createCast, createHero, sidestep } from '../../pixel/pixel-actors.js';
import { createGait } from '../../pixel/motion.js';
import { inkText } from '../../pixel/pixel-text.js';
import { baseAt } from '../../pixel/shop-scene.js';
import { arrow, glow, viewScale } from '../../pixel/pixel-shop.js';
import { DOOR, EDGE, FOLK, LIGHTS, P as at, SMOKE, SPOTS, WATER, camLimit, lookAt, onFloor, sideOf, slide, zone } from '../../market/play/scene.js';
const load = (src) => { if (src instanceof HTMLCanvasElement) return src; const i = new Image(); i.src = src; return i; }, ready = (i) => i instanceof HTMLCanvasElement || i.complete && i.naturalWidth > 0;
import { northGate, placeStreet, patrolPoint, square, canPassOnStreet, guardSpace } from '../../space.js';
import { verifyOrderDelivery } from '../../../docs/collab/gemini/world/src/city-life-facts.js';
const LEA_ROAD = [[168, 360], [250, 392], [350, 384], [410, 344], [434, 300], [440, 262], [441, 244]];
function leaAt(x, y) { // 引擎里莉雅先往右上走 205×80，再笔直向北 300；画面里贴着弯街走
  const u = y >= 3350 ? Math.max(0, Math.min(1, (x - 895) / 205)) * 0.4 : 0.4 + Math.min(1, (3350 - y) / 300) * 0.6, n = LEA_ROAD.length - 1, i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i, [a, b] = [LEA_ROAD[i], LEA_ROAD[i + 1]];
  return u >= 1 ? null : [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
// 同伴踩着掌柜走过的路跟在后面，所以过拱门、绕喷泉都不会穿墙
function createFollower(stride, gap) {
  const gait = createGait(stride); let x, y, on = false;
  return {
    gait, get x() { return x; }, get y() { return y; }, get on() { return on; }, off() { on = false; },
    start(px, py) { x = px; y = py; on = true; },
    step(dt, trail) {
      gait.tick(dt); let left = gap, i = trail.length - 1; while (i > 0 && left > 0) { left -= Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]); i--; }
      const [tx, ty] = trail[i] || [x, y], dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy / 0.86), s = Math.min(d, Math.min(d > 60 ? 230 : 172, Math.max(16, d * 14)) * dt);   // 离得近就慢慢跟，不走一帧停一帧，脚才不会卡住
      if (d < 0.5 || left > 0) { gait.rest(dt); return; } x += dx / d * s; y += dy / d * s; gait.move(dx / d * s, dy / 0.86 / d * s);
    }
  };
}

// Small steps prevent skipping thin posts on slow frames. If walking around
// one actor would move into another, keep the last valid pair of feet.
export function walkStreet(side, x, y, dx, dy, solid) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy * 2) / 4));
  const ok = (a, b) => onFloor(side, a, b);
  for (let i = 0; i < n; i++) {
    const [a, b] = sidestep(x, y, ...slide(side, x, y, dx / n, dy / n), solid, ok);
    if (solid.some(p => Math.hypot(a - p.x, 2 * (b - p.y)) + 1e-6 <
        Math.min(p.r, Math.hypot(x - p.x, 2 * (y - p.y))))) break;
    x = a; y = b;
  }
  return [x, y];
}

export function installPixelDistrict({ WorldRenderer: Renderer, WorldEngine: Engine, stage }, art, { onEdge, cityOnly = false } = {}) {
  const front = art.front.map(load), back = load(art.back), occI = load(art.occ), folkI = load(art.folk), sheet = load(art.people), { origin: [OX, OY], occ, back: BK } = art.scene;
  const hero = createHero(168); stage?.adopt('capital', hero); const buf = document.createElement('canvas'), g = buf.getContext('2d'), cast = createCast(g, sheet, art.meta), town = createCast(g, folkI, art.folkMeta), PM = art.meta;
  let side = 'front', fade = 0, cam = null, look = 0.62, last = 0, edge = 0, parked = false, crowd = [], speech = null; const trail = [], bran = createFollower(62, 54), lea = createFollower(58, 96), leaWalk = { gait: createGait(58), x: 0, y: 0, on: false }, smoke = [], spray = [], leaves = Array.from({ length: 10 }, (_, i) => ({ u: (i * 0.618) % 1, v: (i * 0.37) % 1, s: 0.6 + ((i * 0.73) % 1) * 0.6 }));
  const reset = (x, y) => { side = onFloor('front', x, y) || !onFloor('back', x, y) ? 'front' : 'back'; fade = side === 'back' ? 1 : 0; cam = null; trail.length = 0; trail.push([x, y]); bran.off(); lea.off(); speech = null; };

  // The simulation calls this after the player moves, before advancing the patrol.
  let streetPlayer;
  Engine.prototype.canPatrolMove = (from, to) =>
    !streetPlayer || side !== 'front' || canPassOnStreet(from, to, streetPlayer, crowd);
  const stepOld = Engine.prototype.stepInterior;
  Engine.prototype.stepInterior = function (dt, v, s, area, gesture) {
    if (area !== 'capital') return stepOld.call(this, dt, v, s, area, gesture);
    let { x, y } = s.location;
    if (!trail.length) {
      reset(x, y);
      if (s.location.streetSide === 'back' && onFloor('back', x, y)) { side = 'back'; fade = 1; }
    }
    [x, y] = onFloor(side, x, y) ? [x, y] : slide(side, x, y, 0, 0);
    streetPlayer = s.location;
    const solid = side === 'front' && !stage?.hidePatrol?.() ? [...crowd, { ...patrolPoint(this), r: guardSpace }] : crowd;
    [x, y] = hero.step(dt, v, x, y, (a, b, c, d) => walkStreet(side, a, b, c, d, solid));
    const next = sideOf(side, x, y); if (next !== side && onFloor(next, x, y)) side = next;
    if (Math.abs(v.x) > 0.08 * Math.hypot(v.x, v.y)) s.location.facing = v.x >= 0 ? 1 : -1;
    placeStreet(s, x, y, side);
    const e = trail[trail.length - 1]; if (Math.hypot(e[0] - x, e[1] - y) > 4) { trail.push([x, y]); if (trail.length > 90) trail.shift(); }
    if (s.bran.following) { if (!bran.on) bran.start(...(s.bran.state === 'atSquare' ? [233, 361] : [x - 40, y])); bran.step(dt, trail); } else bran.off();
    if (s.lea.followingPlayer) { if (!lea.on) lea.start(...(leaAt(s.lea.x, s.lea.y) || [x + 40, y])); lea.step(dt, trail); } else lea.off();
    if (speech && (speech.t -= dt) <= 0) nextLine(); if (speech && Math.hypot(speech.x - x, speech.y - y) > 120) speech = null;
    if (this.doorCooldown <= 0 && v.y < -0.3 && Math.abs(x - DOOR[0]) < 26 && y < DOOR[1] + 5) { this.doorCooldown = 0.6; hero.stopNow(); this.enterArea('shop'); return; }
    if (side === 'front' && x > 385 && x < 490 && y < 295 && v.y < -0.35 && this.doorCooldown <= 0) {
      if (typeof cityOnly === 'function' ? cityOnly() : cityOnly) {
        this.doorCooldown = 2;
        onEdge?.('先把城里的事办完吧');
        return;
      }
      this.enterArea('overworld', ...northGate.outside, gesture);
      onEdge('北门外 · 沿路向北，左转去西桥');
      return;
    }
    edge -= dt; if (edge <= 0) for (const q of EDGE) if (q.over(side, x, y) && v.x * q.dir[0] + v.y * q.dir[1] > 0.4) { edge = 4; onEdge?.(q.text); break; }
  };
  const enter = Engine.prototype.enterArea;
  Engine.prototype.enterArea = function (to, ...a) {
    hero.stopNow(); hero.gait.pose.dir = 'down'; trail.length = 0;
    streetPlayer = null; cam = null; side = 'front'; fade = 0; speech = null; crowd = []; bran.off(); lea.off();
    if (to === 'overworld' && a[0] === 1100 && a[1] === 3350) return enter.call(this, 'capital', ...square, a[2]);
    return enter.call(this, to, ...a);
  };
  Engine.prototype.onSceneEntered = function (s, from) {
    const loc = s.location;
    if (loc.area === 'capital') {
      const side = onFloor('front', loc.x, loc.y) ? 'front' : 'back';
      placeStreet(s, loc.x, loc.y, side);
    }
    if (from !== 'capital' || loc.area !== 'overworld') return;
    // Move each active companion through the same door in this very save.
    if (s.bran.following) Object.assign(s.bran, { x: loc.x - 32, y: loc.y + 16 });
    if (s.lea.followingPlayer) Object.assign(s.lea, { x: loc.x + 32, y: loc.y + 16 });
  };
  const field = Engine.prototype.stepOverworld;
  Engine.prototype.stepOverworld = function (dt, v, s, gesture) {
    field.call(this, dt, v, s, gesture);
    if (this.area !== 'overworld') return;
    const { x, y } = this.playerPos;
    if (y > 3150 || (y >= 3058 && this.doorCooldown <= 0)) {
      this.enterArea('capital', ...(y > 3150 ? square : northGate.inside), gesture);
      onEdge('晨曦王都 · 向左回铺，向右去金狮广场');
    }
  };
  const title = Engine.prototype.getZoneTitle;
  Engine.prototype.getZoneTitle = function () {
    if (this.area !== 'capital') return title.call(this);
    const { x, y } = this.playerPos;
    return zone(side, x, y);
  };

  const findOld = Engine.prototype.findNearestInteractable;
  Engine.prototype.findNearestInteractable = function (s) {
    if (s.location.area !== 'capital') return findOld.call(this, s); if (speech) return null;
    const { x, y } = s.location; let best = null, score = 1e9;
    const test = (id, a, r, label, action, extra) => { const d = Math.hypot(a[0] - x, (a[1] - y) * 1.5); if (d < r && d < score) { score = d; best = { id, x: a[0], y: a[1], radius: r, label, action, ...extra }; } };
    for (const q of SPOTS) if (!q.side || q.side === side) test(q.id, q.at, q.r, q.text, q.action || 'say', q.say && { say: q.say, over: q.over });
    for (const q of FOLK) if (!q.side || q.side === side) test(q.id, q.at, 52, q.text || `与${q.label}搭话`, q.action || 'say', q.say && { say: q.say, over: 126, speaker: q.key?.split('_')[0] });
    if (s.bran.following && bran.on) test('npc-bran-world', [bran.x, bran.y], 40, '布兰（同行中 · 交谈/暂离）', 'talk-bran'); else if (s.bran.state === 'atSquare' && side === 'front') test('npc-bran-world', [233, 361], 56, '与布兰交谈（邀同行/给剑）', 'talk-bran');
    if (s.lea.state === 'walkingToBridge') { const p = lea.on ? [lea.x, lea.y] : leaAt(s.lea.x, s.lea.y); if (p) test('npc-lea-world', p, 44, s.lea.followingPlayer ? '莉雅（同行中 · 交谈/离队）' : '与莉雅交谈（西桥护运）', 'talk-lea-world'); }
    if (side === 'front') {
      const guard = patrolPoint(this);
      test('npc-eileen-patrol', [guard.x, guard.y], 58, '和巡防队的艾琳说话', 'talk-eileen');
    }
    if (best?.id === 'nora') {
      const c = s.chapter1;
      if (c?.grevenAsked && c.slipDropped && !c.noraDrawnMap && !c.noraDeclined) {
        best.action = 'interact-royal-gutter-nora';
        best.label = '诺拉正替你捡起退单';
      }
    }
    return best;
  };
  const nextLine = () => { if (++speech.i >= speech.lines.length) speech = null; else speech.t = 1.4 + speech.lines[speech.i].length * 0.12; };
  const api = { hero, get speaker() { return speech?.who; }, say(q) { const { x, y } = q; speech = { x, y, who: q.speaker, over: q.over || 110, lines: q.say, i: 0, t: 1.4 + q.say[0].length * 0.12, born: last }; }, tap() { if (!speech) return false; nextLine(); return true; }, state: () => ({ side, fade, cam: cam && { ...cam }, speech: speech?.lines[speech.i] || null }) };

  const patrol = createPatrolActor();
  // Advance the walk cycle by distance on the projected street, even on slow frames.
  const roomRender = Renderer.prototype.renderInterior;
  Renderer.prototype.renderInterior = function (ctx, s, area, moving) {
    if (area !== 'capital') return roomRender.call(this, ctx, s, area, moving);
    const { k, vw, vh } = viewScale(this.cv); if (buf.width !== vw || buf.height !== vh) { buf.width = vw; buf.height = vh; } g.imageSmoothingEnabled = false;
    if (![...front, back, occI, folkI, sheet].every(ready)) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#1d1a2a'; ctx.fillRect(0, 0, this.cv.width, this.cv.height); ctx.restore(); return; }
    const t = this.engine.time, dt = Math.min(0.05, Math.max(0, t - last)); last = t; const calm = !!s.settings.reduceFlash, { x: lx, y: ly } = s.location;
    const want = lookAt(side, lx), aim = (u) => camLimit(side, lx, ly - Math.max(vh * u, Math.min(vh - 14, 150)), vw, vh);
    if (!cam) { look = want; const [x, y] = aim(look); cam = { x, y }; } look += (want - look) * (1 - Math.exp(-dt * 2.2)); const [tx, ty] = aim(look), e = 1 - Math.exp(-dt * 6.5); cam.x += (tx - cam.x) * e; cam.y += (ty - cam.y) * e;
    let cx = Math.round(cam.x), cy = Math.round(cam.y); if (stage) [cx, cy] = stage.view('capital', cx, cy, vw, vh, dt); fade = side === 'back' ? Math.min(1, fade + dt / 0.22) : Math.max(0, fade - dt / 0.22);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.translate(-cx, -cy); let px = OX; for (const i of front) { if (px < cx + vw && px + i.width > cx) g.drawImage(i, px, OY); px += i.width; }
    if (fade > 0) { g.globalAlpha = fade; g.drawImage(back, BK[0], BK[1]); g.globalAlpha = 1; }
    ripples(g, calm ? 0 : t, cx, cy, vw, vh, fade);

    // 人
    const Q = [], put = (C, name, label, x, y, r, draw, solid = true) => Q.push({ C, x: Math.round(x), y: Math.round(y), r, fn: draw, top: C.P[name].ay, label, solid });
    if (fade < 0.6) for (const q of FOLK) if (Math.abs(q.at[0] - cx - vw / 2) < vw / 2 + 60) put(town, q.key, q.label, ...q.at, 20, (x, y) => town.idle(q.key, x, y, q.face < 0, t, q.at[0] % 7));
    const lead = s.lea.state === 'walkingToBridge' && (lea.on ? [lea.x, lea.y] : leaAt(s.lea.x, s.lea.y));
    if (lead) { let G = lea.gait; if (!lea.on) { G = leaWalk.gait; G.tick(dt); const dx = lead[0] - leaWalk.x, dy = lead[1] - leaWalk.y; if (leaWalk.on && Math.hypot(dx, dy) > 0.1) { G.move(dx, dy / 0.86); leaWalk.hold = 0.08; } else if ((leaWalk.hold = (leaWalk.hold || 0) - dt) <= 0) G.rest(dt); Object.assign(leaWalk, { x: lead[0], y: lead[1], on: true }); } put(cast, 'lea', '莉雅', ...lead, 19, (x, y) => cast.draw('lea', G.pose, x, y, t, 1.3), !lea.on); } else leaWalk.on = false;
    if (s.bran.following && bran.on) put(cast, 'bran', '布兰', bran.x, bran.y, 26, (x, y) => cast.draw('bran', bran.gait.pose, x, y, t, 4.1), false); else if (s.bran.state === 'atSquare' && fade < 0.6) put(cast, 'bran', '布兰', 233, 361, 26, (x, y) => cast.idle('bran', x, y, false, t, 4.1));
    if (fade < 0.6) {
      const guard = patrolPoint(this.engine);
      const fact = verifyOrderDelivery(s, 'order-small-guild-01');
      const weapon = fact.verified ? s.items[fact.itemId] : null;
      if (weapon) this.lastRenderedWeapons.push({ actor: 'eileen', itemId: weapon.itemId, patternId: weapon.patternId, customName: weapon.customName });
      patrol.step(guard, dt, weapon);
      Q.push({ C: town, label: '艾琳', x: guard.x, y: guard.y, top: 112, r: 20, solid: false,
        fn: (x,y) => patrol.draw(g,x,y,t,calm,weapon)
      });
    }
    stage?.cast('capital', Q, { g, t, dt, side, fade });
    crowd = side === 'front' || stage ? Q.filter((q) => q.solid).map((q) => ({ x: q.x, y: q.y, r: 27 })) : [];
    const who = s.smith.gender === 1 && PM.ella ? 'ella' : 'ryan';
    const crossing = this.engine.shopPass;
    if (crossing?.angle > 0) doorway(g,crossing.angle);
    put(cast, who, '', crossing?.x ?? lx, crossing?.y ?? ly, 20, (x,y) => {
      if (crossing?.behind) { g.save(); indoors(g); g.clip(); }
      if (!stage?.hero(g,who,hero.gait.pose,x,y,t)) cast.draw(who,hero.gait.pose,x,y,t);
      if (crossing?.behind) g.restore();
    }, false);
    const me = Q[Q.length - 1]; Q.sort((a, b) => a.y - b.y); for (const q of Q) if (q !== me || !crossing?.behind) cast.shadow(q.x, q.y, q.r); hero.drawDust(g, dt, '196,190,196');
    let lost = false;
    for (const q of Q) { q.fn(q.x, q.y); for (const o of occ) {
      if (q.x + 45 < o.x || q.x - 45 > o.x + o.w || q.y >= baseAt(o.base, q.x) || q.y - q.top > o.y + o.h) continue;
      const a = o.state === 'both' ? 1 : o.state === 'back' ? fade : 1 - fade; if (a <= 0) continue; g.globalAlpha = a; g.drawImage(occI, o.sx, o.sy, o.w, o.h, o.x, o.y, o.w, o.h); g.globalAlpha = 1; if (q === me && o.key === 'house-west') lost = true;
    } }
    if (lost) { g.globalAlpha = 0.34; me.fn(me.x, me.y); g.globalAlpha = 1; }   // 掌柜走到房子背后，透出一点人影，不会找不到自己

    // 光、烟、水花、落叶
    g.globalCompositeOperation = 'lighter'; const fl = calm ? 0.5 : 0.5 + 0.25 * Math.sin(t * 7.3) + 0.25 * Math.sin(t * 11.9 + 1);
    for (const G of LIGHTS) { if (G[0] + G[2] < cx || G[0] - G[2] > cx + vw) continue; const a = G[5] === 'back' ? fade : G[5] === 'front' ? 1 - fade : 1; if (a > 0) glow(g, G[0], G[1], G[2] * (0.95 + 0.07 * fl), G[3], G[4] * a * (0.8 + 0.4 * fl)); } g.globalCompositeOperation = 'source-over';
    if (!calm) {
      for (const c of SMOKE) if (Math.random() < dt * 2.2) smoke.push({ x: c[0] + Math.random() * 5, y: c[1], r: 3, l: 1, s: Math.random() });
      for (let i = smoke.length - 1; i >= 0; i--) { const p = smoke[i]; p.y -= dt * 13; p.x += dt * (5 + 5 * Math.sin(t + p.s * 9)); p.r += dt * 2.4; p.l -= dt * 0.24; if (p.l <= 0) { smoke.splice(i, 1); continue; } if (p.x < cx - 20 || p.x > cx + vw + 20) continue; g.fillStyle = `rgba(206,206,220,${(p.l * 0.26).toFixed(2)})`; const r = Math.round(p.r); for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); g.fillRect(Math.round(p.x) - w, Math.round(p.y) + j, w * 2, 1); } }
      const [fx, fy] = WATER.pool; if (fade < 1 && Math.abs(fx - cx - vw / 2) < vw / 2 + 60) for (let n = 0; n < 2; n++) if (Math.random() < dt * 16) spray.push({ x: fx + (n ? 13 : -13), y: fy - 44, vx: (n ? 1 : -1) * (8 + Math.random() * 9), vy: -6 - Math.random() * 10 });
      for (let i = spray.length - 1; i >= 0; i--) { const p = spray[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; if (p.y > fy + 4) { spray.splice(i, 1); continue; } g.fillStyle = i % 3 ? '#a9dcf5' : '#e8fbff'; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 2); }
      for (const f of leaves) { const q = (f.v + t * 0.045 * f.s) % 1, x = cx + Math.round((((f.u + q * 0.35 - cx / 900) % 1 + 1) % 1) * vw + Math.sin(t * 1.4 + f.u * 20) * 9), y = cy + Math.round(q * vh), a = Math.sin(t * 5 * f.s + f.u * 9); g.fillStyle = f.s > 0.9 ? '#d98a3a' : '#a9b04a'; g.fillRect(x, y, a > 0 ? 3 : 2, a > 0 ? 1 : 2); }
    }
    for (const q of Q) if (Math.hypot(q.x - lx, q.y - ly) < 170 && !(speech && Math.hypot(q.x - speech.x, q.y - speech.y) < 4)) q.C.label(q, t);
    if (!stage?.locked && !crossing && this.engine.nearby?.action !== 'enter-shop' && Math.hypot(lx - DOOR[0], ly - DOOR[1]) < 70) arrow(g, 146, 211);
    if (!stage?.locked && Math.hypot(lx - 430, ly - 302) < 216) {
      arrow(g, 430, 289); inkText(g, '北门 · 原野', 430, 267, '#ffe7ae');
    }
    if (speech) bubble(g, speech, t, cx, cy, vw); stage?.over('capital', g, cx, cy, vw, vh, t);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, vw * k, vh * k); ctx.restore();
  };
  return api;
}
// 说话框：跟着人，一行最多 15 字，逐字出现
function bubble(g, sp, t, cx, cy, vw) {
  const text = sp.lines[sp.i], n = 15, rows = []; for (let i = 0; i < text.length;) { let e = Math.min(text.length, i + n); if (e < text.length && '，。？！、'.includes(text[e])) e++; rows.push(text.slice(i, e)); i = e; }
  g.font = '12px PX'; const w = Math.ceil(Math.max(...rows.map((r) => g.measureText(r).width))) + 18, h = rows.length * 16 + 12; let x = Math.round(sp.x - w / 2), y = Math.round(sp.y - sp.over - h - 8);
  x = Math.max(cx + 6, Math.min(cx + vw - w - 6, x)); y = Math.max(cy + 52, y); const r = (c, a, b, u, v) => { g.fillStyle = c; g.fillRect(a, b, u, v); };
  r('#2a1620', x + 2, y, w - 4, h); r('#2a1620', x, y + 2, w, h - 4); r('#fff0c8', x + 2, y + 2, w - 4, h - 4); r('#e2c48c', x + 2, y + h - 4, w - 4, 2); const m = Math.round(Math.max(x + 8, Math.min(x + w - 12, sp.x))); r('#2a1620', m - 3, y + h, 8, 2); r('#2a1620', m - 1, y + h + 2, 4, 2); r('#fff0c8', m - 1, y + h - 2, 4, 3);
  g.fillStyle = '#3a1c1e'; g.textBaseline = 'alphabetic'; rows.forEach((q, i) => plain(g, q, x + 9, y + 17 + i * 16));
}
const inks = new Map(); // 去掉抗锯齿的深色字
function plain(g, text, x, y) {
  let c = inks.get(text); if (!c) { if (!document.fonts.check('12px PX', text)) { document.fonts.load('12px PX', text); return; } c = document.createElement('canvas'); let q = c.getContext('2d'); q.font = '12px PX'; c.width = Math.ceil(q.measureText(text).width) + 2; c.height = 16; q = c.getContext('2d', { willReadFrequently: true }); q.font = '12px PX'; q.fillStyle = '#3a1c1e'; q.fillText(text, 0, 12); const d = q.getImageData(0, 0, c.width, 16); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0; q.putImageData(d, 0, 0); inks.set(text, c); if (inks.size > 80) inks.delete(inks.keys().next().value); }
  g.drawImage(c, x, y - 12);
}
// 水：河面、喷泉、水沟里一明一灭的碎光
const seeds = Array.from({ length: 150 }, (_, i) => [(i * 0.618034) % 1, (i * 0.754878) % 1, i * 2.1]);
function ripples(g, t, cx, cy, vw, vh, fade) {
  const spark = (x, y, w, a) => { if (x < cx - 8 || x > cx + vw || y < cy || y > cy + vh) return; g.fillStyle = a > 0.8 ? 'rgba(228,248,255,.9)' : 'rgba(150,208,240,.6)'; g.fillRect(Math.round(x), Math.round(y), w, 1); };
  for (const z of WATER.street) for (let i = 0; i < 26; i++) { const [u, v, p] = seeds[i], a = Math.sin(t * (1 + u) + p); if (a > 0.35) spark(z[0] + (z[2] - z[0]) * u + Math.sin(t * 0.5 + i) * 2, z[1] + (z[3] - z[1]) * v, a > 0.7 ? 4 : 2, a); }
  { const [x, y, a, b] = WATER.pool; if (fade < 1) for (let i = 0; i < 16; i++) { const [u, v, p] = seeds[i], q = Math.sin(t * (1.6 + u) + p), r = Math.sqrt(v); if (q > 0.3) spark(x + Math.cos(u * 6.283) * a * r * 0.85, y + Math.sin(u * 6.283) * b * r * 0.8, 3, q); } }
  const G = WATER.gutter; for (const [i, j] of [[0, 1], [2, 3], [3, 4]]) { if (j === 4 && fade < 1) { /* 拱内那段也亮 */ } const [ax, ay] = G[i], [bx, by] = G[j], n = Math.round(Math.hypot(bx - ax, by - ay) / 14); for (let k = 0; k < n; k++) { const u = (seeds[k][0] + t * 0.05) % 1, a = Math.sin(t * 2.4 + seeds[k][2]); if (a > 0.45) spark(ax + (bx - ax) * u, ay + (by - ay) * u + (seeds[k][1] - 0.5) * 3, 3, a); } }
}
export { at, bubble };
