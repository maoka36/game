// 可玩试样：同一份锻打记录，走过铁砧、西桥、柜台三处。只是样张，不读写任何游戏存档。
import { bake, shade, LIGHTS, U } from './sword.js';
const $ = (id) => document.getElementById(id), cv = $('cv'), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => 1 - (1 - clamp(t)) ** 3, io = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const BL = U.bladeBase - U.bladeTop, HITS = 9;

/* ---------- 素材：每个 SVG 都能单独打开编辑 ---------- */
const ART = { anvil: [1200, 844], tongs: [300, 300], hammer: [800, 520], bridge: [1200, 844], cart: [330, 320], horse: [620, 460], wolf: [260, 160], 'lea-bridge': [330, 370], 'lea-arm': [330, 370], counter: [1200, 844], 'counter-top': [1200, 844], 'lea-bust': [420, 460], 'lea-hands': [480, 300] };
const img = {}, cache = {};
const load = Promise.all(Object.keys(ART).map((n) => new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = () => no(new Error(n)); i.src = `art/${n}.svg`; img[n] = i; })));
let W, H, S, dpr;
function size() { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; S = Math.max(H / 844, W / 1700); for (const k in cache) delete cache[k]; }
/** 把 SVG 栅格化一次再反复贴。x,y 是左上角，单位为 844 高的虚拟画面。 */
function pic(n, x, y, z = 1) {
  const [w, h] = ART[n], k = Math.min(3, S * dpr * z), key = n + z;
  let c = cache[key]; if (!c) { c = cache[key] = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); c.getContext('2d').drawImage(img[n], 0, 0, c.width, c.height); }
  g.drawImage(c, x, y, w * z, h * z);
}

/** 背景比画面窄时，左右镜像续上，接缝天然对齐 */
function bg(n) { if (W / S > 1200) for (const x of [-1200, 1200]) { g.save(); g.translate(x, 0); g.scale(-1, 1); pic(n, -600, 0); g.restore(); } pic(n, -600, 0); }

/* ---------- 声音：落点越靠剑尖，音越高 ---------- */
let ac, loud = true;
function ring(f, vol = 0.3, len = 0.7) {
  if (!loud) return; try { ac ||= new (window.AudioContext || webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { return; }
  const t = ac.currentTime; [[1, 1], [2.76, 0.5], [5.4, 0.28], [8.9, 0.12]].forEach(([m, a], i) => { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.value = f * m; v.gain.setValueAtTime(vol * a, t); v.gain.exponentialRampToValueAtTime(0.0001, t + len / (1 + i * 0.7)); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len); });
}
function hiss() { if (!loud || !ac) return; const n = ac.sampleRate * 1.5, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); f.type = 'highpass'; f.frequency.value = 2200; v.gain.value = 0.16; s.buffer = b; s.connect(f).connect(v).connect(ac.destination); s.start(); }

/* ---------- 状态 ---------- */
let scene = 'forge', t0 = 0, now = 0, strikes, hot, mine, small, worn, others, wear, heat, hits, sparks = [], steam = [], shake = 0, hold = 0, swing = null, tilt = 0, tiltV = 0, drag = null, pick = null, wrong = 0, fixes = 0, fixT = -9, quenchT = 0, madeT = 0, slashT = 0, order;
const recOf = (x = {}) => ({ strikes, w: [23, 21, 15], mats: { iron: 3, steel: 3, mithril: 4 }, guard: 'swallow', grip: '#2f7370', temper: 0.95, seed: 7, mark: true, ...x });
const spread = (a) => a.map(([s, t, p]) => ({ s, t, p }));
const kBig = () => Math.min(1.8, Math.max(1, S * dpr * 1.02));
const say = (h) => { $('say').innerHTML = h; };
function go(txt, fn) { const b = $('go'); b.hidden = !txt; b.textContent = txt || ''; b.onclick = fn || null; }
function tab(i) { [0, 1, 2].forEach((n) => $('t' + n).setAttribute('aria-current', n === i)); }
function enter(s) { scene = s; t0 = now; tilt = 0; drag = null; hold = 0; swing = null; }

