import { describe, expect, it } from 'vitest';
import { GUILD_RANKS, MAT, OUTPOSTS, VILLAGE_QUESTS, WORLD } from '../src/sim/data';
import { forge } from '../src/sim/craft';
import { Forge, newSave } from '../src/sim/state';
import { WorldSim } from '../src/sim/world';
import { rng } from './bot';

const makeSword = (mat: string, grade = 2) => forge({
  kind: 'sword',
  route: 'metal',
  cells: Array.from({ length: 10 }, () => ({ mat, q: 1 })),
  scores: { heat: 85, hammer: 85, quench: 85, grind: 85, assemble: 90 },
  handle: 'wood',
  inlay: null,
  adds: [],
}, 99, grade);

describe('五阶大地图生态、单手网格背包与冒险者公会', () => {
  it('★1 到 ★5 材料等级递进：同手艺下锻造威力逐阶跃升', () => {
    const chain = ['iron', 'steel', 'obsidian', 'gold', 'meteor', 'dragonheart'];
    const powers = chain.map(id => {
      expect(MAT[id].open).toBe(true);
      return makeSword(id, 2).power;
    });
    for (let i = 1; i < powers.length; i++) {
      expect(powers[i]).toBeGreaterThan(powers[i - 1]);
    }
  });

  it('随身网格背包：同类堆叠、拖拽锁入安全格、直接换装与战败保护', () => {
    const f = new Forge(newSave(), rng(7));
    expect(f.s.bagCap).toBe(8);
    expect(f.s.safeCap).toBe(1);

    // 同材料同成色自动堆叠（上限 5），超出自动占下一格
    expect(f.pickupToBag({ type: 'mat', id: 'steel', q: 2, count: 4 })).toBe(true);
    expect(f.pickupToBag({ type: 'mat', id: 'steel', q: 2, count: 3 })).toBe(true);
    expect(f.s.bag[0]?.count).toBe(WORLD.stackMax);
    expect(f.s.bag[1]?.count).toBe(2);

    // 单手拖拽把第 0 格稀有精钢锁进贴身安全格
    expect(f.moveSlot({ zone: 'bag', index: 0 }, { zone: 'safe', index: 0 })).toBe(true);
    expect(f.s.safe[0]?.count).toBe(5);
    expect(f.s.bag[0]).toBeNull();

    // 野生爆出好剑放入背包，一键给大石穿戴
    const dropSword = makeSword('steel', 2);
    expect(f.pickupToBag({ type: 'gear', id: 'sword', q: 2, count: 1, gear: dropSword })).toBe(true);
    const slotIdx = f.s.bag.findIndex(x => x?.type === 'gear');
    expect(f.equipFromSlot({ zone: 'bag', index: slotIdx }, 'dashi')?.uid).toBe(dropSword.uid);
    expect(f.s.heroes[0].sword).toBe(dropSword.uid);

    // 野外力竭倒下：身上装备与贴身安全格 100% 完好，普通格散料折损转废铁
    for (let i = 0; i < 5; i++) f.pickupToBag({ type: 'mat', id: 'iron', q: 0, count: 3 });
    const loss = f.defeatInWild();
    expect(f.s.heroes[0].sword).toBe(dropSword.uid);
    expect(f.s.safe[0]?.count).toBe(5);
    expect(loss.lostCount).toBeGreaterThan(0);
    expect(f.s.scrap).toBe(loss.scrapGain);
  });

  it('无缝大地图：出城站撸拼数值、解锁村落据点、退回北城门自动入库', () => {
    const f = new Forge(newSave(), rng(12));
    const goodSword = makeSword('obsidian', 3);
    f.s.items.push(goodSword);
    f.equip('dashi', goodSword.uid);

    const world = new WorldSim(f, rng(12));
    expect(world.zoneAt(world.leader.x, world.leader.y).id).toBe('capital');

    // 走到 1 阶翠风草甸史莱姆旁自动站撸击杀并拾取战利品
    const slime = world.ents.find(e => e.def.id === 'meadow_slime')!;
    world.syncSquad(slime.x - 30, slime.y, true);
    for (let i = 0; i < 120 && !slime.dead; i++) world.step(0.05);
    expect(slime.dead).toBe(true);
    // 站在掉落物上自动吸进随身背包
    for (let i = 0; i < 20; i++) world.step(0.05);
    const bagItemsBefore = f.s.bag.filter(Boolean).length;
    expect(bagItemsBefore).toBeGreaterThan(0);

    // 踏入风车溪村安全圈自动解锁快驿传送点
    const windmill = OUTPOSTS.find(o => o.id === 'windmill')!;
    world.syncSquad(windmill.x, windmill.y, false);
    world.step(0.05);
    expect(f.s.outposts.includes('windmill')).toBe(true);

    // 跨回北城门（y >= 3050）自动把随身背包战利品结算入大仓库
    world.moveX = 0;
    world.moveY = 1;
    world.syncSquad(1100, WORLD.gateY - 10, false);
    for (let i = 0; i < 10; i++) world.step(0.05);
    expect(world.leader.y).toBeGreaterThanOrEqual(WORLD.gateY);
    expect(f.s.bag.filter(Boolean).length).toBe(0);
  });

  it('村落委托、据点商贩、冒险者公会交单卖剑与晋升招募闭环', () => {
    const f = new Forge(newSave(), rng(21));
    f.s.gold = 2000;
    f.ensureOrders();
    expect(f.s.orders.length).toBe(3);

    // 完成风车溪村首个委托 → 解锁淬火 + 涨公会声望
    const q1 = VILLAGE_QUESTS[0];
    for (let i = 0; i < q1.need; i++) f.recordWorldKill(q1.targetMob[0]);
    const claimed = f.claimQuest(q1.id);
    expect(claimed).not.toBeNull();
    expect(f.stepOpen('quench')).toBe(true);
    expect(f.s.guildRep).toBeGreaterThanOrEqual(q1.rep);

    // 用多余材料打一把达标装备交付公会其他冒险队订单 → 赚赏金与声望
    const ord = f.s.orders[0];
    const matId = ord.minStar >= 2 ? 'obsidian' : 'steel';
    const spare = forge({
      kind: ord.kind,
      route: 'metal',
      cells: Array.from({ length: ord.kind === 'helmet' ? 5 : 10 }, () => ({ mat: matId, q: 2 })),
      scores: { heat: 90, hammer: 90, quench: 90, grind: 90, assemble: 92 },
      handle: 'wood', inlay: null, adds: [],
    }, f.s.uid++, Math.max(ord.minGrade, 3));
    f.s.items.push(spare);
    const goldBefore = f.s.gold;
    const deliv = f.fulfillOrder(ord.id, spare.uid);
    expect(deliv).not.toBeNull();
    expect(f.s.gold).toBeGreaterThan(goldBefore);

    // 声望升至银牌后可招募小燕与圣盾骑士艾琳，并扩充随身背包
    f.addRep(GUILD_RANKS[1].needRep);
    expect(f.s.guildRank).toBeGreaterThanOrEqual(1);
    expect(f.recruitHero('xiaoyan')).toBe(true);
    expect(f.recruitHero('ailin')).toBe(true);
    expect(f.s.heroes.length).toBe(3);
    expect(f.upgradeBag()).toBe(true);
    expect(f.s.bagCap).toBe(12);
    expect(f.buyOutpostGood('minecamp', 0)).toBe(true);
  });
});
