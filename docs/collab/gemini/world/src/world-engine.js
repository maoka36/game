// Live World Engine wrapping the REAL `WorldSim` + `Forge` + `newSave` from `src/sim/`.
// Keeps 100% of original 2200x3800 map geometry, walls, bridges, mountain ridge, combat & drops intact,
// while layering walkable interiors (Shop / Guild / Mine Cave), live West Bridge Cart, NPCs, and strict state sync.

import { Forge, newSave } from '../../../../../src/sim/state.ts';
import { WorldSim } from '../../../../../src/sim/world.ts';
import { WORLD, OUTPOSTS } from '../../../../../src/sim/data.ts';
import { getWorldState, mutateWorld, saveWorldState } from './state.js';
import { INTERIORS, clampInteriorPos } from './interiors.js';

// Exterior doorway & world landmark anchors (matched directly to src/ui/anime.ts & world-routes.json!)
export const OVERWORLD_ANCHORS = {
  shopDoor: { x: 895, y: 3430, radius: 64, label: '进入自家铁匠铺', action: 'enter-shop' },
  guildDoor: { x: 1310, y: 3430, radius: 64, label: '进入冒险者公会', action: 'enter-guild' },
  westCart: { x: 550, y: 2315, radius: 88, label: '查看西桥受困粮车', action: 'interact-cart' },
  windmillMira: { x: 1520, y: 2660, radius: 80, label: '与米拉交谈（风车溪村）', action: 'interact-mira' },
  riverpost: { x: 430, y: 1960, radius: 84, label: '河湾商驿（采购与马车）', action: 'interact-riverpost' },
  mineEntrance: { x: 1690, y: 1960, radius: 82, label: '进入青石矿洞井口', action: 'enter-mine' },
  meadowDiscovery: { x: 850, y: 2790, radius: 66, label: '翻找麦田侧路旧木箱', action: 'interact-side-cache' },
  ashfortSupply: { x: 1100, y: 1130, radius: 84, label: '灰烬前哨补给篝火', action: 'interact-ashfort' },
};

// Lea's walkable path waypoints from Dawn Capital shop -> North Gate -> West Bridge
const LEA_TO_BRIDGE_PATH = [
  [895, 3430],
  [1100, 3350],
  [1100, 3050],
  [1100, 2740],
  [720, 2560],
  [550, 2345],
];

export class WorldEngine {
  constructor(opts = {}) {
    const s = getWorldState();
    // Build an isolated in-memory Forge + WorldSim (NEVER touches forge-squad-v1!)
    const simSave = newSave();
    simSave.worldPos = {
      x: s.location.overworldPos?.x ?? 895,
      y: s.location.overworldPos?.y ?? 3430,
    };
    this.forge = new Forge(simSave);
    this.sim = new WorldSim(this.forge);

    // Optional enemy-free flag strictly for automated route calibration tests if passed via URL ?noEnemies=1
    if (opts.noEnemies) {
      this.sim.ents = [];
    }

    this.time = 0;
    this.saveAccum = 0;
    this.doorCooldown = 0; // Prevents immediate bounce-back after crossing a door (W03)
    this.smithDrawn = false; // W12: Draw / Sheathe stance toggle
    this.combatFx = { slashT: 0, slashX: 0, slashY: 0, sparks: [] };
    this.cartEvent = {
      wolfHp: 60,
      wolfMaxHp: 60,
      wolfX: 590,
      wolfY: 2265,
      wolfActive: false,
      wheelAngle: 0,
      escortAction: 'idle', // 'idle' | 'fighting' | 'drawn' | 'slashing' | 'movingCart'
      slashT: 0,
    };
    this.nearby = null; // Currently focused proximity interactable
    this.syncEquippedStats();
  }

  get area() {
    return getWorldState().location.area;
  }

  get playerPos() {
    const s = getWorldState();
    if (s.location.area === 'overworld') {
      return { x: this.sim.leader.x, y: this.sim.leader.y, facing: this.sim.leader.facing };
    }
    return { x: s.location.x, y: s.location.y, facing: s.location.facing };
  }

  /** Maps the player's equipped sword in `gemini_world_v1` onto `WorldSim` leader stats (W41). */
  syncEquippedStats() {
    const s = getWorldState();
    const eq = s.items[s.smith.equippedWeaponId];
    const L = this.sim.leader;
    if (!L) return;
    if (eq && eq.owner === 'equipped:smith') {
      const gradeMult = [1, 1.12, 1.25, 1.42, 1.65][eq.grade] || 1;
      const baseAtk = eq.weight >= 15 ? 420 : 280;
      L.atk = Math.round(baseAtk * gradeMult);
      L.interval = eq.handle === 'leather' ? 0.56 : 0.68;
      L.crit = 0.12 + eq.grade * 0.06;
    } else {
      L.atk = 120;
      L.interval = 0.72;
    }
    L.name = s.smith.name;
  }

