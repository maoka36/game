// 王都街区的走动数据。坐标 = 美术像素，第五轮街角左上角是 (0,0)；世界地图锚点见 capital/space.js。
// 由来见 ../tools/district.py。换底图不用改这里，除非建筑挪了位置。
const C = Math.cos(Math.PI / 10), S = Math.sin(Math.PI / 10), R = (v) => Math.round(v * 10) / 10;
export const P = (e, n, h = 0) => [R(950 + e * C - n * S), R(384 - 0.5 * (e * S + n * C) - h)];   // 东、北、高 → 画面
export const north = (x, y) => (384 - y) / 0.5 * C - (x - 950) * S;                                 // 平地上的画面点 → 往北多少
const east = (x, y) => (x - 950) * C + ((384 - y) / 0.5) * S;
const poly = (...q) => q.map((a) => P(...a)), ring = (e, n, r) => Array.from({ length: 16 }, (_, i) => P(e + r * Math.cos(i * Math.PI / 8), n + r * Math.sin(i * Math.PI / 8)));
export const DOOR = [160, 356], WORLD = [735, 3074];
const ARCH = poly([256, -46], [320, -46], [320, 84], [256, 84]), EAST = poly([532, -60], [694, -60], [694, 90], [532, 90]);
const LANE = poly([686, -250], [686, 214], [800, 214], [812, 150], [904, 150], [908, 112], [1040, 112], [1056, 92], [1094, 66], [1230, 66], [1230, -250]);
const STAIRS = poly([-118, -230], [118, -230], [118, -92, 54], [54, -40, 54], [44, 14, 54], [-44, 14, 54], [-54, -40, 54], [-118, -92, 54]);
// front = 平时；back = 公会背后。拱门、东侧通道和后巷两边都算，走到那里再换
export const FLOOR = {
  front: [
    [[110, 360], [144, 358], [176, 352], [204, 340], [240, 338], [262, 336], [290, 344], [352, 326], [378, 302], [392, 284], [482, 284], [486, 322], [508, 352], [526, 394], [540, 436], [556, 500], [590, 578], [636, 584], [770, 690], [330, 690], [180, 640], [40, 610], [6, 566], [6, 384], [40, 374], [64, 366]],
    poly([-428, -266], [-340, -266], [-340, -40], [-318, -34], [-240, -34], [-150, -52], [-150, -226], [172, -226], [172, -44], [240, -34], [340, -54], [694, -54], [694, -560], [-250, -640], [-428, -640]), STAIRS, ARCH, EAST, LANE],
  back: [poly([128, 72], [256, 72], [320, 72], [334, 78], [694, 78], [694, 216], [128, 216]), ARCH, EAST, LANE]
};
// Physical footprints in street pixels, never the whole roof or sprite.
// FLOOR supplies the outer walls. These solids carve out the parts which
// protrude into the road. Keep the centre of the stairs and arch open.
export const STREET_SOLIDS = {
  front: {
    shopBarrelLeft: [[15, 348], [55, 348], [55, 362], [42, 369], [17, 364]],
    shopBarrelRight: [[237, 311], [279, 311], [277, 337], [256, 343], [237, 338]],
    shopCorner: [[278, 302], [301, 302], [301, 352], [277, 352]],
    westHouse: [[565, 396], [694, 396], [697, 560], [614, 575], [571, 510]],
    eastHouse: [[1250, 282], [1464, 245], [1464, 328], [1284, 357], [1250, 302]],
    stairWest: [[819, 361], [850, 360], [906, 507], [876, 514], [835, 453]],
    stairEast: [[1077, 300], [1106, 300], [1156, 465], [1130, 471], [1092, 362]],
    fountain: ring(112, -470, 90),
    noticeBoard: poly([-258, -178], [-170, -178], [-170, -156], [-258, -156]),
    squareLamp: ring(-262, -318, 13),
    bench: poly([166, -84], [238, -84], [238, -56], [166, -56])
  },
  back: {
    quayWest: ring(196, 212, 13), archLamp: ring(340, 150, 13), quayEast: ring(586, 212, 13)
  },
  both: {
    guidePost: ring(748, 62, 11),
    yardTable: poly([1050, -16], [1130, -16], [1130, 16], [1050, 16]),
    yardBucket: ring(1088, -40, 16),
    yardCrate: poly([776, 150], [816, 150], [816, 196], [776, 196]),
    lampHouse: [[1750, 128], [1907, 128], [1907, 165], [1776, 187], [1750, 170]],
    yardStack: [[1899, 112], [1959, 111], [1959, 167], [1940, 174], [1899, 165]]
  }
};
// Market props append their own solid polygons in extend(). Decorative
// overhangs, shadows, water shimmer and the overhead arch have no extra hitbox.
export const BLOCK = Object.fromEntries(Object.entries(STREET_SOLIDS).map(([side, parts]) => [side, Object.values(parts)]));
const inside = (Q, x, y) => { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [a, b] = Q[i], [c, d] = Q[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) r = !r; } return r; };
export const onFloor = (side, x, y) => FLOOR[side].some((q) => inside(q, x, y)) && !BLOCK[side].some((q) => inside(q, x, y)) && !BLOCK.both.some((q) => inside(q, x, y));
export const onStairs = (x, y) => inside(STAIRS, x, y);
export const sideOf = (side, x, y) => {   // 人过拱门中线才换面，来回留 10 的余量，站在线上不会闪
  if (side === 'front' && onStairs(x, y) && !inside(ARCH, x, y)) return side; if (!inside(ARCH, x, y) && !inside(EAST, x, y) && !inside(LANE, x, y)) return side;
  const n = north(x, y); return side === 'front' ? (n > 27 ? 'back' : side) : n < 17 ? 'front' : side;
};
export function slide(side, x, y, dx, dy) {
  if (!onFloor(side, x, y)) return nearestStreet(side, x, y) ?? [DOOR[0], DOOR[1] + 6];
  if (onFloor(side, x + dx, y + dy)) return [x + dx, y + dy];
  for (const a of [0.45, -0.45, 0.9, -0.9, 1.3, -1.3]) { const c = Math.cos(a), s = Math.sin(a), nx = x + (dx * c - dy * s) * c, ny = y + (dx * s + dy * c) * c; if (onFloor(side, nx, ny)) return [nx, ny]; }
  return [x, y];
}
export function nearestStreet(side, x, y) { for (let r = 3; r < 90; r += 3) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r; if (onFloor(side, nx, ny)) return [nx, ny]; } return null; }
// 镜头：人落在画面多高的位置。广场上放低，好抬头看公会
const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
export const lookAt = (side, x) => (side === 'back' || x > 1300 ? mix(0.84, 0.68, (x - 1450) / 200) : mix(0.62, 0.84, (x - 400) / 280));
export function camLimit(side, x, y, vw, vh) {
  const cx = Math.max(side === 'back' ? 960 : 0, Math.min(2112 - vw, x - vw / 2)), top = cx < 576 ? 0 : cx + vw > 1536 ? -200 : Math.max(-320, -(cx - 576) * 4);
  return [cx, Math.max(top, Math.min(800 - vh, y))];
}
export const zone = (side, x, y) => (x > 1545 ? '面包房后巷' : side === 'back' ? '河岸' : x < 590 ? '铁匠街' : '金狮公会广场');
// 走到画面尽头时的提示
export const EDGE = [
  { over: (s, x, y) => s === 'front' && y < 292 && x < 500 && x > 360, dir: [0, -1], text: '再往北就是城门' },
  { over: (s, x, y) => (s === 'front' && (y > 640 || x > 640 && x < 1560 && north(x, y) < -530)) || (x > 1560 && north(x, y) < -228), dir: [0, 1], id: 'south', text: '南街正在修路，沿广场向北走' },
  { over: (s, x, y) => s === 'front' && x > 1300 && north(x, y) < -262 && east(x, y) > 672, dir: [1, 0], text: '绕过墙角就能进巷子' },
  { over: (s, x) => s === 'back' && x < 1030, dir: [-1, 0], text: '上游不通，顺河走到面包房' },
  { over: (s, x, y) => s === 'back' && y < 222 && x > 1440 && x < 1580, dir: [0, -1], text: '桥在检修，往东走有家面包房' },

];
// 站在街上的人。side 表示哪一面看得见
export const FOLK = [
  { id: 'guard-l', key: 'guard', at: P(-84, -72, 54), face: -1, label: '公会卫兵', side: 'front', say: ['进门登记，出门左转。', '签字的事？今天没有会签的人。'] },
  { id: 'guard-r', key: 'guard', at: P(84, -72, 54), face: 1, label: '公会卫兵', side: 'front', say: ['台阶擦过了，慢点走。', '河边走右边的拱门。'] },
  { id: 'nora', key: 'nora', at: P(195, -154), face: 1, label: '诺拉', side: 'front', action: 'talk-nora', text: '与诺拉交谈（登记、指引）' },
  { id: 'clerk', key: 'clerk', at: P(-292, -212), face: 1, label: '公会文书', side: 'front', say: ['委托单都在板上，自己看。', '少一个签名，这张就得退。'] }
];
export const SPOTS = [
  { id: 'gate', at: [430, 302], side: 'front', r: 62, action: 'go-north', text: '出北门 · 去原野' },
  { id: 'shop-door', at: DOOR, r: 58, action: 'enter-shop', text: '进入自家铁匠铺', side: 'front' },
  { id: 'guild-door', at: P(0, 4, 54), r: 46, action: 'talk-greven', text: '进门找会长格雷文（评级）', side: 'front' },
  { id: 'board', at: P(-214, -186), r: 44, say: ['委托、寻人、旧告示，一层压一层。', '最底下那张画着一盏灯和两条巷子。'], text: '看告示板', side: 'front', over: 100 },
  { id: 'guide', at: P(748, 48), r: 40, say: ['石牌画着金狮，指回广场。', '木牌没有字，只挂了一盏绿帽小灯。'], text: '看路牌', over: 124 },
  { id: 'bread', at: P(866, 146), r: 44, say: ['窗台上的面包还是热的。'], text: '看看面包', over: 90 },
  { id: 'lamp-door', at: P(964, 108), r: 42, say: ['门里亮着灯，有人在说话。', '一阵麦香从门缝里飘出来。'], text: '敲后屋的门', over: 118 }
];
export const LIGHTS = [[132, 268, 58, '255,130,40', 0.22], [160, 372, 92, '255,120,50', 0.16], [18, 208, 40, '255,190,90', 0.18], [252, 214, 30, '255,170,80', 0.15], [410, 152, 22, '255,226,160', 0.16], [453, 184, 26, '255,226,160', 0.2],
  [...P(-262, -318, 115), 34, '220,236,255', 0.22, 'front'], [...P(0, 0, 150), 60, '255,190,90', 0.16, 'front'], [...P(340, 150, 34), 40, '255,196,96', 0.24], [...P(196, 212, 105), 40, '255,190,90', 0.24, 'back'], [...P(586, 212, 105), 40, '255,190,90', 0.24],
  [...P(748, 62, 102), 30, '255,196,96', 0.24], [...P(926, 98, 96), 42, '255,196,96', 0.26], [...P(1012, 130, 68), 46, '255,170,70', 0.18], [...P(866, 196, 54), 50, '255,170,70', 0.18], [...P(440, 574, 88), 26, '255,226,150', 0.14]];
export const SMOKE = [[232, 14], P(866, 255, 384)];
export const WATER = { street: [[432, 122, 500, 184], [470, 190, 512, 226]], river: poly([60, 300, -60], [1100, 300, -60], [1100, 505, -60], [60, 505, -60]), pool: [...P(112, -470, 31), 50, 25], gutter: [P(-180, -236), P(-54, -236), P(64, -236), P(315, -236), P(315, 226)] };
