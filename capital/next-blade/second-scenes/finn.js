// F · 芬恩示范。玩家把料背回铺子，走到铁砧边才开始。只讲「为什么单手」，数值和配料留给锻造界面。
import { snd } from '../../forge/sound.js';
import { plainLook, swordFlat } from '../../forge/sword.js';
import { clamp, ease, lerp } from '../show.js';
import { backdrop, piece, scene, shake, small } from './kit.js';
import { RIM, along } from './rim.js';
import { slip } from './ticket.js';

const BOSS = [226, 350], FINN = [166, 352], LID = [170, 424], PACK = [206, 346], FIRE = [138, 322];

export function createFinnScene(show, k) {
  const { deps, say, pause, state } = k, M = show.moves, me = show.me, calm = deps.calm;
  const put = (name, x, y, r, art) => { drop(name); show.things.push({ id: 'ss-' + name, area: 'shop', x, y, r, top: 40, solid: false, draw: (g, px, py) => small(g, art, px, py) }); };
  const drop = name => { const i = show.things.findIndex(o => o.id === 'ss-' + name); if (i >= 0) show.things.splice(i, 1); };

  /* 盾沿：柄从腰上往左上抽，长的会撞到桶盖边 */
  function rim(g, p) {
    const j = p.hit != null && !calm ? Math.round(shake(show.time - p.hit, 3, 46, 9)) : 0;
    piece(g, 'rim_finn', j >> 1, 0);
    const [hx, hy] = along(p.pull);
    g.save(); g.translate(Math.round(hx), Math.round(hy)); g.rotate(Math.atan2(RIM.out[0], -RIM.out[1]) + (p.tilt || 0)); piece(g, p.kind === 'long' ? 'grip_long' : 'grip_short', 0, 0); g.restore();
    piece(g, 'rim_belt', j >> 1, 0);
    if (p.hand > 0) { const [x, y] = along(p.pull + RIM.hold); piece(g, 'finn_grab', x - (1 - p.hand) * 90, y + (1 - p.hand) * 70); }
    piece(g, 'rim_lid', j, -Math.abs(j));
    if (p.hit != null) { const t = show.time - p.hit; if (t < 0.16) { g.fillStyle = t < 0.07 ? '#fffbe0' : '#ffd070'; const r = 6 + t * 150; for (let i = 0; i < 8; i++) { const q = i * 0.785 + 0.3, m = 2 + (i % 2) * 2; g.fillRect(Math.round(RIM.edge[0] + Math.cos(q) * r), Math.round(RIM.edge[1] + Math.sin(q) * r), m, m); } } }
  }
  /* 对照：两把剑护手对齐，亮出握手的位置 */
  function pair(g, p) {
    backdrop(g, 'forge');
    const row = (form, handle, y, hands, q) => {
      if (q <= 0) return; const c = shade(form, handle, q < 1 || p.lit !== form), x = 24 - Math.round((1 - ease(clamp(q, 0, 1))) * 60) + (form === 'broad' ? 0 : 28);
      g.drawImage(c, x, Math.round(y - c.height / 2)); for (let i = 0; i < hands; i++) if (p.hands > i) piece(g, 'fist', x + (form === 'broad' ? 32 + i * 27 : 33), y);
    };
    row('broad', 'leather', 70, 2, p.a); row('willow', 'wood', 158, 1, p.b);
  }
  const dark = new Map();
  function shade(form, handle, on) { const key = form + on; let c = dark.get(key); if (c) return c; const s = swordFlat(plainLook(form), handle, {}); c = document.createElement('canvas'); c.width = s.width; c.height = s.height; const g = c.getContext('2d'); g.drawImage(s, 0, 0); if (on) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#6d5a78'; g.fillRect(0, 0, c.width, c.height); } dark.set(key, c); return c; }

  function rest(done) {
    const f = k.actor('finn'); M.clear(f); M.clear(me); f.path = null; f.over = f.under = null; f.mine = null; f.face = null; f.dy = 0; f.solid = true;
    if (show.area !== 'shop') show.enter('shop', ...BOSS); show.dim(null); f.at('shop', ...(done ? FIRE : FINN)).turn('side', done ? -1 : 1); f.on = true;
    show.put(...BOSS); show.face(done ? 'up' : 'side', -1); put('lid', LID[0], LID[1], 0, 'lid_lean'); if (done) put('pack', PACK[0], PACK[1], 10, 'pack'); else drop('pack');
    k.carry(!done); state.pack = done ? 'anvil' : 'back'; state.slip = done ? 'anvil' : 'apron'; show.shot(null, done ? {} : { cut: true });
  }

  function finn(order = {}) {
    k.begin('finn', order); const at = [me.x, me.y], f0 = k.actor('finn'), was = f0.on && f0.area === 'shop' ? [f0.x, f0.y] : FIRE; rest(false);
    if (Math.hypot(at[0] - BOSS[0], at[1] - BOSS[1]) < 90) show.put(...at); f0.at('shop', ...was);
    return scene(show, pause, '还剩几只手', async s => {
      const f = k.actor('finn'); show.shot(w => (w ? [204, 316] : RIM.shot.shop), { rate: 3.2 }); f.turn('side', 1);
      f.go(show.way(f, ...FINN), { speed: 92, clock: s.until }).catch(() => {}); await s.goto(...BOSS, { speed: 0.6 });
      // 卸料：先弯腰，东西着地才直起来
      show.face('side', -1); await s.run(0.22, q => { show.look({ dy: Math.round(3 * ease(q)) }); }); k.carry(false); put('pack', PACK[0], PACK[1], 10, 'pack'); snd.thud(); state.pack = 'anvil'; await s.run(0.26, q => { show.look({ dy: Math.round(3 * (1 - ease(q))) }); }); show.look({ face: 'calm' });
      await s.until(() => !f.path); f.turn('side', 1); await M.act(me, 'take', { to: [me.x - 6, me.y - 34], stay: true }); snd.paper(); await M.hand(me, f, g => slip(g, 0, -3), { angle: 0.1, turn: 0, on: { swap: () => { snd.snug(); state.slip = 'finn'; } } });
      f.face = { eyes: 'down', brow: 'calm', mouth: 'calm' }; await M.act(f, 'think', { to: null, hold: g => slip(g, 0, -4), stay: true, face: { eyes: 'down', brow: 'up', mouth: 'calm' } }); await s.wait(0.25); f.fx.face = 'oh'; await say(s, 'f1');
      show.look({ face: 'calm' }); M.act(me, 'give', { to: [me.x - 26, me.y - 48], stay: true }).catch(() => {}); await say(s, 'f2'); s.hush(); M.rest(me);
      // 他想了一下，转身去拿桶盖
      f.fx.face = { brow: 'up', eyes: 'up', mouth: 'calm' }; await s.wait(0.45); await M.act(f, 'tuck', { on: { gone: () => { f.fx.hold = null; state.slip = 'finn'; } } }); M.clear(f);
      await f.go(show.way(f, LID[0], LID[1] - 14), { speed: 118, clock: s.until }); f.turn('down'); await s.run(0.16, q => { f.dy = Math.round(4 * q); }); drop('lid'); snd.scrape(); f.mine = 'finn_carry'; await s.run(0.2, q => { f.dy = Math.round(4 * (1 - q)); }); await s.wait(0.12); f.mine = null; f.over = (g, x, y) => small(g, 'lid_side', x + 6, y - 26);
      await f.go(show.way(f, ...FINN), { speed: 112, clock: s.until }); f.over = null; f.turn('down'); f.mine = 'finn_ready'; await s.wait(0.16); f.mine = 'finn_lid'; snd.knock(); await M.act(f, 'nod');
      await say(s, 'f3'); s.hush(); f.mine = 'finn_grab'; await s.wait(0.35);

      await s.insert(rim, async p => {
        Object.assign(p, { rise: 24, kind: 'long', pull: 0, hand: 0, hit: null }); await s.run(0.34, q => { p.hand = ease(q); }); snd.snug(); await s.wait(0.2);
        // 抽到一半，柄尾撞上盖沿，弹回来一点
        await s.run(0.3, q => { p.pull = lerp(0, 22, q * q); }); p.hit = show.time; snd.clang(false, 0.15); await s.run(0.1, q => { p.pull = lerp(22, 15, q); p.tilt = 0.05 * q; }); await s.wait(0.35);
        await say(s, 'f4'); const ask = say(s, 'f5'); await s.wait(0.2); await s.run(0.4, q => { p.pull = lerp(15, 0, ease(q)); p.tilt = 0.05 * (1 - q); }); await s.run(0.3, q => { p.hand = 1 - ease(q); }); await ask; s.hush(); await s.wait(0.3);
      });
      f.mine = 'finn_lid'; show.look({ face: { brow: 'up', eyes: 'calm', mouth: 'calm' } });
      await s.insert(pair, async p => {
        Object.assign(p, { rise: 18, a: 0, b: 0, hands: 0, lit: null }); await s.run(0.3, q => { p.a = q; }); p.hands = 1; snd.snug(); await s.wait(0.22); p.hands = 2; snd.snug(); await s.wait(0.5); p.hands = 1; await s.run(0.3, q => { p.b = q; }); p.lit = 'willow'; snd.ding(); await say(s, 'f6'); s.hush();
      });
      // 换短柄，同一个动作再来一次：什么声音也没有
      await s.insert(rim, async p => {
        Object.assign(p, { rise: 24, kind: 'short', pull: 0, hand: 1, hit: null }); await s.wait(0.25); await s.run(0.62, q => { p.pull = lerp(0, 96, ease(q)); }); await s.wait(0.6);
      });
      f.mine = 'finn_lid'; await say(s, 'f7'); s.hush(); f.mine = null; f.over = (g, x, y) => small(g, 'lid_side', x + 6, y - 26); await f.go(show.way(f, LID[0], LID[1] - 14), { speed: 118, clock: s.until }); f.over = null; put('lid', LID[0], LID[1], 0, 'lid_lean'); snd.knock();
    }, () => { rest(true); k.end('finn'); deps.onGoal?.('开炉 · 单手巡防剑'); deps.onForge?.({ from: 'finn', ...order }); });
  }
  // 玩家进铺以后、走到铁砧之前：桶盖先摆好，背着料随便走
  finn.prepare = () => { const f = k.actor('finn'); f.at('shop', ...FIRE).turn('side', -1); f.on = true; put('lid', LID[0], LID[1], 0, 'lid_lean'); };
  finn.near = () => show.area === 'shop' && Math.hypot(me.x - 214, (me.y - 350) * 1.2) < 52;
  return finn;
}