  /** Transition cleanly between areas without losing overworld coords or bouncing back (W03, W05, W09, W28). */
  enterArea(targetArea, spawnX, spawnY) {
    this.sim.moveX = 0;
    this.sim.moveY = 0;
    this.doorCooldown = 0.55;

    mutateWorld((s) => {
      if (s.location.area === 'overworld') {
        s.location.overworldPos = { x: Math.round(this.sim.leader.x), y: Math.round(this.sim.leader.y) };
      }
      s.location.area = targetArea;
      if (targetArea === 'overworld') {
        const tx = spawnX ?? s.location.overworldPos.x ?? 895;
        const ty = spawnY ?? s.location.overworldPos.y ?? 3430;
        this.sim.syncSquad(tx, ty, false);
        s.location.x = tx;
        s.location.y = ty;
        s.location.overworldPos = { x: tx, y: ty };
      } else {
        const room = INTERIORS[targetArea];
        const rx = spawnX ?? room.entrySpawn.x;
        const ry = spawnY ?? room.entrySpawn.y;
        s.location.x = rx;
        s.location.y = ry;
        if (targetArea === 'mine') {
          s.mine.visited = true;
          if (!s.map.visited.includes('mineCamp')) s.map.visited.push('mineCamp');
        }
      }
    });
  }

  step(dt, joyVec) {
    this.time += dt;
    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    const s = getWorldState();
    const area = s.location.area;

    if (area === 'overworld') {
      this.stepOverworld(dt, joyVec, s);
    } else {
      this.stepInterior(dt, joyVec, s, area);
    }

    // Update Bran walking out inside shop -> leaves through door to Dawn Capital square (W10)
    if (area === 'shop' && s.bran.state === 'walking') {
      const tx = 220;
      const ty = 290;
      const d = Math.hypot(tx - s.bran.x, ty - s.bran.y);
      if (d < 12) {
        s.bran.state = 'atSquare';
        s.bran.x = 968;
        s.bran.y = 3435;
        saveWorldState();
      } else {
        s.bran.x += ((tx - s.bran.x) / d) * 115 * dt;
        s.bran.y += ((ty - s.bran.y) / d) * 115 * dt;
      }
    }

    // Advance Lea smoothly along overworld road even when player is off-camera / indoors (W11)!
    this.stepLeaRoute(dt, s);

    // Update combat/slash sparks
    if (this.combatFx.slashT > 0) this.combatFx.slashT = Math.max(0, this.combatFx.slashT - dt);
    for (let i = this.combatFx.sparks.length - 1; i >= 0; i--) {
      const sp = this.combatFx.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 180 * dt;
      sp.life -= dt;
      if (sp.life <= 0) this.combatFx.sparks.splice(i, 1);
    }

    // Compute closest valid proximity interactable (W08)
    this.nearby = this.findNearestInteractable(s);

    // Periodic lightweight autosave (~every 0.6s while moving)
    this.saveAccum += dt;
    if (this.saveAccum >= 0.6) {
      this.saveAccum = 0;
      saveWorldState();
    }
  }

  stepInterior(dt, joyVec, s, area) {
    const speed = 175;
    const len = Math.hypot(joyVec.x, joyVec.y);
    if (len > 0.04) {
      const ux = joyVec.x / Math.max(1, len);
      const uy = joyVec.y / Math.max(1, len);
      const spd = speed * Math.min(1, len);
      const [nx, ny] = clampInteriorPos(area, s.location.x, s.location.y, s.location.x + ux * spd * dt, s.location.y + uy * spd * dt);
      s.location.x = nx;
      s.location.y = ny;
      if (Math.abs(ux) > 0.08) s.location.facing = ux >= 0 ? 1 : -1;
      this.sim.leader.walkPhase += dt * 10;
    }

    // Auto-exit only if player deliberately pushes right onto the doorway threshold after cooldown!
    const room = INTERIORS[area];
    if (room && this.doorCooldown <= 0 && len > 0.2 && joyVec.y > 0.3) {
      const ep = room.exitPoint;
      if (Math.hypot(s.location.x - ep.x, s.location.y - ep.y) < ep.radius) {
        this.enterArea(ep.targetArea, ep.targetX, ep.targetY);
      }
    }
  }

