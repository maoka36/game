import { cityMap } from './city-map.js';
// 《下一把剑》, from the last ticket to the chance at the lamp guild. One small object knows how far the story is.
import { peopleReady } from '../forge/people.js';
import { snd } from '../forge/sound.js';
import { inkText } from '../pixel/pixel-text.js';
import { mutateWorld } from '../../docs/collab/gemini/world/src/state.js';
import { artReady, clamp, close, ease, lerp, prop } from './show.js';
import { MOVES } from '../a09/kit/moves.js';
import { createGuild } from './guild.js';
import { loadScenes, playOpening } from '../forge/scenes.js';
import shop from '../pixel/art/shop.png?inline';
import street0 from '../royal/play/art/front0.png?inline';
import street1 from '../royal/play/art/front1.png?inline';
import { titlePage, chapterCard, createTag, notePage, lastPage } from './ui.js';

export const GOAL = { guild: '申请入会 · 金狮公会', out: '走出大厅', square: '去喷泉边歇口气', nora: '跟上诺拉 · 去见梅芙' };
const BRAN = face => ({ id: 'bran', name: '布兰', face }), FINN = face => ({ id: 'finn', name: '芬恩', face });
const SIGN = [114, 196], NAIL = [170, 201], DOORWAY = [[113, 232], [179, 220], [179, 327], [113, 341]];
// 门口几个人的位置：门洞正前方一直空着
const POST = { sill: [147, 331], step: [150, 350], street: [152, 366], bran: [170, 349], finn: [208, 354], boss: [124, 414], aside: [280, 406] };

