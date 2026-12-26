import {
  ADDITIVES, ADD_SLOT_PRICE, BAG_TIERS, FORGE_ODDS, GUILD_RANKS, HANDLES, HEROES, INLAYS, Kind, LEARN, LEVEL, LINE, MACHINES, MACHINE_NEED, MACHINE_SCORE, MAT, OUTPOSTS, PITY, QUALITY,
  RECRUITS, RIVAL_SQUADS, ROUTES, Route, SAFE_TIERS, STAGES, StageDef, Step, VILLAGE_QUESTS,
} from './data';
import { Cell, ForgeOdds, Gear, Spec, forge, forgeOdds, gradeOf, lineAverage, rollForgeOutcome } from './craft';
import { Fighter } from './battle';
import { BagItem, SlotAddr, applyDefeatBagLoss, bagItemValue, moveBagSlot, putInBag } from './backpack';

export interface GuildOrder {
  id: number;
  squadId: string;
  kind: Kind;
  minStar: number;
  minGrade: number;
  gold: number;
  rep: number;
}

export interface HeroState { id: string; level: number; exp: number; sword: number | null; chest: number | null; helmet: number | null }
export interface Save {
  v: 1; gold: number; mats: Record<string, number>; adds: Record<string, number>; gems: Record<string, number>;
  items: Gear[]; heroes: HeroState[]; cleared: number[]; machines: Partial<Record<Step, number>>; good: Partial<Record<Step, number>>;
  done: Partial<Record<Step, number>>; handles: string[]; addSlots: number; known: string[]; seen: string[]; scrap: number; line: boolean; lineStock: number; lineT: number;
  pity: number; forgePity: number; failStreak: number; losses: Record<number, number>; uid: number; recipe: Partial<Record<Kind, Cell[]>>; best: number; crafted: number;
  bagCap: number; safeCap: number; bag: (BagItem | null)[]; safe: (BagItem | null)[];
  guildRep: number; guildRank: number; outposts: string[]; questsDone: string[]; questProg: Record<string, number>;
  orders: GuildOrder[]; worldPos: { x: number; y: number };
}
export type Loot = { id: string; q: number | null; name: string; isNew: boolean };
export type ForgeOutcome =
  | { ok: true; gear: Gear; odds: ForgeOdds; pityBefore: number }
  | { ok: false; scrapGain: number; odds: ForgeOdds; avg: number; pityAfter: number; charity: boolean };

export const matKey = (id: string, q: number) => `${id}:${q}`;
export const newSave = (): Save => ({
  v: 1, gold: 60, mats: { 'iron:1': 24 }, adds: {}, gems: {}, items: [],
  heroes: [{ id: 'dashi', level: 1, exp: 0, sword: null, chest: null, helmet: null }],
  cleared: [], machines: {}, good: {}, done: {}, handles: ['wood'], addSlots: 0, known: [], seen: ['iron'], scrap: 0, line: false, lineStock: 0, lineT: 0,
  pity: 0, forgePity: 0, failStreak: 0, losses: {}, uid: 1, recipe: {}, best: 0, crafted: 0,
  bagCap: 8, safeCap: 1, bag: Array(8).fill(null), safe: [null],
  guildRep: 0, guildRank: 0, outposts: ['capital'], questsDone: [], questProg: {},
  orders: [], worldPos: { x: 1100, y: 3350 },
});

export class Forge {
  constructor(public s: Save = newSave(), private rand: () => number = Math.random) {}

  has(stage: number) { return this.s.cleared.includes(stage); }
  // ---------- 解锁 ----------
  stepOpen(step: Step) { return step === 'quench' ? this.has(1) : step === 'grind' ? this.has(3) : true; }
  kindOpen(k: Kind) { return k === 'sword' || (k === 'chest' ? this.has(4) : this.has(7)); }
  stageOpen(id: number) { return id === 1 || this.has(id - 1); }
  get inlayOpen() { return this.has(5); }
  steps(route: Route): Step[] { return ROUTES[route].steps.filter(st => route !== 'metal' || this.stepOpen(st)); }

