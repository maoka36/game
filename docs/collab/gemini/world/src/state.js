// Single-source-of-truth persistent world state (`gemini_world_v1`).
// STRICT INVARIANTS:
//   - Only reads/writes `gemini_world_v1` (NEVER touches `forge-squad-v1` or `gemini_feather_proto_v1`).
//   - Graceful fallback on corrupted JSON or blocked `localStorage` (SecurityError).
//   - Every physical sword/equipment item has unique `itemId`, immutable `creatorId`/`creatorName`/`makerMark`, and single `owner`.
//   - Every cash movement passes through `recordCash()` so `initialGold + sum(in) - sum(out) === gold`.

import {
  createDefaultWarehouseMaterials,
  reconcileLegacyWarehouse,
  syncMaterialsView,
} from './inventory.js';

export const WORLD_STORAGE_KEY = 'gemini_world_v1';
export const SCHEMA_VERSION = 1;

export function createDefaultWorldState() {
  return {
    version: SCHEMA_VERSION,
    // Player identity (W01-W02)
    smith: {
      smithId: 'smith-0',
      gender: 0, // 0 male, 1 female
      name: '莱恩',
      maleName: '莱恩',
      femaleName: '艾拉',
      malePage: 0,
      femalePage: 0,
      licensed: false,
      makerMark: '燕羽炉印',
      signboardHung: false,
      equippedWeaponId: 'sw-starter-01',
      hp: null, // R05/R10: persisted real leader HP so reloading after cave rockfall/combat does NOT magically full-heal!
    },
    // Current playable area & coordinates (W03, W05, W09, W28)
    location: {
      area: 'shop', // 'shop' | 'overworld' | 'guild' | 'mine'
      x: 220,
      y: 230,
      facing: 1,
      overworldPos: { x: 895, y: 3430 }, // Last overworld position / door return point
      lastReturnDoor: 'shopDoor',
    },
    // Accessibility & UX toggles (W44)
    settings: {
      reduceFlash: false,
      skipAnim: false,
      muted: false,
    },
    // Unified Cash Ledger (W35): initial 80 gold; EVERY delta appends an immutable ledger entry!
    initialGold: 80,
    gold: 80,
    ledger: [
      { id: 'init-0', seq: 0, delta: 0, balance: 80, kind: 'init', label: '接手铁匠街七号初始周转金（试玩数据）', refId: null },
    ],
    nextSeq: 1,
    // Materials & Inventory (W31-W34, F13-F17, R05-R07):
    // Disjoint physical warehouse (`warehouseMaterials`) + carried bag (`bag.slots` + `safeSlot`).
    // `materials` is ALWAYS synchronized as `warehouseMaterials + bag` — NEVER mirrored or double-counted!
    warehouseMaterials: createDefaultWarehouseMaterials(),
    materials: {
      iron: 18,
      steel: 4,
      copper: 0,
      silver: 0,
      gold: 0,
      mithril: 0,
      redCopperSteel: 0,
      featherSteel: 0,
      goldGleamSteel: 0,
      scrap: 0,
    },
    materialTransfers: [],
    materialSources: [
      { matId: 'iron', qty: 18, source: 'init', detail: '铁匠街七号旧炉房库存（仓13 + 随身5）' },
      { matId: 'steel', qty: 4, source: 'init', detail: '铁匠街七号旧炉房库存（仓2 + 随身2）' },
    ],
    bag: {
      capacity: 12,
      page: 0,
      slots: [
        { uid: 'stack-iron-0', type: 'mat', matId: 'iron', name: '轻铁', count: 5, maxStack: 5 },
        { uid: 'stack-steel-0', type: 'mat', matId: 'steel', name: '精钢', count: 2, maxStack: 5 },
        null, null, null, null, null, null,
        null, null, null, null,
      ],
      safeSlot: null,
      groundDrops: [], // Persistent ground drops in overworld/mine with { uid, area, x, y, item }
    },
    // Single-owner physical equipment registry (W16, W18, W34)
    items: {
      'sw-starter-01': {
        itemId: 'sw-starter-01',
        kind: 'sword',
        label: '两钢八铁 · 凡品木柄旧剑',
        creatorId: 'smith-0',
        creatorName: '旧铺前任',
        makerMark: '旧铺前任·燕羽炉印',
        grade: 0,
        handle: 'wood',
        weight: 12,
        steel: 2,
        formed: true,
        fit: 78,
        owner: 'equipped:smith', // 'bag' | 'safe' | 'warehouse' | 'equipped:smith' | 'equipped:bran' | 'sold:lea' | 'sold:shop'
      },
      'sw-shelf-plain': {
        itemId: 'sw-shelf-plain',
        kind: 'sword',
        label: '两钢八铁 · 凡品木柄剑（现货）',
        creatorId: 'smith-0',
        creatorName: '莱恩',
        makerMark: '莱恩·燕羽炉印',
        grade: 0,
        handle: 'wood',
        weight: 12,
        steel: 2,
        formed: true,
        fit: 82,
        owner: 'warehouse',
      },
      'sw-shelf-pref': {
        itemId: 'sw-shelf-pref',
        kind: 'sword',
        label: '两钢八铁 · 精品皮缠柄剑（现货）',
        creatorId: 'smith-0',
        creatorName: '莱恩',
        makerMark: '莱恩·燕羽炉印',
        grade: 2,
        handle: 'leather',
        weight: 12,
        steel: 2,
        formed: true,
        fit: 94,
        owner: 'warehouse',
      },
    },
    receipts: [], // { receiptNo, orderId, itemId, buyerId, buyerName, baseGold, tipGold, paidGold, makerMark, ledgerId }
    // Story & World Causality State (W10-W11, W19-W30, W37-W42)
    guild: {
      rank: 'D', // D -> C -> B
      noraMet: false,
      promotedC: false,
      promotedB: false,
    },
    bran: {
      repaired: false,
      repairFeePaid: false,
      repairLedgerId: null,
      assignedWeaponId: null, // Only uses default sword if null (W18, #06)
      following: false,
      state: 'inShop', // 'inShop' | 'walking' | 'atSquare' | 'atBridge' | 'following'
      x: 280,
      y: 175,
    },
    lea: {
      orderAccepted: false,
      deliveredItemId: null,
      deliveredReceiptNo: null,
      state: 'atShopCounter', // 'atShopCounter' | 'walkingToBridge' | 'atBridge' | 'returningShop' | 'atShopRepair'
      x: 162,
      y: 164,
      pathIndex: 0,
      followingPlayer: false,
    },
    westCart: {
      tripNo: 1,
      discovered: false,
      escortActual: null, // 'lea' | 'bran' (actual person who cleared bridge, W22, #03)
      escortWeaponId: null,
      ropeCut: false,
      cleared: false,
      guardRepaired: false, // ONLY allowed after Lea herself clears bridge with her delivered sword! (W23, #04)
      guardRepairHits: 0,
      firstRewardLedgerId: null,
      cartX: 550,
      cartY: 2315,
    },
    village: {
      visited: false,
      copperButtonFound: false,
      copperButtonPending: false, // R06: Deferred claim when both bag & safeSlot were full
      safeTipShown: false,
      miraSigned: false,
      windmillFixed: false,
      steelClaimed: false,
      miraLedgerId: null,
      reorderAccepted: false,
      reorderDone: false,
      reorderLedgerId: null,
      reorderCostRecord: null, // R07: Exact FIFO caravan batch cost vs remaining batches vs self-mined valuation
    },
    mine: {
      visited: false,
      nodesMined: [],
      riskOreClaimed: false,
    },
    // Batch 7 Caravan & Apprentice (W38-W40)
    caravan: {
      orders: [], // { batchId, qtySteel, unitCost, totalCost, status: 'inTransit'|'arrived', ledgerId, tripNo }
      tripCount: 1,
    },
    apprentice: {
      unlocked: true,
      activeOrder: null, // { id, recipeName, steelUsed, ironUsed, startedOutOfTown, completed, claimed }
      completedCount: 0,
    },
    // Map exploration & trail log (W30)
    map: {
      visited: ['capital'],
      heard: ['westBridge', 'windmill'],
      targetLandmark: null,
    },
    // Round-3 Forge Research, Notebook, Clues, Guilds & Progressive Unlocks (F01–F36)
    // All new fields have safe defaults merged automatically when loading legacy Round-2 `gemini_world_v1` saves!
    forge: {
      firstIronDone: false, // F01: Beginner sees ONLY basic iron sword + repair before first iron craft or order slip!
      activeOrderSlip: null, // F02: Foldable kraft-paper order slip carried from counter to anvil
      slipCollapsed: false,
      quenchUnlocked: false, // F10: Progressively unlocked after first forged blade
      honeUnlocked: false,
      armorUnlocked: false, // F28: Strictly hidden until City Guard bracer commission!
      armorQuestDeferred: false,
      draftSlots: null, // F34: Mid-forge 10-slot draft persisted cleanly across reload
      lockedSlotIndices: [], // F16: Lock slots during experimentation
      lastForgeSnapshot: null, // F16: Compare vs previous forge
      savedPresets: [], // F16: Player personal saved 10-slot recipes
      alloyUnlocked: [], // F17: Discovered craftable alloys
      discoveredPatterns: [], // F20–F21: e.g., { patternId:'swallow_return', name:'燕返', ... }
      clues: [], // F19: 'lea_guard_clue' | 'mine_ridge_clue'
      forgeCount: 0,
      orderStates: {}, // R04: { [orderId]: 'available' | 'carried' | 'returned' | 'settled' }
      committedOps: [], // R02: idempotency keys for atomic forge commits
      draftState: null, // R09: full mid-forge resume state (phase, slots, locks, sim, handle, ridge, guard, names)
    },
    notebook: {
      known: ['basic_iron_sword'], // F15: Starts ONLY with basic iron sword (no locked recipe wall!)
      recommended: [],
      experimenting: [],
      rumors: [],
      trials: [], // F12, F24: Sparring comparisons
      memories: [], // F25: Personal NPC memories (ZERO numeric affection scores!)
      contributions: [], // F25: Traceable organization contributions
    },
    social: {
      whiteFeatherReferred: false, // F26
      sparringTrial: { invited: false, declined: false, attempts: 0, won: false, rewardClaimed: false, lastClue: null },
      smallGuild: {
        name: '铁炉互助会',
        smallOrderAccepted: false,
        smallOrderDone: false,
        benchSlotUnlocked: false,
        depositUnlocked: false,
        bigGuildInvited: false,
        growthTier: 0,
      },
      guardBracer: { offered: false, deferred: false, done: false }, // F28
      guildConsignments: [], // F05, F29
      pinnedGoal: null, // F30: { kind, title, detail, targetLandmark }
      retroGrantsClaimed: [], // F14: One-time retroactive grants for legacy saves
      armorItems: [], // F28: Only populated after armor unlocks (or kept if legacy save had armor)
    },
  };
}

