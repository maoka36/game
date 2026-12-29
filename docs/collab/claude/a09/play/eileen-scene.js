// 王都广场：艾琳沿固定路线巡逻，走、停、转身、扶剑；三个时刻由事件触发。剑和掌柜都只是样片摆设。
import art from '../cast/eileen/art.png?inline'; import J from '../cast/eileen/art.json'; import old from '../../market/play/art/eileen.png?inline'; import O from '../../market/play/art/eileen.json'; import props from '../cast/props/art.png?inline'; import P from '../cast/props/art.json';
import { createEileen, createGuard } from '../kit/eileen.js';
const load = (src) => Object.assign(new Image(), { src }), A = load(art), W = load(old), X = load(props), eileen = createEileen(A, J);
const ROUTE = [[150, 950, 1.2, 'down'], [372, 950, 0.5, 'side'], [372, 1066, 1.4, 'down', 'eileen.hilt'], [600, 1066, 0.9, 'side'], [372, 1066, 0, null], [372, 950, 0.7, 'up'], [150, 950, 0.4, 'side']], SPEED = 46;
const e = { on: false, x: 0, y: 0, i: 0, wait: 0, armed: false, shield: true, busy: false, guard: createGuard(J.stride), auto: true, n: 0, last: null, meet: null };
// 剑的外部绘制：只认锚点。正式版换成自己的打造剑
export function sword(g, a) { const f = a.kind === 'hip' ? O.frames[`sword_${a.view}${a.sway}`] : P[a.kind === 'tilt' ? 'tilt' : 'up'], im = a.kind === 'hip' ? W : X; if (!f) return; g.save(); g.translate(Math.round(a.x), Math.round(a.y)); if (a.kind === 'tilt') g.scale(-1, 1); g.drawImage(im, f.x, f.y, f.w, f.h, -f.ax, -f.ay, f.w, f.h); g.restore(); }
export const ready = () => Promise.all([A.decode(), W.decode(), X.decode()]);
export function enter(k) { e.on = k === 'street'; e.guard = createGuard(J.stride); Object.assign(e, { x: ROUTE[0][0], y: ROUTE[0][1], i: 0, wait: 0.6, busy: false, meet: null }); }
export function event(id) { if (id === 'eileen.sword') e.pending = true; if (id !== 'eileen.hilt') { e.busy = true; e.guard.look('down'); } }
export function step(dt, S, stage) {
  if (!e.on) return; const act = stage.playing('eileen'); e.guard.tick(dt);
  if (e.pending && act?.name === 'first-grip' && act.t > 4) { e.armed = true; e.pending = false; }
  if (act) { e.busy = true; e.guard.rest(dt); if (e.guard.dir !== 'down' && !e.guard.walking) e.guard.look('down'); return; }
  if (e.busy) { e.busy = false; if (e.pending) { e.armed = true; e.pending = false; } e.wait = Math.max(e.wait, 0.5); }
  if (e.wait > 0 || !e.auto) { e.guard.rest(dt); if (e.auto && !e.guard.walking) e.wait -= dt; return; }
  const n = (e.i + 1) % ROUTE.length, [tx, ty, wait, , ev] = ROUTE[n], dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy), v = SPEED * dt;
  if (d <= v) { e.x = tx; e.y = ty; if (d) e.guard.move(dx, dy); e.i = n; e.wait = wait; const face = ROUTE[n][3]; if (wait && face === 'down') e.guard.look('down'); if (ev && e.armed) stage.trigger(ev, { present: ['eileen'] }); } else { e.x += dx / d * v; e.y += dy / d * v; e.guard.move(dx / d * v, dy / d * v); }
}
export const look = (S) => (e.on ? [e.x, e.y - 62] : null);
export function actors(S, stage, g, Q) { if (e.on) Q.push({ id: 'eileen', x: e.x, y: e.y, fn: (x, y) => { const gait = e.guard.gait; e.last = eileen.draw(g, x, y, { gait, pose: stage.pose('eileen', { walking: gait.phase != null || gait.view !== 'down' }), t: S.t, calm: S.calm, armed: e.armed, shield: e.shield, sword }); } }); }
export const buttons = (ctx) => { const go = (id, o) => { const { fire, S } = ctx(); S.focus = 'eileen'; fire(id, { present: ['eileen', 'smith'], ...o }); };
  return [['第一次握到新剑', () => { e.armed = false; go('eileen.sword'); }], ['认出炉印', () => { e.armed = true; go('eileen.mark'); }], ['平常扶剑', () => { e.armed = true; go('eileen.hilt'); }], ['再次遇到掌柜', () => go('player.again', { who: 'eileen' })], ['停下 / 继续走', () => { e.auto = !e.auto; }], ['有剑 / 没剑', () => { e.armed = !e.armed; }], ['有盾 / 没盾', () => { e.shield = !e.shield; }]]; };
