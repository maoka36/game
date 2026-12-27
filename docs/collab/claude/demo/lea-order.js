// 莉雅接单演出。通过 Gemini 预留的 orderAccept 接口接入，不改游戏源码。
//   registerLeaOrder(window.__CLAUDE_ART_HOOKS__, { scene, cutout, order })
// scene = 去掉人物的背景，cutout = 透明底人物，两张同尺寸；order = 游戏里的 ORDER_SLIPS.whiteFeather。
// 接口目前只传 title 和 subtitle，所以按 order.title 判断是不是莉雅的单子。
import css from './lea-order.css?inline';

const HOLD = 7000;
let live = null;

export function registerLeaOrder(hooks, art) {
  if (!document.getElementById('lea-order-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'lea-order-css', textContent: css }));
  for (const src of [art.scene, art.cutout]) new Image().src = src;
  hooks.registerPresentationHook('orderAccept', (payload, opt) => {
    live?.dismiss();
    if (opt.skipAnim) return null;
    return payload.title === art.order.title ? play(art, opt) : note(payload);
  });
}

function mount(el, ms, out) {
  document.body.append(el);
  let done = false;
  const dismiss = () => { if (done) return; done = true; clearTimeout(t); el.classList.add('out'); setTimeout(() => el.remove(), out); if (live?.el === el) live = null; };
  const t = setTimeout(dismiss, ms);
  return (live = { el, dismiss });
}

// 其他委托：保留一条不挡操作的小提示
function note({ title = '', subtitle = '' }) {
  const el = document.createElement('div');
  el.className = 'lo-note'; el.setAttribute('role', 'status');
  el.append(Object.assign(document.createElement('strong'), { textContent: title }), Object.assign(document.createElement('small'), { textContent: subtitle }));
  return mount(el, 3400, 200);
}

function play({ scene, cutout, order }, { reduceFlash }) {
  const el = document.createElement('div');
  el.className = `lo${reduceFlash || matchMedia('(prefers-reduced-motion: reduce)').matches ? ' calm' : ''}`;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `${order.customer}的委托`);
  el.innerHTML = `
    <div class="lo-stage"><div class="lo-pic">
      <img class="lo-bg" src="${scene}" alt=""><img class="lo-fg" src="${cutout}" alt="${order.customer}站在西桥边，手里握着剑">
      <i class="lo-glint"></i></div></div>
    <canvas class="lo-petals" aria-hidden="true"></canvas>
    <div class="lo-eyes" aria-hidden="true"><img src="${scene}" alt=""><img src="${cutout}" alt=""></div>
    <div class="lo-name" aria-label="莉雅·白羽">${[...order.customer].map((c) => `<b>${c}</b>`).join('')}<span>白</span><span>羽</span></div>
    <div class="lo-slip">
      <h3>${order.purpose}</h3>
      <p>单手剑　重量 ≤ ${order.maxWeight}　精钢 ≥ ${order.minSteel}</p>
      <p>货款 ${order.baseGold} 金，皮缠柄再加 ${order.tipGold} 金</p>
      <em>${order.signature}</em><i class="lo-seal"><svg viewBox="0 0 40 40"><path d="M9 31C10 18 18 9 32 7c-1 13-9 20-19 21M9 31l12-12M17 22l1-7M21 18l7-1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></i>
    </div>
    <button type="button" class="lo-go">带着单子去铁砧</button>`;
  const h = mount(el, HOLD, 320);
  el.addEventListener('click', h.dismiss);
  petals(el.querySelector('canvas'), el);
  return h;
}

function petals(cv, el) {
  if (el.classList.contains('calm')) return;
  const c = cv.getContext('2d'), k = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  cv.width = W * k; cv.height = H * k; c.scale(k, k);
  const P = Array.from({ length: 16 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, z: i % 5 ? .5 + Math.random() * .5 : 1.7, r: Math.random() * 6, v: Math.random() * 2 + 1 }));
  let last = performance.now();
  requestAnimationFrame(function f(now) {
    if (!el.isConnected) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; c.clearRect(0, 0, W, H);
    for (const p of P) {
      p.x -= (50 + 34 * p.v) * p.z * dt; p.y += (22 + 16 * p.v) * p.z * dt; p.r += p.v * dt;
      if (p.x < -30 || p.y > H + 30) { p.x = W + 30 * Math.random(); p.y = Math.random() * H * .8 - 40; }
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(p.z, p.z * (.35 + .65 * Math.abs(Math.sin(p.r * 1.7)))); c.globalAlpha = p.z > 1 ? .5 : .95;
      c.fillStyle = '#ffd9c4'; c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(0, -8, 9, 0); c.quadraticCurveTo(0, 7, -9, 0); c.fill();
      c.fillStyle = '#f59a78'; c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(0, 0, 9, 0); c.quadraticCurveTo(0, 7, -9, 0); c.fill(); c.restore();
    }
    requestAnimationFrame(f);
  });
}
