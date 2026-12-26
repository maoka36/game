import { HELMET_CRIT_LOSS, HEROES, LEVEL, MONSTERS, MonsterDef, StageDef, UNARMED } from './data';
import { Gear, attackSpeed, overweight, slowdown } from './craft';

export interface Fighter { id: string; level: number; weapon: Gear | null; chest: Gear | null; helmet: Gear | null }
export interface Unit {
  uid: number; id: string; hero: boolean; x: number; hp: number; max: number; atk: number; interval: number; cd: number;
  speed: number; range: number; shell: number; defense: number; block: number; crit: number; critDmg: number;
  wdur: number; wmax: number; adur: number; amax: number; f: Fighter | null; m: MonsterDef | null; dead: boolean; smash: number; rage: boolean;
}
export type BattleEvent =
  | { t: 'hit'; from: Unit; to: Unit; dmg: number; crit: boolean; block: boolean; weak: boolean; shell: boolean }
  | { t: 'die'; unit: Unit } | { t: 'wave'; n: number } | { t: 'smash' } | { t: 'rage' } | { t: 'blunt'; unit: Unit };
export interface Report { broke: string[]; overWeapon: string[]; overArmor: string[]; shellBlocked: number; dealt: number; weakUsed: boolean }

export const DEF_K = 700;
export const SMASH = { every: 9, mult: 2.4 };
const GAP = 420; // 两波怪之间的距离

export class Battle {
  units: Unit[] = [];
  events: BattleEvent[] = [];
  wave = 0;
  time = 0;
  state: 'run' | 'won' | 'lost' = 'run';
  report: Report = { broke: [], overWeapon: [], overArmor: [], shellBlocked: 0, dealt: 0, weakUsed: false };
  private uid = 1;

  constructor(readonly stage: StageDef, squad: Fighter[], private rand: () => number, morale = 0) {
    squad.forEach((f, i) => {
      const h = HEROES.find(x => x.id === f.id)!;
      const lv = f.level - 1;
      const armorWeight = (f.chest?.weight ?? 0) + (f.helmet?.weight ?? 0);
      if (f.weapon && overweight(f.weapon.weight, h.power)) this.report.overWeapon.push(h.name);
      if (overweight(armorWeight, h.armor)) this.report.overArmor.push(h.name);
      const hp = Math.round(h.hp * (1 + LEVEL.hp * lv) * (1 + morale));
      const amax = (f.chest?.dur ?? 0) + (f.helmet?.dur ?? 0);
      this.units.push({
        uid: this.uid++, id: h.id, hero: true, x: 70 - i * 44, hp, max: hp,
        atk: (f.weapon?.power ?? UNARMED) * (1 + LEVEL.power * lv) * (1 + morale), interval: 1 / attackSpeed(h, f.weapon), cd: 0.2 + i * 0.1,
        speed: h.move * slowdown(armorWeight, h.armor), range: 52, shell: 0,
        defense: (f.chest?.power ?? 0) + (f.helmet?.power ?? 0), block: (f.chest?.block ?? 0) + (f.helmet?.block ?? 0),
        crit: Math.max(0, (f.weapon?.crit ?? 0) - (f.helmet ? HELMET_CRIT_LOSS : 0)), critDmg: f.weapon?.critDmg ?? 1,
        wdur: f.weapon?.dur ?? Infinity, wmax: f.weapon?.dur ?? Infinity, adur: amax, amax, f, m: null, dead: false, smash: 0, rage: false,
      });
    });
    this.spawn();
  }

  get heroes() { return this.units.filter(u => u.hero); }
  private alive(hero: boolean) { return this.units.filter(u => u.hero === hero && !u.dead); }

  private spawn() {
    const from = Math.max(...this.alive(true).map(u => u.x));
    this.stage.waves[this.wave].forEach((id, i) => {
      const m = MONSTERS[id];
      this.units.push({
        uid: this.uid++, id, hero: false, x: from + GAP + i * 38, hp: m.hp, max: m.hp, atk: m.atk, interval: m.interval, cd: 0.5,
        speed: m.speed, range: m.range, shell: m.shell, defense: 0, block: 0, crit: 0, critDmg: 1, wdur: Infinity, wmax: Infinity,
        adur: 0, amax: 0, f: null, m, dead: false, smash: SMASH.every, rage: false,
      });
    });
    this.wave++;
    this.events.push({ t: 'wave', n: this.wave });
  }