  stepOverworld(dt, joyVec, s) {
    // Drive the REAL WorldSim with the joystick vector!
    this.sim.moveX = joyVec.x;
    this.sim.moveY = joyVec.y;
    this.sim.step(dt);

    const L = this.sim.leader;
    s.location.x = Math.round(L.x);
    s.location.y = Math.round(L.y);
    s.location.facing = L.facing;
    s.location.overworldPos = { x: s.location.x, y: s.location.y };

    // Mark visited regions & landmarks automatically as player physically walks there (W05, W30)
    const visited = s.map.visited;
    const mark = (id) => { if (!visited.includes(id)) visited.push(id); };
    if (L.y < 3060) mark('northGate');
    if (Math.hypot(L.x - 1520, L.y - 2660) < 150) { mark('windmill'); s.village.visited = true; }
    if (Math.hypot(L.x - 550, L.y - 2315) < 160) { mark('westBridge'); s.westCart.discovered = true; }
    if (Math.hypot(L.x - 430, L.y - 1960) < 140) mark('riverInn');
    if (Math.hypot(L.x - 1635, L.y - 2220) < 130) mark('eastBridge');
    if (Math.hypot(L.x - 1690, L.y - 1960) < 140) { mark('mineCamp'); s.mine.visited = true; }
    if (Math.hypot(L.x - 1100, L.y - 1130) < 150) mark('ashFort');

    // Apprentice work completion check: player must actually leave town (y < 3020) while apprentice works (W40)!
    if (s.apprentice.activeOrder && L.y < 3010) {
      s.apprentice.activeOrder.startedOutOfTown = true;
    }

    // Advance West Bridge Cart smoothly across the stone bridge ONLY AFTER rope is cut (W21)!
    if (s.westCart.ropeCut && !s.westCart.cleared) {
      this.cartEvent.wheelAngle += 3.8 * dt;
      s.westCart.cartY -= 72 * dt; // Northward across West Bridge (2315 -> 2020 towards Riverbend Inn)
      if (s.westCart.cartY <= 2030) {
        s.westCart.cartY = 2030;
        s.westCart.cleared = true;
        if (!visited.includes('westBridge')) visited.push('westBridge');
        if (!visited.includes('riverInn')) visited.push('riverInn');
        if (s.lea.state === 'atBridge' && s.westCart.escortActual === 'lea') {
          s.lea.state = 'atShopRepair';
          s.lea.x = 320;
          s.lea.y = 166;
        }
        saveWorldState();
      }
    }

    // Update Bran following position when accompanying player (W12)
    if (s.bran.following) {
      const tx = L.x - L.facing * 40;
      const ty = L.y + 28;
      const d = Math.hypot(tx - s.bran.x, ty - s.bran.y);
      if (d > 10) {
        const step = Math.min(d, 225 * dt);
        s.bran.x += ((tx - s.bran.x) / d) * step;
        s.bran.y += ((ty - s.bran.y) / d) * step;
      }
    }
  }

  /** Smooth non-teleporting pathing for Lea along Dawn Capital -> North Gate -> West Bridge (W11). */
  stepLeaRoute(dt, s) {
    if (s.lea.state !== 'walkingToBridge') return;
    if (s.lea.followingPlayer && s.location.area === 'overworld') {
      // Follow smoothly behind player while accompanying
      const L = this.sim.leader;
      const tx = L.x - L.facing * 42;
      const ty = L.y - 18;
      const d = Math.hypot(tx - s.lea.x, ty - s.lea.y);
      if (d > 14) {
        const spd = 205;
        s.lea.x += ((tx - s.lea.x) / d) * Math.min(d, spd * dt);
        s.lea.y += ((ty - s.lea.y) / d) * Math.min(d, spd * dt);
      }
      // If player walks Lea all the way to West Bridge cart, she posts up at the bridge!
      if (Math.hypot(s.lea.x - 550, s.lea.y - 2340) < 95) {
        s.lea.state = 'atBridge';
        s.lea.followingPlayer = false;
        s.lea.x = 515;
        s.lea.y = 2325;
      }
      return;
    }

    const idx = Math.min(LEA_TO_BRIDGE_PATH.length - 1, s.lea.pathIndex || 0);
    const [tx, ty] = LEA_TO_BRIDGE_PATH[idx];
    const d = Math.hypot(tx - s.lea.x, ty - s.lea.y);
    if (d < 12) {
      if (idx < LEA_TO_BRIDGE_PATH.length - 1) {
        s.lea.pathIndex = idx + 1;
      } else {
        s.lea.state = 'atBridge';
        s.lea.x = 515;
        s.lea.y = 2325;
      }
    } else {
      const spd = 110;
      s.lea.x += ((tx - s.lea.x) / d) * Math.min(d, spd * dt);
      s.lea.y += ((ty - s.lea.y) / d) * Math.min(d, spd * dt);
    }
  }

