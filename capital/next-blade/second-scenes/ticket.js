// 牛皮纸小票：字按 TICKET 现画，左上角是街灯的绿灯，右下角是巡防队的塔印。远景、近景、角落里的小签都用这一张。
import { TICKET } from './lines.js';
const TOWER = ['#.#.#.#', '#######', '.#####.', '.##.##.', '.##.##.', '.#####.', '#######'];
const LAMP = ['..###..', '.#...#.', '#######', '#.www.#', '#.wyw.#', '#.www.#', '#######', '.#####.'];
const bits = (g, rows, x, y, n, ink) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (ink[c]) { g.fillStyle = ink[c]; g.fillRect(x + i * n, y + j * n, n, n); } }));
// 纸上的字不描边，只留硬边
export function plain(g, text, x, y, colour, size = 12) {
  const t = document.createElement('canvas'); let q = t.getContext('2d'); q.font = size + 'px PX'; t.width = Math.ceil(q.measureText(text).width) + 2; t.height = size + 5; q = t.getContext('2d', { willReadFrequently: true }); q.font = size + 'px PX'; q.fillStyle = colour; q.fillText(text, 1, size);
  const d = q.getImageData(0, 0, t.width, t.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0; q.putImageData(d, 0, 0); g.drawImage(t, Math.round(x), Math.round(y - size));
}
let big = null;
export const TW = 112, TH = 92;
export function ticket() {
  if (big?.ok) return big.c;
  const c = big?.c || document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d'), r = (k, x, y, w, h) => { g.fillStyle = k; g.fillRect(x, y, w, h); };
  r('#2a1620', 1, 0, TW - 2, TH); r('#2a1620', 0, 1, TW, TH - 2); r('#f3dfae', 1, 1, TW - 2, TH - 2); r('#fff0c8', 2, 2, TW - 6, TH - 7); r('#d9b67c', 2, TH - 3, TW - 4, 1); r('#d9b67c', TW - 3, 3, 1, TH - 6);
  for (let i = 0; i < 46; i++) r(i % 3 ? '#f0dca6' : '#e6cc92', 4 + (i * 37) % (TW - 12), 4 + (i * 53) % (TH - 12), 1 + i % 3, 1);
  for (let i = 0; i < 24; i++) r('#2c8a68', 2, 2 + i, 24 - i, 1); for (let i = 0; i < 24; i++) r('#1c6a52', 25 - i, 2 + i, 1, 1);
  bits(g, LAMP, 4, 4, 1, { '#': '#0f4a3a', w: '#fff0b0', y: '#ffc94a' });
  TICKET.forEach((q, i) => plain(g, q, i ? 14 : 26, 27 + i * 21, i ? '#5a3428' : '#3a1c1e'));
  r('#cfa56a', 12, 31, 74, 1); r('#cfa56a', 12, 52, 66, 1); r('#cfa56a', 12, 73, 66, 1);
  g.save(); g.translate(TW - 22, TH - 25); g.fillStyle = '#3b4f9a'; for (let a = 0; a < 40; a++) { const q = a / 40 * 6.283; if (a % 13) g.fillRect(Math.round(Math.cos(q) * 13), Math.round(Math.sin(q) * 13), 2, 2); } bits(g, TOWER, -6, -6, 2, { '#': '#3b4f9a' }); g.restore();
  big = { c, ok: document.fonts.check('12px PX', TICKET.join('')) }; if (!big.ok) document.fonts.load('12px PX', TICKET.join('')).then(() => { if (big) big.ok = false; }); return c;
}
// 手里的小票：十来个像素，只留绿角和蓝印
export function slip(g, x = 0, y = 0) { const r = (k, a, b, w, h) => { g.fillStyle = k; g.fillRect(x + a, y + b, w, h); }; r('#2a1620', -6, -8, 13, 16); r('#fff0c8', -5, -7, 11, 14); r('#2c8a68', -5, -7, 4, 2); r('#2c8a68', -5, -5, 2, 2); r('#b08a5a', -2, -4, 6, 1); r('#b08a5a', -3, -1, 7, 1); r('#3b4f9a', 1, 2, 3, 3); r('#d9b67c', -5, 6, 11, 1); }
