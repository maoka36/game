// 动作库：常用动作写一次，全剧按名字叫。
//   const M = createMoves({ until, calm, sound })            until：外面的时钟，过一帧叫一次，返回 true 就结束
//   await M.act(finn, 'nod')                                  谁、做什么；等它做完
//   await M.act(nora, 'knock', { times: 2, on: { hit: () => snd.knock() } })
//   await M.act(bran, 'point', { to: [968, 168], stay: true })  指着世界里的一点，做完不收手
//   await M.rest(bran)                                        收手、收表情，回到平常
// 演员只要有 who、x、y、view()（返回 { dir, flip }）和一个可写的 fx。画的时候把 fx 交给 dress()。
import { armOf, cutter, drawArm, spot } from './arm.js';

// 每个动作：keys 是 [秒, 样子]。样子里 head / chest / dy / dx / face 到点就换；hand 会从上一处平滑移过去。
// hand 用 arm.js 里的位置名，'to' 表示伸向调用时给的那一点。do 是到点要发的信号。still 是「减少动态」时只摆的那一格。
export const MOVES = {
  nod: { zh: '点头', keys: [[0, { head: [0, 2] }], [0.17, { head: [0, 0] }], [0.27, { head: [0, 1] }], [0.4, { head: null }]], still: 0 },
  shake: { zh: '摇头', keys: [[0, { head: [-1, 0] }], [0.15, { head: [1, 0] }], [0.3, { head: [-1, 0] }], [0.45, { head: [0, 0] }], [0.55, { head: null }]], still: 0 },
  bow: { zh: '低头', keys: [[0, { head: [0, 1], face: { eyes: 'down' } }], [0.12, { head: [0, 2], chest: 1 }], [0.7, {}]], still: 1 },
  lookUp: { zh: '抬头看', keys: [[0, { head: [0, -1], face: { brow: 'up', eyes: 'up' } }], [0.7, {}]], still: 0 },
  glance: { zh: '用眼睛看过去', keys: [[0, { face: { eyes: 'left' } }], [0.6, {}]], still: 0 },
  startle: { zh: '一惊', keys: [[0, { dy: -3, chest: -1, face: 'oh' }], [0.09, { dy: -1 }], [0.16, { dy: 0, head: [0, -1] }], [0.5, { chest: 0 }]], still: 2 },
  sigh: { zh: '叹气', keys: [[0, { chest: -1, head: [0, -1] }], [0.35, { chest: 1, head: [0, 1], face: { eyes: 'down' } }], [1.0, {}]], still: 1 },
  laugh: { zh: '笑出来', keys: [[0, { face: 'grin', chest: -1 }], [0.12, { chest: 0 }], [0.24, { chest: -1 }], [0.36, { chest: 0 }], [0.8, {}]], still: 0 },
  think: { zh: '托下巴想', keys: [[0, { hand: 'chest' }], [0.22, { hand: 'chin', head: [0, 1], face: { brow: 'knit', eyes: 'up' } }], [1.0, {}]], still: 1 },
  wave: { zh: '招手', open: 'palm', keys: [[0, { hand: 'front' }], [0.2, { hand: 'high' }], [0.34, { hand: [0.62, -0.74] }], [0.48, { hand: 'high' }], [0.62, { hand: [0.62, -0.74] }], [0.76, { hand: 'high' }], [0.9, {}]], still: 1 },
  beckon: { zh: '招呼过来', open: 'palm', keys: [[0, { hand: 'front' }], [0.2, { hand: [0.8, -0.3] }], [0.36, { hand: [0.4, -0.35] }], [0.52, { hand: [0.8, -0.3] }], [0.68, { hand: [0.4, -0.35] }], [0.8, {}]], still: 1 },
  point: { zh: '指', open: 'point', keys: [[0, { hand: 'chest' }], [0.2, { hand: 'to' }], [0.8, {}]], still: 1 },
  touch: { zh: '伸手碰', keys: [[0, { hand: 'chest' }], [0.24, { hand: 'to', do: 'hit' }], [0.6, {}]], still: 1 },
  knock: { zh: '敲门', beat: true, keys: [[0, { hand: 'draw' }], [0.12, { hand: 'to', do: 'hit' }], [0.2, { hand: 'draw' }], [0.3, {}]], still: 1 },
  strike: { zh: '抡锤', beat: true, keys: [[0, { hand: 'draw', tip: 0.95 }], [0.3, { tip: 0.95 }], [0.37, { hand: 'to', tip: 0, do: 'hit' }], [0.6, {}]], still: 2 },
  give: { zh: '递出去', keys: [[0, { hand: 'chest' }], [0.32, { hand: 'to', do: 'reach' }], [0.4, {}]], still: 1 },
  take: { zh: '接过来', keys: [[0, { hand: 'chest' }], [0.3, { hand: 'to', do: 'reach' }], [0.4, {}]], still: 1 },
  stow: { zh: '手里的东西就近收好', keys: [[0, { hand: 'chest' }], [0.26, { hand: 'belt', do: 'gone', head: [0, 1] }], [0.46, { head: null }]], still: 1 },
  tuck: { zh: '收进腰间或怀里', keys: [[0, { hand: 'front' }], [0.2, { hand: 'chest' }], [0.42, { hand: 'belt', do: 'gone', head: [0, 1] }], [0.62, { head: null }]], still: 2 },
  heart: { zh: '手按胸口', keys: [[0, { hand: 'chest' }], [0.22, { hand: 'heart', head: [0, 1] }], [0.8, {}]], still: 1 },
};
const clamp = k => Math.max(0, Math.min(1, k)), ease = k => k * k * (3 - 2 * k), mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], face = (a, b) => (b == null ? a : typeof b === 'string' ? b : { ...(typeof a === 'object' ? a : {}), ...b });

