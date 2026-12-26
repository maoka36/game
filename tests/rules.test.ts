import { describe, expect, it } from 'vitest';
import { FORGE_ODDS, GRADES, HEROES, KINDS, LINE, MATERIALS, PITY, QUALITY, STAGES, Step } from '../src/sim/data';
import { CRACK_AT, Spec, forge, forgeOdds, gradeOf, judgeHit, lineAverage, mainMaterial, might, rollForgeOutcome, scoreAssemble, scoreHammer, scoreHeat, scoreQuench, slowdown } from '../src/sim/craft';
import { Forge, newSave } from '../src/sim/state';
import { Cannon } from '../src/sim/cannon';
import { rng } from './bot';

const all = (n: number, asm = 95) => ({ heat: n, hammer: n, quench: n, grind: n, assemble: asm });
const sword = (mat = 'iron', q = 1, scores: Spec['scores'] = all(100)): Spec => ({ kind: 'sword', route: 'metal', cells: Array.from({ length: 10 }, () => ({ mat, q })), scores, handle: 'wood', inlay: null, adds: [] });
const rich = (s = 1) => { const f = new Forge(newSave(), rng(s)); f.s.gold = 99999; return f; };

describe('打造公式', () => {
  it('攻击 = 材料 × 成色 × 锻打 × 评级 × 紧实度', () => {
    const g = forge(sword('iron', 1, { heat: 80, hammer: 80, quench: 80, grind: 80, assemble: 80 }));
    expect(g.avg).toBe(80); expect(g.grade).toBe(2); expect(g.tight).toBe(1);
    expect(g.power).toBe(Math.round(400 * 0.8 * 1.5 * 1.02)); // 490
    expect(g.dur).toBe(Math.round(200 * 0.8 * 1.5 * 1.05));
    expect(g.crit).toBeCloseTo(0.05 + 0.35 * 0.8);
  });
  it('评级分档线', () => { for (const [a, g] of [[59.9, 0], [60, 1], [74.9, 1], [75, 2], [89.9, 2], [90, 3], [96.9, 3], [97, 4], [100, 4]]) expect(gradeOf(a)).toBe(g); });
  it('每步满分时仍能到传说，组装 45 分会掉两档', () => {
    expect(GRADES[forge(sword()).grade].name).toBe('传说');
    expect(GRADES[forge(sword('iron', 1, all(100, 45))).grade].name).toBe('精品');
  });
  it('小游戏打分', () => {
    expect(scoreHeat(3, 0)).toBe(100); expect(scoreHeat(1.5, 0)).toBe(50); expect(scoreHeat(3, 1)).toBe(80);
    expect([0.1, 0.15, 0.3].map(judgeHit)).toEqual([100, 70, 30]);
    expect(scoreHammer(Array(8).fill(100))).toBe(100); expect(scoreHammer(Array(10).fill(100))).toBe(100);
    expect(scoreQuench(3, 3)).toBe(100); expect(scoreQuench(1.5, 3)).toBe(50); expect(scoreQuench(3 * CRACK_AT + 0.01, 3)).toBe(40);
    expect([scoreAssemble(0, 0), scoreAssemble(1, 0), scoreAssemble(1, 1)]).toEqual([45, 70, 95]);
  });
  it('成色越高越强，同样的手艺', () => { const p = QUALITY.map((_, q) => forge(sword('steel', q)).power); expect([...p].sort((a, b) => a - b)).toEqual(p); expect(p[4] / p[1]).toBeCloseTo(1.2, 2); });
  it('分数越高属性绝不会变低', () => { let last = 0; for (let s = 0; s <= 100; s++) { const p = forge(sword('iron', 1, all(s, 95))).power; expect(p).toBeGreaterThanOrEqual(last); last = p; } });
  it('混料按最多的那种做，一样多按更重的', () => { const c = (m: string, n: number) => Array.from({ length: n }, () => ({ mat: m, q: 1 })); expect(mainMaterial([...c('iron', 6), ...c('steel', 4)]).id).toBe('iron'); expect(mainMaterial([...c('iron', 5), ...c('steel', 5)]).id).toBe('steel'); });
  it('超重每点 -12%，最多 -70%', () => { expect(slowdown(18, 18)).toBe(1); expect(slowdown(20, 18)).toBeCloseTo(0.76); expect(slowdown(40, 18)).toBeCloseTo(0.3); });
  it('轻剑给小燕、重剑给大石更合适', () => { const [da, yan] = HEROES, iron = forge(sword('iron')), steel = forge(sword('steel')); expect(might(da, steel)).toBeGreaterThan(might(da, iron)); expect(might(yan, iron)).toBeGreaterThan(might(yan, steel)); });
  it('没学会的步骤不拉低平均分', () => { const g = forge(sword('iron', 1, { heat: 90, hammer: 90, assemble: 90 })); expect(g.avg).toBe(90); expect(g.dur).toBe(Math.round(200 * 0.6 * 2 * 1.1)); });
});

