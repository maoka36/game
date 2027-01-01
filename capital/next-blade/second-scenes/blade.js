// 这把剑怎么画。外观优先问外面要（deps.look(item)，正式版给成品自己的 look），没给就按握法用铺里的样剑。只读，不改物品。
import { GY, partMiddle, swordLook, swordFlat, swordHeld } from '../../forge/sword.js';
let given = null;
export const useLook = fn => { given = fn; };
export const twoHand = item => item?.grip === 'two';
export const lookOf = item => swordLook(item,given?.(item) || item?.look);
const handle = item => item?.handle || 'wood';
// 人手里的大小：握柄中点在原点，剑尖朝右
export function held(g, item, angle = 0) { const c = swordHeld(lookOf(item), handle(item)); g.save(); g.rotate(angle); g.drawImage(c, -12, -10, c.width / 2, 20); g.restore(); }
export const flat = (item, o = {}) => swordFlat(lookOf(item), handle(item), o);      // 近景用，剑尖朝右，带炉印

// 腰间仍用玩家的剑柄。护手前只画鞘，收剑时刃不会从盾边或鞘尾穿出来。
export function sheathed(g, item, angle) {
  const look = lookOf(item), c = swordHeld(look, handle(item));
  const mouth = Math.round((partMiddle(look.form)[1] - GY) / 4), length = Math.ceil(look.L / 4) + 2;
  g.save(); g.rotate(angle); g.imageSmoothingEnabled = false;
  const width = 12 + mouth + 1;
  g.drawImage(c, 0, 0, width * 2, c.height, -12, -10, width, 20);
  g.translate(mouth + 1, 0);
  g.fillStyle = '#16162e'; g.fillRect(0, -3, length, 6);
  g.fillStyle = '#38467b'; g.fillRect(1, -2, length - 3, 2);
  g.fillStyle = '#a87a34'; g.fillRect(0, -3, 3, 6); g.fillRect(length - 3, -2, 3, 4);
  g.fillStyle = '#e6c878'; g.fillRect(0, -3, 3, 2); g.fillRect(length - 3, -2, 3, 1);
  g.restore();
}
