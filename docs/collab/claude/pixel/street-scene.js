// 铺门外街角的场景数据。坐标 = 背景图像素（576×576）。换背景图时只改这里。
export const SIZE = [576, 576];
export const AIR = '#1d1a2a';
export const DOOR = [160, 356];                      // 门阶前的站位，对应引擎的出门点
export const WORLD_DOOR = [895, 3430];
// 能走的地面：门前石坪，再沿右边的巷子往河边走
export const FLOOR = [[110, 360], [144, 358], [176, 352], [204, 340], [240, 338], [262, 336], [290, 344], [352, 326], [378, 302], [392, 284], [482, 284], [484, 300], [486, 322], [512, 356], [536, 394], [566, 424], [570, 566], [6, 566], [6, 384], [40, 374], [64, 366]];
export const BLOCK = [];
export const PROPS = [
  { base: [[20, 354], [54, 354]], poly: [[[20, 322], [26, 311], [44, 309], [56, 318], [56, 346], [50, 358], [28, 360], [21, 346]]] },   // 左边的木桶
];
export const GLOWS = [[132, 268, 58, '255,130,40', 0.22], [160, 372, 92, '255,120,50', 0.16], [18, 208, 40, '255,190,90', 0.18], [252, 214, 30, '255,170,80', 0.15], [410, 152, 22, '255,226,160', 0.16], [453, 184, 26, '255,226,160', 0.2]];
export const SMOKE = [[232, 14]];
export const WATER = [[432, 122, 500, 184], [470, 190, 512, 226]];
export const LEA_ROAD = [[DOOR[0] + 8, DOOR[1] + 4], [250, 392], [350, 384], [410, 344], [434, 300], [440, 262], [441, 244]];   // 莉雅去西桥，画面里走这条
export const EDGE = [ // 走到画面尽头时的提示：over 判断位置，dir 是往外走的方向
  { over: (x, y) => y < 292 && x > 360, dir: [0, -1], text: '河边那段还没画，先逛到这儿' },
  { over: (x, y) => y > 556, dir: [0, 1], text: '南边的广场还没画，先逛到这儿' },
];
const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) r = !r; } return r; };
export const onStreet = (x, y) => inside(FLOOR, x, y) && !BLOCK.some((b) => inside(b, x, y));
// 沿墙滑行；如果起点落在墙里（别处传送过来），退回门口
export function slideStreet(x, y, dx, dy) {
  if (!onStreet(x, y)) return onStreet(DOOR[0], DOOR[1] + 6) ? [DOOR[0], DOOR[1] + 6] : [x, y];
  if (onStreet(x + dx, y + dy)) return [x + dx, y + dy];
  for (const a of [0.45, -0.45, 0.9, -0.9, 1.3, -1.3]) { const c = Math.cos(a), s = Math.sin(a), nx = x + (dx * c - dy * s) * c, ny = y + (dx * s + dy * c) * c; if (onStreet(nx, ny)) return [nx, ny]; }
  return [x, y];
}
