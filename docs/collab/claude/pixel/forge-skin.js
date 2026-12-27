// 配料板的像素皮肤。只在 forge-board.js 摆好之后加画，不碰按钮、事件和游戏状态。
import seal from './art/seal.png?inline';
const Z = 2;                                                  // 1 个美术像素 = 2 个 CSS 像素
const rgb = (c) => { const n = parseInt(c.slice(1), 16); return c.length === 4 ? [(n >> 8) * 17, ((n >> 4) & 15) * 17, (n & 15) * 17] : [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = (c) => `rgb(${c})`;
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const COOL = [24, 20, 44], LIGHT = [255, 252, 238];
const tone = (c) => { const b = rgb(c); return [mix(b, COOL, 0.62), mix(b, COOL, 0.32), b, mix(b, LIGHT, 0.45), mix(b, LIGHT, 0.82)]; };
const canvas = (w, h, cls) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.className = cls || ''; c.style.width = w * Z + 'px'; c.style.height = h * Z + 'px'; return c; };

const ingots = new Map();
export function ingot(color) { // 一块铸锭：顶面亮、正面中、侧面暗，左上角一道反光
  if (!ingots.has(color)) {
    const c = canvas(17, 12), g = c.getContext('2d'), t = tone(color), r = (k, x, y, w, h) => { g.fillStyle = typeof k === 'string' ? k : css(k); g.fillRect(x, y, w, h); };
    const O = '#2a1620'; r(O, 3, 0, 11, 1); r(O, 2, 1, 14, 1); r(O, 1, 2, 15, 8); r(O, 0, 5, 17, 6); r(O, 1, 11, 15, 1);
    r(t[3], 4, 1, 9, 1); r(t[3], 3, 2, 11, 1); r(t[3], 2, 3, 13, 2); r(t[4], 4, 2, 5, 1); r(t[4], 3, 3, 2, 1);
    r(t[4], 1, 5, 15, 1); r(t[2], 1, 6, 15, 2); r(t[1], 1, 8, 15, 2); r(t[0], 1, 10, 15, 1); r(t[0], 14, 6, 2, 4); r(t[1], 7, 6, 3, 2);
    ingots.set(color, c.toDataURL());
  }
  return ingots.get(color);
}
let corner;
function brass() { // 包角：黄铜片加一颗铆钉
  if (corner) return corner; const c = canvas(11, 11), g = c.getContext('2d'), r = (k, x, y, w, h) => { g.fillStyle = k; g.fillRect(x, y, w, h); };
  r('#3a1d18', 0, 0, 11, 11); g.clearRect(6, 6, 5, 5); g.clearRect(10, 4, 1, 7); g.clearRect(4, 10, 7, 1); r('#b87430', 0, 0, 10, 5); r('#b87430', 0, 0, 5, 10); r('#f2c860', 0, 0, 10, 1); r('#f2c860', 0, 0, 1, 10); r('#7c4322', 1, 4, 9, 1); r('#7c4322', 4, 4, 1, 6); r('#dc9d42', 1, 1, 8, 2); r('#dc9d42', 1, 1, 2, 8); r('#5a2d1c', 2, 2, 2, 2); r('#ffe9a4', 2, 2, 1, 1);
  return (corner = c.toDataURL());
}

let was = null, wasOk = null;                                 // 上一次的十段材料，用来判断哪几段刚换过
export function forgetSkin() { was = null; wasOk = null; }
export function dressForge(host, { mats, locked, bad, order, calm }) {
  const now = mats.map((m) => m.id), hot = now.map((id, i) => (was && was[i] !== id ? 1 : 0)); was = now;
  host.style.setProperty('--fb-corner', `url(${brass()})`);
  for (const p of ['tl', 'tr', 'bl', 'br']) host.append(Object.assign(document.createElement('i'), { className: 'fb-corner ' + p, ariaHidden: 'true' }));
  for (const el of host.querySelectorAll('.fb-metal')) el.style.setProperty('--ingot', `url(${ingot(el.style.getPropertyValue('--ore').trim())})`);
  if (order?.signature === '莉雅') { const ok = !bad, s = Object.assign(document.createElement('img'), { src: seal, alt: '', className: 'fb-seal' + (ok ? ' on' : '') + (ok && wasOk === false && !calm ? ' stamp' : '') }); host.querySelector('.fb-head').append(s); wasOk = ok; }
  // 切页时这一栏先是隐藏的，量不到宽度；等它露出来、或转屏后再画
  const box = host.querySelector('.fb-blade'); let w = 0; const fit = () => { if (!box.clientWidth || box.clientWidth === w) return; const first = !w; w = box.clientWidth; box.querySelector('.fb-blank')?.remove(); blank(box, mats, locked, first ? hot : hot.map(() => 0), calm); };
  fit(); const see = new ResizeObserver(() => (box.isConnected ? fit() : see.disconnect())); see.observe(box);
}
function blank(box, mats, locked, hot, calm) {
  const W = Math.max(110, Math.floor(box.clientWidth / Z)), H = Math.max(18, Math.floor(box.clientHeight / Z)), c = canvas(W, H, 'fb-blank'), g = c.getContext('2d'); box.classList.add('drawn'); box.append(c);
  const T = mats.map((m) => tone(m.color)), x0 = 27, x1 = W - 6, len = x1 - x0, mid = Math.floor(H / 2) - 2, half = 5, dot = (k, x, y, w = 1, h = 1) => { g.fillStyle = typeof k === 'string' ? k : css(k); g.fillRect(x, y, w, h); };
  const seg = (x, y) => { // 两种料的接缝咬合成锯齿，不是一刀切
    const u = (x - x0 + 0.5) / len * 10, i = Math.min(9, Math.floor(u)), f = u - i, w = 0.09 + 0.05 * Math.sin(y * 2.1);
    return f > 1 - w && i < 9 && (x + y) % 2 ? i + 1 : f < w && i > 0 && (x + y) % 2 ? i - 1 : i;
  };
  const start = performance.now(); let tick = -1;
  const paint = (t) => {
    // 炭床
    dot('#1c1019', 0, 0, W, H); dot('#2b1a24', 0, 0, W, 2);
    for (let y = 2; y < H; y += 3) for (let x = -(y % 2) * 2; x < W; x += 5) {
      const n = hash(x, y), e = Math.max(0, (y / H - 0.35) * 1.5) * (0.45 + 0.55 * Math.sin(t * (1.2 + n * 2) + n * 20)) * (n > 0.3 ? 1 : 0.2);
      dot(n > 0.5 ? '#33212a' : '#271822', x, y, 4, 2); if (e > 0.12) dot(e > 0.62 ? '#ff9a3c' : e > 0.36 ? '#c9461f' : '#6d2420', x + 1, y + 1, n > 0.6 ? 3 : 2, 1);
    }
    for (let x = 0; x < W; x += 1) { const e = 0.5 + 0.5 * Math.sin(x * 0.23 + t * 1.7) * Math.sin(x * 0.071 - t); dot(e > 0.72 ? '#ffb347' : e > 0.4 ? '#d9541f' : '#7d2a1f', x, H - 1); }
    // 握柄、护手
    const y = mid; dot('#190e16', 3, y - 3, 22, 8); dot('#e0a644', 3, y - 2, 4, 6); dot('#ffe29a', 3, y - 2, 3, 1); dot('#8c5526', 3, y + 3, 4, 1);
    for (let x = 7; x < 22; x++) for (let j = -2; j < 4; j++) dot((x + j) % 4 === 0 ? '#0c4348' : j < 0 ? '#3aa39d' : j < 2 ? '#1f7f7d' : '#125a5e', x, y + j);
    dot('#190e16', 21, y - 8, 7, 18); dot('#d99a3a', 22, y - 7, 5, 16); dot('#fff0b4', 22, y - 7, 5, 1); dot('#ffd878', 22, y - 6, 2, 14); dot('#8c5526', 26, y - 6, 1, 15); dot('#8c5526', 22, y + 8, 5, 1); dot('#29b0a8', 24, y, 2, 2); dot('#b8fff2', 24, y, 1, 1);
    // 剑坯：十段
    for (let x = x0; x < x1; x++) {
      const tip = x1 - x, h = tip < 13 ? Math.max(1, Math.round(half * Math.sqrt(tip / 13))) : half; dot('#190e16', x, y - h - 1, 1, h * 2 + 3);
      for (let j = -h; j <= h; j++) {
        const i = seg(x, j), k = T[i], n = hash(x, j + 40), a = j === -h ? 4 : j < -1 ? (n > 0.96 ? 2 : 3) : j < 1 ? (tip < 20 ? 2 : 1) : j < h ? (n > 0.96 ? 1 : 2) : 0; let col = k[a];
        const heat = hot[i] ? Math.max(0, 1 - (t * 1.35)) : 0; if (heat > 0.02) { const F = heat > 0.75 ? [255, 244, 190] : heat > 0.5 ? [255, 196, 80] : heat > 0.25 ? [240, 110, 40] : [150, 44, 34]; col = mix(col, F, Math.min(1, 0.35 + heat)); }
        dot(col, x, y + j);
      }
    }
    const gl = calm ? -99 : x0 - 20 + ((t * 46) % (len + 150)); for (let j = -half; j <= half; j++) for (let q = 0; q < 3; q++) { const x = Math.round(gl - j + q); if (x >= x0 && x < x1 - 9) { g.fillStyle = `rgba(255,255,255,${q === 1 ? 0.55 : 0.25})`; g.fillRect(x, y + j, 1, 1); } }
    // 刻度与锁扣
    for (let i = 0; i <= 10; i++) { const x = Math.round(x0 + len * i / 10); if (i && i < 10) { dot(T[i][0], x, y - half, 1, i === 5 ? 4 : 3); dot(T[i][4], x + 1, y - half + 1, 1, 2); dot('#190e16', x, y + half - 2, 1, 3); } if (i < 10 && locked.has(i)) { const m = Math.round(x + len / 20); dot('#190e16', m - 3, y - half - 3, 7, half * 2 + 7); dot('#e8ab42', m - 2, y - half - 2, 5, half * 2 + 5); dot('#fff0b4', m - 2, y - half - 2, 1, half * 2 + 5); dot('#8c5526', m + 2, y - half - 2, 1, half * 2 + 5); dot('#3a1d18', m, y - 1, 1, 3); } }
  };
  paint(calm ? 9 : 0); if (calm) return;
  const loop = () => { if (!c.isConnected) return; const t = (performance.now() - start) / 1000, q = Math.floor(t * 15); if (q !== tick) { tick = q; paint(q / 15); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