  // ---------- 材料 ----------
  count(id: string, q?: number) {
    return q !== undefined ? this.s.mats[matKey(id, q)] ?? 0 : QUALITY.reduce((a, _, i) => a + (this.s.mats[matKey(id, i)] ?? 0), 0);
  }
  addMat(id: string, q: number, n: number) {
    this.s.mats[matKey(id, q)] = (this.s.mats[matKey(id, q)] ?? 0) + n;
    if (!this.s.seen.includes(id)) this.s.seen.push(id);
  }
  buyMat(id: string, n: number): boolean {
    const cost = MAT[id].price * n;
    if (!cost || this.s.gold < cost || (id === 'steel' && !this.has(2))) return false;
    this.s.gold -= cost;
    this.addMat(id, 1, n);
    return true;
  }
  /** 永远不会卡死：没钱又没料时，镇民送一筐轻铁 */
  charity(): boolean {
    const metal = Object.entries(this.s.mats).reduce((a, [k, n]) => a + (MAT[k.split(':')[0]].route === 'metal' ? n : 0), 0);
    if (metal >= 10 || this.s.gold >= MAT.iron.price * 10) return false;
    this.addMat('iron', 1, 10);
    return true;
  }

  // ---------- 打造 ----------
  canCraft(spec: Spec): boolean {
    const need: Record<string, number> = {};
    spec.cells.forEach(c => (need[matKey(c.mat, c.q)] = (need[matKey(c.mat, c.q)] ?? 0) + 1));
    return Object.entries(need).every(([k, n]) => (this.s.mats[k] ?? 0) >= n)
      && spec.adds.length <= this.s.addSlots
      && spec.adds.every(a => (this.s.adds[a] ?? 0) >= spec.adds.filter(x => x === a).length)
      && (!spec.inlay || (this.s.gems[spec.inlay] ?? 0) > 0)
      && this.s.handles.includes(spec.handle);
  }
  /** 计算当前炉次的真实概率分布（配料预览和出炉摇奖共用） */
  oddsOf(spec: Pick<Spec, 'kind' | 'route' | 'cells' | 'scores'>, byHand?: Step[], avgOverride?: number): ForgeOdds {
    const steps = this.steps(spec.route);
    const autoSteps = steps.filter(s => s !== 'assemble');
    const allMachine = !!byHand && spec.route === 'metal' && autoSteps.length > 0
      && autoSteps.every(s => (this.s.machines[s] ?? 0) > 0 && !byHand.includes(s));
    return forgeOdds(spec, {
      stepCount: steps.length,
      pity: this.s.forgePity,
      failStreak: this.s.failStreak,
      safe: this.s.crafted === 0,
      allMachine,
      avgOverride,
    });
  }
  /** 做完才扣材料，中途退出不损失任何东西；按概率出货或炸炉进废料桶 */
  forgeRoll(spec: Spec, byHand: Step[]): ForgeOutcome | null {
    if (!this.canCraft(spec)) return null;
    const odds = this.oddsOf(spec, byHand);
    const pityBefore = this.s.forgePity;
    const rolled = rollForgeOutcome(odds, this.rand);
    spec.cells.forEach(c => { const k = matKey(c.mat, c.q); if (!--this.s.mats[k]) delete this.s.mats[k]; });
    spec.adds.forEach(a => { this.s.adds[a]--; if (!this.s.known.includes(a)) this.s.known.push(a); });
    for (const st of byHand) {
      this.s.done[st] = (this.s.done[st] ?? 0) + 1;
      if ((spec.scores[st] ?? 0) >= 85) this.s.good[st] = (this.s.good[st] ?? 0) + 1;
    }
    if (spec.route === 'metal') this.s.recipe[spec.kind] = spec.cells;
    if (rolled.failed) {
      this.s.scrap += FORGE_ODDS.scrapGain;
      this.s.failStreak++;
      this.s.forgePity = Math.min(FORGE_ODDS.pityMax, this.s.forgePity + FORGE_ODDS.pityFail);
      const charity = this.charity();
      return { ok: false, scrapGain: FORGE_ODDS.scrapGain, odds, avg: odds.avg, pityAfter: this.s.forgePity, charity };
    }
    if (spec.inlay) this.s.gems[spec.inlay]--;
    const g = forge(spec, this.s.uid++, rolled.grade);
    this.s.items.push(g);
    this.s.crafted++;
    this.s.failStreak = 0;
    const highTarget = Math.min(3, odds.maxGrade);
    if (rolled.grade >= highTarget) this.s.forgePity = 0;
    else if (rolled.grade === 0) this.s.forgePity = Math.min(FORGE_ODDS.pityMax, this.s.forgePity + FORGE_ODDS.pityCommon);
    return { ok: true, gear: g, odds, pityBefore };
  }
  /** 便捷入口：返回打造的装备，炸炉或材料不足返回 null */
  craft(spec: Spec, byHand: Step[]): Gear | null {
    const r = this.forgeRoll(spec, byHand);
    return r?.ok ? r.gear : null;
  }
  /** 装松了可以免费重装，只升不降，还会按更高评分额外给一次升品机会 */
  retighten(uid: number, assemble: number): Gear | null {
    const i = this.s.items.findIndex(g => g.uid === uid);
    if (i < 0) return null;
    const old = this.s.items[i];
    if (assemble <= (old.scores.assemble ?? 0)) return old;
    const { kind, route, cells, handle, inlay, adds } = old;
    const scores = { ...old.scores, assemble };
    const odds = this.oddsOf({ kind, route, cells, scores });
    const rolled = rollForgeOutcome({ ...odds, fail: 0 }, this.rand);
    const grade = rolled.failed ? old.grade : Math.max(old.grade, rolled.grade);
    return (this.s.items[i] = forge({ kind, route, cells, handle, inlay, adds, scores }, uid, grade));
  }
  item(uid: number | null) { return this.s.items.find(g => g.uid === uid) ?? null; }
  wearer(uid: number) { return this.s.heroes.find(h => h.sword === uid || h.chest === uid || h.helmet === uid) ?? null; }
  equip(hero: string, uid: number) {
    const g = this.item(uid), h = this.s.heroes.find(x => x.id === hero);
    if (!g || !h) return false;
    for (const o of this.s.heroes) if (o[g.kind] === uid) o[g.kind] = null;
    h[g.kind] = uid;
    return true;
  }
  sellPrice(g: Gear) { return Math.round(4 + (g.power / 40) * (1 + g.grade * 0.35)); }
  private remove(uid: number) {
    const i = this.s.items.findIndex(g => g.uid === uid);
    if (i < 0 || this.wearer(uid)) return null;
    return this.s.items.splice(i, 1)[0];
  }
  sell(uid: number) { const g = this.remove(uid); if (g) this.s.gold += this.sellPrice(g); return !!g; }
  scrapIt(uid: number) { const g = this.remove(uid); if (g) this.s.scrap += 3; return !!g; }

