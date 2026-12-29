// 第九批样片：真实素材、真实尺寸。按钮发的就是 kit/events.js 里的事件 ID。
import people from '../../pixel/art/people.png?inline'; import P1 from '../../pixel/art/people.json'; import folk from '../../royal/play/art/folk.png?inline'; import P2 from '../../royal/play/art/folk.json'; import halls from '../../halls/play/art/people.png?inline'; import P3 from '../../halls/play/art/people.json'; import town from '../../market/play/art/town.png?inline'; import P4 from '../../market/play/art/town.json';
import facesPng from '../../faces/play/art/faces.png?inline'; import faces from '../../faces/play/art/faces.json';
import smithPng from '../cast/smith/art.png?inline'; import smithJ from '../cast/smith/art.json'; import branPng from '../cast/bran/art.png?inline'; import branJ from '../cast/bran/art.json'; import propPng from '../cast/props/art.png?inline'; import propJ from '../cast/props/art.json';
import { createGait, walkTracks } from '../../pixel/motion.js'; import { createFigures } from '../kit/figure.js'; import { createStage } from '../kit/stage.js'; import { ACTS } from '../kit/actors.js'; import { SCENES, ready, baseAt } from './scenes.js'; import * as E9 from './eileen-scene.js';
const load = (src) => Object.assign(new Image(), { src }), sheet = {}, META = {}, img = [people, folk, halls, town].map(load); [P1, P2, P3, P4].forEach((P, i) => { for (const k in P) { META[k] = P[k]; sheet[k] = img[i]; } });
const old = { img: load(facesPng), json: faces }, packs = { smith: { img: load(smithPng), json: smithJ }, bran: { img: load(branPng), json: branJ } }, props = load(propPng);
const fig = createFigures({ meta: META, sheets: (n) => sheet[n], packs, old }), before = createFigures({ meta: META, sheets: (n) => sheet[n], old });   // before：上一轮的整脸贴片
const stage = createStage({ acts: ACTS }), tracks = walkTracks(META), $ = (q) => document.querySelector(q);
const S = { scene: 'shop', hero: 'ella', mode: 'new', speed: 1, calm: false, panel: null, blade: null, manual: false, t: 0, met: new Set(), n: 0, focus: 'smith' }, cv = $('#v'), ctx = cv.getContext('2d'), buf = document.createElement('canvas'), g = buf.getContext('2d'), zoom = $('#z'), zx = zoom.getContext('2d');
const hero = { x: 0, y: 0, gait: createGait(), path: null };
// ── 上一轮的反应表，只给「前后对比」用
const OLD = { 'forge.miss': { smith: 'frown', finn: 'oh', lea: 'frown' }, 'forge.plain': { smith: 'smile' }, 'forge.fine': { smith: 'joy', finn: 'grin', lea: 'smile' }, 'order.first': { lea: 'joy', smith: 'smile' }, 'order.done': { lea: 'joy', smith: 'smile' }, 'bran.mended': { bran: 'grin', smith: 'smile' }, 'bran.armed': { bran: 'grin' }, 'bran.heavy': { bran: 'grit' }, 'finn.job': { finn: 'grin' } }, oldNow = {};
function enter(k) { S.scene = k; const s = SCENES[k]; [hero.x, hero.y] = s.hero; hero.path = null; hero.gait.stop(); hero.gait.pose.dir = 'down'; hero.gait.pose.still = 9; stage.leave(); S.panel = null; S.blade = null; for (const q in oldNow) delete oldNow[q]; E9.enter(k, s); S.focus = { shop: 'smith', street: 'eileen', gate: 'nora', hall: 'greven', back: 'maeve', market: 'fruiter', bakery: 'baker', tavern: 'barkeep' }[k]; ui(); }
const here = () => ['smith', ...SCENES[S.scene].people.map((q) => q[0])];
function fire(id, o = {}) {
  const buyer = o.buyer || 'lea', who = o.who || S.focus, c = { present: here(), saw: here(), buyer, who, ...o }; if (id === 'forge.miss') S.blade = 'bent'; else if (id.startsWith('forge.')) S.blade = 'flat'; else if (id === 'order.returned') S.blade = null; else if (id.startsWith('bran.')) S.blade = null;
  for (const [w, f] of Object.entries(OLD[id] || {})) oldNow[w] = { f, left: 3.6 }; const n = stage.trigger(id, c); if (id.startsWith('eileen.')) E9.event(id, stage); note(`${id}${o.key ? ' #' + o.key : ''} → ${n ? n + ' 人有反应' : '没有人演'}`); return n;
}
function approach(who, first) { const f = first ?? !S.met.has(who); S.met.add(who); S.focus = who; fire(ACTS[who].acts['first-meet'] && f ? 'player.first' : ACTS[who].acts.again ? 'player.again' : 'player.near', { who }); }
function panel(on) { if (!!S.panel === on) return; const who = S.focus; if (on) { S.panel = who; stage.trigger('talk.open', { who }); } else { S.panel = null; stage.trigger('talk.close', { who }); } ui(); }
function walk() { hero.path = SCENES[S.scene].walk.map((p) => [...p]); hero.path.shift(); }
function step(dt) {
  S.t += dt; stage.reduce(S.calm); stage.step(dt); for (const q in oldNow) if ((oldNow[q].left -= dt) <= 0) delete oldNow[q];
  hero.gait.tick(dt); if (hero.path?.length) { const [tx, ty] = hero.path[0], dx = tx - hero.x, dy = ty - hero.y, d = Math.hypot(dx, dy), v = 74 * dt; if (d <= v) { hero.x = tx; hero.y = ty; hero.path.shift(); } else { hero.x += dx / d * v; hero.y += dy / d * v; } hero.gait.move(dx / (d || 1) * Math.min(v, d), dy / (d || 1) * Math.min(v, d)); } else hero.gait.rest(dt);
  E9.step(dt, S, stage, hero); if (S.blade && !stage.playing('smith') && !stage.playing('bran')) S.blade = null;
}
const flipOf = (n, face) => face * (META[n]?.face || 1) < 0;
function person(q, x, y, w, look) {   // 返回画这个人要用的帧和样子，前后两版共用一套站位
  const [id, , , face, seed] = q, a = ACTS[id];
  if (S.mode === 'old') { const n = id === 'bran' ? 'bran' : a.frame || id, f = oldNow[id]?.f || (['nora', 'maeve', 'fruiter', 'potter', 'baker', 'barkeep'].includes(id) && S.panel === id ? 'smile' : 'calm'); return before.draw(g, n, x, y, { flip: flipOf(n, face), face: f, t: S.t, seed, calm: S.calm }); }
  const p = stage.pose(id), n = p.use || (id === 'bran' ? 'bran_down' : a.frame || id); fig.draw(g, n, x, y, { flip: flipOf(n, face), face: p.face, arm: p.arm, chest: p.chest, head: p.head, t: S.t, seed, calm: S.calm }); if (id === 'bran' && p.arm === 'look' && ['own-sword', 'try-weight', 'too-heavy'].includes(p.act)) held('flat', x, y - 46 + p.chest); return p;
}
const held = (k, x, y) => { const f = propJ[k]; g.drawImage(props, f.x, f.y, f.w, f.h, Math.round(x - f.w / 2), Math.round(y - f.ay), f.w, f.h); };
function drawHero(x, y) {
  const w = hero.gait.pose, fr = w.walking && tracks(S.hero, w); const oldFace = oldNow.smith?.f || 'calm';
  if (S.mode === 'old') { const n = fr || `${S.hero}_${w.dir}`; if (!META[n]) return; return before.draw(g, n, x, y, { flip: (w.via || w.dir) === 'side' && flipOf(n, w.face), face: oldFace, t: S.t, calm: S.calm, walking: !!fr }); }
  const p = stage.pose('smith', { walking: !!fr }); let n = fr || (p.act || w.still > 1.1 ? S.hero + '_down' : `${S.hero}_${w.dir}`); if (!META[n]) n = S.hero + '_down';
  fig.draw(g, n, x, y, { flip: !!(fr ? (w.via || w.dir) === 'side' : n.endsWith('_side')) && flipOf(n, w.face), face: p.face, arm: p.arm, chest: p.chest, head: p.head, t: S.t, calm: S.calm, walking: !!fr }); if (S.blade && p.arm === 'look') held(S.blade, x, y - 46 + p.chest);
}
const shadow = (x, y, r) => { g.fillStyle = 'rgba(24,10,22,.42)'; for (let i = -4; i <= 4; i++) { const w = Math.round(r * Math.sqrt(1 - (i / 4.6) ** 2)); g.fillRect(Math.round(x) - w, Math.round(y) + i - 1, w * 2, 1); } };
function render() {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const k = Math.max(1, Math.ceil(innerHeight * dpr / 605), Math.ceil(innerWidth * dpr / 470)), vw = Math.ceil(W / k), vh = Math.ceil(H / k), s = SCENES[S.scene]; if (buf.width !== vw || buf.height !== vh) { buf.width = vw; buf.height = vh; }   // k：和正式版同一条算式
  const [lx, ly] = E9.look(S) || s.look, cl = (v, a, b) => (b < a ? (a + b) / 2 : Math.max(a, Math.min(b, v))), cx = Math.round(cl(lx - vw / 2, 0, s.size[0] - vw)), cy = Math.round(cl(ly - vh / 2, 0, s.size[1] - vh));
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = '#1a1018'; g.fillRect(0, 0, vw, vh); g.translate(-cx, -cy); s.back(g);
  const Q = s.people.filter((q) => q[0] !== 'eileen').map((q) => ({ id: q[0], x: q[1], y: q[2], fn: (x, y) => person(q, x, y) })); Q.push({ id: 'smith', x: hero.x, y: hero.y, fn: drawHero }); E9.actors(S, stage, g, Q);
  Q.sort((a, b) => a.y - b.y); for (const q of Q) if (q.id !== 'cat') shadow(q.x, q.y, 20); for (const q of Q) { const x = Math.round(q.x), y = Math.round(q.y); q.fn(x, y); for (const o of s.occ) if (q.y < baseAt(o.base, q.x) && q.x + 45 > o.x && q.x - 45 < o.x + o.w) o.draw(g); }
  ctx.imageSmoothingEnabled = false; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(buf, 0, 0, vw * k, vh * k);
  const f = Q.find((q) => q.id === S.focus) || Q.find((q) => q.id === 'smith'); zx.imageSmoothingEnabled = false; zx.fillStyle = '#1a1018'; zx.fillRect(0, 0, 216, 240); zx.drawImage(buf, Math.round(f.x - cx - 36), Math.round(f.y - cy - 116), 72, 80, 0, 0, 216, 240); S.k = k / dpr; S.cam = [cx, cy, vw, vh, k];
}
// ── 按钮
const B = { shop: [['打歪', () => fire('forge.miss')], ['普通合格', () => fire('forge.plain')], ['好剑', () => fire('forge.fine')], ['第一次交货', () => fire('order.first')], ['平时交货', () => fire('order.done', { key: 'r' + ++S.n })], ['退单', () => fire('order.returned')], ['修好布兰的剑', () => { S.focus = 'bran'; fire('bran.mended'); }], ['布兰接剑', () => { S.focus = 'bran'; fire('bran.armed'); }], ['剑太重', () => { S.focus = 'bran'; fire('bran.heavy'); }], ['给芬恩派活', () => fire('finn.job')], ['擦汗', () => fire('smith.rest')], ['走一圈', walk]], street: E9.buttons(() => ({ S, stage, fire, approach })) };
for (const k of Object.keys(SCENES)) B[k] ||= [...SCENES[k].people.filter((q) => q[0] !== 'cat' || k === 'back').map((q) => [NAME(q[0]), () => { S.focus = q[0]; ui(); }]), ['第一次走近', () => approach(S.focus, true)], ['再次走近', () => approach(S.focus, false)], ['走一圈', walk]];
function NAME(id) { return { smith: '掌柜', bran: '布兰', finn: '芬恩', lea: '莉雅', nora: '诺拉', guard: '卫兵', greven: '格雷文', clerk: '文书', trader: '粮商', carrier: '脚夫', maeve: '梅芙', cat: '猫', fruiter: '果摊', potter: '陶罐', shopper: '买菜', baker: '面包师傅', barkeep: '酒馆掌柜', patron: '酒客', eileen: '艾琳' }[id]; }
const btn = (t, fn, on) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { fn(); ui(); }; if (on != null) b.setAttribute('aria-pressed', on); return b; };
function ui() {
  $('#where').replaceChildren(...Object.entries(SCENES).map(([k, s]) => btn(s.name, () => enter(k), S.scene === k))); $('#acts').replaceChildren(...B[S.scene].map(([t, f]) => btn(t, f, Object.values({ a: t === NAME(S.focus) && S.scene !== 'shop' })[0] || null)));
  $('#opts').replaceChildren(btn(S.mode === 'new' ? '看：这一轮' : '看：上一轮', () => { S.mode = S.mode === 'new' ? 'old' : 'new'; }), btn(S.speed === 1 ? '正常速度' : '四分之一速度', () => { S.speed = S.speed === 1 ? 0.25 : 1; }), btn('对话面板', () => panel(!S.panel), !!S.panel), btn('减少动态', () => { S.calm = !S.calm; }, S.calm), btn(S.hero === 'ella' ? '掌柜：艾拉' : '掌柜：莱恩', () => { S.hero = S.hero === 'ella' ? 'ryan' : 'ella'; }), btn('近看掌柜', () => { S.focus = 'smith'; }), btn('复位', () => { stage.reset(); S.blade = null; }));
  $('#panel').hidden = !S.panel; if (S.panel) $('#panel').textContent = NAME(S.panel) + '：（这里是对话框。面板开着时，别人照常呼吸，说话的人停在「听你说」。）'; $('#zn').textContent = NAME(S.focus);
}
const note = (t) => { $('#log').textContent = t; };
let last = 0; function loop(ms) { const dt = Math.min(0.05, (ms - last) / 1000 || 0); last = ms; if (!S.manual) { step(dt * S.speed); render(); } requestAnimationFrame(loop); }
await Promise.all([ready(), E9.ready(), ...img.map((i) => i.decode()), old.img.decode(), props.decode(), ...Object.values(packs).map((p) => p.img.decode())]);
window.__A09__ = { S, stage, pack: (w) => packs[w].json, fig, before, SCENES, META, ACTS, hero, enter, fire, approach, panel, walk, step, render, ui, E9, buf };
enter('shop'); document.documentElement.dataset.ready = '1'; requestAnimationFrame(loop);
