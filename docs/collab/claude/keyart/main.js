import { use, rad, rng, fill, cel, line } from './cel.js'; import { background, terrace, shopfront } from './background.js'; import { people } from './people.js';
const cv = document.getElementById('c'), c = cv.getContext('2d'), K = 1.5; use(c); c.scale(K, K);
const layer = (fn, blur) => { fn(); if (blur) { const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; t.getContext('2d').drawImage(cv, 0, 0); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.filter = `blur(${blur}px)`; c.drawImage(t, 0, 0); c.restore(); } };
layer(background, 2.2); terrace(); shopfront();
// 人物独立成层：先铺一圈天光，再叠人物
const pl = document.createElement('canvas'); pl.width = cv.width; pl.height = cv.height; const p = pl.getContext('2d'); p.scale(K, K); use(p); await people(p); use(c);
const flat = (col, dst) => { const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; const q = t.getContext('2d'); q.drawImage(pl, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, 9999, 9999); return t; };
c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .55; c.filter = 'blur(26px)'; c.drawImage(flat('#f4fbff'), 0, 0); c.restore();
c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(pl, 0, 0); c.restore();
// 剑光
const sx = 739, sy = 243; c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = rad(sx, sy, 330, [0, 'rgba(255,250,220,.75)'], [.14, 'rgba(255,240,190,.3)'], [1, 'rgba(255,230,170,0)']); c.fillRect(0, 0, 1200, 1600); c.restore();
c.fillStyle = '#fff'; for (const [R, w, a] of [[128, 8, 1.44], [84, 7, 3.01], [44, 6, .66], [44, 6, 2.23]]) { c.save(); c.translate(sx, sy); c.rotate(a); c.beginPath(); c.moveTo(-R, 0); c.quadraticCurveTo(-w, -w * .4, 0, -w); c.quadraticCurveTo(w, -w * .4, R, 0); c.quadraticCurveTo(w, w * .4, 0, w); c.quadraticCurveTo(-w, w * .4, -R, 0); c.fill(); c.restore(); }
// 空中的白羽与炉火星
const r = rng(41); for (let i = 0; i < 9; i++) { const x = [70, 1130, 470, 1040, 210, 905, 1160, 330, 560][i], y = [420, 300, 200, 1280, 1330, 120, 960, 330, 1370][i], z = .5 + r() * .5; c.save(); c.translate(x, y); c.rotate(r() * 6); c.scale(z, z); cel([[-34, 6, 1], [-8, -12], [22, -13], [44, -2, 1], [18, 9], [-6, 11]], '#fff', { sh: '#bfd5f3', so: [2, -6], line: '#7f95c4', w: 2.4 }); line([[-38, 8], [0, 0], [38, -2]], 2.6, '#9db4dc'); c.restore(); }
c.save(); c.globalCompositeOperation = 'screen'; for (let i = 0; i < 46; i++) { const x = r() * 520 - 20, y = 900 + r() * 700, R = 2 + r() * 5; c.fillStyle = rad(x, y, R * 3, [0, 'rgba(255,220,130,1)'], [.3, 'rgba(255,150,50,.8)'], [1, 'rgba(255,90,20,0)']); c.fillRect(x - R * 3, y - R * 3, R * 6, R * 6); }
c.fillStyle = rad(0, 1600, 620, [0, 'rgba(255,120,40,.4)'], [1, 'rgba(255,120,40,0)']); c.fillRect(0, 0, 1200, 1600); c.restore();
document.title = 'done';
