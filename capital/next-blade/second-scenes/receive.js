// F · 后屋接票。接在 guild.js 推料那一镜后面：料和单子已经在桌上。
import { snd } from '../../forge/sound.js';
import { clamp, ease, lerp } from '../show.js';
import { backdrop, bust, piece, small, scene } from './kit.js';
import { TH, TW, slip, ticket } from './ticket.js';

export const LAMP = 'lamp-backroom';
const HERE = [136, 273], MAEVE = [150, 230], NORA = [232, 283], ON = { slip: [140, 262.5, 226], pack: [116, 262.6, 240] };

export function createReceive(show, k) {
  const { deps, say, pause, state } = k, M = show.moves, me = show.me, calm = deps.calm;
  const lay = (name, x, y, py, draw) => { const o = { id: 'ss-' + name, area: LAMP, x, y, r: 0, top: 40, solid: false, draw: (g, px, q) => draw(g, px, q - y + py) }; show.things.push(o); return o; };
  const drop = name => { const i = show.things.findIndex(o => o.id === 'ss-' + name); if (i >= 0) show.things.splice(i, 1); };

  /* 近景：单子在两只手中间。手背和指头在纸后，拇指压在纸前；四层都按整张画布的坐标出图 */
  const Q = [[72, 83.5], [198, 33.6], [270, 141.5], [130, 201]], on = (u, v) => { const [a, b, c, d] = Q, f = i => lerp(lerp(a[i], b[i], u), lerp(d[i], c[i], u), v); return [f(0), f(1)]; };      // 单子四角；u、v 是纸面上的位置
  const LINES3 = [[26, 48, 100], [37, 73, 80], [42, 98, 80]];
  function hands(g, p) {
    piece(g, 'bg_table', 0, 0);
    const x = Math.round(p.x), y = Math.round(p.y), hx = x - Math.round((1 - p.hero) * 120), hy = y + Math.round((1 - p.hero) * 150), mx = x + Math.round((1 - p.maeve) * 170), my = y - Math.round((1 - p.maeve) * 120 + p.lift * 3);
    g.fillStyle = 'rgba(60,22,8,.34)'; g.beginPath(); Q.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a + x + 5, b + y + 7)); g.fill();
    if (p.hero > 0) piece(g, 'hero_hand', hx, hy); if (p.maeve > 0) piece(g, p.lift ? 'maeve_open' : 'maeve_press', mx, my);
    piece(g, 'slip_big', x, y);
    if (p.read >= 0) LINES3.forEach(([u, v, w], i) => { const q = clamp(p.read - i, 0, 1); g.fillStyle = '#c4512e'; for (let j = 0; j < w * q; j++) { const [a, b] = on((u + j) / 140, v / 128); g.fillRect(Math.round(a + x), Math.round(b + y), 2, 2); } });
    if (p.grip > 0) { g.strokeStyle = '#c79a5e'; g.lineWidth = 1; for (const [u, v, w] of [[36, 118, 16], [40, 112, 9]]) { const a = on(u / 140, v / 128), b = on((u + w * p.grip) / 140, (v - 5) / 128); g.beginPath(); g.moveTo(a[0] + x, a[1] + y); g.lineTo(b[0] + x, b[1] + y); g.stroke(); } }
    if (p.hero > 0.9) { piece(g, 'hero_shade', hx, hy); piece(g, 'hero_thumb', hx, hy + (p.grip > 0.5 ? 1 : 0)); }
    if (p.maeve > 0.9 && !p.lift) { piece(g, 'maeve_shade', mx, my); piece(g, 'maeve_thumb', mx, my); } else if (p.lift && p.maeve > 0.9) piece(g, 'maeve_open_front', mx, my);
  }
  /* 近脸：一条横幅，只看眼睛和嘴 */
  function near(g, p) { backdrop(g, 'lamp'); bust(g, p.face, 176 + Math.round(p.x), 230); }

  function rest(done) {      // 演完、跳过、重来，都落在这里
    const n = k.actor('nora'), m = k.actor('maeve'); for (const a of [n, m]) { if (!a) continue; M.clear(a); a.path = null; a.mine = null; a.over = a.under = null; a.dy = 0; a.on = true; a.solid = true; }
    M.clear(me); show.dim(null);
    n?.at(LAMP, ...NORA).turn('side', -1); if (n) n.side = null; m?.at(LAMP, ...(done ? [118, 213] : MAEVE)).turn('down'); if (m && done) m.mine = 'maeve_calm';
    if (show.area !== LAMP) show.enter(LAMP, ...HERE); show.put(...HERE); drop('slip'); drop('pack');
    if (!done) { lay('slip', ON.slip[0], ON.slip[1], ON.slip[2], (g, x, y) => small(g, 'slip_flat', x, y)); lay('pack', ON.pack[0], ON.pack[1], ON.pack[2], (g, x, y) => small(g, 'pack', x, y)); }
    state.pack = done ? 'back' : 'table'; state.slip = done ? 'apron' : 'table'; k.carry(done); show.face(done ? 'down' : 'up'); show.shot(null, done ? {} : { cut: true });
  }

  return function receive(order = {}, { said = false } = {}) {
    k.begin('receive', order); rest(false);
    return scene(show, pause, '梅芙松手', async s => {
      const n = k.actor('nora'), m = k.actor('maeve'), wide = () => innerWidth > innerHeight * 1.1;
      m.mine = 'maeve_calm'; show.shot(w => (w ? [156, 200] : [152, 214]), { cut: true }); await s.wait(0.35);
      if (!said) { m.mine = 'maeve_talk'; await say(s, 'r1'); s.hush(); m.mine = 'maeve_calm'; }
      // 先看单子，再伸手
      show.look({ face: { brow: 'calm', eyes: 'down', mouth: 'calm' } }); await s.wait(0.45); M.act(me, 'touch', { to: [ON.slip[0] - 2, ON.slip[2] + 4], side: 'R', stay: true, face: { eyes: 'down' } }).catch(() => {}); m.mine = 'maeve_press'; await s.wait(0.34); snd.paper();
      await s.insert(hands, async p => {
        Object.assign(p, { rise: 20, x: 6, y: -8, hero: 0, maeve: 1, lift: 0, grip: 0, read: -1, pack: 0 }); drop('slip');
        await s.run(0.5, q => { p.hero = ease(q); }); snd.snug(); await s.wait(0.12);
        // 往回带了一点，没带动：她的拇指还在上面
        await s.run(0.22, q => { p.x = lerp(6, 0, ease(q)); p.y = lerp(-8, -3, ease(q)); }); await s.run(0.16, q => { p.x = lerp(0, 3, ease(q)); p.y = lerp(-3, -5, ease(q)); });
        const look = say(s, 'r2'); await s.run(1.5, q => { p.read = q * 3; }); await look; s.hush(); await s.wait(0.3);
        const yes = say(s, 'r3'); await s.wait(0.35); p.grip = 1; snd.snug(); await s.run(0.14, q => { p.y = -5 + Math.round(2 * ease(q)); }); await yes; s.hush(); await s.wait(0.42);
        // 他握稳了，她才抬起拇指，手慢慢退出画面
        p.lift = 1; snd.paper(); await s.wait(0.24); await s.run(0.5, q => { p.maeve = 1 - ease(q); p.x = lerp(3, -14, ease(q)); p.y = lerp(-3, 10, ease(q)); }); p.read = -1; await s.wait(0.5);
      });
      state.slip = 'hand'; m.mine = 'maeve_soft'; M.set(me, { hand: 'chest', side: 'R', hold: g => slip(g, 0, -4), face: { eyes: 'down' } });
      await s.insert(near, async p => { Object.assign(p, { rise: 0, face: 'maeve_calm', x: 0 }); await s.wait(0.55); p.face = 'maeve_blink'; await s.wait(0.12); p.face = 'maeve_soft'; const w = say(s, 'r4'); await s.wait(0.5); p.face = 'maeve_talk'; await s.until(() => !s.st.typing); p.face = 'maeve_soft'; await w; s.hush(); await s.wait(0.2); });
      // 单子收进围裙，再去背料
      show.look({ face: 'calm' }); await M.act(me, 'tuck', { on: { gone: () => { me.fx.hold = null; state.slip = 'apron'; snd.paper(); } } });
      show.face('side', -1); await s.wait(0.12); await M.act(me, 'take', { to: [ON.pack[0] + 14, ON.pack[2] - 2], stay: true }); await s.wait(0.1); snd.scrape();
      M.clear(me); drop('pack'); show.face('up'); k.carry(true, 'lift'); state.pack = 'back'; snd.clang(true, 0.1); await s.run(0.16, q => { show.look({ dy: Math.round(3 * Math.sin(q * 1.57)) }); }); await s.run(0.3, q => { show.look({ dy: Math.round(3 * (1 - ease(q))) }); }); k.carry(true);
      await s.wait(0.2); show.face('side', 1); show.look({ face: { brow: 'worry', eyes: 'calm', mouth: 'corner' } }); n.turn('side', -1); n.sprite = 'nora_talk'; await say(s, 'r5'); s.hush(); n.sprite = 'nora_tender'; await M.act(me, 'nod');
      m.mine = null; m.go([[118, 213]], { speed: 84, clock: s.until }).catch(() => {});
      // 单子缩到角上，变成目标小签
      if (deps.goalAt) { snd.paper(); await s.run(calm ? 0.2 : 0.6, q => { const u = ease(q); s.art = g => { const to = deps.goalAt(s.st), kx = lerp(1.15, 0.2, u), x = lerp(s.st.W / 2, to[0], u), y = lerp((s.st.free.y0 + s.st.free.y1) / 2, to[1], u); g.imageSmoothingEnabled = false; if (calm) g.globalAlpha = 1 - u; g.drawImage(ticket(), Math.round(x - TW * kx / 2), Math.round(y - TH * kx / 2), Math.round(TW * kx), Math.round(TH * kx)); g.globalAlpha = 1; }; }); s.art = null; }
    }, () => { rest(true); k.end('receive'); deps.onGoal?.('回七号铺 · 打巡防剑'); }, () => k.carry(true));
  };
}
