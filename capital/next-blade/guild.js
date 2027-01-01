// The queue at the golden lion, Nora on the steps, the walk along the river and Maeve's table.
import { snd } from '../forge/sound.js';
import { FOLK, onStairs, sideOf } from '../market/play/scene.js';
import { patrolPoint } from '../space.js';
import { clamp, close, ease, lerp, prop } from './show.js';
import { lastPage } from './ui.js';
import { riverWalk as WAY } from './street-trail.js';

const HALL = 'royal-hall', LAMP = 'lamp-backroom';
// 拱门这一段只容一个人过。YIELD 是诺拉退出来让路的地方
const PASS = p => p.x > 1158 && p.x < 1264 && p.y > 290 && p.y < 476, YIELD = [1254, 462];
// 绿灯侧门：KNOCK 敲门站的位置，SILL 门槛，IN 是进屋后她等人的地方（后屋坐标）。门板在街上的四个角
const KNOCK = [1822, 190], SILL = [1828, 178], APPROACH = [1836, 193], STAND = [[1718, 221], [1886, 211], [1826, 246]], IN = [226, 264], LEAF = [[1808, 76], [1846, 68], [1846, 165], [1808, 172]];
const FOUNTAIN = [1202, 590];
const LEN = WAY.reduce((o, p, i) => [...o, i ? o[i - 1] + Math.hypot(p[0] - WAY[i - 1][0], p[1] - WAY[i - 1][1]) : 0], []);
const along = (x, y) => { let best = 1e9, s = 0; for (let i = 0; i < WAY.length - 1; i++) { const [ax, ay] = WAY[i], [bx, by] = WAY[i + 1], n = (bx - ax) ** 2 + (by - ay) ** 2, u = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / n, 0, 1), d = Math.hypot(ax + u * (bx - ax) - x, ay + u * (by - ay) - y); if (d < best) { best = d; s = LEN[i] + u * Math.sqrt(n); } } return s; };
const pt = s => { let i = 1; while (i < WAY.length - 1 && LEN[i] < s) i++; const u = clamp((s - LEN[i - 1]) / (LEN[i] - LEN[i - 1]), 0, 1), [a, b] = [WAY[i - 1], WAY[i]]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
const rest = s => WAY.filter((p, i) => LEN[i] > s + 4).map(p => [...p]);

export function createGuild(show, T, { A, calm, setGoal, HERO, GOAL, checkpoint, onTrial }) {
  const add = (id, o) => (A[id] = show.actor(id, { on: false, ...o })); let lead = null;
  add('greven', { who: 'greven', pack: 'crew', label: '格雷文', r: 20 }); add('old', { who: 'old', label: '老铁匠', r: 23, stride: 58 }); add('trader', { who: 'trader', label: '粮商', r: 21 }); add('nora', { who: 'nora', label: '诺拉', r: 19 }); add('maeve', { who: 'maeve', pack: 'crew', label: '梅芙', r: 19 });
  add('guestA', { who: 'patron', pack: 'town', r: 20 }); add('guestB', { who: 'shopper', pack: 'town', r: 20 });
  // 卫兵、文书和巡逻的艾琳照旧走自己的，剧情里的人绕开他们
  show.bystanders = where => (where !== 'capital' ? [] : [...FOLK.filter(q => q.side === 'front' && q.id !== 'nora').map(q => ({ x: q.at[0], y: q.at[1] })), ...(show.engine?.cityPatrol && !show.stage.hidePatrol() ? [patrolPoint(show.engine)] : [])]);
  const face = (id, name, pack, frame) => v => ({ id, name, face: v || '', picture: show.portrait(pack, frame + (v ? '_' + v : '')) });
  const GREVEN = v => ({ id: 'greven', name: '格雷文', face: v || 'look', picture: show.portrait('crew', 'greven_' + (v || 'look')) }), OLD = face('old', '老铁匠', 'cast', 'old'), NORA = face('nora', '诺拉', 'cast', 'nora'), MAEVE = v => ({ id: 'maeve', name: '梅芙', face: v || 'greet', picture: show.portrait('crew', 'maeve_' + (v || 'greet')) });
  const M = show.moves;
  const pose = (a, sprite, flip = false) => { a.gait.stop(); a.sprite = sprite; a.flip = flip; };

  /* ---------- who is where ---------- */
  function setHall() {
    const done = T.queue === 'done'; A.greven.at(HALL, 285.6, 418); pose(A.greven, done ? 'greven_look' : 'greven_write0'); A.greven.busy = !done; A.greven.dy = 0;
    if (done) { A.old.on = false; A.trader.at(HALL, 257, 471); pose(A.trader, 'trader', true); } else { A.old.at(HALL, 257, 471).turn('up'); A.trader.at(HALL, 430, 540).turn('side', -1); }
  }
  function setLamp() {
    if (T.table === 'done') { T.ledger = 'shut'; show.things.length = 0; T.stool = thing('stool', 179, 263, 14); T.bag = thing('flour', 212, 207, 0); onTable(() => 'ledger_shut', 128, 214); onTable(() => 'orders', 152, 212); A.maeve.pack = 'cast'; A.maeve.at(LAMP, 196, 228).turn('side', -1); return; }
    A.maeve.pack = 'crew'; A.maeve.at(LAMP, 111, 227.6); pose(A.maeve, 'maeve_sweep0'); T.ledger = 'open'; show.things.length = 0; T.stool = thing('stool', 194, 238, 14); T.bag = thing('flour', 194, 238.2, 0, 24); onTable(() => (T.ledger === 'open' ? 'ledger_open' : 'ledger_shut'), 128, 214);
  }
  const thing = (name, x, y, r, lift = 0) => { const o = { area: LAMP, x, y, r, top: 40, lift, solid: r > 0, body: 14, draw: (g, px, py) => prop(g, name, px, py - Math.round(o.lift)) }; show.things.push(o); return o; };
  function entered(where) {
    if (where === HALL) setHall(); else for (const k of ['greven', 'old', 'trader']) A[k].on = false;
    if (where === LAMP) setLamp(); else A.maeve.on = false;
    if (where !== 'capital') A.guestA.on = A.guestB.on = false; if (where === 'capital' && T.phase === 'rejected') sceneS(); if (where === LAMP && T.phase === 'nora') sceneE();
  }
  const hide = where => (where === HALL ? ['格雷文', '粮商'] : where === LAMP ? ['梅芙'] : null);
  function offer(q) {
    const area = show.area;
    if (area === HALL) { if (q.id === 'greven') return T.phase === 'walk' ? { ...q, label: '申请加入金狮公会', action: 'nb-apply' } : { ...q, label: '问问格雷文', action: 'nb-closed' }; if (q.id === 'trader' || q.key === 'trader') return null; return q; }
    if (area === LAMP && q.id === 'maeve') return { ...q, label: '和梅芙说话', action: 'nb-maeve' };
    if (area === 'capital' && q.id === 'lamp-door' && T.phase === 'nora') return lead?.at === 'in' ? { ...q, label: '跟诺拉进去' } : { ...q, label: '敲后屋的门', action: 'nb-wait' };
    return undefined;
  }
  function interact(q) {
    if (q.action === 'nb-wait') { show.talk('hero', '等诺拉来敲，这门她熟。', 2.4); return true; }
    if (q.action === 'nb-apply') { sceneC(); return true; }
    if (q.action === 'nb-closed') { show.talk('greven', '这次不收。下一位。'); return true; }
    if (q.action === 'nb-maeve') { show.talk('maeve', T.table === 'done' ? '不急，料在这儿，跑不了。' : '等我把这笔面粉账算完。'); return true; }
    return false;
  }
  function each(dt) {
    const m = show.me; if (show.locked) return;
    if (T.phase === 'walk' && show.area === HALL && A.old.on && (Math.hypot(m.x - 318, (m.y - 489) * 1.5) < 62 || Math.hypot(m.x - 257, (m.y - 471) * 1.5) < 84)) sceneC();
    if (T.phase === 'steps' && show.area === 'capital') lonely(dt);
    if (T.phase === 'nora' && show.area === 'capital' && lead) guide(dt);
    if (A.greven.on && A.greven.busy) { const k = (show.time * 1.6) % 6; A.greven.sprite = k < 4 && Math.floor(k * 2) % 2 ? 'greven_write1' : 'greven_write0'; }
  }
  // Lies on the table: sorted just in front of its edge, so whoever stands there covers it.
  const onTable = (name, x, y) => show.things.push({ area: LAMP, x, y: 262.5, r: 0, top: 60, solid: false, draw: (g, px, py) => prop(g, name(), px, py - 262.5 + y) });
  const notes = () => [...(T.queue === 'done' ? ['格雷文没收我：没交过整批货，不敢把车队交给我。'] : []), ...(T.met ? ['诺拉说，街灯公会的梅芙今早要找铁匠，只做一把。'] : []), ...(T.table === 'done' ? ['梅芙给一把剑的料，给巡防队的艾琳打。单手使，左手要举盾。哈克验过，就请我入会。'] : [])];

  /* ---------- C: one is known, one is not, one is next ---------- */
  function desk(g, p) {
    if (p.act === 'coat') { close(g, 'bg_coat', 0, 0); close(g, 'stack', p.sx, p.sy); if (p.over < 0.5) close(g, 'old_palm', p.hx, p.hy, true); close(g, 'coat_pocket', 235, 112); if (p.flap > 0) close(g, 'coat_flap', lerp(352, 214, p.flap), 30); if (p.over >= 0.5) close(g, 'old_palm', p.hx, p.hy, true); return; }
    close(g, 'bg_desk', 0, 0); close(g, 'plaque', 303, 158);
    if (p.act === 'give') { const x = lerp(196, 158, p.push), y = lerp(-34, 104, p.push) + p.take * 170; close(g, 'old_palm', x - 4, lerp(330, 146, p.palm) + p.take * 170); close(g, 'stack', x, y); if (p.push > 0) close(g, 'greven_push', x + 6 + p.away * 40, y - 28 - p.away * 190); return; }
    if (p.act === 'ledger') { close(g, 'book_shut', 104, 66); const u = 1 - p.in; close(g, 'grain_book', 196 + u * 30, 140 + u * 190); close(g, 'trader_rest', 204 + u * 30 + p.off * 26, 190 + u * 190 + p.off * 130); return; }
    close(g, p.shut > 0.5 ? 'book_shut' : 'book_open', 104, 74 - (p.shut > 0 && p.shut < 1 ? 5 : 0));
    if (p.leaf > 0 && p.leaf < 1) close(g, 'leaf' + Math.min(2, Math.floor(p.leaf * 3)), 104, 74); if (p.turn > 0) close(g, 'greven_turn', lerp(150, 58, p.leaf) + 8, lerp(-80, 62, p.turn) + Math.sin(p.leaf * 3.14) * -14);
    close(g, 'stack', 262 + p.back * 6, 78 - p.back * 134); if (p.reach > 0) close(g, 'greven_push', 268 + p.back * 6, lerp(-90, 50, p.reach) - p.back * 134);
    if (p.hand > 0) { const w = calm ? 0 : Math.sin(show.time * 2.4) * 1.4, y = lerp(330, 178, p.hand) + w; close(g, 'hero_palm', 204, y); close(g, 'seal', 192, y - 26); }
  }
  const cHall = w => (w ? [282, 402] : [280, 424]);
  async function sceneC() {
    if (T.phase !== 'walk') return; T.phase = 'queue';
    await show.play('下一位', async s => {
      const { greven, old, trader } = A; greven.busy = false; show.shot(cHall, { rate: 3.4 });
      pose(greven, 'greven_look'); await s.goto(318, 489, { speed: 0.66 }); show.face('side', -1); trader.go(show.way(trader, 377, 508), { speed: 92 });
      s.run(0.35, k => { greven.dy = -Math.round(5 * ease(k)); }); await s.say('上回那八把，车队一把都没退。这批还是你来。', GREVEN(), 0.7); snd.scrape();
      await s.insert(desk, async p => { Object.assign(p, { act: 'give', push: 0, palm: 0, take: 0, away: 0 }); s.hush(); s.run(0.5, k => { p.palm = ease(k); }); await s.wait(0.2); snd.paper(); await s.run(0.62, k => { p.push = ease(k); }); snd.snug(); await s.wait(0.24); await s.run(0.3, k => { p.away = ease(k); }); await s.wait(0.1); await s.run(0.36, k => { p.take = k * k; });
        // 整叠单子塞进怀里的口袋，合上衣襟，拍一下。之后他两手空空
        Object.assign(p, { act: 'coat', sx: 186, sy: 236, hx: 182, hy: 272, flap: 0, over: 0 }); await s.run(0.4, k => { const u = ease(k); p.sx = lerp(186, 266, u); p.sy = lerp(236, 82, u); p.hx = p.sx - 8; p.hy = p.sy + 38; }); await s.wait(0.12); snd.paper();
        await s.run(0.4, k => { const u = ease(k); p.sx = lerp(266, 281, u); p.sy = lerp(82, 130, u); p.hx = lerp(258, 264, u); p.hy = lerp(120, 128, u); }); await s.run(0.24, k => { p.hx = lerp(264, 214, ease(k)); p.hy = lerp(128, 300, k * k); });
        p.over = 1; await s.run(0.26, k => { p.flap = ease(k); }); snd.snug(); await s.run(0.2, k => { p.hx = lerp(214, 250, ease(k)); p.hy = lerp(300, 146, ease(k)); }); await s.run(0.12, k => { p.hy = 146 - Math.sin(k * 3.14) * 10; }); snd.snug(); await s.wait(0.3); });
      pose(old, 'old'); await s.say('老日子，三天后来取。', OLD(), 0.8); s.hush();
      // 他转身看见后面排着的七号，点个头，从队伍后面绕出去
      old.turn('side', 1); await M.act(old, 'nod'); const gone = old.go([[222, 506], [262, 556], [330, 574], [386, 578], [402, 598]], { speed: 86 }).then(() => { old.on = false; }); s.run(0.4, k => { greven.dy = -Math.round(5 * (1 - ease(k))); }); await s.until(() => show.apart(old, { x: 257, y: 471 }) > 60);
      // 位子空了：先看过去，转身，再迈步；走到柜台前站定，才抬头看人
      await M.act(show.me, 'glance'); await s.goto(257, 471, { speed: 0.6 }); await s.wait(0.12); show.face('up'); trader.go(show.way(trader, 318, 489), { speed: 74 }); await s.wait(0.15); await M.act(show.me, 'lookUp'); await s.until(() => !trader.path); await gone;

      await s.say('铁匠街七号，我来申请入会。', HERO('calm'), 0.7); await s.say('七号？你给哪支车队交过整批剑？', GREVEN(), 0.7);
      await s.insert(desk, async p => {
        Object.assign(p, { act: 'ask', shut: 0, leaf: 0, turn: 0, back: 0, reach: 0, hand: 0 }); s.run(0.42, k => { p.hand = ease(k); }); s.run(0.3, k => { p.turn = ease(k); }); const first = s.say('我刚给布兰打过一把。', HERO({ eyes: 'calm', mouth: 'smile', brow: 'calm' }), 0.9);
        await s.wait(0.35); for (let i = 0; i < 2; i++) { snd.paper(); await s.run(0.34, k => { p.leaf = k; }); p.leaf = 0; await s.wait(0.12); } await first;
        const no = s.say('一把。我们一批八把，三天交齐。你没交过这样的活，我不敢把车队交给你。', GREVEN(), 1.1); await s.wait(0.42); await s.run(0.2, k => { p.turn = 1 - k; }); await s.run(0.16, k => { p.shut = k; }); snd.thud();
        await s.run(0.3, k => { p.reach = ease(k); }); snd.paper(); await s.run(0.55, k => { p.back = ease(k); }); p.reach = 0; await no; s.hush(); await s.wait(0.25); await s.run(0.4, k => { p.hand = 1 - ease(k); });
      });
      show.look({ over: null, face: { brow: 'worry', eyes: 'down', mouth: 'press' } }); pose(greven, 'greven_look'); trader.turn('side', -1); await s.say('这次不收。下一位。', GREVEN(), 0.7); s.hush();

      // Shoulder first, then the step aside. Nobody moves up before the place is empty.
      await s.wait(0.25); await M.act(show.me, 'bow', { stay: true }); await M.rest(show.me); show.face('side', -1); await s.wait(0.4); show.look({ face: { brow: 'worry', eyes: 'down', mouth: 'press' } }); await s.goto(212, 500, { speed: 0.46 }); await s.wait(0.12); show.face('side', 1);
      await s.until(() => show.apart(show.me, { x: 257, y: 471 }) >= 60); await trader.go([[257, 471]], { speed: 78, clock: s.until }); pose(trader, 'trader', true);
      await s.insert(desk, async p => { Object.assign(p, { act: 'ledger', in: 0, off: 0 }); await s.run(0.4, k => { p.in = ease(k); }); snd.thud(); await s.wait(0.6); });
      await s.say('早啊，麦价定了？', GREVEN('stow'), 1); s.hush(); await s.wait(0.2); show.face('down'); await s.wait(0.35);
    }, () => {
      const { greven, old, trader } = A; T.queue = 'done'; T.phase = 'rejected'; for (const a of [greven, old, trader]) { a.path = null; M.clear(a); } setHall(); show.put(212, 500); show.face('down'); show.shot(null); setGoal(GOAL.out);
    });
    if (show.area === HALL) show.look({ face: LOW });
  }

  /* ---------- D: someone runs after you ---------- */
  function folder(g, p) { close(g, 'bg_steps', 0, 0); close(g, 'folder_open', 166, 116 + (1 - p.k) * 30); const y = lerp(150, 78, p.slip); if (p.slip > 0) close(g, 'order_one', 218, y); if (p.slip > 0) close(g, 'nora_pinch', 236 - 10, y + 88); if (p.one > 0) close(g, 'nora_point', 92, lerp(330, 168, p.one)); }
  const SEAL = g => prop(g, 'seal', 0, -5);
  // 喊声先到，人还没露面：头像框里是广场上的人影，后面有只手举起来
  const CROWD = (g, k) => { const u = k / 48, r = (f, x, y, w, h) => { g.fillStyle = f; g.fillRect(Math.round(x * u), Math.round(y * u), Math.ceil(w * u), Math.ceil(h * u)); }; r('#3b3a5c', 0, 0, 48, 48); r('#5a5a80', 0, 0, 48, 14); r('#74709a', 0, 12, 48, 2); r('#b9714a', 27, 7, 3, 4); r('#b9714a', 26, 11, 4, 4); r('#8a6a78', 25, 15, 5, 12); r('#7a4a3c', 17, 21, 10, 9); r('#5e3f4a', 15, 30, 15, 18); for (const [x, y] of [[2, 22], [32, 24]]) { r('#262338', x + 2, y, 10, 3); r('#262338', x + 1, y + 2, 12, 8); r('#1f1c30', x - 2, y + 11, 18, 17); } };
  const LOW = { brow: 'worry', eyes: 'down', mouth: 'press' };
  // 门在身后关上。先低着头把台阶走完，别的事都还没发生
  async function sceneS() {
    T.phase = 'steps'; T.walked = 0; T.idle = 0; A.guestA.at('capital', 1286, 486); pose(A.guestA, 'patron'); A.guestB.at('capital', 1322, 452); pose(A.guestB, 'shopper', true); A.old.at('capital', 1000, 604).turn('side', -1);
    await show.play('下台阶', async s => {
      show.face('down'); show.look({ face: LOW }); show.shot(w => { const m = show.me; return w ? [m.x + 20, m.y - 26] : [m.x + 14, m.y - 30]; }, { rate: 2.6 }); snd.thud(); await s.wait(0.5); await M.act(show.me, 'sigh', { face: LOW });
      A.old.go([[880, 640], [700, 640]], { speed: 58 }); await s.walk([[985, 410], [1012, 482], [1034, 522]], { speed: 0.42 }); await s.wait(0.2);
      // 手里还攥着那枚没递出去的炉印
      await M.act(show.me, 'heart', { hold: SEAL, face: LOW, stay: true }); await s.wait(0.9); await M.act(show.me, 'stow', { face: LOW, on: { gone: () => { show.me.fx.hold = null; } } });
    }, () => { M.clear(show.me); if (show.area === 'capital') show.put(1034, 522); show.face('down'); show.shot(null); A.old.on = true; A.old.go([[700, 640]], { speed: 58, clock: show.until }).then(() => { A.old.on = false; }); setGoal(GOAL.square); });
    show.look({ face: LOW });
  }
  // 往喷泉走，走到水边一带就会听见喊声。绕路、往回走也只喊一次，喊的是人，不是地上的一个点
  function lonely(dt) {
    const m = show.me; if (onStairs(m.x, m.y)) { T.last_ = null; return; } if (T.last_) T.walked += Math.hypot(m.x - T.last_[0], m.y - T.last_[1]); T.idle += dt; T.last_ = [m.x, m.y];
    if (Math.hypot(m.x - FOUNTAIN[0], 2 * (m.y - FOUNTAIN[1])) < (m.y > 600 ? 176 : 146) || T.walked > 460 || T.idle > 16 || (m.x > 1130 && m.y < 484) || m.x < 800) sceneD();
  }
  // 诺拉从画面外的人堆里过来：挑一个看不见的起点，再挑主角身边空着的一侧站
  function meet() {
    const m = show.me, half = show.view.vw / 2 + 26, free = (x, y) => show.floor(x, y, 'capital') && !onStairs(x, y) && show.bystanders('capital').every(o => show.apart({ x, y }, o) > 54) && [A.guestA, A.guestB].every(o => show.apart({ x, y }, o) > 54);
    const far = [[1360, 470], [1420, 500], [1470, 470], [1300, 520], [1060, 690], [900, 690], [760, 640], [650, 600]].filter(([x, y]) => show.floor(x, y, 'capital') && Math.abs(x - m.x) > half).sort((a, b) => Math.hypot(a[0] - m.x, a[1] - m.y) + (a[0] < m.x ? 160 : 0) - Math.hypot(b[0] - m.x, b[1] - m.y) - (b[0] < m.x ? 160 : 0))[0] || [1360, 470];
    const d = Math.sign(far[0] - m.x) || 1, near = [[58 * d, 2], [54 * d, 16], [56 * d, -14], [-58 * d, 2], [-54 * d, 16], [30 * d, 34]].map(([x, y]) => [m.x + x, m.y + y]).find(p => free(...p)) || [m.x + 58 * d, m.y]; return { far, near };
  }
  // 沿着去拱门的路往前几步，停在离主角不挤、又看得见的地方
  function ahead(n, m) {
    const s = Math.max(along(n.x, n.y), 6), p = pt(s), off = Math.hypot(p[0] - n.x, p[1] - n.y) > 22, L = [[n.x, n.y], ...(off ? [...show.way(n, ...p), ...rest(s)] : rest(s))]; let best = null;
    for (const len of [56, 72, 90, 110, 140, 170, 200]) { const o = []; let left = len; for (let i = 1; i < L.length && left > 0; i++) { const d = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]), k = Math.min(1, left / (d || 1)); o.push([L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k]); left -= d; } best = o; const e = o.at(-1), k = q => Math.hypot(q[0] - WAY[1][0], q[1] - WAY[1][1]); if (show.apart({ x: e[0], y: e[1] }, m) > 66 && k(e) < Math.max(20, k([m.x, m.y]) - 44)) break; }
    return best;
  }
  async function sceneD() {
    if (T.phase !== 'steps') return; T.phase = 'called'; T.met = true; T.led = null; const n = A.nora, { far, near } = meet();
    await show.play('七号铺！', async s => {
      n.on = false; const m = show.me, d = Math.sign(near[0] - m.x) || 1; show.look({ face: LOW }); await s.wait(0.25);
      const off = { id: 'nora', name: '有人喊', face: 'off', picture: CROWD }; s.line('七号铺！', off); await s.wait(0.35);
      // 先停住，再循着声音转过去
      show.look({ face: { brow: 'up', eyes: 'calm', mouth: 'open' } }); await M.act(show.me, 'startle'); show.face('side', d); show.shot(w => [(m.x + near[0]) / 2 + (w ? 10 : 6), m.y - (w ? 26 : 34)], { rate: 2.4 }); await s.wait(0.5);
      n.at('capital', ...far); n.side = 'front'; n.solid = true; const run = n.go(show.way(n, ...near), { speed: calm ? 260 : 188, run: true, clock: s.until }); await s.until(() => Math.abs(n.x - m.x) < 110 || !n.path);
      // Let the off-screen call finish as Nora approaches, even on a short route.
      if (s.st.speaking) await s.until(() => !s.st.speaking || s.tapped());
      s.hush(); await run; n.turn('side', -d); snd.scrape(); if (!calm) await M.act(n, 'startle', { face: 'calm' });
      const f = d < 0; show.face('side', d); pose(n, 'nora_talk', f); await s.say('我画的那把锤子，你认出来没有？', NORA('grin'), 0.9); pose(n, 'nora_tender', f);
      show.look({ face: 'calm' }); M.act(show.me, 'give', { to: [m.x + 25 * d, m.y - 38], hold: SEAL, face: { brow: 'worry', eyes: 'calm', mouth: 'corner' }, stay: true }); await s.say('铺子找到了。金狮没收我。', HERO({ brow: 'worry', eyes: 'calm', mouth: 'corner' }), 0.8);
      pose(n, 'nora_oh', f); await s.say('你头一家就挑了金狮啊？', NORA('oh'), 0.8); pose(n, 'nora_worry', f); s.hush(); M.act(show.me, 'stow', { face: LOW, on: { gone: () => { show.me.fx.hold = null; } } }); await s.wait(0.45); pose(n, 'nora_think', f); await s.wait(0.4);
      await s.insert(folder, async p => { Object.assign(p, { slip: 0, one: 0 }); snd.paper(); await s.run(0.4, k => { p.slip = ease(k); }); const line = s.say('巧了，街灯公会的梅芙今早让我找个铁匠。只做一把。走，我带你去。', NORA('wink'), 0.9); await s.wait(1.5); await s.run(0.3, k => { p.one = ease(k); }); await line; });
      show.look({ over: null, face: 'smile' }); pose(n, 'nora_one', f); await s.wait(0.4); s.hush(); M.act(show.me, 'nod'); s.wait(0);
      // 她先走出几步，到前面回身招手，再把操作交还
      const lane = ahead(n, m); show.shot(w => [(m.x + n.x) / 2 + (w ? 10 : 6), (m.y + n.y) / 2 - (w ? 26 : 34)], { rate: 3 }); n.go(lane, { speed: 112 }).catch(() => {}); let g = 0; await s.until(dt => !n.path || (g += dt) > 2.4); n.path = null; T.led = [n.x, n.y]; const e = Math.sign(m.x - n.x) || -1; n.turn('side', e); for (let i = 0; i < 4; i++) { pose(n, 'nora_wave' + (i % 2), e > 0); await s.wait(0.17); } show.face('side', -e); n.sprite = null;
    }, () => {
      M.clear(show.me); M.clear(n); if (show.area === 'capital') { if (!T.led) { n.at('capital', ...near); T.led = ahead(n, show.me).at(-1); } n.at('capital', ...T.led).turn('side', Math.sign(show.me.x - T.led[0]) || -1); } n.dy = 0; n.solid = true; n.side = 'front'; show.shot(null); A.old.on = false; T.phase = 'nora'; setGoal(GOAL.nora); lead = { at: 'way', hold: 0.2, said: {}, hv: 0, was: null };
    });
  }

  /* ---------- 带路：她照着主角的步子走 ---------- */
  // 平时领先六七十步远，永远在画面里。落下了就停在原地回头等；抢到前面去了就跟上来；拱门里对着走，她退出去让。碰撞一直开着
  // 画面窄就跟紧些，她不走出画面
  const span = () => { const half = show.view.vw / 2; return [Math.min(76, half - 32), Math.min(112, half - 8)]; };
  function route(n, s) { const p = pt(s), off = Math.hypot(p[0] - n.x, p[1] - n.y); return off > 22 ? [...show.way(n, ...pt(Math.max(s, 6))), ...rest(Math.max(s, 6) + 6)] : rest(s); }
  function halt(n) { if (n.path) { n.path = null; lead.look = 0; const m = show.me; n.turn('side', Math.sign(m.x - n.x) || -1); } }
  function idle(n, dt) {
    const m = show.me, L = lead, f = Math.sign(m.x - n.x) || 1; L.look = (L.look || 0) + dt; if (n.fx || n.gait.pose.walking) return; n.sprite = null; if (Math.abs(m.x - n.x) > 14 && (n.gait.pose.face !== f || n.gait.pose.dir !== 'side')) n.turn('side', f);
    if (show.chat?.who === 'nora' && L.mood) { n.sprite = 'nora_' + L.mood; n.flip = f > 0; } else if (L.look > 1.6 && L.look % 3.4 < 0.7) { n.sprite = 'nora_wave' + (Math.floor(L.look * 6) % 2); n.flip = f > 0; } else if (Math.abs(m.x - n.x) <= 14) n.sprite = m.y > n.y ? 'nora_down' : 'nora_up';
  }
  function guide(dt) {
    const n = A.nora, m = show.me, L = lead; if (L.at === 'in' || L.at === 'door') { if (L.at === 'in' && (L.call = (L.call || 0) + dt) > 9) { L.call = 0; if (Math.hypot(m.x - SILL[0], m.y - SILL[1]) < 260) show.talk('nora', '门开着呢，进来！', 2.6, [SILL[0], 74]); } return; } if (!n.on || n.area !== 'capital') return;
    const [GAP, FAR] = span(); n.side = sideOf(n.side || 'front', n.x, n.y); if (L.was && dt > 0) L.hv += (Math.min(200, Math.hypot(m.x - L.was[0], m.y - L.was[1]) / dt) - L.hv) * (1 - Math.exp(-dt * 7)); L.was = [m.x, m.y];
    const d = Math.hypot(n.x - m.x, n.y - m.y), ns = along(n.x, n.y), hs = along(m.x, m.y), ahead = hs > ns + (L.side ? -44 : 26), lag = ahead ? 0 : Math.max(ns - hs, d * 0.92), end = LEN.at(-1); if (L.hold > 0) L.hold -= dt;
    // 主角掉头走远了：她走回来接，走到看得见的地方招呼一声。对面还在拱门那边时，只回到拱门口
    if (L.home) { if (lag < 116 || !n.path || ahead) { L.home = false; halt(n); if (lag < 190 && !show.chat) { L.mood = 'wink'; show.talk('nora', '这边！', 1.6); } } else { n.speed = 150; return; } }
    if (!ahead && !L.give && lag > 236 && !PASS(n)) { const to = hs < LEN[5] && ns > LEN[5] ? LEN[5] + 14 : hs + 84; if (ns - to > 24) { L.home = true; L.at = 'way'; n.go([...WAY.filter((p, i) => LEN[i] > to + 4 && LEN[i] < ns - 4).reverse().map(p => [...p]), pt(to)], { speed: 150, clock: show.until }); return; } }
    if (L.at === 'post') { if (!n.path) { idle(n, dt); if (d < 98 || (Math.hypot(m.x - SILL[0], m.y - 184) < 92 && d < 175)) sceneK(); else if (d > 230) L.back = true; else if (L.back && d < 170) { L.back = false; L.mood = 'wink'; show.talk('nora', '绿灯底下，这边。', 2); } } return; }
    L.back_ = ahead && L.hs_ != null && hs < L.hs_ - 0.05 ? (L.back_ || 0) + dt : Math.max(0, (L.back_ || 0) - dt * 2); L.hs_ = hs;
    // 拱门里只能过一个人：主角从对面过来，她退出来让；主角还堵在里头，她就在门口等
    if (L.give) { if (n.path) return; idle(n, dt); if (PASS(m) || (hs > LEN[1] - 14 && hs < LEN[5] + 40 && d < 190 && L.hv > 12)) return; L.give = false; }
    if (ahead && PASS(n) && hs - ns < 170 && hs < LEN[5] + 90 && (n.wait > 0.2 || L.back_ > 0.06)) { L.give = true; const back = WAY.filter((p, i) => i > 1 && LEN[i] < ns - 4).reverse().map(p => [...p]); n.go([...back, YIELD], { speed: 186, run: true, clock: show.until }); if (!show.chat) { L.mood = 'oh'; show.talk('nora', '你先过，你先过。', 1.8); } return; }
    if (ahead && ns < LEN[1] + 10 && hs > LEN[1] - 14 && hs < LEN[5] + 56 && (L.hv < 30 || L.back_ > 0 || hs - ns < 66)) { halt(n); idle(n, dt); return; }
    if (ns > end - 5 && !n.path) { L.at = 'post'; n.turn('side', Math.sign(m.x - n.x) || -1); return; }
    if (!L.said.arch && ns > 24 && !show.chat && d < 130) { L.said.arch = true; L.hold = 0; L.mood = 'proud'; show.talk('nora', '过这道拱，贴着河走。闻到了吗？', 3.6); }
    if (!L.said.bun && ns > LEN[5] + 50 && d < 150 && hs < LEN[7]) { L.said.bun = true; L.mood = 'pout'; show.talk('nora', '第一炉奶油包。再晚一点，就只剩我不爱吃的葡萄干了。', 5); }
    // 拱门口和拐角先回头看一眼，跟上了再走
    const corner = [LEN[1] - 22, LEN[5] + 14, LEN[6]].some((c, i) => ns > c - 6 && ns < c + 8 && !L.said['c' + i] && lag > 62), near = hs > end - 130, stop = !near && (lag > FAR || (L.hv < 8 && lag > GAP + 8) || corner), start = near || ahead || lag < (L.hv > 20 && !corner ? GAP + 10 : GAP - 14);
    if (L.hold <= 0 && (n.path ? !stop : start)) {
      if (!n.path) { [LEN[1] - 22, LEN[5] + 14, LEN[6]].forEach((c, i) => { if (ns > c - 6) L.said['c' + i] = true; }); n.go(route(n, ns), { clock: show.until }); L.look = 0; }
      // 主角走在前头：她小跑几步，从外侧绕过去，不挤人；拱门里不抢，跟在后面
      if (hs > end - 130 && (ahead || L.last)) { if (L.last && n.wait > 0.35) { if (d < 110 && ns > end - 90) { n.path = null; L.at = 'post'; return; } L.last = false; } if (!L.last) { L.last = true; n.wait = 0; L.side = false; n.go(show.way(n, ...WAY.at(-1)), { clock: show.until }); } }
      else if (ahead && hs - ns < 130 && !PASS(n) && !PASS(m) && !(hs < LEN[5] && ns < LEN[1]) && (!L.side || !n.path || hs - L.plan > 90 || n.wait > 0.5)) { if (n.wait > 0.5) { L.o = -(L.o || 0); n.wait = 0; }
        const lane = (s, o) => { const p = pt(Math.min(end, s)), q = [p[0], p[1] + o]; return show.floor(...q, 'capital') && show.apart({ x: q[0], y: q[1] }, m) > 53 ? q : null; }, sides = [L.o, 34, 46, 58, -34, -46].filter(o => o), at = [ns + 34, hs, hs + 80];
        const o = sides.find(o => at.every(s => lane(s, o))); if (o) { L.o = o; L.side = true; L.plan = hs; n.go([...at.map(s => lane(s, o)), ...rest(hs + 120)], { clock: show.until }); } }
      else if (!ahead && L.side && lag > 58) { L.side = false; L.o = 0; n.go(route(n, ns), { clock: show.until }); }
      const want = ahead ? (hs - ns > 60 || L.hv > 130 ? 214 : clamp(L.hv + 40, 120, 190)) : clamp(L.hv + (GAP - lag) * 1.7, 44, L.hv > 150 ? 186 : 160); n.speed = (n.speed || want) + (want - (n.speed || want)) * (1 - Math.exp(-dt * 5)); n.run = n.speed > 176;
    } else { halt(n); idle(n, dt); }
  }

  /* ---------- 绿灯侧门：等人、敲门、开门、她先进 ---------- */
  function lampDoor(g) {
    const k = T.lamp || 0; if (k <= 0) return; const [a, b, c, d] = LEAF, n = b[0] - a[0];
    if (!lampDoor.c) { const e = lampDoor.c = document.createElement('canvas'); e.width = n; e.height = 104; close(e.getContext('2d'), 'lamp_in', 0, 0); }
    const w = Math.max(5, Math.round((n - 1) * (1 - k * 0.84)));
    for (let i = 0; i < n; i++) { const u = i / n, y0 = Math.round(lerp(a[1], b[1], u)), y1 = Math.round(lerp(d[1], c[1], u)), x = a[0] + i, top = x < 1815 ? Math.max(y0, 115) : y0; g.drawImage(lampDoor.c, i, top - y0, 1, y1 - top, x, top, 1, y1 - top);
      if (i < w) { const v = i / w, in_ = Math.round(v * 6 * k), t0 = Math.max(top, y0 + in_); g.fillStyle = i === 0 || v > 0.93 ? '#2a1620' : Math.floor(v * 4) % 2 ? '#6b4030' : '#7a4a36'; g.fillRect(x, t0, 1, y1 - in_ - t0); } }
  }
  const inDoor = g => { g.beginPath(); g.moveTo(1808, 60); g.lineTo(1846, 60); g.lineTo(1846, 420); g.lineTo(1808, 420); g.closePath(); };
  async function sceneK() {
    const n = A.nora, m = show.me, L = lead; if (L.at !== 'post') return; L.at = 'door';
    await show.play('绿灯侧门', async s => {
      show.shot(w => { const x = clamp((m.x + 1822) / 2 + 12, 1776, 1850); return w ? [x, 142] : [x, 136]; }, { rate: 2.8 }); const d = Math.sign(m.x - n.x) || 1; n.turn('side', d); show.face('side', -d); pose(n, 'nora_shy', d > 0);
      const line = s.say('别进正门，进去了咱俩都得买一袋。绿灯底下，这边。', NORA('shy'), 0.7);
      // 主角站到门边，把门口让出来
      if (show.apart(m, { x: KNOCK[0], y: KNOCK[1] }) < 74 || Math.hypot(m.x - n.x, m.y - n.y) < 58 || Math.abs(m.x - KNOCK[0]) > 122) {
        // If the player got here first, stepping straight down can cut across
        // Nora's feet. Walk sideways on the same side of her as the player.
        const ahead = m.x >= n.x && m.y <= STAND[2][1] - 12;
        const to = ahead ? STAND[1] : [...STAND]
          .filter(([x, y]) => show.apart({ x, y }, n) > 54)
          .sort(([x, y], [u, v]) => Math.hypot(x - m.x, y - m.y) - Math.hypot(u - m.x, v - m.y))[0] || STAND[2];
        await s.goto(...to, { speed: 0.5 });
      }
      show.face('side', Math.sign(KNOCK[0] - m.x) || 1); await line; s.hush();
      await n.go(show.way(n, ...KNOCK), { speed: 84, clock: s.until }); n.turn('up'); await s.wait(0.12); await M.act(n, 'knock', { to: [n.x + 15, n.y - 80], times: 3, on: { hit: () => snd.knock() } }); await M.rest(n); await s.wait(0.4); snd.door(); await s.run(0.5, k => { T.lamp = ease(k); }); await s.wait(0.2);
      const e = Math.sign(m.x - n.x) || -1; n.turn('side', e); pose(n, 'nora_wink', e > 0); await s.wait(0.55); for (let i = 0; i < 2; i++) { pose(n, 'nora_wave' + (i % 2), e > 0); await s.wait(0.16); } n.sprite = null;
      // 她先跨进去。街上看着她进门，屋里的她从同一处接着走
      await n.go([SILL], { speed: 78, clock: s.until }); n.clip = inDoor; n.turn('up'); snd.step(); await s.run(0.34, k => { n.gait.move(0, -0.7); n.dy = -Math.round(12 * k); }); inside(false); await s.until(() => !n.path);
      // Wait until Nora has cleared the doorway before approaching it. The
      // outside landing is within reach of the lamp, never inside the leaf.
      await s.goto(...APPROACH, { speed: .55 });
      show.face('up');
    }, skipped => {
      M.clear(n); inside(true);
      if (skipped) { show.put(...APPROACH); show.face('up'); }
      T.lamp = 1; L.at = 'in'; L.call = 0; show.shot(null);
    });
  }
  function inside(done) { const n = A.nora; n.clip = null; n.dy = 0; n.side = null; n.solid = true; n.far = true; if (done) { n.at(LAMP, ...IN).turn('side', -1); return; } n.at(LAMP, SILL[0] - 1632, SILL[1] - 12 + 128); n.go([[200, 282], IN], { speed: 90, clock: show.until }); }

  /* ---------- E: a chair, then the metal ---------- */
  function table(g, p) {
    close(g, 'bg_table', 0, 0); if (p.shield > 0) close(g, 'shield', 58, lerp(-70, 66, p.shield)); if (p.bun > 0) { const y = lerp(-60, 60, p.bun); close(g, 'bundle', 196, y); if (p.off < 1) close(g, 'maeve_flat', 214, y - 26 - p.off * 170); }
    if (p.slip > 0) { const y = lerp(-90, 104, p.slip); close(g, 'order_one', 176, y); if (p.let < 1) close(g, 'maeve_pinch', 184, y + 4 - p.let * 190); }
    if (p.hand > 0) close(g, 'hero_rest', 152 - p.doubt * 10, lerp(350, 206, p.hand) + p.doubt * 26);
  }
  async function sceneE() {
    checkpoint?.('e');
    T.phase = 'maeve'; if (lead) lead.at = 'in'; T.stay = false;
    await show.play('一把就够', async s => {
      const n = A.nora, m = A.maeve; n.solid = true; n.side = null; if (n.area !== LAMP) inside(true); n.path = null; n.turn('side', -1); let still = 0, y0 = 0; await s.until(dt => { still = Math.abs(show.me.y - y0) < 0.05 ? still + dt : 0; y0 = show.me.y; return still > 0.18 && show.me.y < 296; });
      show.shot(w => (w ? [162, 200] : [160, 216]), { rate: 3 }); // 她在门边等着，看主角跨进来，再并排往桌子走
      pose(n, 'nora_smile'); await s.wait(0.3); n.sprite = null; const go = s.goto(136, 273, { speed: 0.56 }); await s.until(() => show.me.x < 172); await Promise.all([go, n.go([[214, 274], [192, 285]], { speed: 84, clock: s.until })]); show.face('up'); n.turn('side', -1);
      pose(n, 'nora_talk'); const call = s.say('梅芙！你要的铁匠。', NORA('proud'), 0.7); await s.wait(0.45); pose(m, 'maeve_greet'); await call;
      pose(n, 'nora_proud'); await s.say('这回你先问过人家肯不肯了吧？', MAEVE('greet'), 0.8); pose(n, 'nora_oh'); show.face('side', 1); show.look({ face: { brow: 'up', eyes: 'calm', mouth: 'corner' } }); await s.wait(0.35); pose(n, 'nora_shy'); await s.say('……现在问也来得及。', NORA('shy'), 0.8); s.hush(); pose(n, 'nora_tender'); show.look({ face: 'calm' });

      // Book shut, sack off the stool, stool to the guest.
      T.ledger = 'shut'; snd.snug(); await s.wait(0.2); show.face('up'); m.pack = 'cast'; await m.go([[118, 213], [180, 213]], { speed: 92, clock: s.until }); m.turn('down'); const bag = T.bag, st = T.stool; await s.run(0.18, k => { m.dy = Math.round(3 * k); }); snd.paper();
      const lift = [bag.x, bag.y, bag.lift]; await s.run(0.34, k => { m.dy = Math.round(3 * (1 - k)); bag.x = lerp(lift[0], m.x + 9, ease(k)); bag.y = lerp(lift[1], m.y + 0.6, ease(k)); bag.lift = lerp(lift[2], 28, ease(k)); }); m.turn('side', 1); m.over = null; await s.run(0.1, k => { bag.x = m.x + lerp(9, 15, k); });
      const from = [bag.x, bag.y]; await s.run(0.4, k => { m.dy = Math.round(Math.sin(k * 3.14) * 3); bag.x = lerp(from[0], 212, ease(k)); bag.y = lerp(from[1], 207, ease(k)); bag.lift = lerp(28, 0, ease(k)); }); m.dy = 0; snd.thud(); await s.wait(0.16);
      m.go([[192, 220]], { speed: 84 }); await s.until(() => !m.path); m.turn('down'); show.face('side', 1); n.go([[232, 283]], { speed: 70 }).then(() => { if (T.phase === 'maeve') n.turn('side', -1); }); await s.until(() => n.x > 214); snd.scrape(); m.go([[194, 230]], { speed: 34 }); await s.run(0.5, k => { st.y = lerp(238, 263, ease(k)); st.x = lerp(194, 179, ease(k)); }); await s.until(() => !m.path); m.turn('side', -1); show.look({ face: 'smile' }); await s.wait(0.6);

      await s.insert(table, async p => {
        Object.assign(p, { rise: 24, shield: 0, bun: 0, off: 0, slip: 0, let: 0, hand: 0, doubt: 0 }); await s.run(0.4, k => { p.shield = ease(k); }); snd.clang(false, 0.25); await s.say('巡防队的艾琳，左手得举盾。右手一只手使的剑，你能打吗？', MAEVE('greet'), 0.8); s.hush(); snd.scrape(); await s.wait(0.2);
        await s.run(0.5, k => { p.bun = ease(k); }); snd.thud(); await s.run(0.26, k => { p.off = ease(k); }); s.run(0.45, k => { p.hand = ease(k); }); const ask = s.say('你没见过我打的剑，就肯把料给我？', HERO({ brow: 'up', eyes: 'calm', mouth: 'open' }), 0.8); await s.wait(0.6); await s.run(0.4, k => { p.doubt = ease(k); }); await ask;
        const give = s.say('所以只给你一把的料。哈克队长验过，我就请你入会。', MAEVE('invite'), 1.2); await s.wait(0.3); snd.paper(); await s.run(0.55, k => { p.slip = ease(k); }); await s.wait(0.5); await s.run(0.3, k => { p.let = ease(k); }); await give; s.hush(); await s.run(0.55, k => { p.doubt = 1 - ease(k); }); snd.snug(); await s.wait(1);
      });
      show.look({ face: { brow: 'up', eyes: 'calm', mouth: 'smile' } }); await s.wait(0.5);
    }, () => {
      const n = A.nora, m = A.maeve; T.table = 'done'; T.phase = 'done'; m.dy = 0; m.path = null; setLamp(); n.solid = true; n.at(LAMP, 232, 283).turn('side', -1); n.side = null; show.put(136, 273); show.face('up'); show.shot(null); setGoal('');
    });
    T.last = (T.last || 0) + 1; show.held = true;
    if (onTrial) { show.held = false; await onTrial(); return; }
    lastPage({ title: '停在这张桌子', ticket: ['巡防剑一把', '街灯出料', '哈克验剑'], text: ['下一炉还没开。样片到这里结束，等审阅。'], onAgain: () => location.reload(), onStay: () => { show.held = false; } });
  }

  /* ---------- jumps for looking at one part ---------- */
  function jump(k) {
    if (k === 'walk') return; const enter = (a, x, y) => show.enter(a, x, y);
    if (k === 'c') enter(HALL, 366.6, 540); if (k === 'd') { T.queue = 'done'; T.phase = 'rejected'; setGoal(GOAL.out); enter(HALL, 366.6, 528); show.look({ face: LOW }); }
    if (k === 'n') { T.queue = 'done'; T.met = true; T.phase = 'nora'; setGoal(GOAL.nora); enter('capital', 1080, 520); const n = A.nora.at('capital', ...pt(28)); n.side = 'front'; n.turn('side', -1); lead = { at: 'way', hold: 0.2, said: {}, hv: 0, was: null }; }
    if (k === 'e') { T.queue = 'done'; T.met = true; T.phase = 'nora'; setGoal(GOAL.nora); enter('capital', 1700, 218); const n = A.nora.at('capital', ...WAY[8]); n.side = 'back'; n.turn('side', -1); lead = { at: 'post', hold: 0, said: { arch: true, bun: true }, hv: 0, was: null }; }
  }
  return { ground: (where, g) => { if (where === 'capital') lampDoor(g); }, entered, hide, offer, interact, each, notes, jump, sceneC, sceneD, sceneE };
}
