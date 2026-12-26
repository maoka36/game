import { describe, expect, it } from 'vitest';
import { Style, play } from './bots';

const N = 60;
const run = (s: Style) => {
  const rs = Array.from({ length: N }, (_, i) => play(s, i + 1));
  const avg = (f: (r: (typeof rs)[0]) => number) => rs.reduce((a, r) => a + f(r), 0) / N;
  const out = { win: avg(r => +r.won), night: avg(r => r.night), rep: avg(r => r.rep), revenue: avg(r => r.revenue), min: avg(r => r.seconds) / 60 };
  console.log(s, Object.fromEntries(Object.entries(out).map(([k, v]) => [k, +v.toFixed(2)])), rs[0].repByNight.join(','));
  return out;
};

describe('难度曲线', () => {
  it('什么都不摆会输在第一二晚', () => expect(run('idle').night).toBeLessThanOrEqual(2));
  it('会搭配的玩家大多能通关，但不是必胜', () => {
    const r = run('smart');
    expect(r.win).toBeGreaterThan(0.55);
    expect(r.win).toBeLessThan(0.97);
    expect(r.min).toBeLessThan(8);
  });
  it('随手乱放能玩到中后期，但很难通关', () => {
    const r = run('casual');
    expect(r.night).toBeGreaterThan(3);
    expect(r.win).toBeLessThan(0.4);
  });
  it('只摆烧烤不是最优解', () => expect(run('grillOnly').win).toBeLessThan(0.3));
});
