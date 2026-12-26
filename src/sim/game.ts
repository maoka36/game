import {
  BOSS_CRAVE_EVERY, BOSS_LIKE, BOSS_OTHER, BOSS_STEAL_EVERY, COMBOS, FEAST, Flavor, FREE_PORTIONS,
  HATE_MULT, LEVEL_COST, LEVEL_DMG, LIKE_MULT, MAX_LEVEL, MONSTERS, MonsterId, NIGHTS, NIGHT_PRICE_MULT,
  PACK, PERKS, Perk, SELL_RATIO, SHOUT, STALLS, STALL_ORDER, START_MONEY, START_REP, StallId, TEA_AURA,
  baseMods,
} from './data';
import { PATH_LEN, SLOTS, neighbors, pointAt } from './map';

export type Phase = 'prep' | 'night' | 'reward' | 'won' | 'lost';

export interface Stall {
  slot: number; type: StallId; level: number; cd: number; spent: number;
  // 由 refresh() 算出来的当前属性
  dmg: number; interval: number; range: number; tipMult: number; saveChance: number; combos: string[];
  empty: boolean;
}
export interface Monster {
  uid: number; type: MonsterId; hunger: number; max: number; d: number; x: number; y: number;
  slow: number; slowT: number; dot: number; dotT: number; knockCd: number;
  liked: number; eaten: number; crave: Flavor | null; craveT: number; stealT: number;
  dead: boolean; tipMult: number;
}
export interface Shot { uid: number; type: StallId; stall: Stall; target: Monster; x: number; y: number }

export type GameEvent =
  | { t: 'shoot'; slot: number }
  | { t: 'hit'; x: number; y: number; amount: number; mood: 'like' | 'hate' | 'ok'; type: StallId }
  | { t: 'fed'; uid: number; type: MonsterId; x: number; y: number; tip: number }
  | { t: 'leak'; uid: number; type: MonsterId; damage: number }
  | { t: 'steal'; type: StallId; amount: number }
  | { t: 'crave'; flavor: Flavor }
  | { t: 'nightEnd'; bonus: number; spoiled: number };

