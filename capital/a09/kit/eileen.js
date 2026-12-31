// 艾琳（二号短发）的绘制层。图里没有剑：每一帧给锚点，剑由 sword(g, {...}) 画；盾是单独一层。只读，不碰巡逻、订单、存档。
//   const e = createEileen(img, json);  e.draw(g, x, y, { gait, pose, t, calm, armed, sword })
//   gait 来自 createGuard()：{ view, flip, phase|null, stop }；pose 来自 stage.pose('eileen', { walking })
// 扶剑时剑柄会被往手里带 3 像素。先画的在后面。近、远说的是离镜头。朝左时近侧是左手（持盾）；朝右整张翻转，近侧变成右手，盾和剑退到身后。
import { drawProfile } from './profile.js';
export const ORDER = {
  left: ['far:r', 'body', 'sword', 'near:l', 'shield'], right: ['shield', 'far:l', 'sword', 'body', 'near:r'],
  down: ['body', 'sword', 'l', 'shield', 'r'], up: ['shield', 'sword', 'l', 'r', 'body'],
  turnleft: ['body', 'sword', 'shield'], turnright: ['shield', 'sword', 'body'],
  hilt: ['body', 'sword', 'l', 'shield', 'arm'], hold: ['body', 'l', 'shield', 'blade', 'arm'], salute: ['body', 'sword', 'l', 'shield', 'arm']   // 正面手势：右手永远最前
};
const NEXT = { corner: 'smile', press: 'calm', breath: 'calm', soft: 'calm', up: 'calm', knit: 'calm', down: 'calm', left: 'calm', right: 'calm', wide: 'calm' };
export function createEileen(img, J) {
  const F = J.frames, N = J.steps, cache = new Map(), slot = (T, n) => { for (let i = 0; i < 3 && n != null; i++) { if (n in T) return T[n]; n = NEXT[n]; } return T.calm || 0; };
  // 身体这一层先把脸拼好；头随 bob 整格移动
  function body(name, view, face, bob) {
    const id = `${name}|${face?.brow || ''},${face?.eyes || ''},${face?.mouth || ''}`, hit = cache.get(id); if (hit) return hit; const f = F[name], c = document.createElement('canvas'); c.width = f.w; c.height = f.h; const g = c.getContext('2d'); g.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    const V = J.views[view]; if (V) for (const s of ['brow', 'eyes', 'mouth']) { const r = slot(V[s], face?.[s]); if (r) g.drawImage(img, r.x, r.y, r.w, r.h, f.ax - r.ax, f.ay - r.ay + bob, r.w, r.h); }
    if (view==='side') {
      const anchor=V.mouth.smile;
      drawProfile(g,'eileen_side',f.ax,f.ay+bob,{dx:-anchor.ax,dy:-anchor.ay},face?.mouth);
    }
    const o = { c, ...f }; if (cache.size > 500) cache.clear(); cache.set(id, o); return o;
  }
  function draw(g, x, y, { gait, pose = {}, t = 0, calm = false, armed = false, shield = true, sword = null } = {}) {
    const { view, flip, phase, stop } = gait, walk = phase != null, i = walk ? Math.floor(phase * N + 1e-6) % N : 0, A = walk ? J.walk[view][i] : J.still[view] || {}, bob = walk ? A.bob : 0, turn = view === 'turn';
    const br = (d) => (!walk && !turn && !calm && Math.sin((t - d) * 1.9) > 0.3 ? 1 : 0), dc = walk || turn ? 0 : (pose.chest || 0) + br(0), dh = walk || turn ? 0 : (pose.chest || 0) + (pose.head?.[1] || 0) + br(0.16), hx = walk || turn ? 0 : pose.head?.[0] || 0;
    const gest = view === 'down' && !walk && pose.arm && F['arm_' + pose.arm] ? pose.arm : null, face = { ...(typeof pose.face === 'object' ? pose.face : null) }; if (!calm && !walk && (t + 1.1) % 4.4 < 0.13) face.eyes = 'shut';
    const base = walk ? view + i : stop != null && F[`${view}_stop${stop}`] && !calm ? `${view}_stop${stop}` : view, mode = (typeof pose.extra === 'string' && pose.extra) || null, held = pose.sword || 'hip', key = gest && ORDER[gest] ? gest : gest ? (held === 'hand' ? 'hold' : 'hilt') : view === 'side' ? (flip ? 'right' : 'left') : turn ? (flip ? 'turnright' : 'turnleft') : view, order = ORDER[key];
    g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1);
    const put = (n, dx = 0, dy = 0) => { const f = F[n]; if (f) g.drawImage(img, f.x, f.y, f.w, f.h, Math.round(dx - f.ax), Math.round(dy - f.ay), f.w, f.h); };
    const sway = walk && !calm ? 1 + Math.round(Math.sin(phase * Math.PI * 4 - 0.8) * 0.9) : 1, hip = J.hip[view], out = { drawn: [], hand: null, hip: null };
    for (const L of order) { out.drawn.push(L);
      if (L === 'body') { const b = body(base, view, face, bob); if (!dc && !dh && !hx) g.drawImage(b.c, -b.ax, -b.ay); else { const part = (a, z, dx, dy) => { const y0 = Math.max(0, a + b.ay), y1 = Math.min(b.h, z + b.ay); if (y1 > y0) g.drawImage(b.c, 0, y0, b.w, y1 - y0, dx - b.ax, y0 - b.ay + dy, b.w, y1 - y0); }; part(-59, 40, 0, 0); part(-83, -59 + (dc < 0 ? 1 : 0), 0, dc); part(-200, -83 + Math.max(0, dc - dh), hx, dh); } }
      else if (L === 'l' || L === 'r') put(base.replace(/_stop\d/, '') + '_' + L, 0, dc);
      else if (L.includes(':')) put(base.replace(/_stop\d/, '') + '_' + (L[0] === 'n' ? 'n' : 'f') + L.at(-1), 0, dc);
      else if (L === 'shield') { if (!shield) continue; const kind = turn ? (flip ? 'far' : 'guard') : view === 'side' ? (flip ? 'far' : 'side') : view, at = turn ? (flip ? [-15, -50] : [17, -49]) : view === 'side' ? (flip ? A.fl : A.nl) : A.l, off = turn ? [0, 0] : view === 'side' ? (flip ? [-9, 2] : [3, 4]) : view === 'down' ? [2, 5] : [-9, 5]; put('shield_' + kind, at[0] + off[0], at[1] + off[1] + dc); }
      else if (L === 'arm') put('arm_' + gest, 0, dc);
      else if (L === 'sword') { if (!armed || !sword || held !== 'hip') continue; const pull = key === 'hilt' && gest === 'hilt' ? 3 : 0; out.hip = [hip[0] - pull, hip[1] + bob - (pull ? 1 : 0)]; sword(g, { kind: 'hip', view: view === 'up' ? 'up' : 'side', x: out.hip[0], y: out.hip[1], sway, back: key === 'right' || key === 'turnright' || view === 'up' }); }
      else if (L === 'blade') { if (!sword || held === 'none') continue; const h = J.hand.hold; out.hand = [h[0], h[1] + dc]; sword(g, { kind: held === 'tilt' ? 'tilt' : 'hand', view: 'front', x: h[0], y: h[1] + dc, sway: 1 }); }
    }
    g.restore(); return out;
  }
  return { draw, frames: F, json: J, clear: () => cache.clear() };
}
// 步态：只认走了多远。转身按 侧 → 四分之三 → 正 → 四分之三 → 侧 过渡；停下时先并脚，再让披风晃一下
const RING = [['side', false], ['turn', false], ['down', false], ['turn', true], ['side', true]];
export function createGuard(stride = 50) {
  let dir = 'down', flip = false, phase = 0, walking = false, still = 9, hold = 0; const queue = []; const HOLD = 0.075;
  const at = () => (dir === 'side' ? (flip ? 4 : 0) : dir === 'down' ? 2 : -1);
  const face = (d, f) => { if (d === dir && (d !== 'side' || f === flip)) return; const a = at(); dir = d; flip = d === 'side' ? f : false; const b = at(); queue.length = 0; if (a >= 0 && b >= 0) for (let i = a + Math.sign(b - a); i !== b; i += Math.sign(b - a)) queue.push(RING[i]); else if (a >= 0 && a !== 2) queue.length = 0; hold = queue.length ? HOLD : 0; };
  return {
    // dx、dy：这一帧实际走出的像素
    move(dx, dy) { const d = Math.hypot(dx, dy); if (d < 1e-3) return; const side = Math.abs(dx) > Math.abs(dy) * (dir === 'side' ? 0.78 : 1.05); face(side ? 'side' : dy < 0 ? 'up' : 'down', dx > 0); if (!walking && still > 0.12) phase = phase < 0.5 ? 0.25 : 0.75; walking = true; still = 0; phase = (phase + d / stride) % 1; },
    rest(dt) { if (!walking) { still += dt; return; } const goal = phase < 0.5 ? 0.25 : 0.75, d = goal - phase, s = dt * 2.2; if (Math.abs(d) <= s) { phase = goal; walking = false; still = 0; } else phase += Math.sign(d) * s; },
    tick(dt) { if (queue.length && (hold -= dt) <= 0) { queue.shift(); hold += HOLD; } },
    look(d, right = false) { face(d, right); }, halt() { walking = false; queue.length = 0; still = 9; },
    get settled() { return !walking && !queue.length && still > 0.3; }, get walking() { return walking; }, get dir() { return dir; },
    get gait() { const q = queue[0]; return { view: q ? q[0] : dir, flip: q ? q[1] : flip, phase: q && q[0] === 'turn' ? null : walking ? phase : null, stop: walking || q ? null : still < 0.13 ? 0 : still < 0.27 ? 1 : null }; }
  };
}
