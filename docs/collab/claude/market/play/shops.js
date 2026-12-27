// 面包房前店、铜壶酒馆：直接用第七轮的 pixel-rooms.js 再开一份，不另写引擎。
// 第七轮的程序安装时要给大厅和后屋登记门牌、进屋时默认有梅芙那套表演；这里只在安装那一刻递上门牌，再给一个走不到的站位，让那套表演空转。
import { installPixelRooms } from '../../halls/play/pixel-rooms.js';
export function installShops(core, art, tools) {
  const rooms = { ...art.rooms }; let booting = true;
  for (const [id, spotKey] of [['royal-hall', 'guild-door'], ['lamp-backroom', 'lamp-door']]) Object.defineProperty(rooms, id, { enumerable: false, get: () => (booting ? { spotKey } : undefined) });
  for (const r of Object.values(rooms)) Object.defineProperty(r.points, 'maeve', { enumerable: false, value: { at: [-9999, -9999], r: 0 } });
  const api = installPixelRooms(core, { ...art, rooms }, tools); booting = false; const Engine = core.WorldEngine, find = Engine.prototype.findNearestInteractable;
  const look = Object.fromEntries(Object.values(rooms).flatMap((r) => Object.entries(r.points).filter(([, p]) => p.object).map(([k, p]) => [r.roomId + '/' + k, p.text])));
  Engine.prototype.findNearestInteractable = function (s) { let r = find.call(this, s); const here = rooms[s.location.area], { x, y } = s.location;
    if (here && r?.action !== 'hall-exit' && (r || (!api.cross && !api.state().speech))) for (const q of here.people) if (q.reach && Math.abs(q.at[0] - x) < 14 && Math.abs(q.at[1] - y) * 1.5 < q.reach) r = { id: q.key, key: q.key, x: q.at[0], y: q.at[1], radius: q.reach, label: `与${q.label}搭话`, action: 'hall-look' };   // 隔着柜台也能搭话
    if (r && rooms[s.location.area] && look[s.location.area + '/' + r.key]) r.label = look[s.location.area + '/' + r.key]; return r; };
  return Object.assign(api, { mine: (a) => Object.hasOwn(art.rooms, a) });
}
// 屋里「看东西」的话：第七轮的话写死在它自己的表里，所以每样东西在这里登记成一个不画出来的「人」
export const LOOKS = {
  'bakery-front': { counter: ['圆的甜，长的咸。', '最边上那盘是给早班留的。'], oven: ['一座炉子两边用。', '那头的屋里也暖和。'], inner: ['门后就是临河那间屋子。', '伙计说这边不走客人。'] },
  'kettle-tavern': { hearth: ['铜壶挂在火上，咕嘟咕嘟。'], shelf: ['架上一排铜壶，擦得能照人。', '最大的那只挂在门外当招牌。'] }
};
