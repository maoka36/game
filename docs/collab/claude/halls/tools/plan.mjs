// 两间屋子的平面图：在这里用「东、北、高」写，跑 node tools/plan.mjs 生成 rooms.json（房间左上角为原点，1 单位 = 1 美术像素）。
// 只有这里和 rooms3d.js 知道房间长什么样；游戏只读 rooms.json。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { P as at, sideOf } from '../../royal/play/scene.js';
const here = path.dirname(fileURLToPath(import.meta.url)), R1 = (v) => Math.round(v * 10) / 10;
function room(ox, oy, h) {
  const p = (e, n, y = 0) => { const [a, b] = at(e, n, h + y); return [R1(a - ox), R1(b - oy)]; };
  return { p, poly: (...q) => q.map((a) => p(...a)), rect: (e0, e1, n0, n1) => [p(e0, n0), p(e1, n0), p(e1, n1), p(e0, n1)], ring: (e, n, r) => Array.from({ length: 12 }, (_, i) => p(e + r * Math.cos(i * Math.PI / 6), n + r * Math.sin(i * Math.PI / 6))), base: (e0, e1, n) => [p(e0, n), p(e1, n)] };
}
const NOTE = { unit: '1 = 1 美术像素；原点在房间画面左上角；人物坐标是脚底', camera: '平行投影：方位 18°，地面纵深 0.5，竖直 1:1；人高 110', street: '街区坐标 = 房间坐标 + origin；第六轮 royal/play/scene.js 用的就是街区坐标' };
const H = room(576, -224, 54), L = room(1632, -128, 0), FEET = 14;
// 遮挡物的 base 是落地线：人脚在线上方就被它挡住。ids 是灰模里的部件名，finish.py 按它裁图
const hall = {
  roomId: 'royal-hall', name: '金狮公会 · 大厅', doorKey: 'guild', spotKey: 'guild-door', worldAnchor: 'royalGuildSteps', origin: [576, -224], size: [640, 640], floorHeight: 54, view: 0.70, lead: -26,
  points: {
    entry: { at: H.p(0, 24), face: 'up' }, exit: { at: H.p(0, -20), r: 46, face: 'down', text: '回广场' },
    greven: { at: H.p(-56, 204), r: 42, face: 'up', npc: H.p(0, 286), text: '和格雷文说话' }, register: { at: H.p(48, 204), r: 40, face: 'up', object: H.p(18, 252, 52), text: '看候补簿' },
    blades: { at: H.p(-120, 156), r: 42, face: 'side', object: H.p(-188, 158, 38), text: '看送检的剑' }, crest: { at: H.p(-84, 300), r: 36, face: 'up', object: H.p(-60, 396, 80), text: '看供货柜' }
  },
  floor: [H.poly([-46, -34], [46, -34], [46, -20], [226, -20], [226, 316], [-226, 316], [-226, -20], [-46, -20])],
  block: [H.rect(-60, 60, 220, 306), H.ring(-160, 236, 30), H.ring(168, 236, 30), H.rect(-240, -140, 108, 206), H.rect(-240, -156, 14, 76), H.rect(58, 82, 34, 214), H.rect(190, 240, 0, 140), H.rect(-240, -176, 308, 330)],
  occluders: [
    { key: 'desk', ids: ['desk', 'book'], base: H.base(-50, 50, 232) }, { key: 'counter', ids: ['counter', 'grille'], base: H.base(-154, 180, 328) },
    { key: 'column-w', ids: ['column'], base: H.base(-180, -140, 220), clip: [0, 330], tall: true }, { key: 'column-e', ids: ['column'], base: H.base(148, 188, 220), clip: [330, 640], tall: true },
    { key: 'ropes', ids: ['rope', 'queue-post'], base: [H.p(70, 206), H.p(70, 44)] }, { key: 'table', ids: ['table', 'blades'], base: H.base(-226, -150, 120) }, { key: 'cart', ids: ['cart'], base: H.base(-222, -168, 26) },
    { key: 'bench', ids: ['bench'], base: H.base(200, 230, 10) }, { key: 'scales', ids: ['scales'], base: H.base(-226, -190, 336) }, { key: 'front', ids: ['cutwall', 'door-post'], base: [...H.base(-252, -50, -40), ...H.base(50, 252, -40)] }
  ],
  people: [
    { key: 'greven', at: H.p(0, 286), r: 30, label: '格雷文' }, { key: 'clerk', at: H.p(120, 350), r: 20, label: '收单文书', still: true, face: -1 },
    { key: 'trader', at: H.p(112, 186), r: 26, label: '粮商', face: 1, say: ['我也排着呢。', '他翻一页，能翻半炷香。'] }, { key: 'carrier', at: H.p(118, 96), r: 26, label: '送矛的脚夫', face: 1, say: ['六支，一模一样。', '少一支都不收。'] }
  ],
  door: { outside: H.p(0, 4), through: H.p(0, 4), inside: H.p(0, 24) },
  exit: { zone: H.poly([-50, -40], [50, -40], [50, -14], [-50, -14]), dir: [0, 1], face: 'down', path: [H.p(0, -76)], stretch: H.p(0, -150) },
  lights: [[...H.p(-8, 96, 262), 92, '255,196,110', 0.2], [...H.p(0, 250, 60), 74, '255,206,130', 0.13], [...H.p(200, 34, 90), 60, '170,205,255', 0.13], [...H.p(200, 164, 90), 60, '170,205,255', 0.13], [...H.p(200, 306, 90), 56, '170,205,255', 0.13]],
  flames: Array.from({ length: 8 }, (_, i) => H.p(-8 + 36 * Math.cos(i * Math.PI / 4), 96 + 36 * Math.sin(i * Math.PI / 4), 231)),
  overlays: { register: { default: 'plain', at: 'register', states: { plain: null, pencilled: 'register-pencilled' }, rule: '只有掌柜答复过格雷文、并且真的写进候补簿，正式版才切到 pencilled' } },
  replaceable: ['base', 'occluders', 'greven', 'trader', 'carrier', 'register'], anchors: { stool: H.p(-78, 214), forgeStamp: H.p(-28, 250, 48) }
};
const lamp = {
  roomId: 'lamp-backroom', name: '街灯公会 · 后屋', doorKey: 'lamp-guild', spotKey: 'lamp-door', worldAnchor: 'bakeryBackroom', origin: [1632, -128], size: [352, 352], floorHeight: 0, view: 0.62,
  points: {
    entry: { at: L.p(964, 158), face: 'up' }, exit: { at: L.p(964, 140), r: 34, face: 'down', text: '回巷子' },
    maeve: { at: L.p(958, 214), r: 40, face: 'up', npc: L.p(930, 292), text: '和梅芙说话' }, rack: { at: L.p(1030, 318), r: 44, face: 'up', object: L.p(1037, 345, 70), text: '看巡防剑架' },
    window: { at: L.p(984, 330), r: 28, face: 'up', object: L.p(960, 350, 80), text: '看窗外' }, chair: { at: L.p(926, 178), r: 24, face: 'side', object: L.p(894, 215, 24), text: '看椅子' }
  },
  floor: [L.poly([946, 112], [982, 112], [982, 144], [1066, 144], [1066, 338], [916, 338], [916, 296], [864, 296], [864, 144], [946, 144])],
  block: [L.rect(846, 918, 290, 350), L.ring(872, 268, 24), L.rect(878, 984, 226, 284), L.rect(876, 914, 196, 234), L.rect(1026, 1086, 152, 270), L.rect(850, 926, 130, 184), L.rect(1012, 1088, 322, 350)],
  occluders: [
    { key: 'table', ids: ['table2'], base: L.base(888, 972, 234) }, { key: 'chair', ids: ['chair'], base: L.base(884, 908, 204) }, { key: 'bench', ids: ['bench-work'], base: L.base(1038, 1074, 160) },
    { key: 'sacks', ids: ['sacks'], base: L.base(858, 918, 148) }, { key: 'stove', ids: ['kettle'], base: L.base(856, 888, 256) }, { key: 'front', ids: ['cutwall', 'door-post'], base: [...L.base(840, 940, 122), ...L.base(988, 1090, 122)] }
  ],
  people: [{ key: 'maeve', at: L.p(930, 296), r: 26, label: '梅芙' }, { key: 'cat', at: L.p(888, 158), r: 8, lift: 40, label: '', face: 1, say: ['它睁开一只眼，又闭上了。'] }],
  door: { outside: L.p(964, 108), through: L.p(964, 124), inside: L.p(964, 160) },
  exit: { zone: L.poly([940, 104], [988, 104], [988, 144], [940, 144]), dir: [0, 1], face: 'down', path: [L.p(964, 124), L.p(964, 96)], stretch: L.p(962, 20) },
  lights: [[...L.p(882, 304, 26), 70, '255,140,50', 0.3], [...L.p(960, 340, 122), 80, '255,206,120', 0.22], [...L.p(930, 254, 50), 52, '255,200,120', 0.12], [...L.p(964, 120, 60), 40, '255,196,96', 0.1]],
  flames: [], lamps: [0, 1, 2, 4, 5].map((i) => L.p(928 + i * 13, 344, 121)), fire: L.p(882, 304, 16),
  overlays: { rack: { default: 'empty', at: 'rack', states: { empty: null, delivered: 'rack-delivered' }, rule: '只有真实交货凭据才切到 delivered；画的是剑样图、哈克的签收牌和艾琳的巡防挂签，不是那把剑本身' } },
  replaceable: ['base', 'occluders', 'maeve', 'cat', 'clutter', 'rack'], anchors: { workName: L.p(1037, 345, 100), forgeStamp: L.p(1037, 345, 60), guest: L.p(912, 200) }
};
for (const r of [hall, lamp]) {   // 回街时站回原来那一侧
  const [x, y] = r.exit.path.at(-1), w = [x + r.origin[0], y + r.origin[1]]; r.exit.landing = { street: w.map(R1), world: [Math.round(w[0] + 735), Math.round(w[1] + 3074)], side: sideOf(sideOf('front', ...w), ...w), radius: 46 };
  r.layers = [`${r.roomId}.png`, `${r.roomId}-occ.png`, 'people.png', 'overlays.png']; r.fallback = '图没载完或载入失败：不进门，留在街上，提示「门没推开，稍后再试」；人物图失败只少人，不挡路';
}
fs.writeFileSync(path.join(here, '../rooms.json'), JSON.stringify({ version: 1, notes: NOTE, rooms: { 'royal-hall': hall, 'lamp-backroom': lamp } }, null, 1).replace(/\[\s+([-\d.]+),\s+([-\d.]+)\s+\]/g, '[$1, $2]') + '\n'); console.log('rooms.json');
