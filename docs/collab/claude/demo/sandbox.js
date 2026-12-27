// 只给演示页用：存档只放内存，不碰原试玩进度，刷新即重来；开局直接站在柜台前。必须先于游戏主程序执行。
import { mutateWorld, resetWorldOnly } from '@world/src/state.js';
const mem = new Map();
Object.defineProperty(window, 'localStorage', { value: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } } });
resetWorldOnly();
mutateWorld((s) => { s.smith.licensed = true; s.smith.signboardHung = true; s.location.x = 300; s.location.y = 206; });