let state = createDefaultWorldState();
let storageOk = true;
const listeners = new Set();

function deepMerge(base, patch) {
  if (!patch || typeof patch !== 'object') return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(patch)) {
    const v = patch[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      out[k] = deepMerge(base[k], v);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function loadWorldState() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      storageOk = false;
      state = createDefaultWorldState();
      return state;
    }
    const raw = window.localStorage.getItem(WORLD_STORAGE_KEY);
    storageOk = true;
    if (!raw) {
      state = createDefaultWorldState();
      return state;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== SCHEMA_VERSION) {
      // Corrupted or incompatible schema -> safe fallback without crashing (W43)
      state = createDefaultWorldState();
      return state;
    }
    const hadExplicitWarehouse = Boolean(parsed.warehouseMaterials && typeof parsed.warehouseMaterials === 'object');
    state = deepMerge(createDefaultWorldState(), parsed);
    // R05: Reconcile disjoint warehouseMaterials + bag slots so `materials === warehouse + bag` ALWAYS holds!
    reconcileLegacyWarehouse(state, hadExplicitWarehouse);
    // F14 & F34: Migrate legacy Round-2 saves safely without data loss!
    if (state.forge.forgeCount === 0 && Object.keys(state.items || {}).some((id) => id.startsWith('sw-forged-'))) {
      state.forge.firstIronDone = true;
      state.forge.quenchUnlocked = true;
      state.forge.honeUnlocked = true;
    }
    if (state.lea?.orderAccepted && !state.notebook.known.includes('standard_steel_sword')) {
      state.notebook.known.push('standard_steel_sword');
    }
    return state;
  } catch {
    // Handles both invalid JSON (corrupted data) and SecurityError (blocked storage)!
    try {
      window.localStorage.getItem(WORLD_STORAGE_KEY);
      storageOk = true;
    } catch {
      storageOk = false;
    }
    state = createDefaultWorldState();
    return state;
  }
}

