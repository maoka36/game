// 人物的绘制和走动，铺内与街上共用。
import { createGait, walkTracks } from './motion.js';
import { getWorldState } from '../../docs/collab/gemini/world/src/state.js';
import { armorMask, armorFrame, dressWalk } from './armor.js';
import { LIGHTS as shopLights } from './shop-scene.js';
import halls from '../halls/rooms.json' with { type: 'json' };
import market from '../market/market.json' with { type: 'json' };
import { expressionFrame, drawStanding, moods } from '../faces/patches.js';
import { inkText } from './pixel-text.js';

// Like the light sources, the saved feet are room-relative. x/y passed to
// draw() may instead include a street offset while a door is sliding open.
const rooms = { ...halls.rooms, ...market.rooms };
function localLights({ area, y }) {
  const room = rooms[area];
  if (room) return y < room.points.entry.at[1] ? room.lights : null;
  return area === 'shop' ? shopLights : null;
}

// g：低分辨率画布；sheet / P：people.png 和 people.json
export function createCast(g, sheet, P) {
  const frameAt = walkTracks(P);
  const blit = (name, x, y, flip) => {
    const f = P[name]; if (!f) return;
    const frame = expressionFrame(sheet, P, name);
    if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); }
    g.drawImage(frame || sheet, frame ? 0 : f.x, frame ? 0 : f.y, f.w, f.h, (flip ? 0 : x) - f.ax, y - f.ay, f.w, f.h);
    if (flip) g.restore();
  };
  // 站立：胸口先沉，头晚半拍跟上；偶尔眨眼
  const idle = (name, x, y, flip, t, seed = 0) => {
    if (!drawStanding(g,sheet,P,name,x,y,flip,t,seed)) blit(name,x,y,flip);
  };
  const flipOf = (name, face) => face * (P[name]?.face || 1) < 0;
  return {
    P, blit, idle,
    shadow(x, y, r) { g.fillStyle = 'rgba(24,10,22,.42)'; for (let i = -4; i <= 4; i++) { const w = Math.round(r * Math.sqrt(1 - (i / 4.6) ** 2)); g.fillRect(x - w, y + i - 1, w * 2, 1); } },
    // 按步态画一个人：走路取帧；刚停下保持侧身，站久了转回四分之三正面
    draw(who, pose, x, y, t, seed = 0, front = who === 'ryan' || who === 'ella') {
      const frame = frameAt(who, pose);
      // The street, shop and rooms all draw the walking smith here. Room
      // transitions may change area before the feet clear the threshold.
      // Fixed blocking already took the stage.hero branch; a stationary
      // forge gesture can also supply its own frame and hands.
      const smith = who === 'ryan' || who === 'ella';
      const s = smith ? getWorldState() : null;
      const kit = s?.nextBlade === 'roam' && (frame || !moods.stage.playing('smith')) ? armorMask(s) : 0;
      const dir = frame ? pose.via || pose.dir : pose.dir;
      const own = who + '_' + dir, side = dir === 'side';
      const turn = !kit && side && front && pose.still > 1.1 && P[who];
      const name = frame || (turn ? who : P[own] ? own : P[who + '_down'] ? who + '_down' : who);
      const flip = side && flipOf(name, pose.face);
      if (frame) blit(name, x, y, flip);
      else idle(name, x, y, flip, t, seed);
      if (kit) {
        g.save(); g.translate(Math.round(x), Math.round(y));
        dressWalk(g, kit, who, dir, armorFrame(name), flip, {
          t, seed, calm: moods.calm, lights: localLights(s.location), feet: s.location,
        });
        g.restore();
      }
    },
    label(q, t) { if (q.label) inkText(g, q.label, q.x, q.y - q.top - 5, '#fff1cf'); if (q.mark) bubble(g, q.x, q.y - q.top - 19 + (Math.sin(t * 4) > 0 ? 1 : 0)); }
  };
}

