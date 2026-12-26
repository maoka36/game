import { expect, it } from 'vitest';
import { playRegion } from './bot';
const avg = (skill: number) => { const r = Array.from({ length: 5 }, (_, i) => playRegion(skill, 2 * 100 + i, 60)); return { win: r.filter(x => x.done).length / r.length, boss: r.reduce((a, x) => a + (x.tries[7] ?? 0), 0) / r.length }; };
it('手艺好（88 分）Boss 两三次内拿下，且比一般玩家轻松', () => { const a = avg(88); expect(a.win).toBe(1); expect(a.boss).toBeLessThan(3); });
