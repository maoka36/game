import { mountMixer } from '../../docs/collab/gemini/audio/mixer.js';
import { arrival } from './arrival.js';
// Everything of the trial page that is HTML: title page, chapter card, side tag, note page, last page.
import titleURL from './art/title.png?inline';
import { close, img } from './show.js';
import { snd } from '../forge/sound.js';
const app = () => document.getElementById('world-app'), root = () => document.getElementById('viewport-wrap');
const make = (cls, html, tag = 'section') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
const plain = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const lines = t => t.map(x => `<p class="px-big">${plain(x)}</p>`).join('');
// Pixel art at a whole number of device pixels, as wide as asked but never wider.
export function sharp(el, w, h, share, box) { const d = window.devicePixelRatio || 1, k = Math.max(1, Math.floor(box * share * d / w)); el.style.width = w * k / d + 'px'; el.style.height = h * k / d + 'px'; }

export function titlePage({ quiet, onStart, onPart, opening = false }) {
  const el = make('nb-page', `<div class="nb-pic"><canvas width="340" height="230" aria-label="登记处，诺拉把系着七字木牌的钥匙放在柜台上"></canvas></div>
    <div class="nb-tale">${lines(['三天前误入王都。', '今天，登记处的诺拉把七号铺钥匙交给了我。', opening ? '天一黑，雨里来了第一位客人。' : '刚替布兰打完第一把剑。'])}</div>
    <button type="button" class="btn btn-gold px-big nb-go">开始</button>
    <label class="nb-check"><input type="checkbox" ${quiet ? 'checked' : ''}><i></i><span>初看模式：不显示文字导航</span></label>
    <div class="nb-parts"></div><small>独立试看，不读取、不改动正式存档</small>`);
  if (opening) {
    el.classList.add('nb-arrival');
    el.querySelector('.nb-tale').innerHTML = '<h1 class="px-big">炉印与远征　·　七号铺</h1>' + lines([
      '三天前，我拉开修理铺的卷帘门。门外那条老巷子，竟变成了陌生的王城。',
      '今天，登记处的诺拉看到我箱里的铁钳，递来一把钥匙。', '「铁匠街七号缺个铁匠。楼上能住人，学徒芬恩在等你。」',
      '入夜，炉火刚旺，雨里就有人敲门。',
    ]);
    el.querySelector('.nb-go').textContent = '给第一位客人开门';
    el.querySelector('.nb-check').remove();
    const foot = el.querySelector('small');
    foot.textContent = '试玩进度单独保存　';
    const sound = make('nb-mix-link', '声音设置', 'button');
    sound.type = 'button';
    foot.append(sound);
    sound.onclick = () => {
      const panel = make('nb-mix', '<div class="parchment"><h2>声音设置</h2><div id="sound-mixer"></div><button class="btn btn-gold">确定</button></div>', 'dialog');
      panel.setAttribute('aria-label','声音设置');
      panel.querySelector('button').onclick = () => panel.close();
      el.append(panel);
      mountMixer(panel.querySelector('#sound-mixer'));
      panel.onclose = () => {panel.remove(); sound.focus({preventScroll:true});};
      panel.showModal();
    };
  }
  close(el.querySelector('canvas').getContext('2d'), 'cover', 0, 0); app().append(el);
  // The picture reaches both edges in portrait: a whole number of device pixels, cropped at the sides.
  const fit = () => { const w = el.clientWidth, h = el.clientHeight, wide = w > h * 1.1; el.classList.toggle('wide', wide); const d = window.devicePixelRatio || 1, k = Math.max(1, wide ? Math.min(Math.floor(w * 0.52 * d / 340), Math.floor((h - 16) * d / 230)) : Math.min(Math.ceil(w * d / 340), Math.max(1, Math.floor(h * 0.46 * d / 230)))), c = el.querySelector('canvas'); c.style.width = 340 * k / d + 'px'; c.style.height = 230 * k / d + 'px'; };
  fit(); const watch = new ResizeObserver(fit); watch.observe(el);
  const parts = el.querySelector('.nb-parts'); for (const [key, text] of onPart?.list || []) { const b = make('', text, 'button'); b.type = 'button'; b.dataset.part = key; b.onclick = () => go(q => onPart.run(key, q)); parts.append(b); }
  const stop = opening && arrival(el.querySelector('canvas'));
  const go = f => { if (stop) stop(); snd.wake(); const q = el.querySelector('input')?.checked ?? false; watch.disconnect(); el.remove(); f(q); };
  el.querySelector('.nb-go').onclick = () => go(onStart); el.querySelector('.nb-go').focus({ preventScroll: true });
}

