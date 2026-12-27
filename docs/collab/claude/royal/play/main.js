// 第六轮可玩样片：第五轮的铺内、配料板、交剑演出 + 新街区。第五轮样片本身不动。
import { installForgeBoard } from '../../pixel/forge-board.js';
import boardCss from '../../pixel/forge-board.css?inline';
import skinCss from '../../pixel/forge-skin.css?inline';
import '../../demo/sandbox.js';
import { WorldRenderer } from '@world/src/renderer.js';
import { WorldEngine } from '@world/src/world-engine.js';
import { INTERIORS } from '@world/src/interiors.js';
import { mutateWorld, getWorldState } from '@world/src/state.js';
import { ORDER_SLIPS } from '@world/src/forge-data.js';
import css from '../../pixel/pixel-ui.css?inline';
import { installPixelShop } from '../../pixel/pixel-shop.js';
import { installPixelForge } from '../../pixel/pixel-forge.js';
import { installPixelIcons } from '../../pixel/pixel-icons.js';
import { registerPixelSwords } from '../../pixel/pixel-sword.js';
import { registerPixelCard } from '../../pixel/pixel-card.js';
import shop from '../../pixel/art/shop.png?inline';
import people from '../../pixel/art/people.png?inline';
import meta from '../../pixel/art/people.json';
import bg from '../../pixel/art/card-bg.png?inline';
import fg from '../../pixel/art/card-lea.png?inline';
import { installPixelDistrict } from './pixel-district.js';
import { FOLK, P, onFloor, sideOf } from './scene.js';
import f0 from './art/front0.png?inline'; import f1 from './art/front1.png?inline'; import f2 from './art/front2.png?inline'; import f3 from './art/front3.png?inline'; import f4 from './art/front4.png?inline'; import f5 from './art/front5.png?inline';
import back from './art/back.png?inline'; import occ from './art/occ.png?inline'; import scene from './art/scene.json'; import folk from './art/folk.png?inline'; import folkMeta from './art/folk.json';
document.head.append(Object.assign(document.createElement('style'), { textContent: css + '\n' + boardCss + '\n' + skinCss })); document.fonts.load('12px PX', '铁匠A');
const query = new URLSearchParams(location.search), PLACES = { shop: null, street: [200, 420], square: [893, 540], guild: [950, 350], arch: [1215, 440], quay: [1330, 268], lane: [1720, 330] };   // ?at=square 直接从广场开始，方便看图
mutateWorld((s) => { s.location.x = 236; s.location.y = 462; const p = PLACES[query.get('at')]; if (p) { s.location.area = 'overworld'; s.location.x = p[0] + 735; s.location.y = p[1] + 3074; s.location.overworldPos = { x: s.location.x, y: s.location.y }; } });
installPixelShop({ WorldRenderer, WorldEngine, INTERIORS, mutateWorld }, { shop, people, meta });
const district = installPixelDistrict({ WorldRenderer, WorldEngine }, { front: [f0, f1, f2, f3, f4, f5], back, occ, scene, people, meta, folk, folkMeta }, { onEdge: (text) => pop(text) });
installPixelForge();
let engine; const step = WorldEngine.prototype.step; WorldEngine.prototype.step = function (...a) { engine = this; return step.apply(this, a); };
// 搭话直接冒说话框，不开面板；其余互动交给游戏原来的处理
const talk = (e) => { if (engine?.area !== 'overworld' || !document.getElementById('overlay-layer')?.hidden) return; if (engine.nearby?.action === 'say') { e.preventDefault(); e.stopImmediatePropagation(); district.say(engine.nearby); } };
document.addEventListener('click', (e) => { if (e.target.closest?.('#btn-ctx-primary')) talk(e); }, true);
window.addEventListener('keydown', (e) => { if (e.repeat || !['e', 'E', ' ', 'Enter'].includes(e.key)) return; if (engine?.area === 'overworld' && district.tap()) { e.preventDefault(); e.stopImmediatePropagation(); return; } talk(e); }, true);
await import('@world/src/main.js');
document.getElementById('game-cv')?.addEventListener('pointerdown', () => district.tap());
installForgeBoard(document.getElementById('overlay-layer'), getWorldState);
installPixelIcons(document.getElementById('world-app'));
registerPixelSwords(window.__CLAUDE_ART_HOOKS__);
registerPixelCard(window.__CLAUDE_ART_HOOKS__, { bg, fg, order: ORDER_SLIPS.whiteFeather });
const enter = WorldEngine.prototype.enterArea;
WorldEngine.prototype.enterArea = function (to, ...a) { if (to !== 'shop' && to !== 'overworld') { pop('那边还没换成像素画面'); return; } return enter.call(this, to, ...a); };
const swap = Object.assign(document.createElement('button'), { type: 'button', className: 'btn pc-swap' }), nameSwap = () => { swap.textContent = getWorldState().smith.gender === 1 ? '换莱恩' : '换艾拉'; };
const setWho = (g) => { mutateWorld((s) => { s.smith.gender = g; s.smith.name = g === 1 ? s.smith.femaleName : s.smith.maleName; }); nameSwap(); };
swap.addEventListener('click', () => setWho(getWorldState().smith.gender === 1 ? 0 : 1)); nameSwap(); if (query.get('who') !== 'ryan') setWho(1); document.getElementById('world-app').append(swap);
let tip; function pop(text) { tip?.remove(); tip = Object.assign(document.createElement('div'), { className: 'pc-note', textContent: text }); document.getElementById('world-app').append(tip); setTimeout((e) => e.remove(), 2200, tip); }
document.addEventListener('click', (e) => { if (e.target.closest?.('button')?.textContent.includes('重开新进度')) { e.stopPropagation(); location.reload(); } }, true);
// 测试用：路线停靠点与互动站位，由 test.cjs 读取
const nav = { onFloor, sideOf, FOLK, stops: [['街角', [440, 470], 'front'], ['广场', [860, 590], 'front'], ['台阶上', P(0, -20, 54), 'front'], ['拱门前', P(288, -110), 'front'], ['河岸', P(400, 180), 'back'], ['桥头', P(620, 170), 'back'], ['后巷', P(860, 60)], ['巷尾', P(1130, 40)], ['东侧通道', P(612, -10)], ['广场东', P(300, -300), 'front'], ['铺门口', [168, 380], 'front']], near: [['nora', P(170, -200), 'front'], ['guard-r', P(70, -96, 54), 'front'], ['guild-door', P(0, -12, 54), 'front'], ['guard-l', P(-66, -96, 54), 'front'], ['board', P(-214, -206), 'front'], ['clerk', P(-292, -262), 'front'], ['guide', P(748, 30)], ['bread', P(858, 130)], ['lamp-door', P(964, 92)], ['shop-door', [160, 372], 'front']] };
window.__DISTRICT__ = Object.defineProperty({ ...district, nav, mutate: mutateWorld, save: getWorldState }, "engine", { get: () => engine });
