import { mutateWorld } from '../../../../docs/collab/gemini/world/src/state.js';
import { peopleReady } from '../../../forge/people.js';
import { FOLK } from '../../../market/play/scene.js';
import { patrolPoint } from '../../../space.js';
import { artReady } from '../../show.js';
import { createTag, sharp } from '../../ui.js';
import { createSecondScenes } from '../index.js';
import { ticket } from '../ticket.js';

// 模拟的成品和模拟的判定。正式版由锻造、验收和写盘那边给，演出只照着演
const BASE = { orderId: 'order-small-guild-01', itemId: 'preview-sword', grip: 'one', handle: 'wood' };
export const SWORDS = {
  ok12: ['单手 · 重 12', { ...BASE, weight: 12 }, { ok: true }], ok10: ['单手 · 重 10', { ...BASE, weight: 10 }, { ok: true }], ok9: ['单手 · 重 9（只作下限模拟）', { ...BASE, weight: 9 }, { ok: true }],
  two: ['双手长柄', { ...BASE, grip: 'two', weight: 14 }, { ok: false, reason: { code: 'two' } }], heavy: ['太重 · 17', { ...BASE, weight: 17 }, { ok: false, reason: { code: 'heavy' } }], light: ['太轻 · 7', { ...BASE, weight: 7 }, { ok: false, reason: { code: 'light' } }], steel: ['钢不够', { ...BASE, weight: 12 }, { ok: false, reason: { code: 'steel' } }],
};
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
    A.nora = show.actor('nora', { who: 'nora', label: '诺拉', r: 19, on: false }); A.maeve = show.actor('maeve', { who: 'maeve', label: '梅芙', r: 19, on: false }); A.hark = show.actor('hark', { who: 'hark', label: '哈克', r: 19, on: false }); A.eileen = show.actor('eileen', { who: 'eileen', label: '艾琳', r: 19, on: false }); A.finn = show.actor('finn', { who: 'finn', pack: 'people', label: '芬恩', r: 17, stride: 50, on: false });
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
  const hint = s => { const a = s.location.area; if (W.phase === 'carry') return a === LAMP ? '往下出门，回河边' : a === 'capital' ? (s.location.x > 1300 ? '沿河往左，过拱门回铁匠街' : s.location.x > 420 ? '往左走，回铁匠街' : '前面就是七号铺') : a === 'shop' ? '走到铁砧边' : ''; if (W.phase === 'signed') return a === 'shop' ? '艾琳先出门了，去街上看看' : '艾琳就在门口'; return `${s.smith.name} · 铁匠街七号`; };
  function entered(where) {
    for (const [id, area] of [['nora', LAMP], ['maeve', LAMP], ['finn', 'shop']]) if (A[id].area !== where && where !== area) A[id].on = false;
    if (where === LAMP && !show.locked) { A.nora.on = A.maeve.on = true; if (W.phase === 'carry') { A.nora.at(LAMP, 232, 283).turn('side', -1); A.maeve.at(LAMP, 118, 213).turn('down'); } }
    if (where === 'shop' && W.phase === 'carry' && !show.locked) { scenes.finn.prepare(); show.until(() => show.area !== 'shop' || show.me.y < 486).then(() => { if (show.area === 'shop' && !show.locked) show.talk('finn', scenes.lines.f0.text, 3.2); }); }
    if (where === 'shop' && ['forge', 'rework', 'pending', 'signed'].includes(W.phase) && !show.locked) scenes.finn.prepare();
    if (where === 'shop' && W.phase === 'pending' && !show.locked) scenes.inspect.wait(W.item);
    if (where === 'capital' && W.phase === 'signed' && !show.locked) scenes.patrol.prepare(W.item);
  }
  let was = null;
  // 剧情里的艾琳出场以后，街上巡逻的那位先挪出画面，免得有两个她。正式版由主线停住巡逻
  const away = () => ['inspect', 'pending', 'rework', 'sign', 'signed', 'patrol', 'ending', 'done'].includes(W.phase);
  function single() { const c = show.engine?.cityPatrol; if (!c || c.single) return; c.single = true; const real = c.getActor.bind(c); c.getActor = id => { const a = real(id); return id === 'eileen' && away() ? { ...a, x: -9000 } : a; }; }
  function each() {
    single();
    const m = show.me; if (show.locked) { was = null; return; }
    if (W.phase === 'carry') { if (was && was[2] === m.area) { const d = Math.hypot(m.x - was[0], m.y - was[1]); if (d < 40) W.walked += d; else W.jumps++; } was = [m.x, m.y, m.area]; if (scenes.finn.near()) toFinn(); }
    if (W.phase === 'signed' && scenes.patrol.near()) toPatrol();
  }
  function offer(q) {
    if (['npc-bran-world', 'npc-lea-world', 'nora', 'npc-eileen-patrol', 'shop-bran'].includes(q.id)) return null;
    if (q.id === 'maeve') return { ...q, label: '和梅芙说话', action: 'ss-maeve' };
    if (q.id === 'shop-apprentice') return { ...q, label: '和芬恩说话', action: 'ss-finn' };
    if (q.id === 'shop-anvil') return ['forge', 'rework'].includes(W.phase) ? { ...q, label: W.phase === 'rework' ? '改剑' : '开炉 · 单手巡防剑', action: 'ss-forge' } : null;
    if (q.id === 'hark') return W.phase === 'pending' ? { ...q, label: '请哈克签收', action: 'ss-sign' } : null; if (q.id === 'eileen') return { ...q, label: '和艾琳说话', action: 'ss-eileen' };
    if (q.id === 'guild-door') return null; if (q.id === 'shop-counter') return null;
    return q;
  }
  function use(q) {
    if (q.action === 'ss-maeve') { show.talk('maeve', '炉子不等人，去吧。'); return true; }
    if (q.action === 'ss-finn') { show.talk('finn', W.phase === 'forge' ? '火旺着呢，随时开炉。' : '料搁铁砧边上吧。'); return true; }
    if (q.action === 'ss-forge') { forge(); return true; } if (q.action === 'ss-sign') { saving(); return true; }
    if (q.action === 'ss-eileen') { show.talk('eileen', W.phase === 'pending' ? '等队长签完。' : '街上见。'); return true; }
    return false;
  }

  /* ---------- 流程 ---------- */
  async function toReceive() { W.phase = 'receive'; W.walked = 0; W.jumps = 0; for (const a of Object.values(A)) a.on = false; const r = await scenes.receive(ORDER); W.phase = 'carry'; return r; }
  async function toFinn() { W.phase = 'finn'; const r = await scenes.finn(ORDER); W.phase = 'forge'; return r; }
  function page(title, text, buttons) {      // 模拟外部结果的小页，只在试玩里有
    show.held = true; const el = document.createElement('section'); el.className = 'ss-page ss-pick'; el.innerHTML = `<h1>${title}</h1>${text.map(t => `<p>${t}</p>`).join('')}`; let row;
    for (const b of buttons) { if (typeof b === 'string') { row = document.createElement('p'); row.className = 'ss-cap'; row.textContent = b; el.append(row); row = null; continue; } if (!row) { row = document.createElement('div'); row.className = 'ss-row'; el.append(row); } const q = document.createElement('button'); q.type = 'button'; q.dataset.pick = b[0]; q.textContent = b[1]; q.onclick = () => { el.remove(); show.held = false; b[2](); }; row.append(q); }
    app().append(el);
  }
  const pick = key => ({ item: { ...SWORDS[key][1] }, verdict: SWORDS[key][2] });
  function forge() { const one = k => [k, SWORDS[k][0], () => toInspect(k)]; page('这里开炉', ['正式版在这里接现有的锻造界面。', '试玩里先挑一把打好的，看哈克怎么验。结果都是模拟的。'], ['合格', one('ok12'), one('ok10'), one('ok9'), '要返工', one('two'), one('heavy'), one('light'), one('steel'), '', ['stay', '先留在铺里', () => {}]]); }
  async function toInspect(key) { const { item, verdict } = pick(key); W.item = item; W.key = key; W.phase = 'inspect'; const r = await scenes.inspect(item, verdict); W.phase = verdict.ok ? 'pending' : 'rework'; if (verdict.ok) { await show.wait(0.6); if (W.phase === 'pending') saving(); } return r; }
  function saving() { page('写盘（模拟）', ['剑验完了，还没交。', '收据由正式版写盘成功后给。没有收据，剑就停在哈克手里。'], [['save', '写盘成功', toSign], ['fail', '写盘失败', () => { W.phase = 'pending'; show.talk('hark', '不急，单子重写一张。', 2.6); }]]); }
  async function toSign() { W.phase = 'sign'; const r = await scenes.inspect.sign(W.item, { receiptNo: '模拟-001', paidGold: 0 }); W.phase = 'signed'; return r; }
  async function toPatrol() { W.phase = 'patrol'; const r = await scenes.patrol(W.item); W.phase = 'ending'; await scenes.ending(W.item); W.phase = 'done'; page('试玩到这儿', ['第一章的后半就是这些。', '莉雅登门、自由接单和下一章不在这份试玩里。'], [['again', '从接票重看', toReceive], ['other', '换把剑再验', () => { W.phase = 'forge'; jump('ok'); }], ['stay', '在街上走走', () => {}]]); return r; }
  function jump(key) { W.phase = 'forge'; scenes.state.pack = 'anvil'; tag.set('开炉 · 单手巡防剑'); show.enter('shop', 214, 372); show.face('up'); scenes.finn.prepare(); if (SWORDS[key]) toInspect(key); else forge(); }
  const parts = { receive: ['接票', () => toReceive()], shop: ['铺里 · 芬恩', () => { W.phase = 'carry'; scenes.state.pack = 'back'; tag.set('回七号铺 · 打巡防剑'); show.enter('shop', 214, 494); show.face('up'); scenes.carry(true); scenes.finn.prepare(); }], walk: ['后屋门口走回铺', () => { W.phase = 'carry'; tag.set('回七号铺 · 打巡防剑'); show.enter(LAMP, 176, 284); scenes.carry(true); }], inspect: ['哈克验剑', () => jump(query.get('sword') || '')], sign: ['签收交剑', () => { W.item = pick(query.get('sword') || 'ok12').item; show.enter('shop', 214, 400); scenes.finn.prepare(); toSign(); }], patrol: ['艾琳试剑', () => { W.item = pick(query.get('sword') || 'ok12').item; toPatrol(); }], ending: ['收章', async () => { W.item = pick(query.get('sword') || 'ok12').item; W.phase = 'ending'; await scenes.ending(W.item); W.phase = 'done'; }] };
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
