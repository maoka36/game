import { describe, expect, it } from 'vitest';
import { FREE_PORTIONS, PACK, STALLS } from '../src/sim/data';
import { Game } from '../src/sim/game';
import { SLOTS, neighbors } from '../src/sim/map';

const finishNight = (g: Game) => { for (let i = 0; i < 30 * 300 && g.phase === 'night'; i++) g.step(1 / 30); };

describe('经营规则', () => {
  it('摆摊扣钱并送食材，不能重复占位', () => {
    const g = new Game(1);
    const before = g.money;
    expect(g.place(0, 'grill')).toBe(true);
    expect(g.money).toBe(before - STALLS.grill.cost);
    expect(g.stock.grill).toBe(FREE_PORTIONS);
    expect(g.place(0, 'ice')).toBe(false);
  });
  it('钱不够不能摆摊、不能补货', () => {
    const g = new Game(1);
    g.money = 1;
    expect(g.place(0, 'grill')).toBe(false);
    expect(g.buyPack('grill')).toBe(false);
    expect(g.money).toBe(1);
  });
  it('一键补货的预估花费与实际一致，且不会透支', () => {
    const g = new Game(1);
    g.place(0, 'grill'); g.place(1, 'ice');
    const before = g.money;
    const cost = g.restockAll(true);
    expect(g.money).toBe(before);
    expect(g.restockAll()).toBe(cost);
    expect(g.money).toBe(before - cost);
    expect(g.money).toBeGreaterThanOrEqual(0);
  });
  it('营业中补货更贵', () => {
    const g = new Game(1);
    const day = g.packPrice('hotpot');
    g.startNight();
    expect(g.packPrice('hotpot')).toBeGreaterThan(day);
  });
  it('没食材就不出餐', () => {
    const g = new Game(1);
    g.place(0, 'grill'); g.stock.grill = 0;
    g.startNight(); finishNight(g);
    expect(g.fedCount).toBe(0);
  });
  it('食材过夜会变质，冰柜可以避免', () => {
    for (const [keep, left] of [[0.5, 2 * PACK], [1, 4 * PACK]]) {
      const g = new Game(1);
      g.mods.keep = keep; g.stock.tea = 4 * PACK; g.rep = 99;
      g.startNight(); finishNight(g);
      expect(g.phase).toBe('reward');
      expect(g.stock.tea).toBe(left);
    }
  });
});

describe('搭配', () => {
  it('左右相邻触发，隔排不触发，撤摊后失效', () => {
    const g = new Game(1);
    g.money = 999;
    g.place(0, 'grill'); g.place(4, 'ice');
    expect(g.stalls[0]!.combos).toEqual([]);
    const alone = g.stalls[0]!.dmg;
    g.place(1, 'ice');
    expect(g.stalls[0]!.combos).toEqual(['冰火两重天']);
    expect(g.stalls[0]!.dmg).toBeCloseTo(alone * 1.3);
    g.sell(1);
    expect(g.stalls[0]!.dmg).toBeCloseTo(alone);
  });
  it('排头和排尾不算相邻', () => {
    expect(neighbors(3)).toEqual([2]);
    expect(neighbors(4)).toEqual([5]);
    expect(SLOTS).toHaveLength(12);
  });
});

describe('流程', () => {
  it('口碑归零就失败', () => {
    const g = new Game(1);
    g.rep = 1; g.startNight(); finishNight(g);
    expect(g.phase).toBe('lost');
    expect(g.rep).toBe(0);
  });
  it('结算后三选一，进入下一晚', () => {
    const g = new Game(1);
    g.rep = 99; g.startNight(); finishNight(g);
    expect(g.choices).toHaveLength(3);
    expect(new Set(g.choices.map(c => c.id)).size).toBe(3);
    g.choosePerk(0);
    expect([g.phase, g.night]).toEqual(['prep', 2]);
  });
  it('团子精喂饱后分成两个', () => {
    const g = new Game(1);
    g.night = 4; g.startNight();
    for (let i = 0; i < 60; i++) g.step(1 / 30);
    const d = g.monsters.find(m => m.type === 'dumpling')!;
    d.hunger = 1; g.feast(d.x, d.y); g.step(1 / 30);
    expect(g.monsters.filter(m => m.type === 'mini')).toHaveLength(2);
  });
});