  // ---------- 铺子升级 ----------
  machineState(step: Step) {
    const def = MACHINES.find(x => x.step === step)!;
    const level = this.s.machines[step] ?? 0;
    const good = Math.min(MACHINE_NEED, this.s.good[step] ?? 0);
    const price = level < 2 ? def.price[level] : 0;
    const lock = level >= 2 ? '已满级' : level === 1 && !this.has(7) && this.s.guildRank < 3 ? '白金公会或击败巨像开放二级'
      : level === 0 && good < MACHINE_NEED ? `先亲手拿 ${MACHINE_NEED} 次“优秀”（${good}/${MACHINE_NEED}）` : '';
    return { def, level, good, price, lock, score: MACHINE_SCORE[level] };
  }
  buyMachine(step: Step) {
    const m = this.machineState(step);
    if (m.lock || this.s.gold < m.price) return false;
    this.s.gold -= m.price;
    this.s.machines[step] = m.level + 1;
    return true;
  }
  buyHandle(id: string) {
    const h = HANDLES.find(x => x.id === id)!;
    if (this.s.handles.includes(id) || this.s.gold < h.price || (h.stage && !this.has(h.stage))) return false;
    this.s.gold -= h.price; this.s.handles.push(id);
    return true;
  }
  buyAddSlot() {
    if (this.s.addSlots >= 1 || !this.has(3) || this.s.gold < ADD_SLOT_PRICE) return false;
    this.s.gold -= ADD_SLOT_PRICE; this.s.addSlots = 1;
    return true;
  }
  get lineReady() { return MACHINES.every(x => (this.s.machines[x.step] ?? 0) > 0); }
  get lineGrade() { return gradeOf(lineAverage(MACHINES.map(x => this.s.machines[x.step] ?? 0), LINE.assemble)); }
  buyLine() {
    if (this.s.line || !this.lineReady || this.s.gold < LINE.price) return false;
    this.s.gold -= LINE.price; this.s.line = true;
    return true;
  }
  tick(dt: number) {
    if (!this.s.line || this.s.lineStock >= LINE.cap) return;
    this.s.lineT += dt;
    while (this.s.lineT >= LINE.seconds && this.s.lineStock < LINE.cap) { this.s.lineT -= LINE.seconds; this.s.lineStock++; }
  }
  collect() {
    const gold = this.s.lineStock * LINE.gold[this.lineGrade];
    this.s.gold += gold; this.s.lineStock = 0;
    return gold;
  }

