import '../demo/sandbox.js';
import { WorldRenderer } from '@world/src/renderer.js';
import { WorldEngine } from '@world/src/world-engine.js';
import { INTERIORS } from '@world/src/interiors.js';
import { mutateWorld } from '@world/src/state.js';
import { ORDER_SLIPS } from '@world/src/forge-data.js';
import css from './pixel-ui.css?inline';
import { installPixelShop } from './pixel-shop.js';
import { installPixelForge } from './pixel-forge.js';
import { installPixelIcons } from './pixel-icons.js';
import { registerPixelSwords } from './pixel-sword.js';
import { registerPixelCard } from './pixel-card.js';
import shop from './art/shop.png?inline';
import people from './art/people.png?inline';
import meta from './art/people.json';
import bg from './art/card-bg.png?inline';
import fg from './art/card-lea.png?inline';
document.head.append(Object.assign(document.createElement('style'), { textContent: css })); document.fonts.load('12px PX', '铁匠A');
mutateWorld((s) => { s.location.x = 236; s.location.y = 462; }); // 演示从草垫前开始
installPixelShop({ WorldRenderer, WorldEngine, INTERIORS, mutateWorld }, { shop, people, meta });
installPixelForge();
await import('@world/src/main.js');
installPixelIcons(document.getElementById('world-app'));
registerPixelSwords(window.__CLAUDE_ART_HOOKS__);
registerPixelCard(window.__CLAUDE_ART_HOOKS__, { bg, fg, order: ORDER_SLIPS.whiteFeather });
// 这一版只重画了铁匠铺：门先不通街上，免得走进旧画面
const enter = WorldEngine.prototype.enterArea;
WorldEngine.prototype.enterArea = function (to, ...a) { if (to !== 'shop') { pop('街上还没换成像素画面，这版先看铁匠铺'); return; } return enter.call(this, to, ...a); };
let tip; function pop(text) { tip?.remove(); tip = Object.assign(document.createElement('div'), { className: 'pc-note', textContent: text }); document.getElementById('world-app').append(tip); setTimeout((e) => e.remove(), 2200, tip); }
document.addEventListener('click', (e) => { if (e.target.closest?.('button')?.textContent.includes('重开新进度')) { e.stopPropagation(); location.reload(); } }, true); // 演示的存档只在内存里，刷新就是重来
