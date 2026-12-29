// 《下一把剑》, from the last ticket to the chance at the lamp guild. One small object knows how far the story is.
import { peopleReady } from '../forge/people.js';
import { snd } from '../forge/sound.js';
import { swordUp, plainLook } from '../forge/sword.js';
import { inkText } from '../pixel/pixel-text.js';
import { mutateWorld } from '../../docs/collab/gemini/world/src/state.js';
import { artReady, clamp, close, ease, lerp, prop } from './show.js';
import { createGuild } from './guild.js';
import { loadScenes, playOpening } from '../forge/scenes.js';
import shop from '../pixel/art/shop.png?inline';
import street0 from '../royal/play/art/front0.png?inline';
import street1 from '../royal/play/art/front1.png?inline';
import { titlePage, chapterCard, createTag, notePage, lastPage } from './ui.js';

export const GOAL = { guild: '申请入会 · 金狮公会', out: '走出大厅', nora: '跟上诺拉 · 去见梅芙' };
const BRAN = face => ({ id: 'bran', name: '布兰', face }), FINN = face => ({ id: 'finn', name: '芬恩', face });
const SIGN = [114, 196], DOORWAY = [[148, 222], [179, 216], [179, 318], [148, 324]];

export function createTale(show, { calm, query }) {
  const T = { phase: 'title', sign: 0.19, door: 0, card: 0, dim: 0, stay: false, goal: '' };
  let G, core, scenery, quiet = query.has('quiet'), sword = null, tag = null;
  const A = {}, S = () => core.getWorldState(), wide = () => innerWidth > innerHeight * 1.1;
  const heroId = () => (S().smith.gender ? 'ella' : 'ryan'), HERO = face => ({ id: heroId(), name: S().smith.name, face });
  const setGoal = g => { T.goal = g; tag?.set(g); };

  /* ---------- before and around the game ---------- */
  function seed() {
    // A licensed smith whose first sword is already delivered. No order, no visitor, no reward waiting.
    mutateWorld(st => {
      Object.assign(st.smith, { licensed: true, gender: query.has('ella') ? 1 : 0, name: query.has('ella') ? '艾拉' : '莱恩' }); Object.assign(st.bran, { repaired: true, state: 'away', following: false }); Object.assign(st.bran.commission, { state: 'delivered', epilogue: true });
      Object.assign(st.lea, { state: 'later', followingPlayer: false }); Object.assign(st.location, { area: 'shop', x: 240, y: 366 }); st.settings.reduceFlash = calm;
    }, false);
  }
  function join(c, sc, more) {
    core = c; scenery = sc; A.finn = show.actor('finn', { who: 'finn', pack: 'people', r: 17, on: false, area: 'shop', stride: 50, label: '芬恩' }); A.bran = show.actor('bran', { who: 'bran', pack: 'people', r: 26, on: false, area: 'shop', stride: 62, label: '布兰' });
    G = createGuild(show, T, { A, calm, setGoal, HERO, GOAL, quiet: () => quiet }); show.each = G.each; show.hide = where => G.hide(where) ||  (where === 'shop' ? ['莉雅', '布兰', ...(A.finn.on && A.finn.area === 'shop' ? ['芬恩'] : [])] : where === 'capital' ? ['诺拉', '布兰', '莉雅'] : []);
    show.offer = offer; show.ground = ground; show.air = air; show.entered = entered;
    return { ...sc, story: () => false, opening: () => {}, preferredOrder: () => undefined, hud: s => { sc.hud(s); return hint(s); }, interact, inspect: s => ({ ...sc.inspect(s), next: inspect() }) };
  }
  function inspect() { return { phase: T.phase, goal: T.goal, sign: T.sign, locked: show.locked, stats: show.stats, chat: show.chat?.text || null, cards: T.cards || 0, last: T.last || 0, actors: Object.fromEntries([...show.actors.values()].filter(a => a.on).map(a => [a.id, { area: a.area, x: Math.round(a.x), y: Math.round(a.y) }])) }; }
  function hint(s) {
    const a = s.location.area; if (T.phase === 'walk') return a === 'shop' ? '往下出门，沿街往右' : a === 'capital' ? '沿街往右，找蓝底金狮' : a === 'royal-hall' ? '柜台前排着队' : '';
    if (T.phase === 'rejected') return '走出大厅'; if (T.phase === 'nora') return a === 'capital' ? (s.location.x > 1640 ? '绿灯底下那扇门' : '跟着诺拉，过拱门沿河走') : '诺拉在外面等着';
    return `${s.smith.name} · 铁匠街七号`;
  }
  // The counter has no order and the old errands are not part of this trial.
  function offer(q) {
    const g = G.offer(q); if (g !== undefined) return g; if (['npc-bran-world', 'npc-lea-world', 'nora', 'npc-eileen-patrol', 'shop-bran'].includes(q.id)) return null;
    if (q.id === 'shop-counter') return { ...q, label: '看看柜台', action: 'nb-counter' };
    if (q.id === 'guild-door') return { ...q, label: '申请加入金狮公会' };
    return q;
  }
  function interact(q, engine) {
    if (q.action === 'nb-counter') { show.talk('hero', '台面空着，一张单子也没有。'); return true; }
    if (G.interact(q)) return true;
    return sc0(q, engine);
  }
  const sc0 = (q, e) => scenery.interact(q, e);

  /* ---------- things painted on the ground layer and above everyone ---------- */
  function ground(where, g, t) {
    if (where === 'shop' && T.hooks) { prop(g, 'hooks', 249, 173); if (T.ticket) prop(g, 'ticket', 258, 181); }
    if (where === 'capital') { sign(g, T.sign); if (T.door > 0) doorway(g, T.door); }
  }
  function sign(g, tilt) {
    if (!sign.c) { const c = document.createElement('canvas'); c.width = 66; c.height = 22; const q = c.getContext('2d'), r = (x, y, w, h, k) => { q.fillStyle = k; q.fillRect(x, y, w, h); }; r(0, 0, 66, 22, '#2a1620'); r(1, 1, 64, 20, '#9c6238'); r(1, 1, 64, 2, '#c98f5a'); r(1, 18, 64, 3, '#6d4027'); for (const [x, y, w] of [[5, 6, 12], [40, 5, 14], [22, 9, 10], [46, 12, 9], [8, 14, 9]]) r(x, y, w, 1, '#8a5530'); inkText(q, '七号铺', 33, 15, '#ffe7ae'); for (const x of [4, 60]) r(x, 4, 2, 2, '#e4e9f2'); if (document.fonts.check('12px PX', '七号铺')) sign.c = c; else sign.tmp = c; }
    const c = sign.c || sign.tmp; g.save(); g.translate(...SIGN); g.rotate(tilt); g.drawImage(c, -5, -5); g.restore();
  }
  // The right leaf stands open: warm dark inside, the leaf itself seen edge on.
  function doorway(g, k) {
    const [[x0, a], [x1, b], [, c], [, d]] = DOORWAY, w = Math.round((x1 - x0) * k); if (w < 1) return;
    for (let i = 0; i < w; i++) { const x = x1 - w + i, u = (x - x0) / (x1 - x0), top = Math.round(lerp(a, b, u)), bot = Math.round(lerp(d, c, u)); g.fillStyle = u < 0.35 ? '#7a3a1e' : u < 0.7 ? '#5a2a1c' : '#3f1f1a'; g.fillRect(x, top, 1, bot - top); g.fillStyle = '#c8642c'; g.fillRect(x, bot - 5, 1, 5); if (u < 0.5) { g.fillStyle = '#e08a3c'; g.fillRect(x, top + 26, 1, 14); } }
  }
  const leaf = (g, k) => { const [, [x1, b], [, c]] = DOORWAY, w = Math.round(9 * k); if (w < 2) return; g.fillStyle = '#1c1018'; g.fillRect(x1 - w, b - 2, w + 1, c - b + 4); g.fillStyle = '#6b4636'; g.fillRect(x1 - w + 1, b - 1, w - 1, c - b + 2); g.fillStyle = '#8a5c44'; g.fillRect(x1 - w + 1, b - 1, 1, c - b + 2); g.fillStyle = '#8f98a6'; g.fillRect(x1 - w + 2, b + 52, 2, 4); };
  function air(where, g, t) {
    if (where === 'capital' && T.door > 0) leaf(g, T.door);
    if (T.hammer) { const h = T.hammer(); if (h) held(g, h[0], h[1], h[2]); }
    if (T.sparks?.length) for (const p of T.sparks) { g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
  }
  const held = (g, x, y, r) => { g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(r); prop(g, 'hammer', 0, 0); g.restore(); };
  function burst(x, y, n = 9, cols = ['#ffe08a', '#ffffff', '#ff9a3c']) { T.sparks ||= []; for (let i = 0; i < n; i++) T.sparks.push({ x, y, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 70, l: 0.5 + Math.random() * 0.3, s: 1 + (i % 2), c: cols[i % cols.length] }); if (!T.dust) { T.dust = true; show.until(dt => { for (const p of T.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.l -= dt; } T.sparks = T.sparks.filter(p => p.l > 0); if (!T.sparks.length) T.dust = false; return !T.sparks.length; }); } }

  /* ---------- B01 to B04 ---------- */
  async function sceneB() {
    T.hooks = true; T.ticket = true; T.sign = 0.19; T.door = 0; sword ||= swordUp(plainLook('broad'), 'leather', { half: true });
    A.finn.at('shop', 262, 288).turn('side', 1); A.bran.at('shop', 210, 418).turn('side', -1); show.put(240, 366); show.face('up', 1); show.look({ face: 'calm' });
    A.bran.over = null; const back = (g, x, y) => { if (A.bran.gait.pose.dir === 'up') return; g.save(); g.translate(x + 2, y - 62); g.rotate(-0.62); g.drawImage(sword, -20, -86); g.restore(); }; A.bran.under = back;
    A.bran.over = (g, x, y) => { if (A.bran.gait.pose.dir !== 'up') return; g.save(); g.translate(x + 6, y - 62); g.rotate(-0.62); g.drawImage(sword, -20, -86); g.restore(); };
    let reach = 0; A.finn.over = (g, x, y) => { if (reach > 0.05) { g.save(); g.translate(x + 5, y - 52); g.rotate((1 - reach) * 1.9); prop(g, 'finn_arm', 0, 0); g.restore(); } };
    await show.play('最后一张票', async s => {
      s.wipe = 1; show.shot(w => (w ? [226, 376] : [240, 330]), { cut: true });
      snd.coin(); s.wait(0.2).then(() => snd.coin()); A.bran.go([[204, 428], [198, 470]], { speed: 74 }); await s.reveal(0.3); await s.run(0.3, k => { reach = ease(k); });
      // The hand first: one ticket comes off, the next hook has none.
      await s.insert(hooksUp, async p => {
        T.ticket = false; await s.wait(0.32); snd.paper(); await s.run(0.55, k => { p.take = ease(k); }); await s.run(0.42, k => { p.go = ease(k); }); snd.snug(); p.hit = p.t0 = show.time; await s.run(0.28, k => { p.swing = 0; p.back = k; }); await s.wait(0.62);
      });
      // Then the eyes.
      if (wide()) show.shot(w => (w ? [246, 276] : [240, 330]), { cut: true });
      reach = 0.55; A.finn.gait.pose.dir = 'side'; await s.run(0.25, k => { reach = 0.55 * (1 - k); }); A.finn.turn('down'); A.finn.face = 'oh'; show.face('up'); await s.wait(0.5);
      s.say('掌柜的，那明天……咱们给谁打呀？', FINN('oh'), 1.2).catch(() => {}); await s.wait(0.5); A.bran.turn('up'); await s.until(() => !s.st.typing); A.bran.turn('side', 1); A.bran.face = { brow: 'up', eyes: 'calm', mouth: 'corner' }; await s.wait(1.5); s.hush();
      A.bran.face = null; A.bran.go([[204, 498], [212, 534]], { speed: 84 }); await s.wait(0.55); A.finn.face = 'calm'; s.walk([[206, 420], [204, 452]], { speed: 0.7 }); await s.wait(0.35); await s.cover();

      /* B02 */
      A.finn.over = null; A.finn.on = false; show.enter('capital', 246, 380); A.bran.at('capital', 188, 388).turn('up'); show.face('side', -1); T.wagon = null; T.hammer = null;
      const near = [186, 296], far = [204, 366]; show.shot(w => (w ? [176, 262] : near), { cut: true }); await s.wait(0.12); await s.reveal();
      A.bran.turn('side', -1); await s.wait(0.35); await A.bran.go([[172, 364]], { speed: 82 }); A.bran.turn('up'); let up = 0; T.hammer = () => [A.bran.x - 4, A.bran.y - 108 - up, 0]; snd.scrape(); await s.wait(0.25);
      const tilt = [0.1, 0.035, 0]; for (let i = 0; i < 3; i++) {
        await s.run(0.2, k => { up = ease(k) * 15; }); await s.run(0.07, k => { up = 15 * (1 - k * k); }); const a = T.sign; snd.clang(false, 0.6); burst(172, 212); s.run(0.09, k => { T.sign = lerp(a, tilt[i], k); }); if (i === 2) wagonIn(); await s.wait(0.2);
      }
      T.sign = 0; await s.wait(0.25);
      // The hammer handle points. The sword is already on his back, so the hand is free for it.
      A.bran.turn('down'); A.bran.sprite = 'bran_down'; A.bran.flip = true; A.bran.arm = 'out'; A.bran.face = { brow: 'up', eyes: 'left', mouth: 'corner' }; T.hammer = () => [A.bran.x + 40, A.bran.y - 38, 2.25 + (calm ? 0 : Math.sin(show.time * 5) * 0.05)]; show.shot(w => (w ? [T.wagon ? clamp(T.wagon.x, 150, 300) : 200, 396] : far), { rate: 3 }); show.face('down'); show.look({ face: { eyes: 'left', brow: 'up', mouth: 'calm' } });
      await s.say('想有个准头？看见那头金狮了吗？', BRAN(A.bran.face), 1); show.look({ face: 'calm' });
      A.bran.face = { brow: 'calm', eyes: 'calm', mouth: 'grin' }; await s.say('我们驮队每个月都去那儿订剑。入了会，才能接这批活。', BRAN('grin'), 1.2);

      /* B03 */
      if (T.wagon) T.wagon.go = true; s.hush(); show.shot(w => (w ? [184, 330] : [196, 330]), { rate: 3 }); show.face('side', -1);
      A.bran.sprite = null; A.bran.turn('side', 1); A.bran.arm = null; T.hammer = () => [A.bran.x + 24, A.bran.y - 46, 0.9]; await s.walk([[236, 374]], { speed: 0.5 }); show.face('side', -1); const from = [A.bran.x + 24, A.bran.y - 46]; let give = 0; T.hammer = () => [lerp(from[0], show.me.x - 18, give), lerp(from[1], show.me.y - 44, give), lerp(0.9, -0.5, give)]; await s.run(0.32, k => { give = ease(k); }); snd.snug();
      snd.paper(); A.finn.at('capital', 164, 320); A.finn.solid = false; peekClip(true); A.finn.turn('down'); A.finn.face = 'grin'; A.finn.r = 0; await s.run(0.24, k => { T.door = k; });
      T.peek = 1; A.bran.go([[196, 408], [262, 414]], { speed: 86 }); await s.wait(1.0); show.face('side', 1);
      show.shot([968, 168], { cut: true, side: 'front' }); s.line('沿街往右，广场上挂这面旗的就是。', BRAN('calm')); await s.until(() => !s.st.typing); await s.wait(calm ? 1.4 : 1.1);
      show.shot(w => (w ? [226, 330] : [222, 330]), { cut: true }); A.bran.at('capital', 300, 420).turn('side', -1); await s.say('入会找会长格雷文。', BRAN('grin'), 0.9);
      A.bran.go([[360, 424], [470, 470]], { speed: 104 }); s.hush(); await s.wait(0.5); show.face('up'); await s.say('那我看铺，你去问问？', FINN('grin'), 1); s.hush(); show.look({ head: [0, 2] }); await s.wait(0.22); show.look({ head: null });
      A.finn.on = false; await s.walk([[204, 372], [164, 358]], { speed: 0.72 }); show.face('up'); await s.wait(0.12); T.hammer = null; show.shot(w => (w ? [270, 292] : [186, 372]), { rate: 2.2 }); show.put(1300, 480); snd.paper(); await s.run(0.26, k => { T.door = 1 - k; }); T.door = 0; A.bran.on = false;

      /* B04 */
      snd.clang(false, 0.2); await s.run(calm ? 0.2 : 0.5, k => { show.dim({ x: 146, y: 280, r: 70, a: 0.62 * ease(k) }); }); s.st.el.classList.add('silent');
      await cardUp(s); await s.cover(0.24);
    }, skipped => {
      // Always the same end: inside by the door, sign straight, goal on the slip, and only one first card.
      T.peek = 0; T.hammer = null; T.wagon = null; T.door = 0; T.sign = 0; T.hooks = true; T.ticket = false; show.dim(null); show.things.length = 0; A.bran.on = false; A.bran.arm = null; A.bran.sprite = null; A.finn.on = false; A.finn.over = null; peekClip(false); A.finn.solid = true; A.finn.r = 17; A.finn.face = null;
      show.shot(null, { cut: true }); show.enter('shop', 214, 494); show.face('down'); T.phase = 'walk'; T.skippedB = !!skipped; T.card = 1; setGoal(GOAL.guild);
    });
    sealAway(); if (!T.line) { T.line = true; await show.wait(0.5); if (show.area === 'shop') finnSays('蓝底的那面，别跑去卖布的了。'); }
  }
  // Peeking out: only what the opening shows.
  function peekClip(on) { const f = A.finn; f.plain ||= f.draw; f.draw = on ? (g, x, y, t) => { g.save(); g.beginPath(); g.moveTo(149, 200); g.lineTo(172, 200); g.lineTo(172, 319); g.lineTo(149, 324); g.clip(); f.plain(g, x, y, t); g.restore(); } : f.plain; }
  async function cardUp(s) { let shut = false; chapterCard({ calm, st: s.st }).then(() => { setTimeout(() => { shut = true; }, calm ? 60 : 340); }); T.cards = (T.cards || 0) + 1; setGoal(GOAL.guild); await s.until(() => shut); }
  // His own mark goes into the apron before he leaves.
  function sealAway() { let k = 0; show.look({ over: (g, x, y) => { const u = clamp(k / 0.9, 0, 1); if (u < 1) prop(g, 'seal', x - 14 + u * 10, y - 58 + ease(clamp(u * 2 - 1, 0, 1)) * 16); } }); show.until(dt => { k += dt; if (k > 0.9) { show.look(null); snd.snug(); } return k > 0.9; }); }
  function finnSays(text) { const f = show.actors.get('voice') || show.actor('voice', { on: false, solid: false }), at = core.INTERIORS.shop.interactables.find(i => i.id === 'shop-apprentice'); if (!at) return; Object.defineProperties(f, { x: { get: () => at.x, configurable: true }, y: { get: () => at.y - 4, configurable: true } }); show.talk('voice', text); }

  /* close view of the three hooks */
  function hooksUp(g, p) {
    const T0 = 74, HX = [92, 178, 264]; close(g, 'bg_hooks', 0, 0); const take = p.take || 0, go = p.go || 0, sw = p.hit ? Math.sin((show.time - p.hit) * 11) * 0.42 * Math.exp(-(show.time - p.hit) * 2.1) * (calm ? 0.35 : 1) : 0;
    HX.forEach((x, i) => { close(g, 'hook_base', x, 52); g.save(); g.translate(x, 56); g.rotate(i === 1 ? sw : 0); if (i === 0 && take < 0.12) close(g, 'ticket_big', -9, 34); close(g, 'hook', 0, 0); g.restore(); });
    if (take < 1) { const lift = clamp(take / 0.3, 0, 1), away = clamp((take - 0.3) / 0.7, 0, 1), x = 83 - away * 40, y = 90 - ease(lift) * 20 + ease(away) * 190; if (take >= 0.12) close(g, 'ticket_big', x, y); close(g, 'finn_pinch', x - 24, y + 66 + (take < 0.05 ? 20 * (1 - take / 0.05) : 0)); }
    if (go > 0) { const r = ease(clamp(p.back || 0, 0, 1)); close(g, 'finn_point', lerp(290, 181, go) + r * 9, lerp(270, 143, go) + r * 7); }
  }
  /* the caravan, close to us */
  function wagonIn() {
    const w = T.wagon = { x: -190, v: 150, go: false }; const horse = { area: 'capital', x: 0, y: 502, r: 58, top: 140, draw: (g, x, y) => prop(g, 'horse' + Math.floor((w.x / 52 * 8 % 8 + 8) % 8), x, y) };
    const car = { area: 'capital', x: 0, y: 502, r: 82, top: 160, draw(g, x, y, t) { const j = Math.abs(w.v) > 20 && !calm && Math.sin(t * 17) > 0.6 ? 1 : 0; g.fillStyle = '#2a1620'; for (let i = 0; i < 60; i++) g.fillRect(x + 84 + i, y - 62 + j - Math.round(i * 0.34) + Math.round(Math.sin(i / 60 * 3.14) * 7), 1, 1); prop(g, 'wagon', x, y - j); for (const a of [-50, 52]) prop(g, 'wheel' + Math.floor(((w.x / 4.5) % 4 + 4) % 4), x + a, y - 22); } };
    show.things.push(car, horse); snd.thud(); let beat = 0;
    show.until(dt => { if (T.wagon !== w) return true; const want = w.go ? 120 : w.x < 40 ? 150 : w.x < 178 ? Math.max(9, (182 - w.x) * 1.5) : 6; w.v += (want - w.v) * (1 - Math.exp(-dt * 3)); w.x += w.v * dt; car.x = w.x; horse.x = w.x + 170; beat += w.v * dt; if (beat > 26) { beat = 0; snd.step(); } if (w.x > 620) { show.things.length = 0; T.wagon = null; return true; } return false; });
  }

  /* ---------- walking on ---------- */
  function entered(where) { T.visits = (T.visits || 0) + 1; G.entered(where); }
  function openNote() { show.held = true; const past = ['布兰的双手重剑，已交。', '布兰说：他们驮队每个月都去金狮订剑，入了会才能接。', ...G.notes()]; notePage({ goal: T.goal, story: past, onCard: () => { chapterCard({ calm, again: true }).then(() => { show.held = false; }); }, onClose: () => { show.held = false; } }); }
  function setQuiet(q) { quiet = q; document.body.classList.toggle('nb-quiet', q); }

  // A05 on its own: the formal opening from the door to the crate on the boards, at normal speed and then four times slower.
  async function crateShow() { show.held = true; await loadScenes({ shop, street: [street0, street1] }); const once = slow => new Promise(done => playOpening({ gender: S().smith.gender, short: true, crateOnly: true, slow, onDone: done })); for (;;) { await once(1); await once(4); const again = await new Promise(done => lastPage({ title: '布兰抱箱', text: ['先常速，再放慢四倍。'], onAgain: () => done(true), onStay: () => done(false), stay: '回扉页' })); if (!again) { location.reload(); return; } } }

  async function begin() {
    show.held = true; document.getElementById('btn-dock-notebook').addEventListener('click', e => { e.stopImmediatePropagation(); openNote(); }, true);
    tag = createTag({ onOpen: openNote }); await Promise.all([artReady(), peopleReady(), document.fonts.load('12px PX', '第一章下一把剑申请入会铺')]); T.ready = true;
    const parts = { list: [['walk', '直接出门'], ['c', '金狮大厅'], ['d', '门外台阶'], ['e', '绿灯后屋'], ['a05', '布兰抱箱']], run: k => start(k) };
    const start = k => { if (k === 'a05') { crateShow(); return; } show.held = false; T.hooks = true; if (k === 'b') { sceneB(); return; } T.sign = 0; T.card = 1; T.phase = 'walk'; show.put(214, 494); show.face('down'); setGoal(GOAL.guild); G.jump(k); };
    if (query.get('part')) { setQuiet(quiet); start(query.get('part')); } else titlePage({ quiet, onStart: q => { setQuiet(q); start('b'); }, onPart: { ...parts, run: k => start(k) } });
  }
  return { seed, join, begin, T, A };
}