describe('铺子和存档', () => {
  it('完成才扣料，材料不够做不了', () => {
    const f = new Forge(newSave(), rng(1)); expect(f.count('iron')).toBe(24);
    expect(f.craft(sword(), [])).not.toBeNull(); expect(f.count('iron')).toBe(14); f.craft(sword(), []); expect(f.count('iron')).toBe(4);
    expect(f.craft(sword(), [])).toBeNull(); expect(f.count('iron')).toBe(4); expect(f.s.items.length).toBe(2);
  });
  it('重新拧紧只升不降，还戴在身上', () => {
    const f = rich(); const g = f.craft(sword('iron', 1, all(90, 45)), [])!; f.equip('dashi', g.uid);
    expect(f.retighten(g.uid, 40)!.power).toBe(g.power);
    const n = f.retighten(g.uid, 95)!; expect(n.power).toBeGreaterThan(g.power); expect(n.tight).toBe(0); expect(f.wearer(g.uid)!.id).toBe('dashi');
  });
  it('正在用的装备卖不掉也扔不掉；一件只能一个人用', () => {
    const f = rich(); f.win(1); const g = f.craft(sword(), [])!; f.equip('dashi', g.uid); expect(f.sell(g.uid)).toBe(false); expect(f.scrapIt(g.uid)).toBe(false);
    f.equip('xiaoyan', g.uid); expect(f.s.heroes[0].sword).toBeNull(); expect(f.wearer(g.uid)!.id).toBe('xiaoyan');
  });
  it('解锁顺序', () => {
    const f = rich(); const st = () => f.steps('metal').join();
    expect(st()).toBe('heat,hammer,assemble'); expect(f.stageOpen(2)).toBe(false); f.win(1); expect(st()).toBe('heat,hammer,quench,assemble'); expect(f.s.heroes.length).toBe(2);
    f.win(2); expect(f.buyAddSlot()).toBe(false); f.win(3); expect(st()).toBe('heat,hammer,quench,grind,assemble'); expect(f.buyAddSlot()).toBe(true);
    expect(f.kindOpen('chest')).toBe(false); f.win(4); expect(f.kindOpen('chest')).toBe(true); f.win(5); expect(f.inlayOpen).toBe(true); f.win(6); f.win(7); expect(f.kindOpen('helmet')).toBe(true);
  });
  it('机器要先亲手拿 3 次优秀，买齐四台才有量产线', () => {
    const f = rich(); for (const i of [1, 2, 3]) f.win(i); f.addMat('iron', 1, 100);
    expect(f.buyMachine('heat')).toBe(false); expect(f.buyLine()).toBe(false);
    const steps: Step[] = ['heat', 'hammer', 'quench', 'grind', 'assemble']; for (let i = 0; i < 3; i++) f.craft(sword(), steps);
    for (const s of steps.slice(0, 4)) expect(f.buyMachine(s)).toBe(true);
    expect(f.buyMachine('heat')).toBe(false); expect(f.buyLine()).toBe(true); f.tick(LINE.seconds * 3); expect(f.s.lineStock).toBe(3); f.tick(99999); expect(f.s.lineStock).toBe(LINE.cap);
    const g = f.s.gold; const got = f.collect(); expect(got).toBe(LINE.cap * LINE.gold[f.lineGrade]); expect(f.s.gold).toBe(g + got);
  });
  it('全用机器到不了神品，量产永远不如亲手', () => {
    expect(gradeOf(lineAverage([1, 1, 1, 1], 95))).toBeLessThan(3); expect(gradeOf(lineAverage([2, 2, 2, 2], 95))).toBeLessThan(3);
    expect(gradeOf(lineAverage([1, 1, 1, 1], LINE.assemble))).toBe(1); expect(gradeOf(lineAverage([2, 2, 2, 2], LINE.assemble))).toBe(2);
  });
  it('没料没钱时会送轻铁，不会卡死', () => { const f = new Forge(newSave(), rng(1)); f.s.mats = {}; f.s.gold = 0; expect(f.charity()).toBe(true); expect(f.count('iron')).toBe(10); expect(f.charity()).toBe(false); });
  it('存档读回来一模一样', () => { const f = rich(); f.win(1); f.craft(sword(), ['heat']); expect(new Forge(JSON.parse(JSON.stringify(f.s))).s).toEqual(f.s); });
});

