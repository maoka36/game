// 像素版接单演出：莉雅把羽锋的单子交给你。仍走 Gemini 预留的 orderAccept 接口。
//   registerPixelCard(hooks, { bg, fg, order })   bg / fg 是同尺寸的低分辨率像素图（背景 / 透明底人物）
import { GRIP_LABELS } from '../../docs/collab/gemini/world/src/forge-data.js';
const HOLD = 9000; let live = null;
const load = (src) => Object.assign(new Image(), { src });

export function registerPixelCard(hooks, { bg, fg, order }) {
  const B = load(bg), F = load(fg);
  hooks.registerPresentationHook('orderAccept', (p, opt) => { live?.dismiss(); if (opt.skipAnim) return null; return p.title === order.title && B.complete && F.complete ? play(B, F, order, opt) : note(p); });
}
function mount(el, ms) {
  document.getElementById('world-app').append(el); let done = false;
  const dismiss = () => { if (done) return; done = true; clearTimeout(t); el.classList.add('out'); setTimeout(() => el.remove(), 260); if (live?.el === el) live = null; };
  const t = setTimeout(dismiss, ms); return (live = { el, dismiss });
}
function note({ title = '', subtitle = '' }) { const el = document.createElement('div'); el.className = 'pc-note'; el.setAttribute('role', 'status'); el.append(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('small'), { textContent: subtitle })); return mount(el, 3400); }

function play(B, F, order, { reduceFlash }) {
  const calm = reduceFlash || matchMedia('(prefers-reduced-motion: reduce)').matches, el = document.createElement('div');
  el.className = `pc${calm ? ' calm' : ''}`; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `${order.customer}的委托`);
  el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="pc-box"><b class="pc-name">${order.customer}·白羽</b><h3 class="px-big">${order.purpose.replace(/\s*·\s*/g, '·')}</h3>
    <p>${GRIP_LABELS[order.grip] || '长剑'}　重量 ≤ ${order.maxWeight}　精钢 ≥ ${order.minSteel}</p><p>货款 ${order.baseGold} 金，皮缠柄再加 ${order.tipGold} 金</p><i class="pc-seal"></i><button type="button" class="btn btn-gold">带着单子去铁砧</button></div>`;
  const h = mount(el, HOLD), cv = el.querySelector('canvas'), c = cv.getContext('2d'), low = document.createElement('canvas'), g = low.getContext('2d'); el.addEventListener('click', h.dismiss);
  const P = Array.from({ length: 22 }, (_, i) => ({ u: (i * 0.618) % 1, v: (i * 0.377) % 1, s: 0.6 + ((i * 0.73) % 1), r: i }));
  const t0 = performance.now();
  requestAnimationFrame(function f(now) {
    if (!el.isConnected) return; const t = calm ? 9 : (now - t0) / 1000, d = devicePixelRatio || 1, W = Math.round(el.clientWidth * d), H = Math.round(el.clientHeight * d);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const k = Math.max(1, Math.ceil(W / B.width), Math.ceil(H / (B.height + 36))), w = Math.ceil(W / k), hh = Math.ceil(H / k); if (low.width !== w || low.height !== hh) { low.width = w; low.height = hh; }
    const e = 1 - Math.pow(1 - Math.min(1, t / 0.9), 3), x = Math.round((w - B.width) / 2 + w * 0.02), y = B.height < hh ? hh - B.height : hh < 300 ? -26 : 0, fx = hh < 300 ? Math.round(-w * 0.17) : 0;
    if (y > 0) g.drawImage(B, 0, 0, B.width, 1, x, 0, B.width, y); g.drawImage(B, x, y);
    const bob = calm ? 0 : Math.round(Math.sin(t * 1.8) * 0.9); g.drawImage(F, x + fx + Math.round((1 - e) * w * 0.5), y + bob);
    if (!calm) for (const p of P) { const s = 26 * p.s, px = w - ((p.u * w + t * s) % (w + 10)), py = (p.v * hh + t * s * 0.55) % hh, a = Math.sin(t * 4 + p.r) > 0; g.fillStyle = '#ffd3b4'; g.fillRect(px | 0, py | 0, a ? 4 : 2, a ? 2 : 3); g.fillStyle = '#f08a5c'; g.fillRect((px | 0) + 1, (py | 0) + (a ? 1 : 2), a ? 3 : 1, 1); }
    // 开场：像素方块从左上到右下散开
    if (t < 0.7) { const n = 16; g.fillStyle = '#2a1620'; for (let j = 0; j * n < hh; j++) for (let i = 0; i * n < w; i++) { const q = t * 3.4 - (i + j) * n / (w + hh) * 1.3, z = Math.round(n * (1 - Math.max(0, Math.min(1, q)))); if (z > 0) g.fillRect(i * n + ((n - z) >> 1), j * n + ((n - z) >> 1), z, z); } }
    c.imageSmoothingEnabled = false; c.drawImage(low, 0, 0, w * k, hh * k); if (!calm || now - t0 < 400) requestAnimationFrame(f);
  });
  return h;
}
