import { mutateWorld } from '../../../../docs/collab/gemini/world/src/state.js';
import { peopleReady } from '../../../forge/people.js';
import { FOLK } from '../../../market/play/scene.js';
import { patrolPoint } from '../../../space.js';
import { artReady } from '../../show.js';
import { createTag, lastPage, sharp } from '../../ui.js';
import { createSecondScenes } from '../index.js';
import { ticket } from '../ticket.js';

const LAMP = 'lamp-backroom', ORDER = { orderId: 'order-small-guild-01' };      // 只用已有的订单号，别的事实到验剑时才由外面给
export function createPreview(show, { calm, query }) {
  const W = { phase: 'title', walked: 0, jumps: 0, steps: [], ready: false, lastOrder: null }; let core, scenery, tag, scenes;
  const A = {}, S = () => core.getWorldState(), app = () => document.getElementById('world-app');
  const people = () => ({ name: S().smith.name });
  function seed() {
    const girl = query.get('who') === 'ella';
    mutateWorld(st => {
      Object.assign(st.smith, { licensed: true, gender: girl ? 1 : 0, name: query.get('name') || (girl ? '艾拉' : '莱恩') }); Object.assign(st.bran, { repaired: true, state: 'away', following: false }); Object.assign(st.bran.commission, { state: 'delivered', epilogue: true });
      Object.assign(st.lea, { state: 'later', followingPlayer: false }); Object.assign(st.location, { area: 'shop', x: 214, y: 494 }); st.settings.reduceFlash = calm;
    }, false);
  }
  function join(c, sc, more) {
    core = c; scenery = sc;
    A.nora = show.actor('nora', { who: 'nora', label: '诺拉', r: 19, on: false }); A.maeve = show.actor('maeve', { who: 'maeve', label: '梅芙', r: 19, on: false }); A.finn = show.actor('finn', { who: 'finn', pack: 'people', label: '芬恩', r: 17, stride: 50, on: false });
    show.bystanders = where => (where !== 'capital' ? [] : [...FOLK.filter(q => q.side === 'front' && q.id !== 'nora').map(q => ({ x: q.at[0], y: q.at[1] })), ...(show.engine?.cityPatrol ? [patrolPoint(show.engine)] : [])]);
    show.hide = where => (where === 'shop' ? ['莉雅', '布兰', '芬恩'] : where === 'capital' ? ['诺拉', '布兰', '莉雅'] : where === LAMP ? ['梅芙'] : []);
    W.scenes = scenes = createSecondScenes(show, {
      calm, actors: A, hero: people, onGoal: t => tag?.set(t),
      goalAt: st => { const r = document.getElementById('viewport-wrap').getBoundingClientRect(), b = st.el.getBoundingClientRect(), d = devicePixelRatio || 1; return [(r.left - b.left + 60) * d / st.k, (r.top - b.top + 74) * d / st.k]; },
      onForge: o => { W.lastOrder = o; }, onEnd: n => { W.steps.push(n); },
    });
    show.entered = entered; show.each = each; show.offer = offer;
    return { ...sc, story: () => false, opening: () => {}, preferredOrder: () => undefined, hud: s => { sc.hud(s); return hint(s); }, interact: (q, e) => use(q) || sc.interact(q, e) };
  }
  const hint = s => { const a = s.location.area; if (W.phase === 'carry') return a === LAMP ? '往下出门，回河边' : a === 'capital' ? (s.location.x > 1300 ? '沿河往左，过拱门回铁匠街' : s.location.x > 420 ? '往左走，回铁匠街' : '前面就是七号铺') : a === 'shop' ? '走到铁砧边' : ''; return `${s.smith.name} · 铁匠街七号`; };
  function entered(where) {
    for (const [id, area] of [['nora', LAMP], ['maeve', LAMP], ['finn', 'shop']]) if (A[id].area !== where && where !== area) A[id].on = false;
    if (where === LAMP && !show.locked) { A.nora.on = A.maeve.on = true; if (W.phase === 'carry') { A.nora.at(LAMP, 232, 283).turn('side', -1); A.maeve.at(LAMP, 118, 213).turn('down'); } }
    if (where === 'shop' && W.phase === 'carry' && !show.locked) { scenes.finn.prepare(); show.until(() => show.area !== 'shop' || show.me.y < 486).then(() => { if (show.area === 'shop' && !show.locked) show.talk('finn', scenes.lines.f0.text, 3.2); }); }
    if (where === 'shop' && W.phase === 'forge' && !show.locked) { scenes.finn.prepare(); }
  }
  let was = null;
  function each() {
    const m = show.me; if (show.locked) { was = null; return; }
    if (W.phase === 'carry') { if (was && was[2] === m.area) { const d = Math.hypot(m.x - was[0], m.y - was[1]); if (d < 40) W.walked += d; else W.jumps++; } was = [m.x, m.y, m.area]; if (scenes.finn.near()) toFinn(); }
  }
  function offer(q) {
    if (['npc-bran-world', 'npc-lea-world', 'nora', 'npc-eileen-patrol', 'shop-bran'].includes(q.id)) return null;
    if (q.id === 'maeve') return { ...q, label: '和梅芙说话', action: 'ss-maeve' };
    if (q.id === 'shop-apprentice') return { ...q, label: '和芬恩说话', action: 'ss-finn' };
    if (q.id === 'shop-anvil') return W.phase === 'forge' ? { ...q, label: '开炉 · 单手巡防剑', action: 'ss-forge' } : null;
    if (q.id === 'guild-door') return null; if (q.id === 'shop-counter') return null;
    return q;
  }
  function use(q) {
    if (q.action === 'ss-maeve') { show.talk('maeve', '炉子不等人，去吧。'); return true; }
    if (q.action === 'ss-finn') { show.talk('finn', W.phase === 'forge' ? '火旺着呢，随时开炉。' : '料搁铁砧边上吧。'); return true; }
    if (q.action === 'ss-forge') { forge(); return true; }
    return false;
  }

  /* ---------- 流程 ---------- */
  async function toReceive() { W.phase = 'receive'; W.walked = 0; W.jumps = 0; for (const a of Object.values(A)) a.on = false; const r = await scenes.receive(ORDER); W.phase = 'carry'; return r; }
  async function toFinn() { W.phase = 'finn'; const r = await scenes.finn(ORDER); W.phase = 'forge'; return r; }
  function forge() {
    show.held = true;
    lastPage({ title: '这里开炉', ticket: ['巡防剑一把', '街灯出料', '哈克验剑'], text: ['正式版在这里接现有的锻造界面。', '试玩里先停在铁砧边。'], again: '从接票重看', onAgain: () => { show.held = false; toReceive(); }, stay: '留在铺里', onStay: () => { show.held = false; } });
  }
  const parts = { receive: ['接票', () => toReceive()], shop: ['铺里 · 芬恩', () => { W.phase = 'carry'; scenes.state.pack = 'back'; tag.set('回七号铺 · 打巡防剑'); show.enter('shop', 214, 494); show.face('up'); scenes.carry(true); scenes.finn.prepare(); }], walk: ['后屋门口走回铺', () => { W.phase = 'carry'; tag.set('回七号铺 · 打巡防剑'); show.enter(LAMP, 176, 284); scenes.carry(true); }] };
  function start(key) { show.held = false; parts[key][1](); }
  function title() {
    const el = document.createElement('section'); el.className = 'ss-page'; const girl = () => S().smith.gender === 1;
    el.innerHTML = `<canvas width="112" height="92"></canvas><h1>第二炉</h1><p>梅芙给一把剑的料，给巡防队的艾琳打。接票，背料走回七号铺，看芬恩怎么说。</p><div class="ss-row" data-who><button type="button" data-g="0">男掌柜 莱恩</button><button type="button" data-g="1">女掌柜 艾拉</button></div><button type="button" class="btn btn-gold px-big" data-go>从接票开始</button><div class="ss-row" data-parts></div><p>独立试玩，不读也不写你的存档</p>`;
    el.querySelector('canvas').getContext('2d').drawImage(ticket(), 0, 0); sharp(el.querySelector('canvas'), 112, 92, 0.6, Math.min(innerWidth, 420)); app().append(el);
    const mark = () => el.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.g === (girl() ? 1 : 0)))); mark();
    el.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => { mutateWorld(st => { st.smith.gender = +b.dataset.g; st.smith.name = +b.dataset.g ? '艾拉' : '莱恩'; }, false); mark(); }; });
    const go = key => { el.remove(); start(key); }; el.querySelector('[data-go]').onclick = () => go('receive');
    for (const [key, [text]] of Object.entries(parts)) if (key !== 'receive') { const b = document.createElement('button'); b.type = 'button'; b.dataset.part = key; b.textContent = text; b.onclick = () => go(key); el.querySelector('[data-parts]').append(b); }
  }
  // 暂停钮：只在演出时出现，停住整个引擎，再点接着演
  function hold() {
    const b = Object.assign(document.createElement('button'), { id: 'ss-hold', type: 'button', textContent: '停一下' }); b.hidden = true; app().append(b); let page = null;
    const stop = () => { scenes.pause(true); page = document.createElement('div'); page.className = 'ss-pause'; page.innerHTML = '<button type="button" class="btn btn-gold px-big">接着看</button>'; page.querySelector('button').onclick = () => { page.remove(); page = null; scenes.pause(false); }; app().append(page); };
    b.onclick = stop; document.addEventListener('visibilitychange', () => { if (document.hidden && show.scene && !page) stop(); });
    setInterval(() => { b.hidden = !show.scene || !!page; }, 150);
  }
  async function begin() {
    show.held = true; tag = createTag({ onOpen: () => {} }); hold(); await Promise.all([artReady(), peopleReady(), scenes.ready(), document.fonts.load('12px PX', '巡防剑一把街灯出料哈克验第二炉')]); W.ready = true;
    if (query.get('part')) start(query.get('part')); else title();
  }
  return Object.assign(W, { seed, join, begin, A, start, get tag() { return tag; } });
}
