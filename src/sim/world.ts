import {
  ADDITIVES, Elem, HELMET_CRIT_LOSS, HEROES, INLAYS, Kind, LEVEL, MAT, OUTPOSTS, OutpostDef, PITY, QUALITY,
  RIVAL_SQUADS, UNARMED, WORLD, WORLD_MOBS, WORLD_SPAWNS, WORLD_ZONES, WorldMobDef, WorldZoneDef,
} from './data';
import { Cell, Gear, attackSpeed, forge, slowdown } from './craft';
import { DEF_K } from './battle';
import { BagItem, bagItemTitle } from './backpack';
import { Forge } from './state';

export interface SquadUnit {
  id: string;
  name: string;
  x: number;
  y: number;
  facing: number; // -1 左, 1 右
  walkPhase: number;
  hp: number;
  maxHp: number;
  atk: number;
  interval: number;
  cd: number;
  defense: number;
  block: number;
  crit: number;
  critDmg: number;
  wdur: number;
  wmax: number;
  elem: Elem | null;
  elemMult: number;
  swingT: number;
  strikePoint?: { x: number; y: number; ore: boolean };
  hurtT: number;
}

export interface WorldEntity {
  uid: number;
  spawnId: string;
  def: WorldMobDef;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  facing: number;
  hp: number;
  maxHp: number;
  cd: number;
  hurtT: number;
  swingT: number;
  dead: boolean;
  respawnT: number;
}

export interface WorldDrop {
  uid: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  gold: number;
  item: Omit<BagItem, 'uid'> | null;
}

export interface WorldFloat {
  x: number;
  y: number;
  text: string;
  color: string;
  big?: boolean;
  life: number;
}

export interface AmbientNpc {
  id: string;
  name: string;
  squadName: string;
  motto: string;
  color: string;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  phase: number;
}

export type WorldEvent =
  | { t: 'hit'; crit: boolean; weak: boolean; ore?: boolean; surface?: string }
  | { t: 'hurt' }
  | { t: 'kill'; boss: boolean }
  | { t: 'pickup'; gear: boolean }
  | { t: 'bagFull' }
  | { t: 'deposit'; count: number }
  | { t: 'defeat'; lost: number; scrap: number }
  | { t: 'outpost'; name: string }
  | { t: 'questReady'; title: string }
  | { t: 'levelUp'; names: string[] };

export class WorldSim {
  units: SquadUnit[] = [];
  ents: WorldEntity[] = [];
  drops: WorldDrop[] = [];
  floats: WorldFloat[] = [];
  rivals: AmbientNpc[] = [];
  events: WorldEvent[] = [];
  moveX = 0;
  moveY = 0;
  time = 0;
  private uid = 1;
  private fullWarnCd = 0;
  private wasInCapital = true;

  constructor(readonly f: Forge, private rand: () => number = Math.random) {
    this.f.ensureOrders();
    const startX = f.s.worldPos?.x ?? 1100;
    const startY = f.s.worldPos?.y ?? 3350;
    this.syncSquad(startX, startY, true);
    this.wasInCapital = startY >= WORLD.gateY;

    this.ents = WORLD_SPAWNS.map(sp => {
      const def = WORLD_MOBS[sp.mob];
      return {
        uid: this.uid++,
        spawnId: sp.id,
        def,
        x: sp.x,
        y: sp.y,
        homeX: sp.x,
        homeY: sp.y,
        facing: sp.x > 1100 ? -1 : 1,
        hp: def.hp,
        maxHp: def.hp,
        cd: 0.45,
        hurtT: 0,
        swingT: 0,
        dead: false,
        respawnT: 0,
      };
    });

    this.rivals = RIVAL_SQUADS.map((sq, i) => {
      const spots = [[975, 3440], [1225, 3440], [1005, 3305], [1180, 3260]];
      const [bx, by] = spots[i % spots.length];
      return {
        id: sq.id,
        name: sq.leader,
        squadName: sq.name,
        motto: sq.motto,
        color: sq.color,
        x: bx,
        y: by,
        baseX: bx,
        baseY: by,
        phase: i * 1.7,
      };
    });
  }

