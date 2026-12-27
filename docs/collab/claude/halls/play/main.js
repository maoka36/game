// 第七轮可玩样片：第六轮整片街区原样引入，再把两扇公会门接上屋子。存档仍只放内存。
import '../../royal/play/main.js';
import { WorldRenderer } from '@world/src/renderer.js';
import { WorldEngine } from '@world/src/world-engine.js';
import { INTERIORS } from '@world/src/interiors.js';
import { mutateWorld, getWorldState } from '@world/src/state.js';
import people from '../../pixel/art/people.png?inline'; import meta from '../../pixel/art/people.json';
import f0 from '../../royal/play/art/front0.png?inline'; import f1 from '../../royal/play/art/front1.png?inline'; import f2 from '../../royal/play/art/front2.png?inline'; import f3 from '../../royal/play/art/front3.png?inline'; import f4 from '../../royal/play/art/front4.png?inline'; import f5 from '../../royal/play/art/front5.png?inline';
import back from '../../royal/play/art/back.png?inline'; import occ from '../../royal/play/art/occ.png?inline'; import scene from '../../royal/play/art/scene.json'; import folk from '../../royal/play/art/folk.png?inline'; import folkMeta from '../../royal/play/art/folk.json';
import hall from './art/royal-hall.png?inline'; import hallOcc from './art/royal-hall-occ.png?inline'; import lamp from './art/lamp-backroom.png?inline'; import lampOcc from './art/lamp-backroom-occ.png?inline'; import cutMeta from './art/cut.json';
import crew from './art/people.png?inline'; import crewMeta from './art/people.json'; import overlays from './art/overlays.png?inline'; import over from './art/overlays.json';
import data from '../rooms.json'; import css from './halls.css?inline'; import fontCss from './font.css?inline';
import { installPixelRooms } from './pixel-rooms.js'; import { installDoors } from './doors.js';
import { onRoom, slideRoom } from './walk.js';
document.head.append(Object.assign(document.createElement('style'), { textContent: css + '\n' + fontCss })); document.fonts.load('12px PX', '狮梅芙屋');
const D = window.__DISTRICT__, app = document.getElementById('world-app'), layer = document.getElementById('overlay-layer'), query = new URLSearchParams(location.search);
let tip; const pop = (text) => { tip?.remove(); tip = Object.assign(document.createElement('div'), { className: 'pc-note', textContent: text }); app.append(tip); setTimeout((e) => e.remove(), 2200, tip); };
const core = { WorldRenderer, WorldEngine, INTERIORS, mutateWorld, getWorldState };
const doors = installDoors(core, { district: D, front: f0, origin: scene.origin });
const rooms = installPixelRooms(core, { rooms: data.rooms, base: { 'royal-hall': hall, 'lamp-backroom': lamp }, cut: { 'royal-hall': hallOcc, 'lamp-backroom': lampOcc }, cutMeta, crew, crewMeta, overlays, overMeta: over.states, cardMeta: over.cards, propMeta: over.props, front: [f0, f1, f2, f3, f4, f5], back, occ, scene, people, meta, folk, folkMeta }, { district: D, pop });
// 按钮和键盘：屋里的互动自己接，其余照旧交给游戏
const act = (e) => { const q = D.engine?.nearby; if (!layer.hidden || !q?.action?.startsWith('hall-')) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) rooms.use(D.engine, q); };
document.addEventListener('click', (e) => { if (e.target.closest?.('#btn-ctx-primary')) act(e); }, true);
window.addEventListener('keydown', (e) => { if (!['e', 'E', ' ', 'Enter'].includes(e.key) || !layer.hidden || D.engine?.area === 'shop') return; if (e.target.closest?.('button')) return; if (!e.repeat && D.engine.area !== 'overworld' && rooms.tap()) { e.preventDefault(); e.stopImmediatePropagation(); return; } act(e); }, true);
document.getElementById('game-cv').addEventListener('pointerdown', () => { if (D.engine.area !== 'overworld') rooms.tap(); });
// 样片开关：只在屋里出现，只换陈设图
const box = Object.assign(document.createElement('div'), { className: 'hl-box', hidden: true }), NAMES = { register: ['候补簿', { plain: '空白', pencilled: '已记铅笔' }], rack: ['剑架', { empty: '空着', delivered: '已交货' }] }; app.append(box);
const btn = (text, fn) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn hl-btn', textContent: text }); b.addEventListener('click', () => { fn(); b.blur(); paint(); }); return b; };
let shown = ''; function paint() { const a = D.engine?.area, r = rooms.ROOMS[a], k = r && Object.keys(r.overlays)[0], st = r ? rooms.state() : null, key = r && !rooms.cross ? [a, rooms.look[k], st.met.greven].join() : ''; if (key === shown) return; shown = key; box.hidden = !key; box.replaceChildren(); if (!key) return; box.append(Object.assign(document.createElement('small'), { textContent: '样片 · 不存档' }), btn(`${NAMES[k][0]}：${NAMES[k][1][rooms.look[k]]}`, () => rooms.toggle(k))); if (k === 'register' && st.met.greven && rooms.look[k] === 'plain') box.append(btn('请他记上七号', () => rooms.write())); }
const step = WorldEngine.prototype.step; WorldEngine.prototype.step = function (...a) { const r = step.apply(this, a); paint(); return r; };
window.__HALLS__ = { foot: () => rooms.foot(getWorldState()) || doors.foot(), rooms, doors, data, onRoom, slideRoom, district: D, get engine() { return D.engine; } };
// ?at=hall / ?at=backroom：直接从那扇门进去；&register=pencilled、&rack=delivered 预先摆好陈设
for (const k of ['register', 'rack']) if (query.get(k)) rooms.toggle(k, query.get(k));
const to = { hall: 'royal-hall', backroom: 'lamp-backroom' }[query.get('at')]; if (to) { const l = data.rooms[to], [x, y] = l.door.outside; D.engine ? go() : setTimeout(go, 300); function go() { if (!D.engine) return setTimeout(go, 60); if (D.engine.area !== 'overworld') D.engine.enterArea('overworld', x + l.origin[0] + 735, y + l.origin[1] + 3074); setTimeout(function f() { if (!rooms.enter(D.engine, to)) setTimeout(f, 120); }, 250); } }