  // ---------- 闯关 ----------
  squad(): Fighter[] {
    return this.s.heroes.map(h => ({ id: h.id, level: h.level, weapon: this.item(h.sword), chest: this.item(h.chest), helmet: this.item(h.helmet) }));
  }
  private pick<T extends { w: number }>(xs: T[]): T {
    let r = this.rand() * xs.reduce((a, x) => a + x.w, 0);
    for (const x of xs) if ((r -= x.w) < 0) return x;
    return xs[xs.length - 1];
  }
  roll(stage: StageDef): Loot[] {
    const [a, b] = stage.rolls;
    const n = a + Math.floor(this.rand() * (b - a + 1));
    return Array.from({ length: n }, () => {
      const d = this.pick(stage.drops);
      const mat = MAT[d.id];
      if (!mat) {
        const add = ADDITIVES.find(x => x.id === d.id);
        const bag = add ? this.s.adds : this.s.gems;
        const isNew = bag[d.id] === undefined;
        bag[d.id] = (bag[d.id] ?? 0) + 1;
        return { id: d.id, q: null, name: add?.name ?? INLAYS.find(x => x.id === d.id)!.name, isNew };
      }
      let q = this.pick(stage.quality.map((w, i) => ({ w, i }))).i;
      if (q >= 3) this.s.pity = 0;
      else if (++this.s.pity >= PITY) { q = 3; this.s.pity = 0; }
      const isNew = !this.s.seen.includes(d.id);
      this.addMat(d.id, q, 1);
      return { id: d.id, q, name: mat.name, isNew };
    });
  }
  /** 结算胜利：发金币、经验、掉落和首通奖励 */
  win(id: number) {
    const st = STAGES.find(x => x.id === id)!;
    const first = !this.has(id);
    const gold = first ? st.gold * 2 : st.gold;
    this.s.gold += gold;
    const levelUps: string[] = [];
    for (const h of this.s.heroes) {
      h.exp += st.exp;
      while (h.level < LEVEL.max && h.exp >= h.level * LEVEL.exp) { h.exp -= h.level * LEVEL.exp; h.level++; levelUps.push(HEROES.find(x => x.id === h.id)!.name); }
    }
    const loot = this.roll(st);
    if (first) {
      this.s.cleared.push(id);
      if (id === 1) this.s.heroes.push({ id: 'xiaoyan', level: 1, exp: 0, sword: null, chest: null, helmet: null });
      if (id === 2) this.addMat('steel', 1, 10);
      if (id === 3) this.addMat('steel', 1, 8);
      if (id === 5) this.s.gems.icegem = (this.s.gems.icegem ?? 0) + 2;
      if (id === 6) this.addMat('icecrystal', 2, 1);
    }
    delete this.s.losses[id];
    return { gold, loot, first, levelUps, reward: first ? st.reward : '' };
  }
  lose(id: number) { this.s.losses[id] = (this.s.losses[id] ?? 0) + 1; }
  morale(id: number) { return Math.min(LEARN.max, (this.s.losses[id] ?? 0) * LEARN.each); }
  get aid() { return (this.s.losses[7] ?? 0) >= 2; }

