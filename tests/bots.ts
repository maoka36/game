import { STALLS, STALL_ORDER, StallId } from '../src/sim/data';
import { Game, rng } from '../src/sim/game';

export type Style = 'smart' | 'casual' | 'grillOnly' | 'idle';
export interface Result { won: boolean; night: number; rep: number; revenue: number; seconds: number; repByNight: number[] }

const SMART_ORDER: [number, StallId][] = [
  [1, 'grill'], [2, 'ice'], [5, 'grill'], [6, 'tea'], [7, 'hotpot'], [10, 'tofu'], [9, 'hotpot'], [3, 'grill'], [4, 'ice'], [11, 'grill'], [8, 'tea'], [0, 'hotpot'],
];

/** 模拟一个玩家打完整局。smart 会搭配和用技能，casual 随手乱放，grillOnly 只会摆烧烤 */
export function play(style: Style, seed: number): Result {
  const g = new Game(seed);
  const r = rng(seed * 7 + 1);
  let seconds = 0;
  const repByNight: number[] = [];
  const spend = () => {
    if (style === 'idle') return;
    if (style === 'smart') {
      g.restockAll();
      for (let i = 0; i < 20; i++) {
        const next = SMART_ORDER.find(([s]) => !g.stalls[s]);
        const placed = g.stalls.filter(Boolean).length;
        const up = g.stalls.filter(s => s && s.type !== 'ice' && s.level < 3).sort((a, b) => a!.level - b!.level)[0];
        if (next && (placed < 5 + g.night / 2 || !up)) { if (!g.place(...next)) break; }
        else if (!up || !g.upgrade(up.slot)) break;
      }
      return;
    }
    for (let i = 0; i < 12; i++) {
      const type: StallId = style === 'grillOnly' ? 'grill' : STALL_ORDER[Math.floor(r() * 5)];
      const slot = Math.floor(r() * 12);
      if (r() < 0.35) g.upgrade(slot);
      else if (g.money >= STALLS[type].cost + 25) g.place(slot, type);
    }
    g.restockAll();
  };
  while (g.phase !== 'won' && g.phase !== 'lost') {
    if (g.phase === 'prep') { spend(); g.startNight(); }
    if (g.phase === 'reward') {
      repByNight.push(g.rep);
      g.choosePerk(style === 'smart' ? Math.max(0, g.choices.findIndex(c => ['sauce', 'wok', 'tips', 'hell'].includes(c.id))) : 0);
      continue;
    }
    g.step(1 / 30);
    seconds += 1 / 30;
    g.events.length = 0;
    if (style === 'smart' || style === 'casual') {
      for (const t of STALL_ORDER) if (g.owned(t).length && g.stock[t] < 5) g.buyPack(t);
      const lead = [...g.monsters].sort((a, b) => b.d - a.d)[0];
      if (lead && lead.d > (style === 'smart' ? 900 : 2000)) { g.feast(lead.x, lead.y); g.shout(); }
    }
    if (seconds > 3600) throw new Error('这一局没有结束');
  }
  return { won: g.phase === 'won', night: g.night, rep: g.rep, revenue: g.revenue, seconds, repByNight };
}
