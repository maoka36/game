// 一把剑的唯一画法：给一份「锻打记录」，得到它在任何尺寸、任何光线下的样子。
// 坐标：剑尖朝上，单位 u。总高 640u、总宽 150u。纯函数 + Canvas2D，无依赖，不读写存档。
//
// record = {
//   strikes: [{ s:0..1 根→尖, t:-1..1 左→右, p:0..1 力度 }],
//   w: [根, 腹, 尖] 半宽 u,   mats: { iron, steel, mithril, copper, gold },
//   guard: 'plain' | 'swallow' | 'heavy' | 'gold',  grip: '#颜色',
//   temper: 0..1 淬火留色,  heat: 0..1 仍烧红的程度,  seed: 数字,
//   blankOnly: 只有剑坯,   wear: null | { nicks:[[s,side,深]], scratches:n, loose:角度, wrap:true, rivets:n }
// }
export const U = { W: 150, H: 640, cx: 75, bladeTop: 14, bladeBase: 494, gripEnd: 606 };
const BL = U.bladeBase - U.bladeTop;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

function hash(x, y, s) { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
function noise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return mix(mix(hash(i, j, s), hash(i + 1, j, s), u), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v);
}

/** 刀身半宽。每一锤都会把附近的钢往两边挤一点，所以轮廓也是手打的。 */
export function halfWidth(rec, s) {
  const [r, b, t] = rec.w;
  const body = s < 0.5 ? mix(r, b, smooth(0, 0.5, s)) : mix(b, t, smooth(0.5, 0.9, s));
  let bulge = 0;
  for (const k of rec.strikes) { const d = (s - k.s) / 0.045; bulge += Math.exp(-d * d) * (0.4 + k.p) * 0.8; }
  const tip = s > 0.86 ? Math.sqrt(clamp(1 - ((s - 0.86) / 0.14) ** 1.25)) : 1;
  return (body + Math.min(bulge, 3.4)) * tip;
}

const METAL = { iron: [150, 154, 162], steel: [190, 198, 208], mithril: [204, 226, 238], copper: [214, 142, 104], gold: [240, 196, 92] };
function albedo(mats) {
  let n = 0; const c = [0, 0, 0];
  for (const k in mats) if (METAL[k]) { n += mats[k]; METAL[k].forEach((v, i) => { c[i] += v * mats[k]; }); }
  return n ? c.map((v) => v / n) : METAL.iron;
}
// 回火色：草黄 → 紫 → 蓝。真实钢材回火时就按这个顺序走。
const TEMPER = [[222, 226, 230], [236, 206, 138], [206, 132, 96], [146, 92, 150], [84, 112, 184], [150, 182, 206], [222, 226, 230]];
function temperAt(v) { v = clamp(v) * (TEMPER.length - 1); const i = Math.min(TEMPER.length - 2, v | 0); return TEMPER[i].map((c, k) => mix(c, TEMPER[i + 1][k], v - i)); }
const HOT = [[46, 20, 30], [120, 22, 28], [206, 48, 24], [250, 118, 30], [255, 196, 78], [255, 246, 202]];
function hotAt(v) { v = clamp(v) * (HOT.length - 1); const i = Math.min(HOT.length - 2, v | 0); return HOT[i].map((c, k) => mix(c, HOT[i + 1][k], v - i)); }

/* ---- 剑格与剑首的轮廓。加一种剑型 = 加一条路径。 ---- */
export const GUARDS = {
  plain: (p) => { p.roundRect(-40, -7, 80, 14, 3); },
  heavy: (p) => { p.moveTo(-50, -11); p.lineTo(50, -11); p.lineTo(44, 13); p.lineTo(-44, 13); p.closePath(); },
  gold: (p) => { p.moveTo(-54, -16); p.quadraticCurveTo(-28, 4, 0, -9); p.quadraticCurveTo(28, 4, 54, -16); p.quadraticCurveTo(46, 14, 0, 14); p.quadraticCurveTo(-46, 14, -54, -16); },
  // 燕返：外侧一只翅膀张开，靠缰绳的一侧向内折回。左右不对称是它的身份。
  swallow: (p) => {
    p.moveTo(4, -13); p.bezierCurveTo(24, -11, 40, -24, 66, -52);
    p.bezierCurveTo(65, -34, 62, -26, 56, -18); p.lineTo(63, -20); p.bezierCurveTo(54, -2, 34, 11, 12, 12);
    p.lineTo(-10, 12); p.bezierCurveTo(-26, 12, -40, 22, -38, 44); p.bezierCurveTo(-52, 28, -50, -6, -20, -11); p.closePath();
  },
};

