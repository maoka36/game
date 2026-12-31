// 第一章后半的演出。用法见 docs/collab/p1/second/claude/PROGRESS.md
//   const scenes = createSecondScenes(show, deps);  await scenes.ready();
//   await scenes.receive(order);  …玩家自己走回铺…  await scenes.finn(order);
// 每一段都返回 { ok, skipped, area, x, y }；正在演别的时返回 { ok:false, reason:'busy' }，不排队。
import { createSay, createPause, face, ready, small, wear } from './kit.js';
import { createReceive } from './receive.js';
import { createFinnScene } from './finn.js';
import { createInspect } from './inspect.js';
import { createPatrol } from './patrol.js';
import { createEnding } from './ending.js';
import { guardReady, dressGuard } from './guard.js';
import { dressHark } from './hark.js';
import { useLook } from './blade.js';
import { createGait } from '../../pixel/motion.js';
import { LINES } from './lines.js';

const NAMES = { nora: '诺拉', maeve: '梅芙', finn: '芬恩', hark: '哈克', eileen: '艾琳' };
export function createSecondScenes(show, given = {}) {
  const deps = { calm: false, ...given }; useLook(deps.look);
  // 说话的人：掌柜用玩家自己的名字和脸；别人用本目录的大脸
  deps.speaker = (who, f) => (who === 'hero' ? { id: show.me.who, face: f, ...deps.hero() } : who === 'nora' ? { id: 'nora', name: NAMES.nora, face: f, picture: show.portrait('cast', 'nora_' + f) } : { id: who, name: NAMES[who], face: f, picture: face(who + '_' + f) });
  const { say, ...talk } = createSay(deps), pause = createPause(show, talk), state = { on: null, pack: 'none', slip: 'none', runs: {} };
  // 演员由外面给（deps.actors），这里只借用；没给就自己建一个
  const mine = {}, actor = id => { const a = deps.actors?.[id] || (mine[id] ||= show.actor(id, { on: false, label: NAMES[id] })); return id === 'eileen' ? dressGuard(a, deps.calm) : id === 'hark' ? dressHark(a, deps.calm) : a && wear(show, a, deps.calm); };
  // 背上的料：走路、停下都跟着身子，绳子勒在肩上
  function carry(on, mode) {
    if (!on) { show.look({ under: null, over: null }); return; }
    // 朝向自己记一份：走路时按实际走出的方向，剧情里摆姿势时听 show.face 的
    const gait = createGait(); let lx, ly, lt, seen = '', sway = 0;
    const back = t => {
      if (t !== lt) { const m = show.me, v = m.view(), key = v.dir + v.flip, dx = m.x - (lx ?? m.x), dy = (m.y - (ly ?? m.y)) / 0.86, d = Math.hypot(dx, dy), dt = Math.min(0.1, Math.max(0, t - (lt ?? t))); lx = m.x; ly = m.y; lt = t; gait.tick(dt); if (d > 0.02 && d < 16) gait.move(dx, dy); else gait.rest(dt); if (key !== seen) { seen = key; gait.stop(); gait.pose.dir = v.dir; if (v.dir === 'side') gait.pose.face = v.flip ? 1 : -1; } sway = gait.pose.walking && !deps.calm ? Math.round(Math.sin(gait.pose.phase * 12.57)) : 0; }
      const dir = gait.pose.via || gait.pose.dir; return { dir, flip: dir === 'side' && gait.pose.face > 0, dy: (mode === 'lift' ? 2 : 0) + sway };
    };
    show.look({
      under: (g, x, y, t) => { const b = back(t); if (b.dir === 'down') small(g, 'pack_down', x, y + b.dy); else if (b.dir === 'side') small(g, 'pack_side', x, y + b.dy, b.flip); },
      over: (g, x, y, t) => { const b = back(t); if (b.dir === 'up') small(g, 'pack_up', x, y + b.dy); else small(g, b.dir === 'down' ? 'strap_down' : 'strap_side', x, y + b.dy, b.flip); },
    });
  }
  const k = { deps, say, pause, state, actor, carry, begin(name, order) { state.on = name; state.order = order; deps.onBegin?.(name); }, end(name) { state.on = null; state.runs[name] = (state.runs[name] || 0) + 1; deps.onEnd?.(name); } };
  return { ready: () => Promise.all([ready(), guardReady()]), lines: LINES, state, receive: createReceive(show, k), finn: createFinnScene(show, k), inspect: createInspect(show, k), patrol: createPatrol(show, k), ending: createEnding(show, k), pause: v => pause.set(v !== false), get paused() { return pause.on; }, carry };
}
