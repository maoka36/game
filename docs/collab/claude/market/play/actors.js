// 人物绘制的包装：别人照旧，只有 key 为 eileen 的那位交给 eileen.js，分身子、佩剑、手臂三层画。
import { createCast as make } from '../../pixel/pixel-actors.js'; import { drawEileenPatrolCanvas } from './eileen.js'; import { patrol } from './patrol.js'; import { sword } from './preview.js';
export * from '../../pixel/pixel-actors.js';
export function createCast(g, sheet, P) {
  const cast = make(g, sheet, P); if (!P.eileen) return cast; const idle = cast.idle;
  cast.idle = (name, x, y, flip, t, seed) => (name === 'eileen' ? drawEileenPatrolCanvas(g, { ...patrol.look(), x, y, t, ...sword.forDraw() }) : idle(name, x, y, flip, t, seed));
  return cast;
}
