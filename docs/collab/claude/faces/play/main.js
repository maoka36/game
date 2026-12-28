// 表情试做样片：第八轮整套照旧跑，只换艾拉和布兰的脸。存档只放内存。
import '../../market/play/main.js';
import { WorldEngine } from '@world/src/world-engine.js'; import { getWorldState } from '@world/src/state.js'; import { CHARACTER_COMFORT } from '@world/src/forge-data.js';
import { mood, watchMoods } from './mood.js'; import css from './faces.css?inline'; import fontCss from './font.css?inline';
document.head.append(Object.assign(document.createElement('style'), { textContent: css + '\n' + fontCss }));
const app = document.getElementById('world-app'), layer = document.getElementById('overlay-layer'), watch = watchMoods(CHARACTER_COMFORT.bran.comfortMax), query = new URLSearchParams(location.search);
const step = WorldEngine.prototype.step; WorldEngine.prototype.step = function (dt, ...a) { const r = step.call(this, dt, ...a); watch(getWorldState(), dt, !layer.hidden); return r; };
// 样片开关：直接看某一种表情，不用真去打剑
const box = Object.assign(document.createElement('div'), { className: 'fc-box' }), btn = (text, fn) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn fc-btn', textContent: text }); b.addEventListener('click', () => { fn(b); b.blur(); }); return b; };
const list = Object.assign(document.createElement('div'), { className: 'fc-list', hidden: true }), swap = btn('看旧脸', (b) => { mood.old = !mood.old; b.textContent = mood.old ? '看新脸' : '看旧脸'; });
list.append(swap, ...[['打出好剑', 'ella', 'joy'], ['剑打坏了', 'ella', 'frown'], ['交货收工钱', 'ella', 'smile'], ['夸布兰', 'bran', 'grin'], ['给他太重的剑', 'bran', 'grit']].map(([t, who, face]) => btn(t, () => { if (mood.old) swap.click(); mood.set(who, face, 4); })));
box.append(btn('表情', () => { list.hidden = !list.hidden; }), list); app.append(box); if (query.has('faces')) list.hidden = false;
window.__FACES__ = { mood };