describe('掉落', () => {
  it('显示的概率和实际掉落一致（每关 6 万件）', () => {
    for (const st of STAGES) {
      const f = rich(st.id), n: Record<string, number> = {}; let total = 0; const sum = st.drops.reduce((a, d) => a + d.w, 0);
      while (total < 60000) { const l = f.roll(st); expect(l.length >= st.rolls[0] && l.length <= st.rolls[1]).toBe(true); for (const x of l) n[x.id] = (n[x.id] ?? 0) + 1; total += l.length; }
      for (const d of st.drops) expect(Math.abs(n[d.id] / total - d.w / sum)).toBeLessThan(0.01);
      expect(st.quality.reduce((a, b) => a + b, 0)).toBe(100);
    }
  });
  it('连续不出极品最多 20 件', () => { const f = rich(9); let dry = 0, worst = 0; for (let i = 0; i < 4000; i++) for (const l of f.roll(STAGES[0])) { if (l.q === null) continue; dry = l.q >= 3 ? 0 : dry + 1; worst = Math.max(worst, dry); } expect(worst).toBe(PITY - 1); });
  it('每关掉的材料都已开放', () => { for (const s of STAGES) for (const d of s.drops) { const m = MATERIALS.find(x => x.id === d.id); if (m) expect(m.open).toBe(true); } });
});

describe('废品大炮', () => {
  /** 会瞄准最近敌人但有误差的玩家 */
  const play = (seed: number, scrap: number, err: number, extra = 0) => {
    const r = rng(seed), c = new Cannon(scrap, r, extra); let wait = 0;
    while (c.state === 'run') { c.step(1 / 60); c.events.length = 0; wait -= 1 / 60; const f = [...c.foes].sort((a, b) => a.x - b.x)[0]; if (f && wait <= 0) { const d = Math.min(1, Math.sqrt(((f.x - 46) * 520) / Math.sin(1.2)) / 760); if (c.fire(0.6 + (r() - 0.5) * err, d * (1 + (r() - 0.5) * err))) wait = 0.9 + r() * 0.5; } }
    return c;
  };
  it('普通玩家大多能过，什么都不做会输', () => {
    const rate = (e: number, s: number) => Array.from({ length: 40 }, (_, i) => play(i, s, e)).filter(c => c.state === 'won').length / 40;
    const r = [rate(0.15, 0), rate(0.35, 0), rate(0.35, 12)]; console.log('大炮胜率 手准/手抖/手抖带废品', r);
    expect(r[0]).toBeGreaterThan(0.75); expect(r[1]).toBeGreaterThan(0.75); expect(r[2]).toBeGreaterThanOrEqual(r[1]);
    const idle = new Cannon(0, rng(1)); while (idle.state === 'run') idle.step(1 / 60); expect(idle.state).toBe('lost');
  });
  it('输过三次后一定过得去', () => { for (let i = 0; i < 40; i++) expect(play(i + 500, 0, 0.35, 3).state).toBe('won'); });
  it('只扣真正打出去的废品', () => { const c = new Cannon(5, rng(2)); expect(c.ownUsed).toBe(0); while (c.ammo.length > 0 && c.state === 'run') { c.fire(0.7, 0.9); c.step(0.5); } expect(c.ownUsed).toBe(5); });
});
it('三种装备的步骤都有对应属性', () => { for (const k of Object.keys(KINDS) as (keyof typeof KINDS)[]) { const g = forge({ ...sword(), kind: k, cells: sword().cells.slice(0, KINDS[k].cells) }); expect(g.power).toBeGreaterThan(0); expect(k === 'sword' ? g.crit : g.block).toBeGreaterThan(0); } });

