// 这几场戏共用的零件：素材、说话、暂停，和「一个演员换上本目录的画」的小适配。不改 show.js，也不改动作库。
import { createFigures } from '../../a09/kit/figure.js';
import { clamp } from '../show.js';
import { LINES } from './lines.js';
import castMeta from './art/cast.json';
import castURL from './art/cast.png?inline';
import closeMeta from './art/close.json';
import closeURL from './art/close.png?inline';
import bustMeta from './art/bust.json';
import bustURL from './art/bust.png?inline';

const load = src => Object.assign(new Image(), { src });
const img = { cast: load(castURL), close: load(closeURL), bust: load(bustURL) };
export const ready = () => Promise.all(Object.values(img).map(i => i.decode()));
export const fig = createFigures({ meta: castMeta, sheets: () => img.cast });
const blit = (sheet, meta) => (g, name, x, y, flip = false) => {
  const m = meta[name]; if (!m) return false; x = Math.round(x); y = Math.round(y);
  if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); x = 0; }
  g.drawImage(sheet, m.x, m.y, m.w, m.h, x - m.ax, y - m.ay, m.w, m.h); if (flip) g.restore(); return true;
};
export const piece = blit(img.close, closeMeta), small = blit(img.cast, castMeta), big = blit(img.bust, bustMeta);
export const bust = (g, name, x, y) => big(g, bustMeta[name] ? name : name.split('_')[0] + '_calm', x, y);      // 缺的表情先用平时的脸
export const sizeOf = name => closeMeta[name] || castMeta[name] || bustMeta[name];

// 头像框：优先用本目录画的大脸，缩成框里的大小；没有就用原来的小人头像
export const face = name => (g, size) => {
  const m = bustMeta['head_' + name] || bustMeta['head_' + name.split('_')[0] + '_calm']; g.imageSmoothingEnabled = false; g.fillStyle = '#4a3a4c'; g.fillRect(0, 0, size, size); g.fillStyle = '#5a4759'; g.fillRect(0, 0, size, Math.round(size * 0.45)); if (m) g.drawImage(img.bust, m.x, m.y, m.w, m.h, 0, 0, size, size);
};

// 演员换上本目录画的姿势：a.mine 是帧名，走起路来自动回到原来的走路帧。呼吸、点头、眨眼照旧。
export function wear(show, a, calm) {
  if (a.worn) return a; a.worn = true; const base = a.draw;
  a.draw = (g, x, y, t) => {
    if (!a.mine || a.gait.pose.walking) { base(g, x, y, t); return; }
    const f = a.fx || {}; a.under?.(g, x, y, t);
    fig.draw(g, a.mine, x + (f.dx || 0), y + a.dy + (f.dy || 0), { flip: !!a.mineFlip, face: null, head: f.head || null, chest: f.chest || 0, t, seed: a.seed, calm });
    a.over?.(g, x, y, t);
  };
  return a;
}

// 说一句。没配音时按字数停；有配音时等声音说完。点一下：先把字补全，再点到下一句，声音跟着停。
//   deps.voice(line) 返回 { done:Promise, stop(), pause?(), resume?() }，没有就不返回
export function createSay(deps) {
  let live = null;
  const say = (s, id, { who, text } = {}) => {
    const L = text ? { ...LINES[id], text } : LINES[id], v = deps.voice?.({ id, ...L }) || null; let k = 0, over = !v; live = v; v?.done?.then(() => { over = true; });
    s.tapped(); s.st.say(L.text, who || deps.speaker(L.who, L.face), { next: true });
    const need = L.stay + L.text.length * 0.085 + (deps.calm ? 0.6 : 0);
    const p = s.until(dt => {
      const tap = s.tapped() && L.cut !== false;
      if (s.st.typing) { if (tap) s.st.finishLine(); return false; }
      if (tap) { v?.stop?.(); return true; } return (k += dt) > need && over;
    });
    p.catch(() => v?.stop?.()); const q = p.then(() => { if (live === v) live = null; }); q.catch(() => {}); return q;
  };
  return { say, pause: () => live?.pause?.(), resume: () => live?.resume?.() };
}

// 暂停：整个引擎停一帧都不走，画面留在原地。恢复后从同一处接着演。
export function createPause(show, talk) {
  let on = false;
  return {
    get on() { return on; },
    set(v) { const e = show.engine; if (!e || v === on) return; on = v; if (v) { e.step = () => {}; talk.pause(); } else { delete e.step; talk.resume(); } },
  };
}

