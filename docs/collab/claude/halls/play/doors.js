// 铺门的过场：铺内和街上是两张角度不同的画，所以让人的脚在换画面前后停在屏幕同一点，画面在人身后淡过去。
// 走近铺门时铺内画面先慢慢上移，露出门槛外那一截，换到街上时脚就不用跳了。
import { ROOM, SPOT } from '../../pixel/shop-scene.js';
import { viewScale } from '../../pixel/pixel-shop.js';
import { DOOR, WORLD } from '../../royal/play/scene.js';
import { streetAim } from './pixel-rooms.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
const shopCam = (x, y, vw, vh) => [ROOM.width <= vw ? (ROOM.width - vw) / 2 : clamp(x - vw / 2, 0, ROOM.width - vw), ROOM.height <= vh ? ROOM.height - vh : clamp(y - Math.max(vh * 0.56, Math.min(vh - 14, 150)), 0, ROOM.height - vh)];

export function installDoors({ WorldRenderer: Renderer, WorldEngine: Engine, getWorldState }, { district }) {
  const A = document.createElement('canvas'), a = A.getContext('2d'), B = document.createElement('canvas'), b = B.getContext('2d'); let now = null, renderer = null, trans = null, slip = [0, 0], prev = 0;
  const foot = (s, vw, vh) => { if (s.location.area === 'shop') { const [cx, cy] = shopCam(s.location.x, s.location.y, vw, vh); return [s.location.x - cx + slip[0], s.location.y - cy + slip[1]]; } const L = renderer.engine.sim.leader, x = L.x - WORLD[0], y = L.y - WORLD[1], c = district.state().cam || (([cx, cy]) => ({ x: cx, y: cy }))(streetAim(x, y, vw, vh)); return [x - c.x, y - c.y]; };
  // 走到门边时，铺内画面该挪多少，才能和门外的取景接上
  const want = (s, vw, vh) => { const u = ease(clamp((s.location.y - 432) / 78, 0, 1)) * clamp(1 - (Math.abs(s.location.x - SPOT.door[0]) - 50) / 70, 0, 1), [cx, cy] = shopCam(SPOT.door[0], 516, vw, vh), [sx, sy] = streetAim(...DOOR, vw, vh); return [(DOOR[0] - sx - (SPOT.door[0] - cx)) * u, (DOOR[1] - sy - (516 - cy)) * u]; };
  const enter = Engine.prototype.enterArea;
  Engine.prototype.enterArea = function (to, ...args) {
    const s = getWorldState(), from = s.location.area, mine = (from === 'shop' && to === 'overworld') || (from === 'overworld' && to === 'shop'); if (!mine || !renderer) return enter.call(this, to, ...args);
    const { k, vw, vh } = viewScale(renderer.cv), f0 = foot(s, vw, vh); A.width = vw; A.height = vh; a.imageSmoothingEnabled = false; a.drawImage(renderer.cv, 0, 0, vw * k, vh * k, 0, 0, vw, vh);
    const r = enter.call(this, to, ...args); trans = { t: 0, f0, to, calm: !!s.settings.reduceFlash, off: null }; if (to === 'shop') slip = want(getWorldState(), vw, vh); return r;
  };
  const render = Renderer.prototype.render;
  Renderer.prototype.render = function (moving) {
    renderer = this; render.call(this, moving); const s = getWorldState(), t = this.engine.time, dt = clamp(t - prev, 0, 0.05); prev = t; const area = s.location.area; if (area !== 'shop' && !trans) { slip = [0, 0]; now = null; return; }
    const { k, vw, vh } = viewScale(this.cv), calm = !!s.settings.reduceFlash; if (area === 'shop') { const w = want(s, vw, vh), e = calm ? 1 : 1 - Math.exp(-dt * 9); slip = [slip[0] + (w[0] - slip[0]) * e, slip[1] + (w[1] - slip[1]) * e]; }
    let ox = area === 'shop' ? slip[0] : 0, oy = area === 'shop' ? slip[1] : 0;
    if (trans) { const f = foot(s, vw, vh); if (!trans.off) trans.off = [trans.f0[0] - f[0], trans.f0[1] - f[1]]; trans.t += dt; const u = calm ? 1 : 1 - ease(clamp(trans.t / 0.45, 0, 1)); ox += trans.off[0] * u; oy += trans.off[1] * u; }
    { const f = foot(s, vw, vh), sl = area === 'shop' ? slip : [0, 0]; now = [f[0] - sl[0] + ox, f[1] - sl[1] + oy]; }
    ox = Math.round(ox); oy = Math.round(oy); const al = trans ? 1 - clamp(trans.t / (trans.calm ? 0.08 : 0.26), 0, 1) : 0, c = this.ctx;
    if (ox || oy) { if (B.width !== vw || B.height !== vh) { B.width = vw; B.height = vh; } b.imageSmoothingEnabled = false; b.drawImage(this.cv, 0, 0, vw * k, vh * k, 0, 0, vw, vh); }
    if (ox || oy || al > 0) { c.save(); c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = false; if (ox || oy) { c.fillStyle = '#1a1018'; c.fillRect(0, 0, vw, vh); c.drawImage(B, ox, oy); if (area === 'shop') sill(c, s, ox, oy, vw, vh); } if (al > 0) { c.globalAlpha = al; c.drawImage(A, 0, 0); } c.restore(); }
    if (trans && trans.t >= 0.45) trans = null;
  };
  // 门槛外的一小截石板：告诉你往下走是街上
  function sill(c, s, ox, oy, vw, vh) { const [cx, cy] = shopCam(s.location.x, s.location.y, vw, vh), x = Math.round(SPOT.door[0] - cx + ox), y = Math.round(ROOM.height - cy + oy), rows = ['#4a4658', '#403c50', '#363246', '#2c283a', '#241f30', '#1e1826']; rows.forEach((q, i) => { const w = 78 + i * 5, h = 13; c.fillStyle = q; c.fillRect(x - w, y + i * h, w * 2, h); c.fillStyle = 'rgba(16,10,22,.55)'; c.fillRect(x - w, y + i * h + h - 1, w * 2, 1); for (let j = -w + ((i % 2) ? 18 : 0); j < w; j += 36) c.fillRect(x + j, y + i * h, 1, h); }); }
  return { state: () => ({ trans: trans && { ...trans }, slip: [...slip] }), foot: () => { const { vw, vh } = viewScale(renderer.cv); return now || foot(getWorldState(), vw, vh); }, now: () => now };
}
