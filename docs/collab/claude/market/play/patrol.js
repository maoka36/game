// 样片用的一小段巡逻：两处停靠点之间来回走。不是正式日程，换成正式位置时只要继续喂 look() 要的那几个值。
import { createGait } from '../../pixel/motion.js'; import { EILEEN } from './eileen.js';
export function createPatrol(P) {
  const gait = createGait(EILEEN.stride), R = P.route, seg = []; let len = 0; for (let i = 1; i < R.length; i++) { const d = Math.hypot(R[i][0] - R[i - 1][0], (R[i][1] - R[i - 1][1]) / 0.86); seg.push([len, d, R[i - 1], R[i]]); len += d; }
  const at = (u) => { const [s, d, a, b] = seg.findLast((q) => u >= q[0]) || seg[0], k = Math.min(1, Math.max(0, (u - s) / d)); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[0] - a[0]) / d, (b[1] - a[1]) / 0.86 / d]; };
  let u = 0, way = 1, mode = 'hold', since = 0, v = 0, off = 0, aim = 0, wait = 0, stop = P.stops[0], gesture = null, seen = false, x = R[0][0], y = R[0][1], hold = 0; gait.pose.face = stop.face; gait.pose.dir = 'down';
  const turnTo = (px) => { if (Math.abs(px - x) > 5) gait.pose.face = px > x ? 1 : -1; gait.pose.dir = 'down'; };
  return {
    get x() { return x; }, get y() { return y; }, get mode() { return mode; }, get settled() { return mode === 'talk' && !gait.pose.walking && since > 0.22; }, get stop() { return mode === 'hold' ? stop.id : null; }, info: () => ({ mode, u, len, way, off, wait, gesture, stop: stop.id, pose: { ...gait.pose } }),
    look() { const p = gait.pose; return { facing: p.face, pose: p.walking ? 'walk' : 'idle', dir: p.walking ? p.via || p.dir : p.dir, phase: p.walking ? p.phase : undefined, gesture, calm: this.calm }; }, calm: false,
    hail(px) { if (mode !== 'talk') { hold = mode === 'hold' ? since : -1; mode = 'talk'; since = 0; gesture = null; this.face = px; } }, release() { if (mode === 'talk') { mode = hold >= 0 ? 'hold' : 'walk'; since = Math.max(0, hold); v = 0; } },
    greet() { if (mode === 'talk') { gesture = 'hilt'; since = 0.23; } },
    step(dt, me, ok = () => true) {
      dt = Math.min(dt, 0.05); gait.tick(dt); since += dt; const dx = me ? me[0] - x : 999, dy = me ? (me[1] - y) * 1.6 : 999, near = Math.hypot(dx, dy);
      if (mode === 'talk') { gait.rest(dt); if (!gait.pose.walking) turnTo(me ? me[0] : this.face); if (gesture && since > 1.7) gesture = null; if (me && near > 150) this.release(); return; }
      if (mode === 'hold') {   // 站定 → 做这一站的小动作 → 转身出发
        gait.rest(dt); if (!gait.pose.walking && near < 120) turnTo(me[0]); else if (!gait.pose.walking) { gait.pose.dir = 'down'; gait.pose.face = stop.face; }
        const s = since - 0.7; gesture = stop.act === 'hilt' && s > 0 && s < 1.86 ? (s < 0.16 || s > 1.7 ? 'hilt1' : 'hilt') : null; if (near < 30) since = Math.min(since, stop.hold - 0.3);   // 有人贴着站就先不走
        if (since > stop.hold) { mode = 'walk'; since = 0; gesture = null; v = 0; } return;
      }
      const [, , tx, ty] = at(u), fx = tx * way, fy = ty * way, front = near < P.wait + 12 && dx * fx + dy * fy > -4, nx = -fy, ny = fx;
      if (front) { wait += dt; if (wait > 0.9 && !aim) { const sd = dx * nx + dy * ny > 0 ? -1 : 1; for (const k of [sd, -sd]) { const [ax, ay] = at(Math.max(0, Math.min(len, u + way * 24))); if (ok(ax + nx * k * P.pass, ay + ny * k * P.pass * 0.6)) { aim = k * way * P.pass; break; } } } } else if (near > 74) { wait = 0; aim = 0; }
      const left = way > 0 ? len - u : u, want = front && !aim ? 0 : Math.min(P.speed * (aim && near < 60 ? 0.6 : 1), 26 + left * 3); v += (want - v) * (1 - Math.exp(-dt * 9)); if (want === 0 && v < 6) v = 0;
      off += Math.sign(aim - off) * Math.min(Math.abs(aim - off), dt * 46 * (v > 0 ? 1 : 0)); u = Math.max(0, Math.min(len, u + way * v * dt)); const q = at(u), gx = q[0] - q[3] * off - x, gy = q[1] + q[2] * off * 0.6 - y, far = Math.hypot(gx, gy / 0.86), cap = far > 0 ? Math.min(1, P.speed * 1.5 * dt / far) : 0, wx = x + gx * cap, wy = y + gy * cap;   // 拐角或收回侧移时也只按走路的速度挪，不横跳
      if (ok(wx, wy)) { const mx = wx - x, my = wy - y; if (Math.hypot(mx, my) > 0.02) gait.move(mx, my / 0.86); else gait.rest(dt); x = wx; y = wy; } else { off *= 0.8; gait.rest(dt); }
      if ((way > 0 ? len - u : u) < 0.6) { stop = P.stops[way > 0 ? 1 : 0]; way = -way; mode = 'hold'; since = 0; aim = wait = 0; }   // 侧移留着，下一趟边走边收回
    }
  };
}
export let patrol = null; export const usePatrol = (P) => (patrol = createPatrol(P));
