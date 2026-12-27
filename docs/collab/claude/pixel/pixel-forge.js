// 锻打画面像素化。游戏仍按自己的数据下绘图指令；这里收下轮廓、火温颜色和火花，再用像素重画。
const W = 190, H = 74, HOT = { '#ffbc48': ['#fffbe0', '#ffe58a', '#ffb23c', '#ee6a22', '#a52c1c'], '#e0672b': ['#ffc868', '#f58a30', '#d8501f', '#9c2a1c', '#5c1a20'], '#7a5244': ['#c98a72', '#a0624e', '#7a4540', '#54303a', '#36202e'] };
const base = document.createElement('canvas'); base.width = W; base.height = H;
{ // 铁砧台面近景，只画一次
  const g = base.getContext('2d'), r = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r('#1c1016', 0, 0, W, H); for (let y = 0; y < 5; y++) for (let x = -1; x < 9; x++) { const v = rnd(); r(v > 0.6 ? '#3a2228' : v > 0.3 ? '#33202a' : '#2c1a24', x * 24 + (y % 2) * 12, y * 9, 23, 8); r('#46282c', x * 24 + (y % 2) * 12, y * 9, 23, 1); }
  r('#120a10', 0, 20, W, 54); const B = [[8, 22, 174], [6, 24, 178], [5, 27, 180]]; for (const [x, y, w] of B) r('#120a12', x, y, w, 34);
  for (let y = 0; y < 30; y++) r(['#aeb9cc', '#98a5bb', '#8593ab', '#76839c', '#6b7790', '#626d86'][Math.min(5, y >> 2)], 8 - Math.min(2, y >> 2), 23 + y, 174 + Math.min(4, (y >> 2) * 2), 1);
  r('#dfe8f2', 9, 23, 172, 1); r('#48526a', 6, 53, 178, 2); for (let y = 0; y < 14; y++) r(y < 2 ? '#3d455c' : y < 8 ? '#333a50' : '#282d42', 7 + y, 55 + y, 176 - y * 2, 1);
  for (let i = 0; i < 190; i++) { const x = 10 + rnd() * 168, y = 25 + rnd() * 27; r(rnd() > 0.5 ? '#8a98b0' : '#5a647d', x | 0, y | 0, 1 + ((rnd() * 4) | 0), 1); }
  for (const [x, y] of [[20, 45], [150, 29], [168, 47], [34, 28]]) { r('#4a546c', x, y, 4, 2); r('#c2cddc', x, y + 2, 4, 1); } r('#20161f', 160, 27, 7, 6); r('#0f0a10', 161, 28, 5, 4);
}
function recorder(cv, real) {
  let path = [], shapes = [], sparks = [], arc = null, fill = '', n = 0;
  const flush = () => { if (shapes.length) draw(real, cv, shapes, sparks, n++); shapes = []; sparks = []; };
  return { canvas: cv, set fillStyle(v) { fill = v; }, get fillStyle() { return fill; }, strokeStyle: '', lineWidth: 1, clearRect: flush, fillRect() {}, beginPath() { path = []; arc = null; }, moveTo(x, y) { path.push([x, y]); }, lineTo(x, y) { path.push([x, y]); }, closePath() {}, setLineDash() {}, arc(x, y) { arc = [x, y]; },
    fill() { if (arc) sparks.push(arc); else shapes.push({ p: path, c: fill }); }, stroke() { if (shapes.length && path !== shapes[0].p) shapes.push({ p: path }); } };
}
const half = (p, x) => { const T = p.slice(0, 4), cy = p[3][1]; for (let i = 1; i < 4; i++) if (x <= T[i][0]) { const [a, b] = T[i - 1], [c, d] = T[i]; return cy - (b + ((d - b) * (x - a)) / (c - a || 1)); } return 0; };
const low = document.createElement('canvas'); low.width = W; low.height = H;
function draw(ctx, cv, [cur, target], sparks, n) {
  const g = low.getContext('2d'), px = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, C = HOT[cur.c] || HOT['#7a5244'], x0 = Math.round(cur.p[0][0] / 2), x1 = Math.round(cur.p[3][0] / 2), cy = Math.round(cur.p[3][1] / 2), heat = C === HOT['#ffbc48'] ? 1 : C === HOT['#e0672b'] ? 0.55 : 0.12;
  g.drawImage(base, 0, 0); g.globalCompositeOperation = 'lighter'; for (let i = 4; i > 0; i--) { g.fillStyle = `rgba(255,110,30,${(0.055 * heat * (1 + 0.12 * Math.sin(n * 0.13))).toFixed(3)})`; g.fillRect(x0 - i * 5, cy - 9 - i * 4, x1 - x0 + i * 10, 18 + i * 8); } g.globalCompositeOperation = 'source-over';
  const hs = []; for (let x = x0; x <= x1; x++) hs.push(Math.max(x < x1 - 1 ? 1 : 0, Math.round(half(cur.p, x * 2) / 2)));
  hs.forEach((h, i) => px('rgba(18,8,18,.55)', x0 + i + 1, cy - h + 3, 1, h * 2 + 1)); hs.forEach((h, i) => px('#1c0c14', x0 + i, cy - h - 1, 1, h * 2 + 3)); px('#1c0c14', x0 - 1, cy - hs[0], 1, hs[0] * 2 + 1);
  hs.forEach((h, i) => { const x = x0 + i; for (let y = -h; y <= h; y++) { const u = (y + h) / (2 * h + 1), j = ((x * 7 + y * 13) % 11) / 40, k = u < 0.12 ? 1 : u + j < 0.42 ? 0 : u + j < 0.6 ? 1 : u + j < 0.82 ? 2 : u < 0.93 ? 3 : 4; px(C[Math.min(4, k + (i < 5 || i > hs.length - 5 ? 1 : 0))], x, cy + y); } if ((x * 31) % 17 === 0 && h > 3) px(C[3], x, cy - 1 + (x % 4), 3, 1); });
  for (let y = 0; y < 7; y++) px(['#8a5a38', '#a87146', '#a87146', '#8a5a38', '#74482e', '#5f3826', '#3a2020'][y], 0, cy - 3 + y, x0 - 4, 1); px('#1c0c14', 0, cy - 4, x0 - 3, 1); px('#1c0c14', 0, cy + 4, x0 - 3, 1); px('#1c0c14', x0 - 4, cy - 5, 4, 11); px('#8c99b2', x0 - 4, cy - 4, 3, 4); px('#5c6780', x0 - 4, cy, 3, 5); // 钳口
  if (target) { const t0 = Math.round(target.p[0][0] / 2), t1 = Math.round(target.p[3][0] / 2); let a = null; for (let x = t0; x <= t1; x++) { const h = Math.round(half(target.p, x * 2) / 2); if (((x + (n >> 4)) % 6) < 4) for (const s of [-1, 1]) { px('#1c0c14', x, cy + s * (h + 1)); px('#fff3c4', x, cy + s * h, 1, 1); if (a !== null && Math.abs(a - h) > 1) px('#fff3c4', x, cy + s * h - (s > 0 ? 0 : 0), 1, 1); } a = h; } }
  if (heat > 0.5) for (let i = 0; i < 7; i++) { const a = ((n * 0.012 + i * 0.29) % 1), x = x0 + ((i * 37) % Math.max(1, x1 - x0)); px(a < 0.4 ? '#ffd45e' : '#c8401c', Math.round(x + Math.sin(a * 8 + i) * 2), Math.round(cy - 6 - a * 24)); }
  for (const [x, y] of sparks) { const a = Math.round(x / 2), b = Math.round(y / 2); px('#ff9330', a - 1, b, 3, 1); px('#fffbe0', a, b, 2, 2); }
  ctx.imageSmoothingEnabled = false; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(low, 0, 0, cv.width, cv.height);
}
export function installPixelForge() {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) { const c = get.call(this, type, ...a); if (this.id !== 'wf-cv' || type !== '2d') return c; this.width = W * 2; this.height = H * 2; this.style.imageRendering = 'pixelated'; return (this._px ||= recorder(this, c)); };
}