  /** Proximity + facing + reachability selector (W08): never interacts through walls! */
  findNearestInteractable(s) {
    const area = s.location.area;
    if (area !== 'overworld') {
      const room = INTERIORS[area];
      if (!room) return null;
      let best = null;
      let bestScore = Infinity;
      for (const it of room.interactables) {
        if (it.dynamic === 'branInShop' && s.bran.state !== 'inShop') continue;
        const dx = it.x - s.location.x;
        const dy = it.y - s.location.y;
        const d = Math.hypot(dx, dy);
        if (d > it.radius) continue;
        // Slight facing preference (W08)
        const facingBonus = (dx * s.location.facing >= -6) ? -6 : 6;
        const score = d + facingBonus;
        if (score < bestScore) {
          best = it;
          bestScore = score;
        }
      }
      return best;
    }

    const L = this.sim.leader;
    let best = null;
    let bestScore = Infinity;

    const candidates = Object.entries(OVERWORLD_ANCHORS).map(([key, anc]) => ({
      ...anc,
      id: key,
      x: key === 'westCart' ? s.westCart.cartX : anc.x,
      y: key === 'westCart' ? s.westCart.cartY : anc.y,
    }));

    // Dynamic overworld NPC interactions: Bran (atSquare/atBridge/following) & Lea (walkingToBridge/atBridge)
    if (s.bran.state === 'atSquare' || s.bran.state === 'atBridge' || s.bran.following) {
      const bx = s.bran.following ? s.bran.x : (s.bran.state === 'atBridge' ? 512 : 968);
      const by = s.bran.following ? s.bran.y : (s.bran.state === 'atBridge' ? 2328 : 3435);
      candidates.push({
        id: 'npc-bran-world',
        x: bx,
        y: by,
        radius: 64,
        label: s.bran.following ? '布兰（同行中 · 交谈/暂离）' : '与布兰交谈（邀同行/给剑）',
        action: 'talk-bran',
      });
    }
    if (s.lea.state === 'walkingToBridge' || s.lea.state === 'atBridge') {
      candidates.push({
        id: 'npc-lea-world',
        x: s.lea.x,
        y: s.lea.y,
        radius: 68,
        label: s.lea.followingPlayer ? '莉雅（同行中 · 交谈/离队）' : '与莉雅交谈（西桥护运）',
        action: 'talk-lea-world',
      });
    }

    for (const c of candidates) {
      // Strict wall & river reachability checks (W08): cannot interact across Dawn Capital North Wall or River!
      if ((L.y >= 3068 && c.y <= 3032) || (L.y <= 3032 && c.y >= 3068)) continue;
      if ((L.y >= 2255 && c.y <= 2180) || (L.y <= 2180 && c.y >= 2255)) continue;
      // Cannot interact across central mountain ridge
      if (L.y > 1330 && L.y < 2180 && c.y > 1330 && c.y < 2180) {
        if ((L.x <= 1055 && c.x >= 1145) || (L.x >= 1145 && c.x <= 1055)) continue;
      }

      const dx = c.x - L.x;
      const dy = c.y - L.y;
      const d = Math.hypot(dx, dy);
      if (d > c.radius) continue;
      const facingBonus = (dx * L.facing >= -8) ? -8 : 8;
      const score = d + facingBonus;
      if (score < bestScore) {
        best = c;
        bestScore = score;
      }
    }

    // Persistent ground drops on the overworld (W33)
    for (const drop of s.bag.groundDrops || []) {
      if (drop.area !== area) continue;
      const d = Math.hypot(L.x - drop.x, L.y - drop.y);
      if (d <= 54 && d < bestScore) {
        best = {
          id: `drop-${drop.uid}`,
          x: drop.x,
          y: drop.y,
          label: `拾取 ${drop.item.name} ×${drop.item.count}`,
          action: 'pickup-ground',
          dropUid: drop.uid,
        };
        bestScore = d;
      }
    }

    return best;
  }

  getZoneTitle() {
    const s = getWorldState();
    if (s.location.area !== 'overworld') {
      return INTERIORS[s.location.area]?.name || '室内';
    }
    const z = this.sim.zoneAt(this.sim.leader.x, this.sim.leader.y);
    return z?.name || '晨曦王都';
  }

  spawnSlashSparks(wx, wy, count = 14) {
    this.combatFx.slashT = 0.28;
    this.combatFx.slashX = wx;
    this.combatFx.slashY = wy;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 45 + Math.random() * 85;
      this.combatFx.sparks.push({
        x: wx,
        y: wy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        life: 0.35 + Math.random() * 0.2,
      });
    }
  }
}
