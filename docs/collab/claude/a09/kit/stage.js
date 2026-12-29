// 场记：收到事件，排好每个人什么时候演哪一段；时间由外面给 dt，不自己开计时器，不写存档。
//   const stage = createStage({ acts, calm:false })          acts：人 → { base, acts }
//   stage.trigger('order.done', { buyer:'lea', key:receiptId, present:['smith','lea','finn'], saw:['finn'] })
//   stage.step(dt, { paused })   stage.pose('smith', { walking, t })   stage.reset('smith') / stage.reset()
import { EVENTS, PRIO } from './events.js';
const MAXDT = 0.1;
export function createStage({ acts, calm = false, log = 60 } = {}) {
  const on = new Map(), queue = [], done = new Set(), base = new Map(), notes = []; let clock = 0, reduced = calm;
  const note = (what, who, x) => { notes.push({ t: +clock.toFixed(3), what, who, x }); if (notes.length > log) notes.shift(); };
  const find = (who, name, low) => { const p = acts[who]; if (!p) return null; return (low && (p.acts[name + '~low'] || p.acts.glance)) || p.acts[name] || null; };
  function start(who, name, prio, low) {
    const act = find(who, name, low); if (!act) return false; const cur = on.get(who); if (cur && cur.prio > prio) { note('让路', who, name); return false; }
    on.set(who, { name, act, prio, t: 0, end: act.keys.at(-1)[0] }); note('开演', who, name); return true;
  }
  function trigger(id, { key, who, buyer, present, saw, low = [], ...rest } = {}) {
    const rows = EVENTS[id]; if (!rows) throw new Error('没有这个事件：' + id);
    if (key != null) { const k = id + '#' + key; if (done.has(k)) { note('重复，不演', '-', k); return 0; } done.add(k); if (done.size > 500) done.delete(done.values().next().value); }
    const here = present ? new Set(present) : null, c = { ...rest, buyer, present: here, saw: new Set(saw || present || Object.keys(acts)), low: new Set(low) }; let n = 0;
    for (const [w, name, wait, prio, when] of rows) { const p = w === '@who' ? who : w === '@buyer' ? buyer : w; if (!p || !acts[p] || (here && !here.has(p)) || (when && !when(c))) continue;
      n++; for (let i = queue.length; i--;) if (queue[i].who === p && queue[i].prio <= PRIO[prio]) queue.splice(i, 1); if (wait) queue.push({ at: clock + wait, who: p, name, prio: PRIO[prio], low: c.low.has(p) }); else start(p, name, PRIO[prio], c.low.has(p)); }
    return n;
  }
  function step(dt, { paused = false } = {}) {
    if (paused || !(dt > 0)) return; dt = Math.min(dt, MAXDT); clock += dt;
    for (let i = 0; i < queue.length;) if (queue[i].at <= clock) { const q = queue.splice(i, 1)[0]; start(q.who, q.name, q.prio, q.low); } else i++;
    for (const [who, a] of on) if ((a.t += dt) >= a.end) { if (a.act.hold) a.t = a.end; else { on.delete(who); note('回到平常', who, a.name); } }
  }
  const idleOf = (who) => { const p = acts[who]; if (!p) return {}; const b = p.base[base.get(who) || 'calm'] || p.base.calm; if (reduced || !b.drift) return b.pose; const { every, at = 0, steps } = b.drift, u = (clock + at) % every; let r = b.pose; for (const [t, k] of steps) if (u >= t) r = k ? { ...b.pose, ...k } : b.pose; return r; };
  // 现在该是什么样。走路时只留脸，手和肩交给步态；减少动态时只取这一段的「定格」
  function pose(who, { walking = false } = {}) {
    const a = on.get(who); let k = idleOf(who);
    if (a) { if (reduced) k = a.act.still || a.act.keys[0][1]; else { k = a.act.keys[0][1]; for (const [t, q] of a.act.keys) if (a.t >= t) k = q; } }
    const p = { act: a?.name || null, face: k.face ?? { brow: k.brow, eyes: k.eyes, mouth: k.mouth }, arm: k.arm || null, chest: k.chest || 0, head: k.head || null, front: !!(k.arm || k.front), use: k.use || null, sword: k.sword || a?.act.sword || null, extra: k.extra || null };
    if (walking) { p.arm = null; p.chest = 0; p.head = null; p.front = false; p.use = null; if (!(a?.act.carry)) p.face = typeof idleOf(who).face === 'string' ? idleOf(who).face : {}; }
    return p;
  }
  return { trigger, step, pose, start: (who, name, prio = 'own') => start(who, name, PRIO[prio] ?? prio),
    reset(who) { if (who) { on.delete(who); for (let i = queue.length; i--;) if (queue[i].who === who) queue.splice(i, 1); } else { on.clear(); queue.length = 0; } note('复位', who || '全部'); },
    // 读档、换场景时用：清掉正在演的，但记住哪些事已经演过
    leave() { on.clear(); queue.length = 0; note('离场', '-'); }, seen: () => [...done], remember(list) { for (const k of list || []) done.add(k); },
    setBase(who, name) { if (name && name !== 'calm') base.set(who, name); else base.delete(who); }, reduce(v) { reduced = !!v; },
    get clock() { return clock; }, playing: (who) => { const a = on.get(who); return a ? { name: a.name, t: +a.t.toFixed(3), end: a.end, prio: a.prio } : null; }, notes: () => notes.slice(), clearNotes() { notes.length = 0; } };
}