function startForge() {
  strikes = []; hits = 0; heat = 1; sparks = []; steam = []; mine = worn = null; fixes = 0; pick = null; wear = null;
  hot = bake({ strikes, w: [23, 21, 15], mats: { iron: 1 }, heat: 1, blankOnly: true, seed: 7 }, Math.min(1.4, kBig()));
  enter('forge'); tab(0); $('t1').disabled = $('t2').disabled = true; go(); say('在剑坯上点一下就是一锤，按住更重');
}
const AX = 0, AY = 86, AZ = 0.985; // 剑在砧上的位置与缩放
function stretch() { const q = ease(hits / HITS); return { y: 0.78 + 0.22 * q, x: 1.2 - 0.2 * q }; }
function strike(vx, vy, p) {
  const st = stretch(), base = AY + U.bladeBase * AZ, s = clamp((base - vy) / (BL * AZ * st.y), 0.05, 0.95), tt = clamp((vx - AX) / (26 * AZ * st.x), -1, 1);
  swing = { s, t: tt, p, at: now + 0.09, done: false };
}
function land() {
  const q = swing; q.done = true; strikes.push({ s: q.s, t: q.t, p: q.p }); hits++; heat = Math.max(0.62, heat - 0.028);
  hot.rec.strikes = strikes; hot = bake(hot.rec, hot.k, hot, q.s);
  if (!calm) shake = 3 + q.p * 5; ring(330 + q.s * 420, 0.14 + q.p * 0.2, 0.5 + q.p * 0.5); navigator.vibrate?.(12 + q.p * 20);
  const st = stretch(), y = AY + (U.bladeBase - q.s * BL * st.y) * AZ, x = AX + q.t * 14;
  for (let i = 0; i < 10 + q.p * 22; i++) { const a = Math.random() * 6.283, v = 120 + Math.random() * 420 * (0.4 + q.p); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.25 + Math.random() * 0.4, m: 0.6 }); }
  if (hits < HITS) say(hits === 1 ? '钢记住了这一下' : hits === 4 ? '落在哪里，花纹就长在哪里' : hits === 7 ? '最后两锤' : $('say').innerHTML);
  else { say('九锤，够了'); mine = bake(recOf(), kBig()); go('淬火', quench); }
}
function quench() { if (scene !== 'forge') return; enter('quench'); quenchT = now; go(); say(''); hiss(); }
function made() {
  enter('made'); madeT = now; ring(392, 0.2, 1.6); setTimeout(() => ring(587, 0.14, 1.6), 140);
  $('t1').disabled = $('t2').disabled = false; small = shade(bake(recOf(), 1), { light: LIGHTS.dawn });
  say('<b>白羽·守誓</b>按住剑，左右拖动看它反光'); go('交给莉雅', toBridge);
}
function toBridge() { enter('bridge'); tab(1); slashT = now + 0.9; say('三天后，西桥。她左手没有松开缰绳'); go('回铺子等她', toCounter); }
function toCounter() {
  wear = { nicks: [[0.63, 1, 6], [0.44, -1, 4], [0.71, 1, 4]], scratches: 7, loose: 7, wrap: true, rivets: 0 };
  if (!worn) {
    worn = bake(recOf({ wear }), kBig());
    const base = { w: [23, 21, 15], mats: { iron: 3, steel: 3, mithril: 4 }, guard: 'swallow', grip: '#2f7370', temper: 0.8, seed: 31 };
    const list = [recOf({ wear }), { ...base, strikes: spread([[0.12, 0, 0.5], [0.26, 0, 0.5], [0.4, 0, 0.5], [0.54, 0, 0.5], [0.68, 0, 0.5], [0.82, 0, 0.5]]) }, { ...base, w: [22, 20, 14], mats: { iron: 10 }, guard: 'plain', grip: '#7a4438', temper: 0, strikes: spread([[0.3, 0.3, 0.3], [0.7, -0.3, 0.3]]) }];
    others = list.map((r, i) => ({ me: i === 0, b: bake(r, 1) })); const o = strikes.length ? Math.floor(strikes[0].s * 97) % 3 : 1; order = [[1, 0, 2], [2, 1, 0], [0, 2, 1]][o].map((i) => others[i]);
  }
  pick = null; fixes = 0; enter('counter'); tab(2); say('莉雅带来三把剑，哪把是你打的？'); go();
}
function chosen() { enter('repair'); ring(523, 0.16, 1.2); say('是你那把。护手震松了，敲三下铆紧'); go(); }
function rivet() {
  if (fixes >= 3 || now - fixT < 0.18) return; fixes++; fixT = now; if (!calm) shake = 4; ring(620 + fixes * 90, 0.24, 0.6);
  wear = { ...wear, rivets: fixes, loose: [7, 4, 2, 0][fixes] }; worn = bake(recOf({ wear }), worn.k, worn, 0);
  for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283, v = 80 + Math.random() * 220; sparks.push({ x: -13 + (fixes - 1) * 13, y: heroY() + (U.bladeBase + 2) * heroZ(), vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0.3, m: 0.4 }); }
  if (fixes === 3) { say('<b>莉雅</b>缺口留着吧。我缠的那圈布，别拆'); go('再打一把', startForge); }
}
// 主角剑永远给字幕让位
let hz = 0.94; const heroY = () => Math.max(64, 844 - (H - 34) / S), heroZ = () => hz;
function fit() { const top = ($('say').getBoundingClientRect().top - H) / S + 844; hz += (clamp((top - 14 - heroY()) / 624, 0.3, 0.935) - hz) * 0.2; }

