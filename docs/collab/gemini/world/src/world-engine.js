// Live World Engine wrapping the REAL `WorldSim` + `Forge` + `newSave` from `src/sim/`.
// Keeps 100% of original 2200x3800 map geometry, walls, bridges, mountain ridge, combat & drops intact,
// while layering walkable interiors (Shop / Guild / Mine Cave), live West Bridge Cart, NPCs, and strict state sync.

import { Forge, newSave } from '../../../../../src/sim/state.ts';
import { WorldSim } from '../../../../../src/sim/world.ts';
import { WORLD, OUTPOSTS } from '../../../../../src/sim/data.ts';
import { getWorldState, mutateWorld, recordCash, saveWorldState, hasExternalStorageMutation } from './state.js';
import { addMaterialToBagMut, MATERIAL_NAMES } from './inventory.js';
import { computeWielderCombatProfile, computeLiveStrikeDamage } from './forge-combat.js';
import { HANDLE_LABELS } from '../../data/preview.js';
import { sfx } from '../../audio/sfx.js';
import { INTERIORS, clampInteriorPos, isInteriorSightBlocked } from './interiors.js';
import { defaultSceneManager } from './scene-registry.js';
import { CityPatrolManager } from './city-patrol.js';
import { verifyOrderDelivery } from './city-life-facts.js';

/** R16: Same overworld solid-terrain clamping as `WorldSim` so followers (Bran/Lea) NEVER clip walls, rivers, or mountain ridges! */
function clampOverworldActorPos(oldX, oldY, nx, ny) {
  let x = Math.max(70, Math.min(WORLD.width - 70, nx));
  let y = Math.max(110, Math.min(WORLD.height - 90, ny));
  // 1) Dawn Capital North Wall (y: 3032..3068), North Gate opening x: 950..1250
  const inGate = x >= 950 && x <= 1250;
  if (!inGate && ((oldY >= 3068 && y < 3068) || (oldY <= 3032 && y > 3032) || (y > 3032 && y < 3068))) {
    y = oldY >= 3050 ? Math.max(3068, y) : Math.min(3032, y);
  }
  // 2) Silvermoon Stream (y: 2180..2255), West Stone Bridge x: 430..670, East Mine Bridge x: 1510..1760
  const onBridge = (x >= 430 && x <= 670) || (x >= 1510 && x <= 1760);
  if (!onBridge && ((oldY >= 2255 && y < 2255) || (oldY <= 2180 && y > 2180) || (y > 2180 && y < 2255))) {
    y = oldY >= 2218 ? Math.max(2255, y) : Math.min(2180, y);
  }
  // 3) Central Mountain Ridge (x: 1055..1145, y: 1330..2180)
  if (y > 1330 && y < 2180 && x > 1055 && x < 1145) {
    x = oldX <= 1100 ? 1055 : 1145;
  }
  // 4) C07: Dawn Capital registered segment obstacles (pillars, canal railing, courtyard/alley walls)
  return defaultSceneManager.clampAgainstSegmentObstacles(oldX, oldY, x, y, 11);
}

/** R16: Compute guided next waypoint toward target (tx, ty) through gates/bridges without clipping walls or rivers! */
function moveFollowerStep(actor, tx, ty, maxStep) {
  let goalX = tx;
  let goalY = ty;
  // Guide through North Gate if wall separates actor & target
  if ((actor.y >= 3068 && ty <= 3032) || (actor.y <= 3032 && ty >= 3068)) {
    if (actor.x < 970 || actor.x > 1230) {
      goalX = 1100;
      goalY = actor.y >= 3050 ? 3090 : 3010;
    }
  }
  // Guide through nearest bridge (West 550 or East 1635) if Silvermoon Stream separates actor & target
  if ((actor.y >= 2255 && ty <= 2180) || (actor.y <= 2180 && ty >= 2255)) {
    const onW = actor.x >= 450 && actor.x <= 650;
    const onE = actor.x >= 1530 && actor.x <= 1740;
    if (!onW && !onE) {
      goalX = Math.abs(actor.x - 550) <= Math.abs(actor.x - 1635) ? 550 : 1635;
      goalY = actor.y >= 2218 ? 2275 : 2160;
    }
  }
  const dx = goalX - actor.x;
  const dy = goalY - actor.y;
  const d = Math.hypot(dx, dy);
  if (d <= 0.5) return;
  const step = Math.min(d, maxStep);
  const [nx, ny] = clampOverworldActorPos(actor.x, actor.y, actor.x + (dx / d) * step, actor.y + (dy / d) * step);
  actor.x = nx;
  actor.y = ny;
}

function getSmithArmorDef(s) {
  return (s.social?.armorItems || []).reduce((acc, a) => acc + Math.max(0, Number(a?.def) || 0), 0);
}

