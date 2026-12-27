// 把像素字体画成硬边文字（去掉抗锯齿）并缓存，供低分辨率画布使用
const cache = new Map();
export function inkText(g, text, x, y, color = '#fff', out = '#2a1620') {
  const key = text + color; let c = cache.get(key);
  if (!c) {
    if (!document.fonts.check('12px PX', text)) { document.fonts.load('12px PX', text); return; }
    const t = document.createElement('canvas'); let q = t.getContext('2d'); q.font = '12px PX'; const w = Math.ceil(q.measureText(text).width);
    t.width = w + 2; t.height = 16; q = t.getContext('2d', { willReadFrequently: true }); q.font = '12px PX'; q.textBaseline = 'alphabetic'; q.fillText(text, 1, 12);
    const d = q.getImageData(0, 0, t.width, 16), on = (i, j) => i >= 0 && j >= 0 && i < t.width && j < 16 && d.data[(j * t.width + i) * 4 + 3] > 110;
    c = document.createElement('canvas'); c.width = t.width; c.height = 16; const h = c.getContext('2d');
    for (let j = 0; j < 16; j++) for (let i = 0; i < t.width; i++) if (on(i, j)) { h.fillStyle = color; h.fillRect(i, j, 1, 1); } else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1) || on(i - 1, j - 1)) { h.fillStyle = out; h.fillRect(i, j, 1, 1); }
    cache.set(key, c);
  }
  g.drawImage(c, Math.round(x - c.width / 2), Math.round(y - 12));
}
