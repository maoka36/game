// The queue at the golden lion, Nora on the steps, the walk along the river and Maeve's table.
import { snd } from '../forge/sound.js';
import { sideOf } from '../market/play/scene.js';
import { clamp, close, ease, lerp, prop } from './show.js';
import { lastPage } from './ui.js';

const HALL = 'royal-hall', LAMP = 'lamp-backroom';
// Street corners for Nora, checked against the floor with tools/route.mjs.
const WAY = [[1122, 480], [1180, 475], [1194, 462], [1217, 356], [1213, 334], [1226, 294], [1440, 258], [1700, 218], [1808, 200]], POST = [[1780, 206], [1884, 214]];
const LEN = WAY.reduce((o, p, i) => [...o, i ? o[i - 1] + Math.hypot(p[0] - WAY[i - 1][0], p[1] - WAY[i - 1][1]) : 0], []);
const along = (x, y) => { let best = 1e9, s = 0; for (let i = 0; i < WAY.length - 1; i++) { const [ax, ay] = WAY[i], [bx, by] = WAY[i + 1], n = (bx - ax) ** 2 + (by - ay) ** 2, u = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / n, 0, 1), d = Math.hypot(ax + u * (bx - ax) - x, ay + u * (by - ay) - y); if (d < best) { best = d; s = LEN[i] + u * Math.sqrt(n); } } return s; };

