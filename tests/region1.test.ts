import { expect, it } from 'vitest';
import { playRegion } from './bot';
const avg = (skill: number) => { const r = Array.from({ length: 5 }, (_, i) => playRegion(skill, 1 * 100 + i, 60)); return { win: r.filter(x => x.done).length / r.length, boss: r.reduce((a, x) => a + (x.tries[7] ?? 0), 0) / r.length }; };
it('手艺一般（65 分）也能通关整个地区', () => { const a = avg(65); expect(a.win).toBe(1); expect(a.boss).toBeLessThan(10); });
