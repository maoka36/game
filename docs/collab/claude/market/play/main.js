// 第八轮可玩样片：第七轮整套照旧跑，东头接上市场、前店、酒馆和艾琳。存档只放内存。
import { hooks } from './prelude.js';
import '../../halls/play/main.js';
import { WorldRenderer } from '@world/src/renderer.js'; import { WorldEngine } from '@world/src/world-engine.js'; import { INTERIORS } from '@world/src/interiors.js'; import { mutateWorld, getWorldState } from '@world/src/state.js';
import people from '../../pixel/art/people.png?inline'; import meta from '../../pixel/art/people.json';
import shopPng from './art/bakery-front.png?inline'; import shopOcc from './art/bakery-front-occ.png?inline'; import tavPng from './art/kettle-tavern.png?inline'; import tavOcc from './art/kettle-tavern-occ.png?inline'; import cutMeta from './art/cut.json'; import townPng from './art/town.png?inline'; import town from './art/town.json';
import M from '../market.json'; import css from './market.css?inline'; import fontCss from './font.css?inline';
import { front5, occ, scene, folk, folkMeta, cost } from './compose.js'; import { FOLK, SPOTS, WORLD, onFloor, MORE } from './scene.js';
import { installShops, LOOKS } from './shops.js'; import { usePatrol } from './patrol.js'; import { sword, SAMPLE, swordView } from './preview.js'; import { drawEileenPatrolCanvas, drawPatrolSword, eileenReady, hasSword, EILEEN } from './eileen.js';
document.head.append(Object.assign(document.createElement('style'), { textContent: css + '\n' + fontCss })); document.fonts.load('12px PX', '铜壶酒馆');
const H = window.__HALLS__, D = H.district, app = document.getElementById('world-app'), layer = document.getElementById('overlay-layer'), query = new URLSearchParams(location.search), EMPTY = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
let tip; const pop = (text) => { tip?.remove(); tip = Object.assign(document.createElement('div'), { className: 'pc-note', textContent: text }); app.append(tip); setTimeout((e) => e.remove(), 2200, tip); };
// ── 两间新屋子 ──
for (const [id, set] of Object.entries(LOOKS)) for (const [k, say] of Object.entries(set)) { const p = M.rooms[id].points[k]; M.rooms[id].people.push({ key: k, at: p.object, r: 0.01, label: '', lift: -62, say, prop: true }); }
const shops = installShops({ WorldRenderer, WorldEngine, INTERIORS, mutateWorld, getWorldState }, { rooms: M.rooms, base: { 'bakery-front': shopPng, 'kettle-tavern': tavPng }, cut: { 'bakery-front': shopOcc, 'kettle-tavern': tavOcc }, cutMeta, crew: townPng, crewMeta: town, overlays: EMPTY, overMeta: {}, cardMeta: {}, propMeta: {}, front: [front5], back: EMPTY, occ, scene: { ...scene, origin: [1760, -352], occ: scene.occ.filter((o) => o.x + o.w > 2000) }, people, meta, folk, folkMeta }, { district: D, pop });
for (let i = FOLK.length; i--;) if (FOLK[i].id?.startsWith('mk-') && !folkMeta[FOLK[i].key]) FOLK.splice(i, 1);   // 少了哪个路人的图就不放他，别的照常
// ── 艾琳 ──
const patrol = usePatrol(M.patrol), her = { id: 'eileen', key: 'eileen', at: [patrol.x, patrol.y], face: 1, label: M.patrol.label, action: 'mk-talk', text: '与艾琳说话', say: [''] }; FOLK.push(her);
const SAY = { plain: ['市场这一圈归我走。', '腰上空着？新剑还没到。'], sworn: ['新剑挂上了，走一圈不坠。', '签子上那个印，我认得。'] };
let pending = false, spoke = 0, card = null; const me = () => { const L = D.engine?.sim.leader; return L ? [L.x - WORLD[0], L.y - WORLD[1]] : null; }, inTown = () => D.engine?.area === 'overworld', busy = () => !!D.state().speech;
// 佩剑只有一个归属：后屋剑架是「已交」，她腰上才有剑；换状态只换图，不动人和路
const sync = (rack = H.rooms.look.rack) => sword.set(rack === 'delivered' ? order : null); let order = SAMPLE;
const setSword = (on) => { spoke = 0; H.rooms.toggle('rack', swordView(on ? order : null).rack); sync(); paint(true); };
const step = WorldEngine.prototype.step; WorldEngine.prototype.step = function (dt, ...a) {
  const r = step.call(this, dt, ...a), calm = !!getWorldState().settings.reduceFlash; patrol.calm = calm; if (sword.view.delivered !== (H.rooms.look.rack === 'delivered')) sync();
  if (!card && this.area !== 'shop') { patrol.step(dt, inTown() ? me() : null, (x, y) => onFloor('front', x, y)); her.at[0] = patrol.x; her.at[1] = patrol.y; }
  if (pending && patrol.settled) { pending = false; her.say = sword.view.delivered ? SAY.sworn : SAY.plain; if (sword.view.delivered) patrol.greet(); D.say({ x: her.at[0] + WORLD[0], y: her.at[1] + WORLD[1], over: 122, say: her.say }); spoke = 9; }
  else if (patrol.mode === 'talk' && !pending && !busy() && !card) { patrol.release(); }
  if (spoke > 0 && !busy()) spoke -= dt; for (const f of life) f(this.time); paint(); return r;
};
// 街上两三个人各忙各的，拍子错开
const seq = (q, frames) => { const total = frames.reduce((s, f) => s + f[1], 0); return (t) => { let u = (t + (q.at[0] % 5)) % total; for (const [k, d] of frames) { if ((u -= d) < 0) { q.key = town[k] ? k : q.base; return; } } }; }, someone = (id) => { const q = FOLK.find((f) => f.id === id) || { at: [0, 0] }; q.base = q.key; return q; };
const life = [seq(someone('mk-fruiter'), [['fruiter', 3.1], ['fruiter_b', 0.9], ['fruiter', 1.2], ['fruiter_b', 0.5]]), seq(someone('mk-potter'), [['potter', 2.3], ['potter_b', 0.7], ['potter', 0.5], ['potter_b', 0.7], ['potter', 3.4]])];
// ── 互动 ──
const find = WorldEngine.prototype.findNearestInteractable; WorldEngine.prototype.findNearestInteractable = function (s) { if (card || pending) return null; const r = find.call(this, s); if (r?.id === 'eileen' && sword.view.delivered && spoke > 0) return { ...r, label: '看她腰间的剑', action: 'mk-mark' }; return r; };
const mineNow = () => { const e = D.engine; if (!e || !e.nearby || !layer.hidden) return null; const q = e.nearby; return q.action?.startsWith('mk-') || (shops.mine(e.area) && q.action?.startsWith('hall-')) ? q : null; };
hooks.nearby = () => !!mineNow();
hooks.use = () => {
  const e = D.engine, q = mineNow(); if (!q) return false;
  if (q.action === 'mk-enter') { const L = e.sim.leader, [x, y] = me(), r = M.rooms[SPOTS.find((p) => p.id === q.id).room]; shops.enter(e, r.roomId); return true; }
  if (q.action === 'mk-talk') { pending = true; patrol.hail(me()[0]); return true; }
  if (q.action === 'mk-mark') { patrol.hail(me()[0]); openCard(); return true; }
  shops.use(e, q); return true;
};
hooks.tap = () => { if (card) { closeCard(); return true; } return shops.mine(D.engine?.area) ? shops.tap() : false; };
document.getElementById('game-cv').addEventListener('pointerdown', () => { if (shops.mine(D.engine?.area)) shops.tap(); });
// ── 近看炉印：主动看才出现。底图不带字，字由数据写上去 ──
function openCard() {
  const w = sword.view.weapon; if (!w) return; const c = document.createElement('canvas'); c.width = 236; c.height = 96; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#3a2a3e'; g.fillRect(0, 0, 236, 96); g.fillStyle = '#4a3650'; for (let i = 0; i < 236; i += 12) g.fillRect(i, 0, 1, 96); drawPatrolSword(g, 12, 6); mark(g, 176, 48);
  const line = (t, k) => Object.assign(document.createElement('p'), { textContent: t, className: k || '' }); card = Object.assign(document.createElement('div'), { className: 'mk-card' }); const box = Object.assign(document.createElement('div'), { className: 'mk-paper' });
  box.append(c, line(w.itemName, 'mk-name'), line('炉印：' + w.makerMark), line('签收：哈克　佩用：艾琳'), line('回执：' + w.receiptNo, 'mk-dim'), line('点一下合上', 'mk-dim')); card.append(box); card.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); closeCard(); }); app.append(card);
}
function closeCard() { card?.remove(); card = null; }
// 燕羽炉印：一片羽、一道燕尾，压在铜片上
function mark(g, x, y) { const r = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); }; r('#26161f', 0, 2, 44, 36); r('#26161f', 2, 0, 40, 40); r('#b8742c', 2, 2, 40, 36); r('#e4ad4a', 3, 3, 38, 33); r('#ffe49c', 4, 3, 34, 2); const L = ['..........##', '........####', '......######', '...#######..', '..#######...', '.#######.#..', '.#####..##..', '#####..##...', '###...##....', '#....##.....', '....##......', '...##.......', '..##........']; L.forEach((s, j) => [...s].forEach((k, i) => { if (k === '#') { r('#5a2c18', 10 + i * 2, 7 + j * 2, 2, 2); } })); }
// ── 样片开关：只在艾琳附近出现 ──
const box = Object.assign(document.createElement('div'), { className: 'hl-box mk-box', hidden: true }), btn = Object.assign(document.createElement('button'), { type: 'button', className: 'btn hl-btn' }); box.append(Object.assign(document.createElement('small'), { textContent: '样片 · 不存档' }), btn); app.append(box); btn.addEventListener('click', () => { setSword(!sword.view.delivered); btn.blur(); });
let shown = ''; function paint(force) { const p = inTown() && me(), near = p && Math.hypot(p[0] - patrol.x, p[1] - patrol.y) < 210, key = near ? 'on' + sword.view.delivered : ''; if (key === shown && !force) return; shown = key; box.hidden = !near; btn.textContent = sword.view.delivered ? '艾琳佩剑：已交' : '艾琳佩剑：未交'; }
// 深链只给测试和看图用：?at=market|front|tavern|shop-in|tavern-in  &sword=delivered|broken  &props=alt
if (query.get('sword') === 'broken') order = { ...SAMPLE, wielderId: undefined }; if (['delivered', 'broken'].includes(query.get('sword'))) setSword(true); else sync();
const spot = (id) => M.spots.find((q) => q.id === id).at, GO = { market: [2300, 200], front: spot('mk-bakery'), tavern: spot('mk-tavern'), 'shop-in': spot('mk-bakery'), 'tavern-in': spot('mk-tavern') }[query.get('at')];
if (GO) (function go() { const e = D.engine; if (!e) return setTimeout(go, 60); e.enterArea('overworld', GO[0] + WORLD[0], GO[1] + WORLD[1]); const id = { 'shop-in': 'bakery-front', 'tavern-in': 'kettle-tavern' }[query.get('at')]; if (id) setTimeout(function f() { if (!shops.enter(e, id)) setTimeout(f, 120); }, 250); })();
window.__MARKET__ = { M, shops, patrol, sword, swordView, SAMPLE, setSword, drawEileenPatrolCanvas, eileenReady, hasSword, EILEEN, MORE, cost, front5, folkMeta, FOLK, onFloor, get card() { return !!card; }, engineOf: () => D.engine };
