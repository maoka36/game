// 表情样片：第八轮整套照旧跑，只换人物的脸。存档只放内存。
import '../../market/play/main.js';
import { WorldEngine } from '@world/src/world-engine.js'; import { getWorldState } from '@world/src/state.js'; import { CHARACTER_COMFORT } from '@world/src/forge-data.js';
import { FOLK } from '../../royal/play/scene.js'; import market from '../../market/market.json'; import halls from '../../halls/rooms.json';
import { mood, react, watchMoods, watchTalk } from './mood.js'; import css from './faces.css?inline'; import fontCss from './font.css?inline';
document.head.append(Object.assign(document.createElement('style'), { textContent: css + '\n' + fontCss }));
const app = document.getElementById('world-app'), layer = document.getElementById('overlay-layer'), query = new URLSearchParams(location.search), H = window.__HALLS__, K = window.__MARKET__;
const watch = watchMoods(CHARACTER_COMFORT.bran.comfortMax), talk = watchTalk([FOLK, market.folk, ...Object.values(market.rooms).map((r) => r.people), ...Object.values(halls.rooms).map((r) => r.people)]); let was = false;
const step = WorldEngine.prototype.step; WorldEngine.prototype.step = function (dt, ...a) {
  const r = step.call(this, dt, ...a), open = !layer.hidden, room = this.area === 'overworld' || this.area === 'shop' ? null : K.shops.mine(this.area) ? K.shops.state() : H.rooms.state();
  watch(getWorldState(), dt, open); talk({ line: room ? room.speech : H.district.state().speech, maeve: this.area === 'lamp-backroom' && room.acts.maeve, nora: open && !was && this.nearby?.action === 'talk-nora' }); was = open; return r;
};
// 样片开关：直接看某一种表情，不用真去打剑
const box = Object.assign(document.createElement('div'), { className: 'fc-box' }), btn = (text, fn) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn fc-btn', textContent: text }); b.addEventListener('click', () => { fn(b); b.blur(); }); return b; };
const list = Object.assign(document.createElement('div'), { className: 'fc-list', hidden: true }), swap = btn('看旧脸', (b) => { mood.old = !mood.old; b.textContent = mood.old ? '看新脸' : '看旧脸'; });
list.append(swap, ...[['打出好剑', 'good'], ['剑打坏了', 'bad'], ['莉雅收剑', 'delivered'], ['派活给芬恩', 'job'], ['夸布兰', 'praise'], ['给他太重的剑', 'heavy']].map(([t, what]) => btn(t, () => { if (mood.old) swap.click(); mood.clear(); react(what, 4); })));
box.append(btn('表情', () => { list.hidden = !list.hidden; }), list); app.append(box); if (query.has('faces')) list.hidden = false;
window.__FACES__ = { mood, react };