// The chapter card. Waits for a finger that came down after the card did, then shrinks to the tag's place.
export function chapterCard({ calm, st, again = false }) {
  return new Promise(done => {
    const el = make('nb-card' + (calm ? ' calm' : ''), `<button type="button" class="nb-fold" aria-label="收起章卡">收起</button><div class="nb-mid"><b class="px-big">第一章</b><img src="${titleURL}" alt="下一把剑"><span class="px-big">申请入会</span></div><i class="nb-tap px-big">点一下继续</i>`);
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '第一章，下一把剑，申请入会'); el.tabIndex = -1; (st?.el || app()).append(el);
    const fit = () => { const w = el.clientWidth, h = el.clientHeight, im = el.querySelector('img'); if (w > h * 1.1) sharp(im, 166, 66, 1, Math.min(w * 0.6, h * 0.36 * 166 / 66)); else { sharp(im, 166, 66, 0.86, w); if (im.offsetWidth < w * 0.76) { im.style.width = Math.round(w * 0.8) + 'px'; im.style.height = Math.round(w * 0.8 * 66 / 166) + 'px'; } } };
    fit(); const watch = new ResizeObserver(fit); watch.observe(el); el.focus({ preventScroll: true });
    if (!again) setTimeout(() => { snd.ding(); }, calm ? 0 : 230);
    let armed = false, over = false, down = null; const t0 = performance.now(); setTimeout(() => { armed = true; el.classList.add('ready'); }, calm ? 260 : 620);
    const leave = () => {
      if (over) return; over = true; watch.disconnect(); window.removeEventListener('keydown', key, true); const mid = el.querySelector('.nb-mid'), tag = document.getElementById('nb-tag')?.getBoundingClientRect(), box = mid.getBoundingClientRect(), host = root().getBoundingClientRect();
      const to = tag?.width ? [tag.left + tag.width / 2, tag.top + tag.height / 2] : [host.left + 70, host.top + 78];
      if (!calm) mid.style.transform = `translate(${Math.round(to[0] - box.left - box.width / 2)}px,${Math.round(to[1] - box.top - box.height / 2)}px) scale(.16)`; el.classList.add('out'); setTimeout(() => { el.remove(); }, calm ? 160 : 360); done(performance.now() - t0);
    };
    // Both ends of the touch must belong to the card.
    el.addEventListener('pointerdown', e => { e.stopPropagation(); if (armed) down = e.pointerId; }); el.addEventListener('pointerup', e => { e.stopPropagation(); if (armed && down === e.pointerId) leave(); down = null; });
    el.addEventListener('click', e => { if (e.detail === 0 && armed) leave(); });
    const key = e => { if (!['Enter', ' ', 'Escape', 'e', 'E'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); if (armed && !e.repeat) leave(); }; window.addEventListener('keydown', key, true);
  });
}

// One small slip at the edge. It never covers the stick's side of the screen and can be folded away.
export function createTag({ onOpen }) {
  let text = '', step = '', hidden = false, el = null;
  const draw = () => { el?.remove(); el = null; if (!text) return; el = make(hidden ? 'folded' : '', `<button type="button" class="nb-open"><span>${plain(text)}</span><small>${plain(step)}</small></button><button type="button" class="nb-x" aria-label="${hidden ? '展开目标' : '收起目标'}">${hidden ? '签' : '收'}</button>`, 'aside'); el.id = 'nb-tag'; root().append(el); el.querySelector('.nb-open').onclick = () => onOpen(); el.querySelector('.nb-x').onclick = () => { hidden = !hidden; snd.snug(); draw(); }; for (const b of el.querySelectorAll('button')) b.addEventListener('pointerdown', e => e.stopPropagation()); };
  return {
    set(t) {
      if (t === text) return;
      text = t; step = ''; hidden = false; draw(); el?.classList.add('new');
    },
    step(t) {
      if (step === t) return;
      step = t;
      if (el) el.querySelector('small').textContent = t;
    },
    get expanded() { return !!text && !hidden; },
    get text() { return text; }
  };
}

export function notePage({ goal, guide, story, onCard, onClose }) {
  const tip = guide ? `<strong>${plain(guide.step)}</strong><span>${plain(guide.reason)}</span><span>${plain(guide.route)}</span>` : '';
  const el = make('nb-note', `<div class="nb-paper nb-journal"><h2 class="px-big">手记</h2><h3 class="px-big">第一章 · 下一把剑</h3>
    <p class="nb-goal">${plain(goal || '先送布兰出门')}${tip}</p>
    <div class="nb-history">${story.map(s => `<p>${plain(s)}</p>`).join('')}</div>
    <div class="nb-row"><button type="button" class="btn btn-wood" data-do="card">重看章卡</button><button type="button" class="btn btn-gold" data-do="close">合上</button></div></div>`);
  app().append(el); el.addEventListener('pointerdown', e => e.stopPropagation()); el.querySelector('[data-do=card]').onclick = () => { el.remove(); onCard(); }; el.querySelector('[data-do=close]').onclick = () => { el.remove(); onClose(); }; el.querySelector('[data-do=close]').focus({ preventScroll: true });
}
export function lastPage({ title, text, ticket, onAgain, onStay, proceed = false, again = '从头再看', stay = '留在这里走走' }) {
  const el = make('nb-note nb-last', `<div class="nb-paper">${ticket ? `<div class="nb-ticket" aria-label="委托记录">${ticket.map(t => `<b class="px-big">${plain(t)}</b>`).join('')}</div>` : ''}<h2 class="px-big">${plain(title)}</h2>${lines(text)}<div class="nb-row"><button type="button" class="btn btn-${proceed ? 'wood' : 'gold'}" data-do="again">${again}</button><button type="button" class="btn btn-${proceed ? 'gold' : 'wood'}" data-do="stay">${stay}</button></div></div>`);
  app().append(el); el.addEventListener('pointerdown', e => e.stopPropagation()); el.style.pointerEvents = 'none'; const row = el.querySelector('.nb-row'); row.style.visibility = 'hidden'; setTimeout(() => { el.style.pointerEvents = ''; row.style.visibility = ''; }, 900); // a last quick tap from the scene must not restart it
  el.querySelector('[data-do=again]').onclick = () => { el.remove(); onAgain(); }; el.querySelector('[data-do=stay]').onclick = () => { el.remove(); onStay(); };
}
export const icon = img;