export function createMoves({ until, calm = false } = {}) {
  const live = new Map();       // 谁正在做哪个；同一个人再叫一个动作，前一个马上让位
  const dirOf = a => a.view();
  // 世界里的一点换成这个人图上的坐标
  const local = (a, [x, y]) => { const v = dirOf(a); return [(x - a.x) * (v.flip ? -1 : 1), y - a.y]; };
  // 指哪边就用哪边的手；侧身只有朝前的那只
  function side(a, to) { const v = dirOf(a); return v.dir === 'side' || !to ? a.fx?.side || 'R' : local(a, to)[0] < 0 ? 'L' : 'R'; }
  function act(a, name, { to = null, times = 1, speed = 1, stay = false, on = {}, face: f, hold, angle = 0, side: s } = {}) {
    const m = MOVES[name]; if (!m) throw new Error('动作库里没有：' + name);
    const v = dirOf(a), S = s || side(a, to), old = a.fx || {}, L = armOf(a.who, v.dir, S), here = old.hand && old.side === S ? old.hand : L && spot(a.who, v.dir, S, 'rest'), goal = to ? local(a, to) : L && spot(a.who, v.dir, S, 'offer');
    const busy = old.hand && old.side === S;      // 手已经伸着，就从那儿接着动，不先缩回胸前
    const place = q => (!L ? null : q === 'chest' && busy && m.keys[0][1].hand === 'chest' ? here : q === 'to' ? goal : q === 'draw' ? mix(goal, L.at, 0.42) : spot(a.who, v.dir, S, q)), token = {}; live.set(a, token);
    const fx = a.fx = { ...old, side: S, open: m.open || null, ...(hold !== undefined ? { hold } : {}), angle: angle || old.angle || 0, tip: 0 }; if (f) fx.face = f;
    const put = k => { for (const q of ['head', 'chest', 'dy', 'dx']) if (q in k) fx[q] = k[q]; if (k.face && !f) fx.face = face(fx.face, k.face); };
    const done = () => { if (live.get(a) !== token) return; live.delete(a); if (!stay && !m.beat) rest(a, { quick: calm }); };
    const keys = m.keys, end = keys.at(-1)[0];
    // 减少动态：只摆出最能看懂的那一格，信号照发
    if (calm) { put(keys[m.still][1]); const q = keys.slice(0, m.still + 1).reverse().find(k => k[1].hand); if (q && L) fx.hand = place(q[1].hand); for (let n = 0; n < times; n++) for (const [, k] of keys) if (k.do) on[k.do]?.(n); let k = 0; return until(dt => (k += dt) >= Math.min(0.6, end)).then(done); }
    const lead = keys[0][1].hand && L ? 0.14 : 0, when = k => k[0] + lead; let t = 0, i = 0, n = 0, from = here, tip = 0; if (L && keys.some(k => k[1].hand)) fx.hand = here;
    return until(dt => {
      if (live.get(a) !== token) return true; t += dt * speed;
      for (;;) {           // 第 i 格的手要在这一格的时刻到位，从上一格的时刻开始走；落锤、敲门越走越快
        const [, k] = keys[i], t0 = i ? when(keys[i - 1]) : 0, t1 = when(keys[i]), u = t1 > t0 ? clamp((t - t0) / (t1 - t0)) : 1, q = k.do === 'hit' ? u * u : ease(u);
        if (k.hand && L) fx.hand = mix(from, place(k.hand), q); if (k.tip != null) fx.tip = tip + (k.tip - tip) * q;
        if (t < t1) return false;
        put(k); if (k.do) on[k.do]?.(n); from = fx.hand; tip = fx.tip;
        if (++i >= keys.length) { if (++n >= times) return true; t -= t1; i = 0; }
      }
    }).then(done);
  }
  // 收回来：手放下，头和身子回正。表情由导演另给，不在这里乱改
  function rest(a, { quick = false, keep = [] } = {}) {
    const fx = a.fx; if (!fx) return Promise.resolve(); const v = dirOf(a), from = fx.hand, token = {}; live.set(a, token); fx.head = null; fx.chest = 0; fx.dy = 0; fx.dx = 0; if (!keep.includes('face')) fx.face = null;
    const end = () => { if (live.get(a) === token) { live.delete(a); a.fx = null; } }; if (!from || quick || !armOf(a.who, v.dir, fx.side) || fx.hold) { if (fx.hold) { live.delete(a); return Promise.resolve(); } end(); return Promise.resolve(); }
    const goal = spot(a.who, v.dir, fx.side, 'rest'); let k = 0; return until(dt => { if (live.get(a) !== token) return true; k = Math.min(1, k + dt / 0.18); fx.hand = mix(from, goal, ease(k)); return k >= 1; }).then(end);
  }
  // 直接摆好一个姿势，不演过程（切镜头用）
  function set(a, o) { live.delete(a); a.fx = o ? { side: 'R', angle: 0, tip: 0, ...o } : null; if (a.fx && typeof a.fx.hand === 'string') a.fx.hand = spot(a.who, dirOf(a).dir, a.fx.side, a.fx.hand); if (a.fx?.to) a.fx.hand = local(a, a.fx.to); return a; }
  // 两个人递一件东西：手先碰到一起，东西才换手，两边再各自收回
  async function hand(a, b, hold, { angle = -0.5, turn = 0.5, high = 0.52, on = {} } = {}) {
    const at = [(a.x + b.x) / 2, (a.y + b.y) / 2 - 46 - (high - 0.52) * 60]; await Promise.all([act(a, 'give', { to: at, stay: true, hold, angle }), act(b, 'take', { to: at, stay: true })]);
    a.fx.hold = null; b.fx.hold = hold; b.fx.angle = turn; on.swap?.(); let k = 0; await until(dt => (k += dt) > (calm ? 0.05 : 0.12)); await rest(a);
  }
  return { act, rest, set, hand, busy: a => live.has(a), names: () => Object.keys(MOVES), clear: a => { if (a) { live.delete(a); a.fx = null; } else live.clear(); } };
}
// 画的时候：把 fx 变成 figure.draw 的参数，再补上手臂。paint(opts) 是原来画人的那一句
export function dress(g, a, x, y, dir, flip, paint, { walking = false } = {}) {
  const f = a.fx; if (!f || walking) { paint({}); return; } const arm = f.hand && armOf(a.who, dir, f.side), X = x + (f.dx || 0), Y = y + (f.dy || 0), o = { face: f.face || undefined, head: f.head || null, chest: f.chest || 0, dx: f.dx || 0, dy: f.dy || 0, cut: arm ? cutter(a.who, dir, f.side) : null };
  const limb = () => arm && drawArm(g, a.who, dir, X, Y, { side: f.side, hand: f.hand, flip, open: f.open, hold: f.hold, angle: (f.angle || 0) + (f.tip || 0), lift: f.chest || 0 });
  // 侧身伸的是远处那只手；背对我们、手又收在身前时，也该被身子挡住
  if (dir === 'side' || (dir === 'up' && arm && Math.abs(f.hand[0]) < Math.abs(arm.at[0]) - 1)) { limb(); paint(o); } else { paint(o); limb(); }
}
