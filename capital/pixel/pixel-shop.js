// 精细像素铁匠铺。替换 WorldRenderer.renderInterior('shop') 和铺内走动；互动、订单、存档仍是游戏原来的。
//   installPixelShop({ WorldRenderer, WorldEngine, INTERIORS, mutateWorld }, { shop, people, meta })
// 画面先画在低分辨率画布上，再按整数倍放大，所以每个像素都一样大。
import { createCast, createHero, createWalker, sidestep } from './pixel-actors.js';
import { shopView, shopCamera } from './shop-camera.js';
import { FINN, createFinn } from './pixel-finn.js';
import { BEAM, FIRE, INTERACT, LIGHTS, POINTS, PROPS, ROOM, SPOT, baseAt, slide, walkable } from './shop-scene.js';
const load = (src) => { const i = new Image(); i.src = src; return i; };

export function installPixelShop({ WorldRenderer: Renderer, WorldEngine: Engine, INTERIORS, mutateWorld, stage }, art) {
  const bg = load(art.shop), sheet = load(art.people), P = art.meta, room = INTERIORS.shop;
  Object.assign(room, { width: ROOM.width, height: ROOM.height, entrySpawn: ROOM.entrySpawn, obstacles: [] }); Object.assign(room.exitPoint, { x: SPOT.door[0], y: SPOT.door[1] + 8, radius: 34 });
  for (const it of room.interactables) if (INTERACT[it.id]) [it.x, it.y, it.radius] = INTERACT[it.id];
  Object.assign(room.exitPoint, { targetArea: 'capital', targetX: 160, targetY: 356 });
  const finnAt = room.interactables.find((i) => i.id === 'shop-apprentice');
  mutateWorld((s) => { if (s.location.area === 'shop' && !walkable(s.location.x, s.location.y)) { s.location.x = ROOM.entrySpawn.x; s.location.y = ROOM.entrySpawn.y; } }, false);
  const hero = createHero(150); let folk = []; stage?.adopt('shop', hero);
  const go = (x, y, dx, dy) => sidestep(x, y, ...slide(x, y, dx, dy), folk, walkable);
  const stepOld = Engine.prototype.stepInterior;
  Engine.prototype.stepInterior = function (dt, v, s, area) {
    if (area !== 'shop') return stepOld.call(this, dt, v, s, area);
    [s.location.x, s.location.y] = hero.step(dt, v, s.location.x, s.location.y, go);
    if (Math.abs(v.x) > 0.08 * Math.hypot(v.x, v.y)) s.location.facing = v.x >= 0 ? 1 : -1;
    const ep = room.exitPoint; if (this.doorCooldown <= 0 && v.y > 0.3 && Math.hypot(s.location.x - ep.x, s.location.y - ep.y) < ep.radius) { this.doorCooldown = 0.6; hero.stopNow(); this.enterArea(ep.targetArea, ep.targetX, ep.targetY); }
  };
  let props = null;
  const buf = document.createElement('canvas'), g = buf.getContext('2d'), cast = createCast(g, sheet, P);
  const fire = makeFire(FIRE), motes = Array.from({ length: 26 }, (_, i) => ({ u: (i * 0.618) % 1, v: (i * 0.377) % 1, s: 0.3 + ((i * 0.73) % 1) }));
  const sparks = []; let bran = null, lea, finn = null, last = 0;
  const old = Renderer.prototype.renderInterior;
  // 沿用引擎的 DPR 上限，避免在高密度屏上重复分配全屏画布。

  Renderer.prototype.renderInterior = function (ctx, s, area, moving) {
    if (area !== 'shop' || !bg.complete || !sheet.complete) return old.call(this, ctx, s, area, moving);
    const t = this.engine.time, dt = Math.min(0.05, Math.max(0, t - last)); last = t;
    const { k, vw, vh } = shopView(this.cv, viewScale(this.cv).k), calm = !!s.settings.reduceFlash;
    if (buf.width !== vw || buf.height !== vh) { buf.width = vw; buf.height = vh; }
    g.imageSmoothingEnabled = false;

    const lx = s.location.x, ly = s.location.y;

    let {x: cx, y: cy} = shopCamera(lx, ly, vw, vh); if (stage) [cx, cy] = stage.view('shop', cx, cy, vw, vh, dt);

    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1a1018'; g.fillRect(0, 0, vw, vh); g.translate(-cx, -cy); g.drawImage(bg, 0, 0);
    fire.step(calm ? 0 : dt); fire.draw(g);

    // 前后遮挡：先排角色，再把挡在每个角色前面的家具补画上去
    props ||= cutProps(bg, PROPS); const Q = [];
    const actor = (name, label, wx, wy, flip, seed, o = {}) => P[name] && Q.push({ x: Math.round(wx), y: Math.round(wy), r: o.r || 20, after: o.after, fn: o.draw || ((x, y) => cast.idle(name, x, y, flip, t, seed)), top: P[name].ay, label, mark: o.mark });
    if (s.lea.state === 'atShopCounter' || s.lea.state === 'atShopRepair') { lea = null; actor('lea', '莉雅', ...SPOT.lea, true, 1.3, { mark: !s.forge.activeOrderSlip && !s.lea.deliveredItemId }); }
    else {  // 接过剑，自己走出门去西桥
      if (s.lea.state === 'walkingToBridge' && lea === null) { lea = createWalker(...SPOT.lea, 96, 58); // Keep the customer's exit on the free side of the smith's feet.
        const path = lx < 283 ? [[311, 440], [305, 479], [273, 505]] : [[244, 400], [224, 447], [210, 495]];
        lea.go([...path, SPOT.door]); }
      if (lea?.busy) { if (!stage?.paused) lea.step(dt); actor('lea', '莉雅', lea.x, lea.y, false, 0, { r: 19, draw: (x, y) => cast.draw('lea', lea.gait.pose, x, y, t, 1.3) }); }
    }
    // 布兰离店：引擎一秒多就把他记到街上，画面里让他真的走到门口再消失
    if (s.bran.state === 'inShop') { bran = null; actor('bran', '布兰', ...SPOT.bran, false, 4.1, { r: 27 }); }
    else {
      if (s.bran.state === 'walking' && !bran) { bran = createWalker(...SPOT.bran, 92, 62); bran.go([[282, 316], [276, 372], [238, 440], SPOT.door]); }
      if (bran?.busy) { bran.step(dt); actor('bran', '布兰', bran.x, bran.y, false, 0, { r: 25, draw: (x, y) => cast.draw('bran', bran.gait.pose, x, y, t, 4.1) }); }
    }
    // 芬恩：没活就闲着，派了代班才上台打铁
    const job = !!s.apprentice?.activeOrder; finn ||= createFinn(job);
    if (finn.step(dt, job, calm)) for (let i = 0; i < 9; i++) sparks.push({ x: FINN.iron[0], y: FINN.iron[1], vx: (Math.random() - 0.4) * 90, vy: -25 - Math.random() * 60, l: 0.8 });
    if (finnAt) { finnAt.x = finn.x; finnAt.y = finn.mode === 'work' ? finn.y - 6 : finn.y + 4; if (finn.mode === 'work') finnAt.x += 34; }
    actor('finn', '芬恩', finn.x, finn.y, false, 0, { r: 17, draw: (x, y) => finn.draw(cast, x, y, t), after: (x, y) => finn.over(g, cast, x, y, t) });
    stage?.cast('shop', Q, { g, t, dt });
    folk = Q.filter((q) => q.solid !== false).map((q) => ({ x: q.x, y: q.y, r: 27 }));
    const who = s.smith.gender === 1 && P.ella ? 'ella' : 'ryan';
    const crossing = this.engine.shopPass;
    actor(who, '', crossing?.x ?? lx, crossing?.y ?? ly, false, 0, { draw: (x, y) => stage?.hero(g, who, hero.gait.pose, x, y, t) || cast.draw(who, hero.gait.pose, x, y, t) });
    Q.sort((a, b) => a.y - b.y); for (const q of Q) cast.shadow(q.x, q.y, q.r); hero.drawDust(g, dt, '214,178,132');
    for (const q of Q) { q.fn(q.x, q.y); for (const p of props) if (q.y < baseAt(p.base, q.x) && q.x + 45 > p.x && q.x - 45 < p.x + p.c.width) g.drawImage(p.c, p.x, p.y); q.after?.(q.x, q.y); }

    // 光：炉火忽明忽暗，窗光里有浮尘
    g.globalCompositeOperation = 'lighter'; const fl = calm ? 0.5 : 0.5 + 0.25 * Math.sin(t * 7.3) + 0.25 * Math.sin(t * 11.9 + 1);
    for (const L of LIGHTS) glow(g, L[0], L[1], L[2] * (0.94 + 0.08 * fl), L[3], 0.16 + 0.07 * fl);
    { const b = BEAM; g.fillStyle = 'rgba(120,170,220,.05)'; for (let i = 0; i < 3; i++) { g.beginPath(); b.forEach(([x, y], j) => (j ? g.lineTo(x + i * (j > 1 ? 5 : 0), y) : g.moveTo(x, y))); g.fill(); }
      for (const m of motes) { const v = (m.v + t * 0.018 * m.s) % 1, u = m.u + 0.05 * Math.sin(t * 0.6 * m.s + m.u * 20), x0 = b[0][0] + (b[3][0] - b[0][0]) * v, x1 = b[1][0] + (b[2][0] - b[1][0]) * v, y = b[0][1] + (b[2][1] - b[0][1]) * v; g.fillStyle = `rgba(220,235,255,${(0.25 + 0.35 * Math.sin(t * 1.3 + m.u * 30) ** 2).toFixed(2)})`; g.fillRect(Math.round(x0 + (x1 - x0) * u), Math.round(y), m.s > 0.8 ? 2 : 1, m.s > 0.8 ? 2 : 1); } }
    if (finn.mode === 'work') glow(g, FINN.iron[0], FINN.iron[1], 26, '255,130,40', 0.3);
    if (!calm && Math.random() < dt * 9) sparks.push({ x: FIRE.x0 + Math.random() * (FIRE.x1 - FIRE.x0), y: FIRE.y1 - 14, vx: (Math.random() - 0.4) * 26, vy: -30 - Math.random() * 50, l: 1 });
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 26 * dt; p.l -= dt * 0.8; if (p.l <= 0) sparks.splice(i, 1); else { g.fillStyle = p.l > 0.6 ? '#ffe9a0' : p.l > 0.3 ? '#ff9a3c' : '#b8402a'; g.fillRect(Math.round(p.x), Math.round(p.y), p.l > 0.6 ? 2 : 1, 1); } }
    g.globalCompositeOperation = 'source-over';

    for (const q of Q) cast.label(q, t);
    const pt = !crossing && this.engine.nearby && POINTS[this.engine.nearby.id]; if (pt) arrow(g, pt[0], pt[1] + (Math.sin(t * 5) > 0 ? 1 : 0));
    stage?.over?.('shop', g, cx, cy, vw, vh, t);

    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, Math.ceil(vw * k), Math.ceil(vh * k)); ctx.restore();
  };
  return hero;
}