const SHOT_SPEED = 560;

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Game {
  phase: Phase = 'prep';
  night = 1;
  money = START_MONEY;
  rep = START_REP;
  revenue = 0; // 累计小费，也是排行榜分数
  nightTips = 0;
  fedCount = 0;
  stock: Record<StallId, number> = { grill: 0, ice: 0, hotpot: 0, tofu: 0, tea: 0 };
  stalls: (Stall | null)[] = SLOTS.map(() => null);
  monsters: Monster[] = [];
  shots: Shot[] = [];
  mods = baseMods();
  perkCount: Record<string, number> = {};
  choices: Perk[] = [];
  shoutCd = 0;
  shoutT = 0;
  feastCd = 0;
  events: GameEvent[] = [];
  spawned = 0;
  totalSpawns = 0;
  private queue: { at: number; type: MonsterId }[] = [];
  private time = 0;
  private uid = 1;
  private rand: () => number;

  constructor(seed = Date.now()) { this.rand = rng(seed); }

  get totalNights() { return NIGHTS.length; }
  get forecast() {
    return NIGHTS[this.night - 1].groups.map(g => ({ type: g.type, count: g.count }));
  }
  private get active() { return this.phase === 'prep' || this.phase === 'night'; }

  // ---------- 经营 ----------
  packPrice(type: StallId): number {
    const night = this.phase === 'night' ? NIGHT_PRICE_MULT : 1;
    return Math.max(1, Math.round(STALLS[type].packPrice * this.mods.price * night));
  }
  buyPack(type: StallId): boolean {
    const p = this.packPrice(type);
    if (!this.active || this.money < p) return false;
    this.money -= p;
    this.stock[type] += PACK;
    return true;
  }
  owned(type: StallId) { return this.stalls.filter(s => s?.type === type) as Stall[]; }

  /** 一键补货的目标库存：按摊位数量和第几晚估算 */
  suggested(type: StallId): number {
    const n = this.owned(type).length;
    return n ? Math.ceil((n * (20 + this.night * 4)) / PACK) * PACK : 0;
  }
  /** 一键补货：从最缺的开始买，买到够或没钱为止 */
  restockAll(dry = false): number {
    const stock = { ...this.stock };
    let money = this.money, spent = 0;
    while (this.active) {
      const need = STALL_ORDER
        .filter(t => stock[t] < this.suggested(t) && this.packPrice(t) <= money)
        .sort((a, b) => stock[a] / this.suggested(a) - stock[b] / this.suggested(b))[0];
      if (!need) break;
      const p = this.packPrice(need);
      money -= p; spent += p; stock[need] += PACK;
    }
    if (!dry) { this.stock = stock; this.money = money; }
    return spent;
  }

  place(slot: number, type: StallId): boolean {
    const def = STALLS[type];
    if (!this.active || this.stalls[slot] || this.money < def.cost) return false;
    this.money -= def.cost;
    this.stock[type] += FREE_PORTIONS;
    this.stalls[slot] = {
      slot, type, level: 1, cd: 0, spent: def.cost, dmg: 0, interval: 1, range: 0,
      tipMult: 1, saveChance: 0, combos: [], empty: false,
    };
    this.refresh();
    return true;
  }
  upgradeCost(s: Stall): number | null {
    return s.level >= MAX_LEVEL ? null : Math.round(STALLS[s.type].cost * LEVEL_COST[s.level]);
  }
  upgrade(slot: number): boolean {
    const s = this.stalls[slot];
    const c = s && this.upgradeCost(s);
    if (!this.active || !s || !c || this.money < c) return false;
    this.money -= c; s.spent += c; s.level++;
    this.refresh();
    return true;
  }
  sellValue(s: Stall) { return Math.floor(s.spent * SELL_RATIO); }
  sell(slot: number): boolean {
    const s = this.stalls[slot];
    if (!this.active || !s) return false;
    this.money += this.sellValue(s);
    this.stalls[slot] = null;
    this.refresh();
    return true;
  }

  /** 摊位、强化有变化时，重算每个摊位的属性 */
  refresh() {
    const m = this.mods;
    for (const s of this.stalls) {
      if (!s) continue;
      const def = STALLS[s.type];
      const near = neighbors(s.slot).map(i => this.stalls[i]).filter(Boolean) as Stall[];
      s.combos = COMBOS.filter(c =>
        (c.a === s.type && near.some(n => n.type === c.b)) ||
        (c.b === s.type && near.some(n => n.type === c.a))).map(c => c.name);
      const has = (n: string) => s.combos.includes(n);
      // 奶茶加速随等级提高；两侧都有奶茶可以叠加
      const aura = near.filter(n => n.type === 'tea')
        .reduce((a, n) => a + TEA_AURA * (1 + (n.level - 1) * 0.4) * m.aura, 0);
      s.dmg = def.dmg * LEVEL_DMG[s.level - 1] * m.dmg * m.stallDmg[s.type] * (has('冰火两重天') ? 1.3 : 1);
      s.interval = def.interval / (m.speed + aura);
      s.range = def.range * m.range * (1 + (s.level - 1) * 0.06) * (has('重口味套餐') ? 1.2 : 1);
      s.tipMult = has('宵夜标配') ? 1.4 : 1;
      s.saveChance = has('辣完来一杯') ? 0.35 : 0;
    }
  }

  // ---------- 流程 ----------
  startNight(): boolean {
    if (this.phase !== 'prep') return false;
    this.phase = 'night';
    this.time = 0;
    this.nightTips = 0;
    this.spawned = 0;
    this.queue = NIGHTS[this.night - 1].groups
      .flatMap(g => Array.from({ length: g.count }, (_, i) => ({ at: g.start + i * g.gap, type: g.type })))
      .sort((a, b) => a.at - b.at);
    this.totalSpawns = this.queue.length;
    this.shoutCd = this.shoutT = this.feastCd = 0;
    return true;
  }
  private endNight() {
    this.shots = [];
    if (this.night >= NIGHTS.length) { this.phase = 'won'; return; }
    const bonus = NIGHTS[this.night - 1].bonus;
    this.money += bonus;
    let spoiled = 0;
    for (const t of STALL_ORDER) {
      const keep = Math.floor(this.stock[t] * this.mods.keep);
      spoiled += this.stock[t] - keep;
      this.stock[t] = keep;
    }
    this.events.push({ t: 'nightEnd', bonus, spoiled });
    const pool = PERKS.filter(p => (this.perkCount[p.id] ?? 0) < p.max && (!p.needs || this.owned(p.needs).length > 0));
    this.choices = [];
    while (this.choices.length < 3 && pool.length) {
      this.choices.push(pool.splice(Math.floor(this.rand() * pool.length), 1)[0]);
    }
    this.phase = 'reward';
  }
  choosePerk(i: number): boolean {
    const p = this.choices[i];
    if (this.phase !== 'reward' || !p) return false;
    p.apply?.(this.mods);
    this.money += p.money ?? 0;
    this.rep += p.rep ?? 0;
    this.perkCount[p.id] = (this.perkCount[p.id] ?? 0) + 1;
    this.choices = [];
    this.night++;
    this.phase = 'prep';
    this.refresh();
    return true;
  }

  // ---------- 技能 ----------
  shout(): boolean {
    if (this.phase !== 'night' || this.shoutCd > 0) return false;
    this.shoutT = SHOUT.duration + this.mods.shout * 2;
    this.shoutCd = SHOUT.cooldown - this.mods.shout * 6;
    return true;
  }
  get feastRadius() { return FEAST.radius * (1 + (this.mods.feast - 1) * 0.3); }
  feast(x: number, y: number): boolean {
    if (this.phase !== 'night' || this.feastCd > 0) return false;
    this.feastCd = FEAST.cooldown;
    const dmg = FEAST.dmg * this.mods.feast * (1 + (this.night - 1) * 0.2);
    for (const m of [...this.monsters]) {
      if (Math.hypot(m.x - x, m.y - y) > this.feastRadius + MONSTERS[m.type].radius) continue;
      this.applySlow(m, FEAST.slow, FEAST.duration);
      this.feed(m, dmg, 1);
    }
    return true;
  }

  // ---------- 每帧推进 ----------
  step(dt: number) {
    if (this.phase !== 'night') return;
    this.time += dt;
    this.shoutCd = Math.max(0, this.shoutCd - dt);
    this.shoutT = Math.max(0, this.shoutT - dt);
    this.feastCd = Math.max(0, this.feastCd - dt);
    while (this.queue.length && this.queue[0].at <= this.time) {
      this.spawn(this.queue.shift()!.type, 0);
      this.spawned++;
    }
    this.stepMonsters(dt);
    if (this.rep <= 0) { this.rep = 0; this.phase = 'lost'; return; }
    this.stepStalls(dt);
    this.stepShots(dt);
    this.monsters = this.monsters.filter(m => !m.dead);
    if (!this.queue.length && !this.monsters.length) this.endNight();
  }

  private spawn(type: MonsterId, d: number) {
    const def = MONSTERS[type];
    // Boss 的饭量单独配置，不再乘当晚系数
    const max = def.hunger * (type === 'boss' ? 1 : NIGHTS[this.night - 1].hungerMult);
    const p = pointAt(d);
    this.monsters.push({
      uid: this.uid++, type, hunger: max, max, d, x: p.x, y: p.y, slow: 0, slowT: 0, dot: 0, dotT: 0,
      knockCd: 0, liked: 0, eaten: 0, crave: def.like, craveT: BOSS_CRAVE_EVERY, stealT: BOSS_STEAL_EVERY,
      dead: false, tipMult: 1,
    });
  }

  private stepMonsters(dt: number) {
    for (const m of [...this.monsters]) {
      if (m.dead) continue;
      m.slowT -= dt; if (m.slowT <= 0) m.slow = 0;
      m.knockCd -= dt;
      if (m.dotT > 0) {
        m.dotT -= dt;
        this.feed(m, m.dot * dt * this.taste(m, 'la'), 1);
        if (m.dead) continue;
      }
      if (m.type === 'boss') this.stepBoss(m, dt);
      m.d += MONSTERS[m.type].speed * (1 - m.slow) * dt;
      if (m.d >= PATH_LEN) {
        m.dead = true;
        this.rep -= MONSTERS[m.type].damage;
        this.events.push({ t: 'leak', uid: m.uid, type: m.type, damage: MONSTERS[m.type].damage });
        continue;
      }
      const p = pointAt(m.d);
      m.x = p.x; m.y = p.y;
    }
  }

  private stepBoss(m: Monster, dt: number) {
    m.craveT -= dt;
    if (m.craveT <= 0) {
      m.craveT = BOSS_CRAVE_EVERY;
      // 只想吃玩家卖得出的口味，避免出现完全无解的情况
      const all = STALL_ORDER.filter(t => this.owned(t).length).map(t => STALLS[t].flavor);
      const opts = all.filter(f => f !== m.crave);
      const pick = opts.length ? opts : all;
      if (pick.length) {
        m.crave = pick[Math.floor(this.rand() * pick.length)];
        this.events.push({ t: 'crave', flavor: m.crave });
      }
    }
    m.stealT -= dt;
    if (m.stealT <= 0) {
      m.stealT = BOSS_STEAL_EVERY;
      const t = [...STALL_ORDER].sort((a, b) => this.stock[b] - this.stock[a])[0];
      const amount = Math.floor(this.stock[t] * 0.25);
      if (amount > 0) {
        this.stock[t] -= amount;
        this.events.push({ t: 'steal', type: t, amount });
      }
    }
  }

  private stepStalls(dt: number) {
    const rush = this.shoutT > 0 ? SHOUT.mult : 1;
    for (const s of this.stalls) {
      if (!s) continue;
      s.empty = this.stock[s.type] <= 0;
      s.cd -= dt * rush;
      if (s.cd > 0) continue;
      s.cd = 0;
      if (s.empty) continue;
      const target = this.pickTarget(s);
      if (!target) continue;
      s.cd = s.interval;
      if (this.rand() >= s.saveChance) this.stock[s.type]--;
      const p = SLOTS[s.slot];
      this.shots.push({ uid: this.uid++, type: s.type, stall: s, target, x: p.x, y: p.y });
      this.events.push({ t: 'shoot', slot: s.slot });
    }
  }

  /** 优先喂爱吃的，其次喂走得最远的，讨厌的放最后 */
  private pickTarget(s: Stall): Monster | null {
    const p = SLOTS[s.slot];
    const flavor = STALLS[s.type].flavor;
    let best: Monster | null = null, bestScore = -Infinity;
    for (const m of this.monsters) {
      if (m.dead || m.d < 40 || Math.hypot(m.x - p.x, m.y - p.y) > s.range) continue;
      const taste = this.taste(m, flavor);
      const score = m.d + (taste > 1 ? 350 : taste < 0.5 ? -700 : 0);
      if (score > bestScore) { best = m; bestScore = score; }
    }
    return best;
  }

  private stepShots(dt: number) {
    for (const s of this.shots) {
      const { x, y } = s.target;
      const dist = Math.hypot(x - s.x, y - s.y);
      const move = SHOT_SPEED * dt;
      if (dist > move) {
        s.x += ((x - s.x) / dist) * move;
        s.y += ((y - s.y) / dist) * move;
        continue;
      }
      s.uid = -1;
      this.land(s, x, y);
    }
    this.shots = this.shots.filter(s => s.uid !== -1);
  }

  private land(s: Shot, x: number, y: number) {
    const st = s.stall;
    if (s.type === 'hotpot') {
      for (const m of [...this.monsters]) {
        if (m.dead || Math.hypot(m.x - x, m.y - y) > 70) continue;
        m.dot = Math.max(m.dotT > 0 ? m.dot : 0, st.dmg * 0.5 * this.mods.dot);
        m.dotT = 3;
        this.serve(m, st, 'hotpot');
      }
      return;
    }
    const m = s.target;
    if (m.dead) return;
    if (s.type === 'ice') this.applySlow(m, 0.35 + (st.level - 1) * 0.06 + this.mods.slowBonus, 1.8);
    if (s.type === 'tofu' && m.type !== 'lion' && m.knockCd <= 0) {
      m.d = Math.max(0, m.d - (m.type === 'boss' ? 14 : 48) * this.mods.knock);
      m.knockCd = 2.2;
    }
    this.serve(m, st, s.type);
  }

  private applySlow(m: Monster, amount: number, time: number) {
    const a = Math.min(0.75, m.type === 'boss' ? amount * 0.5 : amount);
    if (a >= m.slow) { m.slow = a; m.slowT = time; }
  }

  taste(m: Monster, f: Flavor): number {
    if (m.type === 'boss') return m.crave === f ? BOSS_LIKE : BOSS_OTHER;
    const def = MONSTERS[m.type];
    return def.like === f ? LIKE_MULT : def.hate === f ? HATE_MULT : 1;
  }

  private serve(m: Monster, st: Stall, type: StallId) {
    const taste = this.taste(m, STALLS[type].flavor);
    const amount = st.dmg * taste;
    this.events.push({ t: 'hit', x: m.x, y: m.y, amount, mood: taste > 1 ? 'like' : taste < 0.5 ? 'hate' : 'ok', type });
    if (taste > 1) m.liked += amount;
    m.tipMult = st.tipMult;
    this.feed(m, amount, st.tipMult);
  }

  private feed(m: Monster, amount: number, tipMult: number) {
    if (m.dead) return;
    m.hunger -= amount;
    m.eaten += amount;
    if (m.hunger > 0) return;
    m.dead = true;
    const joy = 1 + 0.5 * Math.min(1, m.liked / Math.max(1, m.eaten)); // 吃到爱吃的，小费最多 +50%
    const tip = Math.round(MONSTERS[m.type].tip * joy * this.mods.tip * Math.max(tipMult, m.tipMult));
    this.money += tip;
    this.revenue += tip;
    this.nightTips += tip;
    this.fedCount++;
    this.events.push({ t: 'fed', uid: m.uid, type: m.type, x: m.x, y: m.y, tip });
    if (m.type === 'dumpling') {
      this.spawn('mini', Math.max(0, m.d - 18));
      this.spawn('mini', m.d + 18);
    }
  }
}
