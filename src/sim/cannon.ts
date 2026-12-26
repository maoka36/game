// 特殊关“废品大炮”的规则，不依赖画面
export type Junk = 'blade' | 'pot' | 'anvil';
export const JUNK: Record<Junk, { name: string; dmg: number; note: string }> = {
  blade: { name: '断剑', dmg: 2, note: '一穿一排' },
  pot: { name: '破锅', dmg: 1, note: '弹来弹去' },
  anvil: { name: '旧铁砧', dmg: 3, note: '砸倒一片' },
};
export const WORLD = { w: 390, h: 440, ground: 372, gun: { x: 46, y: 330 }, gate: 84 };
export const RULES = { time: 60, enemies: 36, gate: 5, donated: 18, scrapMax: 12, reload: 0.45, g: 520, power: 760 };

export interface Foe { x: number; hp: number; max: number; speed: number; size: number; kind: 'slime' | 'wolf' | 'beetle'; hitBy: number }
export interface Ball { id: number; type: Junk; x: number; y: number; vx: number; vy: number; left: number; a: number; own: boolean }
export type CannonEvent = { t: 'fire' } | { t: 'boom'; x: number; y: number } | { t: 'bonk'; x: number; y: number; dead: boolean } | { t: 'gate' } | { t: 'gift' };

export class Cannon {
  foes: Foe[] = []; balls: Ball[] = []; ammo: { type: Junk; own: boolean }[] = []; events: CannonEvent[] = [];
  time = 0; gate = RULES.gate; killed = 0; spawned = 0; cd = 0; state: 'run' | 'won' | 'lost' = 'run';
  private next = 1; private id = 1; private dry = 0;
  /** extraGate：之前输过几次，城门就多几点血，保证不会卡住 */
  constructor(readonly scrap: number, private rand: () => number, extraGate = 0) {
    this.gate += extraGate;
    const own = Math.min(RULES.scrapMax, scrap);
    for (let i = 0; i < RULES.donated + own; i++) this.ammo.push(this.junk(false));
    // 自己的废品均匀混进去，威力更大
    for (let i = 0; i < own; i++) this.ammo[Math.floor((i * this.ammo.length) / Math.max(1, own))].own = true;
  }
  /** 只算真正打出去的自有废品，没用完的不扣 */
  get ownUsed() { return Math.min(RULES.scrapMax, this.scrap) - this.ammo.filter(a => a.own).length; }
  private junk(own: boolean): { type: Junk; own: boolean } {
    const r = this.rand();
    return { type: r < 0.4 ? 'blade' : r < 0.75 ? 'pot' : 'anvil', own };
  }
  fire(angle: number, power: number) {
    if (this.state !== 'run' || this.cd > 0 || !this.ammo.length) return false;
    const a = this.ammo.shift()!;
    const v = RULES.power * Math.max(0.35, Math.min(1, power));
    this.balls.push({ id: this.id++, ...a, x: WORLD.gun.x, y: WORLD.gun.y - 10, vx: Math.cos(angle) * v, vy: -Math.sin(angle) * v, left: a.type === 'blade' ? 5 : a.type === 'pot' ? 4 : 1, a: 0 });
    this.cd = RULES.reload;
    this.events.push({ t: 'fire' });
    return true;
  }
  private hurt(f: Foe, dmg: number) {
    f.hp -= dmg;
    const dead = f.hp <= 0;
    if (dead) this.killed++;
    this.events.push({ t: 'bonk', x: f.x, y: WORLD.ground - f.size / 2, dead });
  }
  step(dt: number) {
    if (this.state !== 'run') return;
    this.time += dt; this.cd = Math.max(0, this.cd - dt);
    this.next -= dt;
    if (this.next <= 0 && this.spawned < RULES.enemies) {
      const r = this.rand(), late = this.time > 25;
      const kind = r < 0.55 ? 'slime' : r < 0.8 ? 'wolf' : 'beetle';
      const hp = kind === 'slime' ? 1 : kind === 'wolf' ? 2 : 4;
      this.foes.push({ x: WORLD.w + 20, hp, max: hp, speed: (kind === 'wolf' ? 48 : kind === 'beetle' ? 20 : 30) * (late ? 1.2 : 1), size: kind === 'beetle' ? 46 : 38, kind, hitBy: 0 });
      this.spawned++;
      this.next = late ? 1.1 : 1.6;
    }
    for (const f of this.foes) {
      f.x -= f.speed * dt;
      if (f.x < WORLD.gate) { f.hp = 0; this.gate--; this.events.push({ t: 'gate' }); }
    }
    this.foes = this.foes.filter(f => f.hp > 0);
    for (const b of this.balls) {
      b.vy += RULES.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 12;
      const dmg = JUNK[b.type].dmg + (b.own ? 1 : 0);
      const near = this.foes.find(f => f.hp > 0 && f.hitBy !== b.id && Math.hypot(f.x - b.x, WORLD.ground - f.size / 2 - b.y) < f.size / 2 + 13);
      if (near) {
        if (b.type === 'anvil') { this.blast(b, dmg); continue; }
        near.hitBy = b.id; this.hurt(near, dmg); b.left--;
        if (b.type === 'pot') { b.vy = -Math.abs(b.vy) * 0.5 - 170; b.vx *= 0.9; }
      }
      if (b.y > WORLD.ground - 6) {
        if (b.type === 'anvil') this.blast(b, dmg);
        else if (b.type === 'pot' && b.left > 0) { b.y = WORLD.ground - 6; b.vy = -Math.abs(b.vy) * 0.55 - 60; b.vx *= 0.85; b.left--; }
        else if (b.type === 'blade' && b.left > 0 && Math.abs(b.vx) > 60) { b.y = WORLD.ground - 8; b.vy = 0; b.vx *= 0.97; }
        else b.left = 0;
      }
      if (b.x > WORLD.w + 60 || b.x < -40) b.left = 0;
    }
    this.balls = this.balls.filter(b => b.left > 0);
    this.foes = this.foes.filter(f => f.hp > 0);
    if (!this.ammo.length && !this.balls.length) {
      this.dry += dt;
      if (this.dry > 2) { this.dry = 0; for (let i = 0; i < 6; i++) this.ammo.push(this.junk(false)); this.events.push({ t: 'gift' }); }
    }
    if (this.gate <= 0) this.state = 'lost';
    else if (this.time >= RULES.time || (this.spawned >= RULES.enemies && !this.foes.length)) this.state = 'won';
  }
  private blast(b: Ball, dmg: number) {
    this.events.push({ t: 'boom', x: b.x, y: WORLD.ground - 14 });
    for (const f of this.foes) if (f.hp > 0 && Math.abs(f.x - b.x) < 62) this.hurt(f, dmg);
    b.left = 0;
  }
}