function maskOf(w, h, k, paint, top = 0) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.translate(0, -top); g.scale(k, k); g.fillStyle = '#fff'; paint(g);
  const d = g.getImageData(0, 0, w, h).data, m = new Float32Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] / 255;
  return m;
}
function blur(m, w, h, r) {
  const o = new Float32Array(m.length), t = new Float32Array(m.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) { let a = 0; for (let x = -r; x < w; x++) { a += (x + r < w ? m[y * w + x + r] : 0) - (x - r - 1 >= 0 ? m[y * w + x - r - 1] : 0); if (x >= 0) t[y * w + x] = a / n; } }
  for (let x = 0; x < w; x++) { let a = 0; for (let y = -r; y < h; y++) { a += (y + r < h ? t[(y + r) * w + x] : 0) - (y - r - 1 >= 0 ? t[(y - r - 1) * w + x] : 0); if (y >= 0) o[y * w + x] = a / n; } }
  return o;
}

/** 把记录烘焙成法线 + 底色。只在剑变化时调用。k = 每单位多少像素。
 *  prev + around：只重算 s=around 附近的几行。落锤时用落点，修护手时用 0。 */
export function bake(rec, k = 1.5, prev = null, around = 0) {
  const w = Math.ceil(U.W * k), h = Math.ceil(U.H * k), N = w * h;
  const { nx, ny, al, kind, col, glow } = prev || { nx: new Float32Array(N), ny: new Float32Array(N), al: new Float32Array(N), kind: new Uint8Array(N), col: new Float32Array(N * 3), glow: new Float32Array(N) };
  const base = albedo(rec.mats), seed = rec.seed || 1, wear = rec.wear || {};
  const kinds = Object.values(rec.mats).filter(Boolean).length;
  const etch = rec.heat ? 0 : 0.07 + 0.06 * Math.min(3, kinds);
  // 刀身
  let y0 = Math.floor(U.bladeTop * k), y1 = Math.ceil((U.bladeBase + 6) * k);
  if (prev) { const c = U.bladeBase - around * BL; y0 = Math.max(y0, Math.floor((c - 60) * k)); y1 = Math.min(y1, Math.ceil((c + 60) * k)); al.fill(0, y0 * w, (rec.blankOnly ? y1 : Math.min(h, Math.ceil((c + 64) * k))) * w); }
  for (let py = y0; py < y1; py++) {
    const y = (py + 0.5) / k, s = (U.bladeBase - y) / BL, hw = s <= 1 ? halfWidth(rec, Math.max(0, s)) : 0;
    if (hw <= 0.2) continue;
    const near = rec.strikes.filter((q) => Math.abs(q.s - s) * BL < 34);
    for (let px = Math.max(0, Math.floor((U.cx - hw - 1) * k)); px <= Math.min(w - 1, (U.cx + hw + 1) * k); px++) {
      const x = (px + 0.5) / k - U.cx, t = x / hw, at = Math.abs(t), i = py * w + px;
      let a = clamp((hw - Math.abs(x)) * k + 0.5); if (!a) continue;
      if (wear.nicks) for (const [ns, side, dep] of wear.nicks) if (Math.sign(x) === side) { const d = Math.abs(s - ns) * BL; const cut = dep * (1 - d / (dep * 1.1)); if (cut > 0) a = Math.min(a, clamp((hw - cut - Math.abs(x)) * k + 0.5)); }
      if (!a) continue;
      // 菱形截面：中脊 → 斜面 → 开出的刃
      const sg = Math.sign(x) || 1, ridge = rec.ridge === false ? 0.42 : 0.07;
      let gx = at < ridge ? sg * at / ridge * 0.4 : at > 0.82 ? sg * 0.86 : sg * (0.4 + at * 0.08), gy = 0, dent = 0;
      for (const q of near) {
        const dx = x - q.t * hw * 0.55, dy = y - (U.bladeBase - q.s * BL), r = 15 + q.p * 11, ca = Math.cos(q.t * 1.3), sa = Math.sin(q.t * 1.3);
        const ux = (dx * ca + dy * sa) / r, uy = (-dx * sa + dy * ca) / (r * 0.78), d2 = ux * ux + uy * uy;
        if (d2 < 1) { const e = 1 - d2, f = (0.5 + q.p * 0.5) * (at > 0.8 ? 0.25 : 1); gx -= ux * 0.62 * f * smooth(0, 0.2, e); gy -= uy * 0.62 * f * smooth(0, 0.2, e); }
        dent += Math.exp(-d2 * 1.5) * (0.35 + q.p);
      }
      gx += (noise(x * 0.22, y * 0.05, seed) - 0.5) * 0.09; gy += (noise(x * 0.09, y * 0.12, seed + 9) - 0.5) * 0.1;
      nx[i] = gx; ny[i] = gy; al[i] = a; kind[i] = 1;
      // 锤纹：层叠钢被敲出凹坑、再磨平，每一锤都会露出一圈水纹
      const v = at * 2.1 + noise(s * 6, t * 1.1 + 4, seed) * 1.0 + noise(s * 30, t * 2.6, seed + 3) * 0.22 + dent * 2.3;
      const line = Math.sin(v * 6.283), ink = 1 + etch * (0.35 - 1.7 * smooth(0.25, 0.85, line)) * (at > 0.8 ? 0.1 : 1);
      let c = [base[0] * ink, base[1] * ink, base[2] * ink];
      if (rec.temper) {
        const run = s * 2.1 + (1 - at) * 0.3 + noise(s * 5, t, seed + 5) * 0.22 - dent * 0.06, m = rec.temper * smooth(0.02, 0.14, run) * (1 - smooth(0.82, 1, run)) * (at > 0.8 ? 0.35 : 0.8);
        const tc = temperAt(run); c = c.map((q, j) => mix(q, q * tc[j] / 205, m));
      }
      if (wear.scratches) for (let q = 0; q < wear.scratches; q++) { const ss = 0.3 + hash(q, 1, seed) * 0.55, sl = (hash(q, 2, seed) - 0.5) * 60, d = Math.abs(y - (U.bladeBase - ss * BL) - x * sl / 20); if (d < 0.8 && Math.abs(t - (hash(q, 3, seed) - 0.5)) < 0.45) { c = c.map((z) => z * 1.28); gx += 0.2; nx[i] = gx; } }
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      glow[i] = rec.heat ? clamp(rec.heat * (0.93 - at * 0.17 + (noise(x * 0.11, y * 0.06, seed + 2) - 0.5) * 0.3) - dent * 0.05 - (s < 0.1 ? (0.1 - s) * 3 : 0)) : 0;
    }
  }
  if (!rec.blankOnly) fittings();
  const idx = []; for (let i = 0; i < N; i++) if (al[i] > 0) idx.push(i);
  return { rec, k, w, h, nx, ny, al, kind, col, glow, idx: Uint32Array.from(idx), img: prev ? (prev.img.data.fill(0), prev.img) : new ImageData(w, h) };

  function fittings() {
    // 剑柄：哑光，永远不抢金属的光
    const gc = hex(rec.grip || '#5b3a34'), top = U.bladeBase + 8, bot = U.gripEnd - 8;
    for (let py = Math.floor(top * k); py < bot * k; py++) for (let px = Math.floor((U.cx - 14) * k); px < (U.cx + 14) * k; px++) {
      const x = (px + 0.5) / k - U.cx, y = (py + 0.5) / k, g = (y - top) / (bot - top), hw = 9.5 + Math.sin(g * Math.PI) * 2.2; if (Math.abs(x) > hw) continue;
      const i = py * w + px, t = x / hw, band = (y + x * 0.55) / 9.5, f = band - Math.floor(band);
      let c = gc, sh = f < 0.13 ? 0.52 : 1.06 - f * 0.2;
      if (wear.wrap && y > top + 16 && y < top + 50) { c = [226, 214, 190]; const b = (y - x * 0.4) / 7, q = b - Math.floor(b); sh = q < 0.12 ? 0.62 : 1.02 - q * 0.12; if (g > 0.3 && t > 0) sh *= 0.93; }
      else if (wear.wrap) sh *= 1 + 0.35 * Math.exp(-(((g - 0.72) / 0.2) ** 2)) * (t < 0.2 ? 1 : 0.4);
      kind[i] = 2; al[i] = clamp((hw - Math.abs(x)) * k + 0.5); nx[i] = t * 0.8; ny[i] = 0; col.set([c[0] * sh, c[1] * sh, c[2] * sh], i * 3); glow[i] = 0;
    }
    const type = rec.guard || 'plain', gm = type === 'gold' ? METAL.gold : type === 'swallow' ? [196, 206, 214] : [120, 126, 136];
    const part = (paint, m, bev, amp, cy) => { // 只在零件附近的几行里算
      const r0 = Math.max(0, Math.floor((cy - 70) * k)), R = Math.min(h, Math.ceil((cy + 62) * k)) - r0, a = maskOf(w, R, k, paint, r0), r = Math.max(1, Math.round(bev * k)), b = blur(blur(a, w, R, r), w, R, Math.max(1, r >> 1));
      for (let y = 1; y < R - 1; y++) for (let x = 1; x < w - 1; x++) { const j = y * w + x, i = j + r0 * w; if (a[j] <= 0) continue;
        if (a[j] > 0.5 || !al[i]) { kind[i] = 1; col.set(m, i * 3); glow[i] = 0; nx[i] = -(b[j + 1] - b[j - 1]) * k * amp; ny[i] = -(b[j + w] - b[j - w]) * k * amp; }
        al[i] = Math.max(al[i], a[j]); }
    };
    const P = (g, f) => { g.beginPath(); f(g); g.fill(); };
    part((g) => { g.translate(U.cx, U.bladeBase + 2); g.rotate((wear.loose || 0) * Math.PI / 180); P(g, GUARDS[type]); }, gm, 5, 4.2, U.bladeBase);
    part((g) => { g.translate(U.cx, U.gripEnd); P(g, (p) => (type === 'swallow' ? (p.moveTo(0, 20), p.lineTo(-13, 0), p.lineTo(0, -12), p.lineTo(13, 0), p.closePath()) : type === 'heavy' ? p.roundRect(-14, -10, 28, 24, 5) : p.arc(0, 2, 12.5, 0, 7))); }, gm, 4, 4, U.gripEnd);
    if (rec.mark) { // 炉印：錾在剑根，凹下去，不上色
      const r0 = Math.floor((U.bladeBase - 34) * k), a = maskOf(w, Math.ceil(26 * k), k, (g) => { g.translate(U.cx, U.bladeBase - 22); g.strokeStyle = '#fff'; g.lineWidth = 1.7; g.beginPath(); g.arc(0, 0, 8.5, 0, 7); g.moveTo(-4.5, 4.5); g.quadraticCurveTo(-3, -4, 5, -5); g.quadraticCurveTo(4, 2, -4.5, 4.5); g.stroke(); }, r0);
      for (let j = 0; j < a.length; j++) { const i = j + r0 * w; if (a[j] <= 0.05 || kind[i] !== 1) continue; const m = 1 - a[j] * 0.62; col[i * 3] *= m; col[i * 3 + 1] *= m; col[i * 3 + 2] *= m; ny[i] += a[j] * 0.3; }
    }
    for (let q = 0; q < (wear.rivets || 0); q++) part((g) => { g.translate(U.cx, U.bladeBase + 2); P(g, (p) => p.arc(-13 + q * 13, 0, 4.2, 0, 7)); }, [250, 214, 140], 2, 5, U.bladeBase);
  }
}