export const state = e, kit = { eileen, sword, createGuard, J };
// ── 自检：只看结果，不看实现
export function selfTest(T) {
  const R = [], ok = (c, t, x) => R.push([!!c, t, x]), c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d', { willReadFrequently: true });
  const shot = (gait, o = {}) => { g.clearRect(0, 0, 200, 200); const r = eileen.draw(g, 100, 170, { gait, t: 0.5, calm: true, armed: true, sword, ...o }); return { r, d: g.getImageData(0, 0, 200, 200).data }; }, diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++; return n; }, same = (a, b, x, y) => [0, 1, 2, 3].every((k) => a[(y * 200 + x) * 4 + k] === b[(y * 200 + x) * 4 + k]);
  T.S.manual = true; T.enter('street'); T.S.mode = 'new';
  // 走满一整圈：步子只跟距离走；每个朝向至少停留 4 帧；转身经过四分之三
  { let run = 1, short = 0, prev = null, slip = 0, turns = 0, px = e.x, py = e.y, ph = null; const seen = new Set(); for (let i = 0; i < 60 * 34; i++) { T.step(1 / 60); const q = e.guard.gait, k = q.view + (q.flip ? '>' : ''); seen.add(k); if (k === prev) run++; else { if (prev && run < 4) short++; if (q.view === 'turn') turns++; run = 1; prev = k; } const d = Math.hypot(e.x - px, e.y - py); if (q.phase != null && ph != null && d > 0) { let a = q.phase - ph; if (a < -0.5) a++; if (Math.abs(a * J.stride - d) > 0.05) slip++; } ph = d > 0 ? q.phase : null; px = e.x; py = e.y; }
    ok(['side', 'side>', 'down', 'up', 'turn', 'turn>'].every((k) => seen.has(k)), '一圈里左右侧面、正面、背面、两种四分之三都走到', [...seen].join(' ')); ok(!short, '没有朝向一闪而过', short); ok(turns >= 4, '转身经过四分之三', turns + ' 次'); ok(slip <= 2, '步子只跟走过的距离', slip + ' 帧例外'); }
  // 停步：先并脚，再晃披风，最后站定
  { const G = createGuard(J.stride); G.look('side', false); for (let i = 0; i < 20; i++) G.tick(0.05); for (let i = 0; i < 40; i++) G.move(-0.8, 0); const s = []; for (let i = 0; i < 60; i++) { G.rest(1 / 60); const q = G.gait, k = q.phase != null ? '走' : q.stop != null ? '停' + q.stop : '站'; if (s.at(-1) !== k) s.push(k); } ok(s.join('') === '走停0停1站', '停步顺序：并脚 → 披风晃两下 → 站定', s.join(' → ')); }
  // 遮挡
  const base = { phase: null, stop: null }, L = shot({ view: 'side', flip: false, ...base }), Lr = shot({ view: 'side', flip: true, ...base }), pos = (r, a, b) => r.drawn.indexOf(a) < r.drawn.indexOf(b);
  ok(pos(L.r, 'body', 'shield') && pos(Lr.r, 'shield', 'body'), '朝左盾在身前，朝右盾在身后'); const sh = (f) => diff(shot({ view: 'side', flip: f, ...base }).d, shot({ view: 'side', flip: f, ...base }, { shield: false }).d); ok(sh(false) > sh(true) * 1.5, '朝右时盾大半被身体挡住', `露出 ${sh(false)} / ${sh(true)} 像素`);
  ok(pos(shot({ view: 'up', flip: false, ...base }).r, 'shield', 'body'), '背面：盾和剑在身后');
  { const G = { view: 'down', flip: false, ...base }, a = shot(G, { pose: { arm: 'hilt', sword: 'hip' } }), b = shot(G, { pose: { arm: 'hilt', sword: 'hip' }, armed: false }), [hx, hy] = J.hand.hilt.map(Math.round); let n = 0; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) n += same(a.d, b.d, 100 + hx + x, 170 + hy + y) ? 1 : 0; ok(n >= 20, '扶剑：手盖在剑柄上', `手心 25 格里 ${n} 格是手`); ok(diff(a.d, b.d) > 60, '扶剑时剑还看得见', diff(a.d, b.d) + ' 像素'); ok(Math.hypot(J.hand.hilt[0] - a.r.hip[0] + 5, J.hand.hilt[1] - a.r.hip[1] + 5) < 4, '手和剑柄对得上', `手 ${J.hand.hilt} / 护手 ${a.r.hip}`); }
  { let n = 0, bad = 0; const cnt = () => n++; for (const [view, flip] of [['side', false], ['side', true], ['down', false], ['up', false], ['turn', false], ['turn', true]]) for (const phase of view === 'turn' ? [null] : [null, 0, 0.3, 0.6]) { n = 0; eileen.draw(g, 100, 170, { gait: { view, flip, phase, stop: null }, armed: true, sword: cnt }); if (n !== 1) bad++; n = 0; eileen.draw(g, 100, 170, { gait: { view, flip, phase, stop: null }, armed: false, sword: cnt }); if (n) bad++; } ok(!bad, '有剑只画一次，没剑一次不画', bad); }
  // 三个时刻都演完，回到巡逻
  for (const [name, id, sec] of [['第一次握剑', 'eileen.sword', 6.3], ['认出炉印', 'eileen.mark', 5.4], ['再次遇到', 'player.again', 1.6]]) { T.enter('street'); e.armed = id !== 'eileen.sword'; for (let i = 0; i < 150; i++) T.step(1 / 60); T.fire(id, { present: ['eileen'], who: 'eileen' }); const arms = new Set(), x0 = [e.x, e.y]; for (let i = 0; i < sec * 60 - 6; i++) { T.step(1 / 60); arms.add(T.stage.pose('eileen').arm || '垂手'); } const still = Math.hypot(e.x - x0[0], e.y - x0[1]) < 1; for (let i = 0; i < 260; i++) T.step(1 / 60); ok(still && e.armed && !T.stage.playing('eileen') && Math.hypot(e.x - x0[0], e.y - x0[1]) > 5, `${name}：站住演完，再接着巡逻`, [...arms].join(' → ')); }
  { T.enter('street'); T.stage.leave(); const a = T.fire('eileen.mark', { key: 'sword-1', present: ['eileen'] }), b = T.fire('eileen.mark', { key: 'sword-1', present: ['eileen'] }); ok(a === 1 && b === 0, '同一把剑只认一次', `${a} / ${b}`); T.stage.reset(); }
  { const G = { view: 'down', flip: false, ...base }; ok(!diff(shot(G, { t: 1 }).d, shot(G, { t: 7.7 }).d), '减少动态：站着完全不动'); }
  T.enter('street'); T.S.manual = false; return R;
}
