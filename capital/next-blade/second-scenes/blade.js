// 这把剑怎么画。外观优先问外面要（deps.look(item)，正式版给成品自己的 look），没给就按握法用铺里的样剑。只读，不改物品。
import { plainLook, swordFlat, swordHeld } from '../../forge/sword.js';
let given = null;
export const useLook = fn => { given = fn; };
export const twoHand = item => item?.grip === 'two';
export const lookOf = item => given?.(item) || item?.look || plainLook(twoHand(item) ? 'broad' : 'willow');
const handle = item => item?.handle || 'wood';
// 人手里的大小：握柄中点在原点，剑尖朝右
export function held(g, item, angle = 0) { const c = swordHeld(lookOf(item), handle(item)); g.save(); g.rotate(angle); g.drawImage(c, -12, -10, c.width / 2, 20); g.restore(); }
export const flat = (item, o = {}) => swordFlat(lookOf(item), handle(item), o);      // 近景用，剑尖朝右，带炉印
