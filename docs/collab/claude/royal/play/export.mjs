// node export.mjs：把游戏里实际用的走动数据写成 ../district.json，给 Codex 和说明图用。scene.js 是唯一来源
import fs from 'node:fs'; import * as S from './scene.js';
const here = new URL('.', import.meta.url), art = JSON.parse(fs.readFileSync(new URL('art/scene.json', here))), old = JSON.parse(fs.readFileSync(new URL('../district.json', here))), at = (e, n, h = 0) => S.P(e, n, h);
const { scenes } = old; scenes.east = { x: 1248, y: -200, w: 384, h: 904 };
fs.writeFileSync(new URL('../district.json', here), JSON.stringify({
  unit: '1 = 1 美术像素；世界坐标 = 街区坐标 + (735,3074)', camera: { yaw: 18, depth: 0.5, person: 110, view: [260, 523], foot: { street: 0.62, square: 0.84, quay: 0.84, bakery: 0.68 } }, scenes,
  sides: 'front = 平时；back = 公会背后。过拱门中线、东侧通道或后巷时按脚下位置换面', floor: S.FLOOR, block: S.BLOCK, spots: S.SPOTS.map(({ id, at, r, side, action }) => ({ id, at, r, side: side || '两面', action: action || '说话' })), folk: S.FOLK.map(({ id, at, label }) => ({ id, at, label })),
  occluders: art.occ.map(({ key, state, x, y, w, h, base }) => ({ key, state, box: [x, y, w, h], base })), doors: { shop: { at: S.DOOR, to: '铺内' }, guild: { at: at(0, 6, 54), to: '公会大厅（未做）' }, 'lamp-guild': { at: at(964, 112), to: '街灯公会屋内（未做）' } },
  links: [{ a: 'street', b: 'square', at: [576, 600], how: '同一地面，镜头连续卷动' }, { a: 'square', b: 'quay', at: at(288, 22), how: '镜头不动；过拱门中线，公会剖到脚踝高，约 0.2 秒' }, { a: 'square', b: 'quay', at: at(606, 22), how: '绕过东侧民居，换面规则相同' }, { a: 'quay', b: 'bakery', at: at(690, 150), how: '同一地面，镜头连续卷动' }]
}, null, 1)); console.log('district.json 已更新');
