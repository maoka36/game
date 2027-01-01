// H1 · 艾琳试剑。用 F 段同一个盾沿机位：左手举盾，右手拔刚交付的那把剑，拔两次，然后才看向掌柜。
import { snd } from '../../forge/sound.js';
import { ease, lerp } from '../show.js';
import { bust, backdrop, scene } from './kit.js';
import { travel } from './rim.js';
import { lookOf } from './blade.js';
import { paintRim } from './rimart.js';

export const STREET = { hero: [186, 402], eileen: [250, 408], door: [172, 372], far: [96, 436], maeve: [246, 430], from: [352, 452] };
export function createPatrol(show, k) {
  const { deps, say, pause, state } = k, M = show.moves, me = show.me, calm = deps.calm, S = STREET;
  const rim = (g, p) => paintRim(g, p, show.time, calm), near = (g, p) => { backdrop(g, 'street'); bust(g, p.face, 176, 230); };
  function rest(item, done) {
    const e = k.actor('eileen'); M.clear(e); M.clear(me); e.path = null; e.on = true; e.solid = true; e.item = item; e.pose = null; e.mood = done ? { brow: 'soft', eyes: 'calm', mouth: 'corner' } : null; e.over = null; show.dim(null);
    if (show.area !== 'capital') show.enter('capital', ...S.hero); show.put(...S.hero); show.face('side', 1); e.at('capital', ...S.eileen).turn('down', -1); show.shot(null, done ? {} : { cut: true });
  }
  function patrol(item) {
    k.begin('patrol', item); const at = [me.x, me.y], inside = show.area === 'capital' && Math.hypot(at[0] - S.hero[0], at[1] - S.hero[1]) < 90; rest(item, false); if (inside) show.put(...at);
    const light = deps.light?.(item) ?? item.weight < 11;      // 9–10 轻一点，11–15 正合适；都是合格的
    return scene(show, pause, '盾没动', async s => {
      const e = k.actor('eileen'); show.shot(w => (w ? [214, 356] : [212, 372]), { rate: 3 }); await s.goto(...S.hero, { speed: 0.6 }); show.face('side', 1);
      e.mood = { eyes: 'down', brow: 'calm', mouth: 'press' }; await say(s, 'h1'); s.hush(); e.pose = { arm: 'hilt', sword: 'hip' }; await s.wait(0.35);
      const reach = travel(lookOf(item).L);
      const draw = async (p, quick) => {
        await s.run(quick ? 0.2 : 0.34, q => { p.hand = quick ? lerp(0.65, 1, ease(q)) : ease(q); }); snd.snug(); await s.wait(quick ? 0.08 : 0.24);
        const t = (light ? 0.5 : 0.66) * (quick ? 0.7 : 1); await s.run(quick ? 0.14 : 0.26, q => { p.turn = ease(q); }); snd.draw(quick); await s.run(t, q => { p.pull = lerp(0, reach, ease(q)); }); await s.wait(quick ? 0.25 : 0.5);
      };
      await s.insert(rim, async p => {
        Object.assign(p, { rise: 24, who: 'eileen', item, pull: 0, turn: 0, hand: 0, hit: null }); await draw(p, false);
        await s.run(0.5, q => { p.pull = lerp(reach, 0, ease(q)); }); await s.run(0.16, q => { p.turn = 1 - ease(q); }); snd.sheathe(); await s.run(0.14, q => { p.hand = 1 - q * 0.35; }); await s.wait(0.25);      // 收剑，手松开一点
        await draw(p, true);
        e.pose = { arm: 'hold', sword: 'hand' };
      });
      e.mood = { eyes: 'left', brow: 'up', mouth: 'calm' }; if (light && !calm) await s.run(0.5, q => { e.dy = Math.round(-Math.sin(q * Math.PI) * 1); }); else await s.wait(0.5); e.dy = 0;
      await s.insert(near, async p => { Object.assign(p, { rise: 0, face: 'eileen_calm' }); await s.wait(0.45); p.face = 'eileen_blink'; await s.wait(0.13); p.face = light ? 'eileen_smile' : 'eileen_joy'; await say(s, light ? 'h_low' : 'h_mid'); s.hush(); p.face = 'eileen_smile'; await s.wait(0.25); });
      // 复用拔剑机位，先送剑尖入鞘，再把剑柄扶正。
      await s.insert(rim, async p => {
        Object.assign(p, { rise: 24, who: 'eileen', item, pull: reach, turn: 1, hand: 1, hit: null });
        await s.wait(0.18);
        await s.run(0.44, q => { p.pull = lerp(reach, 0, ease(q)); });
        await s.run(0.18, q => { p.turn = 1 - ease(q); });
        e.pose = { arm: 'hilt', sword: 'hip' }; snd.sheathe(); await s.wait(0.2);
      });
      e.pose = null; e.mood = { brow: 'soft', eyes: 'left', mouth: 'corner' }; await say(s, 'h2'); s.hush(); await M.act(me, 'nod');
    }, () => { rest(item, true); k.end('patrol'); });
  }
  patrol.prepare = item => { const e = k.actor('eileen'); e.at('capital', ...S.eileen).turn('down', -1); e.on = true; e.item = item; e.pose = null; };
  patrol.near = () => show.area === 'capital' && Math.hypot(me.x - S.eileen[0], me.y - S.eileen[1]) < 96;
  return patrol;
}
