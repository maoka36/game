import {
  ADDITIVES, ADD_SLOT_PRICE, HANDLES, HEROES, INLAYS, Kind, LEARN, LEVEL, LINE, MACHINES, MACHINE_NEED, MACHINE_SCORE, MAT, PITY, QUALITY,
  ROUTES, Route, STAGES, StageDef, Step,
} from './data';
import { Cell, Gear, Spec, forge, gradeOf, lineAverage } from './craft';
import { Fighter } from './battle';

export interface HeroState { id: string; level: number; exp: number; sword: number | null; chest: number | null; helmet: number | null }
export interface Save {
  v: 1; gold: number; mats: Record<string, number>; adds: Record<string, number>; gems: Record<string, number>;
  items: Gear[]; heroes: HeroState[]; cleared: number[]; machines: Partial<Record<Step, number>>; good: Partial<Record<Step, number>>;
  done: Partial<Record<Step, number>>; handles: string[]; addSlots: number; known: string[]; seen: string[]; scrap: number; line: boolean; lineStock: number; lineT: number;
  pity: number; losses: Record<number, number>; uid: number; recipe: Partial<Record<Kind, Cell[]>>; best: number; crafted: number;
}
export type Loot = { id: string; q: number | null; name: string; isNew: boolean };

export const matKey = (id: string, q: number) => `${id}:${q}`;
export const newSave = (): Save => ({
  v: 1, gold: 60, mats: { 'iron:1': 24 }, adds: {}, gems: {}, items: [],
  heroes: [{ id: 'dashi', level: 1, exp: 0, sword: null, chest: null, helmet: null }],
  cleared: [], machines: {}, good: {}, done: {}, handles: ['wood'], addSlots: 0, known: [], seen: ['iron'], scrap: 0, line: false, lineStock: 0, lineT: 0,
  pity: 0, losses: {}, uid: 1, recipe: {}, best: 0, crafted: 0,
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
  /** 做完才扣材料，中途退出不损失任何东西 */
  craft(spec: Spec, byHand: Step[]): Gear | null {
    if (!this.canCraft(spec)) return null;
    spec.cells.forEach(c => { const k = matKey(c.mat, c.q); if (!--this.s.mats[k]) delete this.s.mats[k]; });
    spec.adds.forEach(a => { this.s.adds[a]--; if (!this.s.known.includes(a)) this.s.known.push(a); });
    if (spec.inlay) this.s.gems[spec.inlay]--;
    const g = forge(spec, this.s.uid++);
    this.s.items.push(g);
    for (const st of byHand) {
      this.s.done[st] = (this.s.done[st] ?? 0) + 1;
      if ((spec.scores[st] ?? 0) >= 85) this.s.good[st] = (this.s.good[st] ?? 0) + 1;
    }
    if (spec.route === 'metal') this.s.recipe[spec.kind] = spec.cells;
    this.s.crafted++;
    return g;
  }
  /** 装松了可以免费重装，分数低于原来的不生效 */
  retighten(uid: number, assemble: number): Gear | null {
    const i = this.s.items.findIndex(g => g.uid === uid);
    if (i < 0) return null;
    const old = this.s.items[i];
    if (assemble <= (old.scores.assemble ?? 0)) return old;
    const { kind, route, cells, handle, inlay, adds } = old;
    return (this.s.items[i] = forge({ kind, route, cells, handle, inlay, adds, scores: { ...old.scores, assemble } }, uid));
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
    const lock = level >= 2 ? '已满级' : level === 1 && !this.has(7) ? '通关地区后开放二级'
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
}
export { ROUTES };