/** 光。key/bounce 是色，amb 是最暗处的色。整个世界只有这里会反光。 */
export const LIGHTS = {
  forge: { key: [255, 236, 206], bounce: [255, 128, 70], amb: [60, 38, 66], a: -0.55 },
  dawn: { key: [255, 250, 232], bounce: [120, 156, 190], amb: [58, 70, 104], a: -0.5 },
  noon: { key: [255, 252, 238], bounce: [214, 138, 128], amb: [70, 58, 88], a: -2.6 },
};
const LN = 64;
function lut(light, ang, lift) {
  const o = new Float32Array(LN * LN * 3), lx = Math.cos(ang), ly = Math.sin(ang);
  for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) {
    const x = (i + 0.5) / LN * 2.4 - 1.2, y = (j + 0.5) / LN * 2.4 - 1.2, d = x * lx + y * ly + lift;
    // 赛璐珞式的金属：几条硬边的光带，而不是渐变
    const a = smooth(-0.62, -0.5, d) * 0.34 + smooth(-0.16, -0.06, d) * 0.3 + smooth(0.24, 0.3, d) * 0.4;
    const hot = smooth(0.52, 0.57, d) * (1 - smooth(0.9, 0.97, d)), b = smooth(0.42, 0.5, -d) * 0.42;
    for (let c = 0; c < 3; c++) o[(j * LN + i) * 3 + c] = (light.amb[c] / 255) * (1 - a) * 0.95 + (light.key[c] / 255) * a + (light.bounce[c] / 255) * b + hot * 0.62 * (light.key[c] / 255);
  }
  return o;
}