  get leader(): SquadUnit { return this.units[0]; }

  /** 当小队装备、等级、招募成员或公会勋章变化时，实时刷新大地图小队数值 */
  syncSquad(atX?: number, atY?: number, resetHp = false) {
    const bonus = 1 + this.f.guildBonus;
    const lx = atX ?? this.units[0]?.x ?? 1100;
    const ly = atY ?? this.units[0]?.y ?? 3350;
    const oldMap = new Map(this.units.map(u => [u.id, u]));

    this.units = this.f.s.heroes.map((hs, idx) => {
      const h = HEROES.find(x => x.id === hs.id)!;
      const weapon = this.f.item(hs.sword);
      const chest = this.f.item(hs.chest);
      const helmet = this.f.item(hs.helmet);
      const lv = hs.level - 1;
      const maxHp = Math.round(h.hp * (1 + LEVEL.hp * lv) * bonus);
      const atk = Math.round((weapon?.power ?? UNARMED) * (1 + LEVEL.power * lv) * bonus);
      const interval = 1 / attackSpeed(h, weapon);
      const defense = (chest?.power ?? 0) + (helmet?.power ?? 0);
      const block = (chest?.block ?? 0) + (helmet?.block ?? 0);
      const crit = Math.max(0, (weapon?.crit ?? 0.05) - (helmet ? HELMET_CRIT_LOSS : 0));
      const critDmg = weapon?.critDmg ?? 1.8;
      const wmax = weapon?.dur ?? Infinity;
      const prev = oldMap.get(hs.id);
      const offsetAngle = idx === 0 ? 0 : idx === 1 ? 2.45 : -2.45;
      const dist = idx === 0 ? 0 : 44;
      return {
        id: hs.id,
        name: h.name,
        x: prev && atX === undefined ? prev.x : lx + Math.cos(offsetAngle) * dist,
        y: prev && atY === undefined ? prev.y : ly + Math.sin(offsetAngle) * dist,
        facing: prev?.facing ?? 1,
        walkPhase: prev?.walkPhase ?? 0,
        hp: resetHp || !prev ? maxHp : Math.min(maxHp, prev.hp),
        maxHp,
        atk,
        interval,
        cd: prev?.cd ?? 0.15 * idx,
        defense,
        block,
        crit,
        critDmg,
        wdur: resetHp || !prev ? wmax : Math.min(wmax, prev.wdur),
        wmax,
        elem: weapon?.elem ?? null,
        elemMult: weapon?.elemMult ?? 1,
        swingT: prev?.swingT ?? 0,
        hurtT: prev?.hurtT ?? 0,
      };
    });
  }

  zoneAt(x: number, y: number): WorldZoneDef {
    for (const z of WORLD_ZONES) {
      if (x >= z.rect.x1 && x <= z.rect.x2 && y >= z.rect.y1 && y <= z.rect.y2) return z;
    }
    return WORLD_ZONES[0];
  }

  nearestOutpost(x = this.leader.x, y = this.leader.y): { outpost: OutpostDef; dist: number } {
    let best = OUTPOSTS[0], minD = Infinity;
    for (const op of OUTPOSTS) {
      const d = Math.hypot(op.x - x, op.y - y);
      if (d < minD) { minD = d; best = op; }
    }
    return { outpost: best, dist: minD };
  }

  inSafeZone(x = this.leader.x, y = this.leader.y): OutpostDef | null {
    if (y >= WORLD.gateY) return OUTPOSTS[0];
    for (const op of OUTPOSTS) {
      if (Math.hypot(op.x - x, op.y - y) <= op.safeRadius) return op;
    }
    return null;
  }

  /** 马车快驿传送到已解锁的聚落据点（同时自动将随身普通背包入库并回满血与耐久） */
  teleportTo(outpostId: string): boolean {
    const op = OUTPOSTS.find(o => o.id === outpostId);
    if (!op || !this.f.s.outposts.includes(outpostId)) return false;
    const dep = this.f.depositBag(false);
    if (dep.itemsMoved + dep.gearsMoved > 0) this.events.push({ t: 'deposit', count: dep.itemsMoved + dep.gearsMoved });
    this.syncSquad(op.x, op.y + 42, true);
    this.f.s.worldPos = { x: this.leader.x, y: this.leader.y };
    this.wasInCapital = this.leader.y >= WORLD.gateY;
    return true;
  }