export function createGuild(show, T, { A, calm, setGoal, HERO, GOAL }) {
  const add = (id, o) => (A[id] = show.actor(id, { on: false, ...o })); let lead = null;
  add('greven', { who: 'greven', pack: 'crew', label: '格雷文', r: 20 }); add('old', { who: 'old', label: '老铁匠', r: 23, stride: 58 }); add('trader', { who: 'trader', label: '粮商', r: 21 }); add('nora', { who: 'nora', label: '诺拉', r: 19 }); add('maeve', { who: 'maeve', pack: 'crew', label: '梅芙', r: 19 });
  const face = (id, name, pack, frame) => v => ({ id, name, face: v || '', picture: show.portrait(pack, frame + (v ? '_' + v : '')) });
  const GREVEN = v => ({ id: 'greven', name: '格雷文', face: v || 'look', picture: show.portrait('crew', 'greven_' + (v || 'look')) }), OLD = face('old', '老铁匠', 'cast', 'old'), NORA = face('nora', '诺拉', 'cast', 'nora'), MAEVE = v => ({ id: 'maeve', name: '梅芙', face: v || 'greet', picture: show.portrait('crew', 'maeve_' + (v || 'greet')) });
  const pose = (a, sprite, flip = false) => { a.gait.stop(); a.sprite = sprite; a.flip = flip; };

  /* ---------- who is where ---------- */
  function setHall() {
    const done = T.queue === 'done'; A.greven.at(HALL, 285.6, 418); pose(A.greven, done ? 'greven_look' : 'greven_write0'); A.greven.busy = !done; A.greven.dy = 0;
    A.old.over = done ? holdOrders : null; if (done) { A.old.at(HALL, 201, 432).turn('side', 1); A.trader.at(HALL, 257, 471); pose(A.trader, 'trader', false); } else { A.old.at(HALL, 257, 471).turn('up'); A.trader.at(HALL, 430, 540).turn('side', -1); }
  }
  function setLamp() {
    if (T.table === 'done') { T.ledger = 'shut'; show.things.length = 0; T.stool = thing('stool', 179, 263, 14); T.bag = thing('flour', 212, 207, 0); onTable(() => 'ledger_shut', 128, 214); onTable(() => 'orders', 152, 212); A.maeve.pack = 'cast'; A.maeve.at(LAMP, 196, 228).turn('side', -1); return; }
    A.maeve.pack = 'crew'; A.maeve.at(LAMP, 111, 227.6); pose(A.maeve, 'maeve_sweep0'); T.ledger = 'open'; show.things.length = 0; T.stool = thing('stool', 194, 238, 14); T.bag = thing('flour', 194, 238.2, 0, 24); onTable(() => (T.ledger === 'open' ? 'ledger_open' : 'ledger_shut'), 128, 214);
  }
  const thing = (name, x, y, r, lift = 0) => { const o = { area: LAMP, x, y, r, top: 40, lift, solid: r > 0, body: 14, draw: (g, px, py) => prop(g, name, px, py - Math.round(o.lift)) }; show.things.push(o); return o; };
  const holdOrders = (g, x, y) => prop(g, 'orders', x + (A.old.gait.pose.face > 0 ? 9 : -9), y - 42);
  function entered(where) {
    if (where === HALL) setHall(); else for (const k of ['greven', 'old', 'trader']) A[k].on = false;
    if (where === LAMP) setLamp(); else A.maeve.on = false;
    if (where === 'capital' && T.phase === 'rejected') sceneD(); if (where === LAMP && T.phase === 'nora') sceneE();
  }
  const hide = where => (where === HALL ? ['格雷文', '粮商'] : where === LAMP ? ['梅芙'] : null);
  function offer(q) {
    const area = show.area;
    if (area === HALL) { if (q.id === 'greven') return T.phase === 'walk' ? { ...q, label: '申请加入金狮公会', action: 'nb-apply' } : { ...q, label: '问问格雷文', action: 'nb-closed' }; if (q.id === 'trader' || q.key === 'trader') return null; return q; }
    if (area === LAMP && q.id === 'maeve') return { ...q, label: '和梅芙说话', action: 'nb-maeve' };
    return undefined;
  }
  function interact(q) {
    if (q.action === 'nb-apply') { sceneC(); return true; }
    if (q.action === 'nb-closed') { show.talk('greven', '这次不收。下一位。'); return true; }
    if (q.action === 'nb-maeve') { show.talk('maeve', T.table === 'done' ? '不急，料在这儿，跑不了。' : '等我把这笔面粉账算完。'); return true; }
    return false;
  }
  function each(dt) {
    const m = show.me; if (show.locked) return;
    if (T.phase === 'walk' && show.area === HALL && A.old.on && (Math.hypot(m.x - 318, (m.y - 489) * 1.5) < 62 || Math.hypot(m.x - 257, (m.y - 471) * 1.5) < 84)) sceneC();
    if (T.phase === 'nora' && show.area === 'capital' && lead) guide(dt);
    if (A.greven.on && A.greven.busy) { const k = (show.time * 1.6) % 6; A.greven.sprite = k < 4 && Math.floor(k * 2) % 2 ? 'greven_write1' : 'greven_write0'; }
  }
  // Lies on the table: sorted just in front of its edge, so whoever stands there covers it.
  const onTable = (name, x, y) => show.things.push({ area: LAMP, x, y: 262.5, r: 0, top: 60, solid: false, draw: (g, px, py) => prop(g, name(), px, py - 262.5 + y) });
  const notes = () => [...(T.queue === 'done' ? ['格雷文没收我：没交过整批货，不敢把车队交给我。'] : []), ...(T.met ? ['诺拉说，街灯公会的梅芙今早要找铁匠，只做一把。'] : []), ...(T.table === 'done' ? ['梅芙给一把剑的料，给巡防队的艾琳打。单手使，左手要举盾。哈克验过，就请我入会。'] : [])];

  /* ---------- C: one is known, one is not, one is next ---------- */
  function desk(g, p) {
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
      await s.insert(desk, async p => { Object.assign(p, { act: 'give', push: 0, palm: 0, take: 0, away: 0 }); s.hush(); s.run(0.5, k => { p.palm = ease(k); }); await s.wait(0.2); snd.paper(); await s.run(0.62, k => { p.push = ease(k); }); snd.snug(); await s.wait(0.24); await s.run(0.3, k => { p.away = ease(k); }); await s.wait(0.1); await s.run(0.36, k => { p.take = k * k; }); });
      old.over = holdOrders; pose(old, 'old_down'); await s.say('老日子，三天后来取。', OLD(), 0.8); s.hush();
      old.go([[202, 469], [201, 432]], { speed: 84 }); s.run(0.4, k => { greven.dy = -Math.round(5 * (1 - ease(k))); }); await s.until(() => show.apart(old, { x: 257, y: 471 }) > 60);
      show.face('up'); await s.goto(257, 471, { speed: 0.66 }); show.face('up'); trader.go(show.way(trader, 318, 489), { speed: 74 }); await s.until(() => !old.path); old.turn('side', 1);

      await s.say('铁匠街七号，我来申请入会。', HERO('calm'), 0.7); await s.say('七号？你给哪支车队交过整批剑？', GREVEN(), 0.7);
      await s.insert(desk, async p => {
        Object.assign(p, { act: 'ask', shut: 0, leaf: 0, turn: 0, back: 0, reach: 0, hand: 0 }); s.run(0.42, k => { p.hand = ease(k); }); s.run(0.3, k => { p.turn = ease(k); }); const first = s.say('我刚给布兰打过一把。', HERO({ eyes: 'calm', mouth: 'smile', brow: 'calm' }), 0.9);
        await s.wait(0.35); for (let i = 0; i < 2; i++) { snd.paper(); await s.run(0.34, k => { p.leaf = k; }); p.leaf = 0; await s.wait(0.12); } await first;
        const no = s.say('一把。我们一批八把，三天交齐。你没交过这样的活，我不敢把车队交给你。', GREVEN(), 1.1); await s.wait(0.42); await s.run(0.2, k => { p.turn = 1 - k; }); await s.run(0.16, k => { p.shut = k; }); snd.thud();
        await s.run(0.3, k => { p.reach = ease(k); }); snd.paper(); await s.run(0.55, k => { p.back = ease(k); }); p.reach = 0; await no; s.hush(); await s.wait(0.25); await s.run(0.4, k => { p.hand = 1 - ease(k); });
      });
      show.look({ over: null, face: { brow: 'worry', eyes: 'down', mouth: 'press' } }); pose(greven, 'greven_look'); trader.turn('side', -1); await s.say('这次不收。下一位。', GREVEN(), 0.7); s.hush();

      // Shoulder first, then the step aside. Nobody moves up before the place is empty.
      await s.wait(0.2); show.face('side', -1); await s.wait(0.32); show.look({ face: { brow: 'worry', eyes: 'down', mouth: 'press' }, head: [0, 1] }); await s.goto(232, 517, { speed: 0.5 }); show.face('up');
      await s.until(() => show.apart(show.me, { x: 257, y: 471 }) >= 60); await trader.go([[257, 471]], { speed: 78, clock: s.until }); pose(trader, 'trader', true);
      await s.insert(desk, async p => { Object.assign(p, { act: 'ledger', in: 0, off: 0 }); await s.run(0.4, k => { p.in = ease(k); }); snd.thud(); await s.wait(0.6); });
      show.face('side', 1); await s.say('早啊，麦价定了？', GREVEN('stow'), 1); s.hush(); show.look({ face: null, head: null });
    }, () => {
      const { greven, old, trader } = A; T.queue = 'done'; T.phase = 'rejected'; for (const a of [greven, old, trader]) a.path = null; setHall(); show.put(232, 517); show.face('down'); show.shot(null); setGoal(GOAL.out);
    });
  }

  /* ---------- D: someone runs after you ---------- */
  function folder(g, p) { close(g, 'bg_steps', 0, 0); close(g, 'folder_open', 166, 116 + (1 - p.k) * 30); const y = lerp(150, 78, p.slip); if (p.slip > 0) close(g, 'order_one', 218, y); if (p.slip > 0) close(g, 'nora_pinch', 236 - 10, y + 88); if (p.one > 0) close(g, 'nora_point', 92, lerp(330, 168, p.one)); }
  async function sceneD() {
    T.phase = 'steps'; T.met = true;
    await show.play('七号铺！', async s => {
      const n = A.nora; n.on = false; const low = { brow: 'worry', eyes: 'down', mouth: 'press' }; show.face('down'); show.look({ face: low, head: [0, 2] }); show.shot(w => (w ? [1030, 356] : [1006, 336]), { rate: 2.6 }); snd.thud(); await s.wait(0.3); await s.walk([[974, 386]], { speed: 0.42 }); await s.wait(0.25);
      n.at('capital', 1330, 504); n.side = 'front'; n.solid = true; snd.step(); s.line('喂！', { id: 'nora', name: '有人喊', face: 'off', picture: (g, k) => { g.fillStyle = '#46333b'; g.fillRect(0, 0, k, k); } }); show.look({ face: { brow: 'up', eyes: 'left', mouth: 'open' }, head: null }); const run = n.go([[1122, 480], [1052, 406]], { speed: calm ? 260 : 196, run: true, clock: s.until });
      await s.wait(0.32); show.face('side', 1); await s.until(() => n.x < 1090); s.hush(); await run; n.turn('side', -1); snd.scrape(); if (!calm) await s.run(0.22, k => { n.dy = -Math.round(Math.sin(k * 3.14) * 3); }); show.look({ face: { brow: 'up', eyes: 'calm', mouth: 'open' } });
      pose(n, 'nora_talk'); await s.say('七号铺！我画的那把锤子，你认出来没有？', NORA('grin'), 0.9); pose(n, 'nora_tender');
      show.look({ face: 'calm', over: (g, x, y) => prop(g, 'seal', x + 13, y - 44) }); await s.say('铺子找到了。金狮没收我。', HERO({ brow: 'worry', eyes: 'calm', mouth: 'corner' }), 0.8);
      pose(n, 'nora_oh'); await s.say('你头一家就挑了金狮啊？', NORA('oh'), 0.8); pose(n, 'nora_worry'); s.hush(); await s.wait(0.45); pose(n, 'nora_think'); await s.wait(0.4);
      await s.insert(folder, async p => { Object.assign(p, { slip: 0, one: 0 }); snd.paper(); await s.run(0.4, k => { p.slip = ease(k); }); const line = s.say('巧了，街灯公会的梅芙今早让我找个铁匠。只做一把。走，我带你去。', NORA('wink'), 0.9); await s.wait(1.5); await s.run(0.3, k => { p.one = ease(k); }); await line; });
      show.look({ over: null, face: 'smile' }); pose(n, 'nora_one'); await s.wait(0.4); s.hush(); await n.go([[1080, 432]], { speed: 118, clock: s.until }); n.turn('side', -1); for (let i = 0; i < 4; i++) { pose(n, 'nora_wave' + (i % 2)); await s.wait(0.17); }
    }, () => {
      const n = A.nora; n.at('capital', 1080, 432).turn('side', -1); n.dy = 0; n.solid = true; n.side = 'front'; if (show.area === 'capital') show.put(974, 386); show.face('side', 1); show.shot(null); T.phase = 'nora'; setGoal(GOAL.nora); lead = { at: 'way', path: WAY.map(p => [...p]), hold: 0.2, said: {} };
    });
  }
  // She leads, the player walks. Near: she goes on. Far or turning back: she waits where she is. Ahead of her: she catches up.
  function guide(dt) {
    const n = A.nora, m = show.me, L = lead; if (!n.on || n.area !== 'capital') return; const d = Math.hypot(n.x - m.x, n.y - m.y), ns = along(n.x, n.y), hs = along(m.x, m.y), ahead = hs > ns + 24, narrow = n.x > 1160 && n.x < 1262 && n.y > 292 && n.y < 474;
    const side = sideOf(n.side || 'front', n.x, n.y); n.side = side; if (L.hold > 0) L.hold -= dt;
    // The passage is one person wide: if the player comes back through it, she lets them by.
    if (narrow && n.wait > 0.5) n.solid = false; else if (!n.solid && show.apart(n, m) > 58) n.solid = true;
    if (L.at === 'way' && !n.path && !L.path.length) arrive(ahead && Math.hypot(m.x - 1837, m.y - 189) < 60);
    else if (L.at === 'way') {
      if (!L.said.arch && ns > 30) { L.said.arch = true; L.hold = 1.1; L.mood = 'proud'; show.talk('nora', '过这道拱，贴着河走。闻到了吗？', 3.6); }
      if (!L.said.bun && ns > LEN[5] + 50 && d < 230 && hs < LEN[7]) { L.said.bun = true; L.mood = 'pout'; show.talk('nora', '第一炉奶油包。再晚一点，就只剩我不爱吃的葡萄干了。', 5); }
      const go = L.hold <= 0 && (ahead || d < (n.path ? 210 : 140) || (narrow && d < 330));
      if (go) { if (!n.path) { n.path = L.path; n.sprite = null; } n.speed = ahead ? 190 : d < 84 ? 152 : 126; }
      else { if (n.path) { L.path = n.path; n.path = null; n.turn('side', Math.sign(m.x - n.x) || -1); L.look = 0; } const f = Math.sign(m.x - n.x) || 1; if (Math.abs(m.x - n.x) > 14 && n.gait.pose.face !== f) n.turn('side', f); L.look = (L.look || 0) + dt; if (L.hold <= 0) n.sprite = L.look > 1.6 && L.look % 3.4 < 0.7 ? 'nora_wave' + (Math.floor(L.look * 6) % 2) : null; n.flip = f > 0; if (!n.sprite && Math.abs(m.x - n.x) <= 14) n.sprite = m.y > n.y ? 'nora_down' : 'nora_up'; if (show.chat?.who === 'nora' && L.mood) { n.sprite = 'nora_' + L.mood; n.flip = f > 0; } }
      if (n.path) L.path = n.path;
    } else if (L.at === 'post' && !n.path) { const f = Math.sign(m.x - n.x) || 1; if (show.chat?.who === 'nora' && L.mood) { n.sprite = 'nora_' + L.mood; n.flip = f > 0; } else { n.sprite = null; if (n.gait.pose.face !== f || n.gait.pose.dir !== 'side') n.turn('side', f); } if (d > 260 && !L.said.back) L.said.back = true; else if (d < 120 && L.said.back) { L.said.back = false; if (!show.chat) { L.mood = 'wink'; show.talk('nora', '绿灯底下，这边。', 2); }; } }
  }
  async function arrive(first) {
    const n = A.nora, L = lead; L.at = 'door'; const still = () => T.phase === 'nora' && lead === L && n.area === 'capital'; const line = '别进正门，进去了咱俩都得买一袋。绿灯底下，这边。';
    if (!first) { await show.until(() => !still() || Math.hypot(n.x - show.me.x, n.y - show.me.y) < 200); if (!still()) return; n.turn('up'); for (let i = 0; i < 4; i++) { pose(n, 'nora_knock' + (i % 2)); if (i % 2) snd.knock(); await show.wait(0.17); if (!still()) return; } }
    // Aside on whichever side the player has left open.
    const m = show.me, spot = POST[m.x < n.x + 6 && m.x > 1730 ? 1 : 0]; n.go(show.way(n, ...spot), { speed: 92 }); let k = 0; await show.until(dt => (k += dt) > 4 || !n.path || !still()); if (!still()) return; n.path = null; n.turn('side', Math.sign(m.x - n.x) || 1); L.mood = 'shy'; show.talk('nora', line, 4.6); L.at = 'post';
  }

  /* ---------- E: a chair, then the metal ---------- */
  function table(g, p) {
    close(g, 'bg_table', 0, 0); if (p.shield > 0) close(g, 'shield', 58, lerp(-70, 66, p.shield)); if (p.bun > 0) { const y = lerp(-60, 60, p.bun); close(g, 'bundle', 196, y); if (p.off < 1) close(g, 'maeve_flat', 214, y - 26 - p.off * 170); }
    if (p.slip > 0) { const y = lerp(-90, 104, p.slip); close(g, 'order_one', 176, y); if (p.let < 1) close(g, 'maeve_pinch', 184, y + 4 - p.let * 190); }
    if (p.hand > 0) close(g, 'hero_rest', 152 - p.doubt * 10, lerp(350, 206, p.hand) + p.doubt * 26);
  }
  async function sceneE() {
    T.phase = 'maeve'; if (lead) lead.at = 'in'; T.stay = false;
    await show.play('一把就够', async s => {
      const n = A.nora, m = A.maeve; n.on = false; n.path = null; n.solid = true; n.side = null; let still = 0, y0 = 0; await s.until(dt => { still = Math.abs(show.me.y - y0) < 0.05 ? still + dt : 0; y0 = show.me.y; return still > 0.18 && show.me.y < 296; });
      show.shot(w => (w ? [162, 200] : [160, 216]), { rate: 3 }); await s.goto(136, 273, { speed: 0.6 }); show.face('up'); snd.step(); n.at(LAMP, 200, 310); await n.go([[187, 290], [222, 284]], { speed: 104, clock: s.until }); n.turn('side', -1);
      pose(n, 'nora_talk'); const call = s.say('梅芙！你要的铁匠。', NORA('proud'), 0.7); await s.wait(0.45); pose(m, 'maeve_greet'); await call;
      pose(n, 'nora_proud'); await s.say('这回你先问过人家肯不肯了吧？', MAEVE('greet'), 0.8); pose(n, 'nora_oh'); show.face('side', 1); show.look({ face: { brow: 'up', eyes: 'calm', mouth: 'corner' } }); await s.wait(0.35); pose(n, 'nora_shy'); await s.say('……现在问也来得及。', NORA('shy'), 0.8); s.hush(); pose(n, 'nora_tender'); show.look({ face: 'calm' });

      // Book shut, sack off the stool, stool to the guest.
      T.ledger = 'shut'; snd.snug(); await s.wait(0.2); show.face('up'); m.pack = 'cast'; await m.go([[118, 213], [180, 213]], { speed: 92, clock: s.until }); m.turn('down'); const bag = T.bag, st = T.stool; await s.run(0.18, k => { m.dy = Math.round(3 * k); }); snd.paper();
      const lift = [bag.x, bag.y, bag.lift]; await s.run(0.34, k => { m.dy = Math.round(3 * (1 - k)); bag.x = lerp(lift[0], m.x + 9, ease(k)); bag.y = lerp(lift[1], m.y + 0.6, ease(k)); bag.lift = lerp(lift[2], 28, ease(k)); }); m.turn('side', 1); m.over = null; await s.run(0.1, k => { bag.x = m.x + lerp(9, 15, k); });
      const from = [bag.x, bag.y]; await s.run(0.4, k => { m.dy = Math.round(Math.sin(k * 3.14) * 3); bag.x = lerp(from[0], 212, ease(k)); bag.y = lerp(from[1], 207, ease(k)); bag.lift = lerp(28, 0, ease(k)); }); m.dy = 0; snd.thud(); await s.wait(0.16);
      m.go([[192, 220]], { speed: 84 }); await s.until(() => !m.path); m.turn('down'); show.face('side', 1); snd.scrape(); m.go([[194, 230]], { speed: 34 }); await s.run(0.5, k => { st.y = lerp(238, 263, ease(k)); st.x = lerp(194, 179, ease(k)); }); await s.until(() => !m.path); m.turn('side', -1); show.look({ face: 'smile' }); await s.wait(0.6);

      await s.insert(table, async p => {
        Object.assign(p, { rise: 24, shield: 0, bun: 0, off: 0, slip: 0, let: 0, hand: 0, doubt: 0 }); await s.run(0.4, k => { p.shield = ease(k); }); snd.clang(false, 0.25); await s.say('巡防队的艾琳，左手得举盾。右手一只手使的剑，你能打吗？', MAEVE('greet'), 0.8); s.hush(); snd.scrape(); await s.wait(0.2);
        await s.run(0.5, k => { p.bun = ease(k); }); snd.thud(); await s.run(0.26, k => { p.off = ease(k); }); s.run(0.45, k => { p.hand = ease(k); }); const ask = s.say('你没见过我打的剑，就肯把料给我？', HERO({ brow: 'up', eyes: 'calm', mouth: 'open' }), 0.8); await s.wait(0.6); await s.run(0.4, k => { p.doubt = ease(k); }); await ask;
        const give = s.say('所以只给你一把的料。哈克队长验过，我就请你入会。', MAEVE('invite'), 1.2); await s.wait(0.3); snd.paper(); await s.run(0.55, k => { p.slip = ease(k); }); await s.wait(0.5); await s.run(0.3, k => { p.let = ease(k); }); await give; s.hush(); await s.run(0.55, k => { p.doubt = 1 - ease(k); }); snd.snug(); await s.wait(1);
      });
      show.look({ face: { brow: 'up', eyes: 'calm', mouth: 'smile' } }); await s.wait(0.5);
    }, () => {
      const n = A.nora, m = A.maeve; T.table = 'done'; T.phase = 'done'; m.dy = 0; m.path = null; setLamp(); n.solid = true; n.at(LAMP, 222, 284).turn('side', -1); n.side = null; show.put(136, 273); show.face('up'); show.shot(null); setGoal('');
    });
    T.last = (T.last || 0) + 1; show.held = true; lastPage({ title: '停在这张桌子', ticket: ['巡防剑一把', '街灯出料', '哈克验剑'], text: ['下一炉还没开。样片到这里结束，等审阅。'], onAgain: () => location.reload(), onStay: () => { show.held = false; } });
  }

  /* ---------- jumps for looking at one part ---------- */
  function jump(k) {
    if (k === 'walk') return; const enter = (a, x, y) => show.enter(a, x, y);
    if (k === 'c') enter(HALL, 366.6, 540); if (k === 'd') { T.queue = 'done'; T.phase = 'rejected'; setGoal(GOAL.out); enter(HALL, 366.6, 528); }
    if (k === 'e') { T.queue = 'done'; T.met = true; T.phase = 'nora'; setGoal(GOAL.nora); enter('capital', 1700, 218); const n = A.nora.at('capital', ...WAY[8]); n.side = 'back'; n.turn('side', -1); lead = { at: 'way', path: [], hold: 0, said: { arch: true, bun: true } }; }
  }
  return { entered, hide, offer, interact, each, notes, jump, sceneC, sceneD, sceneE };
}
