// 精细像素铁匠铺。替换 WorldRenderer.renderInterior('shop') 和铺内走动；互动、订单、存档仍是游戏原来的。
//   installPixelShop({ WorldRenderer, WorldEngine, INTERIORS, mutateWorld }, { shop, people, meta })
// 画面先画在低分辨率画布上，再按整数倍放大，所以每个像素都一样大。
import { inkText } from './pixel-text.js';
import { BEAM, FIRE, INTERACT, LIGHTS, POINTS, PROPS, ROOM, SPOT, baseAt, slide, walkable } from './shop-scene.js';
const X = Math.round, Y = Math.round;
const load = (src) => { const i = new Image(); i.src = src; return i; };

export function installPixelShop({ WorldRenderer: Renderer, WorldEngine: Engine, INTERIORS, mutateWorld }, art) {
  const bg = load(art.shop), sheet = load(art.people), P = art.meta, room = INTERIORS.shop;
  Object.assign(room, { width: ROOM.width, height: ROOM.height, entrySpawn: ROOM.entrySpawn, obstacles: [] }); Object.assign(room.exitPoint, { x: SPOT.door[0], y: SPOT.door[1] + 8, radius: 24 });
  for (const it of room.interactables) if (INTERACT[it.id]) [it.x, it.y, it.radius] = INTERACT[it.id];
  mutateWorld((s) => { if (s.location.area === 'shop' && !walkable(s.location.x, s.location.y)) { s.location.x = ROOM.entrySpawn.x; s.location.y = ROOM.entrySpawn.y; } }, false);
  const stepOld = Engine.prototype.stepInterior;
  Engine.prototype.stepInterior = function (dt, v, s, area) {
    if (area !== 'shop') return stepOld.call(this, dt, v, s, area);
    const n = Math.hypot(v.x, v.y); if (n < 0.04) return; [ix, iy] = [v.x / n, v.y / n]; const k = (150 * Math.min(1, n) * dt) / n;
    [s.location.x, s.location.y] = slide(s.location.x, s.location.y, v.x * k, v.y * k * 0.86); if (Math.abs(v.x / n) > 0.08) s.location.facing = v.x >= 0 ? 1 : -1;
    const ep = room.exitPoint; if (this.doorCooldown <= 0 && v.y > 0.3 && Math.hypot(s.location.x - ep.x, s.location.y - ep.y) < ep.radius) { this.doorCooldown = 0.6; this.enterArea(ep.targetArea, ep.targetX, ep.targetY); }
  };
  // 家具前景：从背景里按轮廓抠出来，盖在后面的角色身上
  let props = null; const cutProps = () => PROPS.map(({ base, poly }) => { const all = poly.flat(), x = Math.min(...all.map((p) => p[0])), y = Math.min(...all.map((p) => p[1])), c = document.createElement('canvas'); c.width = Math.max(...all.map((p) => p[0])) - x + 1; c.height = Math.max(...all.map((p) => p[1])) - y + 1; const q = c.getContext('2d'); q.translate(-x, -y); q.beginPath(); for (const L of poly) { L.forEach((p, i) => (i ? q.lineTo(...p) : q.moveTo(...p))); q.closePath(); } q.clip(); q.drawImage(bg, 0, 0); return { base, x, y, c }; });
  const buf = document.createElement('canvas'), g = buf.getContext('2d');
  const fire = makeFire(FIRE), motes = Array.from({ length: 26 }, (_, i) => ({ u: (i * 0.618) % 1, v: (i * 0.377) % 1, s: 0.3 + ((i * 0.73) % 1) }));
  const sparks = []; let hitWas = 0, bran = null, cam = null, last = 0, step = 0, dir = 'down', face = 1, ix = 0, iy = 0;
  const old = Renderer.prototype.renderInterior, oldResize = Renderer.prototype.resize;

  Renderer.prototype.resize = function () {
    oldResize.call(this); this.dpr = window.devicePixelRatio || 1; this.cv.width = Math.round(this.viewW * this.dpr); this.cv.height = Math.round(this.viewH * this.dpr);
  };

  // 一帧角色：脚底对齐 (x,y)，flip 为左右翻转
  const blit = (name, x, y, flip) => {
    const f = P[name]; if (!f) return; const w = f.w, h = f.h;
    if (!flip) { g.drawImage(sheet, f.x, f.y, w, h, x - f.ax, y - f.ay, w, h); return; }
    g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(sheet, f.x, f.y, w, h, -f.ax, y - f.ay, w, h); g.restore();
  };
  const shadow = (x, y, r) => { g.fillStyle = 'rgba(24,10,22,.42)'; for (let i = -4; i <= 4; i++) { const w = Math.round(r * Math.sqrt(1 - (i / 4.6) ** 2)); g.fillRect(x - w, y + i - 1, w * 2, 1); } };
  // 待机：呼吸时上半身下沉 1 像素；偶尔眨眼
  const idle = (name, x, y, flip, t, seed) => {
    const f = P[name]; if (!f) return; const down = Math.sin(t * 2.1 + seed) > 0.25 ? 1 : 0, cut = f.waist, src = P[`${name}_blink`] && ((t + seed * 1.7) % 3.9) < 0.13 ? P[`${name}_blink`] : f;
    g.save(); g.translate(x, y); if (flip) g.scale(-1, 1);
    g.drawImage(sheet, f.x, f.y + cut, f.w, f.h - cut, -f.ax, cut - f.ay, f.w, f.h - cut);
    g.drawImage(sheet, src.x, src.y, f.w, cut, -f.ax, down - f.ay, f.w, cut); g.restore();
  };

  Renderer.prototype.renderInterior = function (ctx, s, area, moving) {
    if (area !== 'shop' || !bg.complete || !sheet.complete) return old.call(this, ctx, s, area, moving);
    const t = this.engine.time, dt = Math.min(0.05, Math.max(0, t - last)); last = t;
    const W = this.cv.width, H = this.cv.height, k = Math.max(1, Math.ceil(H / 605), Math.ceil(W / 470)); // 铺满屏幕的最小整数倍
    const vw = Math.ceil(W / k), vh = Math.ceil(H / k), calm = !!s.settings.reduceFlash;
    if (buf.width !== vw || buf.height !== vh) { buf.width = vw; buf.height = vh; }
    g.imageSmoothingEnabled = false;

    const lx = s.location.x, ly = s.location.y, mx = ix, my = iy;
    if (moving && Math.hypot(mx, my) > 0.05) { dir = Math.abs(mx) > Math.abs(my) * 0.8 ? 'side' : my < 0 ? 'up' : 'down'; step += dt * 8.2; } else step = 0;
    if (Math.abs(mx) > 0.05) face = mx > 0 ? 1 : -1;

    // 镜头：跟随掌柜，房间比屏幕小就居中
    const tx = bg.width <= vw ? (bg.width - vw) / 2 : Math.max(0, Math.min(bg.width - vw, X(lx) - vw / 2));
    const ty = bg.height <= vh ? bg.height - vh : Math.max(0, Math.min(bg.height - vh, Y(ly) - Math.max(vh * 0.56, Math.min(vh - 14, 150))));
    if (!cam || Math.abs(cam.x - tx) > 400) cam = { x: tx, y: ty }; const e = 1 - Math.exp(-dt * 7); cam.x += (tx - cam.x) * e; cam.y += (ty - cam.y) * e;
    const cx = Math.round(cam.x), cy = Math.round(cam.y);

    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1a1018'; g.fillRect(0, 0, vw, vh); g.translate(-cx, -cy); g.drawImage(bg, 0, 0);
    fire.step(calm ? 0 : dt); fire.draw(g);

    // 前后遮挡：先排角色，再把挡在每个角色前面的家具补画上去
    props ||= cutProps(); const Q = [];
    const actor = (name, label, wx, wy, flip, seed, o = {}) => P[name] && Q.push({ x: X(wx), y: Y(wy), r: o.r || 20, fn: o.draw || ((x, y) => idle(name, x, y, flip, t, seed)), top: P[name].ay, label, mark: o.mark });
    if (s.lea.state === 'atShopCounter' || s.lea.state === 'atShopRepair') actor('lea', '莉雅', ...SPOT.lea, true, 1.3, { mark: !s.forge.activeOrderSlip && !s.lea.deliveredItemId });
    if (s.bran.state === 'inShop') { bran = null; actor('bran', '布兰', ...SPOT.bran, false, 4.1, { r: 27 }); }
    else if (s.bran.state === 'walking') { bran ||= { x: SPOT.bran[0], y: SPOT.bran[1] }; [bran.x, bran.y] = slide(bran.x, bran.y, Math.sign(SPOT.door[0] - bran.x) * 40 * dt, 90 * dt); actor('bran', '布兰', bran.x, bran.y, false, t * 5, { r: 27 }); }
    const hit = (t * 0.75) % 1; if (!calm && hit >= 0.42 && hitWas < 0.42) for (let i = 0; i < 7; i++) sparks.push({ x: 106, y: 322, vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 45, l: 0.75 }); hitWas = hit; actor('finn', '芬恩', ...SPOT.finn, true, 2.6, { r: 17, draw: P.finn_hit ? (x, y) => (hit < 0.42 ? blit('finn_hit', x, y, true) : idle('finn', x, y, true, t, 2.6)) : undefined });
    const who = s.smith.gender === 1 && P.ella ? 'ella' : 'ryan', flip = dir === 'side' && face * (P[who].face || 1) < 0;
    actor(who, '', lx, ly, false, 0, { draw: (x, y) => {
      const base = dir === 'side' ? who : `${who}_${dir}`; if (!moving) return idle(P[base] ? base : who, x, y, flip, t, 0);
      const n = P[`${who}_${dir}0`] ? 4 : 0; const f = `${who}_${dir}${Math.floor(step) % n}`; if (n) blit(f, x, y, dir === 'side' && face * (P[f].face || 1) < 0); else idle(who, x, y, flip, t * 3, 0);
    } });
    Q.sort((a, b) => a.y - b.y); for (const q of Q) shadow(q.x, q.y, q.r);
    for (const q of Q) { q.fn(q.x, q.y); for (const p of props) if (q.y < baseAt(p.base, q.x) && q.x + 45 > p.x && q.x - 45 < p.x + p.c.width) g.drawImage(p.c, p.x, p.y); }

    // 光：炉火忽明忽暗，窗光里有浮尘
    g.globalCompositeOperation = 'lighter'; const fl = calm ? 0.5 : 0.5 + 0.25 * Math.sin(t * 7.3) + 0.25 * Math.sin(t * 11.9 + 1);
    for (const L of LIGHTS) glow(g, L[0], L[1], L[2] * (0.94 + 0.08 * fl), L[3], 0.16 + 0.07 * fl);
    { const b = BEAM; g.fillStyle = 'rgba(120,170,220,.05)'; for (let i = 0; i < 3; i++) { g.beginPath(); b.forEach(([x, y], j) => (j ? g.lineTo(x + i * (j > 1 ? 5 : 0), y) : g.moveTo(x, y))); g.fill(); }
      for (const m of motes) { const v = (m.v + t * 0.018 * m.s) % 1, u = m.u + 0.05 * Math.sin(t * 0.6 * m.s + m.u * 20), x0 = b[0][0] + (b[3][0] - b[0][0]) * v, x1 = b[1][0] + (b[2][0] - b[1][0]) * v, y = b[0][1] + (b[2][1] - b[0][1]) * v; g.fillStyle = `rgba(220,235,255,${(0.25 + 0.35 * Math.sin(t * 1.3 + m.u * 30) ** 2).toFixed(2)})`; g.fillRect(Math.round(x0 + (x1 - x0) * u), Math.round(y), m.s > 0.8 ? 2 : 1, m.s > 0.8 ? 2 : 1); } }
    if (!calm && Math.random() < dt * 9) sparks.push({ x: FIRE.x0 + Math.random() * (FIRE.x1 - FIRE.x0), y: FIRE.y1 - 14, vx: (Math.random() - 0.4) * 26, vy: -30 - Math.random() * 50, l: 1 });
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 26 * dt; p.l -= dt * 0.8; if (p.l <= 0) sparks.splice(i, 1); else { g.fillStyle = p.l > 0.6 ? '#ffe9a0' : p.l > 0.3 ? '#ff9a3c' : '#b8402a'; g.fillRect(Math.round(p.x), Math.round(p.y), p.l > 0.6 ? 2 : 1, 1); } }
    g.globalCompositeOperation = 'source-over';

    for (const q of Q) { if (q.label) inkText(g, q.label, q.x, q.y - q.top - 5, '#fff1cf'); if (q.mark) bubble(g, q.x, q.y - q.top - 19 + (Math.sin(t * 4) > 0 ? 1 : 0)); }
    const pt = this.engine.nearby && POINTS[this.engine.nearby.id]; if (pt) arrow(g, pt[0], pt[1] + (Math.sin(t * 5) > 0 ? 1 : 0));

    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, vw * k, vh * k); ctx.restore();
  };
}

function glow(g, x, y, r, c, a) { // 分级光圈，保持像素质感
  g.fillStyle = `rgba(${c},${(a / 5).toFixed(3)})`;
  for (let i = 1; i <= 5; i++) { const R = Math.round(r * i / 5); g.beginPath(); for (let v = -R; v <= R; v += 3) { const w = Math.round(Math.sqrt(R * R - v * v) / 3) * 3; g.rect(Math.round(x) - w, Math.round(y) + v, w * 2, 3); } g.fill(); }
}
function bubble(g, x, y) { const r = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); }; r('#2a1620', -6, -16, 13, 16); r('#2a1620', -2, 0, 5, 3); r('#fff6dc', -5, -15, 11, 14); r('#fff6dc', -1, -1, 3, 3); r('#d5402f', -1, -13, 3, 7); r('#d5402f', -1, -4, 3, 2); r('#ff8a5c', -1, -13, 1, 6); }
function arrow(g, x, y) { for (const [c, d] of [['#2a1620', 1], ['#ffd75e', 0]]) { g.fillStyle = c; for (let i = 0; i < 6 + d; i++) g.fillRect(x - 5 - d + i, y - d + i, 11 + 2 * d - i * 2, 1 + d); } }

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