export function saveWorldState() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      storageOk = false;
      return false;
    }
    window.localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(state));
    storageOk = true;
    return true;
  } catch {
    storageOk = false;
    return false;
  }
}

export function getWorldState() {
  return state;
}

export function isWorldStorageOk() {
  return storageOk;
}

export function mutateWorld(fn, persist = true) {
  fn(state);
  syncMaterialsView(state);
  if (persist) saveWorldState();
  listeners.forEach((cb) => cb(state));
  return state;
}

export function resetWorldOnly() {
  state = createDefaultWorldState();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(WORLD_STORAGE_KEY);
    }
  } catch {
    storageOk = false;
  }
  listeners.forEach((cb) => cb(state));
  return state;
}

export function subscribeWorld(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/**
 * Single authoritative cash ledger mutation (W35).
 * Ensures `initialGold + sum(positive deltas) + sum(negative deltas) === gold` at all times.
 * Supports idempotency via `idempotencyKey` (same refId+kind never doubles!).
 */
export function recordCash(delta, kind, label, refId = null) {
  if (refId && state.ledger.some((e) => e.kind === kind && e.refId === refId)) {
    return null;
  }
  const entry = {
    id: `led-${state.nextSeq++}`,
    seq: state.ledger.length,
    delta: Number(delta) || 0,
    balance: state.gold + (Number(delta) || 0),
    kind,
    label,
    refId,
  };
  state.gold = entry.balance;
  state.ledger.push(entry);
  saveWorldState();
  listeners.forEach((cb) => cb(state));
  return entry;
}

export function verifyCashInvariant() {
  const sum = state.ledger.reduce((acc, e) => acc + e.delta, state.initialGold);
  return { ok: sum === state.gold, expected: sum, actual: state.gold };
}

export function countItemOccurrences(itemId) {
  let active = 0;
  let sold = 0;
  const it = state.items[itemId];
  if (!it) return { active: 0, sold: 0 };
  if (it.owner.startsWith('sold:')) sold = 1;
  else active = 1;
  return { active, sold, owner: it.owner };
}
