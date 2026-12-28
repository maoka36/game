// 2.5D 中世纪奇幻动漫画风（赛璐珞分级光影 + 暖棕墨线 + 预烘焙高细节地表 + 景深排序建筑与二头身动漫角色）
import { GRADES, MAT, OUTPOSTS, QUALITY, WORLD } from '../sim/data';
import type { Gear } from '../sim/craft';
import type { AmbientNpc, SquadUnit, WorldDrop, WorldEntity } from '../sim/world';

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(Math.max(0, Math.min(255, k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join('')}`;
}

const INK = '#2b1e1a';

/** 确定性伪随机，保证静态装饰（花草、石砖、树木）每一帧稳定不闪 */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export interface SceneryProp {
  kind: 'tree' | 'pine' | 'deadtree' | 'house' | 'forge' | 'guild' | 'market' | 'fountain' | 'windmill' | 'tavern' | 'minehead' | 'fort' | 'campfire' | 'wagon' | 'lamp';
  x: number;
  y: number;
  scale?: number;
  label?: string;
  sub?: string;
}

export const WORLD_PROPS: SceneryProp[] = [
  // 晨曦王都核心广场（紧凑精致布局：一进游戏同屏即见左铁匠铺、中喷泉、右冒险者公会、前城门与绿树街灯！）
  { kind: 'forge', x: 895, y: 3365, label: '自家铁匠铺', sub: '锻刀 · 设备 · 修满耐久' },
  { kind: 'guild', x: 1310, y: 3360, label: '冒险者公会', sub: '求购单 · 升勋章 · 招队友' },
  { kind: 'fountain', x: 1100, y: 3385 },
  { kind: 'market', x: 1100, y: 3555, label: '王都总商会', sub: '扩容行囊 · 采购物资' },
  { kind: 'house', x: 690, y: 3255, scale: 0.9 },
  { kind: 'house', x: 700, y: 3530, scale: 0.94 },
  { kind: 'house', x: 1515, y: 3255, scale: 0.9 },
  { kind: 'house', x: 1500, y: 3530, scale: 0.94 },
  { kind: 'tree', x: 805, y: 3205, scale: 0.92 },
  { kind: 'tree', x: 1395, y: 3205, scale: 0.92 },
  { kind: 'tree', x: 820, y: 3510, scale: 0.88 },
  { kind: 'tree', x: 1385, y: 3510, scale: 0.88 },
  { kind: 'lamp', x: 1010, y: 3155 },
  { kind: 'lamp', x: 1190, y: 3155 },
  { kind: 'lamp', x: 995, y: 3445 },
  { kind: 'lamp', x: 1205, y: 3445 },

  // 1阶聚落：风车溪村
  { kind: 'windmill', x: 1565, y: 2610, label: '风车溪村', sub: '1阶据点 · 商贩与村长委托' },
  { kind: 'campfire', x: 1495, y: 2685 },
  { kind: 'wagon', x: 1615, y: 2710 },

  // 2阶聚落：河湾商驿
  { kind: 'tavern', x: 410, y: 1920, label: '河湾商驿', sub: '2阶据点 · 军需与赏金任务' },
  { kind: 'campfire', x: 455, y: 1995 },
  { kind: 'wagon', x: 340, y: 2010 },

  // 3阶聚落：萤火矿工营
  { kind: 'minehead', x: 1715, y: 1920, label: '萤火矿工营', sub: '3阶据点 · 稀有矿商与快轨' },
  { kind: 'campfire', x: 1660, y: 1995 },
  { kind: 'wagon', x: 1785, y: 2005 },

  // 4阶聚落：灰烬前哨堡
  { kind: 'fort', x: 1100, y: 1085, label: '灰烬前哨堡', sub: '4阶壁垒 · 王牌军需与终局讨伐' },
  { kind: 'campfire', x: 1100, y: 1165 },
];

// 自动生成错落有致的吉卜力风树林与枯木
for (let i = 0; i < 68; i++) {
  const rx = 110 + hash(i * 3 + 1) * (WORLD.width - 220);
  const ry = 200 + hash(i * 3 + 2) * 2780;
  // 避开主干道、河流、城墙及据点安全圈
  if (Math.abs(ry - 3050) < 95 || (ry > 2140 && ry < 2295)) continue;
  if (Math.abs(rx - 1100) < 155 && ry > 2250) continue;
  if (Math.abs(rx - 560) < 140 && ry > 1380 && ry < 2350) continue;
  if (Math.abs(rx - 1620) < 140 && ry > 1380 && ry < 2350) continue;
  if (Math.abs(rx - 1100) < 190 && ry < 1320) continue;
  if (OUTPOSTS.some(o => Math.hypot(o.x - rx, o.y - ry) < o.safeRadius + 55)) continue;
  const kind = ry < 1260 ? 'deadtree' : rx > 1120 && ry < 2200 ? 'pine' : hash(i * 7) > 0.35 ? 'tree' : 'pine';
  WORLD_PROPS.push({ kind, x: Math.round(rx), y: Math.round(ry), scale: 0.82 + hash(i * 11) * 0.36 });
}

let terrainCache: HTMLCanvasElement | null = null;

/** 一次性预烘焙 2200×3800 赛璐珞动漫地表（石板广场、青苔碎石、蜿蜒林道、溪流拱桥、矿轨与熔岩裂隙） */
export function getTerrainCanvas(): HTMLCanvasElement {
  if (terrainCache) return terrainCache;
  const cv = document.createElement('canvas');
  cv.width = WORLD.width;
  cv.height = WORLD.height;
  const c = cv.getContext('2d')!;

  // 1. 四大生态柔和渐变基底
  const bg = c.createLinearGradient(0, 0, 0, WORLD.height);
  bg.addColorStop(0, '#3a201d');      // 4阶北 烬火玄武岩
  bg.addColorStop(0.31, '#4c2c24');
  bg.addColorStop(0.35, '#687d56');   // 2/3阶过渡带
  bg.addColorStop(0.57, '#7cb356');   // 1阶 翠风暖绿草甸
  bg.addColorStop(0.79, '#88be60');
  bg.addColorStop(0.81, '#cfc09e');   // 0阶 王都暖砂石板
  bg.addColorStop(1, '#bfa982');
  c.fillStyle = bg;
  c.fillRect(0, 0, WORLD.width, WORLD.height);

  // 东路 3 阶青石矿脉冷灰蓝岩层覆叠
  const mineGrad = c.createRadialGradient(1650, 1740, 120, 1650, 1740, 720);
  mineGrad.addColorStop(0, '#496175');
  mineGrad.addColorStop(0.75, '#556e7d');
  mineGrad.addColorStop(1, 'rgba(85,110,125,0)');
  c.fillStyle = mineGrad;
  c.fillRect(1060, 1220, 1140, 1020);

  // 西路 2 阶断桥秋林暖褐草地覆叠
  const westGrad = c.createRadialGradient(540, 1750, 100, 540, 1750, 680);
  westGrad.addColorStop(0, '#8f9952');
  westGrad.addColorStop(0.8, '#7f964f');
  westGrad.addColorStop(1, 'rgba(127,150,79,0)');
  c.fillStyle = westGrad;
  c.fillRect(0, 1220, 1120, 1020);

  // 2. 草甸亮色阳光斑块（吉卜力风明暗草坡）
  for (let i = 0; i < 95; i++) {
    const x = hash(i * 5 + 3) * WORLD.width;
    const y = 1320 + hash(i * 5 + 4) * 1700;
    if (x > 1150 && y < 2180) continue;
    c.fillStyle = i % 2 ? 'rgba(176, 224, 108, 0.24)' : 'rgba(72, 120, 58, 0.16)';
    c.beginPath();
    c.ellipse(x, y, 70 + hash(i) * 110, 36 + hash(i + 9) * 52, 0, 0, Math.PI * 2);
    c.fill();
  }

  // 3. 蜿蜒手绘泥土道路（多层描边：深褐路肩 → 暖黄沙土路心）
  const drawRoad = (pts: [number, number][], width: number) => {
    for (const [w, col] of [[width + 18, 'rgba(92, 68, 42, 0.45)'], [width, '#d8be8e'], [width * 0.62, '#e7d2a8']] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
      c.stroke();
    }
  };
  // 王都主干道 → 北城门 → 1阶草甸岔口
  drawRoad([[1100, 3720], [1100, 3050], [1100, 2740]], 96);
  drawRoad([[760, 3460], [1100, 3440], [1430, 3440]], 78);
  // 岔向风车溪村 & 东矿桥
  drawRoad([[1100, 2740], [1490, 2690], [1635, 2220], [1680, 1980], [1690, 1440]], 70);
  // 岔向西石拱桥 & 断桥古道
  drawRoad([[1100, 2740], [720, 2560], [550, 2220], [455, 1980], [520, 1450]], 70);
  // 两路北上汇入灰烬前哨堡 → 灾厄巨像王座
  drawRoad([[520, 1450], [820, 1240], [1100, 1150]], 64);
  drawRoad([[1690, 1440], [1380, 1240], [1100, 1150], [1100, 420]], 68);

  // 4. 晨曦王都：绿茵庭院衬底 + 中央圆形花岗岩喷泉广场与十字大道（告别单调空旷黄砖地！）
  c.fillStyle = '#78ab52';
  c.fillRect(60, 3066, WORLD.width - 120, 710);
  // 庭院明暗草坪斑块与花坛
  for (let i = 0; i < 45; i++) {
    const gx = 120 + hash(i * 17 + 1) * (WORLD.width - 240);
    const gy = 3090 + hash(i * 17 + 2) * 650;
    c.fillStyle = i % 2 ? 'rgba(168, 219, 105, 0.32)' : 'rgba(56, 105, 48, 0.2)';
    c.beginPath(); c.ellipse(gx, gy, 65, 34, 0, 0, Math.PI * 2); c.fill();
  }
  // 王都石板大道 + 圆形中心广场
  c.fillStyle = '#cab48e';
  c.strokeStyle = '#7a6548';
  c.lineWidth = 5;
  c.beginPath();
  c.roundRect(810, 3190, 580, 415, 36);
  c.fill(); c.stroke();
  c.fillRect(1020, 3055, 160, 680);
  // 喷泉同心圆花纹地砖
  for (const rad of [165, 118, 76]) {
    c.strokeStyle = 'rgba(110, 86, 58, 0.38)';
    c.lineWidth = 3;
    c.beginPath(); c.ellipse(1100, 3385, rad, rad * 0.68, 0, 0, Math.PI * 2); c.stroke();
  }
  // 精致错缝暖砂石砖纹理
  for (let i = 0; i < 340; i++) {
    const sx = 822 + hash(i * 13 + 1) * 556;
    const sy = 3075 + hash(i * 13 + 2) * 535;
    if ((sy < 3195 || sy > 3595) && (sx < 1025 || sx > 1175)) continue;
    const sw = 20 + hash(i * 13 + 3) * 18;
    const sh = 12 + hash(i * 13 + 4) * 9;
    c.fillStyle = i % 3 === 0 ? '#bea780' : i % 3 === 1 ? '#d9c8a7' : '#cbb692';
    c.beginPath(); c.roundRect(sx, sy, sw, sh, 4); c.fill();
    c.strokeStyle = 'rgba(84, 60, 40, 0.28)'; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = 'rgba(255, 250, 234, 0.35)';
    c.fillRect(sx + 2, sy + 1.5, sw * 0.5, 2);
  }

  // 5. 银月溪河（y: 2180..2255）+ 西石拱桥 + 东矿木铁轨桥
  const riverG = c.createLinearGradient(0, 2178, 0, 2258);
  riverG.addColorStop(0, '#367899');
  riverG.addColorStop(0.5, '#4fa5c7');
  riverG.addColorStop(1, '#316d8c');
  c.fillStyle = '#6e5c49';
  c.fillRect(0, 2170, WORLD.width, 96);
  c.fillStyle = riverG;
  c.fillRect(0, 2180, WORLD.width, 75);
  // 浪花高光纹
  c.strokeStyle = 'rgba(230, 252, 255, 0.55)';
  c.lineWidth = 2.5;
  for (let x = 30; x < WORLD.width; x += 75) {
    c.beginPath();
    c.moveTo(x, 2202 + (x % 20));
    c.quadraticCurveTo(x + 22, 2195 + (x % 20), x + 44, 2202 + (x % 20));
    c.stroke();
  }
  // 西石拱桥 (x: 430..670)
  c.fillStyle = '#b9a88e';
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(430, 2162, 240, 110, 10);
  c.fill();
  c.stroke();
  for (let bx = 446; bx < 660; bx += 36) {
    c.fillStyle = '#8f7d65';
    c.fillRect(bx, 2164, 24, 12);
    c.fillRect(bx, 2258, 24, 12);
  }
  // 东矿木桥与矿车铁轨 (x: 1510..1760)
  c.fillStyle = '#8c5e37';
  c.beginPath();
  c.roundRect(1510, 2162, 250, 110, 8);
  c.fill();
  c.stroke();
  c.strokeStyle = '#4e311b';
  c.lineWidth = 2;
  for (let py = 2172; py < 2268; py += 14) {
    c.beginPath();
    c.moveTo(1514, py);
    c.lineTo(1756, py);
    c.stroke();
  }
  // 东路矿车铁轨延伸
  c.strokeStyle = '#3b434d';
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(1618, 2300); c.lineTo(1618, 1560);
  c.moveTo(1652, 2300); c.lineTo(1652, 1560);
  c.stroke();

  // 6. 中部险峻分水山脊 (x: 1055..1145, y: 1330..2175)
  c.fillStyle = '#534c4a';
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(1055, 1335, 90, 835, 28);
  c.fill();
  c.stroke();
  c.fillStyle = '#756c68';
  c.beginPath();
  c.roundRect(1067, 1345, 42, 810, 18);
  c.fill();

  // 7. 4阶烬火裂谷：赤红发光熔岩裂隙
  for (let i = 0; i < 34; i++) {
    const lx = 140 + hash(i * 19 + 1) * (WORLD.width - 280);
    const ly = 160 + hash(i * 19 + 2) * 920;
    if (Math.abs(lx - 1100) < 120) continue;
    c.strokeStyle = 'rgba(255, 102, 26, 0.55)';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(lx, ly);
    c.lineTo(lx + 45 - hash(i) * 90, ly + 28);
    c.lineTo(lx + 75 - hash(i + 3) * 150, ly + 62);
    c.stroke();
    c.strokeStyle = '#ffd25a';
    c.lineWidth = 3;
    c.stroke();
  }

  // 8. 晨曦王都北城墙与宏伟北城门 (y: 3050, 开口 x: 950..1250)
  const drawWall = (x1: number, x2: number) => {
    c.fillStyle = '#6c635b';
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.fillRect(x1, 3028, x2 - x1, 44);
    c.strokeRect(x1, 3028, x2 - x1, 44);
    c.fillStyle = '#9e9285';
    c.fillRect(x1 + 3, 3030, x2 - x1 - 6, 14);
    for (let cx = x1 + 8; cx < x2 - 24; cx += 38) {
      c.fillStyle = '#afa395';
      c.fillRect(cx, 3016, 22, 16);
      c.strokeRect(cx, 3016, 22, 16);
    }
  };
  drawWall(0, 950);
  drawWall(1250, WORLD.width);
  // 城门双塔楼
  for (const tx of [932, 1268]) {
    c.fillStyle = '#82776d';
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(tx - 34, 2988, 68, 92, 10);
    c.fill();
    c.stroke();
    c.fillStyle = '#a8382b';
    c.beginPath();
    c.moveTo(tx - 40, 2994);
    c.lineTo(tx, 2954);
    c.lineTo(tx + 40, 2994);
    c.closePath();
    c.fill();
    c.stroke();
  }

  // 9. 手绘草簇与野花点缀
  for (let i = 0; i < 360; i++) {
    const gx = 80 + hash(i * 23 + 1) * (WORLD.width - 160);
    const gy = 1320 + hash(i * 23 + 2) * 1680;
    if (gy > 2165 && gy < 2270) continue;
    const isMine = gx > 1140 && gy < 2180;
    if (isMine) {
      // 矿区发光小蓝晶簇
      if (i % 4 !== 0) continue;
      c.fillStyle = '#7be3ff';
      c.beginPath();
      c.moveTo(gx, gy - 8); c.lineTo(gx + 5, gy + 3); c.lineTo(gx - 5, gy + 3);
      c.closePath();
      c.fill();
      continue;
    }
    c.strokeStyle = '#4e8a38';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(gx, gy); c.lineTo(gx - 5, gy - 9);
    c.moveTo(gx, gy); c.lineTo(gx + 1, gy - 11);
    c.moveTo(gx, gy); c.lineTo(gx + 6, gy - 8);
    c.stroke();
    if (i % 5 === 0) {
      c.fillStyle = i % 10 === 0 ? '#fff6c4' : i % 15 === 0 ? '#9be0ff' : '#ffb8c9';
      c.beginPath();
      c.arc(gx + 2, gy - 11, 3.2, 0, Math.PI * 2);
      c.fill();
    }
  }

  terrainCache = cv;
  return cv;
}

/** 画地面据点安全光环 */
export function drawOutpostAuras(c: CanvasRenderingContext2D, t: number) {
  for (const op of OUTPOSTS) {
    if (op.id === 'capital') continue;
    c.save();
    const pulse = 0.75 + Math.sin(t * 2.5) * 0.15;
    const g = c.createRadialGradient(op.x, op.y, op.safeRadius * 0.3, op.x, op.y, op.safeRadius);
    g.addColorStop(0, 'rgba(255, 214, 120, 0.18)');
    g.addColorStop(0.85, 'rgba(130, 235, 155, 0.14)');
    g.addColorStop(1, 'rgba(130, 235, 155, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(op.x, op.y, op.safeRadius, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = `rgba(165, 245, 175, ${0.42 * pulse})`;
    c.lineWidth = 2.5;
    c.setLineDash([10, 8]);
    c.stroke();
    c.restore();
  }
}

/** 绘制中世纪动漫画风建筑、吉卜力层次树木、风车、篝火与快驿马车 */
export function drawProp(c: CanvasRenderingContext2D, p: SceneryProp, t: number) {
  c.save();
  c.translate(p.x, p.y);
  const sc = p.scale ?? 1;
  c.scale(sc, sc);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (p.kind === 'tree') {
    // 树冠冷色投影
    c.fillStyle = 'rgba(30, 48, 56, 0.24)';
    c.beginPath(); c.ellipse(6, 8, 42, 17, 0, 0, Math.PI * 2); c.fill();
    // 树干
    c.fillStyle = '#784e32'; c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-10, 6); c.quadraticCurveTo(-7, -18, -11, -34);
    c.lineTo(11, -34); c.quadraticCurveTo(7, -18, 12, 6);
    c.closePath(); c.fill(); c.stroke();
    // 三层赛璐珞云团树冠（深青绿阴影 → 翡翠中调 → 阳光柠檬绿亮面）
    const sway = Math.sin(t * 1.6 + p.x * 0.02) * 2.2;
    const puff = (x: number, y: number, r: number, dark: string, mid: string, hi: string) => {
      c.fillStyle = dark; c.beginPath(); c.arc(x + sway, y + 5, r, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = mid; c.beginPath(); c.arc(x + sway, y, r * 0.94, 0, Math.PI * 2); c.fill();
      c.fillStyle = hi; c.beginPath(); c.ellipse(x + sway - r * 0.16, y - r * 0.28, r * 0.58, r * 0.36, -0.2, 0, Math.PI * 2); c.fill();
    };
    puff(-22, -48, 25, '#2f6e49', '#4f9e52', '#95d96a');
    puff(22, -46, 24, '#2f6e49', '#4f9e52', '#95d96a');
    puff(0, -64, 30, '#32754d', '#5cb356', '#b0eb78');
  } else if (p.kind === 'pine') {
    c.fillStyle = 'rgba(26, 40, 52, 0.26)';
    c.beginPath(); c.ellipse(5, 7, 32, 13, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#634029'; c.strokeStyle = INK; c.lineWidth = 3;
    c.fillRect(-7, -18, 14, 24); c.strokeRect(-7, -18, 14, 24);
    for (let lv = 0; lv < 3; lv++) {
      const y0 = -16 - lv * 22, w = 36 - lv * 7;
      c.fillStyle = lv === 2 ? '#4d8f68' : '#386e54';
      c.beginPath();
      c.moveTo(0, y0 - 34); c.lineTo(w, y0); c.lineTo(-w, y0);
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#7ec487';
      c.beginPath();
      c.moveTo(0, y0 - 32); c.lineTo(-3, y0 - 4); c.lineTo(-w + 6, y0 - 2);
      c.closePath(); c.fill();
    }
  } else if (p.kind === 'deadtree') {
    c.fillStyle = 'rgba(20, 10, 10, 0.32)';
    c.beginPath(); c.ellipse(4, 5, 26, 10, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#241715'; c.lineWidth = 7;
    c.beginPath();
    c.moveTo(0, 4); c.lineTo(-2, -36); c.lineTo(-20, -56);
    c.moveTo(-2, -28); c.lineTo(18, -48);
    c.stroke();
    c.strokeStyle = '#5c4138'; c.lineWidth = 3; c.stroke();
  } else if (p.kind === 'campfire') {
    const glow = c.createRadialGradient(0, -6, 4, 0, -6, 68);
    glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
    glow.addColorStop(1, 'rgba(255, 110, 30, 0)');
    c.fillStyle = glow; c.beginPath(); c.arc(0, -6, 68, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6e655f'; c.strokeStyle = INK; c.lineWidth = 2.5;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      c.beginPath(); c.arc(Math.cos(a) * 16, Math.sin(a) * 8, 5.5, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    const fh = 22 + Math.sin(t * 11) * 4;
    c.fillStyle = '#ff7b29';
    c.beginPath(); c.moveTo(-12, 0); c.quadraticCurveTo(-4, -fh, 0, -fh - 6); c.quadraticCurveTo(8, -fh * 0.8, 12, 0); c.fill();
    c.fillStyle = '#ffe47a';
    c.beginPath(); c.moveTo(-6, 0); c.quadraticCurveTo(0, -fh * 0.7, 6, 0); c.fill();
  } else if (p.kind === 'wagon') {
    c.fillStyle = 'rgba(30,20,14,0.26)';
    c.beginPath(); c.ellipse(0, 10, 38, 13, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#875732'; c.strokeStyle = INK; c.lineWidth = 3;
    c.fillRect(-30, -14, 60, 18); c.strokeRect(-30, -14, 60, 18);
    // 白色篷布拱顶
    c.fillStyle = '#efe3c8';
    c.beginPath();
    c.moveTo(-28, -14); c.bezierCurveTo(-28, -46, 28, -46, 28, -14);
    c.closePath(); c.fill(); c.stroke();
    for (const wx of [-18, 18]) {
      c.fillStyle = '#5e3a1e';
      c.beginPath(); c.arc(wx, 7, 10, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#d9a441';
      c.beginPath(); c.arc(wx, 7, 3.5, 0, Math.PI * 2); c.fill();
    }
  } else if (p.kind === 'lamp') {
    const lg = c.createRadialGradient(0, -44, 2, 0, -44, 46);
    lg.addColorStop(0, 'rgba(255, 222, 130, 0.65)');
    lg.addColorStop(1, 'rgba(255, 175, 60, 0)');
    c.fillStyle = lg; c.beginPath(); c.arc(0, -44, 46, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4a3d38'; c.strokeStyle = INK; c.lineWidth = 2.6;
    c.fillRect(-3, -46, 6, 48); c.strokeRect(-3, -46, 6, 48);
    c.fillStyle = '#ffe27a';
    c.beginPath(); c.roundRect(-7, -56, 14, 14, 4); c.fill(); c.stroke();
  } else if (p.kind === 'fountain') {
    c.fillStyle = 'rgba(40,35,30,0.24)';
    c.beginPath(); c.ellipse(0, 8, 56, 24, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#b8afa2'; c.strokeStyle = INK; c.lineWidth = 3.5;
    c.beginPath(); c.ellipse(0, 0, 50, 22, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#56b8d9';
    c.beginPath(); c.ellipse(0, -2, 41, 16, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#cfc7ba';
    c.fillRect(-8, -28, 16, 26); c.strokeRect(-8, -28, 16, 26);
    const sp = 6 + Math.sin(t * 7) * 3;
    c.strokeStyle = '#d9f8ff'; c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, -28); c.quadraticCurveTo(-18, -44 - sp, -22, -6);
    c.moveTo(0, -28); c.quadraticCurveTo(18, -44 - sp, 22, -6);
    c.stroke();
  } else {
    drawAnimeBuilding(c, p, t);
  }

  if (p.label) {
    c.font = '700 13px "PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",sans-serif';
    const tw = Math.max(c.measureText(p.label).width + 22, p.sub ? 144 : 92);
    const by = p.kind === 'fort' || p.kind === 'guild' || p.kind === 'windmill' ? -136 : -118;
    c.fillStyle = 'rgba(36, 22, 15, 0.86)';
    c.strokeStyle = '#e0ad4e';
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(-tw / 2, by, tw, p.sub ? 36 : 24, 9);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffe9b5';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(p.label, 0, by + (p.sub ? 12 : 12));
    if (p.sub) {
      c.font = '500 10.5px "PingFang SC","Microsoft YaHei",sans-serif';
      c.fillStyle = '#d8c29d';
      c.fillText(p.sub, 0, by + 26);
    }
  }
  c.restore();
}

function drawAnimeBuilding(c: CanvasRenderingContext2D, p: SceneryProp, t: number) {
  c.strokeStyle = INK;
  c.lineWidth = 3.5;
  // 建筑接地冷投影
  c.fillStyle = 'rgba(35, 28, 34, 0.26)';
  c.beginPath();
  c.ellipse(6, 10, p.kind === 'guild' ? 92 : 76, 26, 0, 0, Math.PI * 2);
  c.fill();

  if (p.kind === 'forge') {
    // 半木结构铁匠工坊 + 露天红热锻炉 + 烟囱
    c.fillStyle = '#6c625c';
    c.fillRect(36, -112, 24, 65); c.strokeRect(36, -112, 24, 65);
    c.fillStyle = '#efe0c4';
    c.fillRect(-66, -64, 132, 70); c.strokeRect(-66, -64, 132, 70);
    // 木筋梁
    c.strokeStyle = '#6b4428'; c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-66, -32); c.lineTo(66, -32);
    c.moveTo(0, -64); c.lineTo(0, 6);
    c.stroke();
    c.strokeStyle = INK; c.lineWidth = 3.5;
    // 锻炉拱门与炉火辉光
    c.fillStyle = '#291a16';
    c.beginPath(); c.arc(-28, 6, 22, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    const fg = c.createRadialGradient(-28, -2, 3, -28, -2, 48);
    fg.addColorStop(0, 'rgba(255,215,105,0.95)');
    fg.addColorStop(1, 'rgba(255,105,25,0)');
    c.fillStyle = fg; c.beginPath(); c.arc(-28, -2, 48, 0, Math.PI * 2); c.fill();
    // 陶瓦斜屋顶（带亮边分级）
    c.fillStyle = '#b54632';
    c.beginPath(); c.moveTo(-78, -60); c.lineTo(0, -108); c.lineTo(78, -60); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#d46248';
    c.beginPath(); c.moveTo(-72, -62); c.lineTo(0, -105); c.lineTo(0, -62); c.closePath(); c.fill();
    // 门前铁砧
    c.fillStyle = '#505864';
    c.fillRect(22, -8, 28, 12); c.strokeRect(22, -8, 28, 12);
  } else if (p.kind === 'guild') {
    // 皇家蓝金双层冒险者公会大厅
    c.fillStyle = '#f3e5ca';
    c.fillRect(-80, -76, 160, 84); c.strokeRect(-80, -76, 160, 84);
    c.fillStyle = '#38598a';
    c.beginPath(); c.moveTo(-94, -72); c.lineTo(0, -126); c.lineTo(94, -72); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#4e76b0';
    c.beginPath(); c.moveTo(-88, -74); c.lineTo(0, -123); c.lineTo(0, -74); c.closePath(); c.fill();
    // 拱门与金色徽记盾牌
    c.fillStyle = '#6e4526';
    c.beginPath(); c.roundRect(-20, -36, 40, 44, [18, 18, 0, 0]); c.fill(); c.stroke();
    for (const wx of [-52, 52]) {
      c.fillStyle = '#ffd670';
      c.beginPath(); c.roundRect(wx - 11, -52, 22, 26, 8); c.fill(); c.stroke();
    }
    c.fillStyle = '#f5be41';
    c.beginPath(); c.arc(0, -76, 15, 0, Math.PI * 2); c.fill(); c.stroke();
  } else if (p.kind === 'market') {
    // 红白条纹集市蓬摊
    c.fillStyle = '#8c5a32';
    c.fillRect(-58, -22, 116, 26); c.strokeRect(-58, -22, 116, 26);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 === 0 ? '#cc4438' : '#f7ebd2';
      c.fillRect(-62 + i * 20.6, -54, 21, 24);
    }
    c.strokeRect(-62, -54, 124, 24);
  } else if (p.kind === 'windmill') {
    // 风车塔楼 + 实时旋转四叶木翼
    c.fillStyle = '#ead8b7';
    c.beginPath();
    c.moveTo(-32, 6); c.lineTo(-22, -78); c.lineTo(22, -78); c.lineTo(32, 6);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#a84e32';
    c.beginPath(); c.moveTo(-28, -76); c.lineTo(0, -106); c.lineTo(28, -76); c.closePath(); c.fill(); c.stroke();
    c.save();
    c.translate(0, -68);
    c.rotate(t * 0.85);
    c.fillStyle = '#f5ebd6';
    for (let k = 0; k < 4; k++) {
      c.rotate(Math.PI / 2);
      c.fillRect(-5, -54, 10, 46);
      c.strokeRect(-5, -54, 10, 46);
    }
    c.restore();
  } else if (p.kind === 'fort') {
    // 灰烬骑士石堡
    c.fillStyle = '#6f6b73';
    c.fillRect(-64, -84, 128, 90); c.strokeRect(-64, -84, 128, 90);
    for (let bx = -64; bx < 60; bx += 26) {
      c.fillStyle = '#8b8690';
      c.fillRect(bx, -98, 18, 16); c.strokeRect(bx, -98, 18, 16);
    }
    c.fillStyle = '#3b2820';
    c.beginPath(); c.roundRect(-18, -36, 36, 42, [16, 16, 0, 0]); c.fill(); c.stroke();
    c.fillStyle = '#5ec8ff';
    c.beginPath(); c.arc(0, -60, 12, 0, Math.PI * 2); c.fill(); c.stroke();
  } else {
    // 半木结构中世纪民居 / 驿站 / 矿棚
    const roofCol = p.kind === 'minehead' ? '#49637a' : p.kind === 'tavern' ? '#9e4731' : '#b8683c';
    c.fillStyle = '#efe0c2';
    c.fillRect(-50, -56, 100, 62); c.strokeRect(-50, -56, 100, 62);
    c.fillStyle = roofCol;
    c.beginPath(); c.moveTo(-60, -52); c.lineTo(0, -94); c.lineTo(60, -52); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#6e4526';
    c.fillRect(-11, -28, 22, 34); c.strokeRect(-11, -28, 22, 34);
    c.fillStyle = '#ffd573';
    c.fillRect(-36, -42, 16, 16); c.strokeRect(-36, -42, 16, 16);
    c.fillRect(20, -42, 16, 16); c.strokeRect(20, -42, 16, 16);
  }
}

/** 绘制二头身赛璐珞动漫主角与小队成员（含动态披风、发丝高光、眼神光、真实穿戴武器与挥砍弧光） */
export function drawAnimeHero(
  c: CanvasRenderingContext2D,
  u: SquadUnit,
  isLeader: boolean,
  gear: { weapon: Gear | null; chest: Gear | null; helmet: Gear | null },
  t: number,
) {
  c.save();
  const bob = Math.abs(Math.sin(u.walkPhase)) * 3.5;
  c.translate(u.x, u.y);

  // 脚下光环（队长带金色领队圈）
  c.fillStyle = 'rgba(20, 14, 12, 0.28)';
  c.beginPath(); c.ellipse(0, 4, 20, 8, 0, 0, Math.PI * 2); c.fill();
  if (isLeader) {
    c.strokeStyle = 'rgba(255, 220, 110, 0.65)';
    c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, 4, 24, 10, 0, 0, Math.PI * 2); c.stroke();
  }

  c.save();
  if (u.hurtT > 0) c.filter = 'brightness(1.75)';
  c.translate(0, -bob);
  c.scale(u.facing, 1);
  c.strokeStyle = INK;
  c.lineWidth = 2.6;
  c.lineJoin = 'round';

  const palette = u.id === 'dashi'
    ? { hair: '#6b3b20', tunic: '#b54932', cape: '#8c2f23', eye: '#3b2214', big: 1.08 }
    : u.id === 'xiaoyan'
      ? { hair: '#2e4e7d', tunic: '#3b7d63', cape: '#d45348', eye: '#214778', big: 0.94 }
      : { hair: '#e8c468', tunic: '#3e629c', cape: '#f2efe6', eye: '#2c6eb8', big: 1.02 };
  c.scale(palette.big, palette.big);

  // 飘动披风
  const capeWave = Math.sin(t * 5 + u.walkPhase) * 4;
  c.fillStyle = palette.cape;
  c.beginPath();
  c.moveTo(-6, -24);
  c.quadraticCurveTo(-24, -12 + capeWave, -22, 1);
  c.lineTo(-4, -2);
  c.closePath();
  c.fill();
  c.stroke();

  // 双靴迈步
  const stride = Math.sin(u.walkPhase) * 5;
  c.fillStyle = '#4f3524';
  c.beginPath(); c.roundRect(-10 - stride * 0.5, -7, 8, 10, 3); c.fill(); c.stroke();
  c.beginPath(); c.roundRect(2 + stride * 0.5, -7, 8, 10, 3); c.fill(); c.stroke();

  // 身体外衣 / 胸甲反光
  const armorCol = gear.chest ? MAT[gear.chest.main]?.color ?? palette.tunic : palette.tunic;
  c.fillStyle = armorCol;
  c.beginPath();
  c.roundRect(-13, -27, 26, 22, 7);
  c.fill();
  c.stroke();
  if (gear.chest) {
    c.fillStyle = shade(armorCol, 0.42);
    c.fillRect(-9, -25, 8, 16);
  }
  c.fillStyle = '#d9a441';
  c.fillRect(-12, -12, 24, 4);

  // 动漫大头 + 腮红 + 眼神高光
  c.fillStyle = '#fbd3b0';
  c.beginPath(); c.arc(0, -40, 15.5, 0, Math.PI * 2); c.fill(); c.stroke();
  // 腮红
  c.fillStyle = 'rgba(245, 130, 120, 0.42)';
  c.beginPath(); c.ellipse(-5, -36, 3.2, 1.8, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(10, -36, 3.2, 1.8, 0, 0, Math.PI * 2); c.fill();
  // 动漫眼睛（面朝右）
  for (const ex of [-1, 9]) {
    c.fillStyle = palette.eye;
    c.beginPath(); c.ellipse(ex, -39, 2.5, 3.3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(ex - 0.7, -40.3, 1.1, 0, Math.PI * 2); c.fill();
  }

  // 刘海与头发高光环（或头盔）
  if (gear.helmet) {
    const hc = MAT[gear.helmet.main]?.color ?? '#9aa4b2';
    c.fillStyle = hc;
    c.beginPath();
    c.arc(0, -43, 16.5, Math.PI * 1.05, -0.05);
    c.lineTo(14, -38); c.lineTo(-15, -38);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#d14136';
    c.beginPath(); c.moveTo(-4, -59); c.quadraticCurveTo(-16, -68, -22, -54); c.closePath(); c.fill(); c.stroke();
  } else {
    c.fillStyle = palette.hair;
    c.beginPath();
    c.arc(-1, -43, 16.5, Math.PI * 0.88, Math.PI * 2.08);
    c.lineTo(13, -39); c.lineTo(8, -44); c.lineTo(3, -39); c.lineTo(-3, -44); c.lineTo(-10, -38);
    c.closePath(); c.fill(); c.stroke();
    // 动漫天使环发丝高光
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 2.2;
    c.beginPath(); c.arc(-1, -45, 11, -2.3, -0.9); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.6;
  }

  // 右手所持真实武器（斜向外侧持剑待机，绝不挡脸；挥砍时劈出大弧度刀光！）
  const w = gear.weapon;
  const swingAng = u.swingT > 0 ? -0.45 + (1 - u.swingT / 0.24) * 2.15 : 0.68;
  c.save();
  c.translate(13, -15);
  c.rotate(swingAng);
  const wCol = w ? MAT[w.main]?.color ?? '#b8c4d0' : '#9aa2ad';
  const bladeLen = w ? 27 + Math.min(13, Math.max(0, w.weight - 8)) : 21;
  const bladeW = w ? 4.2 + Math.min(3.8, Math.max(0, w.weight - 8) * 0.26) : 3.6;
  if (w && w.grade >= 2) {
    c.shadowColor = GRADES[w.grade].color;
    c.shadowBlur = 10;
  }
  c.fillStyle = wCol;
  c.beginPath();
  c.moveTo(0, -4); c.lineTo(bladeW, -bladeLen + 6); c.lineTo(0, -bladeLen - 3); c.lineTo(-bladeW, -bladeLen + 6); c.lineTo(0, -4);
  c.fill(); c.stroke();
  c.shadowBlur = 0;
  c.fillStyle = shade(wCol, 0.5);
  c.beginPath(); c.moveTo(0, -5); c.lineTo(0, -bladeLen - 1); c.lineTo(-bladeW + 1, -bladeLen + 6); c.closePath(); c.fill();
  c.fillStyle = '#e0aa43';
  c.fillRect(-7, -5, 14, 4); c.strokeRect(-7, -5, 14, 4);
  c.restore();

  // 赛璐珞弧形刀光特效
  if (u.swingT > 0) {
    const slashCol = u.elem === 'ice' ? 'rgba(130, 228, 255, 0.72)' : u.elem === 'fire' ? 'rgba(255, 138, 60, 0.75)' : w && w.grade >= 3 ? 'rgba(255, 215, 90, 0.78)' : 'rgba(255, 248, 220, 0.72)';
    c.fillStyle = slashCol;
    c.beginPath();
    c.arc(8, -20, 44, -1.15, 1.05);
    c.arc(2, -20, 28, 1.05, -1.15, true);
    c.closePath();
    c.fill();
  }
  c.restore();

  // 头顶紧凑血条 + 领队战力铭牌
  const bw = isLeader ? 50 : 38;
  const by = -68;
  c.fillStyle = 'rgba(22, 14, 10, 0.82)';
  c.beginPath(); c.roundRect(-bw / 2 - 1, by - 1, bw + 2, 7, 3.5); c.fill();
  c.fillStyle = u.hp / u.maxHp < 0.35 ? '#ff594f' : '#63e06c';
  c.beginPath(); c.roundRect(-bw / 2, by, bw * Math.max(0, u.hp / u.maxHp), 5, 2.5); c.fill();
  if (isLeader) {
    c.font = '700 11.5px "PingFang SC","Microsoft YaHei",sans-serif';
    c.textAlign = 'center';
    c.strokeStyle = 'rgba(25,14,8,0.9)';
    c.lineWidth = 3;
    const tag = `${u.name} 攻${u.atk}`;
    c.strokeText(tag, 0, by - 7);
    c.fillStyle = '#fff3d1';
    c.fillText(tag, 0, by - 7);
  }
  c.restore();
}

/** 绘制王都与其他据点走动的精致二头身动漫冒险者 NPC（带发型刘海、披风、佩剑与眼神光） */
export function drawAmbientNpc(c: CanvasRenderingContext2D, npc: AmbientNpc, t: number) {
  c.save();
  c.translate(npc.x, npc.y);
  const bob = Math.abs(Math.sin(t * 4 + npc.phase)) * 2.5;
  const facing = Math.cos(npc.phase) >= 0 ? 1 : -1;
  c.fillStyle = 'rgba(20,14,10,0.24)';
  c.beginPath(); c.ellipse(0, 4, 17, 6.5, 0, 0, Math.PI * 2); c.fill();

  c.save();
  c.translate(0, -bob);
  c.scale(facing * 0.94, 0.94);
  c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = 'round';

  // 小披风与战靴
  c.fillStyle = shade(npc.color, -0.25);
  c.beginPath(); c.moveTo(-5, -22); c.quadraticCurveTo(-20, -10, -18, 1); c.lineTo(-3, -2); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#4a3222';
  c.beginPath(); c.roundRect(-9, -6, 7, 9, 3); c.roundRect(2, -6, 7, 9, 3); c.fill(); c.stroke();

  // 冒险者劲装与腰带
  c.fillStyle = npc.color;
  c.beginPath(); c.roundRect(-12, -25, 24, 20, 6); c.fill(); c.stroke();
  c.fillStyle = '#d9a441'; c.fillRect(-11, -11, 22, 3.5);

  // 腰间佩剑
  c.save();
  c.translate(11, -13); c.rotate(0.75);
  c.fillStyle = '#cfd8e3';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(3, -18); c.lineTo(0, -22); c.lineTo(-3, -18); c.closePath(); c.fill(); c.stroke();
  c.restore();

  // 动漫脸与高光大眼
  c.fillStyle = '#fbd3b0';
  c.beginPath(); c.arc(0, -37, 14, 0, Math.PI * 2); c.fill(); c.stroke();
  for (const ex of [-1, 8]) {
    c.fillStyle = '#2d221e';
    c.beginPath(); c.ellipse(ex, -36, 2.1, 2.8, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(ex - 0.5, -37, 0.9, 0, Math.PI * 2); c.fill();
  }
  const hairCol = npc.id === 'wolfpack' ? '#4a3830' : npc.id === 'feather' ? '#d9a84e' : npc.id === 'ironwall' ? '#7a4b2c' : '#a8384b';
  c.fillStyle = hairCol;
  c.beginPath();
  c.arc(-1, -40, 14.8, Math.PI * 0.88, Math.PI * 2.08);
  c.lineTo(12, -36); c.lineTo(6, -41); c.lineTo(1, -36); c.lineTo(-5, -41); c.lineTo(-11, -36);
  c.closePath(); c.fill(); c.stroke();
  c.restore();

  c.font = '700 10.5px "PingFang SC","Microsoft YaHei",sans-serif';
  c.textAlign = 'center';
  c.fillStyle = 'rgba(32,20,14,0.84)';
  c.strokeStyle = 'rgba(224,171,71,0.5)'; c.lineWidth = 1.2;
  c.beginPath(); c.roundRect(-40, -64, 80, 16, 6); c.fill(); c.stroke();
  c.fillStyle = '#ffe6aa';
  c.fillText(npc.squadName, 0, -53);
  c.restore();
}

/** 绘制分层生态怪物、人形流寇、矿脉与区域首领（带等级/血条/攻击力拼数值对比牌） */
export function drawWorldEntity(c: CanvasRenderingContext2D, e: WorldEntity, squadAtk: number, t: number) {
  if (e.dead) return;
  c.save();
  c.translate(e.x, e.y);
  const r = e.def.radius;

  // 脚下阴影与精英/首领威压圈
  c.fillStyle = 'rgba(18, 12, 12, 0.3)';
  c.beginPath(); c.ellipse(0, 6, r * 0.95, r * 0.38, 0, 0, Math.PI * 2); c.fill();
  if (e.def.rank === 'boss' || e.def.rank === 'elite') {
    c.strokeStyle = e.def.rank === 'boss' ? 'rgba(255, 82, 62, 0.7)' : 'rgba(255, 196, 75, 0.6)';
    c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(0, 6, r * 1.2, r * 0.5, 0, 0, Math.PI * 2); c.stroke();
  }

  c.save();
  if (e.hurtT > 0) c.filter = 'brightness(1.85)';
  c.scale(e.facing, 1);
  c.strokeStyle = INK;
  c.lineWidth = 2.8;
  c.lineJoin = 'round';

  const art = e.def.art;
  const bounce = Math.sin(t * 4.5 + e.uid) * 2.2;

  if (art.startsWith('vein_')) {
    // 赛璐珞切面晶石富矿脉
    const col = art === 'vein_iron' ? '#a5b5c9' : art === 'vein_mithril' ? '#7be6ff' : art === 'vein_obsidian' ? '#8c6fd1' : '#ffd04d';
    c.fillStyle = '#5e5652';
    c.beginPath(); c.ellipse(0, 0, r, r * 0.65, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    for (const [ox, oy, h, rot] of [[-9, -2, 24, -0.35], [8, -1, 22, 0.32], [0, -6, 30, 0.05]] as const) {
      c.save();
      c.translate(ox, oy); c.rotate(rot);
      c.fillStyle = col;
      c.beginPath(); c.moveTo(-7, 4); c.lineTo(-5, -h); c.lineTo(0, -h - 7); c.lineTo(6, -h); c.lineTo(7, 4); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath(); c.moveTo(-4, 2); c.lineTo(-3, -h); c.lineTo(0, -h - 5); c.lineTo(0, 2); c.closePath(); c.fill();
      c.restore();
    }
  } else if (art === 'dummy' || art === 'irondummy') {
    c.fillStyle = '#78502e';
    c.fillRect(-4, -36, 8, 40); c.strokeRect(-4, -36, 8, 40);
    c.fillStyle = art === 'irondummy' ? '#7f8c9c' : '#d6aa72';
    c.beginPath(); c.roundRect(-15, -32, 30, 24, 6); c.fill(); c.stroke();
    c.fillRect(-22, -26, 44, 6); c.strokeRect(-22, -26, 44, 6);
  } else if (art === 'slime') {
    c.translate(0, bounce * 0.6);
    c.fillStyle = '#5fd987';
    c.beginPath();
    c.moveTo(-19, 3); c.bezierCurveTo(-22, -24, 22, -24, 19, 3);
    c.quadraticCurveTo(0, 8, -19, 3);
    c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.65)';
    c.beginPath(); c.ellipse(-7, -11, 5, 2.8, -0.4, 0, Math.PI * 2); c.fill();
    c.fillStyle = INK;
    c.beginPath(); c.arc(-4, -4, 2.3, 0, Math.PI * 2); c.arc(7, -4, 2.3, 0, Math.PI * 2); c.fill();
  } else if (art === 'bandit' || art === 'shielder' || art === 'chief') {
    // 动漫人形流寇 / 持盾重步兵 / 独眼统领
    const sc = art === 'chief' ? 1.25 : art === 'shielder' ? 1.08 : 0.96;
    c.scale(sc, sc);
    c.translate(0, -Math.abs(bounce));
    c.fillStyle = art === 'chief' ? '#8c2820' : '#5e463a';
    c.beginPath(); c.roundRect(-12, -25, 24, 22, 6); c.fill(); c.stroke();
    c.fillStyle = '#ecc09b';
    c.beginPath(); c.arc(0, -37, 13.5, 0, Math.PI * 2); c.fill(); c.stroke();
    // 红头巾或铁盔
    c.fillStyle = art === 'shielder' ? '#6d7887' : '#c93b2b';
    c.beginPath(); c.arc(0, -40, 14, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = INK;
    c.beginPath(); c.arc(6, -36, 2.2, 0, Math.PI * 2); c.fill();
    if (art === 'chief') {
      c.strokeStyle = INK; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-11, -40); c.lineTo(11, -34); c.stroke();
    }
    // 弯刀
    c.fillStyle = '#cfd8e3';
    c.beginPath(); c.moveTo(12, -16); c.lineTo(28, -32); c.lineTo(22, -12); c.closePath(); c.fill(); c.stroke();
    if (art === 'shielder') {
      c.fillStyle = '#566373';
      c.beginPath(); c.roundRect(4, -27, 14, 24, 5); c.fill(); c.stroke();
      c.fillStyle = '#e0aa43';
      c.beginPath(); c.arc(11, -15, 3.5, 0, Math.PI * 2); c.fill();
    }
  } else if (art === 'colossus' || art === 'magma') {
    const sc = art === 'colossus' ? 1.48 : 1.05;
    c.scale(sc, sc);
    c.translate(0, bounce * 0.5);
    c.fillStyle = '#3d2d32';
    c.beginPath();
    c.moveTo(-24, 4); c.lineTo(-28, -26); c.lineTo(-12, -44); c.lineTo(12, -44); c.lineTo(28, -26); c.lineTo(24, 4);
    c.closePath(); c.fill(); c.stroke();
    // 熔岩裂纹脉络
    c.strokeStyle = '#ff7b24'; c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-12, -34); c.lineTo(0, -18); c.lineTo(12, -34);
    c.moveTo(0, -18); c.lineTo(0, 0);
    c.stroke();
    c.fillStyle = '#ffe05c';
    c.beginPath(); c.arc(-6, -30, 3.2, 0, Math.PI * 2); c.arc(7, -30, 3.2, 0, Math.PI * 2); c.fill();
  } else {
    // 野狼 / 狼骑 / 石甲虫 / 萤火蛾 / 巨虫 / 火蜥蜴
    const sc = e.def.rank === 'boss' ? 1.32 : e.def.rank === 'elite' ? 1.12 : 1;
    c.scale(sc, sc);
    c.translate(0, bounce * 0.7);
    const bodyCol = art === 'wolf' || art === 'wolfrider' ? '#7d889c' : art === 'beetle' ? '#7b756a' : art === 'moth' ? '#9fd45b' : art === 'wyrm' ? '#58a8c9' : '#e05d30';
    c.fillStyle = bodyCol;
    c.beginPath();
    c.ellipse(0, -14, 21, 15, 0, 0, Math.PI * 2);
    c.fill(); c.stroke();
    if (art === 'beetle' || art === 'wyrm') {
      c.fillStyle = '#8be8ff';
      c.beginPath(); c.moveTo(-6, -27); c.lineTo(0, -39); c.lineTo(6, -27); c.closePath(); c.fill(); c.stroke();
    }
    if (art === 'wolfrider') {
      c.fillStyle = '#b83c2e';
      c.beginPath(); c.arc(-2, -33, 10, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    c.fillStyle = '#ffe46b';
    c.beginPath(); c.arc(9, -17, 3, 0, Math.PI * 2); c.fill();
  }
  c.restore();

  // 头顶清晰血条 + 等级/名称 + 攻击力拼数值标签
  const topY = -r - (e.def.rank === 'boss' ? 42 : 30);
  const bw = e.def.rank === 'boss' ? 78 : 50;
  if (e.def.rank !== 'dummy') {
    c.fillStyle = 'rgba(20, 12, 10, 0.85)';
    c.beginPath(); c.roundRect(-bw / 2 - 1, topY, bw + 2, 7, 3.5); c.fill();
    const danger = e.def.atk > squadAtk * 0.85;
    c.fillStyle = e.def.rank === 'boss' ? '#ff5247' : danger ? '#ff9f40' : '#6be070';
    c.beginPath(); c.roundRect(-bw / 2, topY + 1, bw * Math.max(0, e.hp / e.maxHp), 5, 2.5); c.fill();
  }

  c.font = `${e.def.rank === 'boss' ? '800 12.5px' : '700 11px'} "PingFang SC","Microsoft YaHei",sans-serif`;
  c.textAlign = 'center';
  const prefix = e.def.rank === 'boss' ? '👑' : e.def.rank === 'elite' ? '★' : e.def.rank === 'ore' ? '⛏️' : `Lv.${e.def.level} `;
  const atkStr = e.def.atk > 0 ? ` · 攻${e.def.atk}` : '';
  const title = `${prefix}${e.def.name}${atkStr}`;
  c.strokeStyle = 'rgba(22, 12, 8, 0.92)';
  c.lineWidth = 3;
  c.strokeText(title, 0, topY - 6);
  c.fillStyle = e.def.rank === 'boss' ? '#ffd269' : e.def.atk > squadAtk ? '#ff9d8a' : '#fff5de';
  c.fillText(title, 0, topY - 6);

  c.restore();
}

/** 绘制地上的发光战利品球（装备带旋转星芒光柱！） */
export function drawWorldDrop(c: CanvasRenderingContext2D, d: WorldDrop, t: number) {
  c.save();
  const hover = Math.sin(t * 5 + d.uid) * 3;
  c.translate(d.x, d.y + hover);
  const isGear = d.item?.type === 'gear';
  const col = d.gold > 0 ? '#ffd54f'
    : isGear ? GRADES[d.item!.q]?.color ?? '#6fcf6a'
    : QUALITY[d.item?.q ?? 1]?.color ?? '#9fd6ff';

  // 稀有光柱
  if (isGear || (d.item && d.item.q >= 2)) {
    const beam = c.createLinearGradient(0, 4, 0, -36);
    beam.addColorStop(0, col);
    beam.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = 0.48;
    c.fillStyle = beam;
    c.fillRect(-9, -36, 18, 40);
    c.globalAlpha = 1;
  }

  c.fillStyle = col;
  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  c.beginPath();
  if (isGear) c.roundRect(-10, -10, 20, 20, 5);
  else c.arc(0, 0, d.gold > 0 ? 7.5 : 9, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  if (isGear) {
    c.fillStyle = '#2b180a';
    c.font = '800 11px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('⚔', 0, 0.5);
  }
  c.restore();
}
