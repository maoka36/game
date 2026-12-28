// 市场这一片的平面图：这里用「东、北、高」写，跑 node tools/plan.mjs 生成 ../market.json（街区局部坐标，1 单位 = 1 美术像素）。
// 只有这里和 street3d.js 知道街长什么样；play/ 里的程序只读 market.json。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { P } from '../../royal/play/scene.js';
const here = path.dirname(fileURLToPath(import.meta.url)), R1 = (v) => Math.round(v * 10) / 10;
const poly = (...q) => q.map((a) => P(...a)), rect = (e0, e1, n0, n1) => poly([e0, n0], [e1, n0], [e1, n1], [e0, n1]), ring = (e, n, r) => Array.from({ length: 16 }, (_, i) => P(e + r * Math.cos(i * Math.PI / 8), n + r * Math.sin(i * Math.PI / 8)));
// ── 街面 ───────────────────────────────────────
// 原来的后巷在 e=1230 收口。这条折线整条替换它：西段一个点不动，东头接进市场
const lane = poly([686, -250], [686, 214], [800, 214], [812, 150], [904, 150], [908, 112], [1040, 112], [1056, 92], [1094, 66], [1222, 66], [1222, -34], [1342, -34], [1342, -8], [1440, -8], [1442, 68], [1490, 68], [1490, 18], [1660, 18], [1660, 52], [1682, 52], [1682, -38], [1722, -38], [1722, -12], [2036, -12], [2036, -254], [1316, -254], [1290, -262], [1280, -254]);
// 可搬动的件。solid 是相对脚点的挡路范围（东西半宽、南北半深），base 是落地线的南北位置；换位置只改 at
const KIT = {
  fruit: { solid: [70, 34], base: -24, wide: 64 }, pots: { solid: [70, 34], base: -24, wide: 64 }, well: { solid: 46, base: -34, wide: 36 }, lamp: { solid: 12, base: -5, wide: 6 }, tree: { solid: 22, base: -13, wide: 15 },
  bench: { solid: [36, 14], base: -8, wide: 30 }, barrel: { solid: 21, base: -12, wide: 14 }, crate: { solid: [26, 20], base: -14, wide: 20 }, sign: { solid: 11, base: -4, wide: 30 }
};
const PROPS = [
  { id: 'fruit', kit: 'fruit', at: [1586, -118] }, { id: 'pots', kit: 'pots', at: [1926, -140] }, { id: 'well', kit: 'well', at: [1758, -132] },
  { id: 'sign', kit: 'sign', at: [1262, -196] }, { id: 'lamp-a', kit: 'lamp', at: [1408, -244] }, { id: 'lamp-b', kit: 'lamp', at: [1466, 34] }, { id: 'lamp-c', kit: 'lamp', at: [1850, -244] }, { id: 'lamp-d', kit: 'lamp', at: [1906, -28] },
  { id: 'tree-a', kit: 'tree', at: [1452, -30] }, { id: 'tree-b', kit: 'tree', at: [1996, -30] }, { id: 'tree-c', kit: 'tree', at: [1342, -240] }, { id: 'bench-a', kit: 'bench', at: [1500, -242] }, { id: 'bench-b', kit: 'bench', at: [1690, -242] }, { id: 'bench-c', kit: 'bench', at: [1786, -26] },
  { id: 'barrel-a', kit: 'barrel', at: [1666, 36] }, { id: 'barrel-b', kit: 'barrel', at: [1664, 6] }, { id: 'barrel-c', kit: 'barrel', at: [2020, -66] }, { id: 'crate-a', kit: 'crate', at: [1494, -152] }, { id: 'crate-b', kit: 'crate', at: [2014, -264] }, { id: 'crate-c', kit: 'crate', at: [1866, -152] }
].map((p) => { const k = KIT[p.kit], [e, n] = p.at; return { id: p.id, kit: p.kit, at: P(e, n), plan: [e, n], base: [P(e - k.wide, n + k.base), P(e + k.wide, n + k.base)], solid: Array.isArray(k.solid) ? rect(e - k.solid[0], e + k.solid[0], n - k.solid[1], n + k.solid[1]) : ring(e, n, k.solid) }; });
const ALT = { fruit: [1650, -120], pots: [1916, -128], 'bench-a': [1546, -242], 'crate-a': [1510, -200] };   // 第二套摆法：证明件挪开后地是完整的
const alt = Object.fromEntries(Object.entries(ALT).map(([id, [e, n]]) => { const k = KIT[PROPS.find((p) => p.id === id).kit]; return [id, { at: P(e, n), plan: [e, n], base: [P(e - k.wide, n + k.base), P(e + k.wide, n + k.base)], solid: rect(e - k.solid[0], e + k.solid[0], n - k.solid[1], n + k.solid[1]) }]; }));
// ── 屋子 ───────────────────────────────────────
function room(ox, oy) { const p = (e, n, y = 0) => { const [a, b] = P(e, n, y); return [R1(a - ox), R1(b - oy)]; }; return { p, poly: (...q) => q.map((a) => p(...a)), rect: (e0, e1, n0, n1) => [p(e0, n0), p(e1, n0), p(e1, n1), p(e0, n1)], ring: (e, n, r) => Array.from({ length: 12 }, (_, i) => p(e + r * Math.cos(i * Math.PI / 6), n + r * Math.sin(i * Math.PI / 6))), base: (e0, e1, n) => [p(e0, n), p(e1, n)] }; }
const S = room(2000, -120), V = room(2464, -184);
const shop = {
  roomId: 'bakery-front', name: '面包房 · 前店', doorKey: 'bakery-front', spotKey: 'mk-bakery', origin: [2000, -120], size: [352, 352], floorHeight: 0, view: 0.62,
  points: { entry: { at: S.p(1370, 46), face: 'up' }, exit: { at: S.p(1370, 28), r: 32, face: 'down', text: '回街上' }, counter: { at: S.p(1340, 92), r: 34, face: 'up', object: S.p(1348, 130, 44), text: '看今天的面包' }, oven: { at: S.p(1298, 92), r: 26, face: 'up', object: S.p(1273, 200, 40), text: '看烤炉' }, inner: { at: S.p(1268, 54), r: 26, face: 'up', object: S.p(1246, 172, 60), text: '看里头那扇门' } },
  floor: [S.poly([1350, -10], [1390, -10], [1390, 30], [1410, 30], [1410, 112], [1256, 112], [1256, 34], [1350, 34])],
  block: [S.rect(1240, 1284, 70, 130), S.rect(1284, 1420, 104, 152), S.ring(1402, 96, 16)],
  occluders: [{ key: 'counter', ids: ['sh-counter'], base: S.base(1286, 1410, 112) }, { key: 'sacks', ids: ['sh-sacks'], base: S.base(1248, 1278, 72) }, { key: 'inner', ids: ['sh-inner'], base: S.base(1236, 1250, 140) }, { key: 'front', ids: ['sh-cut', 'sh-post'], base: [...S.base(1236, 1346, 4), ...S.base(1394, 1432, 4)] }],
  people: [{ key: 'baker', at: S.p(1362, 176), r: 22, label: '面包师傅', face: -1, reach: 84, say: ['刚出炉，篮子里那几根还烫手。', '要找里屋的人，走河边那扇小门。'] }],
  door: { outside: S.p(1370, -8), through: S.p(1370, 12), inside: S.p(1370, 48) }, exit: { zone: S.poly([1344, -6], [1396, -6], [1396, 34], [1344, 34]), dir: [0, 1], face: 'down', path: [S.p(1370, 12), S.p(1370, -22)], stretch: S.p(1370, -110) },
  lights: [[...S.p(1273, 192, 22), 66, '255,140,50', 0.3], [...S.p(1307, 214, 80), 52, '255,206,120', 0.22], [...S.p(1348, 130, 50), 54, '255,200,120', 0.1]], flames: [], lamps: [S.p(1307, 210, 80)], fire: S.p(1273, 192, 14), overlays: {}
};
const tavern = {
  roomId: 'kettle-tavern', name: '铜壶酒馆', doorKey: 'kettle-tavern', spotKey: 'mk-tavern', origin: [2464, -184], size: [416, 352], floorHeight: 0, view: 0.62,
  points: { entry: { at: V.p(1856, 74), face: 'up' }, exit: { at: V.p(1856, 54), r: 32, face: 'down', text: '回街上' }, hearth: { at: V.p(1812, 162), r: 30, face: 'up', object: V.p(1781, 200, 50), text: '烤烤火' }, shelf: { at: V.p(1858, 110), r: 26, face: 'up', object: V.p(1920, 206, 70), text: '看架上的铜壶' } },
  floor: [V.poly([1836, 8], [1878, 8], [1878, 54], [1980, 54], [1980, 130], [1846, 130], [1846, 186], [1744, 186], [1744, 54], [1836, 54])],
  block: [V.rect(1846, 1992, 126, 222), V.rect(1902, 1968, 106, 130), V.ring(1776, 124, 36), V.ring(1744, 100, 14), V.ring(1808, 104, 15), V.rect(1728, 1782, 40, 78), V.rect(1918, 1992, 50, 114)],
  occluders: [{ key: 'bar', ids: ['tv-bar'], base: V.base(1857, 1984, 136) }, { key: 'stools', ids: ['tv-stools'], base: V.base(1876, 1966, 110) }, { key: 'table-a', ids: ['tv-table-a', 'tv-seats'], base: V.base(1738, 1816, 100) }, { key: 'barrels', ids: ['tv-barrels'], base: V.base(1732, 1780, 46) }, { key: 'table-b', ids: ['tv-table-b'], base: V.base(1926, 1980, 62) }, { key: 'front', ids: ['tv-cut', 'tv-post'], base: [...V.base(1722, 1828, 30), ...V.base(1884, 2002, 30)] }],
  people: [{ key: 'barkeep', at: V.p(1906, 184), r: 22, label: '酒馆掌柜', face: -1, reach: 84, say: ['热的苹果汁，壶刚离火。', '站着喝也行，靠火那边暖和。'] }, { key: 'patron', at: V.p(1752, 170), r: 22, label: '歇脚的老船工', face: 1, say: ['涨水的日子都走完了。', '这火比船篷底下强。'] }],
  door: { outside: V.p(1856, -12), through: V.p(1856, 30), inside: V.p(1856, 76) }, exit: { zone: V.poly([1830, 10], [1884, 10], [1884, 60], [1830, 60]), dir: [0, 1], face: 'down', path: [V.p(1856, 30), V.p(1856, -26)], stretch: V.p(1856, -110) },
  lights: [[...V.p(1781, 206, 26), 74, '255,140,50', 0.32], [...V.p(1840, 118, 86), 70, '255,206,120', 0.2], [...V.p(1920, 206, 70), 60, '255,190,110', 0.1]], flames: [], lamps: [V.p(1840, 112, 86)], fire: V.p(1781, 204, 18), overlays: {}
};
for (const r of [shop, tavern]) { const [x, y] = r.exit.path.at(-1), w = [x + r.origin[0], y + r.origin[1]]; r.exit.landing = { street: w.map(R1), world: [Math.round(w[0] + 735), Math.round(w[1] + 3074)], side: 'front', radius: 46 }; r.layers = [`${r.roomId}.png`, `${r.roomId}-occ.png`]; r.fallback = '图没载完或载入失败：不进门，留在街上，提示「门没推开，稍后再试」'; }
const M = {
  version: 1,
  notes: { unit: '1 = 1 美术像素；坐标是第六轮的街区局部坐标，世界坐标 = 局部 + (735, 3074)；人物坐标是脚底', camera: '平行投影：方位 18°，地面纵深 0.5，竖直 1:1；人高 110。x = 950 + e·cos18° − n·sin18°，y = 384 − 0.5(e·sin18° + n·cos18°) − 高', demo: 'patrol 的两处停靠点只用于样片，不是正式巡逻站点（正式三处是 square_south / canal_east / north_watch）' },
  patch: { x: 2016, y: -352, w: 1024, h: 952, joins: 'royal/play/art/front5.png', seam: [2016, 2112] }, bounds: { right: 3040, bottom: 600 },
  adjacency: [{ from: '面包房后巷', to: '面包房门前', at: P(1230, -120), kind: '同一片地面，不换场景' }, { from: '面包房门前', to: '市场', at: P(1450, -120), kind: '同一片地面' }, { from: '市场', to: 'bakery-front', kind: '门' }, { from: '市场', to: 'kettle-tavern', kind: '门' }, { from: '市场', to: '东门外', kind: '城门关着，没有路' }, { from: 'bakery-front', to: 'lamp-backroom', kind: '只画了门，不通' }],
  lane, props: PROPS, altProps: alt, kit: KIT,
  walls: [{ key: 'parapet', clip: [P(1284, -268, 36), P(2098, -268, 36), P(2098, -294, 0), P(1284, -294, 0)], balls: [1297, 1560, 1830].map((e) => [...P(e, -281, 30), 22, 34]), base: [P(1290, -288), P(2094, -288)] }],
  spots: [
    { id: 'mk-bakery', at: P(1370, -14), r: 40, action: 'mk-enter', room: 'bakery-front', text: '进面包房' }, { id: 'mk-tavern', at: P(1856, -20), r: 44, action: 'mk-enter', room: 'kettle-tavern', text: '进铜壶酒馆' },
    { id: 'mk-sign', at: P(1262, -170), r: 40, over: 116, text: '看路牌', say: ['白牌画着面包圈，木牌画着铜壶。', '绿牌只有一盏小灯，指回河边那扇门。'] }, { id: 'mk-window', at: P(1292, -42), r: 36, over: 70, text: '看看面包', say: ['和河边窗台上的是同一炉。'] },
    { id: 'mk-well', at: P(1758, -194), r: 40, over: 90, text: '看水井', say: ['井沿磨得发亮。', '灯帽也是绿的。'] }, { id: 'mk-cloth', at: P(1575, 12), r: 38, over: 90, text: '看布样', say: ['橱窗里摆的是布样，今天不开张。'] },
    { id: 'mk-view', at: P(1580, -246), r: 40, over: 60, text: '往下看', say: ['底下是南边的街区，一层屋顶挨一层。'] }, { id: 'mk-gate', at: P(2026, -160), r: 44, over: 100, text: '看东门', say: ['门闩落着，得等天亮才开。'] }
  ],
  edges: [{ east: 2028, dir: [1, 0], text: '东门关着，外头还没画' }],
  folk: [{ id: 'mk-fruiter', key: 'fruiter', at: P(1500, -106), face: -1, label: '水果摊主', say: ['苹果按个卖，梨按筐卖。', '挑吧，别捏。'] }, { id: 'mk-potter', key: 'potter', at: P(1956, -190), face: -1, label: '卖陶罐的', say: ['有裂的都挑出去了。', '绿釉的那几只装得住汤。'] }, { id: 'mk-shopper', key: 'shopper', at: P(1622, -176), face: 1, label: '买菜的人', say: ['我就看看，还没想好晚上吃什么。'] }],
  patrol: { demo: true, id: 'eileen', name: '艾琳', speed: 74, label: '艾琳', stops: [{ id: 'demo-tavern-sign', at: P(1724, -62), face: -1, hold: 4.2, act: 'hilt' }, { id: 'demo-bakery-corner', at: P(1440, -150), face: 1, hold: 3.4, act: 'look' }], route: [P(1724, -62), P(1630, -48), P(1470, -48), P(1440, -150)], wait: 34, pass: 36 },
  lights: [[...P(1290, 20, 60), 62, '255,180,80', 0.2], [...P(1370, 24, 50), 54, '255,190,90', 0.2], [...P(1356, 0, 130), 40, '255,196,96', 0.12], [...P(1575, 66, 56), 56, '255,190,100', 0.12], [...P(1764, 40, 54), 46, '255,180,80', 0.2], [...P(1856, 40, 50), 60, '255,180,80', 0.24], [...P(1948, 40, 54), 46, '255,180,80', 0.2], [...P(1722, -10, 200), 50, '255,190,90', 0.12]],
  lampLight: { lamp: [0, -104, 44, '255,206,110', 0.26], well: [0, -102, 40, '255,206,110', 0.2] }, smoke: [P(1279, 167, 362), P(1973, 118, 402)], river: null,
  rooms: { 'bakery-front': shop, 'kettle-tavern': tavern }
};
fs.writeFileSync(path.join(here, '../market.json'), JSON.stringify(M, null, 1).replace(/\[\s+([-\d.]+),\s+([-\d.]+)\s+\]/g, '[$1, $2]') + '\n'); console.log('market.json', Math.round(fs.statSync(path.join(here, '../market.json')).size / 1024) + ' KB');
