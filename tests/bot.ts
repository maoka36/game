import { HEROES, Kind, MAT, QUALITY, ROUTES, Route, STAGES, Step } from '../src/sim/data';
import { Cell, Gear, Spec, forge, might, slowdown } from '../src/sim/craft';
import { Battle } from '../src/sim/battle';
import { Forge, newSave } from '../src/sim/state';

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function fight(f: Forge, stage: number, r: () => number) {
  const b = new Battle(STAGES[stage - 1], f.squad(), r, f.morale(stage));
  while (b.state === 'run') { b.step(1 / 30); b.events.length = 0; }
  return b;
}
/** 模拟一个手艺固定在 skill 左右的玩家，从头打到通关 */
export function playRegion(skill: number, seed: number, maxFights = 80, smart = true) {
  const r = rng(seed);
  const f = new Forge(newSave(), r);
  const log: string[] = [];
  const tries: Record<number, number> = {};
  const swing = (step: Step) => {
    if (step === 'assemble') return Math.min(95, skill + 5);
    return Math.max(20, Math.min(100, skill + (f.aid ? 4 : 0) + (r() + r() - 1) * 14)) // 连输两次后金色区变大;
  };
  const make = (kind: Kind, cells: Cell[], heroId: string) => {
    const route = MAT[cells[0].mat].route as Route;
    const scores: Spec['scores'] = {};
    f.steps(route).forEach(st => (scores[st] = swing(st)));
    const metal = route === 'metal';
    const inlay = kind === 'sword' && metal && f.inlayOpen && (f.s.gems.icegem ?? 0) > 0 ? 'icegem' : null;
    const spec: Spec = { kind, route, cells, scores, handle: 'wood', inlay, adds: [] };
    const h = HEROES.find(x => x.id === heroId)!;
    const cur = f.item(f.s.heroes.find(x => x.id === heroId)![kind]);
    const g = f.craft(spec, f.steps(route));
    if (g && (!cur || value(g, h) > value(cur, h))) f.equip(heroId, g.uid);
  };
  const value = (g: Gear, h: (typeof HEROES)[0]) => (g.kind === 'sword' ? might(h, g) * (g.elem === 'ice' && f.has(5) ? g.elemMult : 1) : g.power);
  /** 选出这个人拿得动的前提下最猛的 n 格料 */
  const best = (n: number, cap: number, reserve = 0): Cell[] | null => {
    const pool: Cell[] = [];
    for (const id of ['obsidian', 'steel', 'mithril', 'iron']) {
      if (id === 'steel' && !f.has(2)) continue;
      for (let q = QUALITY.length - 1; q >= 0; q--) for (let i = 0; i < f.count(id, q); i++) pool.push({ mat: id, q });
    }
    pool.splice(0, reserve);
    let out: Cell[] | null = null, top = 0;
    for (let heavy = 0; heavy <= n; heavy++) {
      const hs = pool.filter(c => MAT[c.mat].weight === 2).sort((a, b) => MAT[b.mat].power * QUALITY[b.q].mult - MAT[a.mat].power * QUALITY[a.q].mult).slice(0, heavy);
      const ls = pool.filter(c => MAT[c.mat].weight === 1).sort((a, b) => MAT[b.mat].power * QUALITY[b.q].mult - MAT[a.mat].power * QUALITY[a.q].mult).slice(0, n - heavy);
      const cells = [...hs, ...ls];
      if (cells.length < n) continue;
      const w = cells.reduce((a, c) => a + MAT[c.mat].weight, 0);
      const v = cells.reduce((a, c) => a + MAT[c.mat].power * QUALITY[c.q].mult, 0) * slowdown(w, cap);
      if (v > top) { top = v; out = cells; }
    }
    return out;
  };
  const craftAll = () => {
    f.charity();
    for (const hs of f.s.heroes) {
      const h = HEROES.find(x => x.id === hs.id)!;
      const kinds: Kind[] = f.kindOpen('chest') && !hs.chest ? ['chest', 'sword'] : f.kindOpen('chest') ? ['sword', 'chest'] : ['sword'];
      for (const kind of kinds) {
        if (kind === 'sword' && h.id === 'xiaoyan' && f.count('icecrystal') && f.item(hs.sword)?.elemMult !== 2) {
          const q = [4, 3, 2, 1, 0].find(x => f.count('icecrystal', x))!;
          make('sword', [{ mat: 'icecrystal', q }], h.id);
          continue;
        }
        const cap = !smart ? 99 : kind === 'sword' ? h.power : h.armor;
        const cells = best(10, cap);
        if (!cells) continue;
        // 只有明显更好才动手，免得白白浪费材料
        const cur = f.item(hs[kind]);
        const steps = f.steps('metal');
        const guess = forge({ kind, route: 'metal', cells, scores: Object.fromEntries(steps.map(s => [s, s === 'assemble' ? Math.min(95, skill + 5) : skill])), handle: 'wood', inlay: kind === 'sword' && (f.s.gems.icegem ?? 0) > 0 && f.inlayOpen ? 'icegem' : null, adds: [] });
        if (!cur || value(guess, h) > value(cur, h) * 1.08) make(kind, cells, h.id);
      }
    }
  };
  let fights = 0, stage = 1, seconds = 0;
  while (stage <= 7 && fights < maxFights) {
    craftAll();
    fights++;
    if (stage === 4) { f.win(4); log.push('4:炮'); stage++; continue; }
    const b = fight(f, stage, r);
    seconds += b.time;
    tries[stage] = (tries[stage] ?? 0) + 1;
    if (b.state === 'won') { f.win(stage); log.push(`${stage}:赢${Math.round(b.time)}秒`); stage++; continue; }
    log.push(`${stage}:输`);
    f.lose(stage);
    // 输了就回最近能过的关刷材料
    const farm = Math.max(1, stage - 1 === 4 ? 3 : stage - 1);
    fights++;
    const fb = fight(f, farm, r);
    seconds += fb.time;
    if (fb.state === 'won') f.win(farm);
  }
  return { done: stage > 7, stage, fights, tries, log, crafted: f.s.crafted, gold: f.s.gold, seconds, f };
}
export { ROUTES };