// 一段戏的外壳：跳过、出错、演完都走同一个 settle；完了告诉外面停在哪儿
function covered(st) {
  if (!st.wide || !st.free) return 0; const box = st.el.getBoundingClientRect(), bar = st.el.querySelector('.fb-paper')?.getBoundingClientRect(); if (!bar?.height || !box.height) return 0;
  return Math.max(0, Math.round(Math.max(6, (st.free.y1 - 230) / 2) + 230 - (bar.top - box.top) * st.H / box.height));
}
export async function scene(show, pause, label, body, settle, after) {
  if (show.scene) return { ok: false, reason: 'busy' };
  // 近景开合的那一小段没人等着，这时跳过会冒出一条没人接的“跳过”，先垫一层接住
  const safe = async s => { for (const n of ['run', 'until', 'wait']) { const f = s[n]; if (f) s[n] = (...a) => { const q = f(...a); q?.catch?.(() => {}); return q; }; }
    // 横屏对话框会盖住近景下沿，盖住多少跟手机有关：按实际量，近景只抬到刚好露出来，最多抬 rise 那么多
    const insert = s.insert; s.insert = (paint, f) => insert(paint, p => { let cap = 0; Object.defineProperty(p, 'rise', { get: () => Math.min(cap, covered(s.st)), set: v => { cap = v; }, configurable: true }); return f(p); });
    await body(s); };
  const skipped = await show.play(label, safe, s => { pause.set(false); settle(s); });
  after?.();      // show.play 收场时会清掉掌柜身上的附加画面，要留的在这里再挂上
  const m = show.me; return { ok: true, skipped: !!skipped, area: m.area, x: Math.round(m.x), y: Math.round(m.y) };
}

// 近脸说话：字还在往外出时嘴一张一合，出完就停在 p.face
export const lips = (show, p, open) => (p.talk && show.scene?.st.typing && Math.floor(show.time * 6.5) % 2 ? open : p.face);
export const shake = (t, amp, rate, fade) => Math.sin(t * rate) * amp * Math.exp(-t * fade);
export const between = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
export function dither(g, x, y, w, h, colour, k) { g.fillStyle = colour; const n = Math.round(clamp(k, 0, 1) * 4); for (let j = 0; j < h; j += 2) for (let i = ((j / 2) % 2) * 2; i < w; i += 4) if (((i / 2 + j) % 4) < n) g.fillRect(x + i, y + j, 2, 2); }

// 近脸和对照用的虚化背景：远处的灯和炉火，一次画好存着
const drops = {}, LOOK = {
  lamp: { ramp: ['#1b1a2a', '#26253a', '#33314a', '#45405a', '#5c5168'], lights: [[52, 40, 46, '#ffd88a'], [300, 66, 34, '#ffcf7a'], [262, 24, 20, '#9fe0c4'], [22, 150, 26, '#f0a85a']] },
  forge: { ramp: ['#241522', '#34202c', '#4a2c34', '#63393a', '#7d4a40'], lights: [[34, 176, 74, '#ff9a42'], [70, 206, 40, '#ffd27a'], [304, 44, 30, '#c98a5a']] },
  street: { ramp: ['#4d6f8f', '#6b8fab', '#8fb0c2', '#b4ccd0', '#d8e2d6'], lights: [[60, 40, 60, '#fff4d0'], [296, 60, 44, '#f3e6c4']] },
};
export function backdrop(g, kind) {
  let c = drops[kind]; if (!c) {
    c = drops[kind] = document.createElement('canvas'); c.width = 340; c.height = 230; const q = c.getContext('2d'), L = LOOK[kind], B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < 230; y += 2) for (let x = 0; x < 340; x += 2) { const v = (y / 230) * 3.4 + 0.4 - Math.abs(x - 170) / 340, d = (B[(x / 2 % 4) + (y / 2 % 4) * 4] + 0.5) / 16; q.fillStyle = L.ramp[clamp(Math.floor(v + (d - 0.5) * 0.7), 0, 4)]; q.fillRect(x, y, 2, 2); }
    for (const [x, y, r, col] of L.lights) for (const [k, a] of [[1, 0.16], [0.72, 0.2], [0.42, 0.34]]) { q.globalAlpha = a; q.fillStyle = col; const R = Math.round(r * k); for (let j = -R; j <= R; j += 2) { const w = Math.round(Math.sqrt(R * R - j * j) / 2) * 2; q.fillRect(x - w, y + j, w * 2, 2); } }
    q.globalAlpha = 1;
  }
  g.drawImage(c, 0, 0);
}
