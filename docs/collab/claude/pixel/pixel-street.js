// 精细像素街角。只替换画面和门口这一小段的走动；世界坐标、门口互动、布兰和莉雅的行程仍由引擎管。
//   installPixelStreet({ WorldRenderer, WorldEngine }, { street, people, meta }, { onEdge })
// 画布和铺内同一套整数倍，所以出门前后人物一样大。
import { createCast, createHero, sidestep } from './pixel-actors.js';
import { createGait } from './motion.js';
import { inkText } from './pixel-text.js';
import { baseAt } from './shop-scene.js';
import { arrow, cutProps, glow, viewScale } from './pixel-shop.js';
import { AIR, DOOR, EDGE, GLOWS, LEA_ROAD, PROPS, SIZE, SMOKE, WATER, WORLD_DOOR, onStreet, slideStreet } from './street-scene.js';
const load = (src) => { const i = new Image(); i.src = src; return i; };
export const toScene = (x, y) => [x - WORLD_DOOR[0] + DOOR[0], y - WORLD_DOOR[1] + DOOR[1]];
const toWorld = (x, y) => [x - DOOR[0] + WORLD_DOOR[0], y - DOOR[1] + WORLD_DOOR[1]];
// 引擎里莉雅先往右上走 205×80，再笔直向北 300；画面里贴着弯街走
function leaAt(x, y) {
  const u = y >= 3350 ? Math.max(0, Math.min(1, (x - 895) / 205)) * 0.4 : 0.4 + Math.min(1, (3350 - y) / 300) * 0.6, n = LEA_ROAD.length - 1, i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i, [a, b] = [LEA_ROAD[i], LEA_ROAD[i + 1]];
  return u >= 1 ? null : [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
const follow = (stride) => { const gait = createGait(stride); let px, py, hold = 0; return { gait, to(x, y, dt) { gait.tick(dt); if (px !== undefined) { const dx = x - px, dy = y - py; if (Math.hypot(dx, dy) > 0.15) { gait.move(dx, dy / 0.86); hold = 0.08; } else if ((hold -= dt) <= 0) gait.rest(dt); } px = x; py = y; } }; };

export function installPixelStreet({ WorldRenderer: Renderer, WorldEngine: Engine }, art, { onEdge } = {}) {
  const bg = load(art.street), sheet = load(art.people), P = art.meta, hero = createHero(150), buf = document.createElement('canvas'), g = buf.getContext('2d'), cast = createCast(g, sheet, P);
  let props = null, cam = null, last = 0, edge = 0, folk = []; const bran = follow(62), lea = follow(58), smoke = [], sparks = [], leaves = Array.from({ length: 9 }, (_, i) => ({ u: (i * 0.618) % 1, v: (i * 0.37) % 1, s: 0.6 + ((i * 0.73) % 1) * 0.6 }));
  const stepOld = Engine.prototype.stepOverworld;
  Engine.prototype.stepOverworld = function (dt, v, s) {
    const L = this.sim.leader, from = [L.x, L.y];
    stepOld.call(this, dt, { x: 0, y: 0 }, s);                            // 世界照常推进，只是掌柜的位移改由街面碰撞决定
    let [x, y] = toScene(...from); const near = slideStreet(x, y, 0, 0); [x, y] = near;
    [x, y] = hero.step(dt, v, x, y, (a, b, c, d) => sidestep(a, b, ...slideStreet(a, b, c, d), s.bran.following ? [] : folk, onStreet)); [L.x, L.y] = toWorld(x, y);
    if (Math.abs(v.x) > 0.08 * Math.hypot(v.x, v.y)) L.facing = v.x >= 0 ? 1 : -1;
    s.location.x = Math.round(L.x); s.location.y = Math.round(L.y); s.location.facing = L.facing; s.location.overworldPos = { x: s.location.x, y: s.location.y };
    if (this.doorCooldown <= 0 && v.y < -0.3 && Math.abs(x - DOOR[0]) < 26 && y < DOOR[1] + 5) { this.doorCooldown = 0.6; hero.stopNow(); this.enterArea('shop'); return; }
    edge -= dt; if (edge <= 0) for (const e of EDGE) if (e.over(x, y) && v.x * e.dir[0] + v.y * e.dir[1] > 0.4) { edge = 4; onEdge?.(e.text); }
  };
  const enter = Engine.prototype.enterArea;
  Engine.prototype.enterArea = function (to, ...a) { cam = null; hero.stopNow(); hero.gait.pose.dir = 'down'; return enter.call(this, to, ...a); };

  Renderer.prototype.renderOverworld = function (ctx, s) {
    if (!bg.complete || !sheet.complete || !bg.naturalWidth) return;
    const t = this.engine.time, dt = Math.min(0.05, Math.max(0, t - last)); last = t; const { k, vw, vh } = viewScale(this.cv), calm = !!s.settings.reduceFlash;
    if (buf.width !== vw || buf.height !== vh) { buf.width = vw; buf.height = vh; } g.imageSmoothingEnabled = false;
    const L = this.engine.sim.leader, [lx, ly] = toScene(L.x, L.y), [W, H] = SIZE;
    const tx = W <= vw ? (W - vw) / 2 : Math.max(0, Math.min(W - vw, lx - vw / 2)), ty = H <= vh ? H - vh : Math.max(0, Math.min(H - vh, ly - Math.max(vh * 0.62, Math.min(vh - 14, 150))));
    if (!cam) cam = { x: tx, y: ty }; const e = 1 - Math.exp(-dt * 6); cam.x += (tx - cam.x) * e; cam.y += (ty - cam.y) * e; const cx = Math.round(cam.x), cy = Math.round(cam.y);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = AIR; g.fillRect(0, 0, vw, vh); g.translate(-cx, -cy); g.drawImage(bg, 0, 0);
    water(g, WATER, calm ? 0 : t);

    props ||= cutProps(bg, PROPS); const Q = [], put = (name, label, x, y, r, draw, mark) => Q.push({ x: Math.round(x), y: Math.round(y), r, fn: draw, top: P[name].ay, label, mark });
    if (s.lea.state === 'walkingToBridge') { const at = s.lea.followingPlayer ? slideStreet(...toScene(s.lea.x, s.lea.y), 0, 0) : leaAt(s.lea.x, s.lea.y); if (at) { lea.to(...at, dt); put('lea', '莉雅', ...at, 19, (x, y) => cast.draw('lea', lea.gait.pose, x, y, t, 1.3)); } }
    if (s.bran.following || s.bran.state === 'atSquare') { const at = s.bran.following ? toScene(s.bran.x, s.bran.y) : toScene(968, 3441), [bx, by] = slideStreet(...at, 0, 0); bran.to(bx, by, dt); put('bran', '布兰', bx, by, 26, (x, y) => (s.bran.following ? cast.draw('bran', bran.gait.pose, x, y, t, 4.1) : cast.idle('bran', x, y, false, t, 4.1))); }
    folk = Q.map((q) => ({ x: q.x, y: q.y, r: 27 }));
    const who = s.smith.gender === 1 && P.ella ? 'ella' : 'ryan'; put(who, '', lx, ly, 20, (x, y) => cast.draw(who, hero.gait.pose, x, y, t));
    Q.sort((a, b) => a.y - b.y); for (const q of Q) cast.shadow(q.x, q.y, q.r); hero.drawDust(g, dt, '190,182,188');
    for (const q of Q) { q.fn(q.x, q.y); for (const p of props) if (q.y < baseAt(p.base, q.x) && q.x + 45 > p.x && q.x - 45 < p.x + p.c.width) g.drawImage(p.c, p.x, p.y); }

    // 炉窗和灯的光、烟、火星、落叶
    g.globalCompositeOperation = 'lighter'; const fl = calm ? 0.5 : 0.5 + 0.25 * Math.sin(t * 7.3) + 0.25 * Math.sin(t * 11.9 + 1);
    for (const G of GLOWS) glow(g, G[0], G[1], G[2] * (0.95 + 0.07 * fl), G[3], G[4] * (0.8 + 0.4 * fl)); g.globalCompositeOperation = 'source-over';
    if (!calm) {
      for (const c of SMOKE) if (Math.random() < dt * 2.2) smoke.push({ x: c[0] + Math.random() * 5, y: c[1], r: 3, l: 1, s: Math.random() });
      for (let i = smoke.length - 1; i >= 0; i--) { const p = smoke[i]; p.y -= dt * 13; p.x += dt * (5 + 5 * Math.sin(t + p.s * 9)); p.r += dt * 2.4; p.l -= dt * 0.24; if (p.l <= 0) { smoke.splice(i, 1); continue; } g.fillStyle = `rgba(196,190,204,${(p.l * 0.26).toFixed(2)})`; const r = Math.round(p.r); for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); g.fillRect(Math.round(p.x) - w, Math.round(p.y) + j, w * 2, 1); } }
      for (const f of leaves) { const q = (f.v + t * 0.045 * f.s) % 1, x = Math.round(((f.u + q * 0.35) % 1) * W + Math.sin(t * 1.4 + f.u * 20) * 9), y = Math.round(q * H), a = Math.sin(t * 5 * f.s + f.u * 9); g.fillStyle = f.s > 0.9 ? '#d98a3a' : '#a9b04a'; g.fillRect(x, y, a > 0 ? 3 : 2, a > 0 ? 1 : 2); }
    }
    for (const q of Q) cast.label(q, t);
    if (Math.hypot(lx - DOOR[0], ly - DOOR[1]) < 70) { arrow(g, DOOR[0], DOOR[1] - 96 + (Math.sin(t * 5) > 0 ? 1 : 0)); inkText(g, '铁匠街七号', DOOR[0], DOOR[1] - 102, '#ffe7ae'); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, vw * k, vh * k); ctx.restore();
  };
}
function water(g, zones, t) { // 河面碎光：短横线一明一灭
  for (const [x0, y0, x1, y1] of zones) for (let i = 0; i < 26; i++) { const u = (i * 0.618) % 1, v = (i * 0.377) % 1, a = Math.sin(t * (1 + u) + i * 2.1); if (a < 0.35) continue; g.fillStyle = a > 0.8 ? '#dff6ff' : '#8cc8e8'; g.fillRect(Math.round(x0 + (x1 - x0) * u + Math.sin(t * 0.5 + i) * 2), Math.round(y0 + (y1 - y0) * v), a > 0.7 ? 4 : 2, 1); }
}
