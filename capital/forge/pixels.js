// Small pixel tools shared by the forge bench and the opening scenes.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => 1 - (1 - clamp(k, 0, 1)) ** 3;
export const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return n - Math.floor(n); };
export const INK = '#1c0e14';

const HEAT = ['#3a3440', '#4c2a30', '#75282a', '#a5331f', '#d3521d', '#f58a26', '#ffbd48', '#fff0a8'];
export const heatColor = v => HEAT[Math.round(clamp(v, 0, 1) * 7)];

const packed = new Map();
export const pack = c => {
  let v = packed.get(c);
  if (v === undefined) packed.set(c, v = (255 << 24 | parseInt(c.slice(5, 7), 16) << 16 | parseInt(c.slice(3, 5), 16) << 8 | parseInt(c.slice(1, 3), 16)) >>> 0);
  return v;
};
export const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

// Sparks, steam, rain: one list, integer pixels.
export function particles() {
  let list = [];
  return {
    burst(x, y, n, colors = ['#fff0a8', '#ffbd48', '#f58a26'], speed = 3.2) {
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = Math.random() * speed; list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 12 + Math.random() * 18, c: colors[i % colors.length], g: 0.13, s: Math.random() > 0.7 ? 2 : 1 }); }
    },
    add(p) { list.push({ vx: 0, vy: 0, life: 30, c: '#dfeef2', g: 0, s: 2, ...p }); },
    step() { for (const p of list) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life -= 1; } list = list.filter(p => p.life > 0); },
    each(fn) { list.forEach(fn); },
    draw(g) { for (const p of list) rect(g, p.x, p.y, p.s, p.s, p.c); },
    clear() { list = []; },
  };
}