describe('概率锻造', () => {
  it('开局 3 步工序绝不出神器与传说，人生第一把剑绝不炸炉', () => {
    const f = new Forge(newSave(), rng(11));
    const s3 = sword('iron', 1, { heat: 100, hammer: 100, assemble: 95 });
    const odds = f.oddsOf(s3, ['heat', 'hammer', 'assemble']);
    expect(odds.maxGrade).toBe(2);
    expect(odds.fail).toBe(0);
    expect(odds.grades[3]).toBe(0);
    expect(odds.grades[4]).toBe(0);
    for (let i = 0; i < 200; i++) {
      const r = rollForgeOutcome(odds, rng(i + 1));
      expect(r.failed).toBe(false);
      if (!r.failed) expect(r.grade).toBeLessThanOrEqual(2);
    }
  });
  it('五步全开后，1★普通料上限神器，2★稀有或极品成色解锁传说', () => {
    const f = rich(2); for (const st of [1, 2, 3]) f.win(st);
    expect(f.oddsOf(sword('steel', 1, all(95))).maxGrade).toBe(3);
    expect(f.oddsOf(sword('steel', 3, all(95))).maxGrade).toBe(4);
    expect(f.oddsOf(sword('obsidian', 1, all(95))).maxGrade).toBe(4);
  });
  it('显示概率和实际 5 万次摇奖一致', () => {
    const odds = forgeOdds(sword('steel', 1, all(78)), { stepCount: 5, pity: 0, failStreak: 0 });
    expect(odds.fail + odds.grades.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    const r = rng(42), N = 50000;
    let fails = 0; const counts = [0, 0, 0, 0, 0];
    for (let i = 0; i < N; i++) {
      const o = rollForgeOutcome(odds, r);
      if (o.failed) fails++; else counts[o.grade]++;
    }
    expect(Math.abs(fails / N - odds.fail)).toBeLessThan(0.01);
    for (let i = 0; i < 5; i++) expect(Math.abs(counts[i] / N - odds.grades[i])).toBeLessThan(0.01);
  });
  it('手艺越高：炸炉率不升、期望品级严格上升', () => {
    const expGrade = (score: number) => {
      const o = forgeOdds(sword('obsidian', 1, all(score)), { stepCount: 5 });
      const mean = o.grades.reduce((a, p, i) => a + p * i, 0) / (1 - o.fail);
      return { fail: o.fail, mean };
    };
    const low = expGrade(55), mid = expGrade(75), hi = expGrade(95);
    expect(low.fail).toBeGreaterThan(mid.fail);
    expect(mid.fail).toBeGreaterThan(hi.fail);
    expect(hi.fail).toBe(0);
    expect(hi.mean).toBeGreaterThan(mid.mean);
    expect(mid.mean).toBeGreaterThan(low.mean);
  });
  it('炸炉自动进废料桶、涨炉火保底，且连炸 2 次后下炉必不炸炉', () => {
    let seed = 1;
    let exploded = false;
    while (seed < 200 && !exploded) {
      const f = new Forge(newSave(), rng(seed++));
      f.addMat('iron', 1, 60);
      f.s.crafted = 1; // 跳过首把剑保护
      const out = f.forgeRoll(sword('iron', 1, { heat: 45, hammer: 45, assemble: 45 }), ['heat', 'hammer', 'assemble']);
      if (out && !out.ok) {
        exploded = true;
        expect(out.scrapGain).toBe(FORGE_ODDS.scrapGain);
        expect(f.s.scrap).toBe(FORGE_ODDS.scrapGain);
        expect(f.s.forgePity).toBe(FORGE_ODDS.pityFail);
        expect(f.s.failStreak).toBe(1);
        const nextOdds = f.oddsOf(sword('iron', 1, { heat: 45, hammer: 45, assemble: 45 }));
        expect(nextOdds.fail).toBeLessThan(out.odds.fail);
        f.s.failStreak = FORGE_ODDS.failStreakSafe;
        expect(f.oddsOf(sword('iron', 1, { heat: 45, hammer: 45, assemble: 45 })).fail).toBe(0);
      }
    }
    expect(exploded).toBe(true);
  });
  it('整块宝石不炸炉；全机器代工不炸炉且上限精品', () => {
    const f = rich(5); for (const st of [1, 2, 3]) f.win(st);
    f.s.crafted = 3;
    const gemSpec: Spec = { kind: 'sword', route: 'gem', cells: [{ mat: 'icecrystal', q: 1 }], scores: { carve: 40, grind: 40, light: 40, assemble: 45 }, handle: 'wood', inlay: null, adds: [] };
    expect(f.oddsOf(gemSpec).fail).toBe(0);
    for (const s of ['heat', 'hammer', 'quench', 'grind'] as Step[]) f.s.machines[s] = 2;
    const autoOdds = f.oddsOf(sword('obsidian', 4, { heat: 85, hammer: 85, quench: 85, grind: 85, assemble: 95 }), ['assemble']);
    expect(autoOdds.fail).toBe(0);
    expect(autoOdds.maxGrade).toBe(2);
  });
});