/** 按光线上色，返回可直接 drawImage 的画布。tilt 通常跟着手指走。 */
export function shade(b, { light = LIGHTS.forge, tilt = 0, lift = 0, heat = 1, out } = {}) {
  const L = lut(light, light.a + tilt, lift), d = b.img.data, { idx, nx, ny, al, kind, col, glow } = b;
  const amb = light.amb, key = light.key;
  for (let q = 0; q < idx.length; q++) {
    const i = idx[q], o = i * 4, c = i * 3; let r, g, bl;
    if (kind[i] === 2) { const m = clamp(0.62 + nx[i] * Math.cos(light.a) * 0.5), f = (z) => mix(amb[z] / 255 * 0.75, key[z] / 255, m); r = col[c] * f(0); g = col[c + 1] * f(1); bl = col[c + 2] * f(2); }
    else {
      const u = clamp((nx[i] + 1.2) / 2.4, 0, 0.999) * LN | 0, v = clamp((ny[i] + 1.2) / 2.4, 0, 0.999) * LN | 0, l = (v * LN + u) * 3;
      r = col[c] * L[l]; g = col[c + 1] * L[l + 1]; bl = col[c + 2] * L[l + 2];
      if (glow[i] > 0) { const gl = glow[i] * heat, H = hotAt(gl), e = 0.76 + clamp((L[l] - 0.2) * 0.34, 0, 0.34); const m = smooth(0.02, 0.24, gl); r = mix(r * 0.5, H[0] * e, m); g = mix(g * 0.5, H[1] * e, m); bl = mix(bl * 0.5, H[2] * e, m); }
    }
    d[o] = r; d[o + 1] = g; d[o + 2] = bl; d[o + 3] = al[i] * 255;
  }
  const cv = out || document.createElement('canvas'); if (cv.width !== b.w) { cv.width = b.w; cv.height = b.h; }
  cv.getContext('2d').putImageData(b.img, 0, 0); return cv;
}
