// H2 · 梅芙来送请柬，艾琳回头一问，空钩，落印收章。只是邀请：不授会籍，不下新订单。
import titleURL from '../art/title.png?inline';
import { snd } from '../../forge/sound.js';
import { close, clamp, ease, lerp } from '../show.js';
import { MARK } from '../../forge/sword.js';
import { backdrop, bust, lips, piece, scene } from './kit.js';
import { STREET } from './patrol.js';
import { plain } from './ticket.js';

const title = Object.assign(new Image(), { src: titleURL });
export function createEnding(show, k) {
  const { deps, say, pause, state } = k, M = show.moves, me = show.me, calm = deps.calm, S = STREET;
  const near = (g, p) => { backdrop(g, 'street'); bust(g, lips(show, p, p.open), 176, 230); };
  function card(g, p) {      // 和接票同一张桌面角度，不过这回两只手都是松的
    piece(g, 'bg_stone', 0, 0) || backdrop(g, 'street'); const x = Math.round(p.x), y = Math.round(p.y); if (p.maeve > 0) piece(g, 'maeve_press', x + Math.round((1 - p.maeve) * 170), y - Math.round((1 - p.maeve) * 120));
    if (p.hero > 0) piece(g, 'hero_hand', x - Math.round((1 - p.hero) * 120), y + Math.round((1 - p.hero) * 150)); piece(g, 'invite_big', x, y);
    if (p.hero > 0.9) { piece(g, 'hero_shade', x, y); piece(g, 'hero_thumb', x, y); } if (p.maeve > 0) { const mx = x + Math.round((1 - p.maeve) * 170), my = y - Math.round((1 - p.maeve) * 120); if (p.maeve > 0.9) piece(g, 'maeve_shade', mx, my); piece(g, 'maeve_thumb', mx, my); }
  }
  function hooks(g, p) {      // 开头那排空钩：一只已经挂过剑，旁边的还空着
    close(g, 'bg_hooks', Math.round(p.x), 0); close(g, 'bg_hooks', Math.round(p.x) + 340, 0); for (const [x, on] of [[70, 0], [170, 1], [270, 0]]) { close(g, 'hook_base', x + p.x, 58); close(g, 'hook', x + p.x, 60 + (on && !calm ? Math.round(Math.sin(p.t * 3) * Math.exp(-p.t) * 1) : 0)); }
    g.fillStyle = 'rgba(255,196,110,.16)'; g.beginPath(); g.moveTo(120 + p.glow * 30, 0); g.lineTo(230 + p.glow * 30, 0); g.lineTo(290 + p.glow * 40, 230); g.lineTo(90 + p.glow * 40, 230); g.fill();
  }
  function rest(item, done) {
    const e = k.actor('eileen'), m = k.actor('maeve'); for (const a of [e, m]) { M.clear(a); a.path = null; a.over = a.under = null; a.mine = null; a.dy = 0; } M.clear(me); show.dim(null); e.pose = null; e.item = item || e.item; e.mood = null;
    if (show.area !== 'capital') show.enter('capital', ...S.hero); show.put(...S.hero); show.face('side', 1); e.at('capital', ...S.eileen).turn('down', -1); m.at('capital', ...(done ? S.maeve : S.from)); m.turn('down'); e.on = !done; m.on = false; show.shot(null, done ? {} : { cut: true }); if (done) state.invited = true;
  }
  return function ending(item) {
    k.begin('ending', item); rest(item, false);
    return scene(show, pause, '收章', async s => {
      const e = k.actor('eileen'), m = k.actor('maeve'), wide = w => (w ? [226, 360] : [196, 380]); show.shot(wide, { cut: true }); e.mood = { brow: 'soft', eyes: 'down', mouth: 'corner' }; await s.wait(0.4);
      // 艾琳让到左边，梅芙从右边过来
      e.go(show.way(e, 138, 430), { speed: 70, clock: s.until }).then(() => { e.turn('down', 1); e.mood = { eyes: 'right', brow: 'calm', mouth: 'calm' }; }).catch(() => {}); m.on = true; await m.go(show.way(m, ...S.maeve), { speed: 76, clock: s.until }); m.turn('down'); m.mine = 'maeve_calm'; show.face('side', 1);
      await say(s, 'h3'); s.hush(); m.mine = 'maeve_soft';
      await s.insert(card, async p => { Object.assign(p, { rise: 22, x: 40, y: -30, maeve: 0, hero: 0 }); await s.run(0.36, q => { p.maeve = ease(q); }); snd.paper(); await s.run(0.4, q => { p.x = lerp(40, 0, ease(q)); p.y = lerp(-30, 0, ease(q)); }); const w = say(s, 'h4'); await s.wait(0.5); await s.run(0.4, q => { p.hero = ease(q); }); snd.snug(); await s.wait(0.12); await s.run(0.36, q => { p.maeve = 1 - ease(q); }); await w; s.hush(); });
      await s.insert(near, async p => { Object.assign(p, { rise: 0, face: 'maeve_calm' }); const w = say(s, 'h5'); p.talk = true; p.open = 'maeve_talk'; await s.until(() => !s.st.typing); p.face = 'maeve_blink'; await s.wait(0.12); p.face = 'maeve_soft'; await w; s.hush(); });
      await M.act(me, 'tuck'); m.mine = null; m.go(show.way(m, ...S.from), { speed: 80, clock: s.until }).then(() => { m.on = false; }).catch(() => {});
      // 走出几步，又回头
      await e.go(show.way(e, ...S.far), { speed: 76, clock: s.until }); await s.wait(0.25); show.shot(w => (w ? [200, 360] : [146, 388]), { rate: 3 }); show.face('side', -1); e.turn('side', 1); await s.wait(0.3);
      await s.insert(near, async p => { Object.assign(p, { rise: 0, face: 'eileen_calm' }); await say(s, 'h6'); s.hush(); p.face = 'eileen_smile'; await s.wait(0.35); });
      await say(s, 'h7'); s.hush(); e.mood = { brow: 'soft', eyes: 'calm', mouth: 'smile' }; e.turn('down', 1); await s.wait(0.5);
      await s.insert(hooks, async p => { Object.assign(p, { rise: 0, x: 0, t: 0, glow: 0 }); await s.run(2.1, (q, t) => { p.t = t; p.glow = ease(q); }); });
      // 落印：字先出来，炉印盖下去
      let q0 = 0, seal = 0; s.art = g => { const W = s.st.W, H = s.st.H, c = Math.max(1, Math.floor(Math.min(W * 0.86 / 166, H * 0.3 / 66) * 2) / 2), x = Math.round((W - 166 * c) / 2), y = Math.round(H * 0.42 - 33 * c); g.imageSmoothingEnabled = false; g.globalAlpha = 0.86 * q0; g.fillStyle = '#160c16'; g.fillRect(0, 0, W, H); g.globalAlpha = q0; g.drawImage(title, x, y, 166 * c, 66 * c); plain(g, '第一章', Math.round(W / 2), y - 10 * c, '#ebd3a6', c * 12); plain(g, '完', Math.round(W / 2 - 10 * c), y + 84 * c, '#ebd3a6', c * 12);
        if (seal > 0) { const z = Math.round(2.4 * c * (1 + (1 - seal) * 1.2)), ox = Math.round(W / 2 + 14 * c), oy = y + Math.round(68 * c); g.globalAlpha = Math.min(1, seal * 1.5); g.fillStyle = '#b8402a'; g.fillRect(ox - z, oy - z, z * 9, z * 8); for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) if (MARK[j][i] !== '.') { g.fillStyle = '#ffe7ae'; g.fillRect(ox + i * z, oy + j * z, z, z); } } g.globalAlpha = 1; };
      await s.run(calm ? 0.15 : 0.5, q => { q0 = q; }); await s.wait(0.5); await s.run(calm ? 0.1 : 0.18, q => { seal = ease(clamp(q, 0, 1)); }); snd.stamp?.() ?? snd.thud(); s.tapped(); let t = 0; await s.until(dt => (t += dt) > 3.2 || (t > 0.6 && s.tapped()));
    }, () => { rest(item, true); k.end('ending'); deps.onGoal?.(''); });
  };
}