// 家具、招牌这类前景：从背景里按轮廓抠出来，盖在后面的角色身上
export const cutProps = (bg, list) => list.map(({ base, poly }) => { const all = poly.flat(), x = Math.min(...all.map((p) => p[0])), y = Math.min(...all.map((p) => p[1])), c = document.createElement('canvas'); c.width = Math.max(...all.map((p) => p[0])) - x + 1; c.height = Math.max(...all.map((p) => p[1])) - y + 1; const q = c.getContext('2d'); q.translate(-x, -y); q.beginPath(); for (const L of poly) { L.forEach((p, i) => (i ? q.lineTo(...p) : q.moveTo(...p))); q.closePath(); } q.clip(); q.drawImage(bg, 0, 0); return { base, x, y, c }; });
// 铺满屏幕的最小整数倍；室内外共用，人物大小才一致
export function viewScale({ width, height }) { const k = Math.max(1, Math.max(1, Math.ceil(height / 605), Math.ceil(width / 470)) + viewScale.closer); return { k, vw: Math.ceil(width / k), vh: Math.ceil(height / k) }; }
viewScale.closer = 0;   // 演出推近时加一档整数倍
export function glow(g, x, y, r, c, a) { // 分级光圈，保持像素质感
  g.fillStyle = `rgba(${c},${(a / 5).toFixed(3)})`;
  for (let i = 1; i <= 5; i++) { const R = Math.round(r * i / 5); g.beginPath(); for (let v = -R; v <= R; v += 3) { const w = Math.round(Math.sqrt(R * R - v * v) / 3) * 3; g.rect(Math.round(x) - w, Math.round(y) + v, w * 2, 3); } g.fill(); }
}
export function arrow(g, x, y) { for (const [c, d] of [['#2a1620', 1], ['#ffd75e', 0]]) { g.fillStyle = c; for (let i = 0; i < 6 + d; i++) g.fillRect(x - 5 - d + i, y - d + i, 11 + 2 * d - i * 2, 1 + d); } }