/* ---------- 画 ---------- */
function sword(c, x, y, z, o = {}) { g.save(); g.translate(x, y); g.scale(o.sx || 1, o.sy || 1); g.drawImage(c, -U.cx * z, -(o.oy ?? 0) * z, U.W * z, U.H * z); g.restore(); }
function halo(x, y, r, c, a) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
function veil(c, a) { g.save(); g.fillStyle = `rgba(${c},${a})`; g.fillRect(-1200, -60, 2400, 1000); g.restore(); }
function bits(dt) {
  sparks = sparks.filter((p) => (p.l -= dt) > 0); g.lineCap = 'round';
  for (const p of sparks) { const f = Math.exp(-dt * 3.4); p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy *= f; const k = clamp(p.l / p.m); g.strokeStyle = k > 0.5 ? '#fff2c0' : k > 0.25 ? '#ffb547' : '#e8502c'; g.lineWidth = 1 + 2.4 * k; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.stroke(); }
  steam = steam.filter((p) => (p.l -= dt) > 0); for (const p of steam) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += 34 * dt; g.fillStyle = `rgba(214,232,226,${clamp(p.l * 0.34, 0, 0.26)})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
}
const buf = {}; const lit = (key, b, o) => (buf[key] = shade(b, { ...o, out: buf[key] }));

const DRAW = {
  forge() {
    bg('anvil'); const st = stretch(), by = AY + U.bladeBase * AZ;
    if (!swing && !mine) heat = Math.max(0.62, heat - 0.004 / 60);
    const wob = 0.965 + Math.sin(now * 5) * 0.012;
    halo(0, 340, 330, '255,96,40', 0.4 * heat); const sh = BL * AZ * st.y, sw = 25 * st.x; g.fillStyle = 'rgba(26,11,34,.6)'; g.beginPath(); g.moveTo(-sw + 9, by + 7); g.lineTo(-sw + 11, by - sh * 0.6); g.quadraticCurveTo(-sw + 16, by - sh * 0.9, 9, by - sh + 8); g.quadraticCurveTo(sw + 4, by - sh * 0.9, sw + 9, by - sh * 0.6); g.lineTo(sw + 9, by + 7); g.fill();
    pic('tongs', -150, by - 34); g.save(); g.translate(0, by); g.scale(st.x, st.y);
    g.drawImage(lit('hot', hot, { light: LIGHTS.forge, heat: heat * wob }), -U.cx * AZ, -U.bladeBase * AZ, U.W * AZ, U.H * AZ); g.restore();
    halo(0, 340, 210, '255,140,60', 0.12 * heat);
    bits(DT);
    // 锤子：抬起时又大又偏，落下时正好压在落点上
    if (swing || hold) {
      const live = hold && !swing, y = live ? drag.y : by - swing.s * BL * AZ * st.y, x = live ? drag.x : swing.t * 14, d = swing ? now - swing.at : 0;
      if (swing && !swing.done && d >= 0) land();
      const up = live ? 0.55 + clamp((now - hold) / 0.6) * 0.45 : d < 0 ? clamp(-d / 0.09) * 0.8 : d < 0.06 ? 0 : io((d - 0.06) / 0.2) * 1.4;
      if (swing && d > 0.26) swing = null; else { g.save(); g.globalAlpha = up > 1 ? clamp(2.4 - up * 1.4) : 1; g.fillStyle = 'rgba(20,8,28,.3)'; g.translate(x, y); g.save(); g.translate(-14 - up * 26, 22 + up * 44); g.scale(1, 0.9); g.beginPath(); g.ellipse(10, 10, 54, 44, 0.5, 0, 7); g.fill(); g.restore(); g.translate(up * 70, up * -10); g.rotate(up * 0.34); pic('hammer', -70 * (1 + up * 0.3), -74 * (1 + up * 0.3), 1 + Math.round(up * 6) / 20); g.restore(); }
    }
  },
  quench() {
    const t = (now - quenchT) / 1.7, by = AY + U.bladeBase * AZ, f = io(t); bg('anvil'); halo(0, 340, 330, '255,96,40', 0.4 * heat * (1 - f)); veil('24,26,58', 0.62 * f);
    pic('tongs', -150, by - 34); const line = AY + (U.bladeTop - 20 + (BL + 40) * f) * AZ;
    const cut = (a, b, c) => { g.save(); g.beginPath(); g.rect(-300, a, 600, b - a); g.clip(); sword(c, 0, AY, AZ); g.restore(); };
    cut(line, by, lit('hot', hot, { light: LIGHTS.forge, heat: heat * (1 - f * 0.25) })); cut(-50, Math.min(line, by), lit('mine', mine, { light: LIGHTS.dawn, tilt: 0.3 - f * 0.3 }));
    if (t < 1 && Math.random() < 0.42) steam.push({ x: (Math.random() - 0.5) * 60, y: line, vx: (Math.random() - 0.5) * 130, vy: -40 - Math.random() * 90, r: 14 + Math.random() * 22, l: 0.8 + Math.random() * 0.5 });
    if (t > 1.15) made();
  },
  made() {
    const t = now - madeT, by = AY + U.bladeBase * AZ, k = ease(t / 0.45), z = AZ + (hz - AZ) * io(t / 0.8), y = AY + (heroY() - AY) * io(t / 0.8);
    bg('anvil'); veil('24,26,58', 0.62 + 0.14 * io(t)); if (!drag && !calm) tilt += (Math.sin(now * 0.7) * 0.34 - tilt) * 0.03;
    const c = lit('mine', mine, { light: LIGHTS.dawn, tilt: tilt + (1 - k) * 0.8, lift: Math.abs(tilt) * 0.06 }), cutY = U.bladeBase - 12;
    g.save(); g.globalAlpha = 0.4; g.filter = 'none'; g.fillStyle = '#140a20'; g.beginPath(); g.ellipse(16, y + 330 * z, 48, 320, 0.02, 0, 7); g.fill(); g.restore();
    g.drawImage(c, 0, 0, c.width, cutY * mine.k, -U.cx * z, y, U.W * z, cutY * z);
    g.save(); g.globalAlpha = k; g.drawImage(c, 0, cutY * mine.k, c.width, c.height - cutY * mine.k, -U.cx * z, y + cutY * z + (1 - k) * 120, U.W * z, (U.H - cutY) * z); g.restore();
  },
  bridge() {
    const t = now - slashT, br = calm ? 0 : Math.sin(now * 2.1), a = t < 0 ? 1 : t < 0.16 ? 1 - ease(t / 0.16) * 1.25 : -0.25 + 0.25 * io((t - 0.16) / 0.5);
    bg('bridge'); pic('cart', 640, 384); const sc = t > 0 ? ease(t / 0.5) : 0;
    pic('wolf', -330 - sc * 40, 628 - sc * 6, 0.62); pic('wolf', -262 - sc * 62, 646, 0.86);
    pic('horse', 80, 260 + br * 1.2 - (t > 0 && t < 0.5 ? Math.sin(t * 6.28) * 9 : 0));
    const X = 22, Y = 696; g.fillStyle = 'rgba(24,46,70,.35)'; g.beginPath(); g.ellipse(X - 20, Y - 2, 120, 9, 0, 0, 7); g.fill();
    g.save(); g.translate(X, Y); g.scale(1, 1 + br * 0.004); pic('lea-bridge', -130, -360); g.translate(-14, -248); g.rotate(-a * 1.05); g.translate(14, 248);
    g.save(); g.translate(-84, -262); g.rotate(-0.42); const z = 0.4; g.drawImage(small, -U.cx * z, -555 * z, U.W * z, U.H * z);
    const gl = t > 0.1 ? (t - 0.1) % 3.4 : 9; if (gl < 0.5) { const q = gl / 0.5, y = (-60 - q * 480) * z, r = 26 * Math.sin(q * 3.14); g.fillStyle = '#fffbe6'; g.beginPath(); for (let i = 0; i < 8; i++) { const an = i * 0.785 + 0.42, R = i % 2 ? r * 0.16 : r; g.lineTo(Math.cos(an) * R, y + Math.sin(an) * R); } g.fill(); }
    g.restore(); pic('lea-arm', -130, -360); g.restore();
    if (t > 0.02 && t < 0.3 && !calm) { g.save(); g.translate(X - 14, Y - 248); g.globalAlpha = 1 - t / 0.3; g.strokeStyle = '#fffbe6'; g.lineWidth = 16 * (1 - t / 0.3); g.beginPath(); g.arc(0, 0, 215, 2.55, 2.55 + ease(t / 0.16) * 1.45); g.stroke(); g.restore(); }
  },
  counter() { room(); let i = 0; for (const o of order) { const x = -112 + i * 112, hid = pick && pick.o === o, bad = wrong && wrong.o === o ? Math.sin(clamp((now - wrong.t) / 0.4) * 18.8) * 6 * (1 - clamp((now - wrong.t) / 0.4)) : 0, dn = ease((now - t0 - 0.25 - i * 0.14) / 0.35); if (!hid && dn > 0) { g.save(); g.globalAlpha = dn; onCloth(o, x + bad, i, 1 - dn); g.restore(); } i++; } },
  repair() {
    room(); const t = io((now - t0) / 0.55), i = order.findIndex((o) => o.me); let j = 0; for (const o of order) { if (!o.me) onCloth(o, -112 + j * 112, j, 0); j++; } veil('26,12,36', 0.74 * t);
    const z = 0.365 + (heroZ() - 0.365) * t, x = (-112 + i * 112) * (1 - t), y = 526 + (heroY() - 526) * t; if (!drag && !calm) tilt += (Math.sin(now * 0.7) * 0.3 - tilt) * 0.03;
    if (fixes < 3 && t >= 1) { const p = calm ? 0.5 : (now * 0.9) % 1; g.strokeStyle = `rgba(255,214,140,${1 - p})`; g.lineWidth = 3; g.beginPath(); g.arc(0, heroY() + U.bladeBase * z, 34 + p * 26, 0, 7); g.stroke(); }
    sword(lit('worn', worn, { light: LIGHTS.noon, tilt }), x, y, z);
  },
};
function room() {
  const br = calm ? 0 : Math.sin(now * 1.5) * 1.6; bg('counter'); g.save(); g.translate(-52, 232);
  g.strokeStyle = '#4c2437'; g.lineWidth = 7; g.beginPath(); g.moveTo(186, 176); g.quadraticCurveTo(240, 130, 330, 104); g.stroke(); pic('lea-bust', -200, -150 + br);
  const bl = now % 4.2; if (bl < 0.13 && !calm) { g.fillStyle = '#efbe97'; g.beginPath(); g.ellipse(-23, 16 + br, 16, 12, 0, 0, 7); g.ellipse(27, 16 + br, 16, 12, 0, 0, 7); g.fill(); g.strokeStyle = '#3a1f2c'; g.lineWidth = 3.4; g.beginPath(); g.arc(-23, 14 + br, 14, 0.4, 2.74); g.moveTo(41, 18 + br); g.arc(27, 14 + br, 14, 0.4, 2.74); g.stroke(); }
  pic('lea-hands', -226, 56 + br * 0.5); g.restore(); bg('counter-top');
}
function onCloth(o, x, i, off) { const r = [-0.05, 0.015, 0.06][i], z = 0.365; const c = o.pic ||= shade(o.b, { light: LIGHTS.noon }); g.save(); g.translate(x, 526 - off * 40); g.rotate(r); g.fillStyle = 'rgba(12,16,34,.42)'; g.beginPath(); g.ellipse(9, U.H * z / 2 + 6, 15, U.H * z / 2 - 4, 0, 0, 7); g.fill(); g.drawImage(c, -U.cx * z, 0, U.W * z, U.H * z); g.restore(); }

let last = 0, DT = 0;
function frame(ms) {
  const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms; now += dt; shake *= Math.exp(-dt * 14);
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2c1530'; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(S * dpr, 0, 0, S * dpr, (W / 2 + Math.sin(now * 90) * shake * 0.5) * dpr, (H - 844 * S + Math.cos(now * 70) * shake) * dpr);
  DT = dt; fit(); DRAW[scene](); if (scene !== 'forge') bits(dt); requestAnimationFrame(frame);
}
/* ---------- 手 ---------- */
const at = (e) => ({ x: (e.clientX - W / 2) / S, y: (e.clientY - (H - 844 * S)) / S });
cv.addEventListener('pointerdown', (e) => {
  const p = at(e); drag = { ...p, id: e.pointerId, tilt, x0: p.x }; try { cv.setPointerCapture(e.pointerId); } catch {}
  if (scene === 'forge' && hits < HITS && !swing) hold = now;
  else if (scene === 'bridge') { slashT = now + 0.05; ring(880, 0.1, 0.9); }
  else if (scene === 'counter' && now - t0 > 0.7) { const i = clamp(Math.round((p.x + 112) / 112), 0, 2), o = order[i]; if (p.y > 520) { if (o.me) chosen(); else { wrong = { o, t: now }; ring(180, 0.16, 0.25); say(o.b.rec.guard === 'plain' ? '这把连护手都不一样' : '护手像，锤痕太整齐了。那不是你的手'); } } }
  else if (scene === 'repair' && now - t0 > 0.6 && Math.abs(p.y - (heroY() + U.bladeBase * heroZ())) < 62 && Math.abs(p.x) < 90 * hz + 20) rivet();
});
cv.addEventListener('pointermove', (e) => { if (!drag || drag.id !== e.pointerId) return; const p = at(e); drag.x = p.x; drag.y = p.y; if (scene === 'made' || scene === 'repair') tilt = clamp(drag.tilt + (p.x - drag.x0) * 0.011, -1.6, 1.6); });
const up = (e) => { if (!drag || drag.id !== e.pointerId) return; if (scene === 'forge' && hold) { const p = clamp(0.38 + (now - hold) / 0.75); if (e.type === 'pointerup') strike(drag.x, drag.y, p); hold = 0; } drag = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
$('t0').onclick = startForge; $('t1').onclick = toBridge; $('t2').onclick = toCounter;
$('snd').onclick = () => { loud = !loud; $('snd').textContent = loud ? '有声' : '静音'; $('snd').setAttribute('aria-pressed', loud); };
addEventListener('resize', size); size();
load.then(() => { startForge(); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 400); requestAnimationFrame(frame); }).catch((e) => { $('load').textContent = '素材没有加载出来：' + e.message; });