  /** 地形阻挡：王都北城墙（仅城门通行）、横贯东西的溪河（仅两座桥通行）、中部矿山峡谷分水岭 */
  private clampWalkable(oldX: number, oldY: number, nx: number, ny: number): [number, number] {
    let x = Math.max(70, Math.min(WORLD.width - 70, nx));
    let y = Math.max(110, Math.min(WORLD.height - 90, ny));

    // 1. 晨曦王都北城墙 (y: 3032..3068)，北城门开口 x: 950..1250
    const inGate = x >= 950 && x <= 1250;
    if (!inGate && ((oldY >= 3068 && y < 3068) || (oldY <= 3032 && y > 3032) || (y > 3032 && y < 3068))) {
      y = oldY >= 3050 ? Math.max(3068, y) : Math.min(3032, y);
    }

    // 2. 银月溪流 (y: 2180..2255)，西石拱桥 x: 430..670，东矿木桥 x: 1510..1760
    const onBridge = (x >= 430 && x <= 670) || (x >= 1510 && x <= 1760);
    if (!onBridge && ((oldY >= 2255 && y < 2255) || (oldY <= 2180 && y > 2180) || (y > 2180 && y < 2255))) {
      y = oldY >= 2218 ? Math.max(2255, y) : Math.min(2180, y);
    }

    // 3. 2阶西路与3阶东路之间的险峻山脊 (x: 1055..1145, y: 1330..2180)
    if (y > 1330 && y < 2180 && x > 1055 && x < 1145) {
      x = oldX <= 1100 ? 1055 : 1145;
    }

    return [x, y];
  }

  step(dt: number) {
    this.time += dt;
    this.fullWarnCd = Math.max(0, this.fullWarnCd - dt);
    const L = this.leader;
    if (!L) return;

    // 1. 领队单手摇杆移动（防具超重影响移速）
    const h0 = HEROES.find(h => h.id === L.id)!;
    const hs0 = this.f.s.heroes[0];
    const armorW = (this.f.item(hs0.chest)?.weight ?? 0) + (this.f.item(hs0.helmet)?.weight ?? 0);
    const moveMult = slowdown(armorW, h0.armor);
    const mvLen = Math.hypot(this.moveX, this.moveY);
    const moving = mvLen > 0.04;
    if (moving) {
      const ux = this.moveX / Math.max(1, mvLen), uy = this.moveY / Math.max(1, mvLen);
      const spd = WORLD.moveSpeed * moveMult * Math.min(1, mvLen);
      const [nx, ny] = this.clampWalkable(L.x, L.y, L.x + ux * spd * dt, L.y + uy * spd * dt);
      if (Math.abs(ux) > 0.08) L.facing = ux >= 0 ? 1 : -1;
      L.x = nx;
      L.y = ny;
      L.walkPhase += dt * 11;
    }
    this.f.s.worldPos = { x: Math.round(L.x), y: Math.round(L.y) };

    // 2. 队友智能跟随编队
    for (let i = 1; i < this.units.length; i++) {
      const u = this.units[i];
      const side = i === 1 ? -1 : 1;
      const tx = L.x - L.facing * 36 + side * 26;
      const ty = L.y + (i === 1 ? 26 : -24);
      const d = Math.hypot(tx - u.x, ty - u.y);
      if (d > 8) {
        const stepD = Math.min(d, WORLD.moveSpeed * 1.08 * dt);
        u.x += ((tx - u.x) / d) * stepD;
        u.y += ((ty - u.y) / d) * stepD;
        if (Math.abs(tx - u.x) > 1.5) u.facing = tx >= u.x ? 1 : -1;
        u.walkPhase += dt * 11;
      }
    }

    // 3. 安全区 / 村落篝火恢复、解锁新据点与回王都自动卸货
    const safeOp = this.inSafeZone(L.x, L.y);
    if (safeOp) {
      if (!this.f.s.outposts.includes(safeOp.id)) {
        this.f.s.outposts.push(safeOp.id);
        this.events.push({ t: 'outpost', name: safeOp.name });
        this.floats.push({ x: L.x, y: L.y - 52, text: `解锁据点【${safeOp.name}】`, color: '#ffd86b', big: true, life: 1.8 });
      }
      for (const u of this.units) {
        u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.45 * dt);
        if (safeOp.id === 'capital') u.wdur = u.wmax;
      }
    }
    const nowInCapital = L.y >= WORLD.gateY;
    if (!this.wasInCapital && nowInCapital) {
      const dep = this.f.depositBag(false);
      if (dep.itemsMoved + dep.gearsMoved > 0) {
        this.events.push({ t: 'deposit', count: dep.itemsMoved + dep.gearsMoved });
        this.floats.push({ x: L.x, y: L.y - 48, text: `安全进城！入库 ${dep.itemsMoved + dep.gearsMoved} 件战利品`, color: '#7ef29a', big: true, life: 1.8 });
      }
    }
    this.wasInCapital = nowInCapital;