// 掌柜：起步和松手各有一小段加减速，手感不发飘，画面不突然定格
export function createHero(speed = 150) {
  const gait = createGait(), dust = []; let vx = 0, vy = 0;
  return {
    gait,
    // 每次脚跟落地扬起两三粒灰
    drawDust(g, dt, color) { for (let i = dust.length - 1; i >= 0; i--) { const p = dust[i]; p.l -= dt * 3; p.x += p.vx * dt; p.y -= dt * 7 * p.l; if (p.l <= 0) { dust.splice(i, 1); continue; } g.fillStyle = `rgba(${color},${(p.l * 0.55).toFixed(2)})`; const r = p.l > 0.5 ? 2 : 1; g.fillRect(Math.round(p.x), Math.round(p.y), r + 1, r); } },
    stopNow() { vx = vy = 0; gait.stop(); },
    step(dt, v, x, y, slide) {
      const n = Math.hypot(v.x, v.y), on = n >= 0.04, m = on ? (speed * Math.min(1, n)) / n : 0, k = 1 - Math.exp(-dt * (on ? 16 : 22)), was = gait.pose.phase;
      vx += (v.x * m - vx) * k; vy += (v.y * m - vy) * k;
      gait.tick(dt);
      if (!on && Math.hypot(vx, vy) < 14) { vx = vy = 0; gait.rest(dt); return [x, y]; }
      const [nx, ny] = slide(x, y, vx * dt, vy * dt * 0.86), d = Math.hypot(nx - x, ny - y);
      if (d < speed * dt * 0.06) gait.rest(dt); else gait.move(nx - x, (ny - y) / 0.86);   // 顶着墙就站住
      const p = gait.pose.phase; if (gait.pose.walking && (p < was || (was < 0.5 && p >= 0.5)) && Math.hypot(vx, vy) > 70) for (let i = 0; i < 3; i++) dust.push({ x: nx + (Math.random() - 0.5) * 12, y: ny - 1 + Math.random() * 2, vx: -vx * 0.12 + (Math.random() - 0.5) * 16, l: 0.7 + Math.random() * 0.3 });
      return [nx, ny];
    }
  };
}

// 按路点走动的配角
export function createWalker(x, y, speed = 70, stride) {
  const gait = createGait(stride);
  return {
    x, y, gait, path: [],
    get busy() { return this.path.length > 0; },
    go(points) { this.path = points.map((p) => [...p]); },
    step(dt) {
      gait.tick(dt); if (!this.path.length) { gait.rest(dt); return; }
      const [tx, ty] = this.path[0], dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy / 0.86), s = Math.min(d, speed * dt);
      if (d < 0.5) { this.path.shift(); return; }
      this.x += dx / d * s; this.y += dy / d * s; gait.move(dx / d * s, dy / 0.86 / d * s);
    }
  };
}
function bubble(g, x, y) { const r = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); }; r('#2a1620', -6, -16, 13, 16); r('#2a1620', -2, 0, 5, 3); r('#fff6dc', -5, -15, 11, 14); r('#fff6dc', -1, -1, 3, 3); r('#d5402f', -1, -13, 3, 7); r('#d5402f', -1, -4, 3, 2); r('#ff8a5c', -1, -13, 1, 6); }

// 不穿人：往别人脚下走时沿椭圆边缘绕开；已经贴在一起就只许往外走，不会卡住
export function sidestep(x, y, nx, ny, folk, ok) {
  for (const f of folk) {
    const R = f.r || 26, d0 = Math.hypot((x - f.x) / R, (y - f.y) / (R / 2)), dx = (nx - f.x) / R, dy = (ny - f.y) / (R / 2), d = Math.hypot(dx, dy) || 1e-3;
    if (d >= 1 || d >= d0) continue;
    const k = Math.min(1, d0) / d, ax = f.x + dx * k * R, ay = f.y + dy * k * (R / 2);
    if (ok(ax, ay)) [nx, ny] = [ax, ay]; else [nx, ny] = [x, y];
  }
  return [nx, ny];
}
