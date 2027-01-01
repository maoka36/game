// G · 哈克验剑。合不合格、为什么、有没有成功收据，全由外面说了算，这里只照着演。
//   inspect(item, { ok:false, reason:{ code:'two'|'heavy'|'light'|'steel', text? } })   返工：演一个毛病，剑还给玩家，不盖章
//   inspect(item, { ok:true })                                                      验完待签收：剑停在哈克手里
//   inspect.sign(item, { receiptNo, paidGold })                                     写盘成功、拿到收据以后才叫：签字、交剑
import { snd } from '../../forge/sound.js';
import { clamp, ease, lerp } from '../show.js';
import { flat, held } from './blade.js';
import { TAKE } from './guard.js';
import { SMITH as HERO, HARK, OFFER, OFFER_ANGLE, PRESENT, EXAMINE, STEP_BACK, WAIT as EIL } from './handoff.js';
import { backdrop, bust, lips, piece, scene, shake } from './kit.js';

const DOOR = [214, 488], CODES = ['two', 'heavy', 'light', 'steel'];
export function createInspect(show, k) {
  const { deps, say, pause, state } = k, M = show.moves, me = show.me, calm = deps.calm;
  const put = item => (g, x, y) => { g.save(); g.translate(x ?? 0, y ?? 0); held(g, item, 0); g.restore(); };

  // 哈克握着柄的那只手，胳膊从下面来：深蓝大衣袖、金边、皮手套
  function arm(g, X, Y, turn) {
    const r = (k, ...q) => { g.fillStyle = k; g.fillRect(...q); }; g.save(); g.translate(X, Y); g.rotate(-Math.PI / 2 + turn); piece(g, 'grip_fist', 0, 0);
    r('#17152a', -150, -26, 104, 52); r('#2b3868', -150, -24, 102, 48); r('#3c4c84', -150, -24, 102, 9); r('#1f2850', -150, 8, 102, 16); r('#17152a', -66, -26, 2, 52); r('#e8c46a', -62, -24, 4, 48); r('#a87a34', -62, 8, 4, 16); r('#e8c46a', -54, -24, 3, 48); r('#a87a34', -54, 8, 3, 16); g.restore();
  }
  /* 看刃：剑横在他眼前，光从根走到尖。钢不够时光走到一半就散 */
  function sight(g, p) {
    backdrop(g, 'forge'); bust(g, p.face, 188, 236 + Math.round(p.sink || 0));
    const c = flat(p.item), L = 0.95, X0 = 316; g.save(); g.translate(X0 + Math.round(p.x), 176); g.rotate(-0.1 + (p.tilt || 0)); g.scale(-L, L); g.imageSmoothingEnabled = false; g.drawImage(c, 40, -c.height / 2);
    if (p.light >= 0) { const w = c.width, u = clamp(p.light, 0, 1), x = 40 + 108 + (w - 118) * u; g.globalCompositeOperation = 'lighter'; for (let i = -9; i <= 9; i++) { const a = 1 - Math.abs(i) / 10; g.globalAlpha = a * (p.dim ?? 1) * 0.75; g.fillStyle = '#fff3c4'; g.fillRect(Math.round(x + i * 2), -7, 2, 13); } }
    g.restore();
    { const b = -0.1 + (p.tilt || 0), d = -(40 + 70) * L; arm(g, X0 + Math.round(p.x) + Math.cos(b) * d, 176 + Math.sin(b) * d, b + 0.12); }
    if (p.stop) { g.fillStyle = '#ffdf8a'; const x = X0 - (40 + 108 + (c.width - 118) * p.light) * L, y = 176 + ((40 + 108 + (c.width - 118) * p.light) * L) * 0.1 - 18; for (let i = 0; i < 3; i++) g.fillRect(Math.round(x - 12 + i * 11), Math.round(y - 5 - (i % 2) * 5), 2, 5); }
  }
  /* 试握：一只手握住柄，看剩下多少、剑尖稳不稳 */
  function grip(g, p) {
    backdrop(g, 'forge'); const c = flat(p.item), two = p.item.grip === 'two', j = p.shake != null && !calm ? shake(show.time - p.shake, 0.09, 34, 2.2) : 0;
    const X = 104, Y = 104 + Math.round(p.drop * 14 + (calm ? 0 : (1 - p.hand) * 40)), turn = (p.drop || 0) * 0.3 + j, gx = 70;
    g.save(); g.translate(X, Y); g.rotate(turn); g.imageSmoothingEnabled = false; g.drawImage(c, -gx, -Math.round(c.height / 2));
    if (two && p.mark > 0) { g.fillStyle = '#ffdf8a'; const a = -gx + 24, w = 30; for (let i = 0; i < w * p.mark; i += 4) { g.fillRect(a + i, -24, 2, 2); g.fillRect(a + i, 22, 2, 2); } } g.restore();
    arm(g, X, Y, turn * 0.4);
  }
  /* 签字：单子平放在桌上，写名字，落塔印 */
  function paper(g, p) {
    piece(g, 'bg_table', 0, 0); piece(g, 'slip_flat_big', 0, 0);
    if (p.name > 0) { g.save(); g.beginPath(); g.rect(0, 0, 114 + p.name * 90, 230); g.clip(); piece(g, 'sign_name', 0, -5); g.restore(); }
    if (p.stamp) piece(g, 'sign_stamp', 0, -99);
    if (p.pen > 0) piece(g, 'pen_hand', 118 + p.name * 82 + (1 - p.pen) * 150, 192 + (1 - p.pen) * 110 + (p.stamp || calm ? 0 : Math.round(Math.sin(p.name * 34) * 3)));
    if (p.no && p.stamp) { g.fillStyle = '#8a6a48'; g.font = '12px PX, sans-serif'; g.textAlign = 'left'; g.fillText(p.no, 152, 44); }
  }
  function look(g, p) { backdrop(g, 'forge'); bust(g, lips(show, p, p.open), 176, 230); }

  const cast = () => [k.actor('hark'), k.actor('eileen')];
  function clean() { const [h, e] = cast(); for (const a of [h, e]) { M.clear(a); a.path = null; a.over = a.under = null; a.dy = 0; a.pose = null; a.mood = null; a.on = true; a.solid = true; a.lift = 0; a.tilt = 0; } M.clear(me); show.dim(null); return [h, e]; }
  function rest(item, how) {      // start 进门前，rework 走了，pending 剑在哈克手里，signed 剑在艾琳手里
    const [h, e] = clean(); if (show.area !== 'shop') show.enter('shop', ...HERO); show.put(...HERO); show.face('side', 1); state.sword = { start: 'hero', rework: 'hero', pending: 'hark', signed: 'eileen' }[how];
    if (how === 'start') { h.at('shop', ...DOOR).turn('up'); e.at('shop', DOOR[0] + 4, DOOR[1] + 2).turn('up'); h.on = e.on = false; } else if (how === 'rework') { h.at('shop', ...DOOR); e.at('shop', ...DOOR); h.on = e.on = false; } else { h.at('shop', ...HARK).turn('side', how === 'signed' ? 1 : -1); e.at('shop', ...(how === 'signed' ? TAKE : EIL)).turn('down', -1); }
    h.item = how === 'pending' ? item : null; h.pose = how === 'pending' ? 'hark_take' : null; e.item = how === 'signed' ? item : null; show.shot(null, how === 'start' ? { cut: true } : {});
  }
  const shot = (x = 236) => show.shot(w => (w ? [x, 360] : [x, 376]), { rate: 3 }), hold = item => M.set(me, { hand: 'front', side: 'R', angle: OFFER_ANGLE, hold: put(item) });

  function inspect(item, result = {}) {
    k.begin('inspect', item); const code = result.ok ? null : CODES.includes(result.reason?.code) ? result.reason.code : 'other'; rest(item, 'start');
    const end = result.ok ? 'pending' : 'rework';
    return scene(show, pause, '哈克验剑', async s => {
      const [h, e] = cast(); show.face('down'); M.set(me, { hand: 'chest', side: 'R', angle: 1.3, hold: put(item) }); show.look({ face: { eyes: 'down', brow: 'calm', mouth: 'calm' } }); show.shot([214, 420], { cut: true }); await s.wait(0.25); snd.knock(); await s.wait(0.35);
      h.on = true; h.go(show.way(h, ...HARK), { speed: 78, clock: s.until }).catch(() => {}); show.look({ face: 'calm' }); await s.wait(0.75); e.on = true; e.go(show.way(e, ...EIL), { speed: 74, clock: s.until }).catch(() => {}); shot(); await s.until(() => !h.path); h.turn('side', -1); show.face('side', 1); hold(item); await s.until(() => !e.path); e.turn('down', -1); e.mood = { eyes: 'left', brow: 'calm', mouth: 'calm' };
      await say(s, 'g1'); s.hush(); M.act(me, 'nod').catch(() => {}); await say(s, 'g2'); s.hush();
      // 递过去：哈克手到了，掌柜才松
      await M.act(me, 'give', { to: OFFER, stay: true, hold: put(item), angle: OFFER_ANGLE }); h.pose = 'hark_take'; await s.wait(0.22); me.fx.hold = null; h.item = item; state.sword = 'hark'; snd.snug(); await s.wait(0.12); M.rest(me);
      // 掂量：手掌托着，往下沉一下
      for (const n of [3, 2]) { await s.run(0.2, q => { h.lift = Math.round(n * Math.sin(q * Math.PI / 2)); }); await s.run(0.24, q => { h.lift = Math.round(n * (1 - ease(q)) - (1 - q) * q * 6); }); } await s.wait(0.2);
      // 掌柜先退半步，给哈克抬起的剑尖让出位置。
      await s.goto(...STEP_BACK, { speed: 0.6 }); show.face('side', 1);
      h.pose = 'hark_sight'; await s.wait(0.3);
      await s.insert(sight, async p => {
        Object.assign(p, { rise: 44, item, face: 'hark_calm', x: 60, light: -1 }); await s.run(0.4, q => { p.x = lerp(60, 0, ease(q)); }); p.face = 'hark_look'; const w = say(s, 'g3'); snd.ding(); const stop = code === 'steel' ? 0.46 : 1;
        await s.run(1.25, q => { p.light = q * stop; p.dim = code === 'steel' ? 1 - Math.max(0, q - 0.75) * 2.4 : 1; }); if (code === 'steel') p.stop = true; else p.light = -1; await w; s.hush();
        if (code === 'steel') { await say(s, 'g_steel'); s.hush(); }
      });
      if (code !== 'steel') {
        h.pose = 'hark_grip'; snd.snug(); await s.wait(0.35);
        if (code === 'heavy') { await s.run(0.9, q => { h.tilt = -0.42 * ease(q); }); } if (code === 'light') await s.run(0.7, q => { h.tilt = calm ? 0 : shake(q, 0.16, 38, 3); });
        await s.insert(grip, async p => {
          Object.assign(p, { rise: 20, item, hand: 0, drop: 0, mark: 0 }); await s.run(0.28, q => { p.hand = ease(q); }); snd.snug(); await s.wait(0.25);
          if (code === 'two') { await s.run(0.4, q => { p.mark = q; }); } if (code === 'light') p.shake = show.time;
          const w = say(s, code ? 'g_' + code : 'g6', result.reason?.text && code === 'other' ? { text: result.reason.text } : {}); if (code === 'heavy') s.run(2.2, q => { p.drop = ease(q); }).catch(() => {}); if (code === 'light') { await s.wait(0.9); p.shake = show.time; } await w; s.hush();
        }); h.tilt = 0;
      }
      h.pose = 'hark_take'; await s.goto(...HERO, { speed: 0.6 }); show.face('side', 1);
      if (end === 'pending') { e.mood = { eyes: 'left', brow: 'soft', mouth: 'press' }; await M.act(h, 'nod');
        await s.insert(look, async p => { Object.assign(p, { rise: 0, face: 'hark_calm', open: 'hark_talk', talk: true }); await s.wait(0.25); const w = say(s, 'g7'); await s.until(() => !s.st.typing); p.face = 'hark_blink'; await s.wait(0.12); p.face = 'hark_soft'; await w; s.hush(); }); return; }
      // 退回来：剑还在，机会也在，单子上没有章
      await say(s, 'g4'); s.hush(); await M.act(me, 'take', { to: OFFER, stay: true }); h.item = null; h.pose = null; me.fx.hold = put(item); me.fx.angle = OFFER_ANGLE; state.sword = 'hero'; snd.snug(); await s.wait(0.14); hold(item);
      show.look({ face: { brow: 'knit', eyes: 'down', mouth: 'calm' } }); await say(s, 'g5'); s.hush(); e.mood = { eyes: 'left', brow: 'soft', mouth: 'corner' }; M.act(h, 'nod').catch(() => {}); await s.wait(0.35);
      e.go(show.way(e, ...DOOR), { speed: 84, clock: s.until }).then(() => { e.on = false; }).catch(() => {}); await s.wait(0.5); await h.go(show.way(h, ...DOOR), { speed: 84, clock: s.until }); h.on = false; snd.knock();
    }, () => { rest(item, end); k.end('inspect'); state.inspect = end; deps.onGoal?.(end === 'pending' ? '验完 · 等哈克签收' : '改剑 · 只改哈克说的那一处'); });
  }

  // 只在外面确认写盘成功以后调用。没有收据号就不演，免得没交成的剑先到了艾琳手里
  inspect.sign = function sign(item, receipt = {}) {
    const no = receipt.receiptNo ?? item?.receiptNo; if (!no) return Promise.resolve({ ok: false, reason: 'no-receipt' });
    k.begin('sign', item); rest(item, 'pending'); const gold = receipt.paidGold ?? item?.paidGold;
    return scene(show, pause, '签收', async s => {
      const [h, e] = cast(); shot(246); h.item = item; await s.wait(0.3);
      await s.insert(paper, async p => { Object.assign(p, { rise: 26, name: 0, pen: 0, stamp: false, no }); await s.run(0.32, q => { p.pen = ease(q); }); const w = say(s, 'g8'); snd.paper(); await s.run(1.5, q => { p.name = q; }); await s.run(0.3, q => { p.pen = 1 - ease(q); }); p.stamp = true; snd.stamp(); await w; s.hush(); h.turn('side', 1); await s.wait(0.35); });
      state.signed = true; deps.onSigned?.({ receiptNo: no });
      if (gold > 0) { M.act(me, 'take', { to: [(HERO[0] + HARK[0]) / 2, HERO[1] - 46] }).catch(() => {}); await s.wait(0.32); snd.coin?.(); show.talk('hero', `工钱 ${gold} 金`, 1.6); await s.wait(0.7); }
      // 同一把剑，柄朝她
      e.turn('side', -1);
      await say(s, 'g9'); s.hush();
      await e.go([TAKE], { speed: 60, clock: s.until });
      // 先转正再接。走动和转身帧的剑挂在腰间，过早换手会闪出第二把剑。
      e.turn('down', -1); e.mood = { eyes: 'left', brow: 'calm', mouth: 'press' };
      await s.wait(0.32);
      e.pose = { arm: 'hold', sword: 'none', head: [-1, 1] };
      await s.wait(0.16);
      h.item = null; e.item = item; e.pose.sword = 'hand'; e.pose.angle = PRESENT;
      state.sword = 'eileen'; snd.snug(); await s.wait(0.12); h.pose = null;
      e.mood = { eyes: 'down', brow: 'up', mouth: 'calm' };
      await s.run(0.32, t => { e.pose.angle = lerp(PRESENT, EXAMINE, ease(t)); });
      await s.wait(0.12);
      await s.insert(look, async p => { Object.assign(p, { rise: 0, face: 'eileen_calm' }); await s.wait(0.4); const w = say(s, 'g10'); await s.wait(1.2); p.face = 'eileen_blink'; await s.wait(0.14); p.face = 'eileen_calm'; await w; s.hush(); p.face = 'eileen_smile'; await s.wait(0.25);
        e.pose = { arm: 'hilt', sword: 'hip' }; snd.sheathe(); await s.wait(0.25);
      });
      await s.wait(0.3); e.pose = null; await M.act(h, 'nod');
      // 先让出门前的通道，玩家恢复控制后只需顺着地毯往下走。
      await e.go(show.way(e, ...DOOR), { speed: 108, clock: s.until }); e.on = false;
      await h.go(show.way(h, ...DOOR), { speed: 110, clock: s.until }); h.on = false;
      await s.goto(214, 449, { speed: 0.66 }); show.face('down');
    }, () => { rest(item, 'signed'); show.put(214, 449); show.face('down'); k.end('sign'); state.inspect = 'signed'; deps.onGoal?.('出门 · 看艾琳试剑'); });
  };
  // 验完以后玩家出门又回来：哈克还拿着剑等着，不重演
  inspect.wait = item => { const [h, e] = clean(); h.at('shop', ...HARK).turn('side', -1); h.item = item; h.pose = 'hark_take'; e.at('shop', ...EIL).turn('down', -1); e.item = null; state.sword = 'hark'; };
  inspect.leave = () => { const [h, e] = cast(); h.on = e.on = false; };
  return inspect;
}
