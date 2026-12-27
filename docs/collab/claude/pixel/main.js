import { installStreet } from './street.js';
import { installForgeBoard } from './forge-board.js';
import boardCss from './forge-board.css?inline';
import skinCss from './forge-skin.css?inline';
import '../demo/sandbox.js';
import { WorldRenderer } from '@world/src/renderer.js';
import { WorldEngine } from '@world/src/world-engine.js';
import { INTERIORS } from '@world/src/interiors.js';
import { mutateWorld, getWorldState } from '@world/src/state.js';
import { ORDER_SLIPS } from '@world/src/forge-data.js';
import css from './pixel-ui.css?inline';
import { installPixelShop } from './pixel-shop.js';
import { installPixelStreet } from './pixel-street.js';
import { installPixelForge } from './pixel-forge.js';
import { installPixelIcons } from './pixel-icons.js';
import { registerPixelSwords } from './pixel-sword.js';
import { registerPixelCard } from './pixel-card.js';
import shop from './art/shop.png?inline';
import streetArt from './art/street.png?inline';
import people from './art/people.png?inline';
import meta from './art/people.json';
import bg from './art/card-bg.png?inline';
import fg from './art/card-lea.png?inline';
document.head.append(Object.assign(document.createElement('style'), { textContent: css + '\n' + boardCss + '\n' + skinCss })); document.fonts.load('12px PX', '铁匠A');
mutateWorld((s) => { s.location.x = 236; s.location.y = 462; }); // 演示从草垫前开始
installPixelShop({ WorldRenderer, WorldEngine, INTERIORS, mutateWorld }, { shop, people, meta });
const query = new URLSearchParams(location.search);
// 默认：铺子 + 像素街角。?street=1 是 Codex 的地表对齐模式（原世界地图上只换两块地面），?street=0 只看铺内。
const street = query.get('street') === '1', corner = !street && query.get('street') !== '0';
if (corner) installPixelStreet({ WorldRenderer, WorldEngine }, { street: streetArt, people, meta }, { onEdge: (text) => pop(text) });
if (street) installStreet(WorldRenderer, INTERIORS.shop.exitPoint,
  import.meta.glob('./street/*.png', { eager: true, import: 'default', query: '?inline' }),
  query.get('guides') === '1');
installPixelForge();
await import('@world/src/main.js');
installForgeBoard(document.getElementById('overlay-layer'), getWorldState);
installPixelIcons(document.getElementById('world-app'));
registerPixelSwords(window.__CLAUDE_ART_HOOKS__);
registerPixelCard(window.__CLAUDE_ART_HOOKS__, { bg, fg, order: ORDER_SLIPS.whiteFeather });
const enter = WorldEngine.prototype.enterArea;
WorldEngine.prototype.enterArea = function (to, ...a) { const ok = street || to === 'shop' || (corner && to === 'overworld'); if (!ok) { pop('那边还没换成像素画面，这版先看铺子和街角'); return; } return enter.call(this, to, ...a); };
// 演示用：随时换莱恩或艾拉。正式版沿用执照里的选择
const swap = Object.assign(document.createElement('button'), { type: 'button', className: 'btn pc-swap' }), nameSwap = () => { swap.textContent = getWorldState().smith.gender === 1 ? '换莱恩' : '换艾拉'; };
const setWho = (g) => { mutateWorld((s) => { s.smith.gender = g; s.smith.name = g === 1 ? s.smith.femaleName : s.smith.maleName; }); nameSwap(); };
swap.addEventListener('click', () => setWho(getWorldState().smith.gender === 1 ? 0 : 1)); nameSwap(); if (query.get('who') === 'ella') setWho(1); document.getElementById('world-app').append(swap);
let tip; function pop(text) { tip?.remove(); tip = Object.assign(document.createElement('div'), { className: 'pc-note', textContent: text }); document.getElementById('world-app').append(tip); setTimeout((e) => e.remove(), 2200, tip); }
document.addEventListener('click', (e) => { if (e.target.closest?.('button')?.textContent.includes('重开新进度')) { e.stopPropagation(); location.reload(); } }, true); // 演示的存档只在内存里，刷新就是重来