// 分层火舌：每层一条起伏的轮廓线，像素边缘保持干净
function makeFire({ mouth, x0, x1, y0, y1, h }) {
  const L = [['#7d1d1a', 1, 5.1], ['#c8401c', 0.86, 6.3], ['#f0781f', 0.7, 7.4], ['#ffb23c', 0.5, 8.6], ['#ffe27a', 0.32, 9.7], ['#fffbe0', 0.15, 10.9]]; let t = 0;
  return { step(dt) { t = Math.round((t + dt) * 1e4) / 1e4; }, draw(g) {
    const q = Math.floor(t * 11) / 11; g.save(); g.beginPath(); mouth.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.clip(); g.fillStyle = '#4a1518'; g.fillRect(mouth[0][0] - 2, mouth[1][1] - 2, 60, 100);
    g.fillStyle = '#6e2419'; for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) g.fillRect(mouth[0][0] + c * 9 - (r % 2) * 4, mouth[1][1] + r * 9 - c * 2, 8, 8);
    L.forEach(([col, k, w], j) => { g.fillStyle = col; for (let x = x0; x < x1; x++) { const u = (x - x0) / (x1 - x0), e = Math.sin(Math.PI * u) ** 0.7, n = 0.62 + 0.24 * Math.sin(x * 0.42 + q * w + j) + 0.16 * Math.sin(x * 0.93 - q * w * 1.7) + 0.1 * Math.sin(x * 0.2 + q * 3.1), H = Math.round(h * k * e * n), b = Math.round(y0 + (y1 - y0) * u); if (H > 0) g.fillRect(x, b - H, 1, H); } });
    for (let i = 0; i < 9; i++) { const a = (q * (0.7 + i * 0.07) + i * 0.37) % 1; if (a < 0.75) { g.fillStyle = a < 0.35 ? '#ffd45e' : '#e8602a'; g.fillRect(Math.round(x0 + 5 + ((i * 7) % (x1 - x0 - 10)) + Math.sin(a * 9 + i) * 3), Math.round(y0 - 24 - a * h * 0.75), i % 3 ? 1 : 2, 2); } }
    g.fillStyle = '#2a1218'; for (let x = x0; x < x1; x += 7) { const b = Math.round(y0 + (y1 - y0) * (x - x0) / (x1 - x0)); g.fillRect(x, b - 4, 6, 4); g.fillStyle = Math.sin(q * 5 + x) > 0 ? '#ff7a2a' : '#c23a1c'; g.fillRect(x + 1, b - 4, 3, 1); g.fillStyle = '#2a1218'; }
    g.restore(); } };
}
