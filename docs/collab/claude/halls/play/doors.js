// 铺门的过场：铺内和街上是两张角度不同的画，所以让人的脚在换画面前后停在屏幕同一点，画面在人身后淡过去。
// 走近铺门时铺内画面先慢慢上移，露出门槛外那一截，换到街上时脚就不用跳了。
import { ROOM, SPOT } from '../../pixel/shop-scene.js';
import { viewScale } from '../../pixel/pixel-shop.js';
import { DOOR, WORLD } from '../../royal/play/scene.js';
import { streetAim } from './pixel-rooms.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
const shopCam = (x, y, vw, vh) => [ROOM.width <= vw ? (ROOM.width - vw) / 2 : clamp(x - vw / 2, 0, ROOM.width - vw), ROOM.height <= vh ? ROOM.height - vh : clamp(y - Math.max(vh * 0.56, Math.min(vh - 14, 150)), 0, ROOM.height - vh)];

export function installDoors({ WorldRenderer: Renderer, WorldEngine: Engine, getWorldState }, { district, front, origin }) {
  const A = document.createElement('canvas'), a = A.getContext('2d'), B = document.createElement('canvas'), b = B.getContext('2d'); let now = null, renderer = null, trans = null, slip = [0, 0], prev = 0;
  const foot = (s, vw, vh) => { if (s.location.area === 'shop') { const [cx, cy] = shopCam(s.location.x, s.location.y, vw, vh); return [s.location.x - cx + slip[0], s.location.y - cy + slip[1]]; } const L = renderer.engine.sim.leader, x = L.x - WORLD[0], y = L.y - WORLD[1], c = district.state().cam || (([cx, cy]) => ({ x: cx, y: cy }))(streetAim(x, y, vw, vh)); return [x - c.x, y - c.y]; };
  // 离门 80 像素以内，镜头慢慢换成门外的取景；最后一段把脚钉在屏幕同一点，跨过门槛时就没有位移
  const want = (s, vw, vh) => { const { x, y } = s.location, u = ease(clamp((y - 396) / 80, 0, 1)) * clamp(1 - (Math.abs(x - SPOT.door[0]) - 50) / 70, 0, 1), [cx, cy] = shopCam(x, y, vw, vh), [sx, sy] = streetAim(...DOOR, vw, vh); return [(DOOR[0] - sx - (SPOT.door[0] - cx)) * u, (DOOR[1] - sy - (y - cy)) * u]; };
  const enter = Engine.prototype.enterArea;
  Engine.prototype.enterArea = function (to, ...args) {
    const s = getWorldState(), from = s.location.area, mine = (from === 'shop' && to === 'overworld') || (from === 'overworld' && to === 'shop'); if (!mine || !renderer) return enter.call(this, to, ...args);
    const { k, vw, vh } = viewScale(renderer.cv), f0 = foot(s, vw, vh); A.width = vw; A.height = vh; a.imageSmoothingEnabled = false; a.drawImage(renderer.cv, 0, 0, vw * k, vh * k, 0, 0, vw, vh);
    const r = enter.call(this, to, ...args); trans = { t: 0, f0, to, calm: !!s.settings.reduceFlash, off: null }; if (to === 'shop') slip = want(getWorldState(), vw, vh); return r;
  };
  const render = Renderer.prototype.render;
  Renderer.prototype.render = function (moving) {
    renderer = this; render.call(this, moving); const s = getWorldState(), t = this.engine.time, dt = clamp(t - prev, 0, 0.05); prev = t; const area = s.location.area; if (area !== 'shop' && !trans) { slip = [0, 0]; now = null; return; }
    const { k, vw, vh } = viewScale(this.cv), calm = !!s.settings.reduceFlash; if (area === 'shop') slip = want(s, vw, vh);
    let ox = area === 'shop' ? slip[0] : 0, oy = area === 'shop' ? slip[1] : 0;
    if (trans) { const f = foot(s, vw, vh); if (!trans.off) trans.off = [trans.f0[0] - f[0], trans.f0[1] - f[1]]; trans.t += dt; const u = calm ? 1 : 1 - ease(clamp(trans.t / 0.45, 0, 1)); ox += trans.off[0] * u; oy += trans.off[1] * u; }
    { const f = foot(s, vw, vh), sl = area === 'shop' ? slip : [0, 0]; now = [f[0] - sl[0] + ox, f[1] - sl[1] + oy]; }
    ox = Math.round(ox); oy = Math.round(oy); const al = trans ? 1 - clamp(trans.t / (trans.calm ? 0.08 : 0.26), 0, 1) : 0, c = this.ctx;
    if (ox || oy) { if (B.width !== vw || B.height !== vh) { B.width = vw; B.height = vh; } b.imageSmoothingEnabled = false; b.drawImage(this.cv, 0, 0, vw * k, vh * k, 0, 0, vw, vh); }
    if (ox || oy || al > 0) { c.save(); c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = false; if (ox || oy) { c.fillStyle = '#1a1018'; c.fillRect(0, 0, vw, vh); c.drawImage(B, ox, oy); if (area === 'shop') sill(c, s, ox, oy, vw, vh); } if (al > 0) { c.globalAlpha = al; c.drawImage(A, 0, 0); } c.restore(); }
    if (trans && trans.t >= 0.45) trans = null;
  };
  // 门槛外就是街：把街面按「脚对脚」的位置垫在铺子下沿，压暗，换画面时正好接上
  const street = new Image(); street.src = front; const shade = 0.6;
  function sill(c, s, ox, oy, vw, vh) { if (!street.complete || !street.naturalWidth) return; const [cx, cy] = shopCam(s.location.x, s.location.y, vw, vh), x = Math.round(SPOT.door[0] - cx + ox - DOOR[0]), y = Math.round(s.location.y - cy + oy - DOOR[1]), top = Math.max(0, Math.round(ROOM.height - cy + oy)), sx = Math.max(0, -x), sy = top - y - origin[1]; if (top >= vh) return; c.save(); c.beginPath(); c.rect(0, top, vw, vh - top); c.clip(); c.drawImage(street, sx, sy, vw, vh - top, Math.max(0, x), top, vw, vh - top); c.fillStyle = `rgba(20,14,28,${shade})`; c.fillRect(0, top, vw, vh - top); c.fillStyle = '#1a1018'; c.fillRect(0, top, vw, 2); c.restore(); }
  return { state: () => ({ trans: trans && { ...trans }, slip: [...slip] }), foot: () => { const { vw, vh } = viewScale(renderer.cv); return now || foot(getWorldState(), vw, vh); }, now: () => now };
}