  step(dt: number) {
    if (this.state !== 'run') return;
    this.time += dt;
    for (const u of this.units) {
      if (u.dead) continue;
      const foes = this.alive(!u.hero);
      if (!foes.length) break;
      const target = foes.reduce((a, b) => (Math.abs(a.x - u.x) <= Math.abs(b.x - u.x) ? a : b));
      const dist = Math.abs(target.x - u.x);
      u.cd -= dt;
      if (u.m?.boss) this.boss(u, dt);
      if (dist > u.range) u.x += Math.sign(target.x - u.x) * Math.min(u.speed * dt, dist - u.range + 0.5);
      else if (u.cd <= 0) { u.cd = u.interval / (u.rage ? 1.5 : 1); this.hit(u, target, u.atk); }
    }
    this.units = this.units.filter(u => u.hero || !u.dead);
    if (!this.alive(true).length) { this.state = 'lost'; return; }
    if (!this.alive(false).length) {
      if (this.wave >= this.stage.waves.length) { this.state = 'won'; return; }
      for (const u of this.alive(true)) u.hp = Math.min(u.max, u.hp + u.max * 0.15); // 每波之间喘口气
      this.spawn();
    }
    if (this.time > 240) this.state = 'lost';
  }

  private boss(u: Unit, dt: number) {
    if (!u.rage && u.hp < u.max / 2) { u.rage = true; this.events.push({ t: 'rage' }); }
    if (Math.min(...this.alive(true).map(h => Math.abs(h.x - u.x))) > 200) return;
    u.smash -= dt;
    if (u.smash > 0) return;
    u.smash = SMASH.every;
    this.events.push({ t: 'smash' });
    for (const h of this.alive(true)) this.hit(u, h, u.atk * SMASH.mult);
  }

  private hit(a: Unit, b: Unit, atk: number) {
    if (a.dead || b.dead) return;
    let dmg = atk * (0.95 + this.rand() * 0.1);
    let crit = false, block = false, weak = false, shell = false;
    if (a.hero) {
      if (a.wdur <= 0) dmg *= 0.5;
      const g = a.f?.weapon;
      if (g?.elem && b.m?.weak === g.elem) { dmg *= g.elemMult; weak = this.report.weakUsed = true; }
      if (this.rand() < a.crit) { crit = true; dmg *= a.critDmg; }
      if (b.shell) {
        const after = Math.max(dmg * 0.15, dmg - b.shell);
        this.report.shellBlocked += dmg - after;
        shell = after < dmg * 0.6;
        dmg = after;
      }
      if (a.wdur > 0 && a.wmax !== Infinity) {
        a.wdur -= this.stage.heat ?? 1;
        if (a.wdur <= 0) { this.report.broke.push(HEROES.find(h => h.id === a.id)!.name); this.events.push({ t: 'blunt', unit: a }); }
      }
      this.report.dealt += dmg;
    } else {
      const worn = b.amax > 0 && b.adur <= 0 ? 0.5 : 1; // 防具耐久用完，防御减半
      dmg *= DEF_K / (DEF_K + b.defense * worn);
      if (this.rand() < b.block) { block = true; dmg *= 0.5; }
      b.adur = Math.max(0, b.adur - (this.stage.heat ?? 1));
    }
    dmg = Math.max(1, Math.round(dmg));
    b.hp -= dmg;
    this.events.push({ t: 'hit', from: a, to: b, dmg, crit, block, weak, shell });
    if (b.hp <= 0) { b.hp = 0; b.dead = true; this.events.push({ t: 'die', unit: b }); }
  }

  /** 输了要直接说清楚差在哪 */
  reasons(): string[] {
    const r = this.report, out: string[] = [];
    r.overWeapon.forEach(n => out.push(`剑太重，${n}挥不动，出手慢了`));
    r.overArmor.forEach(n => out.push(`防具太重，${n}跑不动`));
    if (r.broke.length) out.push(`${r.broke.join('、')}的剑耐久用完了，淬火时多泡一会儿`);
    if (r.shellBlocked > r.dealt * 0.45) out.push('怪的壳太硬，轻剑砍不动，给大石一把重剑');
    const weak = this.stage.waves.flat().some(id => MONSTERS[id].weak === 'ice');
    if (weak && !r.weakUsed) out.push('这里的怪怕冰，镶冰晶石或做一把冰水晶剑');
    if (this.heroes.some(h => !h.defense) && this.stage.id >= 5) out.push('有人没穿胸甲，扛不住');
    if (!out.length) out.push('装备还差一点，换更好的材料，或把评级打高一档');
    return out.slice(0, 2);
  }
}