  // ---------- 大地图 · 随身网格背包 · 村落据点 · 冒险者公会 ----------
  get guildDef() { return GUILD_RANKS[this.s.guildRank] ?? GUILD_RANKS[0]; }
  get nextGuildDef() { return GUILD_RANKS[this.s.guildRank + 1] ?? null; }
  get guildBonus() { return this.guildDef.bonusAtk; }

  addRep(rep: number): GuildRankDef | null {
    this.s.guildRep += rep;
    let promoted: GuildRankDef | null = null;
    while (this.s.guildRank + 1 < GUILD_RANKS.length && this.s.guildRep >= GUILD_RANKS[this.s.guildRank + 1].needRep) {
      this.s.guildRank++;
      const def = GUILD_RANKS[this.s.guildRank];
      this.s.gold += def.rewardGold;
      promoted = def;
    }
    return promoted;
  }

  addSquadExp(exp: number): string[] {
    const ups: string[] = [];
    for (const h of this.s.heroes) {
      h.exp += exp;
      while (h.level < LEVEL.max && h.exp >= h.level * LEVEL.exp) {
        h.exp -= h.level * LEVEL.exp;
        h.level++;
        ups.push(HEROES.find(x => x.id === h.id)!.name);
      }
    }
    return [...new Set(ups)];
  }

  /** 刷新补齐 3 张来自不同冒险团的差异化武器/防具求购委托 */
  ensureOrders() {
    while (this.s.orders.length < 3) this.s.orders.push(this.makeOrder());
  }
  private makeOrder(): GuildOrder {
    const kinds: Kind[] = ['sword'];
    if (this.kindOpen('chest')) kinds.push('chest');
    if (this.kindOpen('helmet')) kinds.push('helmet');
    const kind = kinds[Math.floor(this.rand() * kinds.length)];
    const usedSquads = new Set(this.s.orders.map(o => o.squadId));
    const availSquads = RIVAL_SQUADS.filter(r => !usedSquads.has(r.id));
    const pool = availSquads.length ? availSquads : RIVAL_SQUADS;
    const squad = pool[Math.floor(this.rand() * pool.length)];
    const maxStar = this.s.guildRank >= 3 ? 3 : this.s.guildRank >= 1 ? 2 : 1;
    const minStar = 1 + Math.floor(this.rand() * maxStar);
    const slotIdx = this.s.orders.length;
    const minGrade = this.s.guildRank >= 2 ? (slotIdx === 2 ? 3 : 2) : (slotIdx === 1 ? 2 : 1);
    const gold = Math.round((55 + minStar * 55 + slotIdx * 12) * [1, 1.25, 1.75, 2.8, 4][minGrade]);
    const rep = 15 + minStar * 12 + minGrade * 12;
    return { id: this.s.uid++, squadId: squad.id, kind, minStar, minGrade, gold, rep };
  }
  /** 把闲置装备交付给公会其他冒险小队，换高额赏金与公会声望 */
  fulfillOrder(orderId: number, gearUid: number): { gold: number; rep: number; promoted: GuildRankDef | null } | null {
    const oi = this.s.orders.findIndex(o => o.id === orderId);
    const g = this.item(gearUid);
    if (oi < 0 || !g || this.wearer(gearUid)) return null;
    const ord = this.s.orders[oi];
    if (g.kind !== ord.kind || (MAT[g.main]?.star ?? 1) < ord.minStar || g.grade < ord.minGrade) return null;
    const gi = this.s.items.findIndex(x => x.uid === gearUid);
    if (gi < 0) return null;
    this.s.items.splice(gi, 1);
    this.s.gold += ord.gold;
    const promoted = this.addRep(ord.rep);
    this.s.orders.splice(oi, 1);
    this.ensureOrders();
    return { gold: ord.gold, rep: ord.rep, promoted };
  }

