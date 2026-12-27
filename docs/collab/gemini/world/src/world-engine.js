// Live World Engine wrapping the REAL `WorldSim` + `Forge` + `newSave` from `src/sim/`.
// Keeps 100% of original 2200x3800 map geometry, walls, bridges, mountain ridge, combat & drops intact,
// while layering walkable interiors (Shop / Guild / Mine Cave), live West Bridge Cart, NPCs, and strict state sync.

import { Forge, newSave } from '../../../../../src/sim/state.ts';
import { WorldSim } from '../../../../../src/sim/world.ts';
import { WORLD, OUTPOSTS } from '../../../../../src/sim/data.ts';
import { getWorldState, mutateWorld, recordCash, saveWorldState } from './state.js';
import { addMaterialToBagMut, MATERIAL_NAMES } from './inventory.js';
import { HANDLE_LABELS } from '../../data/preview.js';
import { sfx } from '../../audio/sfx.js';
import { INTERIORS, clampInteriorPos } from './interiors.js';

// Exterior doorway & world landmark anchors (matched directly to src/ui/anime.ts & world-routes.json!)
export const OVERWORLD_ANCHORS = {
  shopDoor: { x: 895, y: 3430, radius: 64, label: '进入自家铁匠铺', action: 'enter-shop' },
  guildDoor: { x: 1310, y: 3430, radius: 64, label: '进入冒险者公会', action: 'enter-guild' },
  westCart: { x: 550, y: 2315, radius: 88, label: '查看西桥受困粮车', action: 'interact-cart' },
  windmillMira: { x: 1520, y: 2660, radius: 80, label: '与米拉交谈（风车溪村）', action: 'interact-mira' },
  riverpost: { x: 430, y: 1960, radius: 84, label: '河湾商驿（采购与马车）', action: 'interact-riverpost' },
  mineEntrance: { x: 1690, y: 1960, radius: 74, label: '进入青石矿洞井口', action: 'enter-mine' },
  mineOutcrop: { x: 1640, y: 2015, radius: 64, label: '开采露头精钢矿脉', action: 'mine-surface' },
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
    this.lastSimGold = this.forge.s.gold;
    this.wildLootCounter = 0;

    // Optional enemy-free flag strictly for automated route calibration tests if passed via URL ?noEnemies=1
    if (opts.noEnemies) {
      this.sim.ents = [];
    }

    // Restore persisted real leader HP so reloading after cave rockfall or combat preserves damage! (R05, R10)
    if (typeof s.smith.hp === 'number' && s.smith.hp > 0 && this.sim.leader) {
      this.sim.leader.hp = Math.min(this.sim.leader.maxHp, s.smith.hp);
    }

    this.time = 0;
    this.saveAccum = 0;
    this.doorCooldown = 0; // Prevents immediate bounce-back after crossing a door (W03)
    this.smithDrawn = false; // W12: Draw / Sheathe stance toggle
    this.onToast = opts.onToast || null;
    this.combatFx = { slashT: 0, slashX: 0, slashY: 0, sparks: [] };
    this.cartEvent = {
      active: false,
      escortCandidate: null, // 'lea' | 'bran' | 'smith'
      wolves: [], // Live bridge encounter wolves [{ id, x, y, hp, maxHp, atkCd, facing }]
      wolvesCleared: false,
      wheelAngle: 0,
      smithAtkCd: 0,
      escortAtkCd: 0,
      retreatCount: 0,
    };
    this.passingCaravan = { x: 550, y: 2480, dir: -1 };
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
        this.syncEquippedStats(); // R13/W02: Immediately re-apply smith identity & equipped weapon after syncSquad!
        if (typeof s.smith.hp === 'number' && s.smith.hp > 0 && this.sim.leader) {
          this.sim.leader.hp = Math.min(this.sim.leader.maxHp, s.smith.hp);
        }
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

  /**
   * R05: Drains real `WorldSim` wild loot (gold, materials, wild gear/swords) & defeat retreats
   * directly into `gemini_world_v1` single source of truth (ledger + bag/groundDrops + items registry)!
   */
  syncWildSimOutputs(s) {
    const L = this.sim.leader;
    // 1) Sync wild combat gold pickups into unified cash ledger!
    if (this.forge.s.gold > this.lastSimGold) {
      const delta = Math.round(this.forge.s.gold - this.lastSimGold);
      this.lastSimGold = this.forge.s.gold;
      if (delta > 0) {
        recordCash(delta, 'wild_loot', '荒野讨伐拾取金币', null);
      }
    }

    // 2) Drain wild items picked up by `WorldSim.step` into `gemini_world_v1` bag / items!
    const simBag = this.forge.s.bag;
    if (Array.isArray(simBag) && simBag.length > 0) {
      const drained = [];
      for (let i = 0; i < simBag.length; i++) {
        if (simBag[i]) {
          drained.push(simBag[i]);
          simBag[i] = null;
        }
      }
      if (drained.length > 0) {
        mutateWorld((st) => {
          for (const entry of drained) {
            if (entry.type === 'mat') {
              const rawId = entry.id || entry.mat || 'iron';
              const matId = MATERIAL_NAMES[rawId] ? rawId : 'iron';
              const count = Math.max(1, Number(entry.count) || 1);
              addMaterialToBagMut(st, matId, MATERIAL_NAMES[matId], count, {
                area: 'overworld',
                x: L.x + 12,
                y: L.y + 8,
                source: 'wild_loot',
                detail: `荒野击敌掉落（${rawId}→${MATERIAL_NAMES[matId]}×${count}）`,
              });
            } else if (entry.type === 'gear' && (entry.gear || entry.item)) {
              const g = entry.gear || entry.item;
              const itemId = `sw-wild-${Date.now().toString(36)}-${++this.wildLootCounter}`;
              const grade = Math.max(0, Math.min(4, Number(g.grade ?? entry.q) || 0));
              const wgt = Math.max(8, Math.min(18, Math.round(Number(g.weight) || 12)));
              const rawPower = Number(g.power) || 240;
              st.items[itemId] = {
                itemId,
                kind: 'sword',
                patternId: 'standard',
                patternName: '荒野拾获剑',
                customName: null,
                label: g.name ? `荒野拾获·${g.name}` : `荒野战利品剑(重${wgt})`,
                creatorId: 'wild-drop',
                creatorName: '荒野战利品',
                makerMark: '荒野拾获',
                grade,
                handle: g.handle === 'leather' ? 'leather' : 'wood',
                weight: wgt,
                steel: wgt >= 14 ? 4 : 2,
                pureSteel: wgt >= 14 ? 4 : 2,
                steelEquiv: wgt >= 14 ? 4 : 2,
                sharpness: Math.max(18, Math.round(rawPower / 10)),
                toughness: 20,
                materialCost: 60 + grade * 20,
                formed: true,
                fit: 78,
                owner: 'warehouse',
                firstWielder: null,
              };
            } else {
              // Wild monster drops (gel/fang/gem/add) convert cleanly into scrap or iron so EVERY pickup is accounted for!
              const count = Math.max(1, Number(entry.count) || 1);
              addMaterialToBagMut(st, 'scrap', MATERIAL_NAMES.scrap, count, {
                area: 'overworld',
                x: L.x + 12,
                y: L.y + 8,
                source: 'wild_loot',
                detail: `荒野战利品折算废铁（${entry.id || entry.type}×${count}）`,
              });
            }
          }
        });
      }
    }

    // 3) Handle `WorldSim` wild defeat cleanly — preserve safeSlot & equipped sword, re-sync hero stats!
    if (Array.isArray(this.sim.events) && this.sim.events.length > 0) {
      const evs = this.sim.events.splice(0, this.sim.events.length);
      for (const ev of evs) {
        if (ev.t === 'defeat') {
          this.syncEquippedStats();
          mutateWorld((st) => {
            st.location.x = Math.round(this.sim.leader.x);
            st.location.y = Math.round(this.sim.leader.y);
            st.location.overworldPos = { x: st.location.x, y: st.location.y };
            st.smith.hp = Math.round(this.sim.leader.hp);
          });
          this.onToast?.('荒野力竭撤回据点！佩剑与安全格物品完好无损');
        }
      }
    }

    // 4) Persist live leader HP so reload preserves real damage!
    if (L) {
      s.smith.hp = Math.round(L.hp);
    }
  }

  stepOverworld(dt, joyVec, s) {
    // Drive the REAL WorldSim with the joystick vector!
    this.sim.moveX = joyVec.x;
    this.sim.moveY = joyVec.y;
    this.sim.step(dt);
    this.syncWildSimOutputs(s);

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

    // Advance West Bridge Event: live wolf combat, autonomous escort, blade-contact rope cut, wheel rolling & post-clear caravan (W19–W24)
    this.stepWestBridgeEvent(dt, s);

    // Update Bran following position when accompanying player (W12)
    if (s.bran.following && !(this.cartEvent.active && this.cartEvent.escortCandidate === 'bran')) {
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

  /** Determines which escorts are physically standing at West Bridge right now (W20, W22). */
  getPresentEscorts(s = getWorldState()) {
    const leaPresent = Boolean(
      s.lea.deliveredItemId &&
      (s.lea.state === 'atBridge' ||
        (s.lea.state === 'walkingToBridge' && Math.hypot(s.lea.x - s.westCart.cartX, s.lea.y - s.westCart.cartY) < 280))
    );
    const branPresent = Boolean(
      s.bran.following ||
      s.bran.state === 'atBridge' ||
      (s.bran.state === 'atSquare' && Math.hypot(s.bran.x - s.westCart.cartX, s.bran.y - s.westCart.cartY) < 220)
    );
    return { leaPresent, branPresent };
  }

  /** Starts live overworld wolf battle at West Bridge without locking camera or joystick (W21). */
  startWestBridgeEncounter(preferredRole = 'smith') {
    const s = getWorldState();
    if (s.westCart.cleared || s.westCart.ropeCut) return;
    const { leaPresent, branPresent } = this.getPresentEscorts(s);
    let chosen = preferredRole;
    if (chosen === 'lea' && !leaPresent) chosen = branPresent ? 'bran' : 'smith';
    if (chosen === 'bran' && !branPresent) chosen = leaPresent ? 'lea' : 'smith';

    if (chosen === 'lea' && s.lea.state === 'walkingToBridge') {
      s.lea.state = 'atBridge';
      s.lea.followingPlayer = false;
      s.lea.x = s.westCart.cartX - 38;
      s.lea.y = s.westCart.cartY + 6;
    }

    this.smithDrawn = true;
    this.cartEvent.active = true;
    this.cartEvent.escortCandidate = chosen;
    this.cartEvent.wolvesCleared = false;
    this.cartEvent.smithAtkCd = 0.12;
    this.cartEvent.escortAtkCd = 0.25;
    this.cartEvent.wolves = [
      { id: 'bridge-wolf-1', x: s.westCart.cartX - 68, y: s.westCart.cartY - 56, hp: 95, maxHp: 95, atkCd: 0.9, facing: 1 },
      { id: 'bridge-wolf-2', x: s.westCart.cartX + 68, y: s.westCart.cartY - 52, hp: 95, maxHp: 95, atkCd: 1.15, facing: -1 },
    ];
  }

  /** Performs blade-contact rope cut -> snaps rope -> triggers wheel spin & bridge crossing (W21, W22). */
  cutCartRope(escortRole) {
    const s = getWorldState();
    if (s.westCart.ropeCut || s.westCart.cleared) return;
    const role = escortRole || this.cartEvent.escortCandidate || 'smith';
    const weaponId = role === 'lea'
      ? s.lea.deliveredItemId
      : role === 'bran'
        ? (s.bran.assignedWeaponId || 'bran-default')
        : (s.smith.equippedWeaponId || 'smith-default');

    this.spawnSlashSparks(s.westCart.cartX - 28, s.westCart.cartY + 4, 22);
    sfx.hammer(0.75);

    mutateWorld((st) => {
      st.westCart.escortActual = role;
      st.westCart.escortWeaponId = weaponId;
      st.westCart.ropeCut = true;
    });
    this.cartEvent.active = false;
    this.cartEvent.wolves = [];
  }

  /** Finalizes cart reaching north bank / Riverbend Inn once (idempotent bounty + strict Lea repair gate W22–W24). */
  completeWestCartClear(s) {
    const role = s.westCart.escortActual || 'smith';
    const wId = s.westCart.escortWeaponId;
    const item = wId && s.items[wId] ? s.items[wId] : null;
    const escortName = role === 'lea' ? '莉雅' : role === 'bran' ? '布兰' : s.smith.name;
    const weaponLabel = item ? item.label : (role === 'bran' ? '修好的旧重剑（默认）' : '随身短刃');
    const makerMark = item ? item.makerMark : (role === 'bran' ? '旧铺修补' : `${s.smith.name}·${s.smith.makerMark}`);
    const handleTxt = item ? (HANDLE_LABELS[item.handle] || item.handle) : '木柄';

    const rewardEntry = recordCash(
      45,
      'west_bridge_clear',
      `西桥第${s.westCart.tripNo}车麦首通赏金（护车：${escortName}）`,
      `west-bridge-trip-${s.westCart.tripNo}`
    );

    mutateWorld((st) => {
      st.westCart.cartY = 2030;
      st.westCart.cleared = true;
      if (rewardEntry) st.westCart.firstRewardLedgerId = rewardEntry.id;
      st.westCart.tradeRecord = {
        tripNo: st.westCart.tripNo,
        escortActual: role,
        escortName,
        escortWeaponId: wId,
        weaponLabel,
        handle: handleTxt,
        weight: item ? item.weight : (role === 'bran' ? 16 : 12),
        makerMark,
        rewardGold: 45,
        restockValuationBefore: 92,
        restockValuationAfter: 84,
      };
      if (!st.map.visited.includes('westBridge')) st.map.visited.push('westBridge');
      if (!st.map.visited.includes('riverInn')) st.map.visited.push('riverInn');

      // STRICT W23 & Round-1 #04 GATE: ONLY Lea clearing with her delivered original sword triggers shop guard repair!
      if (role === 'lea' && st.lea.deliveredItemId && wId === st.lea.deliveredItemId) {
        st.lea.state = 'atShopRepair';
        st.lea.x = 314;
        st.lea.y = 174;
      }
    });
    sfx.bell();
    this.onToast?.(`第${s.westCart.tripNo}车麦已顺利抵达河湾商驿！（实际护车：${escortName}，+45 金）`);
  }

  /** Simulates live wolf combat, autonomous escort actions, defeat retreat, rope-cut roll & post-clear caravan (W19–W24). */
  stepWestBridgeEvent(dt, s) {
    const L = this.sim.leader;

    // Post-clear: gentle caravan wagon rolling along cleared West Bridge road (W24, W42)
    if (s.westCart.cleared) {
      this.cartEvent.wheelAngle += 2.1 * dt;
      this.passingCaravan.y += this.passingCaravan.dir * 52 * dt;
      if (this.passingCaravan.y < 2050) this.passingCaravan.dir = 1;
      if (this.passingCaravan.y > 2560) this.passingCaravan.dir = -1;
      this.passingCaravan.x = this.passingCaravan.y > 2340
        ? 550 + ((this.passingCaravan.y - 2340) / 220) * 170
        : 550;
      return;
    }

    // After rope cut: wheels turn and cart physically rolls north across West Stone Bridge! (W21, W24)
    if (s.westCart.ropeCut) {
      this.cartEvent.wheelAngle += 4.5 * dt;
      s.westCart.cartY -= 110 * dt;
      if (s.westCart.cartY <= 2030) {
        this.completeWestCartClear(s);
      }
      return;
    }

    if (!this.cartEvent.active) return;

    // W24: Player can leave mid-event freely without camera lock; encounter pauses safely until return!
    if (Math.hypot(L.x - s.westCart.cartX, L.y - s.westCart.cartY) > 290) {
      this.cartEvent.active = false;
      this.cartEvent.wolves = [];
      if (s.lea.state === 'atBridge') {
        s.lea.x = 502;
        s.lea.y = 2320;
      }
      this.onToast?.('已暂离西桥战场，粮车仍在桥南等待返场');
      return;
    }

    const liveWolves = this.cartEvent.wolves.filter((w) => w.hp > 0);
    this.cartEvent.smithAtkCd = Math.max(0, this.cartEvent.smithAtkCd - dt);
    this.cartEvent.escortAtkCd = Math.max(0, this.cartEvent.escortAtkCd - dt);

    // Move live wolves & handle enemy bites + defeat retreat (W21, W24)
    for (const w of liveWolves) {
      const dx = L.x - w.x;
      const dy = L.y - w.y;
      const d = Math.hypot(dx, dy);
      if (d > 26) {
        w.x += (dx / d) * 64 * dt;
        w.y += (dy / d) * 64 * dt;
        w.facing = dx >= 0 ? 1 : -1;
      }
      w.atkCd -= dt;
      if (d <= 44 && w.atkCd <= 0) {
        w.atkCd = 1.1;
        const dmg = Math.max(12, Math.round(L.maxHp * 0.08));
        L.hp = Math.max(0, L.hp - dmg);
        this.sim.floats.push({ x: L.x, y: L.y - 44, text: `-${dmg}`, color: '#ff7060', life: 0.7, big: false });
        if (L.hp <= 0) {
          // W24: Defeat retreat back to Dawn Capital Square safely; cart remains at bridge for return!
          L.hp = L.maxHp;
          this.cartEvent.active = false;
          this.cartEvent.wolves = [];
          this.cartEvent.retreatCount += 1;
          this.sim.syncSquad(1100, 3350, false);
          this.syncEquippedStats();
          s.smith.hp = Math.round(this.sim.leader.hp);
          s.location.x = 1100;
          s.location.y = 3350;
          s.location.overworldPos = { x: 1100, y: 3350 };
          saveWorldState();
          this.onToast?.('不敌狼群，暂退回晨曦王都休整！西桥粮车仍在原地等候');
          return;
        }
      }
    }

    // Player proximity auto-combat with equipped sword feedback (W21, W41)
    if (liveWolves.length > 0 && this.cartEvent.smithAtkCd <= 0) {
      const nearest = liveWolves.reduce((a, b) => (Math.hypot(a.x - L.x, a.y - L.y) < Math.hypot(b.x - L.x, b.y - L.y) ? a : b));
      if (Math.hypot(nearest.x - L.x, nearest.y - L.y) <= 84) {
        const eq = s.items[s.smith.equippedWeaponId];
        const dmg = eq && eq.weight >= 15 ? 26 : 19;
        nearest.hp = Math.max(0, nearest.hp - dmg);
        this.cartEvent.smithAtkCd = eq && eq.handle === 'leather' ? 0.48 : 0.6;
        L.swingT = 0.25;
        this.spawnSlashSparks(nearest.x, nearest.y - 10, eq && eq.weight >= 15 ? 16 : 10);
        this.sim.floats.push({ x: nearest.x, y: nearest.y - 34, text: `-${dmg}`, color: eq && eq.weight >= 15 ? '#ffd468' : '#fff2c2', life: 0.7, big: eq && eq.weight >= 15 });
        sfx.hammer(0.55);
      }
    }

    // Autonomous escort (Lea or Bran) moves independently toward wolves, then toward axle rope! (W21)
    const role = this.cartEvent.escortCandidate;
    if (role === 'lea' || role === 'bran') {
      const actor = role === 'lea' ? s.lea : s.bran;
      if (liveWolves.length > 0) {
        const target = liveWolves[0];
        const dx = target.x - actor.x;
        const dy = target.y - actor.y;
        const d = Math.hypot(dx, dy);
        if (d > 38) {
          actor.x += (dx / d) * 105 * dt;
          actor.y += (dy / d) * 105 * dt;
        } else if (this.cartEvent.escortAtkCd <= 0) {
          const escortDmg = role === 'bran' ? 18 : 16;
          target.hp = Math.max(0, target.hp - escortDmg);
          this.cartEvent.escortAtkCd = 0.72;
          this.spawnSlashSparks(target.x, target.y - 10, 10);
          this.sim.floats.push({ x: target.x, y: target.y - 32, text: `${role === 'bran' ? '布兰' : '莉雅'} -${escortDmg}`, color: '#9cf5d6', life: 0.7, big: false });
        }
      } else {
        // Wolves driven off -> autonomous escort moves to axle rope and slashes it on blade contact!
        this.cartEvent.wolvesCleared = true;
        const ax = s.westCart.cartX - 28;
        const ay = s.westCart.cartY + 6;
        const dx = ax - actor.x;
        const dy = ay - actor.y;
        const d = Math.hypot(dx, dy);
        if (d > 18) {
          actor.x += (dx / d) * 115 * dt;
          actor.y += (dy / d) * 115 * dt;
        } else {
          this.cutCartRope(role);
          this.onToast?.(`${role === 'lea' ? '莉雅' : '布兰'}一剑斩断车轴粗绳！车轮转动，第 1 车麦正驶过西桥！`);
        }
      }
    } else if (liveWolves.length === 0) {
      this.cartEvent.wolvesCleared = true;
      this.cartEvent.wolves = [];
      // If smith fought solo, allow walking right up to the snagged axle to slash rope automatically or via cart prompt!
      if (Math.hypot(L.x - (s.westCart.cartX - 24), L.y - (s.westCart.cartY + 6)) < 58) {
        this.cutCartRope('smith');
        this.onToast?.('你挥剑斩断车轴粗绳！车轮转动，第 1 车麦开始越过西桥！');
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
      // R06: Also detect persistent ground drops inside interiors (e.g. Mine Cave overflow steel/mithril!)
      for (const drop of s.bag.groundDrops || []) {
        if (drop.area !== area) continue;
        const d = Math.hypot(s.location.x - drop.x, s.location.y - drop.y);
        if (d <= 62 && (d - 16) < bestScore) {
          best = {
            id: `drop-${drop.uid}`,
            x: drop.x,
            y: drop.y,
            label: `拾取 ${drop.item.name} ×${drop.item.count}`,
            action: 'pickup-ground',
            dropUid: drop.uid,
          };
          bestScore = d - 16;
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
      label: key === 'westCart' && s.westCart.cleared ? `查看第${s.westCart.tripNo}车商路记录` : anc.label,
      x: key === 'westCart' ? s.westCart.cartX : anc.x,
      y: key === 'westCart' ? s.westCart.cartY : anc.y,
    }));
    if (s.westCart.cleared) {
      candidates.push({
        id: 'westCartSouthRuts',
        x: 550,
        y: 2315,
        radius: 76,
        label: `西桥车辙 · 查看第${s.westCart.tripNo}车商路记录`,
        action: 'interact-cart',
      });
    }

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
      const priorityBonus = (c.id === 'westCart' && d < 66) ? -22 : 0;
      const score = d + facingBonus + priorityBonus;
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