export function createTale(show, { calm, query, checkpoint, second }) {
  const T = { phase: 'title', sign: 0.19, door: 0, card: 0, dim: 0, stay: false, goal: '' };
  let G, chapter, core, scenery, quiet = query.has('quiet'), tag = null;
  const A = {}, S = () => core.getWorldState(), wide = () => innerWidth > innerHeight * 1.1;
  const heroId = () => (S().smith.gender ? 'ella' : 'ryan'), HERO = face => ({ id: heroId(), name: S().smith.name, face });
  const setGoal = g => {
    T.goal = g;
    tag?.set(g);
    if (g === GOAL.guild) checkpoint?.('walk');
    if (g === GOAL.out) checkpoint?.('d');
    if (g === GOAL.nora) checkpoint?.('n');
  };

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
    chapter = second?.(show, { T, A, calm, setGoal, checkpoint });
    G = createGuild(show, T, { A, calm, setGoal, HERO, GOAL, checkpoint, onTrial: chapter?.accept, quiet: () => quiet }); show.each = dt => { G.each(dt); chapter?.each(); }; show.hide = where => {
      if (exploring()) {
        if (where === 'shop') return ['布兰'];

        return [];
      }
      if (where === 'shop') return ['莉雅', '布兰', ...(A.finn.on && A.finn.area === 'shop' ? ['芬恩'] : [])];
      if (where === 'capital') return ['诺拉', '布兰', '莉雅', ...(chapter?.staging() ? ['艾琳'] : [])];
      return G.hide(where) || [];
    };
    show.offer = offer; show.ground = ground; show.air = air; show.entered = entered;
    return { ...sc, secondary: q => !show.paused && exploring() ? chapter.road.secondary(q) : null, story: () => false, opening: () => {}, preferredOrder: () => undefined, hud: s => { sc.hud(s); return hint(s); }, interact, inspect: s => ({ ...sc.inspect(s), next: inspect() }) };
  }
  const exploring = () => T.phase === 'done' && chapter?.road.active();
  function inspect() { return { phase: T.phase, goal: T.goal, sign: T.sign, locked: show.locked, stats: show.stats, chat: show.chat?.text || null, cards: T.cards || 0, last: T.last || 0, actors: Object.fromEntries([...show.actors.values()].filter(a => a.on).map(a => [a.id, { area: a.area, x: Math.round(a.x), y: Math.round(a.y) }])) }; }
  function hint(s) {
    if (chapter?.active()) return chapter.hint(s);
    const a = s.location.area; if (T.phase === 'walk') return a === 'shop' ? '往下出门，沿街往右' : a === 'capital' ? '沿街往右，找蓝底金狮' : a === 'royal-hall' ? '柜台前排着队' : '';
    if (T.phase === 'nora' && T.lamp === 1 && a === 'capital') return '门开了，走近绿灯跟进去';
    if (T.phase === 'rejected') return '走出大厅'; if (T.phase === 'steps') return a === 'capital' ? '喷泉边人少，去歇口气' : '走出大厅'; if (T.phase === 'nora') return a === 'capital' ? (s.location.x > 1640 ? '绿灯底下那扇门' : '跟着诺拉，过拱门沿河走') : '诺拉在外面等着';
    return `${s.smith.name} · 铁匠街七号`;
  }
  // The counter has no order and the old errands are not part of this trial.
  function offer(q) {
    const next = chapter?.offer(q); if (next !== undefined) return next;
    const g = G.offer(q); if (g !== undefined) return g; if (['npc-bran-world', 'npc-lea-world', 'nora', 'npc-eileen-patrol', 'shop-bran'].includes(q.id)) return null;
    if (chapter) {
      if (q.action === 'go-north') return { ...q, label: '看看北门', action: 'nb-gate' };
      if (q.id === 'shop-apprentice') return { ...q, label: '和芬恩说话', action: 'nb-finn' };
      if (q.id === 'shop-anvil') return { ...q, label: '看看铁砧', action: 'nb-empty' };
      if (q.id === 'lamp-door' && !chapter.active() && T.phase !== 'nora') return { ...q, label: '看看绿灯', action: 'nb-lamp' };
    }
    if (q.id === 'shop-counter') return { ...q, label: '看看柜台', action: 'nb-counter' };
    if (q.id === 'guild-door') return { ...q, label: '申请加入金狮公会' };
    return q;
  }
  function interact(q, engine) {
    if (chapter?.interact(q)) return true;
    if (q.action === 'nb-gate') { show.talk('hero', '先把城里的事办完吧。'); return true; }
    if (q.action === 'nb-empty') { show.talk('hero', '先找下一张单子。'); return true; }
    if (q.action === 'nb-finn') { show.talk('hero', T.met ? '先跟诺拉去见梅芙。' : '我去金狮问问。芬恩，铺子交给你了。'); return true; }
    if (q.action === 'nb-lamp') { show.talk('hero', '绿灯亮着，里头有人在算账。'); return true; }
    if (q.action === 'nb-counter') { show.talk('hero', '台面空着，一张单子也没有。'); return true; }
    if (G.interact(q)) return true;
    return sc0(q, engine);
  }
  const sc0 = (q, e) => scenery.interact(q, e);

  /* ---------- things painted on the ground layer and above everyone ---------- */
  function ground(where, g, t) {
    if (exploring()) chapter.road.paint?.(where,g,t);
    if (where === 'shop' && T.hooks) { prop(g, 'hooks', 249, 173); if (T.ticket) prop(g, 'ticket', 258, 181); }
    if (where === 'capital') { sign(g, T.sign); if (T.door > 0) doorway(g, T.door); G.ground(where, g); }
  }
  function sign(g, tilt) {
    if (!sign.c) { const c = document.createElement('canvas'); c.width = 66; c.height = 22; const q = c.getContext('2d'), r = (x, y, w, h, k) => { q.fillStyle = k; q.fillRect(x, y, w, h); }; r(0, 0, 66, 22, '#2a1620'); r(1, 1, 64, 20, '#9c6238'); r(1, 1, 64, 2, '#c98f5a'); r(1, 18, 64, 3, '#6d4027'); for (const [x, y, w] of [[5, 6, 12], [40, 5, 14], [22, 9, 10], [46, 12, 9], [8, 14, 9]]) r(x, y, w, 1, '#8a5530'); inkText(q, '七号铺', 33, 15, '#ffe7ae'); for (const x of [4, 60]) r(x, 4, 2, 2, '#e4e9f2'); if (document.fonts.check('12px PX', '七号铺')) sign.c = c; else sign.tmp = c; }
    const c = sign.c || sign.tmp; g.save(); g.translate(...SIGN); g.rotate(tilt); g.drawImage(c, -5, -5); g.restore();
  }
  // 两扇门往里开：里面是炉火映着的暗处，门板贴在两边只看得到边。k 是开到几成
  const edge = u => [Math.round(lerp(DOORWAY[0][1], DOORWAY[1][1], u)), Math.round(lerp(DOORWAY[3][1], DOORWAY[2][1], u))];
  function doorway(g, k) {
    const x0 = DOORWAY[0][0], x1 = DOORWAY[1][0], n = x1 - x0, half = 34 / n, w = Math.max(4, Math.round(33 * (1 - k * 0.8)));
    if (!doorway.c) {        // 门里一眼看见的：炉口、铁砧、挂着的钳子和一条照亮的地板
      const c = doorway.c = document.createElement('canvas'); c.width = n; c.height = 124; const q = c.getContext('2d'), r = (k, x, y, w, h) => { q.fillStyle = k; q.fillRect(x, y, w, h); };
      r('#33202c', 0, 0, n, 124); q.translate(0, 7); r('#4a2f36', 0, 30, n, 3); r('#241621', 0, 33, n, 2); for (const x of [40, 47, 54]) { r('#5e5a68', x, 35, 2, 15); r('#7d7a88', x, 35, 1, 15); r('#5e5a68', x - 1, 50, 4, 3); }
      r('#4d3b40', 6, 38, 27, 46); r('#665056', 6, 38, 27, 3); for (const [x, y] of [[8, 47], [18, 45], [27, 48], [7, 62], [28, 64]]) r('#3a2a30', x, y, 5, 1); r('#1d0f14', 11, 53, 17, 27); r('#c4481e', 12, 60, 15, 20); r('#ff8a2c', 14, 64, 11, 16); r('#ffc858', 16, 69, 7, 11); r('#fff2b8', 18, 74, 3, 6);
      r('#54332c', 0, 84, n, 34); for (const y of [90, 98, 108]) r('#3d241f', 0, y, n, 1); r('#8a5230', 8, 85, 26, 5); r('#a3623a', 5, 91, 36, 7); r('#96582f', 3, 99, 46, 9); r('#7d4a30', 0, 109, 56, 9);
      r('#18101a', 40, 66, 20, 6); r('#18101a', 37, 67, 4, 3); r('#18101a', 45, 72, 10, 5); r('#2a1a1e', 43, 77, 14, 12); r('#8d8796', 41, 66, 17, 1); r('#c4703c', 40, 67, 1, 4); r('#6b3d28', 43, 78, 2, 11);
    }
    for (let i = 0; i < n; i++) { const [a, b] = edge(i / n); g.fillStyle = '#3a1f22'; g.fillRect(x0 + i, a, 1, b - a); if (doorway.c) g.drawImage(doorway.c, i, 0, 1, b - a, x0 + i, a, 1, b - a); }
    for (const s of [0, 1]) for (let i = 0; i < w; i++) { const x = s ? x1 - 1 - i : x0 + i, u = (x - x0) / n, v = i / w, [a, b] = edge(u), in_ = Math.round(v * 7 * k); g.fillStyle = v > 0.94 || i === 0 ? '#1f1018' : v < 0.2 ? '#7a4a36' : s ? '#4c2c26' : '#5a3428'; g.fillRect(x, a + in_, 1, b - a - in_ * 2); if (!s && k < 0.6 && v > 0.2 && v < 0.8) { g.fillStyle = '#d8763a'; g.fillRect(x, a + in_ + 12, 1, 44); } if (v > 0.72 && v < 0.9) { g.fillStyle = '#9aa4b2'; g.fillRect(x, a + 52, 1, 4); } }
  }
  // 人还在门洞里：只从门框里露出来，门楣、门柱挡在前面
  const indoors = g => { g.beginPath(); g.moveTo(DOORWAY[0][0], DOORWAY[0][1]); g.lineTo(...DOORWAY[1]); g.lineTo(DOORWAY[2][0], 420); g.lineTo(DOORWAY[3][0], 420); };
  // 跨门槛：从屋里走到台阶上，或反过来。踩过门槛那一步才换前后
  async function cross(s, a, out, more = [], speed = 78) { const { sill, step } = POST; if (out) { a.at('capital', sill[0], sill[1] - 9); a.clip = indoors; const p = a.go([step, ...more], { speed }); await s.until(() => a.y > sill[1] + 9); a.clip = null; return p; } await a.go([...more, step], { speed }); a.clip = indoors; await a.go([[sill[0], sill[1] - 9]], { speed }); a.on = false; a.clip = null; }
  function air(where, g, t) {
    if (T.sparks?.length) for (const p of T.sparks) { g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
  }
  const HAMMER = g => prop(g, 'hammer', 0, 4);
  function burst(x, y, n = 9, cols = ['#ffe08a', '#ffffff', '#ff9a3c']) { T.sparks ||= []; for (let i = 0; i < n; i++) T.sparks.push({ x, y, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 70, l: 0.5 + Math.random() * 0.3, s: 1 + (i % 2), c: cols[i % cols.length] }); if (!T.dust) { T.dust = true; show.until(dt => { for (const p of T.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.l -= dt; } T.sparks = T.sparks.filter(p => p.l > 0); if (!T.sparks.length) T.dust = false; return !T.sparks.length; }); } }

  /* ---------- B01 to B04 ---------- */
  async function sceneB() {
    T.hooks = true; T.ticket = true; T.sign = 0.19; T.door = 0;
    A.finn.at('shop', 262, 288).turn('side', 1); A.bran.at('shop', 210, 418).turn('side', -1); show.put(240, 366); show.face('up', 1); show.look({ face: 'calm' });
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
      s.say('掌柜的，那明天……咱们给谁打呀？', FINN('oh'), 1.2).catch(() => {}); await s.wait(0.5); A.bran.turn('up'); await s.until(() => !s.st.typing); A.bran.turn('side', 1); A.bran.face = { brow: 'up', eyes: 'calm', mouth: 'corner' }; await s.wait(1.5); await s.until(() => !s.st.speaking); s.hush();
      A.bran.face = null; A.bran.go([[204, 498], [212, 534]], { speed: 84 }); await s.wait(0.55); A.finn.face = 'calm'; s.walk([[206, 420], [204, 452]], { speed: 0.7 }); await s.wait(0.35); await s.cover();

      /* B02 布兰站稳了才敲；敲在近景里，手、锤、钉一个画面看全 */
      const M = show.moves, bran = A.bran, finn = A.finn, me = show.me, near = [186, 296], wideAt = [196, 330];
      A.finn.over = null; finn.on = false; show.enter('capital', 256, 388); bran.at('capital', ...POST.bran).turn('up'); show.face('side', -1); show.look({ face: { brow: 'calm', eyes: 'up', mouth: 'calm' } }); T.wagon = null;
      const up = { hand: [22, -94], side: 'R', hold: HAMMER, angle: -0.5 }; M.set(bran, up); show.shot(w => (w ? [186, 262] : near), { cut: true }); await s.wait(0.12); await s.reveal(); await s.wait(0.55);
      await s.insert(signUp, async p => {
        p.tilt = 0.12; p.deep = 1; p.raise = 0.4; await s.wait(0.35); const tilt = [0.07, 0.028, 0], deep = [0.62, 0.3, 0];
        for (let i = 0; i < 3; i++) {
          await s.run(0.26, k => { p.raise = lerp(0.4, 1, ease(k)); }); await s.wait(0.06); await s.run(0.08, k => { p.raise = 1 - k * k; });
          const a = p.tilt, d = p.deep; p.hit = show.time; snd.nail(); s.run(0.07, k => { p.tilt = lerp(a, tilt[i], k); p.deep = lerp(d, deep[i], k); }); await s.wait(0.13); await s.run(0.18, k => { p.raise = 0.4 * ease(k); });
        }
        T.sign = 0; await s.wait(0.5);
      });
      // 全景接回来：锤子还在他手里，先放下，再转身
      show.look({ face: { eyes: 'calm', mouth: 'smile' } }); await s.wait(0.3); await M.act(bran, 'touch', { to: [bran.x + 27, bran.y - 29], hold: HAMMER, angle: 0.5, side: 'R', stay: true }); wagonIn();
      bran.turn('down'); M.set(bran, { hand: 'rest', side: 'R', hold: HAMMER, angle: 2.7 }); show.shot(w => (w ? [T.wagon ? clamp(T.wagon.x, 150, 300) : 200, 362] : [204, 366]), { rate: 3 }); await s.wait(0.25); show.face('down'); show.look({ face: { eyes: 'left', brow: 'up', mouth: 'calm' } });
      bran.face = { brow: 'up', eyes: 'right', mouth: 'corner' }; M.act(bran, 'point', { to: [bran.x + 46, bran.y - 40], hold: HAMMER, angle: 2.5, stay: true }).catch(() => {});
      await s.say('想有个准头？看见那头金狮了吗？', BRAN(bran.face), 1); show.look({ face: 'calm' }); await M.act(bran, 'touch', { to: [bran.x + 27, bran.y - 29], angle: 2.7, stay: true });
      bran.face = { brow: 'calm', eyes: 'calm', mouth: 'grin' }; await s.say('我们驮队每个月都去那儿订剑。入了会，才能接这批活。', BRAN('grin'), 1.2);

      /* B03 还锤子，让开门，芬恩整个人走出来 */
      if (T.wagon) T.wagon.go = true; s.hush(); show.shot(w => (w ? [190, 326] : wideAt), { rate: 3 }); show.face('side', -1); await s.walk([[222, 372]], { speed: 0.5 }); show.face('side', -1); show.look({ face: 'calm' });
      bran.face = null; bran.turn('side', 1); M.set(bran, { hand: 'chest', hold: HAMMER, angle: 0.4 }); await M.hand(bran, me, HAMMER, { angle: 0.5, turn: 0.5, on: { swap: () => snd.snug() } }); await M.act(me, 'tuck', { on: { gone: () => { me.fx.hold = null; } } });
      // 掌柜先退开，布兰才有路下台阶；两个人都站定了，门前是空的
      await s.walk([[206, 418], POST.boss], { speed: 0.62 }); show.face('side', 1); bran.go([[204, 374], [238, 396], POST.aside], { speed: 88 }).then(() => bran.turn('side', -1)).catch(() => {}); await s.until(() => !bran.path); await s.wait(0.25);
      M.act(bran, 'point', { to: [bran.x + 40, bran.y - 74], side: 'R', stay: true }).catch(() => {}); bran.turn('side', 1); show.shot([968, 168], { cut: true, side: 'front' });
      s.line('沿街往右，广场上挂这面旗的就是。', BRAN('calm')); await s.until(() => !s.st.typing); await s.wait(calm ? 1.4 : 1.1);
      if (s.st.speaking) await s.until(() => !s.st.speaking || s.tapped());
      show.shot(w => (w ? [200, 326] : wideAt), { cut: true }); M.set(bran, null); bran.turn('side', -1); s.hush(); await s.wait(0.2);
      snd.paper(); show.face('up'); await s.run(calm ? 0.05 : 0.3, k => { T.door = ease(k); }); finn.solid = false; finn.r = 17; finn.face = { brow: 'calm', eyes: 'calm', mouth: 'calm' }; await cross(s, finn, true, [[182, 354], POST.finn]); show.face('side', 1);
      // 先看招牌，再看掌柜
      finn.turn('side', -1); await M.act(finn, 'lookUp', { stay: true }); s.say('入会找会长格雷文。', BRAN('calm'), 0.9).catch(() => {}); await s.wait(0.5); await M.rest(finn); await s.until(() => !s.st.typing); await s.wait(1.2); if (s.st.speaking) await s.until(() => !s.st.speaking); finn.turn('down'); finn.face = { eyes: 'left' };
      await s.say('那我看铺，你去问问？', FINN('calm'), 1.1); s.hush(); await M.act(me, 'nod');
      // 布兰沿街走，芬恩先回铺，门口空了掌柜才走
      M.act(bran, 'wave', { side: 'R' }).catch(() => {}); await s.wait(calm ? 0.4 : 0.95); bran.go([[330, 420], [430, 440], [500, 470]], { speed: 104 }); await s.wait(0.35); finn.face = null; await cross(s, finn, false, [[182, 354]]);
      await s.walk([[136, 396], [POST.street[0], POST.street[1] + 12]], { speed: 0.62 }); show.face('up'); await s.wait(0.1); await inside(s); snd.paper(); await s.run(calm ? 0.05 : 0.28, k => { T.door = 1 - ease(k); }); T.door = 0; bran.on = false; show.shot(w => (w ? [270, 292] : [186, 372]), { rate: 2.2 });

      /* B04 */
      snd.clang(false, 0.2); await s.run(calm ? 0.2 : 0.5, k => { show.dim({ x: 146, y: 280, r: 70, a: 0.62 * ease(k) }); }); s.st.el.classList.add('silent');
      await cardUp(s); await s.cover(0.24);
      // 进屋这一头：从门口接着往里走两步，芬恩在前头往柜台去
      show.dim(null); show.look(null); show.shot(null, { cut: true }); T.ticket = false; show.enter('shop', 214, 526); show.face('up'); await s.wait(0.06); await s.reveal(0.26); await s.walk([[214, 494]], { speed: 0.6 }); await s.wait(0.15); show.face('down');
    }, skipped => {
      // Always the same end: inside by the door, sign straight, goal on the slip, and only one first card.
      T.wagon = null; show.moves.clear(); for (const a of [A.bran, A.finn]) { a.fx = null; a.clip = null; } show.look({ gone: false }); show.look(null); show.actors.get('double') && (show.actors.get('double').on = false); T.door = 0; T.sign = 0; T.hooks = true; T.ticket = false; show.dim(null); show.things.length = 0; A.bran.on = false; A.bran.arm = null; A.bran.sprite = null; A.finn.on = false; A.finn.over = null; A.finn.solid = true; A.finn.r = 17; A.finn.face = null;
      show.shot(null, { cut: true }); show.enter('shop', 214, 494); show.face('down'); T.phase = 'walk'; T.skippedB = !!skipped; T.card = 1; setGoal(GOAL.guild);
    });
    sealAway(); if (!T.line) { T.line = true; await show.wait(0.5); if (show.area === 'shop') finnSays('蓝底的那面，别跑去卖布的了。'); }
  }
  // 掌柜自己跨门槛：门里没有地板，换一个一模一样的替身走最后几步，走进去就收
  async function inside(s) { const m = show.me, d = show.actor('double', { who: m.who, pack: 'people', solid: false, on: false }); d.at('capital', m.x, m.y).turn('up'); show.look({ gone: true }); show.put(1300, 480); await cross(s, d, false, [], 74); }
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
  /* close view of the sign: the arm, the hammer and the nail in one picture */
  function signUp(g, p) {
    close(g, 'bg_hooks', 0, 0); const AT = [22, 82], EL = [292, 264], w = p.tilt, c = Math.cos(w), n = Math.sin(w), nail = [AT[0] + 192 * c, AT[1] + 192 * n], out = [0.86, -0.51], since = show.time - (p.hit ?? -9), jolt = since < 0.09 && !calm ? 1 : 0;
    g.save(); g.translate(AT[0], AT[1] + jolt); g.rotate(w); close(g, 'sign_big', 0, 0); g.restore();
    // 钉子斜着露在外面，敲一下短一截
    const L = 3 + p.deep * 19, tip = [nail[0] + out[0] * L, nail[1] + out[1] * L]; for (const [k, r] of [['#2a1620', 6], ['#8d98a6', 4], ['#dfe7ee', 1.6]]) { g.fillStyle = k; for (let i = 0; i <= L; i += 0.5) g.fillRect(Math.round(nail[0] + out[0] * i - r / 2 - (r < 2 ? 1 : 0)), Math.round(nail[1] + out[1] * i - r / 2 - (r < 2 ? 1 : 0)), Math.ceil(r), Math.ceil(r)); }
    g.save(); g.translate(...tip.map(Math.round)); g.rotate(Math.atan2(out[1], out[0])); g.fillStyle = '#2a1620'; g.fillRect(-3, -8, 6, 16); g.fillStyle = '#aab4c0'; g.fillRect(-2, -7, 4, 14); g.fillStyle = '#eef4f8'; g.fillRect(-2, -7, 4, 4); g.restore();
    // 锤面正好停在钉帽上：转轴在肘，角度按钉帽现在的位置算
    const dx = tip[0] - EL[0], dy = tip[1] - EL[1], d = Math.hypot(dx, dy), k = d / 196, a = Math.atan2(dx, -dy) + 27 / 196 + p.raise * 0.27; g.save(); g.translate(EL[0] + dx / d * (d - 196) * 1, EL[1] + dy / d * (d - 196)); g.rotate(a); close(g, 'bran_swing', 0, 0); g.restore();
    if (since < 0.16) { g.fillStyle = since < 0.07 ? '#fffbe0' : '#ffd070'; const r = 10 + since * 150; for (let i = 0; i < 7; i++) { const q = 0.5 + i * 0.62; if (Math.abs(Math.cos(q)) + Math.abs(Math.sin(q)) > 0) { const m = 2 + (i % 2) * 2; g.fillRect(Math.round(tip[0] - 6 + Math.cos(q) * r), Math.round(tip[1] + 2 + Math.sin(q) * r), m, m); } } }
  }
  /* the caravan, close to us */
  function wagonIn() {
    const w = T.wagon = { x: -190, v: 150, go: false }; const horse = { area: 'capital', x: 0, y: 502, r: 58, top: 140, draw: (g, x, y) => prop(g, 'horse' + Math.floor((w.x / 52 * 8 % 8 + 8) % 8), x, y) };
    const car = { area: 'capital', x: 0, y: 502, r: 82, top: 160, draw(g, x, y, t) { const j = Math.abs(w.v) > 20 && !calm && Math.sin(t * 17) > 0.6 ? 1 : 0; g.fillStyle = '#2a1620'; for (let i = 0; i < 60; i++) g.fillRect(x + 84 + i, y - 62 + j - Math.round(i * 0.34) + Math.round(Math.sin(i / 60 * 3.14) * 7), 1, 1); prop(g, 'wagon', x, y - j); for (const a of [-50, 52]) prop(g, 'wheel' + Math.floor(((w.x / 4.5) % 4 + 4) % 4), x + a, y - 22); } };
    show.things.push(car, horse); let beat = Math.floor(w.x / 26);
    show.until(dt => { if (T.wagon !== w) return true; const want = w.go ? 120 : w.x < 40 ? 150 : w.x < 178 ? Math.max(9, (182 - w.x) * 1.5) : 6; w.v += (want - w.v) * (1 - Math.exp(-dt * 3)); w.x += w.v * dt; car.x = w.x; horse.x = w.x + 170; const phase = Math.floor(w.x / 26); if (phase !== beat) { beat = phase; snd.wagon(w.v, w.x); } if (w.x > 620) { show.things.length = 0; T.wagon = null; return true; } return false; });
  }

  /* ---------- walking on ---------- */
  function entered(where) {
    T.visits = (T.visits || 0) + 1;
    if (exploring()) {
      for (const k of ['greven','old','trader','nora','maeve','guestA','guestB','finn','eileen','bran']) A[k].on=false;
      show.things.length=0;
    } else G.entered(where);
    chapter?.entered(where);
  }
  function openNote() { if (show.held || show.locked) return;
    snd.journal();
    if (exploring()) { chapter.road.journal(); return; }
    show.held = true; const past = ['布兰的双手重剑，已交。', '布兰说：他们驮队每个月都去金狮订剑，入了会才能接。', ...G.notes(), ...(chapter?.notes() || [])]; notePage({ goal: T.goal || (chapter?.active() ? '已收到街灯公会的邀请' : ''), story: past, onCard: () => { chapterCard({ calm, again: true }).then(() => { show.held = false; }); }, onClose: () => { show.held = false; } }); }
  function setQuiet(q) { quiet = q; document.body.classList.toggle('nb-quiet', q); }

  // A05 on its own: the formal opening from the door to the crate on the boards, at normal speed and then four times slower.
  async function crateShow() { show.held = true; await loadScenes({ shop, street: [street0, street1] }); const once = slow => new Promise(done => playOpening({ gender: S().smith.gender, short: true, crateOnly: true, slow, onDone: done })); for (;;) { await once(1); await once(4); const again = await new Promise(done => lastPage({ title: '布兰抱箱', text: ['先常速，再放慢四倍。'], onAgain: () => done(true), onStay: () => done(false), stay: '回扉页' })); if (!again) { location.reload(); return; } } }

  // 动作库总览：三个人把每个常用动作做一遍，先正面，再侧身、背面
  async function movesShow() {
    const M = show.moves, all = [A.finn, A.bran, show.me]; T.sign = 0;
    await show.play('动作总览', async s => {
      s.wipe = 1; show.enter('capital', 286, 402); A.finn.at('capital', 124, 402); A.bran.at('capital', 204, 402); show.shot([204, 352], { cut: true }); await s.wait(0.1); await s.reveal();
      for (const dir of query.get('dir') ? [query.get('dir')] : ['down', 'side', 'up']) for (const [name, m] of Object.entries(MOVES)) {
        A.finn.turn(dir, -1); A.bran.turn(dir, -1); show.face(dir, -1); s.line(`${{ down: '正面', side: '侧身', up: '背面' }[dir]} · ${m.zh}`, { id: 'finn', name, face: 'calm' }); T.move = name + '_' + dir;
        await Promise.all(all.map(a => M.act(a, name, { times: m.beat ? 2 : 1, stay: true, ...(['give', 'take', 'strike'].includes(name) ? { hold: HAMMER, angle: -0.4 } : { hold: null }) }))); await s.wait(0.3); for (const a of all) M.set(a, null); await s.wait(0.12);
      }
    }, () => { for (const a of all) { M.clear(a); if (a !== show.me) a.on = false; } show.shot(null, { cut: true }); show.put(204, 402); T.phase = 'walk'; });
  }

  async function begin(resumePart) {
    show.held = true; document.getElementById('btn-dock-notebook').addEventListener('click', e => { e.stopImmediatePropagation(); openNote(); }, true);
    if (chapter) document.getElementById('btn-dock-map')?.addEventListener('click', e => {
      if (['overworld', 'mine'].includes(show.area)) return;
      e.stopImmediatePropagation();
      if (show.held || show.locked) return;
      snd.page();
      show.held = true;
      cityMap(S().location, T, () => { show.held = false; }, exploring() ? chapter.road.goal() : null);
    }, true);
    tag = createTag({ onOpen: openNote }); await Promise.all([chapter?.ready(), artReady(), peopleReady(), document.fonts.load('12px PX', '第一章下一把剑申请入会铺')]); T.ready = true;
    const parts = { list: [['walk', '直接出门'], ['c', '金狮大厅'], ['d', '台阶到喷泉'], ['e', '绿灯侧门'], ['a05', '布兰抱箱'], ['moves', '动作总览']] };
    const start = k => { if (k === 'a05') { crateShow(); return; } show.held = false; T.hooks = true; if (k === 'b') { sceneB(); return; } if (k === 'moves') { movesShow(); return; } T.sign = 0; T.card = 1; T.phase = 'walk'; show.put(214, 494); show.face('down'); if (!resumePart || k === 'walk') setGoal(GOAL.guild); G.jump(k); };
    if (resumePart && chapter?.restore()) {
      if (exploring()) entered(show.area);
      return;
    }
    if (resumePart) { start(resumePart); return; }
    if (query.get('part')) { setQuiet(quiet); start(query.get('part')); } else titlePage({ quiet, onStart: q => { setQuiet(q); start('b'); }, onPart: { ...parts, run: (k, q) => { setQuiet(q); start(k); } } });
  }
  return { seed, join, begin, T, A, exploring, outside: () => { if (exploring()) chapter.road.update(); } };
}