  /** 在冒险者公会招募新队友随行出战 */
  recruitHero(heroId: string): boolean {
    const def = RECRUITS.find(r => r.heroId === heroId);
    if (!def || this.s.heroes.some(h => h.id === heroId)) return false;
    if (this.s.guildRank < def.needRank || this.s.gold < def.price) return false;
    this.s.gold -= def.price;
    this.s.heroes.push({ id: heroId, level: 1, exp: 0, sword: null, chest: null, helmet: null });
    return true;
  }

  /** 随身网格背包与贴身安全格扩容 */
  nextBagTier() { return BAG_TIERS.find(t => t.cap > this.s.bagCap) ?? null; }
  nextSafeTier() { return SAFE_TIERS.find(t => t.cap > this.s.safeCap) ?? null; }
  upgradeBag(): boolean {
    const next = this.nextBagTier();
    if (!next || this.s.gold < next.price) return false;
    this.s.gold -= next.price;
    this.s.bagCap = next.cap;
    while (this.s.bag.length < next.cap) this.s.bag.push(null);
    return true;
  }
  upgradeSafe(): boolean {
    const next = this.nextSafeTier();
    if (!next || this.s.gold < next.price) return false;
    this.s.gold -= next.price;
    this.s.safeCap = next.cap;
    while (this.s.safe.length < next.cap) this.s.safe.push(null);
    return true;
  }

  /** 向村落或主城商贩购买物资 */
  buyOutpostGood(outpostId: string, idx: number): boolean {
    const op = OUTPOSTS.find(o => o.id === outpostId);
    const g = op?.goods[idx];
    if (!g || this.s.gold < g.price) return false;
    if (g.kind === 'handle' && this.s.handles.includes(g.id)) return false;
    this.s.gold -= g.price;
    if (g.kind === 'mat') this.addMat(g.id, g.q ?? 1, g.count);
    else if (g.kind === 'gem') this.s.gems[g.id] = (this.s.gems[g.id] ?? 0) + g.count;
    else if (g.kind === 'handle') this.s.handles.push(g.id);
    return true;
  }

  /** 随身背包操作：拾取、单手拖拽换格、直接穿戴野外掉落装备、快捷售卖/分解 */
  pickupToBag(item: Omit<BagItem, 'uid'>): boolean {
    return putInBag(this.s.bag, this.s.bagCap, item, () => this.s.uid++);
  }
  moveSlot(from: SlotAddr, to: SlotAddr): boolean {
    return moveBagSlot(this.s.bag, this.s.bagCap, this.s.safe, this.s.safeCap, from, to);
  }
  slotItem(addr: SlotAddr): BagItem | null {
    const arr = addr.zone === 'bag' ? this.s.bag : this.s.safe;
    return arr[addr.index] ?? null;
  }
  setSlotItem(addr: SlotAddr, val: BagItem | null) {
    const arr = addr.zone === 'bag' ? this.s.bag : this.s.safe;
    const cap = addr.zone === 'bag' ? this.s.bagCap : this.s.safeCap;
    while (arr.length < cap) arr.push(null);
    if (addr.index >= 0 && addr.index < cap) arr[addr.index] = val;
  }
  equipFromSlot(addr: SlotAddr, heroId: string): Gear | null {
    const it = this.slotItem(addr);
    const h = this.s.heroes.find(x => x.id === heroId);
    if (!it || it.type !== 'gear' || !it.gear || !h) return null;
    if (!this.kindOpen(it.gear.kind)) {
      // 野外直接爆出胸甲/头盔时，允许直接提前穿上尝鲜！
    }
    const newGear = it.gear;
    const prevUid = h[newGear.kind];
    const prevGear = this.item(prevUid);
    if (!this.s.items.some(g => g.uid === newGear.uid)) this.s.items.push(newGear);
    this.equip(heroId, newGear.uid);
    if (prevGear) {
      // 换下来的旧装备放回该背包格（方便继续对比或回城卖）
      this.setSlotItem(addr, { uid: this.s.uid++, type: 'gear', id: prevGear.kind, q: prevGear.grade, count: 1, gear: prevGear });
    } else {
      this.setSlotItem(addr, null);
    }
    return newGear;
  }
  disposeSlot(addr: SlotAddr, inSafeZone: boolean): { gold: number; scrap: number } {
    const it = this.slotItem(addr);
    if (!it) return { gold: 0, scrap: 0 };
    if (it.type === 'gear' && it.gear && this.wearer(it.gear.uid)) return { gold: 0, scrap: 0 };
    if (it.type === 'gear' && it.gear) {
      const idx = this.s.items.findIndex(x => x.uid === it.gear!.uid);
      if (idx >= 0) this.s.items.splice(idx, 1);
    }
    this.setSlotItem(addr, null);
    if (inSafeZone) {
      const gold = bagItemValue(it);
      this.s.gold += gold;
      return { gold, scrap: 0 };
    }
    const scrap = it.type === 'gear' ? 3 : Math.max(1, Math.round(it.count * 0.6));
    this.s.scrap += scrap;
    return { gold: 0, scrap };
  }

