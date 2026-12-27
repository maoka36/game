// 晨曦王都，从铁匠街七号门前的高台向北望。红瓦、烟囱、蓝旗、空钟楼、麦田风车、双桥、北境群山与断钟楼。
import { g, path, fill, lin, rng, cel } from './cel.js';
const mixc = (a, b, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k))})`; };
const poly = (c, ...P) => { g.fillStyle = c; g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fill(); };

function cloud(cx, by, w, h, seed, k = 1) {
  const r = rng(seed), B = [];
  for (let i = 0; i < 90; i++) { const t = r() * 2 - 1, top = h * Math.pow(1 - Math.abs(t) ** 1.7, 0.75) * (0.72 + 0.28 * Math.sin(t * 7 + seed)), y = Math.pow(r(), 0.7) * top; B.push([cx + t * w, by - y, (0.1 + 0.13 * r()) * h * (1 - y / h * 0.35)]); }
  B.sort((a, b) => a[1] - b[1]);
  const c = document.createElement('canvas'); c.width = g.canvas.width; c.height = g.canvas.height; const q = c.getContext('2d'); q.setTransform(g.getTransform());
  const pass = (col, dx, dy, s) => { q.fillStyle = col; for (const [x, y, R] of B) { q.beginPath(); q.arc(x + dx * R, y + dy * R, R * s, 0, 7); q.fill(); } };
  pass('#8fb6e4', 0, 0, 1); pass('#b9d5f2', 0.08, -0.1, 0.92); pass('#e4f0fb', 0.16, -0.22, 0.78); pass('#ffffff', 0.26, -0.36, 0.56);
  q.globalCompositeOperation = 'source-atop'; const f = q.createLinearGradient(0, by - h, 0, by + h * 0.1); f.addColorStop(0.35, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(176,214,244,.95)'); q.fillStyle = f; q.fillRect(-200, -200, 2000, 2400);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = k; g.filter = 'blur(1.6px)'; g.drawImage(c, 0, 0); g.restore();
}

function house(x, y, s, r, far) {
  const H = '#b7d3ea', m = (c) => mixc(c, H, far), w = (60 + r() * 34) * s, h = (52 + r() * 34) * s, d = (34 + r() * 26) * s, rh = (44 + r() * 20) * s, L = r() < 0.5 ? 1 : -1;
  const wall = ['#f7e8cc', '#efd9b4', '#f3e3d2', '#e6cfae'][r() * 4 | 0], roof = ['#d8563a', '#c94a35', '#e06a42', '#bd4438'][r() * 4 | 0];
  g.save(); g.translate(x, y); g.scale(L, 1);
  poly(m('#a98f8c'), [w / 2, 0], [w / 2 + d, -d * 0.28], [w / 2 + d, -h - d * 0.28], [w / 2, -h]);            // 侧墙（背光）
  poly(m(wall), [-w / 2, 0], [w / 2, 0], [w / 2, -h], [0, -h - rh], [-w / 2, -h]);
  const beam = m('#7a4a38'); g.strokeStyle = beam; g.lineWidth = 3.4 * s; g.beginPath(); for (const q of [[-w / 2, -h, w / 2, -h], [-w / 2, -h * 0.5, w / 2, -h * 0.5], [-w / 2 + 2 * s, 0, -w / 2 + 2 * s, -h], [w / 2 - 2 * s, 0, w / 2 - 2 * s, -h], [0, -h, 0, -h - rh * 0.8], [-w * 0.5, -h * 0.5, -w * 0.2, -h], [w * 0.5, -h * 0.5, w * 0.2, -h]]) { g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); } g.stroke();
  for (const wx of [-w * 0.24, w * 0.24]) for (const wy of [-h * 0.25, -h * 0.74]) { g.fillStyle = m('#5d4a5c'); g.fillRect(wx - 7 * s, wy - 9 * s, 14 * s, 18 * s); g.fillStyle = m('#ffe9a6'); g.fillRect(wx - 5 * s, wy - 7 * s, 4.4 * s, 14 * s); g.fillRect(wx + 0.6 * s, wy - 7 * s, 4.4 * s, 14 * s); if (wy > -h * 0.5 && s > 0.9) { g.fillStyle = m('#6fae5a'); g.fillRect(wx - 9 * s, wy + 9 * s, 18 * s, 5 * s); g.fillStyle = m('#ff8fa0'); for (let i = -1; i < 2; i++) g.fillRect(wx + i * 6 * s - 2 * s, wy + 8 * s, 4 * s, 4 * s); } }
  const e = 8 * s, a = [0, -h - rh - 4 * s], b = [w / 2 + e, -h + e * 0.6], c = [w / 2 + e + d, -h + e * 0.6 - d * 0.28], t = [d, -h - rh - 4 * s - d * 0.28];
  poly(m(roof), a, b, c, t); g.save(); g.beginPath(); [a, b, c, t].forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.clip(); g.strokeStyle = m(mixc(roof, '#5c1f33', 0.45).startsWith('rgb') ? '#8f2f30' : roof); g.lineWidth = 1.7 * s;
  for (let i = 1; i < 7; i++) { const k = i / 7, p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], q = [t[0] + (c[0] - t[0]) * k, t[1] + (c[1] - t[1]) * k]; g.beginPath(); for (let j = 0; j <= 10; j++) { const u = j / 10; g.lineTo(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u + (j % 2 ? 2 * s : 0)); } g.stroke(); }
  g.restore(); poly(m('#ff9a68'), a, t, [t[0] + 3 * s, t[1] + 5 * s], [a[0] + 3 * s, a[1] + 5 * s]);
  g.strokeStyle = m('#8a3a34'); g.lineWidth = 6 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(-w / 2 - e, -h + e * 0.6); g.lineTo(...a); g.lineTo(...b); g.stroke();
  if (r() < 0.55) { const cx = d * 0.7, cy = -h - rh * 0.62 - d * 0.2; g.fillStyle = m('#9c8078'); g.fillRect(cx, cy - 26 * s, 13 * s, 30 * s); g.fillStyle = m('#c9aa98'); g.fillRect(cx, cy - 26 * s, 5 * s, 30 * s); g.fillStyle = m('#6f5558'); g.fillRect(cx - 2 * s, cy - 29 * s, 17 * s, 5 * s); }
  g.restore();
}
function tree(x, y, R, far, seed) { const r = rng(seed), m = (c) => mixc(c, '#b7d3ea', far); for (const [c, dx, dy, s] of [['#2f6b55', 0, 0, 1], ['#4f9a58', 0.12, -0.16, 0.86], ['#8cc65c', 0.26, -0.34, 0.55]]) { const q = rng(seed); g.fillStyle = m(c); for (let i = 0; i < 16; i++) { const a = q() * 7, d = q() * R * 0.75; g.beginPath(); g.arc(x + Math.cos(a) * d + dx * R * 0.5, y + Math.sin(a) * d * 0.8 + dy * R * 0.6, R * 0.42 * s, 0, 7); g.fill(); } } }
function flag(x, y, s, far = 0) { const m = (c) => mixc(c, '#b7d3ea', far); g.strokeStyle = m('#6d5148'); g.lineWidth = 3 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 70 * s); g.stroke(); fill([[x, y - 70 * s, 1], [x + 26 * s, y - 74 * s], [x + 56 * s, y - 62 * s, 1], [x + 42 * s, y - 52 * s, 1], [x + 54 * s, y - 38 * s, 1], [x + 26 * s, y - 42 * s], [x, y - 36 * s, 1]], m('#2f66c4')); g.fillStyle = m('#fff'); g.beginPath(); g.arc(x + 20 * s, y - 56 * s, 5 * s, 0, 7); g.fill(); }

/** 铺子门前：石栏与花 */
export function terrace() {
  g.fillStyle = lin(0, 1400, 0, 1600, [0, '#e9dcc8'], [1, '#a997a8']); g.fillRect(-10, 1440, 1220, 170);
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#cbb9b4' : '#d9c9ba'; g.fillRect(i * 150 - 40, 1474, 142, 56); g.fillRect(i * 150 - 110, 1538, 142, 62); }
  g.fillStyle = '#fff6e2'; g.fillRect(-10, 1424, 1220, 26); g.fillStyle = '#8d7d94'; g.fillRect(-10, 1450, 1220, 9);
  for (const [x, n] of [[40, 5], [1120, 6]]) { tree(x, 1408, 62, 0, n); const r = rng(n * 9); for (let i = 0; i < 26; i++) { g.fillStyle = r() < .6 ? '#fff' : '#ffd9e4'; const a = r() * 7, d = r() * 58, X = x + Math.cos(a) * d * 1.2, Y = 1398 + Math.sin(a) * d * .7; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(X + Math.cos(k * 1.257) * 5, Y + Math.sin(k * 1.257) * 5, 4.4, 0, 7); g.fill(); } g.fillStyle = '#ffc93f'; g.beginPath(); g.arc(X, Y, 3, 0, 7); g.fill(); } }
}
/** 铺子的檐与招牌。燕羽炉印 + 铁砧，来自前任掌柜。 */
export function shopfront() {
  const L = '#43202f', wood = { sh: '#6d3327', so: [10, -8], line: L, w: 5, rim: '#ffbf7d', ro: [-4, 5] };
  cel([[-30, -30, 1], [330, -30, 1], [296, 34, 1], [-30, 74, 1]], '#c94a35', { sh: '#8f2f33', so: [0, -22], line: L, w: 5, fn() { for (let i = 0; i < 12; i++) { g.strokeStyle = '#7d2830'; g.lineWidth = 4; g.beginPath(); g.moveTo(i * 30 - 20, -40); g.lineTo(i * 28 - 26, 80); g.stroke(); } } });
  cel([[-30, 74, 1], [296, 34, 1], [300, 58, 1], [-30, 104, 1]], '#a8562f', wood);
  g.strokeStyle = '#3b2b3f'; g.lineWidth = 9; g.beginPath(); g.moveTo(-10, 132); g.lineTo(262, 132); g.moveTo(0, 210); g.quadraticCurveTo(20, 150, 96, 136); g.stroke(); g.lineWidth = 5; for (const x of [70, 230]) { g.beginPath(); g.moveTo(x, 134); g.lineTo(x, 172); g.stroke(); }
  cel([[30, 172, 1], [150, 164], [270, 172, 1], [278, 250], [268, 336, 1], [150, 346], [32, 336, 1], [22, 250]], '#b5622f', { ...wood, fn() { for (const y of [208, 252, 298]) { g.fillStyle = 'rgba(90,36,34,.28)'; g.fillRect(0, y, 320, 4); } } });
  g.fillStyle = '#ffdf8a'; g.strokeStyle = '#5c2a18'; g.lineWidth = 7; g.lineJoin = 'round'; g.font = '900 46px "Noto Serif CJK SC","Noto Serif SC","Songti SC",serif'; g.textAlign = 'center'; g.strokeText('铁匠街七号', 150, 314); g.fillText('铁匠街七号', 150, 314);
  const au = { sh: '#d98a26', so: [4, -5], line: '#5c2a18', w: 3.6, rim: '#fff3b0', ro: [-3, 3] };
  cel([[92, 200, 1], [196, 198, 1], [214, 206, 1], [190, 224], [166, 232], [168, 246], [186, 258, 1], [112, 259, 1], [130, 246], [130, 232], [104, 222]], '#ffcf4d', au);
}

export function background() {
  g.fillStyle = lin(0, 0, 0, 900, [0, '#1c6fd0'], [0.4, '#4aa3ec'], [0.75, '#a5dbf8'], [1, '#e8f8fb']); g.fillRect(0, 0, 1200, 1600);
  cloud(1130, 770, 330, 520, 11, 1); cloud(90, 800, 380, 430, 5, 0.95); cloud(560, 800, 360, 170, 23, 0.8);
  g.save(); g.globalAlpha = 0.65; g.filter = 'blur(3px)'; for (const [x, y, w] of [[250, 120, 210], [420, 170, 150], [90, 220, 160], [1040, 70, 150]]) fill([[x - w, y, 1], [x - w * 0.3, y - 12], [x + w * 0.4, y - 7], [x + w, y - 16, 1], [x + w * 0.4, y + 8], [x - w * 0.3, y + 7]], '#fff'); g.restore();
  // 北境群山，最远处是裂谷断钟楼
  poly('#9cc3e8', [0, 800], [0, 690], [90, 630], [170, 690], [290, 580], [360, 650], [430, 605], [540, 700], [650, 640], [760, 710], [880, 610], [1000, 690], [1100, 630], [1200, 690], [1200, 820], [0, 820]);
  poly('#e9f5fd', [290, 580], [322, 610], [306, 616], [296, 640], [276, 618], [258, 612]); poly('#e9f5fd', [880, 610], [916, 638], [896, 640], [884, 660], [862, 640], [846, 640]); poly('#e9f5fd', [90, 630], [120, 656], [94, 652], [70, 660], [62, 650]);
  poly('#86aed8', [520, 690], [522, 612], [532, 598], [534, 566], [546, 580], [556, 572], [560, 610], [568, 614], [570, 700]); g.fillStyle = '#ffd9a8'; g.beginPath(); g.arc(545, 628, 6, 0, 7); g.fill();
  poly('#7fb5b8', [0, 830], [0, 750], [200, 720], [420, 752], [640, 730], [900, 750], [1200, 716], [1200, 850]);
  // 麦田、河、双桥
  g.fillStyle = lin(0, 740, 0, 900, [0, '#f3d873'], [1, '#e0a93e']); g.fill(path([[-20, 792], [220, 758], [480, 776], [760, 758], [1000, 772], [1230, 752], [1230, 940], [-20, 940]]));
  for (let i = 0; i < 9; i++) { g.strokeStyle = i % 2 ? '#fbeaa0' : '#c98d34'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 790 + i * 9); g.bezierCurveTo(300, 760 + i * 10, 700, 800 + i * 7, 1200, 768 + i * 10); g.stroke(); }
  fill([[-20, 820], [300, 800], [620, 815], [900, 798], [1230, 806], [1230, 826], [900, 816], [620, 834], [300, 820], [-20, 842]], '#53b3dc'); fill([[100, 813], [300, 806], [500, 814], [300, 810]], '#d8f3fb');
  for (const bx of [250, 745]) { g.fillStyle = '#d9d2c4'; g.fillRect(bx, 796, 62, 11); g.fillStyle = '#a99fa4'; for (let i = 0; i < 3; i++) g.fillRect(bx + 5 + i * 22, 806, 8, 18); }
  for (let i = 0; i < 22; i++) tree(i * 57 + (i % 3) * 12, 850 + (i % 4) * 9, 17 + (i % 5) * 4, 0.42, i + 3);
  // 风车溪村
  g.save(); g.translate(1010, 842); poly('#f4ead6', [-20, 0], [20, 0], [13, -72], [-13, -72]); poly('#c8b7b8', [4, 0], [20, 0], [13, -72], [3, -72]); poly('#cf5a40', [-19, -70], [19, -70], [0, -100]); g.strokeStyle = '#7d5a4c'; for (let i = 0; i < 4; i++) { g.save(); g.translate(0, -76); g.rotate(0.5 + i * 1.571); g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -74); g.stroke(); g.fillStyle = '#fffaf0'; g.fillRect(1, -72, 17, 54); g.restore(); } g.restore();
  // 城墙与北门
  g.fillStyle = lin(0, 850, 0, 930, [0, '#e2dfd8'], [1, '#aebacb']); g.fillRect(0, 868, 1200, 70); for (let x = 0; x < 1200; x += 26) g.fillRect(x, 858, 15, 12);
  for (const x of [470, 610]) { g.fillStyle = '#d9d8d6'; g.fillRect(x - 24, 806, 48, 130); g.fillStyle = '#a9b3c6'; g.fillRect(x - 24, 806, 16, 130); poly('#3b6fc0', [x - 32, 808], [x + 32, 808], [x, 748]); poly('#6f9fe2', [x + 4, 800], [x + 28, 808], [x, 748]); flag(x, 752, 0.5, 0.15); }
  g.fillStyle = '#c3c9d4'; g.fillRect(494, 838, 92, 100); g.fillStyle = '#5d5a78'; g.beginPath(); g.arc(540, 900, 27, Math.PI, 0); g.fillRect(513, 900, 54, 38); g.fill();
  // 城中：越近越大
  const r = rng(77), hs = []; for (let row = 0; row < 9; row++) { const s = 0.62 + row * 0.2, y = 965 + row * 62 + row * row * 5; for (let x = -40 - (row % 2) * 40; x < 1260; x += 104 * s) hs.push([x + r() * 18, y + r() * 16, s, 0.5 - row * 0.075]); }
  hs.sort((a, b) => a[1] - b[1]); let k = 0; for (const [x, y, s, f] of hs) { house(x, y, s, r, Math.max(0, f)); if (++k % 6 === 0) tree(x + 40 * s, y - 4, 26 * s, Math.max(0, f), k); if (k % 11 === 0) flag(x, y - 100 * s, s * 0.8, Math.max(0, f)); }
  bell(1112, 1210);
  g.fillStyle = lin(0, 760, 0, 1250, [0, 'rgba(210,236,250,0)'], [0.35, 'rgba(214,238,250,.5)'], [1, 'rgba(214,238,250,0)']); g.fillRect(0, 760, 1200, 500);
}
// 王都钟楼：钟不在了，只剩空拱
function bell(x, y) {
  const m = (c) => mixc(c, '#b7d3ea', 0.2); g.save(); g.translate(x, y); g.fillStyle = m('#efe6d6'); g.fillRect(-52, -420, 104, 420); g.fillStyle = m('#b3adc0'); g.fillRect(-52, -420, 34, 420);
  g.fillStyle = m('#d8cbb8'); for (let i = 0; i < 26; i++) g.fillRect(-14 + (i * 37) % 54, -400 + i * 15, 20, 5); g.fillStyle = m('#fff6e2'); g.fillRect(-64, -432, 128, 16); g.fillRect(-62, -300, 124, 12); g.fillStyle = m('#a39cb2'); g.fillRect(-64, -418, 128, 5);
  g.fillStyle = m('#efe6d6'); g.fillRect(-48, -560, 96, 130); g.fillStyle = m('#b3adc0'); g.fillRect(-48, -560, 26, 130); g.save(); g.beginPath(); g.moveTo(-26, -434); g.lineTo(-26, -500); g.arc(0, -500, 26, Math.PI, 0); g.lineTo(26, -434); g.closePath(); g.fillStyle = '#a9d8f5'; g.fill(); g.clip(); g.fillStyle = m('#8d86a3'); g.fillRect(-26, -540, 9, 120); g.restore();
  g.strokeStyle = m('#6d5148'); g.lineWidth = 5; g.beginPath(); g.moveTo(-26, -504); g.lineTo(26, -504); g.moveTo(5, -504); g.lineTo(5, -480); g.stroke();
  g.fillStyle = m('#fff6e2'); g.fillRect(-58, -570, 116, 13); poly(m('#2f66c4'), [-64, -568], [64, -568], [0, -720]); poly(m('#5f93e0'), [10, -590], [64, -568], [0, -720]); flag(0, -716, 0.8, 0.1);
  g.fillStyle = m('#fff9e8'); g.beginPath(); g.arc(6, -355, 34, 0, 7); g.fill(); g.strokeStyle = m('#b98a3c'); g.lineWidth = 6; g.stroke(); g.strokeStyle = m('#4a3a4a'); g.lineWidth = 4; g.beginPath(); g.moveTo(6, -378); g.lineTo(6, -355); g.lineTo(22, -346); g.stroke(); g.restore();
}