    // 4. 王都其他冒险小队来回巡游氛围
    for (const rv of this.rivals) {
      rv.phase += dt * 0.9;
      rv.x = rv.baseX + Math.sin(rv.phase) * 42;
      rv.y = rv.baseY + Math.cos(rv.phase * 0.7) * 22;
    }

    // 5. 自动站撸拼数值：走近目标即全小队挥砍（推摇杆大步走开时优先移动拉脱）
    const pullingAway = mvLen > 0.65;
    for (const u of this.units) {
      u.cd = Math.max(0, u.cd - dt);
      u.swingT = Math.max(0, u.swingT - dt);
      u.hurtT = Math.max(0, u.hurtT - dt);
      if (u.hp <= 0 || u.cd > 0) continue;

      let target: WorldEntity | null = null;
      let bestD = Infinity;
      for (const e of this.ents) {
        if (e.dead) continue;
        // 正在大幅推摇杆逃跑时，不主动粘怪，方便单手丝滑撤离！
        const range = (pullingAway ? WORLD.engageRange * 0.65 : WORLD.engageRange) + e.def.radius;
        const d = Math.hypot(e.x - u.x, e.y - u.y);
        if (d <= range && d < bestD) { bestD = d; target = e; }
      }
      if (target) {
        u.cd = u.interval;
        u.swingT = 0.24;
        u.strikePoint = { x: target.x, y: target.y, ore: target.def.rank === "ore" };
        u.facing = target.x >= u.x ? 1 : -1;
        this.heroStrike(u, target);
      }
    }

    // 6. 怪物追击、脱战归位、反击站撸与刷新
    const curZone = this.zoneAt(L.x, L.y);
    for (const e of this.ents) {
      e.hurtT = Math.max(0, e.hurtT - dt);
      e.swingT = Math.max(0, e.swingT - dt);
      if (e.dead) {
        e.respawnT -= dt;
        if (e.respawnT <= 0) {
          e.dead = false;
          e.hp = e.maxHp;
          e.x = e.homeX;
          e.y = e.homeY;
        }
        continue;
      }
      if (e.def.atk <= 0) continue; // 矿脉和木桩不追人

      const distHome = Math.hypot(e.x - e.homeX, e.y - e.homeY);
      const aliveUnits = this.units.filter(u => u.hp > 0);
      const nearest = aliveUnits.reduce<SquadUnit | null>((best, u) => {
        const d = Math.hypot(u.x - e.x, u.y - e.y);
        return !best || d < Math.hypot(best.x - e.x, best.y - e.y) ? u : best;
      }, null);

      const targetInSafe = nearest ? !!this.inSafeZone(nearest.x, nearest.y) : true;
      const distTarget = nearest ? Math.hypot(nearest.x - e.x, nearest.y - e.y) : Infinity;

      if (!nearest || targetInSafe || distTarget > WORLD.leashRange || distHome > WORLD.leashRange * 1.45) {
        // 脱战回出生点并缓慢回血
        if (distHome > 4) {
          e.x += ((e.homeX - e.x) / distHome) * 115 * dt;
          e.y += ((e.homeY - e.y) / distHome) * 115 * dt;
        } else {
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt);
        }
        continue;
      }