  /** 安全返回王都或村落据点卸货入库 */
  depositBag(includeSafe = false): { itemsMoved: number; gearsMoved: number } {
    let itemsMoved = 0, gearsMoved = 0;
    const flush = (arr: (BagItem | null)[], cap: number) => {
      for (let i = 0; i < Math.min(arr.length, cap); i++) {
        const it = arr[i];
        if (!it) continue;
        if (it.type === 'mat') { this.addMat(it.id, it.q, it.count); itemsMoved += it.count; }
        else if (it.type === 'add') { this.s.adds[it.id] = (this.s.adds[it.id] ?? 0) + it.count; itemsMoved += it.count; }
        else if (it.type === 'gem') { this.s.gems[it.id] = (this.s.gems[it.id] ?? 0) + it.count; itemsMoved += it.count; }
        else if (it.type === 'gear' && it.gear) {
          if (!this.s.items.some(g => g.uid === it.gear!.uid)) this.s.items.push(it.gear);
          gearsMoved++;
        }
        arr[i] = null;
      }
    };
    flush(this.s.bag, this.s.bagCap);
    if (includeSafe) flush(this.s.safe, this.s.safeCap);
    return { itemsMoved, gearsMoved };
  }

  /** 野外力竭倒下：主装备与安全格 100% 完好，普通背包遗失约 60% 并转入废料桶 */
  defeatInWild(): { lostCount: number; scrapGain: number } {
    const res = applyDefeatBagLoss(this.s.bag, this.s.bagCap, this.rand);
    this.s.scrap += res.scrapGain;
    return res;
  }

  /** 村落任务击杀计数与领奖 */
  recordWorldKill(mobId: string): string[] {
    const readyNow: string[] = [];
    for (const q of VILLAGE_QUESTS) {
      if (this.s.questsDone.includes(q.id)) continue;
      if (!q.targetMob.includes(mobId)) continue;
      const before = this.s.questProg[q.id] ?? 0;
      if (before < q.need) {
        this.s.questProg[q.id] = before + 1;
        if (before + 1 >= q.need) readyNow.push(q.title);
      }
    }
    return readyNow;
  }
  claimQuest(questId: string): { quest: (typeof VILLAGE_QUESTS)[number]; promoted: GuildRankDef | null } | null {
    const q = VILLAGE_QUESTS.find(x => x.id === questId);
    if (!q || this.s.questsDone.includes(q.id) || (this.s.questProg[q.id] ?? 0) < q.need) return null;
    this.s.questsDone.push(q.id);
    this.s.gold += q.gold;
    if (q.rewardMat) this.addMat(q.rewardMat.id, q.rewardMat.q, q.rewardMat.n);
    if (q.rewardGem) this.s.gems[q.rewardGem.id] = (this.s.gems[q.rewardGem.id] ?? 0) + q.rewardGem.n;
    if (q.unlockStage && !this.has(q.unlockStage)) this.s.cleared.push(q.unlockStage);
    const promoted = this.addRep(q.rep);
    return { quest: q, promoted };
  }
}
import type { GuildRankDef } from './data';
export { ROUTES };