// Exterior doorway & world landmark anchors (matched directly to src/ui/anime.ts & world-routes.json!)
export const OVERWORLD_ANCHORS = {
  shopDoor: { x: 895, y: 3430, radius: 64, label: '进入自家铁匠铺', action: 'enter-shop' },
  guildDoor: { x: 1310, y: 3430, radius: 64, label: '进入冒险者公会', action: 'enter-guild' },
  // C09–C11 Dawn Capital street landmarks (strictly inside Dawn Capital y >= 3068, clear of guildDoor & legacy routes!)
  royalGuildSteps: { x: 1235, y: 3355, radius: 52, label: '金狮皇家公会门前 · 询问承接资格', action: 'interact-royal-steps' },
  canalArcade: { x: 960, y: 3560, radius: 58, label: '王都水岸拱廊 · 沿河眺望', action: 'interact-canal-arcade' },
  lanternAlleyGate: { x: 1445, y: 3355, radius: 50, label: '街灯小巷口 · 往面包房后屋', action: 'interact-lantern-alley' },
  bakeryBackroom: { x: 1560, y: 3475, radius: 64, label: '面包房后屋 · 小灯联络点（梅芙）', action: 'interact-maeve-bakery' },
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
  [515, 2325],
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
    this.lastCombatProfile = null;
    this.syncedWeaponId = null;

    // R13/W02/S2: Wrap `sim.syncSquad` permanently so NO internal WorldSim reset (enter overworld, wild defeat, etc.)
    // can ever overwrite the player's smith identity, sword stats, durability, attack speed, crit, or armor defense back to defaults!
    const origSyncSquad = this.sim.syncSquad.bind(this.sim);
    this.sim.syncSquad = (...args) => {
      this.syncWeaponDurabilityFromSim(getWorldState(), { persist: false });
      const res = origSyncSquad(...args);
      this.syncEquippedStats();
      return res;
    };

    // Optional enemy-free flag strictly for automated route calibration tests if passed via URL ?noEnemies=1
    if (opts.noEnemies) {
      this.sim.ents = [];
    } else {
      // R20: Keep ALL 31 live enemies active, but shift `sp_m_boss` (wolf_rider) from (520,2380) to NW Meadow clearing (340,2560)
      // so the Tier-1 boss does NOT spawn-camp players interacting with the West Bridge grain cart at (550,2315)!
      const bossEnt = this.sim.ents.find((e) => e.spawnId === 'sp_m_boss');
      if (bossEnt) {
        bossEnt.x = 340;
        bossEnt.y = 2560;
        bossEnt.homeX = 340;
        bossEnt.homeY = 2560;
      }
    }

    // Restore persisted real leader HP so reloading after cave rockfall or combat preserves damage! (R05, R10)
    if (typeof s.smith.hp === 'number' && s.smith.hp > 0 && this.sim.leader) {
      this.sim.leader.hp = Math.min(this.sim.leader.maxHp, s.smith.hp);
    }

    this.time = 0;
    this.saveAccum = 0;
    this.motionDirty = false;
    this.cityPatrol = new CityPatrolManager({ eileen: s.cityLife?.patrolPhaseSec || 0 });
    this.doorCooldown = 0; // Prevents immediate bounce-back after crossing a door (W03)
    this.doorGestureSeq = -1; // C04/C09: Distinguish held doorway-exit finger from a brand-new input gesture!
    this.lastGestureSeq = 0;
    this.smithDrawn = false; // W12: Draw / Sheathe stance toggle
    this.onToast = opts.onToast || null;
    this.combatFx = { slashT: 0, slashX: 0, slashY: 0, sparks: [] };
    this.cartEvent = {
      active: false,
      escortCandidate: null, // 'lea' | 'bran' | 'smith'
      wolves: [], // Live bridge encounter wolves [{ id, x, y, hp, maxHp, armor, atkCd, facing }]
      wolvesCleared: false,
      wheelAngle: 0,
      smithAtkCd: 0,
      escortAtkCd: 0,
      retreatCount: s.westCart?.retreatCount || 0,
      combatLog: [], // R13/R14: Traceable live strike records driven by `computeWielderCombatProfile`
    };
    this.passingCaravan = { x: 550, y: 2480, dir: -1 };
    this.nearby = null; // Currently focused proximity interactable
    this.syncEquippedStats();
    // C03: Restore persisted spawn cooldowns & unclaimed wild drops BEFORE first simulation step!
    this.restoreWorldRuntime(s, { restoreDrops: true });
    // C04: Capture exact pre-step durability right after load/sync, prior to any frame-0 combat swing!
    this.bootWeaponSnapshot = this.captureWeaponDurabilitySnapshot(s);
  }

  captureWeaponDurabilitySnapshot(s = getWorldState()) {
    const L = this.sim?.leader;
    const eqId = s?.smith?.equippedWeaponId || null;
    const eq = eqId ? s.items?.[eqId] : null;
    return {
      itemId: eqId,
      itemDurability: typeof eq?.currentDurability === 'number' ? eq.currentDurability : null,
      wdur: L && Number.isFinite(L.wdur) ? Number(L.wdur.toFixed(2)) : null,
      wmax: L && Number.isFinite(L.wmax) ? Number(L.wmax.toFixed(2)) : null,
    };
  }

  /**
   * C03: Restores active enemy respawn cooldowns (by stable spawnId against wall-clock respawnAtMs)
   * and still-unclaimed wild ground drops (by unique dropId) so reloading or re-entering areas
   * NEVER resets cooldown to full or 0 and NEVER duplicates claimed loot!
   */
  restoreWorldRuntime(s = getWorldState(), { restoreDrops = false } = {}) {
    if (!s?.worldRuntime) return;
    const spawns = s.worldRuntime.spawns || {};
    const now = Date.now();
    let expiredAny = false;
    for (const e of this.sim.ents) {
      const rec = spawns[e.spawnId];
      if (!rec || typeof rec.respawnAtMs !== 'number') continue;
      const remSec = (rec.respawnAtMs - now) / 1000;
      if (remSec > 0.05) {
        e.dead = true;
        e.hp = 0;
        e.respawnT = Math.min(e.def.respawn, remSec);
      } else {
        delete spawns[e.spawnId];
        expiredAny = true;
      }
    }
    if (restoreDrops && Array.isArray(s.worldRuntime.pendingDrops)) {
      const claimed = new Set(s.worldRuntime.claimedDropIds || []);
      for (const pd of s.worldRuntime.pendingDrops) {
        if (!pd?.dropId || claimed.has(pd.dropId)) continue;
        if (this.sim.drops.some((d) => d.__dropId === pd.dropId)) continue;
        this.sim.drops.push({
          uid: this.sim.uid++,
          __dropId: pd.dropId,
          x: pd.x,
          y: pd.y,
          vx: 0,
          vy: 0,
          age: Math.max(0.25, Number(pd.age) || 0.25),
          gold: Number(pd.gold) || 0,
          item: pd.item ? JSON.parse(JSON.stringify(pd.item)) : null,
        });
      }
    }
    if (expiredAny) {
      saveWorldState();
    }
  }

  /**
   * C03: Synchronizes live enemy death/respawn transitions and unclaimed wild drops into `state.worldRuntime`
   * strictly on state transitions (ZERO per-frame writes while idle or counting down!).
   */
  syncWorldRuntimeFromSim(s = getWorldState(), { persist = true } = {}) {
    if (!s?.worldRuntime) return false;
    const wr = s.worldRuntime;
    if (!wr.spawns) wr.spawns = {};
    if (!Array.isArray(wr.pendingDrops)) wr.pendingDrops = [];
    if (!Array.isArray(wr.claimedDropIds)) wr.claimedDropIds = [];
    const now = Date.now();
    let dirty = false;

    // 1) Track spawn alive <-> dead transitions ONLY (no per-frame countdown writes!)
    for (const e of this.sim.ents) {
      if (e.dead) {
        if (!wr.spawns[e.spawnId]) {
          const remMs = Math.max(250, Math.round(Math.max(0.25, e.respawnT || e.def.respawn) * 1000));
          wr.spawns[e.spawnId] = { respawnAtMs: now + remMs };
          dirty = true;
        }
      } else if (wr.spawns[e.spawnId]) {
        delete wr.spawns[e.spawnId];
        dirty = true;
      }
    }

    // 2) Assign unique dropIds to newly spawned wild drops and track pickup removal
    const liveIds = new Set();
    for (const d of this.sim.drops) {
      if (!d.__dropId) {
        d.__dropId = `wd-${wr.dropSeq++}`;
        wr.pendingDrops.push({
          dropId: d.__dropId,
          x: Number(d.x.toFixed(1)),
          y: Number(d.y.toFixed(1)),
          age: Number(d.age.toFixed(2)),
          gold: Number(d.gold) || 0,
          item: d.item ? JSON.parse(JSON.stringify(d.item)) : null,
        });
        dirty = true;
      }
      liveIds.add(d.__dropId);
    }

    // Any previously pending drop no longer in `this.sim.drops` was picked up or expired -> mark claimed & remove!
    if (wr.pendingDrops.length > 0) {
      const nextPending = [];
      for (const pd of wr.pendingDrops) {
        if (liveIds.has(pd.dropId)) {
          nextPending.push(pd);
        } else {
          if (!wr.claimedDropIds.includes(pd.dropId)) {
            wr.claimedDropIds.push(pd.dropId);
            if (wr.claimedDropIds.length > 64) wr.claimedDropIds.shift();
          }
          dirty = true;
        }
      }
      if (nextPending.length !== wr.pendingDrops.length) {
        wr.pendingDrops = nextPending;
      }
    }

    if (dirty && persist) saveWorldState();
    return dirty;
  }

  /** C01/C04: Flush only genuine pending motion state on pagehide/unload (never writes during idle, temp sessions, or over external storage writes!). */
  flushPendingSave() {
    if (!this.motionDirty || hasExternalStorageMutation()) return false;
    this.motionDirty = false;
    this.saveAccum = 0;
    return saveWorldState();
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

  /**
   * R13 / W41: Unified combat sync mapping the player's equipped sword & armor in `gemini_world_v1`
   * onto `WorldSim.leader` via the SINGLE `computeWielderCombatProfile` pipeline!
   */
  syncEquippedStats() {
    const s = getWorldState();
    const rawEq = s.items[s.smith.equippedWeaponId];
    const eq = rawEq && rawEq.owner === 'equipped:smith' && rawEq.formed !== false ? rawEq : null;
    const armorDef = getSmithArmorDef(s);
    const L = this.sim.leader;
    if (!L) return;

    if (eq) {
      const prof = computeWielderCombatProfile('smith', eq, { armorDef });
      this.lastCombatProfile = prof;
      this.syncedWeaponId = eq.itemId;
      L.atk = prof.overworldAtk;
      L.interval = prof.effectiveInterval;
      L.crit = prof.totalCritRate;
      L.critDmg = prof.totalCritMult;
      L.defense = prof.armorDefense;
      L.wmax = prof.maxDurability;
      const hasDur = typeof eq.currentDurability === 'number' && Number.isFinite(eq.currentDurability);
      const rawDur = hasDur ? eq.currentDurability : prof.maxDurability;
      L.wdur = Math.min(prof.maxDurability, Math.max(0, rawDur));
    } else {
      const unarmedProf = computeWielderCombatProfile(
        'smith',
        { itemId: null, label: '空手', weight: 6, sharpness: 10, toughness: 10, handle: 'wood', technique: { craftCritRate: 0.02, craftCritMult: 1.5, durability: 40 } },
        { armorDef }
      );
      this.lastCombatProfile = unarmedProf;
      this.syncedWeaponId = null;
      L.atk = unarmedProf.overworldAtk;
      L.interval = unarmedProf.effectiveInterval;
      L.crit = unarmedProf.totalCritRate;
      L.critDmg = unarmedProf.totalCritMult;
      L.defense = unarmedProf.armorDefense;
      L.wmax = Infinity;
      L.wdur = Infinity;
    }
    L.name = s.smith.name;
  }

  /**
   * S2: Writes real overworld `WorldSim.leader.wdur` wear (and Dawn Capital repair) directly back onto
   * the currently equipped weapon item (`state.items[equippedWeaponId]`) by exact itemId.
   * Only persists when durability actually changes so idle frames keep 0 writes (patch 77b1393).
   */
  syncWeaponDurabilityFromSim(s, { persist = true } = {}) {
    const L = this.sim?.leader;
    if (!L || !s?.smith) return false;
    const eqId = s.smith.equippedWeaponId;
    if (!eqId) {
      if (this.syncedWeaponId !== null) this.syncEquippedStats();
      return false;
    }
    if (this.syncedWeaponId !== eqId) {
      // Weapon changed externally — sync leader from new weapon instead of writing old wear onto it.
      this.syncEquippedStats();
      return false;
    }
    const eq = s.items?.[eqId];
    if (!eq || eq.owner !== 'equipped:smith' || eq.formed === false) {
      this.syncEquippedStats();
      return false;
    }
    if (!Number.isFinite(L.wdur) || !Number.isFinite(L.wmax) || L.wmax <= 0) return false;

    const nextDur = Math.max(0, Math.min(L.wmax, Number(L.wdur.toFixed(2))));
    const hasPrev = typeof eq.currentDurability === 'number' && Number.isFinite(eq.currentDurability);
    const prevDur = hasPrev ? Math.max(0, Math.min(L.wmax, Number(eq.currentDurability.toFixed(2)))) : L.wmax;
    if (nextDur === prevDur) return false;

    eq.maxDurability = L.wmax;
    eq.currentDurability = nextDur;
    if (persist) saveWorldState();
    return true;
  }

  /** Transition cleanly between areas without losing overworld coords or bouncing back (W03, W05, W09, W28). */
  enterArea(targetArea, spawnX, spawnY, gestureSeq = this.lastGestureSeq) {
    this.sim.moveX = 0;
    this.sim.moveY = 0;
    this.saveAccum = 0;
    this.motionDirty = false;
    this.doorCooldown = 0.55;
    this.doorGestureSeq = gestureSeq;

    mutateWorld((s) => {
      if (s.location.area === 'overworld') {
        this.syncWeaponDurabilityFromSim(s, { persist: false });
        this.syncWorldRuntimeFromSim(s, { persist: false });
        s.location.overworldPos = { x: Math.round(this.sim.leader.x), y: Math.round(this.sim.leader.y) };
      }
      const previousArea = s.location.area;
      s.location.area = targetArea;
      if (targetArea === 'overworld') {
        const tx = spawnX ?? s.location.overworldPos.x ?? 895;
        const ty = spawnY ?? s.location.overworldPos.y ?? 3430;
        this.sim.syncSquad(tx, ty, false);
        this.syncEquippedStats(); // R13/W02: Immediately re-apply smith identity & equipped weapon after syncSquad!
        this.restoreWorldRuntime(s, { restoreDrops: false }); // C03: Preserve continuous spawn cooldowns across interiors!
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
      this.onSceneEntered?.(s, previousArea);
    });
  }

  step(dt, joyVec, gestureSeq = this.lastGestureSeq) {
    this.time += dt;
    this.lastGestureSeq = gestureSeq;
    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    const s = getWorldState();
    const area = s.location.area;

    if (area === 'overworld') {
      this.stepOverworld(dt, joyVec, s, gestureSeq);
    } else {
      this.stepInterior(dt, joyVec, s, area, gestureSeq);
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

    // L05/L08: Advance Dawn Capital city patrol smoothly by simulation dt (mirror phase in memory ONLY — zero idle writes!)
    this.cityPatrol.step(dt, s.location.area === 'capital' ? this.canPatrolMove : undefined);
    if (s.cityLife) {
      s.cityLife.patrolPhaseSec = Number(this.cityPatrol.getPhase('eileen').toFixed(2));
    }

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

    // Periodic lightweight autosave (~every 0.6s ONLY while moving or live world actor/event is active,
    // plus one trailing-edge flush immediately when player releases joystick so motionDirty never lingers while idle stays 0 writes — R21/77b1393!)
    const joyMoving = Math.hypot(joyVec.x, joyVec.y) > 0.04;
    if (joyMoving) this.motionDirty = true;
    const activeMotion = joyMoving
      || this.cartEvent.active
      || (s.westCart.ropeCut && !s.westCart.cleared)
      || s.bran.state === 'walking'
      || s.lea.state === 'walkingToBridge';
    if (!joyMoving && this.motionDirty) {
      this.saveAccum = 0;
      this.motionDirty = false;
      if (!hasExternalStorageMutation()) saveWorldState();
    } else if (activeMotion) {
      this.saveAccum += dt;
      if (this.saveAccum >= 0.6) {
        this.saveAccum = 0;
        this.motionDirty = false;
        if (!hasExternalStorageMutation()) saveWorldState();
      }
    }
  }

  stepInterior(dt, joyVec, s, area, gestureSeq = this.lastGestureSeq) {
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
        this.enterArea(ep.targetArea, ep.targetX, ep.targetY, gestureSeq);
      }
    }
  }

  /**
   * R05: Drains real `WorldSim` wild loot (gold, materials, wild gear/swords) & defeat retreats
   * directly into `gemini_world_v1` single source of truth (ledger + bag/groundDrops + items registry)!
   * Returns true if any cash/bag/defeat mutation already persisted state.
   */
  syncWildSimOutputs(s) {
    const L = this.sim.leader;
    let persisted = false;
    // 1) Sync wild combat gold pickups into unified cash ledger!
    if (this.forge.s.gold > this.lastSimGold) {
      const delta = Math.round(this.forge.s.gold - this.lastSimGold);
      this.lastSimGold = this.forge.s.gold;
      if (delta > 0) {
        recordCash(delta, 'wild_loot', '荒野讨伐拾取金币', null);
        persisted = true;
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
        persisted = true;
      }
    }

    // 3) Handle `WorldSim` wild defeat cleanly — preserve safeSlot & equipped sword, re-sync hero stats!
    if (Array.isArray(this.sim.events) && this.sim.events.length > 0) {
      const evs = this.sim.events.splice(0, this.sim.events.length);
      for (const ev of evs) {
        if (ev.t === 'hit') {
          if (ev.ore) sfx.mine('surface');
          else sfx.hit(ev.crit, s.items[s.smith.equippedWeaponId]?.weight, ev.surface);
        }
        if (ev.t === 'hurt') sfx.hurt();
        if (ev.t === 'pickup') sfx.pickup(ev.gear);
        if (ev.t === 'bagFull') sfx.warn();
        if (ev.t === 'defeat') {
          this.syncEquippedStats();
          mutateWorld((st) => {
            st.location.x = Math.round(this.sim.leader.x);
            st.location.y = Math.round(this.sim.leader.y);
            st.location.overworldPos = { x: st.location.x, y: st.location.y };
            st.smith.hp = Math.round(this.sim.leader.hp);
          });
          persisted = true;
          this.onToast?.('荒野力竭撤回据点！佩剑与安全格物品完好无损');
        }
      }
    }

    // 4) Persist live leader HP so reload preserves real damage!
    if (L) {
      s.smith.hp = Math.round(L.hp);
    }
    return persisted;
  }

  stepOverworld(dt, joyVec, s, gestureSeq = this.lastGestureSeq) {
    // Drive the REAL WorldSim with the joystick vector.
    // C04/C09: Suppress ONLY the old held doorway-exit gesture during the 0.22s settle window;
    // a brand-new finger/key gesture (`gestureSeq !== this.doorGestureSeq`) moves immediately on frame 0!
    const heldDoorGesture = this.doorCooldown > 0.33 && gestureSeq === this.doorGestureSeq;
    this.sim.moveX = heldDoorGesture ? 0 : joyVec.x;
    this.sim.moveY = heldDoorGesture ? 0 : joyVec.y;
    // Keep roaming wild mobs just outside the West Bridge cart story encounter while the bridge wolf fight is active
    if (this.cartEvent.active) {
      for (const e of this.sim.ents) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - s.westCart.cartX, e.y - s.westCart.cartY);
        if (d < 180) {
          e.x = e.homeX;
          e.y = e.homeY;
        }
      }
    }
    const prevLx = this.sim.leader.x;
    const prevLy = this.sim.leader.y;
    this.sim.step(dt);
    // C07: Enforce registered Dawn Capital street obstacles (pillars, canal railing, courtyard/alley walls)
    if (this.sim.leader) {
      const [clx, cly] = defaultSceneManager.clampAgainstSegmentObstacles(prevLx, prevLy, this.sim.leader.x, this.sim.leader.y, 11);
      this.sim.leader.x = clx;
      this.sim.leader.y = cly;
    }
    this.syncWeaponDurabilityFromSim(s);
    const runtimeDirty = this.syncWorldRuntimeFromSim(s, { persist: false });
    const lootPersisted = this.syncWildSimOutputs(s);
    if (runtimeDirty && !lootPersisted) {
      saveWorldState();
    }

    const L = this.sim.leader;
    s.location.x = Math.round(L.x);
    s.location.y = Math.round(L.y);
    s.location.facing = L.facing;
    s.location.overworldPos = { x: s.location.x, y: s.location.y };

    // Mark visited regions & landmarks automatically as player physically walks there (W05, W30, C09, C12)
    const visited = s.map.visited;
    const mark = (id) => { if (!visited.includes(id)) visited.push(id); };
    if (Math.hypot(L.x - 1235, L.y - 3355) < 80) mark('royalGuild');
    if (Math.hypot(L.x - 960, L.y - 3560) < 105) mark('canalArcade');
    if (Math.hypot(L.x - 1560, L.y - 3475) < 105) mark('lanternAlley');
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

    // Update Bran following position when accompanying player — strictly obstacle-clamped, never clips walls/rivers! (W12, R16)
    if (s.bran.following && !(this.cartEvent.active && this.cartEvent.escortCandidate === 'bran')) {
      const tx = L.x - L.facing * 40;
      const ty = L.y + 28;
      const d = Math.hypot(tx - s.bran.x, ty - s.bran.y);
      if (d > 10) {
        moveFollowerStep(s.bran, tx, ty, Math.min(d, 225 * dt));
      }
    }
  }

  /** Determines which escorts are physically standing at West Bridge right now (W20, W22, R16 — no 280px teleport!). */
  getPresentEscorts(s = getWorldState()) {
    const cartX = s.westCart.cartX;
    const cartY = s.westCart.cartY;
    const leaNearBridge = Math.hypot(s.lea.x - cartX, s.lea.y - cartY) <= 105 && s.lea.y >= 2240;
    const leaPresent = Boolean(
      s.lea.deliveredItemId &&
      (s.lea.state === 'atBridge' || (s.lea.state === 'walkingToBridge' && leaNearBridge))
    );
    const branNearBridge = Math.hypot(s.bran.x - cartX, s.bran.y - cartY) <= 135 && s.bran.y >= 2240;
    const branPresent = Boolean(
      s.bran.state === 'atBridge' ||
      (s.bran.following && branNearBridge) ||
      (s.bran.state === 'atSquare' && branNearBridge)
    );
    return { leaPresent, branPresent };
  }

  /** Starts live overworld wolf battle at West Bridge without locking camera, joystick, or teleporting NPCs (W21, R13, R16). */
  startWestBridgeEncounter(preferredRole = 'smith') {
    const s = getWorldState();
    if (s.westCart.cleared || s.westCart.ropeCut) return;
    const { leaPresent, branPresent } = this.getPresentEscorts(s);
    let chosen = preferredRole;
    if (chosen === 'lea' && !leaPresent) chosen = branPresent ? 'bran' : 'smith';
    if (chosen === 'bran' && !branPresent) chosen = leaPresent ? 'lea' : 'smith';

    // R16: NEVER teleport Lea across the map — only switch state in place if already physically at the bridge!
    if (chosen === 'lea' && s.lea.state === 'walkingToBridge') {
      s.lea.state = 'atBridge';
      s.lea.followingPlayer = false;
    }

    this.smithDrawn = true;
    this.cartEvent.active = true;
    this.cartEvent.escortCandidate = chosen;
    this.cartEvent.wolvesCleared = false;
    this.cartEvent.smithAtkCd = 0.12;
    this.cartEvent.escortAtkCd = 0.25;
    this.cartEvent.combatLog = [];
    this.cartEvent.wolves = [
      { id: 'bridge-wolf-1', x: s.westCart.cartX - 68, y: s.westCart.cartY - 56, hp: 95, maxHp: 95, armor: 4, atkCd: 0.9, facing: 1 },
      { id: 'bridge-wolf-2', x: s.westCart.cartX + 68, y: s.westCart.cartY - 52, hp: 95, maxHp: 95, armor: 4, atkCd: 1.15, facing: -1 },
    ];
    mutateWorld((st) => {
      st.westCart.phase = 'fighting';
    });
  }

  /** Performs blade-contact rope cut -> snaps rope -> triggers wheel spin & bridge crossing (W21, W22, R16). */
  cutCartRope(escortRole, { requireProximity = true } = {}) {
    const s = getWorldState();
    if (s.westCart.ropeCut || s.westCart.cleared) return false;
    const role = escortRole || this.cartEvent.escortCandidate || 'smith';
    const ax = s.westCart.cartX - 24;
    const ay = s.westCart.cartY + 6;
    if (requireProximity) {
      const actorPos = role === 'lea'
        ? { x: s.lea.x, y: s.lea.y }
        : role === 'bran'
          ? { x: s.bran.x, y: s.bran.y }
          : { x: this.sim.leader.x, y: this.sim.leader.y };
      if (Math.hypot(actorPos.x - ax, actorPos.y - ay) > 66) {
        return false;
      }
    }
    const weaponId = role === 'lea'
      ? s.lea.deliveredItemId
      : role === 'bran'
        ? (s.bran.assignedWeaponId || 'bran-default')
        : (s.smith.equippedWeaponId || 'smith-default');

    this.spawnSlashSparks(s.westCart.cartX - 28, s.westCart.cartY + 4, 22);
    sfx.cutRope();

    mutateWorld((st) => {
      st.westCart.escortActual = role;
      st.westCart.escortWeaponId = weaponId;
      st.westCart.ropeCut = true;
      st.westCart.phase = 'ropeCut';
    });
    this.cartEvent.active = false;
    this.cartEvent.wolves = [];
    return true;
  }

  /** Finalizes cart reaching north bank / Riverbend Inn once (idempotent bounty + strict Lea repair gate W22–W24, R15–R16). */
  completeWestCartClear(s) {
    const role = s.westCart.escortActual || 'smith';
    const wId = s.westCart.escortWeaponId;
    const item = wId && s.items[wId] ? s.items[wId] : null;
    const escortName = role === 'lea' ? '莉雅' : role === 'bran' ? '布兰' : s.smith.name;
    const weaponLabel = item
      ? (item.customName ? `${item.customName}（${item.label}）` : item.label)
      : (role === 'bran' ? '随身旧重剑（默认）' : '随身短刃');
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
      st.westCart.phase = 'cleared';
      if (rewardEntry) st.westCart.firstRewardLedgerId = rewardEntry.id;
      st.westCart.tradeRecord = {
        tripNo: st.westCart.tripNo,
        escortActual: role,
        escortName,
        escortWeaponId: wId,
        customName: item?.customName || null,
        weaponLabel,
        handle: handleTxt,
        weight: item ? item.weight : (role === 'bran' ? 16 : 12),
        makerMark,
        rewardGold: 45,
        restockValuationBefore: 92,
        restockValuationAfter: 84,
      };
      if (!st.map.visited.includes('westBridge')) st.map.visited.push('westBridge');
      // R16: Clearing West Bridge unlocks the route (heard) — NEVER falsely stamps Riverbend Inn as physically visited!
      if (!st.map.heard.includes('riverInn')) st.map.heard.push('riverInn');

      // R17: Record West Bridge clearing IMMEDIATELY in personal memories & org contributions (NEVER wait for guard repair!)
      const memBridgeId = `mem-bridge-trip-${st.westCart.tripNo}`;
      if (!st.notebook.memories.some((m) => m.id === memBridgeId)) {
        st.notebook.memories.push({
          id: memBridgeId,
          who: escortName,
          text: `持「${weaponLabel}」在西桥驱狼断绳，护送第 ${st.westCart.tripNo} 车麦顺利通车抵达河湾商驿。`,
        });
      }
      const contribBridgeId = `contrib-bridge-trip-${st.westCart.tripNo}`;
      if (!st.notebook.contributions.some((c) => c.id === contribBridgeId)) {
        st.notebook.contributions.push({
          id: contribBridgeId,
          org: role === 'lea' ? '白羽游侠队' : role === 'bran' ? '晨曦驮队' : '晨曦商路护运',
          text: `第 ${st.westCart.tripNo} 车麦西桥通车（实际护车：${escortName} · 用剑：${weaponLabel}）`,
        });
      }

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
      s.westCart.phase = 'leftMidFight';
      s.westCart.leaveCount = (s.westCart.leaveCount || 0) + 1;
      saveWorldState();
      this.onToast?.('已暂离西桥战场，粮车仍在桥南等待返场');
      return;
    }

    const liveWolves = this.cartEvent.wolves.filter((w) => w.hp > 0);
    this.cartEvent.smithAtkCd = Math.max(0, this.cartEvent.smithAtkCd - dt);
    this.cartEvent.escortAtkCd = Math.max(0, this.cartEvent.escortAtkCd - dt);
    const smithArmorDef = getSmithArmorDef(s);

    // Move live wolves & handle enemy bites + defeat retreat (W21, W24, R13)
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
        const dmg = Math.max(6, Math.round(L.maxHp * 0.08) - Math.round(smithArmorDef * 0.4));
        L.hp = Math.max(0, L.hp - dmg);
        this.sim.floats.push({ x: L.x, y: L.y - 44, text: `-${dmg}`, color: '#ff7060', life: 0.7, big: false });
        if (L.hp <= 0) {
          // W24: Defeat retreat back to Dawn Capital Square safely; cart remains at bridge for return!
          L.hp = L.maxHp;
          this.cartEvent.active = false;
          this.cartEvent.wolves = [];
          this.cartEvent.retreatCount += 1;
          s.westCart.retreatCount = this.cartEvent.retreatCount;
          s.westCart.phase = 'retreated';
          this.sim.syncSquad(1100, 3350, false);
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

    // R13/R14: Unified player proximity auto-combat via `computeWielderCombatProfile` + `computeLiveStrikeDamage`!
    if (liveWolves.length > 0 && this.cartEvent.smithAtkCd <= 0) {
      const nearest = liveWolves.reduce((a, b) => (Math.hypot(a.x - L.x, a.y - L.y) < Math.hypot(b.x - L.x, b.y - L.y) ? a : b));
      if (Math.hypot(nearest.x - L.x, nearest.y - L.y) <= 84) {
        const rawEq = s.items[s.smith.equippedWeaponId];
        const eq = rawEq && rawEq.owner === 'equipped:smith' && rawEq.formed !== false ? rawEq : null;
        const prof = computeWielderCombatProfile('smith', eq, { armorDef: smithArmorDef });
        const strike = computeLiveStrikeDamage(prof, nearest.armor ?? 4);
        nearest.hp = Math.max(0, nearest.hp - strike.damage);
        this.cartEvent.smithAtkCd = prof.effectiveInterval;
        if (eq) {
          const hasDur = typeof eq.currentDurability === 'number' && Number.isFinite(eq.currentDurability);
          const curDur = hasDur ? eq.currentDurability : prof.maxDurability;
          eq.maxDurability = prof.maxDurability;
          eq.currentDurability = Math.max(0, Number((curDur - prof.drainPerHit).toFixed(1)));
          eq.combatHits = (eq.combatHits || 0) + 1;
          if (this.syncedWeaponId === eq.itemId) {
            L.wmax = prof.maxDurability;
            L.wdur = eq.currentDurability;
          }
          saveWorldState();
        }
        this.cartEvent.combatLog.push({
          actor: 'smith',
          weaponId: eq?.itemId || null,
          damage: strike.damage,
          isCrit: strike.isCrit,
          interval: prof.effectiveInterval,
          baseHitDamage: prof.baseHitDamage,
          targetArmor: nearest.armor ?? 4,
        });
        L.swingT = 0.25;
        L.strikePoint = { x: nearest.x, y: nearest.y, ore: false };
        this.spawnSlashSparks(nearest.x, nearest.y - 10, strike.isCrit || (eq && eq.weight >= 15) ? 16 : 10);
        this.sim.floats.push({
          x: nearest.x,
          y: nearest.y - 34,
          text: `${strike.isCrit ? '暴击 ' : ''}-${strike.damage}`,
          color: strike.isCrit ? '#ffd468' : '#fff2c2',
          life: 0.7,
          big: strike.isCrit || (eq && eq.weight >= 15),
        });
        sfx.hit(strike.isCrit, eq?.weight, 'wolf');
      }
    }

    // R13/R16: Autonomous escort (Lea or Bran) fights with THEIR OWN REAL weapon via `computeWielderCombatProfile` (NEVER hardcoded by name!)
    const role = this.cartEvent.escortCandidate;
    if (role === 'lea' || role === 'bran') {
      const actor = role === 'lea' ? s.lea : s.bran;
      const escortWeapon = role === 'lea'
        ? (s.lea.deliveredItemId ? s.items[s.lea.deliveredItemId] : null)
        : (s.bran.assignedWeaponId && s.items[s.bran.assignedWeaponId]
          ? s.items[s.bran.assignedWeaponId]
          : { itemId: 'bran-default', label: '随身旧重剑', weight: 16, sharpness: 24, toughness: 24, handle: 'wood', technique: { craftCritRate: 0.04, craftCritMult: 1.5, durability: 75 } });
      if (liveWolves.length > 0) {
        const target = liveWolves[0];
        const dx = target.x - actor.x;
        const dy = target.y - actor.y;
        const d = Math.hypot(dx, dy);
        if (d > 38) {
          moveFollowerStep(actor, target.x, target.y, Math.min(d, 105 * dt));
        } else if (this.cartEvent.escortAtkCd <= 0) {
          const escortProf = computeWielderCombatProfile(role, escortWeapon, { armorDef: role === 'bran' ? 4 : 2 });
          const strike = computeLiveStrikeDamage(escortProf, target.armor ?? 4);
          target.hp = Math.max(0, target.hp - strike.damage);
          this.cartEvent.escortAtkCd = escortProf.effectiveInterval;
          // R16: ONLY apply wear to the ACTUAL escort's real item (NEVER Lea's sword when Bran escorts!)
          if (escortWeapon?.itemId && s.items[escortWeapon.itemId]) {
            const realItem = s.items[escortWeapon.itemId];
            const hasDur = typeof realItem.currentDurability === 'number' && Number.isFinite(realItem.currentDurability);
            const curDur = hasDur ? realItem.currentDurability : escortProf.maxDurability;
            realItem.maxDurability = escortProf.maxDurability;
            realItem.currentDurability = Math.max(0, Number((curDur - escortProf.drainPerHit).toFixed(1)));
            realItem.combatHits = (realItem.combatHits || 0) + 1;
            saveWorldState();
          }
          this.cartEvent.combatLog.push({
            actor: role,
            weaponId: escortWeapon?.itemId || null,
            damage: strike.damage,
            isCrit: strike.isCrit,
            interval: escortProf.effectiveInterval,
            baseHitDamage: escortProf.baseHitDamage,
            targetArmor: target.armor ?? 4,
          });
          this.spawnSlashSparks(target.x, target.y - 10, strike.isCrit ? 15 : 10);
          this.sim.floats.push({
            x: target.x,
            y: target.y - 32,
            text: `${role === 'bran' ? '布兰' : '莉雅'}${strike.isCrit ? '暴击' : ''} -${strike.damage}`,
            color: '#9cf5d6',
            life: 0.7,
            big: strike.isCrit,
          });
        }
      } else {
        // Wolves driven off -> autonomous escort moves to axle rope and slashes it on blade contact!
        this.cartEvent.wolvesCleared = true;
        s.westCart.phase = 'wolvesCleared';
        const ax = s.westCart.cartX - 28;
        const ay = s.westCart.cartY + 6;
        const d = Math.hypot(ax - actor.x, ay - actor.y);
        if (d > 20) {
          moveFollowerStep(actor, ax, ay, Math.min(d, 115 * dt));
        } else {
          this.cutCartRope(role, { requireProximity: true });
          this.onToast?.(`${role === 'lea' ? '莉雅' : '布兰'}一剑斩断车轴粗绳！车轮转动，第 ${s.westCart.tripNo} 车麦正驶过西桥！`);
        }
      }
    } else if (liveWolves.length === 0) {
      this.cartEvent.wolvesCleared = true;
      s.westCart.phase = 'wolvesCleared';
      this.cartEvent.wolves = [];
      // If smith fought solo, allow walking right up to the snagged axle to slash rope on physical blade contact!
      if (Math.hypot(L.x - (s.westCart.cartX - 24), L.y - (s.westCart.cartY + 6)) < 58) {
        this.cutCartRope('smith', { requireProximity: true });
        this.onToast?.(`你挥剑斩断车轴粗绳！车轮转动，第 ${s.westCart.tripNo} 车麦开始越过西桥！`);
      }
    }
  }

  /** Smooth non-teleporting, obstacle-respecting pathing for Lea along Dawn Capital -> North Gate -> West Bridge (W11, R16). */
  stepLeaRoute(dt, s) {
    if (s.lea.state !== 'walkingToBridge') return;
    if (s.lea.followingPlayer && this.holdCompanion?.(s.location.area)) return;
    if (s.lea.followingPlayer && s.location.area === 'overworld') {
      // Follow smoothly behind player while accompanying — strictly obstacle-clamped!
      const L = this.sim.leader;
      const tx = L.x - L.facing * 42;
      const ty = L.y - 18;
      const d = Math.hypot(tx - s.lea.x, ty - s.lea.y);
      if (d > 14) {
        moveFollowerStep(s.lea, tx, ty, Math.min(d, 205 * dt));
      }
      // If player walks Lea all the way to West Bridge cart, she posts up at the bridge naturally (no jump!)
      if (Math.hypot(s.lea.x - 550, s.lea.y - 2340) < 95 && s.lea.y >= 2240) {
        s.lea.state = 'atBridge';
        s.lea.followingPlayer = false;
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
      }
    } else {
      moveFollowerStep(s.lea, tx, ty, Math.min(d, 110 * dt));
    }
  }

  /** Proximity + facing + reachability + interior line-of-sight selector (W08, R16): never interacts through walls or interior obstacles! */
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
        // R16: Block interacting through any solid interior obstacle (counter, anvil, hearth, cave pillar, rocks)!
        if (isInteriorSightBlocked(area, s.location.x, s.location.y, it.x, it.y)) continue;
        // Slight facing preference (W08)
        const facingBonus = (dx * s.location.facing >= -6) ? -6 : 6;
        const score = d + facingBonus;
        if (score < bestScore) {
          best = it;
          bestScore = score;
        }
      }
      // R06 & R16: Also detect persistent ground drops inside interiors (respecting interior LOS!)
      for (const drop of s.bag.groundDrops || []) {
        if (drop.area !== area) continue;
        const d = Math.hypot(s.location.x - drop.x, s.location.y - drop.y);
        if (d <= 62 && !isInteriorSightBlocked(area, s.location.x, s.location.y, drop.x, drop.y) && (d - 16) < bestScore) {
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
    // C10: Wind-blown rejected return slip in gutter by Royal Guild steps (appears ONLY after asking Greven and before Nora draws map/declines!)
    if (s.chapter1?.grevenAsked && s.chapter1?.slipDropped && !s.chapter1?.noraDrawnMap && !s.chapter1?.noraDeclined) {
      candidates.push({
        id: 'royalSlipGutter',
        x: 1223,
        y: 3392,
        radius: 50,
        label: '阶边沟里的退单（诺拉在旁）',
        action: 'interact-royal-gutter-nora',
      });
    }
    // L05/L06/L08: City Guard Patrol NPC Eileen in Dawn Capital (strictly subject to wall LOS & proximity priority!)
    const eileenActor = this.cityPatrol.getActor('eileen');
    if (eileenActor && eileenActor.area === 'overworld') {
      const patrolFact = verifyOrderDelivery(s, 'order-small-guild-01');
      candidates.push({
        id: 'npc-eileen-patrol',
        x: eileenActor.x,
        y: eileenActor.y,
        radius: eileenActor.interactRadius,
        label: patrolFact.verified ? '与佩剑巡哨艾琳交谈（巡防佩剑）' : '与城防巡哨艾琳打招呼',
        action: 'talk-eileen',
      });
    }

    if (this.waysideCandidates) candidates.push(...this.waysideCandidates(s));
    for (const c of candidates) {
      // Strict wall & river reachability checks (W08): cannot interact across Dawn Capital North Wall or River!
      if ((L.y >= 3068 && c.y <= 3032) || (L.y <= 3032 && c.y >= 3068)) continue;
      if ((L.y >= 2255 && c.y <= 2180) || (L.y <= 2180 && c.y >= 2255)) continue;
      // Cannot interact across central mountain ridge
      if (L.y > 1330 && L.y < 2180 && c.y > 1330 && c.y < 2180) {
        if ((L.x <= 1055 && c.x >= 1145) || (L.x >= 1145 && c.x <= 1055)) continue;
      }
      // C07: Cannot interact through solid registered Dawn Capital walls (courtyard / alley brick walls)!
      if (defaultSceneManager.isSightBlocked(L.x, L.y, c.x, c.y)) continue;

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