      e.facing = nearest.x >= e.x ? 1 : -1;
      const stopDist = e.def.radius + 32;
      if (distTarget > stopDist) {
        e.x += ((nearest.x - e.x) / distTarget) * 92 * dt;
        e.y += ((nearest.y - e.y) / distTarget) * 92 * dt;
      } else {
        e.cd -= dt;
        if (e.cd <= 0) {
          e.cd = e.def.interval;
          e.swingT = 0.24;
          this.mobStrike(e, nearest, curZone.id === 'volcano' ? 2 : 1);
        }
      }
    }

    // 7. 检查是否全队力竭倒下 → 送回最近已解锁据点，主装备与安全格 100% 完好！
    if (this.units.every(u => u.hp <= 0)) {
      const loss = this.f.defeatInWild();
      this.events.push({ t: 'defeat', lost: loss.lostCount, scrap: loss.scrapGain });
      const back = OUTPOSTS.filter(o => this.f.s.outposts.includes(o.id))
        .sort((a, b) => Math.hypot(a.x - L.x, a.y - L.y) - Math.hypot(b.x - L.x, b.y - L.y))[0] ?? OUTPOSTS[0];
      this.syncSquad(back.x, back.y + 40, true);
      this.floats.push({
        x: back.x, y: back.y - 24,
        text: loss.lostCount ? `力竭撤回${back.name}！安全格完好，散料折算废铁+${loss.scrapGain}` : `力竭撤回${back.name}！装备与安全格毫发无损`,
        color: '#ffb27a', big: true, life: 2.4,
      });
      return;
    }

    // 8. 地面战利品弹跳与磁吸拾取进下半屏网格背包
    this.drops = this.drops.filter(d => {
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.9;
      d.vy *= 0.9;
      if (d.age > 90) return false;
      const dist = Math.hypot(d.x - L.x, d.y - L.y);
      if (dist > WORLD.pickupRange || d.age < 0.18) return true;

      if (d.gold > 0) {
        this.f.s.gold += d.gold;
        this.floats.push({ x: d.x, y: d.y - 16, text: `+${d.gold}金`, color: '#ffd86b', life: 0.9 });
        this.events.push({ t: 'pickup', gear: false });
        return false;
      }
      if (d.item) {
        const ok = this.f.pickupToBag(d.item);
        if (ok) {
          const isGear = d.item.type === 'gear';
          this.floats.push({
            x: d.x, y: d.y - 20,
            text: isGear ? `爆出装备【${bagItemTitle(d.item as BagItem)}】!` : `+${bagItemTitle(d.item as BagItem)}×${d.item.count}`,
            color: isGear ? '#ffd047' : QUALITY[d.item.q]?.color ?? '#fff3dc',
            big: isGear,
            life: isGear ? 1.5 : 0.95,
          });
          this.events.push({ t: 'pickup', gear: isGear });
          return false;
        }
        if (this.fullWarnCd <= 0) {
          this.fullWarnCd = 2.2;
          this.events.push({ t: 'bagFull' });
          this.floats.push({ x: L.x, y: L.y - 44, text: '随身背包已满！回据点入库或拖到右下分解', color: '#ff7b6b', big: true, life: 1.5 });
        }
      }
      return true;
    });

    // 9. 飘字生命周期
    for (const fl of this.floats) {
      fl.y -= 30 * dt;
      fl.life -= dt;
    }
    this.floats = this.floats.filter(fl => fl.life > 0);
  }

  private heroStrike(u: SquadUnit, e: WorldEntity) {
    let dmg = u.atk * (0.94 + this.rand() * 0.12);
    if (u.wdur <= 0) dmg *= 0.5;
    let weak = false, crit = false;
    if (u.elem && e.def.weak === u.elem) { dmg *= u.elemMult; weak = true; }
    if (this.rand() < u.crit) { dmg *= u.critDmg; crit = true; }
    if (e.def.shell > 0) dmg = Math.max(dmg * 0.15, dmg - e.def.shell);
    dmg = Math.max(1, Math.round(dmg));

    const heatWear = this.zoneAt(u.x, u.y).id === 'volcano' ? 2 : 1;
    if (u.wmax !== Infinity && u.wdur > 0 && e.def.rank !== 'dummy') {
      u.wdur = Math.max(0, u.wdur - heatWear);
      if (u.wdur === 0) this.floats.push({ x: u.x, y: u.y - 38, text: `${u.name}武器卷刃！回城自动磨修`, color: '#ff9566', life: 1.4 });
    }

    e.hurtT = 0.16;
    if (e.def.rank !== 'dummy') e.hp = Math.max(0, e.hp - dmg);
    this.events.push({ t: 'hit', crit, weak, ore: e.def.rank === 'ore', surface: e.def.art });
    this.floats.push({
      x: e.x + (this.rand() - 0.5) * 18,
      y: e.y - e.def.radius - 14,
      text: `${weak ? '克制 ' : ''}${crit ? '暴击 ' : ''}-${dmg}`,
      color: crit ? '#ffd447' : weak ? '#7fe7ff' : '#fff7e8',
      big: crit || weak,
      life: crit ? 0.85 : 0.65,
    });

    if (e.def.rank !== 'dummy' && e.hp <= 0) {
      e.dead = true;
      e.respawnT = e.def.respawn;
      this.onEntityKilled(e);
    }
  }

  private mobStrike(e: WorldEntity, u: SquadUnit, _heat: number) {
    let dmg = e.def.atk * (0.94 + this.rand() * 0.12);
    dmg *= DEF_K / (DEF_K + u.defense);
    const blocked = this.rand() < u.block;
    if (blocked) dmg *= 0.5;
    dmg = Math.max(1, Math.round(dmg));
    u.hp = Math.max(0, u.hp - dmg);
    u.hurtT = 0.18;
    this.events.push({ t: 'hurt' });
    this.floats.push({
      x: u.x + (this.rand() - 0.5) * 12,
      y: u.y - 34,
      text: blocked ? `格挡 -${dmg}` : `-${dmg}`,
      color: blocked ? '#8fd8ff' : '#ff6b63',
      life: 0.65,
    });
  }

  private pickWeighted<T extends { w: number }>(xs: T[]): T {
    let r = this.rand() * xs.reduce((a, x) => a + x.w, 0);
    for (const x of xs) if ((r -= x.w) < 0) return x;
    return xs[xs.length - 1];
  }

  private rollQuality(weights: [number, number, number, number, number]): number {
    let q = this.pickWeighted(weights.map((w, i) => ({ w, i }))).i;
    if (q >= 3) this.f.s.pity = 0;
    else if (++this.f.s.pity >= PITY) { q = 3; this.f.s.pity = 0; }
    return q;
  }

  private onEntityKilled(e: WorldEntity) {
    const zone = this.zoneAt(e.x, e.y);
    const isBoss = e.def.rank === 'boss';
    this.events.push({ t: 'kill', boss: isBoss });

    // 经验与升级
    if (e.def.exp > 0) {
      const ups = this.f.addSquadExp(e.def.exp);
      if (ups.length) {
        this.syncSquad();
        this.events.push({ t: 'levelUp', names: ups });
        this.floats.push({ x: this.leader.x, y: this.leader.y - 54, text: `🎉 ${ups.join('、')}升级了！`, color: '#9ef28a', big: true, life: 1.7 });
      }
    }

    // 任务进度更新
    const readyTitles = this.f.recordWorldKill(e.def.id);
    for (const title of readyTitles) {
      this.events.push({ t: 'questReady', title });
      this.floats.push({ x: this.leader.x, y: this.leader.y - 62, text: `📜 任务完成：${title}（回据点领奖）`, color: '#ffd86b', big: true, life: 2.2 });
    }

    const scatter = (item: Omit<BagItem, 'uid'> | null, gold = 0) => {
      const a = this.rand() * Math.PI * 2;
      const spd = 45 + this.rand() * 75;
      this.drops.push({
        uid: this.uid++, x: e.x, y: e.y,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        age: 0, gold, item,
      });
    };

    // 金币掉落
    const [gMin, gMax] = e.def.gold;
    if (gMax > 0) {
      const gold = gMin + Math.floor(this.rand() * (gMax - gMin + 1));
      scatter(null, gold);
    }

    // 保底特产材料掉落
    if (e.def.guaranteedMat) {
      const gm = e.def.guaranteedMat;
      scatter({ type: 'mat', id: gm.id, q: gm.q, count: gm.n });
    }

    // 按生态圈概率池掉落材料 / 添加物 / 晶石
    for (let i = 0; i < e.def.rolls; i++) {
      const d = this.pickWeighted(zone.drops);
      if (MAT[d.id]) {
        const q = this.rollQuality(zone.quality);
        scatter({ type: 'mat', id: d.id, q, count: 1 });
      } else if (ADDITIVES.some(a => a.id === d.id)) {
        scatter({ type: 'add', id: d.id, q: 1, count: 1 });
      } else if (INLAYS.some(g => g.id === d.id)) {
        scatter({ type: 'gem', id: d.id, q: 2, count: 1 });
      }
    }

    // 野生敌人（小兵 / 精英 / 首领）按生态圈层次概率直接爆出成品高阶装备！
    const rankGearMult = e.def.rank === 'boss' ? 1.55 : e.def.rank === 'elite' ? 0.65 : e.def.rank === 'normal' && e.def.art === 'bandit' ? 0.35 : 0.1;
    if (e.def.rank !== 'ore' && this.rand() < zone.gearDropRate * rankGearMult) {
      const gear = this.rollWildGear(zone, isBoss);
      scatter({ type: 'gear', id: gear.kind, q: gear.grade, count: 1, gear });
    }
  }

  private rollWildGear(zone: WorldZoneDef, isBoss: boolean): Gear {
    const matId = zone.gearMatPool[Math.floor(this.rand() * zone.gearMatPool.length)] ?? 'iron';
    const mat = MAT[matId];
    const kinds: Kind[] = ['sword'];
    if (zone.tier >= 2) kinds.push('chest');
    if (zone.tier >= 4) kinds.push('helmet');
    const kind: Kind = mat.route === 'gem' ? 'sword' : kinds[Math.floor(this.rand() * kinds.length)];
    const count = mat.route === 'metal' ? (kind === 'helmet' ? 5 : 10) : mat.need;
    const q = Math.min(4, Math.max(isBoss ? 2 : 1, this.rollQuality(zone.quality)));
    const cells: Cell[] = Array.from({ length: count }, () => ({ mat: matId, q }));
    // 野生掉落品级随圈层递进：1圈凡/良，2圈良/精，3圈精/神，4圈首领可爆神器/传说！
    const baseGrade = zone.tier <= 1 ? (this.rand() < 0.72 ? 1 : 0)
      : zone.tier === 2 ? (this.rand() < 0.38 ? 2 : 1)
      : zone.tier === 3 ? (isBoss && this.rand() < 0.35 ? 3 : this.rand() < 0.65 ? 2 : 1)
      : (isBoss ? (this.rand() < 0.25 ? 4 : 3) : (this.rand() < 0.45 ? 3 : 2));
    const score = [56, 72, 83, 92, 97][baseGrade];
    const scores = mat.route === 'metal'
      ? { heat: score, hammer: score, quench: score, grind: score, assemble: 82 }
      : mat.route === 'gem'
        ? { carve: score, grind: score, light: score, assemble: 82 }
        : { fit: score, bind: score, grind: score, assemble: 82 };
    const prefixes = ['', '制式', '精铸', '古遗', '王牌'];
    const g = forge({ kind, route: mat.route as 'metal' | 'gem' | 'beast', cells, scores, handle: 'wood', inlay: null, adds: [] }, this.f.s.uid++, baseGrade);
    g.name = `${prefixes[baseGrade] || ''}${g.name}`;
    return g;
  }
}
