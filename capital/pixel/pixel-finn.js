// 学徒芬恩。没派活：在水桶边闲站，隔一阵踱到炉前烤火；派了代班：走到台子后面打铁，收工再走回来。
// 只读 state.apprentice.activeOrder，不写任何游戏状态。
import { createWalker } from './pixel-actors.js';
export const FINN = {
  bench: [129, 348],                                            // 台子后面偏右，锤子正好落在台上的小铁砧
  iron: [92, 324],                                             // 砧面上那块铁，也是火星的出处
  rest: [[150, 478], [138, 322]],                              // 闲站的两处：水桶旁、炉前
  aisle: [[176, 442], [176, 398], [160, 346]],                 // 台子和铁砧之间的过道，由前往后
  hit: [[0, 0.30], [1, 0.07], [2, 0.05], [3, 0.04], [4, 0.10], [5, 0.07], [6, 0.08], [7, 0.09], [8, 0.10]],  // 第几帧、停多久
};
const SPAN = FINN.hit.reduce((n, h) => n + h[1], 0), STRIKE = FINN.hit.slice(0, 4).reduce((n, h) => n + h[1], 0);
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 3;
function route(from, to) { // 前后两处之间要绕过台角
  const A = FINN.aisle, back = (p) => p[1] < 372;
  if (back(from) === back(to)) return [to];
  return back(to) ? [...A, to] : [...A].reverse().concat([to]);
}
export function createFinn(working) {
  const w = createWalker(...(working ? FINN.bench : FINN.rest[0]), 62, 50); let spot = 0, wait = 9, clock = 0, struck = false, hits = 0;
  w.gait.pose.dir = 'down';
  return {
    get x() { return w.x; }, get y() { return w.y; }, get hammering() { return this.mode === 'work' && hits < 5; }, mode: working ? 'work' : 'rest',
    // 返回 true 表示这一帧锤子落下
    step(dt, job, calm) {
      const at = [w.x, w.y];
      if (job && !near(at, FINN.bench) && !(this.mode === 'toWork' && w.busy)) { this.mode = 'toWork'; w.go(route(at, FINN.bench)); }
      if (!job && (this.mode === 'work' || this.mode === 'toWork')) { this.mode = 'rest'; spot = 0; wait = 10; w.go(route(at, FINN.rest[0])); }
      w.step(dt);
      if (w.busy || w.gait.pose.walking) return false;
      if (job) {
        if (this.mode !== 'work') { this.mode = 'work'; clock = 0; hits = 0; }
        if (calm) return false;
        clock += dt; const span = hits < 5 ? SPAN : 1.6;               // 打五锤，歇一口气
        const hit = hits < 5 && !struck && clock >= STRIKE; if (hit) struck = true;
        if (clock >= span) { clock -= span; hits = hits < 5 ? hits + 1 : 0; struck = false; }
        return hit;
      }
      this.mode = 'rest'; w.gait.pose.dir = spot ? 'side' : 'down'; w.gait.pose.face = spot ? -1 : 1;
      if (!calm && (wait -= dt) <= 0) { spot = 1 - spot; wait = spot ? 7 : 13; w.go(route(at, FINN.rest[spot])); }
      return false;
    },
    // 台子画完以后：砧上的热铁，再把握锤的手臂盖回台子前面
    over(g, cast, x, y, t) {
      if (this.mode !== 'work') return; const [ix, iy] = FINN.iron, hot = struck ? 1 : 0.55 + 0.1 * Math.sin(t * 5);
      for (let i = 0; i < 17; i++) { const v = iy + 3 - Math.floor(i * 0.36), a = ix - 8 + i; g.fillStyle = '#3a1518'; g.fillRect(a, v - 1, 1, 5); g.fillStyle = hot > 0.8 ? '#fff2b8' : '#ffd070'; g.fillRect(a, v, 1, 1); g.fillStyle = hot > 0.8 ? '#ffb84a' : '#f58a34'; g.fillRect(a, v + 1, 1, 1); g.fillStyle = '#c9461f'; g.fillRect(a, v + 2, 1, 1); }
      g.save(); g.beginPath(); g.rect(x - 60, y - 98, 43, 80); g.clip(); this.draw(cast, x, y, t); g.restore();
    },
    draw(cast, x, y, t) {
      if (this.mode === 'work' && hits < 5 && cast.P.finn_hit0) { let c = clock, i = 0; while (i < FINN.hit.length - 1 && c >= FINN.hit[i][1]) c -= FINN.hit[i++][1]; return cast.blit('finn_hit' + FINN.hit[i][0], x, y, false); }
      if (this.mode === 'work') return cast.idle('finn', x, y, false, t, 2.6);
      cast.draw('finn', w.gait.pose, x, y, t, 2.6, false);
    }
  };
}
